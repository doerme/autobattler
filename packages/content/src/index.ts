import { minionRaces } from '@autobattler/protocol'
import type { Keyword, MinionRace } from '@autobattler/protocol'
import type { ContentCatalog } from './catalog.ts'
import { crewSkillText as formatCrewSkill } from './crew-skill-text.ts'
import type { CrewSkill } from './catalog.ts'
export { captainBattleSkills, isCaptainBattleSkillId } from './captain-battle-skills.ts'
export { CONTENT_VERSION, crewRoles, parseContent } from './catalog.ts'
export { keywordNames } from './crew-skill-text.ts'
export { minionRaces }
export type { CaptainBattleSkill, CaptainBattleSkillId } from './captain-battle-skills.ts'
export type { ContentCatalog, ContractDefinition, CrewRole, CrewSkill, HeroVoyageAction, VoyageAction } from './catalog.ts'
export type { MinionRace } from '@autobattler/protocol'

export const economy = {
  startingHealth: 12,
  startingGold: 6,
  goldCap: 12,
  buy: 3,
  sell: 1,
  reroll: 2,
  shopSize: 4,
  recruitMs: 55_000,
  battleStartDelayMs: 1_000,
  maxBattleMs: 20_000,
  damageCap: 4,
  maxRounds: 7,
  cargoCap: 12,
} as const

export type Race = 'NONE' | 'ALL' | MinionRace
export type EffectValue = number | readonly [number, number]

export const raceNames: Record<Race, string> = {
  NONE: '中立', BEAST: '林兽', DEMON: '契魔', DRAGON: '龙裔', ELEMENTAL: '元灵', MECHANICAL: '机偶',
  MURLOC: '贝民', NAGA: '潮鳞', PIRATE: '羽人', QUILBOAR: '晶角', UNDEAD: '灯魂', ALL: '全种族',
}

export function effectValue(value: EffectValue | undefined, golden: boolean): number {
  return typeof value === 'number' ? value : value?.[golden ? 1 : 0] ?? 0
}

export type UnitDefinition = ContentCatalog['recruits'][number] & {
  goldenAttack?: number
  goldenHealth?: number
  goldenTier?: number
  goldenText?: string
  nativeGolden?: true
  goldenKeywords?: Keyword[]
  recruitEffects?: unknown
  combatEffects?: unknown
}

export type HeroDefinition = ContentCatalog['heroes'][number] & {
  requiredRaces?: MinionRace[]
}

export function unitRaces(unit: UnitDefinition): readonly MinionRace[] {
  const race = unit.race
  return unit.races ?? (race === 'ALL' ? minionRaces : race === 'NONE' ? [] : [race])
}

export function hasRace(unit: UnitDefinition, race: Race): boolean {
  if (race === 'ALL') return unit.race === 'ALL'
  const races = unitRaces(unit)
  return race === 'NONE' ? races.length === 0 : races.includes(race)
}

export function unitTier(unit: { unitId: string }): number {
  return units[unit.unitId].tier
}

export function fleetInitiative(board: readonly ({ unitId: string } | null)[]): number {
  return board.reduce((total, unit) => {
    if (!unit) return total
    const { role, strength } = units[unit.unitId].voyage
    return total + (role === 'lookout' ? strength : 0)
  }, 0)
}

export function crewSkillText(skill: CrewSkill, unitName = (id: string) => units?.[id]?.name ?? '临时队员'): string {
  return formatCrewSkill(skill, { race: race => raceNames[race], unit: unitName })
}

export let recruitUnits: readonly UnitDefinition[]
export let units: Readonly<Record<string, UnitDefinition>>
export let heroRoster: readonly HeroDefinition[]
export let heroes: Readonly<Record<string, HeroDefinition>>
export let tacticCards: Readonly<Record<string, ContentCatalog['spells'][number]>>
export let contracts: Readonly<Record<string, ContentCatalog['quests'][number]>>

export const crewRoleNames = {
  carrier: '运货', guard: '护卫', repair: '修理', lookout: '瞭望',
  striker: '突击', rigger: '整备', purser: '补给',
} as const

let loadedContent: ContentCatalog | undefined

function indexById<T extends { id: string }>(entries: readonly T[]): Record<string, T> {
  return Object.fromEntries(entries.map(entry => [entry.id, entry]))
}

export function initializeContent(content: ContentCatalog): void {
  if (loadedContent) throw new Error('Game content is already initialized')
  recruitUnits = content.recruits
  units = indexById([...content.recruits, ...content.buddies, ...content.tokens])
  heroRoster = content.heroes
  heroes = indexById(heroRoster)
  tacticCards = indexById(content.spells)
  contracts = indexById(content.quests)
  loadedContent = content
}

export function getContent(): ContentCatalog {
  if (!loadedContent) throw new Error('Game content has not been initialized')
  return loadedContent
}
