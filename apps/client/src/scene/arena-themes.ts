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
  grassland: { id: 'grassland', name: '铃风渡口', fog: 0x589391, stone: 0x233b42, trim: 0x8fa77f, inlay: 0x8dceba },
  desert: { id: 'desert', name: '赤晶关', fog: 0xcd846b, stone: 0x583744, trim: 0xe3a46c, inlay: 0xe38189 },
  'machine-city': { id: 'machine-city', name: '铆灯城', fog: 0x496ba0, stone: 0x283756, trim: 0xc28d5a, inlay: 0x72c8dc },
} satisfies { [Id in ArenaId]: ArenaTheme & { id: Id } }

export const arenas = arenaIds.map(id => arenaThemes[id])
