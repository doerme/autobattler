import pg from 'pg'
import type { FastifyBaseLogger } from 'fastify'
import type { MatchState } from '@autobattler/game-core'
import type { BattleView, Receipt } from '@autobattler/protocol'

export type RoomSeat = { kind: 'ai' } | { kind: 'human'; tokenHash?: string; inviteHash?: string }

export interface StoredRoom {
  roomId: string
  seed: number
  expiresAt?: number | null
  protocolVersion: number
  rulesVersion: string
  contentVersion: string
  seats: RoomSeat[]
  state: MatchState | null
  receipts: { seat: number; receipt: Receipt }[]
  replay: { round: number; battles: BattleView[] }[]
}

export interface RoomStore {
  load(now: number): Promise<StoredRoom[]>
  save(room: StoredRoom): Promise<void>
  delete(roomId: string): Promise<void>
  close(): Promise<void>
}

export function createPostgresStore(connectionString: string, log: FastifyBaseLogger): RoomStore {
  const pool = new pg.Pool({ connectionString, connectionTimeoutMillis: 5_000, statement_timeout: 5_000 })
  pool.on('error', err => log.error({ err }, 'Idle PostgreSQL connection failed'))

  return {
    async load(now) {
      await pool.query(`
        CREATE TABLE IF NOT EXISTS autobattler_rooms (
          room_id uuid PRIMARY KEY,
          payload jsonb NOT NULL
        )
      `)
      await pool.query(`
        DELETE FROM autobattler_rooms
        WHERE jsonb_typeof(payload -> 'expiresAt') = 'number'
          AND payload -> 'expiresAt' <= to_jsonb($1::bigint)
      `, [now])
      const { rows } = await pool.query<{ payload: StoredRoom }>('SELECT payload FROM autobattler_rooms')
      return rows.map(row => row.payload)
    },
    async save(room) {
      await pool.query(`
        INSERT INTO autobattler_rooms (room_id, payload) VALUES ($1, $2)
        ON CONFLICT (room_id) DO UPDATE SET payload = EXCLUDED.payload
      `, [room.roomId, JSON.stringify(room)])
    },
    async delete(roomId) {
      await pool.query('DELETE FROM autobattler_rooms WHERE room_id = $1', [roomId])
    },
    close: () => pool.end(),
  }
}
