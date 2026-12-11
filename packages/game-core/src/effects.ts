import { effectValue, hasRace, units } from '@autobattler/content'
import type { UnitView } from '@autobattler/protocol'
import type { CombatAura, CombatEffects } from './combat.ts'

export function adjacentUnits<T>(board: readonly (T | null)[], slot: number): T[] {
  const left = board.slice(0, slot).findLast(unit => unit !== null)
  const right = board.slice(slot + 1).find(unit => unit !== null)
  return [left, right].filter(unit => unit !== undefined)
}

export function summonMultipliers<T extends UnitView>(allies: readonly T[]): { unit: T; count: number }[] {
  return allies.flatMap(unit => {
    const count = effectValue(units[unit.unitId].effects?.multipliers?.summon, unit.golden)
    return count > 1 ? [{ unit, count }] : []
  })
}

export function copySummon<T, Source extends UnitView>(original: T, multipliers: readonly { unit: Source; count: number }[],
  copy: (unit: T, source: Source) => T | undefined) {
  function duplicate(unit: T, index: number): boolean {
    if (index < 0) return true
    if (!duplicate(unit, index - 1)) return false
    const { unit: source, count } = multipliers[index]
    for (let i = 1; i < count; i += 1) {
      const next = copy(unit, source)
      if (!next || !duplicate(next, index - 1)) return false
    }
    return true
  }
  duplicate(original, multipliers.length - 1)
}

export function auraStats(unit: UnitView, allies: readonly UnitView[], enemies: readonly UnitView[] = []) {
  let attack = 0
  let health = 0
  for (const contribution of auraContributions(unit, allies, enemies)) {
    attack += contribution.attack
    health += contribution.health
  }
  for (const source of [...allies, ...enemies]) {
    const aura = (units[source.unitId].combatEffects as CombatEffects | undefined)?.aura
    const contribution = aura && combatAuraContribution(unit, source, aura, allies.includes(source))
    if (!contribution) continue
    attack += contribution.attack
    health += contribution.health
  }
  return { attack, health }
}

export function combatAuraContribution(unit: UnitView, source: UnitView, aura: CombatAura, allied: boolean) {
  if ((!allied && aura.target !== 'all') || (aura.other && source.id === unit.id) ||
      (aura.keyword && !unit.keywords.includes(aura.keyword)) || (aura.race && !hasRace(units[unit.unitId], aura.race))) return undefined
  return { source, attack: effectValue(aura.attack, source.golden), health: effectValue(aura.health, source.golden) }
}

export function auraContributions(unit: UnitView, allies: readonly UnitView[], enemies: readonly UnitView[] = []) {
  const contributions: { source: UnitView; attack: number; health: number }[] = []
  const definition = units[unit.unitId]
  for (const source of allies) {
    const aura = units[source.unitId].effects?.aura
    if (!aura) continue
    let count = 0
    if (aura.perUnit) {
      if (source.id !== unit.id) continue
      const matches = (other: UnitView) => other.id !== source.id && hasRace(units[other.unitId], aura.race)
      count = allies.filter(matches).length + (aura.scope === 'both' ? enemies.filter(matches).length : 0)
    } else if (source.id !== unit.id && hasRace(definition, aura.race)) {
      count = 1
    }
    if (count) contributions.push({ source, attack: count * effectValue(aura.attack, source.golden),
      health: count * effectValue(aura.health, source.golden) })
  }
  return contributions
}
