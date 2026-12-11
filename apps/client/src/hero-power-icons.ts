import './hero-powers.css'
import { heroRoster, season3HeroPowers } from '@autobattler/content'
import heroPowerIcons from './assets/hero-power-icons.webp'
import atlas from './assets/hero-power-icons.json'
import { icon } from './presentation'

const iconIndices = new Map(atlas.ids.map((id, index) => [id, index]))
const powerIdsByName = new Map(heroRoster.map(hero => [hero.powerName, hero.powerId]))
for (const power of season3HeroPowers) {
  if (iconIndices.has(power.powerId) && !powerIdsByName.has(power.powerName)) {
    powerIdsByName.set(power.powerName, power.powerId)
  }
}
// The live skill name differs from its imported name after the tide gate opens.
powerIdsByName.set('纳迦征服', 'BG22_HERO_007p2')

const flightPowers = new Set(['BG20_HERO_283p_t1', 'BG20_HERO_283p_t2', 'BG20_HERO_283p_t3'])

export function heroPowerIconId(baseId: string, currentName?: string): string {
  return (currentName && powerIdsByName.get(currentName)) || baseId
}

export function heroPowerPassiveLabel(powerId: string): string {
  return flightPowers.has(powerId) ? '航行中' : '被动'
}

export function setHeroPowerIcon(element: HTMLElement, powerId: string, passive: boolean): void {
  const index = iconIndices.get(powerId)
  const fallback = index === undefined ? (passive ? 'shield' : 'spark') : ''
  if (element.dataset.powerIcon === powerId && (element.dataset.fallback ?? '') === fallback) return
  element.dataset.powerIcon = powerId
  if (index === undefined) {
    element.dataset.fallback = fallback
    element.style.removeProperty('background-image')
    element.style.removeProperty('background-position')
    element.style.removeProperty('background-size')
    element.replaceChildren(icon(fallback))
    return
  }

  const x = (index % atlas.columns) / (atlas.columns - 1)
  const y = Math.floor(index / atlas.columns) / (atlas.rows - 1)
  delete element.dataset.fallback
  element.replaceChildren()
  element.style.backgroundImage = `url("${heroPowerIcons}")`
  element.style.backgroundPosition = `${x * 100}% ${y * 100}%`
  element.style.backgroundSize = `${atlas.columns * 100}% ${atlas.rows * 100}%`
}

export function heroPowerIcon(powerId: string, passive: boolean): HTMLSpanElement {
  const element = document.createElement('span')
  element.className = 'hero-power-icon'
  element.setAttribute('aria-hidden', 'true')
  setHeroPowerIcon(element, powerId, passive)
  return element
}
