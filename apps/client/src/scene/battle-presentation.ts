import { BOARD_SIZE } from '@autobattler/protocol'
import { economy, fleetInitiative, heroes } from '@autobattler/content'
import type { BattleView, CombatEvent, Snapshot, UnitEffect, UnitView } from '@autobattler/protocol'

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
export const IMPACT = 0.43

type Attack = Extract<CombatEvent, { type: 'Attack' }>
type Outcome = Exclude<CombatEvent, Attack>

const cueOffsets: Record<Outcome['type'], number> = {
  Damage: IMPACT, ShieldBroken: IMPACT, Update: IMPACT, Death: 0.53, Move: 0.67, Summon: 0.67, Effect: IMPACT,
}
const triggerOffsets: Partial<Record<UnitEffect['trigger'], number>> = {
  combatStart: 0.13, attackTarget: 0.12, windfury: 0.16, cleave: 0.38,
  onAttack: 0.25, onAttacked: 0.36, onDamage: 0.49, onShieldLost: 0.49, frenzy: 0.49,
  afterAttack: 0.56, onAllyDeath: 0.57, onAllyKill: 0.57, avenge: 0.58,
  deathrattle: 0.57, deathrattleMultiplier: 0.57, reborn: 0.67, onReborn: 0.68, onSummon: 0.68,
}

export function battleBeats(events: BattleView['events']) {
  const attacks: (Attack | undefined)[] = []
  const outcomes: { beat: number; event: Outcome; offset: number }[] = []
  let cueOffset = 0
  let statEffect: UnitEffect | undefined
  for (const event of events) {
    if (event.type === 'Attack') {
      attacks.push(event)
      cueOffset = 0
      statEffect = undefined
      continue
    }
    if (!attacks.length) attacks.push(undefined)
    let offset = cueOffsets[event.type]
    if (event.type === 'Effect') {
      statEffect = event.effect
      offset = triggerOffsets[statEffect.trigger] ?? cueOffsets.Effect
    } else if (event.type === 'Update') {
      // Update the card in the same cue as the announced stat or keyword change.
      if (statEffect?.targets.some(target => target.id === event.unitId &&
          (target.attackGain || target.healthGain || target.attackLoss || target.keywords?.length))) offset = cueOffset
      // An attacker leaving stealth reveals itself as it begins its approach.
      if (attacks.at(-1)?.attackerId === event.unitId && cueOffset === 0) offset = 0
    } else {
      statEffect = undefined
    }
    cueOffset = Math.max(cueOffset, offset)
    outcomes.push({ beat: attacks.length - 1, event, offset: cueOffset })
  }
  return { attacks, outcomes }
}

export function battleSides(battle: BattleView, seat: number) {
  const near = seat === battle.rightSeat && seat !== battle.ghostSeat ? 'right' : 'left'
  return { near, far: near === 'right' ? 'left' : 'right' } as const
}

export function battleInitiative(battle: BattleView, sides: ReturnType<typeof battleSides>) {
  const arrivals = new Map<string, 'left' | 'right'>()
  let firstSide: 'left' | 'right' | undefined
  for (const event of battle.events) {
    if (event.type === 'Summon') arrivals.set(event.unit.id, event.side)
    if (event.type !== 'Attack') continue
    firstSide = arrivals.get(event.attackerId) ??
      (['left', 'right'] as const).find(side => battle[side].some(unit => unit?.id === event.attackerId))
    break
  }
  const sideStats = (side: 'left' | 'right') => ({
    count: battle[side].filter(unit => unit && unit.health > 0).length,
    lookout: battle.initiative?.[side] ?? fleetInitiative(battle[side]),
    first: side === firstSide,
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
