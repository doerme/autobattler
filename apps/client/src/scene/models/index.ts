import { hasRace, unitRaces, units } from '@autobattler/content'
import type { Race } from '@autobattler/content'
import type { Blueprint } from '../sculpt.ts'
import { beasts } from './beasts.ts'
import { demons } from './demons.ts'
import { dragons } from './dragons.ts'
import { machines } from './machines.ts'
import { murlocs } from './murlocs.ts'
import { neutralTokens } from './neutral-tokens.ts'
import { people } from './people.ts'

export const modelGroups = { beasts, demons, dragons, machines, murlocs, 'neutral-tokens': neutralTokens, people }

const entries = Object.values(modelGroups).flatMap(group => Object.entries(group))
const byId = new Map(entries)
if (byId.size !== entries.length) throw new Error('Two character models use the same minion ID')

export const blueprints: ReadonlyMap<string, Blueprint> = byId

const raceModels: Record<Race, string> = {
  NONE: 'AT_121', ALL: 'BGS_029', BEAST: 'CFM_315', DEMON: 'BGS_001', DRAGON: 'BGS_034',
  ELEMENTAL: 'LOOT_368', MECHANICAL: 'BGS_071', MURLOC: 'EX1_509', NAGA: 'BGS_043',
  PIRATE: 'BGS_022', QUILBOAR: 'BGS_021', UNDEAD: 'FP1_024',
}

export function unitModelId(unitId: string): string | undefined {
  if (blueprints.has(unitId)) return unitId
  const unit = Object.hasOwn(units, unitId) ? units[unitId] : undefined
  if (!unit) return undefined
  const source = unit.sourceId ?? unitId
  if (blueprints.has(source)) return source
  const original = source.replace(/^BG\d*_/, '')
  if (blueprints.has(original)) return original
  return raceModels[hasRace(unit, 'ALL') ? 'ALL' : unitRaces(unit)[0] ?? 'NONE']
}

export function unitBlueprint(id: string): Blueprint | undefined {
  return blueprints.get(unitModelId(id) ?? '')
}
