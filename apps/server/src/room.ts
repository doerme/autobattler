import { createHash, randomBytes, timingSafeEqual } from 'node:crypto'
import type { FastifyBaseLogger } from 'fastify'
import type { WebSocket } from '@fastify/websocket'
import { advanceMatch, applyCommand, battleFor, createMatch, snapshotFor } from '@autobattler/game-core'
import { HOST_SEAT, PROTOCOL_VERSION } from '@autobattler/protocol'
import type { clientMessageSchema, CommandMessage, Invite, LobbyCommand, LobbySnapshot, Receipt, ServerMessage, Session, Snapshot } from '@autobattler/protocol'
import type { RoomStore, StoredRoom } from './room-store.ts'

const TIMER_RETRY_MS = 1_000
const MAX_TIMER_MS = 2_147_483_647
export const ROOM_RETENTION_MS = 24 * 60 * 60 * 1_000
const MAX_RECEIPTS = 1_024
export const REQUEST_ERROR = '服务器暂时无法处理请求，请重试。'

export function hashRoomToken(token: string): string {
  return createHash('sha256').update(token).digest('hex')
}

function matchesHash(expected: string | undefined, actual: Buffer): boolean {
  if (!expected) return false
  const hash = Buffer.from(expected, 'hex')
  return hash.length === actual.length && timingSafeEqual(hash, actual)
}

export function sendMessage(socket: WebSocket, message: ServerMessage) {
  if (socket.readyState === socket.OPEN) socket.send(JSON.stringify(message))
}

export function rejectSocket(socket: WebSocket, code: number, message: string) {
  sendMessage(socket, { type: 'Error', message })
  socket.close(code, message)
}

export class Room {
  private stored: StoredRoom
  private readonly store: RoomStore | undefined
  private readonly log: FastifyBaseLogger
  private readonly onExpire: () => void
  private readonly clients = new Map<WebSocket, { seat?: number; shopTripleHints: boolean }>()
  private pending: Promise<void> = Promise.resolve()
  private timer: NodeJS.Timeout | undefined
  private closing = false

  constructor(stored: StoredRoom, store: RoomStore | undefined, log: FastifyBaseLogger, onExpire: () => void) {
    this.stored = { ...stored, receipts: stored.receipts.slice(-MAX_RECEIPTS) }
    this.store = store
    this.log = log.child({ roomId: stored.roomId })
    this.onExpire = onExpire
    this.armTimer()
  }

  get expired() {
    const { expiresAt } = this.stored
    return expiresAt != null && expiresAt <= Date.now()
  }

  connect(socket: WebSocket, shopTripleHints: boolean) {
    this.clients.set(socket, { shopTripleHints })
  }

  private seatForToken(token: string): number {
    const actual = Buffer.from(hashRoomToken(token), 'hex')
    return this.stored.seats.findIndex(seat => seat.kind === 'human' && matchesHash(seat.tokenHash, actual))
  }

  replay(token: string) {
    return this.enqueue(() => {
      const seat = this.seatForToken(token)
      if (this.expired || seat < 0) return
      const { seed, protocolVersion, rulesVersion, contentVersion, replay } = this.stored
      const battles = replay.flatMap(({ round, battles }) => {
        const battle = battleFor(battles, seat)
        return battle ? [{ round, battle }] : []
      })
      return { seed, protocolVersion, rulesVersion, contentVersion, battles }
    })
  }

  claimInvite({ seat, token: inviteToken }: Invite): Promise<Session | undefined> {
    return this.enqueue(async () => {
      const { roomId, seats, state } = this.stored
      const slot = seats[seat]
      if (this.closing || this.expired || state || slot?.kind !== 'human' || slot.tokenHash ||
          !matchesHash(slot.inviteHash, Buffer.from(hashRoomToken(inviteToken), 'hex'))) return

      const token = randomBytes(32).toString('hex')
      const claimed = { kind: 'human', tokenHash: hashRoomToken(token) } as const
      await this.commit({ ...this.stored, seats: seats.with(seat, claimed) })
      this.broadcastSnapshot()
      return { roomId, token }
    })
  }

  receive(socket: WebSocket, message: ReturnType<typeof clientMessageSchema.parse>) {
    return this.enqueue(async () => {
      const client = this.clients.get(socket)
      if (!client || this.closing || socket.readyState !== socket.OPEN) return
      if (this.expired) {
        rejectSocket(socket, 4404, '房间已过期。')
        return
      }
      if (message.type === 'Join') {
        if (message.protocolVersion !== PROTOCOL_VERSION) {
          rejectSocket(socket, 4003, '协议版本不匹配，请刷新页面。')
          return
        }
        const seat = this.seatForToken(message.token)
        if (seat < 0 || (client.seat !== undefined && client.seat !== seat)) {
          rejectSocket(socket, 4401, '房间凭证无效。')
          return
        }
        await this.advanceIfDue()
        if (socket.readyState !== socket.OPEN) return
        client.seat = seat
        sendMessage(socket, this.snapshot(seat, Date.now(), client.shopTripleHints))
        return
      }

      const { seat } = client
      if (seat === undefined) {
        rejectSocket(socket, 4401, '请先加入房间。')
        return
      }
      await this.command(socket, seat, message)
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
    const deadline = this.stored.expiresAt ?? this.stored.state?.deadline
    if (this.closing || deadline == null) return

    const delay = Math.min(MAX_TIMER_MS, Math.max(deadline - Date.now(), retryDelay))
    this.timer = setTimeout(() => {
      this.timer = undefined
      void this.enqueue(async () => {
        if (this.closing) return
        try {
          if (this.expired) {
            for (const socket of this.clients.keys()) rejectSocket(socket, 4404, '房间已过期。')
            this.clients.clear()
            await this.store?.delete(this.stored.roomId)
            this.onExpire()
            return
          }
          if (!await this.advanceIfDue()) this.armTimer()
        } catch (err) {
          this.log.error({ err }, 'Room timer failed')
          this.armTimer(TIMER_RETRY_MS)
        }
      })
    }, delay).unref()
  }

  private async advanceIfDue(): Promise<boolean> {
    const now = Date.now()
    const current = this.stored.state
    if (!current || current.deadline === null || now < current.deadline) return false

    const state = structuredClone(current)
    if (!advanceMatch(state, now)) return false
    await this.commit({ ...this.stored, state })
    this.broadcastSnapshot()
    return true
  }

  private async command(socket: WebSocket, seat: number, { commandId, phaseId, command }: CommandMessage) {
    const prior = this.stored.receipts.find(entry => entry.seat === seat && entry.receipt.commandId === commandId)
    if (prior) {
      sendMessage(socket, prior.receipt)
      return
    }

    await this.advanceIfDue()
    const current = this.stored.state
    let next = this.stored
    let invite: Invite | undefined
    let reason: string | null = '对局阶段已更新，请重试。'
    if (phaseId === (current?.phaseId ?? 0)) {
      if (command.type === 'SetSeat' || command.type === 'CreateInvite' || command.type === 'StartMatch') {
        const update = this.updateLobby(seat, command)
        if (typeof update === 'string') reason = update
        else {
          next = update.next
          invite = update.invite
          reason = null
        }
      } else if (current) {
        const state = structuredClone(current)
        reason = applyCommand(state, seat, command, Date.now())
        if (reason === null) next = { ...next, state }
      } else {
        reason = '请等待房主开始对局。'
      }
    }
    const receipt: Receipt = reason === null
      ? { type: 'Receipt', commandId, accepted: true }
      : { type: 'Receipt', commandId, accepted: false, reason }

    await this.commit({ ...next, receipts: [...next.receipts.slice(1 - MAX_RECEIPTS), { seat, receipt }] })
    this.log.debug({ seat, commandType: command.type, accepted: receipt.accepted, phaseId }, 'Room command committed')
    if (invite) sendMessage(socket, { type: 'Invite', ...invite })
    sendMessage(socket, receipt)
    this.broadcastSnapshot()
  }

  private updateLobby(actor: number, command: LobbyCommand): string | { next: StoredRoom; invite?: Invite } {
    const { seats, state, seed } = this.stored
    if (state) return '对局已开始，席位已锁定。'
    if (actor !== HOST_SEAT) return '只有房主可以管理席位和开始对局。'

    if (command.type === 'StartMatch') {
      if (seats.some(slot => slot.kind === 'human' && !slot.tokenHash)) return '请等待真人加入，或将空席位改为 AI。'
      const humanSeats = seats.flatMap((slot, seat) => (slot.kind === 'human' ? [seat] : []))
      return { next: { ...this.stored, state: createMatch(seed, Date.now(), humanSeats) } }
    }

    const { seat } = command
    const slot = seats[seat]
    if (command.type === 'SetSeat') {
      if (slot.kind === command.kind) return { next: this.stored }
      return {
        next: {
          ...this.stored, seats: seats.with(seat, { kind: command.kind }),
          receipts: this.stored.receipts.filter(entry => entry.seat !== seat),
        },
      }
    }

    if (slot.kind !== 'human' || slot.tokenHash) return '只能邀请真人加入空的真人席位。'
    const token = randomBytes(32).toString('hex')
    return {
      next: { ...this.stored, seats: seats.with(seat, { kind: 'human', inviteHash: hashRoomToken(token) }) },
      invite: { seat, token },
    }
  }

  private async commit(next: StoredRoom) {
    const previous = this.stored
    const { state } = next
    if (state && !previous.state) next = { ...next, expiresAt: null }
    if (state?.phase === 'finished' && previous.state?.phase !== 'finished') {
      next = { ...next, expiresAt: Date.now() + ROOM_RETENTION_MS }
    }
    if (state?.phase === 'combat' && previous.state?.phase !== 'combat') {
      next = { ...next, replay: [...previous.replay, { round: state.round, battles: state.battles }] }
    }

    // The engine mutates its input. Publish only the copy saved with its receipt and replay.
    await this.store?.save(next)
    this.stored = next
    if (state && state.phaseId !== previous.state?.phaseId) {
      this.log.info({ round: state.round, phase: state.phase, phaseId: state.phaseId }, 'Room phase advanced')
    }
    this.armTimer()
  }

  private snapshot(seat: number, now: number, shopTripleHints: boolean): LobbySnapshot | Snapshot {
    const { state, seats, contentVersion, rulesVersion } = this.stored
    if (state) {
      const snapshot = snapshotFor(state, seat, now)
      // Older clients strictly validate the fields in shop actions.
      if (!shopTripleHints && snapshot.you.shopActions) {
        for (const action of Object.values(snapshot.you.shopActions)) delete action.completesTriple
      }
      return { ...snapshot, rulesVersion }
    }
    return {
      type: 'Lobby', phaseId: 0, protocolVersion: PROTOCOL_VERSION, contentVersion, you: { seat },
      players: seats.map((slot, seat) => ({ seat, kind: slot.kind, joined: slot.kind === 'human' && !!slot.tokenHash })),
    }
  }

  private broadcastSnapshot() {
    const now = Date.now()
    for (const [socket, { seat, shopTripleHints }] of this.clients) {
      if (seat === undefined) continue
      if (this.stored.seats[seat].kind === 'ai') {
        this.clients.delete(socket)
        rejectSocket(socket, 4401, '房主已将你的席位改为 AI。')
      } else {
        sendMessage(socket, this.snapshot(seat, now, shopTripleHints))
      }
    }
  }
}
