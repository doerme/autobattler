import type { Texture, Vector3 } from 'three'
import type { ArenaId } from '@autobattler/protocol'
import { createCityScenery } from './arena-city'
import { createNatureScenery } from './arena-nature'
import { arenaGroundHeight } from './arena-terrain'
import type { ArenaGustUniforms } from './arena-reactions'

export function createArenaScenery(id: ArenaId, shadowMap: Texture | null, gusts: ArenaGustUniforms,
  deckY: number, pads: readonly Vector3[]) {
  if (id === 'machine-city') return createCityScenery(shadowMap)

  return {
    group: createNatureScenery(id, (x, z) => arenaGroundHeight(id, x, z), shadowMap, gusts, deckY, pads),
    update: undefined,
  }
}
