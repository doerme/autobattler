import { units } from '@autobattler/content'
import type { UnitView } from '@autobattler/protocol'

export interface DisplayStat {
  value: number
  change?: 'up' | 'down'
  changedAt?: number
}

export interface DisplayUnitStats {
  attack: DisplayStat
  health: DisplayStat
}

export function trackStat(value: number, previous?: DisplayStat, base = value): DisplayStat {
  const before = previous?.value ?? base
  if (value === before) return previous ?? { value }
  return { value, change: value > before ? 'up' : 'down', changedAt: previous ? performance.now() : undefined }
}

export function trackUnitStats(unit: Pick<UnitView, 'unitId' | 'golden' | 'attack' | 'health'>,
  previous?: Partial<DisplayUnitStats>): DisplayUnitStats {
  const definition = units[unit.unitId]
  const multiplier = unit.golden ? 2 : 1
  return {
    attack: trackStat(unit.attack, previous?.attack, definition ? definition.attack * multiplier : unit.attack),
    health: trackStat(unit.health, previous?.health, definition ? definition.health * multiplier : unit.health),
  }
}

export function initialUnitStats(unit: UnitView, tracked?: DisplayUnitStats): DisplayUnitStats {
  // Combat starts from its own board, before the playback applies any auras.
  return trackUnitStats(unit, {
    attack: tracked?.attack.value === unit.attack ? tracked.attack : undefined,
    health: tracked?.health.value === unit.health ? tracked.health : undefined,
  })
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
