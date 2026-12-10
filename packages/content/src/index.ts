import type { Keyword } from '@autobattler/protocol'
import recruits from './recruits.json' with { type: 'json' }

export const CONTENT_VERSION = '0.3.0'
export const economy = {
  startingHealth: 30,
  startingGold: 3,
  goldCap: 10,
  buy: 3,
  sell: 1,
  reroll: 1,
  shopSize: [3, 4, 4, 5, 5, 6],
  copies: [16, 12, 10, 8, 6, 4],
  upgrade: [5, 7, 8, 9, 10],
  recruitMs: 45_000,
  maxBattleMs: 20_000,
  maxRounds: 24,
  damageCap: 15,
} as const

export type VisualId = 'knight' | 'fox' | 'robot'

export type Effect =
  | { kind: 'grow'; attack: number }
  | { kind: 'recruitSummon' | 'deathSummon'; unitId: string; count: number }
  | { kind: 'buff'; target: 'mechanical' | 'strongestBeast' | 'adjacent'; attack: number; health: number; keyword?: Keyword }

export interface UnitDefinition {
  id: string
  name: string
  tier: number
  attack: number
  health: number
  visual: VisualId
  race: string
  text: string
  keywords?: Keyword[]
  effect?: Effect
  sourceId?: string
  dbfId?: number
}

export const recruitUnits = recruits as UnitDefinition[]

export const units: Readonly<Record<string, UnitDefinition>> = Object.fromEntries(
  recruitUnits.map(unit => [unit.id, unit]),
)
