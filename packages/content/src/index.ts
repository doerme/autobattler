import { minionRaces } from '@autobattler/protocol'
import type { Keyword, MinionRace } from '@autobattler/protocol'
import type { ContentCatalog } from './catalog.ts'
export { CONTENT_VERSION, parseContent } from './catalog.ts'
export { minionRaces }
export type { ContentCatalog, MinionRace }

const economyDefaults = {
  startingHealth: 30,
  startingGold: 3,
  goldCap: 10,
  buy: 3,
  sell: 1,
  reroll: 1,
  shopSize: [3, 4, 4, 5, 5, 6],
  recruitMs: 45_000,
  battleStartDelayMs: 1_000,
  maxBattleMs: 20_000,
  maxRounds: 24,
  damageCap: 15,
} as const

export let economy: typeof economyDefaults & { copies: readonly number[]; upgrade: readonly number[] }

export type Race = 'NONE' | 'ALL' | MinionRace
export type EffectValue = number | readonly [number, number]

export function effectValue(value: EffectValue | undefined, golden: boolean): number {
  return typeof value === 'number' ? value : value?.[golden ? 1 : 0] ?? 0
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
  prizeTier?: number
  recruitEffects?: unknown
  combatEffects?: unknown
  attachment?: true
  manaCost?: number
  legendary?: true
  dbfId?: number
}

export let recruitUnits: readonly UnitDefinition[]
export let units: Readonly<Record<string, UnitDefinition>>
let undeadCreation: ContentCatalog['undeadCreation']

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
  const rules = undeadCreation
  const eternalSummoner = first === 'BG25_009'
  return rules[component].map(id => units[id]).filter(unit => unit.tier <= tier &&
    (!festergut || !rules.festergutExcluded.includes(unit.id)) &&
    (!eternalSummoner || !unit.keywords?.some(keyword => keyword === 'poisonous' || keyword === 'reborn')))
}

export function unitTier(unit: { unitId: string; golden?: boolean; creation?: { primary: string; secondary: string } }): number {
  if (unit.creation) return Math.max(units[unit.creation.primary].tier, units[unit.creation.secondary].tier)
  const definition = units[unit.unitId]
  return unit.golden ? definition.goldenTier ?? definition.tier : definition.tier
}

type HeroPower = { kind: 'passive' }
  | { kind: 'active'; cost: number; target: 'none' | 'board' | 'shop' | 'owned' | 'any' }

export type HeroDefinition = HeroPower & {
  id: string
  name: string
  description: string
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

export function heroAvailable(hero: HeroDefinition, races: readonly MinionRace[]): boolean {
  return (!hero.requiredRaces?.length || hero.requiredRaces.some(race => races.includes(race))) &&
    !hero.excludedRaces?.some(race => races.includes(race))
}

export let heroRoster: readonly HeroDefinition[]
export let heroes: Readonly<Record<string, HeroDefinition>>
export let season3Spells: Readonly<Record<string, ContentCatalog['spells'][number]>>
export let season3HeroPowers: Readonly<ContentCatalog['heroPowers']>
export let season3Quests: Readonly<Record<string, ContentCatalog['quests'][number]>>
export let season3Rewards: Readonly<Record<string, ContentCatalog['rewards'][number]>>
export let season3BuddyRules: ContentCatalog['buddyRules']
export let season3BuddyDiscovery: readonly UnitDefinition[]
let loadedContent: ContentCatalog | undefined

function indexById<T extends { id: string }>(entries: readonly T[]): Record<string, T> {
  return Object.fromEntries(entries.map(entry => [entry.id, entry]))
}

export function initializeContent(content: ContentCatalog): void {
  if (loadedContent) throw new Error('Game content is already initialized')
  economy = { ...economyDefaults, copies: content.copiesByTier, upgrade: content.upgradeCosts }
  recruitUnits = content.recruits
  units = indexById([...content.recruits, ...content.buddies, ...content.tokens])
  undeadCreation = content.undeadCreation
  heroRoster = content.heroes
  heroes = indexById(heroRoster)
  season3Spells = indexById(content.spells)
  season3HeroPowers = content.heroPowers
  season3Quests = indexById(content.quests)
  season3Rewards = indexById(content.rewards)
  season3BuddyRules = content.buddyRules
  season3BuddyDiscovery = content.buddies.filter(buddy =>
    !season3BuddyRules.sharedDiscovery.excludedBuddyIds.includes(buddy.id))
  loadedContent = content
}

export function getContent(): ContentCatalog {
  if (!loadedContent) throw new Error('Game content has not been initialized')
  return loadedContent
}
