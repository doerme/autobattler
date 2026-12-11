import { randomBytes, randomInt, randomUUID } from 'node:crypto'
import { statSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import fastifyStatic from '@fastify/static'
import fastifyWebsocket from '@fastify/websocket'
import Fastify, { LogController } from 'fastify'
import type { FastifyError } from 'fastify'
import { CONTENT_VERSION } from '@autobattler/content'
import { recordCombat, RULES_VERSION } from '@autobattler/game-core'
import { clientMessageSchema, createRoomSchema, HOST_SEAT, inviteSchema, LEGACY_PLAYER_COUNT, MAX_PLAYERS, PROTOCOL_VERSION, sessionSchema } from '@autobattler/protocol'
import { hashRoomToken, rejectSocket, REQUEST_ERROR, Room, sendMessage } from './room.ts'
import { createPostgresStore } from './room-store.ts'
import type { PersistedRoom, RoomSeat, RoomStore, StoredRoom } from './room-store.ts'

interface ServerOptions {
  databaseUrl?: string
  logger?: boolean
  store?: RoomStore
}

const CLIENT_DIST = fileURLToPath(new URL('../../client/dist/', import.meta.url))
const VERSIONS = {
  protocolVersion: PROTOCOL_VERSION,
  rulesVersion: RULES_VERSION,
  contentVersion: CONTENT_VERSION,
}
const LEGACY_VERSIONS = { protocolVersion: 1, rulesVersion: '0.1.0', contentVersion: '0.3.0' }
const PREVIOUS_VERSIONS = { protocolVersion: 2, rulesVersion: '0.2.0', contentVersion: '0.3.0' }
const PREVIOUS_PROTOCOLS = [
  ...[3, 4].map(protocolVersion => ({ protocolVersion, rulesVersion: '0.3.0', contentVersion: '0.4.0' })),
  { protocolVersion: 5, rulesVersion: '0.4.0', contentVersion: '0.5.0' },
  { protocolVersion: 6, rulesVersion: '0.5.0', contentVersion: '0.5.0' },
]

function keepReplayVersions(stored: StoredRoom): StoredRoom {
  const { protocolVersion, rulesVersion, contentVersion } = stored
  const versions = { protocolVersion, rulesVersion, contentVersion }
  return { ...stored, ...VERSIONS, replay: stored.replay.map(round => ({ versions, ...round })) }
}

function upgradeEffects(stored: StoredRoom): StoredRoom {
  const { state } = stored
  if (state) {
    const priorRound = stored.replay.findLast(round => round.round < state.round)
    for (const battle of priorRound?.battles ?? []) {
      for (const seat of [battle.leftSeat, battle.rightSeat]) {
        const player = state.players[seat]
        if (player) recordCombat(player, battle)
      }
    }
  }
  return keepReplayVersions(stored)
}

function restoreRoom(stored: PersistedRoom): StoredRoom | undefined {
  const { seed, protocolVersion, rulesVersion, contentVersion } = stored
  if (!createRoomSchema.shape.seed.safeParse(seed).success || seed === undefined) return
  const matches = (version: typeof VERSIONS) => protocolVersion === version.protocolVersion &&
    rulesVersion === version.rulesVersion && contentVersion === version.contentVersion
  const legacy = matches(LEGACY_VERSIONS)
  if ('seats' in stored) {
    const count = stored.seats.length
    if (!(count === MAX_PLAYERS || (count === LEGACY_PLAYER_COUNT && stored.state)) ||
        (stored.state && stored.state.players.length !== count)) return
    if (matches(VERSIONS)) return stored
    if (PREVIOUS_PROTOCOLS.some(matches)) return keepReplayVersions(stored)
    if (legacy || matches(PREVIOUS_VERSIONS)) return upgradeEffects(stored)
    return
  }

  // Older rooms keep their original roster and replay provenance.
  if (!legacy || stored.state.players.length !== LEGACY_PLAYER_COUNT) return
  const seats = stored.state.players.map<RoomSeat>(player =>
    player.seat === HOST_SEAT ? { kind: 'human', tokenHash: stored.tokenHash } : { kind: 'ai' })
  return upgradeEffects({
    roomId: stored.roomId, seed, ...LEGACY_VERSIONS, seats,
    state: { ...stored.state, players: stored.state.players.map(player => ({
      ...player, kind: seats[player.seat].kind, ready: false,
    })) },
    receipts: stored.receipts.map(receipt => ({ seat: HOST_SEAT, receipt })),
    replay: stored.replay.map(({ round, battle }) => ({ round, battles: [battle] })),
  })
}

export function buildServer({ databaseUrl = process.env.DATABASE_URL, logger = true, store }: ServerOptions = {}) {
  const app = Fastify({ logger, logController: new LogController({ disableRequestLogging: true }) })
  const roomStore = store ?? (databaseUrl ? createPostgresStore(databaseUrl, app.log) : undefined)
  const rooms = new Map<string, Room>()

  function addRoom(stored: StoredRoom) {
    rooms.set(stored.roomId, new Room(stored, roomStore, app.log))
  }

  function findRoom(roomId: string) {
    return sessionSchema.shape.roomId.safeParse(roomId).success ? rooms.get(roomId) : undefined
  }

  app.addHook('onReady', async () => {
    if (!roomStore) return
    for (const row of await roomStore.load()) {
      const stored = restoreRoom(row)
      if (stored) addRoom(stored)
      else app.log.warn({ roomId: row.roomId }, 'Room metadata is incompatible with this server')
    }
    app.log.info({ rooms: rooms.size }, 'Rooms restored')
  })

  app.addHook('onClose', async () => {
    await Promise.all([...rooms.values()].map(room => room.close()))
    await roomStore?.close()
  })

  app.setErrorHandler<FastifyError>((err, request, reply) => {
    if (err.statusCode && err.statusCode >= 400 && err.statusCode < 500) {
      return reply.code(err.statusCode).send({ message: '请求格式无效。' })
    }
    request.log.error({ err }, 'HTTP request failed')
    return reply.code(500).send({ message: REQUEST_ERROR })
  })

  app.register(fastifyWebsocket, {
    options: { maxPayload: 4_096 },
    async preClose() {
      for (const socket of app.websocketServer.clients) socket.terminate()
      await new Promise<void>((resolve, reject) => {
        app.websocketServer.close(err => err ? reject(err) : resolve())
      })
    },
  })
  app.register(async server => {
    server.get('/api/health', () => ({ ok: true, ...VERSIONS }))

    server.post('/api/rooms', { bodyLimit: 4_096 }, async (request, reply) => {
      const body = createRoomSchema.safeParse(request.body)
      if (!body.success) return reply.code(400).send({ message: '房间参数无效。' })

      const roomId = randomUUID()
      const token = randomBytes(32).toString('hex')
      const seed = body.data.seed ?? randomInt(0x1_0000_0000)
      const seats = Array.from({ length: MAX_PLAYERS }, (_, seat): RoomSeat =>
        seat === HOST_SEAT ? { kind: 'human', tokenHash: hashRoomToken(token) } : { kind: 'ai' })
      const stored: StoredRoom = {
        roomId, seed, ...VERSIONS, seats, state: null, receipts: [], replay: [],
      }
      await roomStore?.save(stored)
      addRoom(stored)
      return reply.code(201).header('Cache-Control', 'no-store').send({ roomId, token })
    })

    server.post<{ Params: { roomId: string } }>('/api/rooms/:roomId/join', { bodyLimit: 4_096 }, async (request, reply) => {
      reply.header('Cache-Control', 'no-store')
      const room = findRoom(request.params.roomId)
      if (!room) return reply.code(404).send({ message: '房间不存在。' })

      const invite = inviteSchema.safeParse(request.body)
      if (!invite.success) return reply.code(400).send({ message: '邀请格式无效。' })
      const session = await room.claimInvite(invite.data)
      if (!session) return reply.code(409).send({ message: '邀请已失效，请向房主索取新的链接。' })
      return reply.code(201).send(session)
    })

    server.get<{ Params: { roomId: string } }>('/api/rooms/:roomId/replay', async (request, reply) => {
      reply.header('Cache-Control', 'no-store')
      const room = findRoom(request.params.roomId)
      if (!room) return reply.code(404).send({ message: '房间不存在。' })

      const token = sessionSchema.shape.token.safeParse(/^Bearer (.+)$/i.exec(request.headers.authorization ?? '')?.[1])
      const replay = token.success && await room.replay(token.data)
      if (!replay) {
        return reply.code(401).header('WWW-Authenticate', 'Bearer').send({ message: '房间凭证无效。' })
      }
      return replay
    })

    server.get<{ Params: { roomId: string } }>('/ws/:roomId', { websocket: true }, (socket, request) => {
      const roomId = request.params.roomId
      const room = findRoom(roomId)
      if (!room) {
        rejectSocket(socket, 4404, '房间不存在。')
        return
      }

      socket.on('close', () => room.disconnect(socket))
      socket.on('message', (data, isBinary) => {
        let input: unknown
        try {
          if (!isBinary) input = JSON.parse(data.toString())
        } catch {
          // The protocol validator handles invalid JSON and unsupported frames alike.
        }
        const result = clientMessageSchema.safeParse(input)
        if (!result.success) {
          sendMessage(socket, { type: 'Error', message: '无效的房间消息。' })
          return
        }

        void room.receive(socket, result.data)
      })
    })
  })

  if (statSync(CLIENT_DIST, { throwIfNoEntry: false })?.isDirectory()) {
    app.register(fastifyStatic, { root: CLIENT_DIST })
  }

  return app
}
