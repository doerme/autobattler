import { arenaIds } from '@autobattler/protocol'
import type { ArenaId } from '@autobattler/protocol'

export interface ArenaTheme {
  id: ArenaId
  name: string
  fog: number
  stone: number
  trim: number
  inlay: number
}

export const arenaThemes = {
  grassland: { id: 'grassland', name: '大草地', fog: 0xa3b69d, stone: 0x485449, trim: 0x9a875c, inlay: 0xd2bc7b },
  desert: { id: 'desert', name: '大沙漠', fog: 0xdcb17a, stone: 0x8b6247, trim: 0xb88952, inlay: 0x7c513c },
  'machine-city': { id: 'machine-city', name: '机器之城', fog: 0x67818e, stone: 0x283b48, trim: 0xb07e45, inlay: 0x8bc4cc },
} satisfies { [Id in ArenaId]: ArenaTheme & { id: Id } }

export const arenas = arenaIds.map(id => arenaThemes[id])
