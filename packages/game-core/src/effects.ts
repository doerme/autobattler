import { effectValue, units } from '@autobattler/content'
import type { UnitView } from '@autobattler/protocol'

export function adjacentUnits<T>(board: readonly (T | null)[], slot: number): T[] {
  const left = board.slice(0, slot).findLast(unit => unit !== null)
  const right = board.slice(slot + 1).find(unit => unit !== null)
  return [left, right].filter(unit => unit !== undefined)
}

export function summonMultipliers(allies: readonly UnitView[]): number[] {
  return allies.map(unit => effectValue(units[unit.unitId].effects?.multipliers?.summon, unit.golden))
    .filter(multiplier => multiplier > 1)
}

export function copySummon<T>(original: T, multipliers: readonly number[], copy: (unit: T) => T | undefined) {
  function duplicate(unit: T, index: number): boolean {
    if (index < 0) return true
    if (!duplicate(unit, index - 1)) return false
    for (let i = 1; i < multipliers[index]; i += 1) {
      const next = copy(unit)
      if (!next || !duplicate(next, index - 1)) return false
    }
    return true
  }
  duplicate(original, multipliers.length - 1)
}

export function auraStats(unit: UnitView, allies: readonly UnitView[], enemies: readonly UnitView[] = []) {
  let attack = 0
  let health = 0
  const race = units[unit.unitId].race
  for (const source of allies) {
    const aura = units[source.unitId].effects?.aura
    if (!aura) continue
    if (aura.perUnit) {
      if (source.id !== unit.id) continue
      const matches = (other: UnitView) => other.id !== source.id && units[other.unitId].race === aura.race
      const count = allies.filter(matches).length + (aura.scope === 'both' ? enemies.filter(matches).length : 0)
      attack += count * effectValue(aura.attack, source.golden)
      health += count * effectValue(aura.health, source.golden)
    } else if (source.id !== unit.id && aura.race === race) {
      attack += effectValue(aura.attack, source.golden)
      health += effectValue(aura.health, source.golden)
    }
  }
  return { attack, health }
}
