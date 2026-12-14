import type { HeroDefinition } from '@autobattler/content'
import './hero-powers.css'
import { icon } from './presentation'

const powerIcons = {
  cargo: 'cargo',
  repair: 'plus',
  attack: 'sword',
  health: 'heart',
  supply: 'coin',
  battle: 'sword',
} satisfies Record<HeroDefinition['voyage']['kind'], string>

export function setHeroPowerIcon(element: HTMLElement, hero: HeroDefinition): void {
  const { powerId, voyage: { kind } } = hero
  if (element.dataset.powerIcon === powerId) return
  element.dataset.powerIcon = powerId
  element.dataset.powerEffect = kind
  element.replaceChildren(icon(powerIcons[kind]))
}

export function heroPowerIcon(hero: HeroDefinition): HTMLSpanElement {
  const element = document.createElement('span')
  element.className = 'hero-power-icon'
  element.setAttribute('aria-hidden', 'true')
  setHeroPowerIcon(element, hero)
  return element
}
