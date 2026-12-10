import type { Keyword } from '@autobattler/protocol'
import recruits from './recruits.json' with { type: 'json' }

export const CONTENT_VERSION = '0.1.0'
export const economy = {
  startingHealth: 30,
  startingGold: 3,
  goldCap: 10,
  buy: 3,
  sell: 1,
  reroll: 1,
  shopSize: [3, 4, 4, 5],
  copies: [16, 12, 10, 8],
  upgrade: [5, 7, 8],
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
}

// The importer generates recruit stats from the original snapshot and the curated mappings.
export const recruitUnits = recruits as UnitDefinition[]
const tokens: UnitDefinition[] = [
  { id: 'fox-cub', name: '赤尾狐崽', tier: 1, attack: 1, health: 1, visual: 'fox', race: 'BEAST', text: '赤尾猎狐召唤的衍生随从。' },
  { id: 'broken-golem', name: '残甲傀儡', tier: 1, attack: 2, health: 1, visual: 'robot', race: 'MECHANICAL', text: '炉铸傀儡召唤的衍生随从。' },
  { id: 'frost-cub', name: '霜鬃幼兽', tier: 1, attack: 2, health: 2, visual: 'fox', race: 'BEAST', text: '霜鬃猎兽召唤的衍生随从。' },
]

export const units: Readonly<Record<string, UnitDefinition>> = Object.fromEntries(
  [...recruitUnits, ...tokens].map(unit => [unit.id, unit]),
)
