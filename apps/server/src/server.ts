import { randomBytes, randomInt, randomUUID } from 'node:crypto'
import { statSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import fastifyCors from '@fastify/cors'
import fastifyStatic from '@fastify/static'
import fastifyWebsocket from '@fastify/websocket'
import Fastify, { LogController } from 'fastify'
import type { FastifyError } from 'fastify'
import { CONTENT_VERSION, getContent } from '@autobattler/content'
import { isUntimedRecruit, RULES_VERSION } from '@autobattler/game-core'
import { arenaIds, clientMessageSchema, createRoomSchema, HOST_SEAT, inviteSchema, MAX_PLAYERS, PROTOCOL_VERSION, sessionSchema } from '@autobattler/protocol'
import { hashRoomToken, rejectSocket, REQUEST_ERROR, Room, ROOM_RETENTION_MS, sendMessage } from './room.ts'
import { createPostgresStore } from './room-store.ts'
import type { RoomSeat, RoomStore, StoredRoom } from './room-store.ts'

interface ServerOptions {
  clientUrl?: string
  additionalClientOrigins?: string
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

function restoreRoom(stored: StoredRoom): StoredRoom | undefined {
  const { seed, protocolVersion, rulesVersion, contentVersion, state, seats } = stored
  if (protocolVersion !== PROTOCOL_VERSION || rulesVersion !== RULES_VERSION || contentVersion !== CONTENT_VERSION) return
  if (seed === undefined || !createRoomSchema.shape.seed.safeParse(seed).success || seats?.length !== MAX_PLAYERS) return
  if (state !== null && (state?.players?.length !== MAX_PLAYERS || !arenaIds.includes(state.arenaId))) return
  return stored
}

export function buildServer({
  clientUrl = process.env.GAME_CLIENT_URL,
  additionalClientOrigins = process.env.GAME_ADDITIONAL_CLIENT_ORIGINS,
  databaseUrl = process.env.DATABASE_URL, logger = true, store,
}: ServerOptions = {}) {
  const app = Fastify({ logger, logController: new LogController({ disableRequestLogging: true }) })
  const client = clientUrl ? new URL(clientUrl) : undefined
  const configuredOrigins = (additionalClientOrigins ?? '').split(',')
    .map(origin => origin.trim())
    .filter(Boolean)
  const clientOrigins = configuredOrigins.includes('*') ? '*' : configuredOrigins.map(origin => {
      const url = new URL(origin)
      if (url.protocol !== 'https:') throw new Error('GAME_ADDITIONAL_CLIENT_ORIGINS requires HTTPS origins')
      return url.origin
    })
  if (client && Array.isArray(clientOrigins)) clientOrigins.push(client.origin)
  const roomStore = store ?? (databaseUrl ? createPostgresStore(databaseUrl, app.log) : undefined)
  const rooms = new Map<string, Room>()

  if (clientOrigins.length) {
    app.register(fastifyCors, {
      origin: clientOrigins,
      methods: ['GET', 'POST'],
      allowedHeaders: ['Authorization', 'Content-Type'],
    })
  }

  function addRoom(stored: StoredRoom) {
    const { roomId } = stored
    rooms.set(roomId, new Room(stored, roomStore, app.log, () => rooms.delete(roomId)))
  }

  function findRoom(roomId: string) {
    if (!sessionSchema.shape.roomId.safeParse(roomId).success) return
    const room = rooms.get(roomId)
    if (room && !room.expired) return room
  }

  app.addHook('onReady', async () => {
    if (!roomStore) return
    const now = Date.now()
    for (const row of await roomStore.load(now)) {
      const stored = restoreRoom(row)
      if (!stored) {
        app.log.warn({ roomId: row.roomId }, 'Room metadata is incompatible with this server')
        continue
      }
      if (stored.expiresAt === undefined && (!stored.state || stored.state.phase === 'finished')) {
        stored.expiresAt = now + ROOM_RETENTION_MS
        await roomStore.save(stored)
      }
      if (stored.state && stored.state.deadline !== null && isUntimedRecruit(stored.state)) {
        stored.state.deadline = null
        await roomStore.save(stored)
      }
      addRoom(stored)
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
    server.get('/api/content', (_request, reply) => reply.header('Cache-Control', 'no-cache').send(getContent()))

    server.post('/api/rooms', { bodyLimit: 4_096 }, async (request, reply) => {
      const body = createRoomSchema.safeParse(request.body)
      if (!body.success) return reply.code(400).send({ message: '房间参数无效。' })

      const roomId = randomUUID()
      const token = randomBytes(32).toString('hex')
      const seed = body.data.seed ?? randomInt(0x1_0000_0000)
      const seats = Array.from({ length: MAX_PLAYERS }, (_, seat): RoomSeat =>
        seat === HOST_SEAT ? { kind: 'human', tokenHash: hashRoomToken(token) } : { kind: 'ai' })
      const stored: StoredRoom = {
        roomId, seed, expiresAt: Date.now() + ROOM_RETENTION_MS, ...VERSIONS, seats, state: null, receipts: [], replay: [],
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
      if (!session && room.expired) return reply.code(404).send({ message: '房间不存在。' })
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
        if (room.expired) return reply.code(404).send({ message: '房间不存在。' })
        return reply.code(401).header('WWW-Authenticate', 'Bearer').send({ message: '房间凭证无效。' })
      }
      return replay
    })

    server.get<{ Params: { roomId: string }; Querystring: { shopTripleHints?: string } }>('/ws/:roomId', { websocket: true }, (socket, request) => {
      const roomId = request.params.roomId
      const room = findRoom(roomId)
      if (!room) {
        rejectSocket(socket, 4404, '房间不存在。')
        return
      }

      room.connect(socket, request.query.shopTripleHints === '1')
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

  if (client) {
    app.get('/', (request, reply) => {
      const destination = new URL(client)
      destination.search = new URL(request.url, client).search
      return reply.redirect(destination.href)
    })
  } else if (statSync(CLIENT_DIST, { throwIfNoEntry: false })?.isDirectory()) {
    app.register(fastifyStatic, { root: CLIENT_DIST })
  }

  return app
}
