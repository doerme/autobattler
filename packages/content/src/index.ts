import type { Keyword } from '@autobattler/protocol'
import recruits from './recruits.json' with { type: 'json' }
import nonShop from './non-shop.json' with { type: 'json' }

export { heroRoster, heroes } from './heroes.ts'
export type { HeroId } from './heroes.ts'

export const CONTENT_VERSION = '0.5.0'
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

export type Race = 'NONE' | 'BEAST' | 'MECHANICAL' | 'DEMON' | 'DRAGON' | 'MURLOC'
export type EffectValue = number | readonly [number, number]

export function effectValue(value: EffectValue | undefined, golden: boolean): number {
  return typeof value === 'number' ? value : value?.[golden ? 1 : 0] ?? 0
}

export type BuffTarget = 'self' | 'subject' | 'adjacent' | 'allAllies' | 'randomAlly' | 'taunts'
  | { race: Race; mode: 'all' | 'random' | 'chosen'; others?: true }
  | { oneEach: Race[] }

export interface BuffEffect {
  kind: 'buff'
  target: BuffTarget
  attack?: EffectValue
  health?: EffectValue
  keyword?: Keyword
  scale?: 'friendlyDragons' | 'pastPogos' | 'damageTaken' | 'sourceAttack'
  repeats?: EffectValue
}

export interface SummonEffect {
  kind: 'summon'
  count: EffectValue
  pool: { unitId: string; golden?: true } | 'twoMana' | 'legendary' | 'deathrattle' | 'demons' | 'fallenMechs'
  side?: 'enemy'
  keyword?: Keyword
  scale?: 'sourceAttack'
}

export interface DamageEffect {
  kind: 'damage'
  target: 'randomEnemy' | 'all' | 'firstEnemy'
  amount: EffectValue
  scale?: 'friendlyDragons'
  repeats?: EffectValue
}

type Battlecry = BuffEffect | SummonEffect
  | { kind: 'heroDamage'; amount: EffectValue }
  | { kind: 'discover' | 'adapt'; race: Race; count: EffectValue }
  | { kind: 'copyOpponent'; count: EffectValue }

export interface UnitEffects {
  battlecry?: Battlecry
  deathrattle?: BuffEffect | SummonEffect | DamageEffect
  turnStart?: BuffEffect & { afterWin?: true }
  turnEnd?: BuffEffect
  combatStart?: DamageEffect
  onPlay?: { condition: 'battlecry' | 'deathrattle' | { race: Race }; buff: BuffEffect; heroDamage?: EffectValue }
  onHeroDamage?: BuffEffect
  onDamage?: SummonEffect
  onAllyDeath?: { race: Race; action: BuffEffect | SummonEffect | DamageEffect }
  onAllyKill?: { race: Race; buff: BuffEffect }
  onShieldLost?: BuffEffect & { othersOnly?: true }
  onSummon?: { race: Race; buff: BuffEffect; combatOnly?: true }
  attackMultiplier?: EffectValue
  overkill?: SummonEffect | DamageEffect
  cleave?: true
  attackTarget?: 'lowestAttack'
  aura?: { race: Race; attack: EffectValue; health?: EffectValue; scope?: 'both'; perUnit?: true; heroImmune?: true }
  multipliers?: { summon?: EffectValue; battlecry?: EffectValue; deathrattle?: EffectValue }
  sell?: { attack: EffectValue; health: EffectValue }
  transformInBench?: true
}

export interface UnitDefinition {
  id: string
  name: string
  tier: number
  attack: number
  health: number
  race: Race
  text: string
  goldenText?: string
  keywords?: Keyword[]
  goldenKeywords?: Keyword[]
  effects?: UnitEffects
  manaCost?: number
  legendary?: true
  sourceId?: string
  dbfId?: number
}

export const recruitUnits: readonly UnitDefinition[] = recruits as UnitDefinition[]
const tokens = nonShop.tokens as UnitDefinition[]

export const units: Readonly<Record<string, UnitDefinition>> = Object.fromEntries(
  [...recruitUnits, ...tokens].map(unit => [unit.id, unit]),
)

export const summonPools = {
  twoMana: recruitUnits.filter(unit => unit.manaCost === 2),
  legendary: recruitUnits.filter(unit => unit.legendary),
  deathrattle: recruitUnits.filter(unit => unit.effects?.deathrattle),
  demons: recruitUnits.filter(unit => unit.race === 'DEMON'),
}
