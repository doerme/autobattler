import { units } from '@autobattler/content'
import type { UnitView } from '@autobattler/protocol'
import { baseUnitStats } from './presentation.ts'

export interface DisplayStat {
  value: number
  change?: 'up' | 'down'
  changedAt?: number
  delta?: number
}

export interface DisplayUnitStats {
  attack: DisplayStat
  health: DisplayStat
}

export function trackStat(value: number, previous?: DisplayStat, base = value): DisplayStat {
  const before = previous?.value ?? base
  if (value === before) return previous ?? { value }
  const delta = value - before
  const change = delta > 0 ? 'up' : 'down'
  return previous ? { value, change, changedAt: performance.now(), delta } : { value, change }
}

export function trackUnitStats(unit: Pick<UnitView, 'unitId' | 'golden' | 'attack' | 'health'>,
  previous?: Partial<DisplayUnitStats>): DisplayUnitStats {
  const definition = units[unit.unitId]
  const base = definition ? baseUnitStats(definition, unit.golden) : unit
  return {
    attack: trackStat(unit.attack, previous?.attack, base.attack),
    health: trackStat(unit.health, previous?.health, base.health),
  }
}

export function initialUnitStats(unit: UnitView, tracked?: DisplayUnitStats): DisplayUnitStats {
  // Combat starts from its own board, before the playback applies any auras.
  return trackUnitStats(unit, {
    attack: tracked?.attack.value === unit.attack ? tracked.attack : undefined,
    health: tracked?.health.value === unit.health ? tracked.health : undefined,
  })
}

type StatKind = keyof DisplayUnitStats
export type StatLayout = 'cover' | 'compact'

interface StatBadge {
  element: HTMLSpanElement
  face: HTMLSpanElement
  number: HTMLSpanElement
  label: string
  stat?: DisplayStat
  delta?: HTMLSpanElement
}

export interface UnitStatBadges {
  element: HTMLSpanElement
  attack: StatBadge
  health: StatBadge
}

function createStatBadge(kind: StatKind): StatBadge {
  const element = document.createElement('span')
  element.className = `card-stat card-stat--${kind}`
  element.dataset.stat = kind
  element.setAttribute('role', 'group')
  const face = document.createElement('span')
  face.className = 'card-stat-badge'
  const icon = document.createElement('span')
  icon.className = 'card-stat-icon'
  icon.setAttribute('aria-hidden', 'true')
  const number = document.createElement('span')
  number.className = 'card-stat-value'
  face.append(icon, number)
  element.append(face)
  return { element, face, number, label: kind === 'attack' ? '攻击力' : '生命值' }
}

export function createUnitStatBadges(stats?: DisplayUnitStats, layout: StatLayout = 'compact'): UnitStatBadges {
  const element = document.createElement('span')
  element.className = 'card-stats'
  element.dataset.statLayout = layout
  const attack = createStatBadge('attack')
  const health = createStatBadge('health')
  element.append(attack.element, health.element)
  const badges = { element, attack, health }
  if (stats) renderUnitStatBadges(badges, stats)
  return badges
}

export function renderUnitStatBadges(badges: UnitStatBadges, stats: DisplayUnitStats, animate = true): void {
  renderStatBadge(badges.attack, stats.attack, animate)
  renderStatBadge(badges.health, stats.health, animate)
}

const statDeltaMs = 680

function renderStatBadge(badge: StatBadge, stat: DisplayStat, animate: boolean): void {
  if (animate && badge.stat === stat) return
  if (badge.stat?.value !== stat.value) badge.element.setAttribute('aria-label', `${badge.label} ${stat.value}`)
  badge.stat = stat
  badge.delta?.remove()
  badge.delta = undefined

  const value = String(stat.value)
  const age = stat.changedAt === undefined ? statDeltaMs : Math.max(0, performance.now() - stat.changedAt)
  if (!animate || !stat.delta || age >= statDeltaMs) {
    delete badge.number.dataset.change
    if (badge.number.textContent !== value) badge.number.textContent = value
    return
  }

  // Rebuilt cards resume the same change. A fresh number also restarts consecutive changes in one direction.
  badge.face.style.setProperty('--stat-change-delay', `${-age}ms`)
  const direction = stat.delta > 0 ? 'up' : 'down'
  const number = badge.number.cloneNode(false) as HTMLSpanElement
  number.textContent = value
  number.dataset.change = direction
  const clearMotion = () => delete number.dataset.change
  number.addEventListener('animationend', clearMotion, { once: true })
  number.addEventListener('animationcancel', clearMotion, { once: true })
  badge.number.replaceWith(number)
  badge.number = number

  const delta = document.createElement('span')
  delta.className = 'card-stat-delta'
  delta.dataset.change = direction
  delta.textContent = `${stat.delta > 0 ? '+' : '−'}${Math.abs(stat.delta)}`
  delta.setAttribute('aria-hidden', 'true')
  const removeDelta = () => {
    clearMotion()
    delta.remove()
    if (badge.delta === delta) badge.delta = undefined
  }
  delta.addEventListener('animationend', removeDelta, { once: true })
  delta.addEventListener('animationcancel', removeDelta, { once: true })
  badge.delta = delta
  badge.face.append(delta)
}

export function setStatChange(label: HTMLElement, change: DisplayStat['change']): void {
  if (change) label.dataset.statChange = change
  else delete label.dataset.statChange
}

const statPulseMs = 320
const statPulses = new WeakMap<HTMLElement, { stat: DisplayStat; animation?: Animation }>()

export function createStatNumber(stat?: DisplayStat): HTMLSpanElement {
  const number = document.createElement('span')
  number.className = 'stat-number'
  if (stat) renderStatNumber(number, stat)
  return number
}

export function renderStatNumber(number: HTMLElement, stat: DisplayStat, animate = true): void {
  const value = String(stat.value)
  if (number.textContent !== value) number.textContent = value

  const pulse = statPulses.get(number)
  if (animate && pulse?.stat === stat) return
  pulse?.animation?.cancel()
  statPulses.set(number, { stat })
  if (!animate || stat.changedAt === undefined) return

  // Card renders replace their DOM. Resume an in-progress pulse at the original time.
  if (performance.now() - stat.changedAt >= statPulseMs || matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const animation = number.animate([
    { transform: 'scale(1)', easing: 'ease-out' },
    { transform: 'scale(1.36)', offset: 0.22, easing: 'ease-out' },
    { transform: 'scale(1)' },
  ], statPulseMs)
  animation.startTime = stat.changedAt
  statPulses.set(number, { stat, animation })
}
