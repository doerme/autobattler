import { minionRaces } from '@autobattler/protocol'
import type { Keyword, MinionRace } from '@autobattler/protocol'
import recruits from './season3-recruits.json' with { type: 'json' }
import seasonNonShop from './season3-non-shop.json' with { type: 'json' }
import seasonHeroes from './season3-heroes.json' with { type: 'json' }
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
  copies: seasonNonShop.copiesByTier,
  upgrade: seasonNonShop.upgradeCosts,
  recruitMs: 45_000,
  battleStartDelayMs: 1_000,
  maxBattleMs: 20_000,
  maxRounds: 24,
  damageCap: 15,
} as const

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

export const recruitUnits: readonly UnitDefinition[] = recruits as UnitDefinition[]
const buddies = seasonNonShop.buddies as UnitDefinition[]
const tokens = seasonNonShop.tokens as UnitDefinition[]
export const units: Readonly<Record<string, UnitDefinition>> = Object.fromEntries(
  [...recruitUnits, ...buddies, ...tokens].map(unit => [unit.id, unit]),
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

export const heroRoster: readonly HeroDefinition[] = seasonHeroes as HeroDefinition[]
export const heroes: Readonly<Record<string, HeroDefinition>> = Object.fromEntries(heroRoster.map(hero => [hero.id, hero]))

export const season3Spells: Readonly<Record<string, { name: string; text: string; prizeTier?: number; action?: unknown; target?: unknown; spellcraft?: boolean }>> =
  Object.fromEntries(seasonNonShop.spells.map(spell => [spell.id, spell]))
export const season3HeroPowers = seasonNonShop.heroPowers
export const season3Quests = Object.fromEntries(seasonNonShop.quests.map(quest => [quest.id, quest]))
export const season3Rewards = Object.fromEntries(seasonNonShop.rewards.map(reward => [reward.id, reward]))
export const season3BuddyRules = seasonNonShop.buddyRules
export const season3BuddyDiscovery = buddies.filter(buddy =>
  !season3BuddyRules.sharedDiscovery.excludedBuddyIds.includes(buddy.id))
