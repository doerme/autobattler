export const arenas = [
  { id: 'observatory', name: '星穹观测台', accent: 0x79cbdc, stone: 0xb1becb },
  { id: 'foundry', name: '熔火铸造场', accent: 0xffa370, stone: 0xc4b0a4 },
  { id: 'sanctuary', name: '月沉遗迹', accent: 0x88d9ba, stone: 0xa4beb8 },
] as const

export type ArenaTheme = typeof arenas[number]

export function arenaForRound(round = 1): ArenaTheme {
  return arenas[(round - 1) % arenas.length]
}
