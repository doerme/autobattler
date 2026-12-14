import { units } from '@autobattler/content'
import type { CaptainBattleSkillId, CrewSkill } from '@autobattler/content'
import { BOARD_SIZE } from '@autobattler/protocol'
import type { UnitEffect, UnitView } from '@autobattler/protocol'

export type Side = 'left' | 'right'
export type Voyager = { unit: UnitView; slot: number; guarded: boolean }
export type Crew = Voyager & { side: Side; skill?: CrewSkill; skillUsed: boolean; hasAttacked: boolean }

export type CaptainOrder = { skill: CaptainBattleSkillId; targetId?: string }
export type CaptainSettlement = { repair: number; cargoCarrierId?: string }

type Strike = { beat: number; attacker: Crew; closest: Crew; guarded: Crew; firstAttack: boolean }
export type Exchange = Omit<Strike, 'guarded'> & { target: Crew }
export type CaptainHit = Exchange & { victim: Crew; blow: 'attack' | 'intercept' | 'counter'; damage: number }
export type HitResult = { damage: number; crewReduction: number; captainReduction: number }
export type ExchangeResult = Exchange & { targetHit: HitResult; counterHit: HitResult }

export type CaptainSkillHooks = {
  initiative?: number
  start?(): void
  bypass?(strike: Strike): number | undefined
  attack?(exchange: Exchange): number | void
  counter?(exchange: Exchange): number | void
  reduce?(hit: CaptainHit): number | void
  after?(exchange: ExchangeResult): void
}

export type CaptainContext = {
  selected: Crew | undefined
  allies(): Crew[]
  matches(crew: Crew | undefined): crew is Crew
  at(slot: number): Crew | undefined
  neighbors(crew: Crew): Crew[]
  nearest(crew: Crew): Crew | undefined
  buff(source: Crew, targets: Crew[], trigger: UnitEffect['trigger'], attack: number, health: number): void
  show(source: Crew, trigger: UnitEffect['trigger'], outcome: UnitEffect['outcome'], targets: Crew[]): void
  weaken(source: Crew, target: Crew, trigger: UnitEffect['trigger'], amount: number): void
  settlement: CaptainSettlement
}

export type CaptainSkillFactory = (context: CaptainContext) => CaptainSkillHooks

export function role(crew: Crew) {
  return units[crew.unit.unitId].voyage
}

export function isAlive(crew: Crew | undefined): crew is Crew {
  return !!crew && crew.unit.health > 0
}

export function isRear(crew: Crew): boolean {
  return crew.slot >= BOARD_SIZE - 2
}
