import { BOARD_SIZE } from '@autobattler/protocol'
import { economy, fleetInitiative, heroes } from '@autobattler/content'
import type { BattleView, Snapshot, UnitView } from '@autobattler/protocol'

export interface CombatHero {
  id: string
  seat: number
  health: number
  armor?: number
  ghost: boolean
}
export type HeroSides = { near?: CombatHero; far?: CombatHero }

export interface PlayerImpact {
  near: boolean
  seat: number
  name: string
  amount: number
  health: number
  armor?: number
  armorLost?: number
  ghost?: true
}

export const INTRO_MS = 420
export const HERO_WINDUP_MS = 280
export const HERO_TRAVEL_MS = 270
export const HERO_RECOVERY_MS = 520
export const HERO_FOLLOW_THROUGH_MS = 190

export function battleSides(battle: BattleView, seat: number) {
  const near = seat === battle.rightSeat && seat !== battle.ghostSeat ? 'right' : 'left'
  return { near, far: near === 'right' ? 'left' : 'right' } as const
}

export function battleInitiative(battle: BattleView, sides: ReturnType<typeof battleSides>) {
  const firstAttack = battle.events.find(event => event.type === 'Attack')
  const sideStats = (side: 'left' | 'right') => ({
    value: fleetInitiative(battle[side]),
    first: !!firstAttack && battle[side].some(unit => unit?.id === firstAttack.attackerId),
  })
  return { near: sideStats(sides.near), far: sideStats(sides.far) }
}

export function resolvedBattleBoards(battle: BattleView): Pick<BattleView, 'left' | 'right'> {
  const slots = new Map<string, { side: 'left' | 'right'; slot: number; unit: UnitView }>()
  for (const side of ['left', 'right'] as const) {
    battle[side].forEach((unit, slot) => { if (unit) slots.set(unit.id, { side, slot, unit }) })
  }
  for (const event of battle.events) {
    if (event.type === 'Effect' || event.type === 'Attack') continue
    if (event.type === 'Summon') {
      slots.set(event.unit.id, { side: event.side, slot: event.slot, unit: event.unit })
      continue
    }
    const entry = slots.get(event.unitId)
    if (!entry) continue
    const { unit } = entry
    switch (event.type) {
      case 'Damage': entry.unit = { ...unit, health: event.health }; break
      case 'ShieldBroken': entry.unit = { ...unit, keywords: unit.keywords.filter(keyword => keyword !== 'shield') }; break
      case 'Update': entry.unit = event.unit ?? { ...unit, attack: event.attack, health: event.health, keywords: event.keywords }; break
      case 'Move': entry.slot = event.slot; break
      case 'Death': slots.delete(event.unitId); break
    }
  }
  const boards = { left: Array<UnitView | null>(BOARD_SIZE).fill(null), right: Array<UnitView | null>(BOARD_SIZE).fill(null) }
  for (const { side, slot, unit } of slots.values()) boards[side][slot] = unit
  return boards
}

export function heroesOnBoard(state: Snapshot): HeroSides {
  const battle = state.phase === 'combat' ? state.battle : null
  const getHero = (seat: number, ghost: boolean): CombatHero | undefined => {
    const player = state.players.find(player => player.seat === seat)
    const id = player?.heroId
    if (!player || !id || !Object.hasOwn(heroes, id)) return undefined
    return { id, seat, health: player.health, armor: player.armor, ghost }
  }

  if (!battle) return { near: getHero(state.you.seat, false) }
  const { near } = battleSides(battle, state.you.seat)
  const nearSeat = near === 'left' ? battle.leftSeat : battle.rightSeat
  const farSeat = near === 'left' ? battle.rightSeat : battle.leftSeat
  return { near: getHero(nearSeat, nearSeat === battle.ghostSeat), far: getHero(farSeat, farSeat === battle.ghostSeat) }
}

export function battleImpact(state: Snapshot, battle: BattleView): PlayerImpact | undefined {
  if (battle.winner === 'draw' || !battle.playerDamage) return undefined
  const side = battle.winner === 'left' ? 'right' : 'left'
  const seat = side === 'left' ? battle.leftSeat : battle.rightSeat
  const near = side === battleSides(battle, state.you.seat).near
  if (seat === battle.ghostSeat) {
    return { near, seat, amount: 0, health: 0, ghost: true, name: '幻影' }
  }
  const loser = state.players.find(player => player.seat === seat)
  if (!loser?.health) return undefined
  const armorLost = Math.min(loser.armor ?? 0, battle.playerDamage)
  const amount = Math.min(loser.health, battle.playerDamage - armorLost)
  return {
    near, seat, amount, health: loser.health - amount, name: seat === state.you.seat ? '你' : loser.name,
    ...(loser.armor !== undefined && { armor: loser.armor - armorLost, armorLost }),
  }
}

export function impactLoss({ amount, armorLost }: PlayerImpact): string {
  return [armorLost ? `−${armorLost} 护甲` : '', amount ? `−${amount}${armorLost ? ' 生命' : ''}` : ''].filter(Boolean).join(' · ')
}

export function battleTiming(beats: number, windowMs: number, hasImpact: boolean) {
  const window = Math.min(economy.maxBattleMs, windowMs > 0 ? windowMs : economy.maxBattleMs)
  const outro = hasImpact ? 240 : 520
  const approach = hasImpact ? HERO_WINDUP_MS + HERO_TRAVEL_MS : 0
  const recovery = hasImpact ? HERO_RECOVERY_MS : 0
  const overhead = INTRO_MS + outro + approach + recovery
  const slack = Math.min(70, window * 0.04)
  const intro = Math.min(INTRO_MS, window * 0.22)
  const scale = Math.min(1, (window - slack - intro) / (overhead - INTRO_MS + Math.max(beats, 1)))
  const beatMs = Math.min(640, (window - slack - intro - (overhead - INTRO_MS) * scale) / Math.max(beats, 1))
  const impactAt = intro + beats * beatMs + (outro + approach) * scale
  return { intro, beatMs, impactAt, duration: impactAt + recovery * scale, scale }
}
