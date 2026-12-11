import assert from 'node:assert/strict'
import { on, once } from 'node:events'
import { test } from 'node:test'
import type { TestContext } from 'node:test'
import type { WebSocket } from '@fastify/websocket'
import { CONTENT_VERSION, units } from '@autobattler/content'
import { RULES_VERSION } from '@autobattler/game-core'
import { HOST_SEAT, LEGACY_PLAYER_COUNT, MAX_PLAYERS, PROTOCOL_VERSION, serverMessageSchema, sessionSchema } from '@autobattler/protocol'
import type { BattleView, Command, CommandMessage, Invite, LobbyCommand, ServerMessage, Session, Snapshot, UnitView } from '@autobattler/protocol'
import { createRecruitFixture } from '../../../packages/game-core/src/test-support.ts'
import { buildServer } from './server.ts'
import { hashRoomToken } from './room.ts'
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
      await app.ready()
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

async function receive(socket: WebSocket, matches: (message: ServerMessage) => boolean = () => true) {
  for await (const [data] of on(socket, 'message', { signal: AbortSignal.timeout(4_000) })) {
    const message = serverMessageSchema.parse(JSON.parse(data.toString()))
    if (matches(message)) return message
    if (message.type === 'Error') throw new Error(message.message)
  }
  throw new Error('Missing room message')
}

async function join(socket: WebSocket, { token }: Session) {
  const ready = receive(socket, message => message.type === 'Lobby' || message.type === 'Snapshot')
  socket.send(JSON.stringify({ type: 'Join', token, protocolVersion: PROTOCOL_VERSION }))
  const message = await ready
  assert.ok(message.type === 'Lobby' || message.type === 'Snapshot')
  return message
}

function send(socket: WebSocket, message: CommandMessage) {
  socket.send(JSON.stringify(message))
}

async function sendAndCommit(socket: WebSocket, message: CommandMessage) {
  const committed = receive(socket, reply => reply.type === 'Receipt' && reply.commandId === message.commandId)
  send(socket, message)
  const receipt = await committed
  assert.equal(receipt.type, 'Receipt')
  assert.equal(receipt.commandId, message.commandId)
  return receipt
}

function issue(socket: WebSocket, commandId: string, command: Command | LobbyCommand, phaseId = 0) {
  return sendAndCommit(socket, { type: 'Command', commandId, phaseId, command })
}

async function openHeroSelection(socket: WebSocket, session: Session) {
  const lobby = await join(socket, session)
  assert.equal(lobby.type, 'Lobby')
  assert.equal((await issue(socket, 'start-match', { type: 'StartMatch' })).accepted, true)
  const match = await join(socket, session)
  assert.equal(match.type, 'Snapshot')
  assert.equal(match.phase, 'heroSelect')
  return match
}

async function lockHero(socket: WebSocket, selection: Snapshot, heroId = selection.you.heroSelection!.offers[0]) {
  const receipt = await issue(socket, 'choose-hero', { type: 'ChooseHero', heroId }, selection.phaseId)
  assert.equal(receipt.accepted, true)
  return receipt
}

async function startMatch(socket: WebSocket, session: Session) {
  await lockHero(socket, await openHeroSelection(socket, session))
  const match = await join(socket, session)
  assert.equal(match.type, 'Snapshot')
  assert.equal(match.phase, 'recruit')
  return match
}

async function createInvite(socket: WebSocket, seat: number, commandId: string): Promise<Invite> {
  const invite = receive(socket, message => message.type === 'Invite' && message.seat === seat)
  const [packet, receipt] = await Promise.all([invite, issue(socket, commandId, { type: 'CreateInvite', seat })])
  assert.equal(receipt.accepted, true)
  assert.equal(packet.type, 'Invite')
  assert.equal(packet.seat, seat)
  return { seat, token: packet.token }
}

function claimInvite(app: ReturnType<typeof buildServer>, roomId: string, invite: Invite) {
  return app.inject({ method: 'POST', url: `/api/rooms/${roomId}/join`, payload: invite })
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

test('validates room creation, protects sessions, and starts with eight seats', { timeout: 10_000 }, async t => {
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
  const lobby = await join(client, session)
  assert.equal(lobby.type, 'Lobby')
  assert.equal(lobby.you.seat, HOST_SEAT)
  assert.equal(lobby.players.length, MAX_PLAYERS)
  assert.equal(lobby.players.filter(player => player.kind === 'ai').length, MAX_PLAYERS - 1)
  assert.deepEqual(lobby.players[HOST_SEAT], { seat: HOST_SEAT, kind: 'human', joined: true })
  assert.equal((await issue(client, 'early', { type: 'Ready' })).accepted, false)
  const snapshot = await startMatch(client, session)
  assert.equal(snapshot.you.seat, HOST_SEAT)
  assert.equal(snapshot.players.length, MAX_PLAYERS)
  assert.ok(snapshot.you.shop.some(Boolean))
  assert.equal(snapshot.activeRaces?.length, 5)
  assert.ok(snapshot.you.buddy)
  assert.deepEqual(Object.keys(snapshot.players[1]).sort(), ['armor', 'health', 'heroId', 'kind', 'name', 'rank', 'ready', 'seat', 'tier'])
})

test('serializes duplicate purchases, rejects stale phases, and archives the seat 0 battle', { timeout: 10_000 }, async t => {
  const { app, connect } = startServer(t)
  const session = await createRoom(app)
  const client = await connect(session)
  const snapshot = await startMatch(client, session)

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
  assert.equal(updated.you.gold, snapshot.you.gold - (offer.cost ?? 3))
  assert.equal(updated.you.bench.length, 1)

  const ready: CommandMessage = { type: 'Command', commandId: 'ready', phaseId: snapshot.phaseId, command: { type: 'Ready' } }
  assert.equal((await sendAndCommit(client, ready)).accepted, true)
  const combat = await join(client, session)
  assert.equal(combat.type, 'Snapshot')
  assert.equal(combat.phase, 'combat')
  assert.ok(combat.deadline !== null && combat.deadline > combat.serverTime)
  assert.ok(combat.battle)
  assert.deepEqual((await getReplay(app, session)).json(), {
    seed: 0, ...versions, battles: [{ round: combat.round, battle: combat.battle }],
  })

  assert.deepEqual(await sendAndCommit(client, buy), receipt)
  const stale = await sendAndCommit(client, { ...ready, commandId: 'stale' })
  assert.deepEqual(stale, { type: 'Receipt', commandId: 'stale', accepted: false, reason: '对局阶段已更新，请重试。' })
})

test('accepts buy and play over WebSocket and commits the purchase and deployment once', { timeout: 10_000 }, async t => {
  const storage = testStore()
  const { app, connect } = startServer(t, storage.store)
  const session = await createRoom(app)
  const socket = await connect(session)
  const before = await startMatch(socket, session)
  const slot = before.you.shop.findIndex(Boolean)
  const offer = before.you.shop[slot]!
  const action = before.you.shopActions?.[offer.id]
  assert.deepEqual(action, { canBuy: true, play: { kind: 'deploy', slot: 0, targetIds: [] } })
  const command = { type: 'BuyAndPlayUnit', slot, offerId: offer.id, playSlot: 0 } as const

  const malformed = receive(socket, message => message.type === 'Error')
  socket.send(JSON.stringify({ type: 'Command', commandId: 'malformed', phaseId: before.phaseId, command: { ...command, unitId: 'extra' } }))
  assert.equal((await malformed).type, 'Error')

  const persisted = storage.rows.get(session.roomId)?.state
  assert.ok(persisted)
  assert.equal((await issue(socket, 'stale-offer', { ...command, offerId: 'old-offer' }, before.phaseId)).accepted, false)
  assert.deepEqual(storage.rows.get(session.roomId)?.state, persisted)
  const receipt = await issue(socket, 'buy-and-play', command, before.phaseId)
  assert.equal(receipt.accepted, true)
  assert.deepEqual(await issue(socket, 'buy-and-play', command, before.phaseId), receipt)

  const after = await join(socket, session)
  assert.equal(after.type, 'Snapshot')
  assert.equal(after.you.gold, before.you.gold - (offer.cost ?? 3))
  assert.equal(after.you.shop[slot], null)
  assert.equal(after.you.shopActions?.[offer.id], undefined)
  assert.equal(after.you.board[0]?.unitId, offer.unitId)
  assert.deepEqual(after.you.bench, before.you.bench)
  assert.equal(storage.rows.get(session.roomId)?.state?.players[0].board[0]?.id, after.you.board[0]?.id)
})

test('restores a timed room, retries a failed save, and deduplicates across restarts', { timeout: 10_000 }, async t => {
  const storage = testStore()
  const original = startServer(t, storage.store)
  const session = await createRoom(original.app)
  const client = await original.connect(session)
  const initial = await startMatch(client, session)
  const ready: CommandMessage = { type: 'Command', commandId: 'ready', phaseId: initial.phaseId, command: { type: 'Ready' } }

  storage.failNextSave()
  const failed = receive(client)
  send(client, ready)
  assert.equal((await failed).type, 'Error')
  assert.equal((await getReplay(original.app, session)).json().battles.length, 0)
  const uncommitted = await join(client, session)
  assert.equal(uncommitted.type, 'Snapshot')
  assert.equal(uncommitted.phase, 'recruit')

  assert.equal((await sendAndCommit(client, ready)).accepted, true)
  const combat = await join(client, session)
  assert.equal(combat.type, 'Snapshot')
  assert.equal(combat.phase, 'combat')
  const stored = storage.rows.get(session.roomId)
  assert.ok(stored?.state && 'seats' in stored)
  assert.ok(!JSON.stringify(stored).includes(session.token))
  assert.deepEqual(stored.receipts.map(({ receipt }) => receipt.commandId), ['start-match', 'choose-hero', 'ready'])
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
  assert.equal(next.type, 'Snapshot')
  assert.equal(next.phase, 'recruit')
  assert.equal(next.round, combat.round + 1)
  assert.equal(next.battle, null)
  assert.deepEqual(await sendAndCommit(reconnected, ready), { type: 'Receipt', commandId: 'ready', accepted: true })
  assert.equal(storage.writes, beforeRestore + 2)
  assert.deepEqual((await getReplay(restored.app, session)).json(), {
    seed: 0, ...versions, battles: [{ round: combat.round, battle: combat.battle }],
  })
})

test('seat invites are host-controlled, single-use, persisted, and revocable before the match', { timeout: 10_000 }, async t => {
  const storage = testStore()
  const original = startServer(t, storage.store)
  const host = await createRoom(original.app)
  const hostSocket = await original.connect(host)
  await join(hostSocket, host)
  const seat = MAX_PLAYERS - 1
  assert.equal((await claimInvite(original.app, host.roomId, { seat: HOST_SEAT, token: host.token })).statusCode, 400)
  assert.equal((await issue(hostSocket, 'seat-human', { type: 'SetSeat', seat, kind: 'human' })).accepted, true)
  assert.equal((await issue(hostSocket, 'start-early', { type: 'StartMatch' })).accepted, false)
  const oldInvite = await createInvite(hostSocket, seat, 'old-invite')
  const invite = await createInvite(hostSocket, seat, 'new-invite')
  assert.equal((await claimInvite(original.app, host.roomId, oldInvite)).statusCode, 409)
  assert.ok(!JSON.stringify(storage.rows.get(host.roomId)).includes(invite.token))
  await original.stop()

  const restored = startServer(t, storage.store)
  const hostAgain = await restored.connect(host)
  const lobby = await join(hostAgain, host)
  assert.equal(lobby.type, 'Lobby')
  assert.deepEqual(lobby.players[seat], { seat, kind: 'human', joined: false })
  storage.failNextSave()
  assert.equal((await claimInvite(restored.app, host.roomId, invite)).statusCode, 500)

  const joined = receive(hostAgain, message => message.type === 'Lobby' && message.players[seat].joined)
  const claims = await Promise.all(Array.from({ length: 2 }, () => claimInvite(restored.app, host.roomId, invite)))
  assert.deepEqual(claims.map(response => response.statusCode).sort(), [201, 409])
  await joined
  const guest = sessionSchema.parse(claims.find(response => response.statusCode === 201)!.json())
  assert.notEqual(guest.token, invite.token)
  assert.ok(!JSON.stringify(storage.rows.get(host.roomId)).includes(guest.token))
  const guestSocket = await restored.connect(guest)
  const guestLobby = await join(guestSocket, guest)
  assert.equal(guestLobby.you.seat, seat)
  assert.equal((await issue(guestSocket, 'guest-start', { type: 'StartMatch' })).accepted, false)
  assert.equal((await issue(guestSocket, 'guest-seat', { type: 'SetSeat', seat: 1, kind: 'ai' })).accepted, false)
  assert.equal((await issue(guestSocket, 'guest-invite', { type: 'CreateInvite', seat })).accepted, false)

  const restarted = startServer(t, storage.store)
  await restored.stop()
  const returnGuest = await restarted.connect(guest)
  assert.equal((await join(returnGuest, guest)).you.seat, seat)
  const returnHost = await restarted.connect(host)
  await join(returnHost, host)
  const closed = once(returnGuest, 'close')
  assert.equal((await issue(returnHost, 'seat-ai', { type: 'SetSeat', seat, kind: 'ai' })).accepted, true)
  assert.equal((await closed)[0], 4401)
  assert.equal((await getReplay(restarted.app, guest)).statusCode, 401)
  const revoked = await restarted.connect(guest)
  const rejected = receive(revoked)
  revoked.send(JSON.stringify({ type: 'Join', token: guest.token, protocolVersion: PROTOCOL_VERSION }))
  assert.equal((await rejected).type, 'Error')

  const match = await startMatch(returnHost, host)
  assert.equal(match.players[seat].kind, 'ai')
  assert.equal((await issue(returnHost, 'late-seat', { type: 'SetSeat', seat, kind: 'human' }, match.phaseId)).accepted, false)
})

test('the host and a guest have independent commands, shops, readiness, battles, and replays', { timeout: 10_000 }, async t => {
  const { app, connect } = startServer(t)
  const host = await createRoom(app)
  const hostSocket = await connect(host)
  await join(hostSocket, host)
  const guestSeat = MAX_PLAYERS - 1
  assert.equal((await issue(hostSocket, 'seat-human', { type: 'SetSeat', seat: guestSeat, kind: 'human' })).accepted, true)
  const invite = await createInvite(hostSocket, guestSeat, 'invite')
  const claim = await claimInvite(app, host.roomId, invite)
  assert.equal(claim.statusCode, 201)
  const guest = sessionSchema.parse(claim.json())
  const lobbyGuestSocket = await connect(guest)
  await join(lobbyGuestSocket, guest)
  const disconnected = once(lobbyGuestSocket, 'close')
  lobbyGuestSocket.close()
  await disconnected
  const guestSocket = await connect(guest)
  await join(guestSocket, guest)
  const guestStarted = receive(guestSocket, message => message.type === 'Snapshot' && message.phase === 'heroSelect')
  const hostSelection = await openHeroSelection(hostSocket, host)
  const guestSelection = await guestStarted
  assert.equal(guestSelection.type, 'Snapshot')
  const hostOptions = hostSelection.you.heroSelection?.offers ?? []
  const guestOptions = guestSelection.you.heroSelection?.offers ?? []
  assert.equal(hostOptions.length, 3)
  assert.equal(guestOptions.length, 3)
  assert.equal(new Set([...hostOptions, ...guestOptions]).size, 6)
  assert.deepEqual(guestSelection.players, hostSelection.players)
  assert.ok(hostSelection.players.every(player => !player.heroId))
  assert.equal((await issue(hostSocket, 'steal-hero', { type: 'ChooseHero', heroId: guestOptions[0] }, hostSelection.phaseId)).accepted, false)
  const receipt = await lockHero(hostSocket, hostSelection)
  const locked = await join(hostSocket, host)
  assert.equal(locked.type, 'Snapshot')
  assert.equal(locked.phase, 'heroSelect')
  assert.equal(locked.you.heroSelection?.selectedId, hostOptions[0])
  assert.deepEqual(await issue(hostSocket, receipt.commandId, { type: 'ChooseHero', heroId: hostOptions[1] }, locked.phaseId), receipt)
  assert.equal((await issue(hostSocket, 'choose-again', { type: 'ChooseHero', heroId: hostOptions[1] }, locked.phaseId)).accepted, false)
  const guestBeforeLock = await join(guestSocket, guest)
  assert.equal(guestBeforeLock.type, 'Snapshot')
  assert.equal(guestBeforeLock.players[HOST_SEAT].heroLocked, true)
  assert.equal(guestBeforeLock.players[HOST_SEAT].heroId, undefined)
  assert.deepEqual(guestBeforeLock.you.heroSelection, guestSelection.you.heroSelection)
  await lockHero(guestSocket, guestSelection, guestOptions[2])
  const hostMatch = await join(hostSocket, host)
  assert.equal(hostMatch.type, 'Snapshot')
  assert.equal(hostMatch.phase, 'recruit')
  const guestMatch = await join(guestSocket, guest)
  assert.equal(guestMatch.type, 'Snapshot')
  assert.equal(guestMatch.phase, 'recruit')
  assert.equal(guestMatch.you.seat, guestSeat)
  assert.equal(guestMatch.players[guestSeat].kind, 'human')
  assert.equal(guestMatch.players[guestSeat].heroId, guestOptions[2])
  assert.equal(guestMatch.players[HOST_SEAT].heroId, hostOptions[0])
  assert.equal(new Set(guestMatch.players.map(player => player.heroId)).size, MAX_PLAYERS)
  assert.deepEqual(guestMatch.players, hostMatch.players)
  assert.notDeepEqual(guestMatch.you.shop, hostMatch.you.shop)

  const guestOffer = guestMatch.you.shop[0]
  assert.ok(guestOffer)
  const buy = { type: 'BuyUnit', slot: 0, offerId: guestOffer.id } as const
  assert.equal((await issue(hostSocket, 'shared-id', buy, hostMatch.phaseId)).accepted, false)
  assert.equal((await issue(guestSocket, 'shared-id', buy, guestMatch.phaseId)).accepted, true)
  const guestAfterBuy = await join(guestSocket, guest)
  assert.equal(guestAfterBuy.type, 'Snapshot')
  assert.equal(guestAfterBuy.you.bench[0].unitId, guestOffer.unitId)
  const hostAfterBuy = await join(hostSocket, host)
  assert.equal(hostAfterBuy.type, 'Snapshot')
  assert.deepEqual(hostAfterBuy.you, hostMatch.you)

  assert.equal((await issue(hostSocket, 'ready', { type: 'Ready' }, hostMatch.phaseId)).accepted, true)
  const pending = await join(guestSocket, guest)
  assert.equal(pending.type, 'Snapshot')
  assert.equal(pending.phase, 'recruit')
  assert.ok(pending.players[HOST_SEAT].ready)
  assert.equal((await issue(hostSocket, 'late-freeze', { type: 'SetShopFrozen', frozen: true }, hostMatch.phaseId)).accepted, false)

  const guestCombat = receive(guestSocket, message => message.type === 'Snapshot' && message.phase === 'combat')
  assert.equal((await issue(guestSocket, 'ready', { type: 'Ready' }, guestMatch.phaseId)).accepted, true)
  const guestBattle = await guestCombat
  const hostBattle = await join(hostSocket, host)
  assert.equal(guestBattle.type, 'Snapshot')
  assert.equal(hostBattle.type, 'Snapshot')
  assert.ok(guestBattle.battle && hostBattle.battle)
  assert.ok([guestBattle.battle.leftSeat, guestBattle.battle.rightSeat].includes(guestSeat))
  assert.ok([hostBattle.battle.leftSeat, hostBattle.battle.rightSeat].includes(HOST_SEAT))
  assert.notDeepEqual(guestBattle.battle, hostBattle.battle)
  assert.deepEqual((await getReplay(app, guest)).json(), {
    seed: 0, ...versions, battles: [{ round: guestBattle.round, battle: guestBattle.battle }],
  })
  assert.deepEqual((await getReplay(app, host)).json(), {
    seed: 0, ...versions, battles: [{ round: hostBattle.round, battle: hostBattle.battle }],
  })
})

test('restores an active hero draft and fills its disconnected seat after the deadline', { timeout: 10_000 }, async t => {
  const storage = testStore()
  const original = startServer(t, storage.store)
  const host = await createRoom(original.app)
  const socket = await original.connect(host)
  await join(socket, host)
  assert.equal((await issue(socket, 'human', { type: 'SetSeat', seat: 1, kind: 'human' })).accepted, true)
  const invite = await createInvite(socket, 1, 'invite')
  const response = await claimInvite(original.app, host.roomId, invite)
  const guest = sessionSchema.parse(response.json())
  const selection = await openHeroSelection(socket, host)
  const choice = selection.you.heroSelection!.offers[1]
  await lockHero(socket, selection, choice)
  await original.stop()

  const restored = startServer(t, storage.store)
  const restoredHost = await join(await restored.connect(host), host)
  assert.equal(restoredHost.type, 'Snapshot')
  assert.equal(restoredHost.deadline, selection.deadline)
  assert.deepEqual(restoredHost.you.heroSelection, { ...selection.you.heroSelection, selectedId: choice })
  const restoredGuest = await join(await restored.connect(guest), guest)
  assert.equal(restoredGuest.type, 'Snapshot')
  assert.equal(restoredGuest.phase, 'heroSelect')
  const fallback = restoredGuest.you.heroSelection!.offers[0]
  await restored.stop()

  const saved = storage.rows.get(host.roomId)
  assert.ok(saved?.state)
  saved.state.deadline = Date.now() - 1
  const expired = startServer(t, storage.store)
  const snapshot = await join(await expired.connect(host), host)
  assert.equal(snapshot.type, 'Snapshot')
  assert.equal(snapshot.phase, 'recruit')
  assert.equal(snapshot.players[0].heroId, choice)
  assert.equal(snapshot.players[1].heroId, fallback)
  assert.ok(snapshot.deadline && snapshot.deadline > snapshot.serverTime)
})

test('upgrades a saved four-seat match and its receipts without changing its roster', { timeout: 10_000 }, async t => {
  const session = { roomId: 'b32728d7-7d61-44d5-a25b-f760148c1ddd', token: '1'.repeat(64) }
  const state = createRecruitFixture(42, Date.now())
  const players = state.players.slice(0, LEGACY_PLAYER_COUNT).map(({ kind, ready, ...player }) => player)
  for (const player of state.players.slice(LEGACY_PLAYER_COUNT)) {
    for (const offer of player.shop) if (offer) state.pool[offer.unitId] += 1
  }
  const previousVersions = { protocolVersion: 1, rulesVersion: '0.1.0', contentVersion: '0.3.0' }
  const receipt = { type: 'Receipt', commandId: 'old-receipt', accepted: true } as const
  const { attack, health } = units.EX1_509
  const opponentUnit: UnitView = { id: 'archived-murloc', unitId: 'EX1_509', attack, health, golden: false, keywords: [] }
  const oldBattle: BattleView = {
    left: state.players[0].board, right: (state.players[1].board as (UnitView | null)[]).with(0, opponentUnit),
    leftSeat: 0, rightSeat: 1, ghostSeat: null, winner: 'right', playerDamage: 2, events: [],
  }
  const dragon = units.BGS_043
  players[0].bench.push({
    id: 'fixture-murozond', unitId: dragon.id, attack: dragon.attack, health: dragon.health, golden: false, keywords: [], copies: 0,
  })
  state.round = 2
  const storage = testStore(new Map([[session.roomId, {
    roomId: session.roomId, ...previousVersions, seed: 42, tokenHash: hashRoomToken(session.token),
    state: { ...state, players }, receipts: [receipt],
    replay: [{ round: 1, battle: oldBattle }],
  }]]))
  const restored = startServer(t, storage.store)
  const socket = await restored.connect(session)
  const snapshot = await join(socket, session)
  assert.equal(snapshot.type, 'Snapshot')
  assert.equal(snapshot.rulesVersion, RULES_VERSION)
  assert.equal(snapshot.players.length, LEGACY_PLAYER_COUNT)
  assert.deepEqual(await issue(socket, receipt.commandId, { type: 'Ready' }, snapshot.phaseId), receipt)
  assert.equal((await issue(socket, 'copy', { type: 'PlayUnit', slot: 0, unitId: 'fixture-murozond' }, snapshot.phaseId)).accepted, true)
  const afterCopy = await join(socket, session)
  assert.equal(afterCopy.type, 'Snapshot')
  assert.equal(afterCopy.you.bench[0]?.unitId, opponentUnit.unitId)
  assert.equal((await issue(socket, 'ready', { type: 'Ready' }, snapshot.phaseId)).accepted, true)
  await restored.stop()

  // Pin the combat deadline to keep this restart test independent of animation time.
  const migrated = storage.rows.get(session.roomId)
  assert.ok(migrated?.state)
  migrated.state.deadline = Date.now() + 60_000
  const restarted = startServer(t, storage.store)
  const combat = await join(await restarted.connect(session), session)
  assert.equal(combat.type, 'Snapshot')
  assert.equal(combat.phase, 'combat')
  assert.deepEqual((await getReplay(restarted.app, session)).json(), {
    seed: 42, ...versions, battles: [
      { round: 1, versions: previousVersions, battle: oldBattle },
      { round: combat.round, battle: combat.battle },
    ],
  })
})

const priorProtocolVersions = [
  ...[3, 4].map(protocolVersion => ({ protocolVersion, rulesVersion: '0.3.0', contentVersion: '0.4.0' })),
  { protocolVersion: 5, rulesVersion: '0.4.0', contentVersion: '0.5.0' },
  { protocolVersion: 6, rulesVersion: '0.5.0', contentVersion: '0.5.0' },
]
for (const previousVersions of priorProtocolVersions) test(`restores protocol ${previousVersions.protocolVersion} rooms and preserves their combat events and replay version`, async t => {
  const session = { roomId: '25662e04-90e6-4a69-9b77-7af888dedb69', token: '3'.repeat(64) }
  const state = createRecruitFixture(13, Date.now())
  const oldBattle: BattleView = {
    left: state.players[0].board, right: state.players[1].board,
    leftSeat: 0, rightSeat: 1, ghostSeat: null, winner: 'draw', playerDamage: 0, events: [],
  }
  Object.assign(state, { phase: 'combat', phaseId: 2, battleStartedAt: Date.now(), battles: [oldBattle] })
  const seats = state.players.map(player => player.seat === HOST_SEAT
    ? { kind: 'human', tokenHash: hashRoomToken(session.token) } as const : { kind: 'ai' } as const)
  const storage = testStore(new Map([[session.roomId, {
    roomId: session.roomId, ...previousVersions, seed: state.seed, seats, state, receipts: [],
    replay: [{ round: 1, battles: [oldBattle] }],
  }]]))
  const server = startServer(t, storage.store)
  const snapshot = await join(await server.connect(session), session)
  assert.equal(snapshot.type, 'Snapshot')
  assert.equal(snapshot.protocolVersion, PROTOCOL_VERSION)
  assert.equal(snapshot.rulesVersion, RULES_VERSION)
  assert.deepEqual(snapshot.battle, oldBattle)
  assert.deepEqual((await getReplay(server.app, session)).json(), {
    seed: state.seed, ...versions, battles: [{ round: 1, versions: previousVersions, battle: oldBattle }],
  })
})
