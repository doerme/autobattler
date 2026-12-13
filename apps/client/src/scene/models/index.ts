import { units } from '@autobattler/content'
import type { Blueprint } from '../sculpt.ts'
import { voyageFigure } from '../voyage-figure.ts'

const crew = Object.fromEntries(Object.values(units).map(unit =>
  [unit.id, voyageFigure(unit.id, unit.race, unit.voyage.role, unit.tier)]))
export const modelGroups: Readonly<Record<string, Readonly<Record<string, Blueprint>>>> = { voyage: crew }
export const blueprints: ReadonlyMap<string, Blueprint> = new Map(Object.entries(crew))

export function unitModelId(id: string): string | undefined {
  return blueprints.has(id) ? id : undefined
}

export function unitBlueprint(id: string): Blueprint | undefined {
  return blueprints.get(id)
}
