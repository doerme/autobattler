import { effectValue, hasRace, units } from '@autobattler/content'
import type { UnitView } from '@autobattler/protocol'
import type { CombatAura, CombatEffects } from './combat.ts'

export function adjacentUnits<T>(board: readonly (T | null)[], slot: number): T[] {
  const left = board.slice(0, slot).findLast(unit => unit !== null)
  const right = board.slice(slot + 1).find(unit => unit !== null)
  return [left, right].filter(unit => unit !== undefined)
}

export function auraStats(unit: UnitView, allies: readonly UnitView[], enemies: readonly UnitView[] = []) {
  let attack = 0
  let health = 0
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
