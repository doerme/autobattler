import pg from 'pg'
import type { FastifyBaseLogger } from 'fastify'
import type { MatchState } from '@autobattler/game-core'
import type { BattleView, Receipt } from '@autobattler/protocol'

export interface RoomVersions {
  protocolVersion: number
  rulesVersion: string
  contentVersion: string
}

interface RoomProvenance extends RoomVersions {
  seed: number
}

export type RoomSeat = { kind: 'ai' } | { kind: 'human'; tokenHash?: string; inviteHash?: string }

export interface StoredRoom extends RoomProvenance {
  roomId: string
  seats: RoomSeat[]
  state: MatchState | null
  receipts: { seat: number; receipt: Receipt }[]
  replay: { round: number; battles: BattleView[]; versions?: RoomVersions }[]
}

interface PreviousRoom extends Partial<RoomProvenance> {
  roomId: string
  tokenHash: string
  state: Omit<MatchState, 'players'> & { players: Omit<MatchState['players'][number], 'kind' | 'ready'>[] }
  receipts: Receipt[]
  replay: { round: number; battle: BattleView }[]
}

export type PersistedRoom = StoredRoom | PreviousRoom

export interface RoomStore {
  load(): Promise<PersistedRoom[]>
  save(room: StoredRoom): Promise<void>
  close(): Promise<void>
}

export function createPostgresStore(connectionString: string, log: FastifyBaseLogger): RoomStore {
  const pool = new pg.Pool({ connectionString, connectionTimeoutMillis: 5_000, statement_timeout: 5_000 })
  pool.on('error', err => log.error({ err }, 'Idle PostgreSQL connection failed'))

  return {
    async load() {
      await pool.query(`
        CREATE TABLE IF NOT EXISTS autobattler_rooms (
          room_id uuid PRIMARY KEY,
          payload jsonb NOT NULL
        )
      `)
      const { rows } = await pool.query<{ payload: PersistedRoom }>('SELECT payload FROM autobattler_rooms')
      return rows.map(row => row.payload)
    },
    async save(room) {
      await pool.query(`
        INSERT INTO autobattler_rooms (room_id, payload) VALUES ($1, $2)
        ON CONFLICT (room_id) DO UPDATE SET payload = EXCLUDED.payload
      `, [room.roomId, JSON.stringify(room)])
    },
    close: () => pool.end(),
  }
}
