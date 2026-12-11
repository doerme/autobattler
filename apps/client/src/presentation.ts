import { hasRace, unitRaces, units } from '@autobattler/content'
import type { HeroDefinition, HeroId, Race, UnitDefinition } from '@autobattler/content'
import type { UnitView } from '@autobattler/protocol'
import { heroArchetype } from './scene/hero-archetypes.ts'

export const raceNames: Record<Race, string> = {
  NONE: '中立', BEAST: '野兽', DEMON: '恶魔', DRAGON: '龙', ELEMENTAL: '元素', MECHANICAL: '机械',
  MURLOC: '鱼人', NAGA: '纳迦', PIRATE: '海盗', QUILBOAR: '野猪人', UNDEAD: '亡灵', ALL: '全部类型',
}

export function unitRaceLabel(unit: UnitDefinition): string {
  if (hasRace(unit, 'ALL')) return raceNames.ALL
  return unitRaces(unit).map(race => raceNames[race]).join(' / ') || raceNames.NONE
}

export function setUnitRace(element: HTMLElement, unit: UnitDefinition): void {
  const [primary, secondary] = unitRaces(unit)
  const all = hasRace(unit, 'ALL')
  element.dataset.race = all ? 'ALL' : primary ?? 'NONE'
  if (secondary && !all) element.dataset.secondRace = secondary
  else delete element.dataset.secondRace
}

export function baseUnitStats(unit: UnitDefinition, golden = false): { attack: number; health: number } {
  const multiplier = golden && !unit.nativeGolden ? 2 : 1
  return {
    attack: golden ? unit.goldenAttack ?? unit.attack * multiplier : unit.attack,
    health: golden ? unit.goldenHealth ?? unit.health * multiplier : unit.health,
  }
}

export function unitName(unit: Pick<UnitView, 'unitId' | 'golden'>): string {
  return `${unit.golden ? '金色 ' : ''}${units[unit.unitId]?.name ?? unit.unitId}`
}

export function unitCardText({ unitId, creation, golden }: UnitView): string[] {
  const ids = creation ? [units[creation.primary] ? creation.primary : unitId, creation.secondary] : [unitId]
  return ids.map(id => {
    const unit = units[id]
    return golden ? unit?.goldenText ?? unit?.text : unit?.text
  }).filter((text): text is string => !!text)
}

export function heroPowerLabel(hero: HeroDefinition, name = hero.powerName, cost = hero.kind === 'active' ? hero.cost : undefined): string {
  return [name ?? (cost === undefined ? '被动技能' : '主动技能'), cost === undefined ? undefined : `${cost} 金币`]
    .filter(Boolean).join(' · ')
}

const portraitColumns = 6
const portraitRows = 4
// Sprite cells in row order in assets/hero-portraits.webp.
const portraits: readonly HeroId[] = [
  'forgeForeman', 'mossTracker', 'shoalDispatcher', 'ashBinder', 'starSmith', 'towerGuard',
  'shieldWeaver', 'warehouseBroker', 'fogGuide', 'copperAppraiser', 'alleyKeeper', 'wellProspector',
  'stoneMayor', 'emberAccountant', 'bellOverseer', 'greenApprentice', 'granaryClerk', 'frostPainter',
  'rampartWarden', 'dragonScribe', 'duskTamer', 'sparkSalvager', 'twinRingSmith', 'rainMerchant',
]
const portraitIndex = new Map<string, number>(portraits.map((id, index) => [id, index]))

export function setHeroPortrait(element: HTMLElement, id?: string): void {
  const index = id ? portraitIndex.get(heroArchetype(id) ?? id) : undefined
  element.toggleAttribute('data-portrait', index !== undefined)
  if (index === undefined) return
  const x = (index % portraitColumns) / (portraitColumns - 1)
  const y = Math.floor(index / portraitColumns) / (portraitRows - 1)
  element.style.backgroundPosition = `${x * 100}% ${y * 100}%`
}

export function icon(name: string): HTMLSpanElement {
  const element = document.createElement('span')
  element.className = 'icon'
  element.dataset.icon = name
  element.setAttribute('aria-hidden', 'true')
  return element
}
