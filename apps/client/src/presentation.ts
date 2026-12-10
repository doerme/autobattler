import type { HeroId } from '@autobattler/content'

const portraitColumns = 6
const portraitRows = 4
// Sprite cells in row order in assets/hero-portraits.webp.
const portraits: readonly HeroId[] = [
  'forgeForeman', 'mossTracker', 'shoalDispatcher', 'ashBinder', 'starSmith', 'towerGuard',
  'shieldWeaver', 'warehouseBroker', 'fogGuide', 'copperAppraiser', 'alleyKeeper', 'wellProspector',
  'stoneMayor', 'emberAccountant', 'bellOverseer', 'greenApprentice', 'granaryClerk', 'frostPainter',
  'rampartWarden', 'dragonScribe', 'duskTamer', 'sparkSalvager', 'twinRingSmith', 'rainMerchant',
]
const portraitIndex = new Map(portraits.map((id, index) => [id, index]))

export function setHeroPortrait(element: HTMLElement, id?: HeroId): void {
  const index = id ? portraitIndex.get(id) : undefined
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
