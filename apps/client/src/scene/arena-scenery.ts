import type { Texture } from 'three'
import type { ArenaId } from '@autobattler/protocol'
import { createCityScenery } from './arena-city'
import { createNatureScenery } from './arena-nature'
import { arenaGroundHeight } from './arena-terrain'

export function createArenaScenery(id: ArenaId, shadowMap: Texture | null) {
  if (id === 'machine-city') return createCityScenery(shadowMap)

  return {
    group: createNatureScenery(id, (x, z) => arenaGroundHeight(id, x, z), shadowMap),
    update() {},
  }
}
