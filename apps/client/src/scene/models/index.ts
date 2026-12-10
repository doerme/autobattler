import type { Blueprint } from '../sculpt.ts'
import { beasts } from './beasts.ts'
import { demons } from './demons.ts'
import { dragons } from './dragons.ts'
import { machines } from './machines.ts'
import { murlocs } from './murlocs.ts'
import { neutralTokens } from './neutral-tokens.ts'
import { people } from './people.ts'

const entries = [beasts, demons, dragons, machines, murlocs, neutralTokens, people].flatMap(group => Object.entries(group))
const byId = new Map(entries)
if (byId.size !== entries.length) throw new Error('Two character models use the same minion ID')

export const blueprints: ReadonlyMap<string, Blueprint> = byId
