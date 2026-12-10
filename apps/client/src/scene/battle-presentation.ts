import { economy, heroes } from '@autobattler/content'
import type { HeroId } from '@autobattler/content'
import type { BattleView, Snapshot } from '@autobattler/protocol'

export interface CombatHero {
  id: HeroId
  seat: number
  health: number
  ghost: boolean
}
export type HeroSides = { near?: CombatHero; far?: CombatHero }

export interface PlayerImpact {
  near: boolean
  seat: number
  name: string
  amount: number
  health: number
  ghost?: true
}

export const INTRO_MS = 420
export const HERO_WINDUP_MS = 280
export const HERO_TRAVEL_MS = 270
export const HERO_RECOVERY_MS = 520
export const LEGACY_TRAVEL_MS = 260
export const LEGACY_HOLD_MS = 720

export function battleSides(battle: BattleView, seat: number) {
  const near = seat === battle.rightSeat && seat !== battle.ghostSeat ? 'right' : 'left'
  return { near, far: near === 'right' ? 'left' : 'right' } as const
}

export function heroesOnBoard(state: Snapshot): HeroSides {
  const battle = state.phase === 'combat' ? state.battle : null
  const getHero = (seat: number, ghost: boolean): CombatHero | undefined => {
    const player = state.players.find(player => player.seat === seat)
    const id = player?.heroId
    if (!player || !id || !Object.hasOwn(heroes, id)) return undefined
    return { id: id as HeroId, seat, health: player.health, ghost }
  }

  if (!battle) return { near: getHero(state.you.seat, false) }
  const { near } = battleSides(battle, state.you.seat)
  const nearSeat = near === 'left' ? battle.leftSeat : battle.rightSeat
  const farSeat = near === 'left' ? battle.rightSeat : battle.leftSeat
  return { near: getHero(nearSeat, nearSeat === battle.ghostSeat), far: getHero(farSeat, farSeat === battle.ghostSeat) }
}

export function battleImpact(state: Snapshot, battle: BattleView, figures: HeroSides): PlayerImpact | undefined {
  if (battle.winner === 'draw' || !battle.playerDamage) return undefined
  const side = battle.winner === 'left' ? 'right' : 'left'
  const seat = side === 'left' ? battle.leftSeat : battle.rightSeat
  const loser = state.players.find(player => player.seat === seat)
  if (!loser) return undefined
  const near = side === battleSides(battle, state.you.seat).near
  if (seat === battle.ghostSeat) {
    if (figures.near && figures.far) return { near, seat, amount: 0, health: 0, ghost: true, name: '幻影' }
    return undefined
  }
  if (!loser.health) return undefined
  const amount = Math.min(loser.health, battle.playerDamage)
  return { near, seat, amount, health: loser.health - amount, name: seat === state.you.seat ? '你' : loser.name }
}

export function battleTiming(beats: number, windowMs: number, finish: 'hero' | 'legacy' | 'none') {
  const window = Math.min(economy.maxBattleMs, windowMs > 0 ? windowMs : economy.maxBattleMs)
  const outro = finish === 'hero' ? 240 : 520
  const approach = finish === 'hero' ? HERO_WINDUP_MS + HERO_TRAVEL_MS : finish === 'legacy' ? LEGACY_TRAVEL_MS : 0
  const recovery = finish === 'hero' ? HERO_RECOVERY_MS : finish === 'legacy' ? LEGACY_HOLD_MS : 0
  const overhead = INTRO_MS + outro + approach + recovery
  const slack = Math.min(70, window * 0.04)
  const intro = Math.min(INTRO_MS, window * 0.22)
  const scale = Math.min(1, (window - slack - intro) / (overhead - INTRO_MS + Math.max(beats, 1)))
  const beatMs = Math.min(640, (window - slack - intro - (overhead - INTRO_MS) * scale) / Math.max(beats, 1))
  const impactAt = intro + beats * beatMs + (outro + approach) * scale
  return { intro, beatMs, impactAt, duration: impactAt + recovery * scale, scale }
}
