import { createHash, timingSafeEqual } from 'node:crypto'
import type { FastifyBaseLogger } from 'fastify'
import type { WebSocket } from '@fastify/websocket'
import { advanceMatch, applyCommand, snapshotFor } from '@autobattler/game-core'
import { PROTOCOL_VERSION } from '@autobattler/protocol'
import type { clientMessageSchema, CommandMessage, Receipt, Snapshot } from '@autobattler/protocol'
import type { RoomStore, StoredRoom } from './room-store.ts'

const SEAT = 0
const TIMER_RETRY_MS = 1_000
const MAX_TIMER_MS = 2_147_483_647
export const REQUEST_ERROR = '服务器暂时无法处理请求，请重试。'

type ServerMessage = Snapshot | Receipt | { type: 'Error'; message: string }

export function hashRoomToken(token: string): string {
  return createHash('sha256').update(token).digest('hex')
}

export function sendMessage(socket: WebSocket, message: ServerMessage) {
  if (socket.readyState === socket.OPEN) socket.send(JSON.stringify(message))
}

export function rejectSocket(socket: WebSocket, code: number, message: string) {
  sendMessage(socket, { type: 'Error', message })
  socket.close(code)
}

export class Room {
  private stored: StoredRoom
  private readonly store: RoomStore | undefined
  private readonly log: FastifyBaseLogger
  private readonly clients = new Set<WebSocket>()
  private pending: Promise<void> = Promise.resolve()
  private timer: NodeJS.Timeout | undefined
  private closing = false

  constructor(stored: StoredRoom, store: RoomStore | undefined, log: FastifyBaseLogger) {
    this.stored = stored
    this.store = store
    this.log = log.child({ roomId: stored.roomId })
    this.armTimer()
  }

  authorizes(token: string): boolean {
    const expected = Buffer.from(this.stored.tokenHash, 'hex')
    const actual = Buffer.from(hashRoomToken(token), 'hex')
    return expected.length === actual.length && timingSafeEqual(expected, actual)
  }

  replay() {
    return this.enqueue(() => {
      const { seed, protocolVersion, rulesVersion, contentVersion, replay: battles } = this.stored
      return { seed, protocolVersion, rulesVersion, contentVersion, battles }
    })
  }

  receive(socket: WebSocket, message: ReturnType<typeof clientMessageSchema.parse>) {
    return this.enqueue(async () => {
      if (this.closing || socket.readyState !== socket.OPEN) return
      if (message.type === 'Join') {
        if (message.protocolVersion !== PROTOCOL_VERSION) {
          rejectSocket(socket, 4003, '协议版本不匹配，请刷新页面。')
          return
        }
        if (!this.authorizes(message.token)) {
          rejectSocket(socket, 4401, '房间凭证无效。')
          return
        }
        await this.advanceIfDue()
        if (socket.readyState !== socket.OPEN) return
        this.clients.add(socket)
        sendMessage(socket, snapshotFor(this.stored.state, SEAT, Date.now()))
        return
      }

      if (!this.clients.has(socket)) {
        rejectSocket(socket, 4401, '请先加入房间。')
        return
      }
      await this.command(socket, message)
    }).catch(err => {
      this.log.error({ err, messageType: message.type }, 'WebSocket room message failed')
      if (message.type === 'Join') rejectSocket(socket, 1011, REQUEST_ERROR)
      else sendMessage(socket, { type: 'Error', message: REQUEST_ERROR })
    })
  }

  disconnect(socket: WebSocket) {
    this.clients.delete(socket)
  }

  async close() {
    this.closing = true
    clearTimeout(this.timer)
    await this.pending
  }

  private enqueue<T>(work: () => T | Promise<T>): Promise<T> {
    const result = this.pending.then(work)
    this.pending = result.then(() => {}, () => {})
    return result
  }

  private armTimer(retryDelay = 0) {
    clearTimeout(this.timer)
    const { deadline } = this.stored.state
    if (this.closing || deadline === null) return

    const delay = Math.min(MAX_TIMER_MS, Math.max(deadline - Date.now(), retryDelay))
    this.timer = setTimeout(() => {
      this.timer = undefined
      void this.enqueue(async () => {
        if (this.closing) return
        try {
          if (!await this.advanceIfDue()) this.armTimer()
        } catch (err) {
          this.log.error({ err }, 'Automatic phase advance failed')
          this.armTimer(TIMER_RETRY_MS)
        }
      })
    }, delay).unref()
  }

  private async advanceIfDue(): Promise<boolean> {
    const now = Date.now()
    const { deadline } = this.stored.state
    if (deadline === null || now < deadline) return false

    const state = structuredClone(this.stored.state)
    if (!advanceMatch(state, now)) return false
    await this.commit(state)
    this.broadcastSnapshot()
    return true
  }

  private async command(socket: WebSocket, { commandId, phaseId, command }: CommandMessage) {
    const prior = this.stored.receipts.find(receipt => receipt.commandId === commandId)
    if (prior) {
      sendMessage(socket, prior)
      return
    }

    await this.advanceIfDue()
    let state = this.stored.state
    let reason: string | null = '对局阶段已更新，请重试。'
    if (phaseId === state.phaseId) {
      const candidate = structuredClone(state)
      reason = applyCommand(candidate, SEAT, command, Date.now())
      if (reason === null) state = candidate
    }
    const receipt: Receipt = reason === null
      ? { type: 'Receipt', commandId, accepted: true }
      : { type: 'Receipt', commandId, accepted: false, reason }

    await this.commit(state, receipt)
    this.log.debug({ commandType: command.type, accepted: receipt.accepted, phaseId }, 'Room command committed')
    sendMessage(socket, receipt)
    this.broadcastSnapshot()
  }

  private async commit(state: StoredRoom['state'], receipt?: Receipt) {
    const previous = this.stored
    let replay = previous.replay
    if (state.phase === 'combat' && previous.state.phase !== 'combat') {
      const { battle } = snapshotFor(state, SEAT, Date.now())
      if (battle) replay = [...replay, { round: state.round, battle }]
    }
    const next = {
      ...previous, state, replay,
      receipts: receipt ? [...previous.receipts, receipt] : previous.receipts,
    }

    // The engine mutates its input. Publish only the copy saved with its receipt and replay.
    await this.store?.save(next)
    this.stored = next
    if (state.phaseId !== previous.state.phaseId) {
      this.log.info({ round: state.round, phase: state.phase, phaseId: state.phaseId }, 'Room phase advanced')
    }
    this.armTimer()
  }

  private broadcastSnapshot() {
    if (this.clients.size === 0) return
    const snapshot = snapshotFor(this.stored.state, SEAT, Date.now())
    for (const socket of this.clients) sendMessage(socket, snapshot)
  }
}
