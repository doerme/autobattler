import { captainBattleSkills } from '@autobattler/content'
import type { CrewSkill, HeroDefinition } from '@autobattler/content'
import type { Keyword } from '@autobattler/protocol'
import './hero-powers.css'
import { icon } from './presentation'

const powerIcons: Record<CrewSkill['action']['kind'], string> = {
  buff: 'plus', keyword: 'spark', damage: 'sword', summon: 'board',
}
const keywordIcons: Partial<Record<Keyword, string>> = {
  taunt: 'shield', shield: 'shield', reborn: 'refresh', cleave: 'sword', windfury: 'sword',
}

export function setHeroPowerIcon(element: HTMLElement, hero: HeroDefinition): void {
  const { powerId, voyage } = hero
  if (element.dataset.powerIcon === powerId) return
  const action = captainBattleSkills[voyage.skill].effect.action
  const symbol = action.kind === 'keyword' ? keywordIcons[action.keyword] ?? powerIcons.keyword : powerIcons[action.kind]
  element.dataset.powerIcon = powerId
  element.dataset.powerEffect = action.kind
  element.replaceChildren(icon(symbol))
}

export function heroPowerIcon(hero: HeroDefinition): HTMLSpanElement {
  const element = document.createElement('span')
  element.className = 'hero-power-icon'
  element.setAttribute('aria-hidden', 'true')
  setHeroPowerIcon(element, hero)
  return element
}
