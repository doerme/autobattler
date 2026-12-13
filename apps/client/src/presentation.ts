import { hasRace, raceNames, unitRaces, units } from '@autobattler/content'
import type { ContractDefinition, HeroDefinition, UnitDefinition } from '@autobattler/content'
import type { UnitView } from '@autobattler/protocol'
import { cardDesign, designName, harborText, heroIllustration } from './harbor-content'

export { raceNames }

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
  return `${unit.golden ? '金色 ' : ''}${designName(unit.unitId)}`
}

export function unitCardText({ unitId, creation, golden }: UnitView): string[] {
  const ids = creation ? [creation.primary, creation.secondary] : [unitId]
  return ids.map(id => {
    const unit = units[id]
    const text = golden ? unit?.goldenText ?? unit?.text : unit?.text
    const illustration = cardDesign(id)
    if (!text) return undefined
    return illustration ? (golden ? illustration.gold.rules : illustration.normal.rules) : harborText(text)
  }).filter((text): text is string => !!text)
}

export function heroPowerLabel(hero: HeroDefinition, name = hero.powerName, cost = hero.kind === 'active' ? hero.cost : undefined): string {
  return cost === undefined ? harborText(name) : `${harborText(name)} · ${cost} 补给`
}

export function setHeroPortrait(element: HTMLElement, id?: string, fullFigure = false): void {
  const illustration = id && heroIllustration(id)
  if (illustration) {
    element.dataset.portrait = id
    element.dataset.illustrated = ''
    element.style.backgroundImage = `url("${illustration}")`
    element.style.backgroundPosition = fullFigure ? 'center 38%' : 'center 28%'
    element.style.backgroundSize = fullFigure ? 'cover' : '120% auto'
    return
  }
  delete element.dataset.illustrated
  delete element.dataset.portrait
  element.style.backgroundImage = ''
}

export function icon(name: string): HTMLSpanElement {
  const element = document.createElement('span')
  element.className = 'icon'
  element.dataset.icon = name
  element.setAttribute('aria-hidden', 'true')
  return element
}

const contractCategories = {
  delivery: { icon: 'cargo', label: '交货' },
  escort: { icon: 'shield', label: '护送' },
} satisfies Record<ContractDefinition['kind'], { icon: string; label: string }>

export function contractCategoryBadge(kind: ContractDefinition['kind']): HTMLSpanElement {
  const category = contractCategories[kind]
  const badge = document.createElement('span')
  badge.className = 'contract-category'
  badge.dataset.contractKind = kind
  badge.append(icon(category.icon), category.label)
  return badge
}
