import { units } from '@autobattler/content'
import type { Blueprint } from '../sculpt.ts'
import { beasts } from './beasts.ts'
import { constructs } from './constructs.ts'
import { demons } from './demons.ts'
import { dragons } from './dragons.ts'
import { elementals } from './elementals.ts'
import { felDemons } from './fel-demons.ts'
import { machines } from './machines.ts'
import { murlocCrews } from './murloc-crews.ts'
import { murlocs } from './murlocs.ts'
import { nagaModels } from './naga.ts'
import { neutralTokens } from './neutral-tokens.ts'
import { neutrals } from './neutrals.ts'
import { people } from './people.ts'
import { pirates } from './pirates.ts'
import { quilboarModels } from './quilboar.ts'
import { undead } from './undead.ts'
import { wild } from './wild.ts'
import { wyrms } from './wyrms.ts'

export const modelGroups: Readonly<Record<string, Readonly<Record<string, Blueprint>>>> = {
  beasts, constructs, demons, dragons, elementals, 'fel-demons': felDemons, machines, 'murloc-crews': murlocCrews,
  murlocs, naga: nagaModels, 'neutral-tokens': neutralTokens, neutrals, people, pirates, quilboar: quilboarModels,
  undead, wild, wyrms,
}

const entries = Object.values(modelGroups).flatMap(group => Object.entries(group))
const byId = new Map(entries)
if (byId.size !== entries.length) throw new Error('Two character models use the same minion ID')

export const blueprints: ReadonlyMap<string, Blueprint> = byId

export function unitModelId(unitId: string): string | undefined {
  if (!Object.hasOwn(units, unitId)) return undefined
  if (blueprints.has(unitId)) return unitId
  // The Battlegrounds IDs for some older cards have an extra season prefix.
  const modelId = unitId.replace(/^BG\d*_/, '')
  return blueprints.has(modelId) ? modelId : undefined
}

export function unitBlueprint(id: string): Blueprint | undefined {
  const modelId = unitModelId(id)
  return modelId ? blueprints.get(modelId) : undefined
}
