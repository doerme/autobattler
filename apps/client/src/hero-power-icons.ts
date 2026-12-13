import './hero-powers.css'
import { icon } from './presentation'

export function setHeroPowerIcon(element: HTMLElement, powerId: string, passive: boolean): void {
  const fallback = passive ? 'shield' : 'spark'
  if (element.dataset.powerIcon === powerId && element.dataset.fallback === fallback) return
  element.dataset.powerIcon = powerId
  element.dataset.fallback = fallback
  element.replaceChildren(icon(fallback))
}

export function heroPowerIcon(powerId: string, passive: boolean): HTMLSpanElement {
  const element = document.createElement('span')
  element.className = 'hero-power-icon'
  element.setAttribute('aria-hidden', 'true')
  setHeroPowerIcon(element, powerId, passive)
  return element
}
