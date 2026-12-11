import { minionRaces } from '@autobattler/protocol'
import type { Keyword, MinionRace } from '@autobattler/protocol'
import recruits from './recruits.json' with { type: 'json' }
import nonShop from './non-shop.json' with { type: 'json' }
import seasonRecruits from './season3-recruits.json' with { type: 'json' }
import seasonNonShop from './season3-non-shop.json' with { type: 'json' }
import seasonHeroes from './season3-heroes.json' with { type: 'json' }
import { heroes as legacyHeroes } from './heroes.ts'

export { heroRoster } from './heroes.ts'
export type { HeroId } from './heroes.ts'
export { minionRaces }
export type { MinionRace }

export const CONTENT_VERSION = '26.0.4.173781'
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

export const season3Economy = { ...economy, copies: seasonNonShop.copiesByTier, upgrade: seasonNonShop.upgradeCosts } as const

export type Race = 'NONE' | 'ALL' | MinionRace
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
  races?: Race[]
  requiredRaces?: MinionRace[]
  poolRaces?: MinionRace[]
  goldenAttack?: number
  goldenHealth?: number
  goldenTier?: number
  nativeGolden?: true
  buddy?: true
  text: string
  goldenText?: string
  keywords?: Keyword[]
  goldenKeywords?: Keyword[]
  effects?: UnitEffects
  recruitEffects?: unknown
  combatEffects?: unknown
  attachment?: true
  manaCost?: number
  legendary?: true
  sourceId?: string
  dbfId?: number
}

export const recruitUnits: readonly UnitDefinition[] = recruits as UnitDefinition[]
const tokens = nonShop.tokens as UnitDefinition[]
const oldUnits = [...recruitUnits, ...tokens]
const legacyIds = new Set(oldUnits.map(unit => unit.id))

export function season3UnitId(sourceId: string): string {
  return legacyIds.has(sourceId) ? `s3:${sourceId}` : sourceId
}

function season3References(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(season3References)
  if (!value || typeof value !== 'object') return value
  return Object.fromEntries(Object.entries(value).map(([key, entry]) => [
    key, key === 'unitId' && typeof entry === 'string' ? season3UnitId(entry) : season3References(entry),
  ]))
}

function season3Definition(row: UnitDefinition): UnitDefinition {
  return {
    ...row, id: season3UnitId(row.id), sourceId: row.sourceId ?? row.id,
    ...(row.effects && { effects: season3References(row.effects) as UnitEffects }),
    ...(row.combatEffects !== undefined ? { combatEffects: season3References(row.combatEffects) } : {}),
  }
}

export const season3RecruitUnits = (seasonRecruits as UnitDefinition[]).map(season3Definition)
export const season3Buddies = (seasonNonShop.buddies as UnitDefinition[]).map(season3Definition)
const season3Tokens = (seasonNonShop.tokens as UnitDefinition[]).map(season3Definition)
const season3Entries = [...season3RecruitUnits, ...season3Buddies, ...season3Tokens]
export const season3Units: Readonly<Record<string, UnitDefinition>> = Object.fromEntries(
  season3Entries.map(unit => [unit.sourceId!, unit]),
)

export function unitRaces(unit: UnitDefinition): readonly MinionRace[] {
  const races = unit.races ?? [unit.race]
  if (races.includes('ALL')) return minionRaces
  return races.filter((race): race is MinionRace => race !== 'ALL' && race !== 'NONE')
}

export function hasRace(unit: UnitDefinition, race: Race): boolean {
  if (race === 'ALL') return unit.race === 'ALL' || !!unit.races?.includes('ALL')
  const races = unitRaces(unit)
  return race === 'NONE' ? races.length === 0 : races.includes(race)
}

export function distinctRaceUnits<T extends { unitId: string }>(
  candidates: T[], races: readonly MinionRace[], choose: <V>(options: readonly V[]) => V | undefined,
  limit = races.length,
): T[] {
  const assigned = new Map<MinionRace, T>()
  function assign(unit: T, visited: Set<MinionRace>): boolean {
    const options = unitRaces(units[unit.unitId]).filter(race => races.includes(race) && !visited.has(race))
    // Free types are always preferable. Otherwise try to give the current holder another type.
    const free = choose(options.filter(race => !assigned.has(race)))
    if (free) {
      assigned.set(free, unit)
      return true
    }
    for (const race of options) {
      if (visited.has(race)) continue
      visited.add(race)
      if (!assign(assigned.get(race)!, visited)) continue
      assigned.set(race, unit)
      return true
    }
    return false
  }
  const available = [...candidates]
  while (assigned.size < limit && available.length) {
    const unit = choose(available)!
    available.splice(available.indexOf(unit), 1)
    assign(unit, new Set())
  }
  return [...assigned.values()]
}

export function shopUnitAvailable(unit: UnitDefinition, activeRaces: readonly MinionRace[]): boolean {
  const races = unit.poolRaces ?? unit.requiredRaces ?? unitRaces(unit)
  return races.length === 0 || races.some(race => activeRaces.includes(race))
}

export function undeadCreationOptions(tier: number, component: 'primary' | 'secondary', first?: string, festergut = false): UnitDefinition[] {
  const rules = seasonNonShop.undeadCreation
  const eternalSummoner = first === season3UnitId('BG25_009')
  return rules[component].map(id => season3Units[id]).filter(unit => unit.tier <= tier &&
    (!festergut || !rules.festergutExcluded.includes(unit.sourceId!)) &&
    (!eternalSummoner || !unit.keywords?.some(keyword => keyword === 'poisonous' || keyword === 'reborn')))
}

export function unitTier(unit: { unitId: string; golden?: boolean; creation?: { primary: string; secondary: string } }): number {
  if (unit.creation) return Math.max(units[unit.creation.primary].tier, units[unit.creation.secondary].tier)
  const definition = units[unit.unitId]
  return unit.golden ? definition.goldenTier ?? definition.tier : definition.tier
}

interface HeroText {
  id: string
  name: string
  description: string
  powerName?: string
}

type HeroPower = { kind: 'passive' }
  | { kind: 'active'; cost: number; target: 'none' | 'board' | 'shop' | 'owned' | 'any' }

export type HeroDefinition = HeroText & HeroPower & {
  armor?: number
  health?: number
  buddyId?: string
}

export type Season3Hero = HeroDefinition & {
  armor: number
  health: number
  buddyId: string
  powerId: string
  powerName: string
  highRankArmor?: number
  requiredRaces?: MinionRace[]
  excludedRaces?: MinionRace[]
  unlockTier?: number
}

export function heroAvailable(hero: Season3Hero, races: readonly MinionRace[]): boolean {
  return (!hero.requiredRaces?.length || hero.requiredRaces.some(race => races.includes(race))) &&
    !hero.excludedRaces?.some(race => races.includes(race))
}

export const season3Heroes = (seasonHeroes as Season3Hero[]).map(hero => ({ ...hero, buddyId: season3UnitId(hero.buddyId) }))
export const season3HeroById: Readonly<Record<string, Season3Hero>> = Object.fromEntries(season3Heroes.map(hero => [hero.id, hero]))
export const heroes: Readonly<Record<string, HeroDefinition>> = { ...legacyHeroes, ...season3HeroById }

export const season3Spells: Readonly<Record<string, { name: string; text: string; prizeTier?: number; action?: unknown; target?: unknown; spellcraft?: boolean }>> =
  Object.fromEntries(seasonNonShop.spells.map(spell => [spell.id, spell]))
export const season3HeroPowers = seasonNonShop.heroPowers
export const season3Quests = Object.fromEntries(seasonNonShop.quests.map(quest => [quest.id, quest]))
export const season3Rewards = Object.fromEntries(seasonNonShop.rewards.map(reward => [reward.id, reward]))
export const season3BuddyRules = seasonNonShop.buddyRules
export const season3BuddyDiscovery = season3Buddies.filter(buddy =>
  !season3BuddyRules.sharedDiscovery.excludedBuddyIds.includes(buddy.sourceId ?? buddy.id))

export const units: Readonly<Record<string, UnitDefinition>> = Object.fromEntries(
  [...oldUnits, ...season3Entries].map(unit => [unit.id, unit]),
)

export const summonPools = {
  twoMana: recruitUnits.filter(unit => unit.manaCost === 2),
  legendary: recruitUnits.filter(unit => unit.legendary),
  deathrattle: recruitUnits.filter(unit => unit.effects?.deathrattle),
  demons: recruitUnits.filter(unit => unit.race === 'DEMON'),
}
