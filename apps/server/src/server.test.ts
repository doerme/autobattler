import assert from 'node:assert/strict'
import { once } from 'node:events'
import { test } from 'node:test'
import type { TestContext } from 'node:test'
import type { WebSocket } from '@fastify/websocket'
import { CONTENT_VERSION } from '@autobattler/content'
import { RULES_VERSION } from '@autobattler/game-core'
import { PROTOCOL_VERSION, serverMessageSchema, sessionSchema } from '@autobattler/protocol'
import type { CommandMessage, Session, Snapshot } from '@autobattler/protocol'
import { buildServer } from './server.ts'
import type { PersistedRoom, RoomStore } from './room-store.ts'

const versions = { protocolVersion: PROTOCOL_VERSION, contentVersion: CONTENT_VERSION, rulesVersion: RULES_VERSION }

function startServer(t: TestContext, store?: RoomStore) {
  const app = buildServer({ databaseUrl: '', logger: false, store })
  const clients = new Set<WebSocket>()
  let stopped: Promise<void> | undefined

  function stop() {
    for (const client of clients) client.terminate()
    return stopped ??= app.close()
  }

  t.after(stop)
  return {
    app, stop,
    async connect({ roomId }: Session) {
      const client = await app.injectWS(`/ws/${roomId}`)
      clients.add(client)
      client.once('close', () => clients.delete(client))
      return client
    },
  }
}

async function createRoom(app: ReturnType<typeof buildServer>) {
  const response = await app.inject({ method: 'POST', url: '/api/rooms', payload: { seed: 0 } })
  assert.equal(response.statusCode, 201)
  return sessionSchema.parse(response.json())
}

async function receive(socket: WebSocket) {
  const [data] = await once(socket, 'message', { signal: AbortSignal.timeout(4_000) })
  return serverMessageSchema.parse(JSON.parse(data.toString()))
}

async function join(socket: WebSocket, { token }: Session): Promise<Snapshot> {
  const ready = receive(socket)
  socket.send(JSON.stringify({ type: 'Join', token, protocolVersion: PROTOCOL_VERSION }))
  const message = await ready
  assert.equal(message.type, 'Snapshot')
  return message
}

function send(socket: WebSocket, message: CommandMessage) {
  socket.send(JSON.stringify(message))
}

async function sendAndCommit(socket: WebSocket, message: CommandMessage) {
  const committed = receive(socket)
  send(socket, message)
  const receipt = await committed
  assert.equal(receipt.type, 'Receipt')
  assert.equal(receipt.commandId, message.commandId)
  return receipt
}

function getReplay(app: ReturnType<typeof buildServer>, { roomId, token }: Session) {
  return app.inject({ url: `/api/rooms/${roomId}/replay`, headers: { authorization: `Bearer ${token}` } })
}

function testStore(rows = new Map<string, PersistedRoom>()) {
  let failures = 0
  let writes = 0
  const store: RoomStore = {
    async load() { return structuredClone([...rows.values()]) },
    async save(room) {
      writes += 1
      if (failures > 0) {
        failures -= 1
        throw new Error('Injected write failure')
      }
      rows.set(room.roomId, structuredClone(room))
    },
    async close() {},
  }
  return { rows, store, failNextSave: () => { failures += 1 }, get writes() { return writes } }
}

test('validates creation and protects seat 0 and replay', { timeout: 10_000 }, async t => {
  const { app, connect } = startServer(t)
  const health = await app.inject('/api/health')
  assert.deepEqual(health.json(), { ok: true, ...versions })

  const badRoom = await app.inject({ method: 'POST', url: '/api/rooms', payload: { seed: -1 } })
  assert.equal(badRoom.statusCode, 400)
  const session = await createRoom(app)

  const badToken = { ...session, token: '0'.repeat(64) }
  const unauthorized = await getReplay(app, badToken)
  assert.equal(unauthorized.statusCode, 401)
  assert.deepEqual((await getReplay(app, session)).json(), { seed: 0, ...versions, battles: [] })

  const socket = await connect(session)
  const closed = once(socket, 'close')
  const rejected = receive(socket)
  socket.send(JSON.stringify({ type: 'Join', token: badToken.token, protocolVersion: PROTOCOL_VERSION }))
  assert.equal((await rejected).type, 'Error')
  assert.equal((await closed)[0], 4401)

  const client = await connect(session)
  const snapshot = await join(client, session)
  assert.equal(snapshot.you.seat, 0)
  assert.ok(snapshot.you.shop.some(Boolean))
  assert.deepEqual(Object.keys(snapshot.players[1]).sort(), ['health', 'name', 'rank', 'seat', 'tier'])
})

test('serializes duplicate purchases, rejects stale phases, and archives the seat 0 battle', { timeout: 10_000 }, async t => {
  const { app, connect } = startServer(t)
  const session = await createRoom(app)
  const client = await connect(session)
  const snapshot = await join(client, session)

  const slot = snapshot.you.shop.findIndex(Boolean)
  const offer = snapshot.you.shop[slot]
  assert.ok(offer)
  const buy: CommandMessage = {
    type: 'Command', commandId: 'buy', phaseId: snapshot.phaseId,
    command: { type: 'BuyUnit', slot, offerId: offer.id },
  }
  const frames: ReturnType<typeof serverMessageSchema.parse>[] = []
  const captured = new Promise<void>(resolve => {
    client.on('message', function capture(data) {
      frames.push(serverMessageSchema.parse(JSON.parse(data.toString())))
      if (frames.length === 3) {
        client.off('message', capture)
        resolve()
      }
    })
  })
  send(client, buy)
  send(client, buy)
  await captured
  const [receipt, updated, duplicate] = frames
  assert.deepEqual(receipt, { type: 'Receipt', commandId: 'buy', accepted: true })
  assert.deepEqual(duplicate, receipt)
  assert.equal(updated.type, 'Snapshot')
  assert.equal(updated.you.gold, snapshot.you.gold - 3)
  assert.equal(updated.you.bench.length, 1)

  const ready: CommandMessage = { type: 'Command', commandId: 'ready', phaseId: snapshot.phaseId, command: { type: 'Ready' } }
  assert.equal((await sendAndCommit(client, ready)).accepted, true)
  const combat = await join(client, session)
  assert.equal(combat.phase, 'combat')
  assert.ok(combat.battle)
  assert.deepEqual((await getReplay(app, session)).json(), {
    seed: 0, ...versions, battles: [{ round: combat.round, battle: combat.battle }],
  })

  assert.deepEqual(await sendAndCommit(client, buy), receipt)
  const stale = await sendAndCommit(client, { ...ready, commandId: 'stale' })
  assert.deepEqual(stale, { type: 'Receipt', commandId: 'stale', accepted: false, reason: '对局阶段已更新，请重试。' })
})

test('restores a timed room, retries a failed save, and deduplicates across restarts', { timeout: 10_000 }, async t => {
  const storage = testStore()
  const original = startServer(t, storage.store)
  const session = await createRoom(original.app)
  const client = await original.connect(session)
  const initial = await join(client, session)
  const ready: CommandMessage = { type: 'Command', commandId: 'ready', phaseId: initial.phaseId, command: { type: 'Ready' } }

  storage.failNextSave()
  const failed = receive(client)
  send(client, ready)
  assert.equal((await failed).type, 'Error')
  assert.equal((await getReplay(original.app, session)).json().battles.length, 0)
  assert.equal((await join(client, session)).phase, 'recruit')

  assert.equal((await sendAndCommit(client, ready)).accepted, true)
  const combat = await join(client, session)
  assert.equal(combat.phase, 'combat')
  const stored = storage.rows.get(session.roomId)
  assert.ok(stored)
  assert.ok(!JSON.stringify(stored).includes(session.token))
  assert.equal(stored.receipts.length, 1)
  await original.stop()

  stored.state.deadline = Date.now() - 1
  storage.failNextSave()
  const beforeRestore = storage.writes
  const restored = startServer(t, storage.store)
  await restored.app.ready()
  await new Promise<void>((resolve, reject) => {
    const stop = setInterval(() => {
      if (storage.writes < beforeRestore + 2) return
      clearInterval(stop)
      clearTimeout(timeout)
      resolve()
    }, 10)
    const timeout = setTimeout(() => {
      clearInterval(stop)
      reject(new Error('Restored room did not retry its timer'))
    }, 4_000)
  })

  const reconnected = await restored.connect(session)
  const next = await join(reconnected, session)
  assert.equal(next.phase, 'recruit')
  assert.equal(next.round, combat.round + 1)
  assert.equal(next.battle, null)
  assert.deepEqual(await sendAndCommit(reconnected, ready), { type: 'Receipt', commandId: 'ready', accepted: true })
  assert.equal(storage.writes, beforeRestore + 2)
  assert.deepEqual((await getReplay(restored.app, session)).json(), {
    seed: 0, ...versions, battles: [{ round: combat.round, battle: combat.battle }],
  })
})
