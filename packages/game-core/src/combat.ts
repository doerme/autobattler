import { fleetInitiative, units } from '@autobattler/content'
import type { CrewSkill } from '@autobattler/content'
import { BOARD_SIZE } from '@autobattler/protocol'
import type { BattleView, CombatEvent, UnitEffect, UnitView } from '@autobattler/protocol'

type Board = (UnitView | null)[]
type Side = 'left' | 'right'
type Buff = Extract<CrewSkill, { kind: 'buff' }>
type AttackCondition = Extract<CrewSkill, { kind: 'strike' }>['condition']
export type Voyager = { unit: UnitView; slot: number; guarded: boolean }
type Crew = Voyager & { skill?: CrewSkill; skillUsed: boolean; hasAttacked: boolean }
const other = { left: 'right', right: 'left' } as const
const sides = ['left', 'right'] as const

const buffTriggers = {
  start: 'combatStart', afterAttack: 'afterAttack', afterWound: 'onDamage', afterKill: 'afterAttack', death: 'deathrattle',
} as const satisfies Record<Buff['when'], UnitEffect['trigger']>

function role(crew: Crew) {
  return units[crew.unit.unitId].voyage
}

function formation(board: Board): Crew[] {
  return board.flatMap((unit, slot) => unit ? [{
    unit: { ...unit, keywords: [...unit.keywords] }, slot, guarded: false, hasAttacked: false,
    skill: units[unit.unitId].skill, skillUsed: false,
  }] : [])
}

function byDistance(source: Crew, others: Crew[]): Crew[] {
  return others.toSorted((a, b) => Math.abs(a.slot - source.slot) - Math.abs(b.slot - source.slot) || a.slot - b.slot)
}

function adjacent(source: Crew, allies: Crew[]): Crew[] {
  return allies.filter(ally => Math.abs(ally.slot - source.slot) === 1)
}

function isRear(crew: Crew): boolean {
  return crew.slot >= BOARD_SIZE - 2
}

function buffTargets(source: Crew, allies: Crew[], target: Buff['target']): Crew[] {
  if (target === 'self') return [source]
  const others = allies.filter(ally => ally !== source && ally.unit.health > 0)
  switch (target) {
    case 'adjacent': return adjacent(source, others)
    case 'ahead': return others.filter(ally => ally.slot === source.slot - 1)
    case 'behind': return others.filter(ally => ally.slot === source.slot + 1)
    case 'nearest': return byDistance(source, others).slice(0, 1)
    case 'weakest': return others.toSorted((a, b) => a.unit.health - b.unit.health || a.slot - b.slot).slice(0, 1)
    case 'front': return others.slice(0, 1)
    case 'rear': return others.filter(isRear)
    case 'adjacentRear': return adjacent(source, others).filter(isRear)
  }
}

function meetsCondition(condition: AttackCondition, attacker: Crew, target: Crew, allies: Crew[], beat: number): boolean {
  switch (condition) {
    case 'always': return true
    case 'adjacent': return adjacent(attacker, allies).length > 0
    case 'alone': return adjacent(attacker, allies).length === 0
    case 'opening': return beat === 0
    case 'sameBerth': return attacker.slot === target.slot
    case 'stronger': return target.unit.attack > attacker.unit.attack
    case 'rear': return isRear(attacker)
    case 'guard': return role(target).role === 'guard'
  }
}

export function simulateBattle(left: Board, right: Board, leftSeat: number, rightSeat: number, seed: number) {
  const line = { left: formation(left), right: formation(right) }
  const events: CombatEvent[] = []
  const living = (side: Side) => line[side].filter(crew => crew.unit.health > 0)
  const leftPriority = fleetInitiative(left)
  const rightPriority = fleetInitiative(right)
  let turn: Side = leftPriority === rightPriority ? sides[seed & 1] : leftPriority > rightPriority ? 'left' : 'right'
  const lastSlot = { left: -1, right: -1 }

  function update({ unit }: Crew) {
    events.push({ type: 'Update', unitId: unit.id, attack: unit.attack, health: unit.health, keywords: unit.keywords })
  }

  function effect({ unit }: Crew, trigger: UnitEffect['trigger'], outcome: UnitEffect['outcome'], targets: UnitEffect['targets'], crewSkill = false) {
    events.push({ type: 'Effect', effect: {
      trigger, outcome, sourceId: unit.id, unitId: unit.unitId, golden: unit.golden, targets,
      ...(crewSkill && { crewSkill: true }),
    } })
  }

  function buff(source: Crew, targets: Crew[], trigger: UnitEffect['trigger'], attack: number, health: number, crewSkill = false) {
    if (!targets.length) return
    effect(source, trigger, 'buff', targets.map(({ unit }) => ({ id: unit.id,
      ...(attack && { attackGain: attack }), ...(health && { healthGain: health }),
    })), crewSkill)
    for (const target of targets) {
      target.unit.attack += attack
      target.unit.health += health
      update(target)
    }
  }

  function tryBuff(source: Crew, when: Buff['when'], allies: Crew[]) {
    const { skill } = source
    if (skill?.kind !== 'buff' || skill.when !== when || source.skillUsed) return
    if ((source.unit.health === 0) !== (when === 'death')) return
    source.skillUsed = true
    buff(source, buffTargets(source, allies, skill.target), buffTriggers[when], skill.attack, skill.health, true)
  }

  for (const side of sides) {
    const allies = living(side)
    for (const crew of allies) {
      const { role: job, strength } = role(crew)
      if (job === 'rigger') buff(crew, adjacent(crew, allies), 'combatStart', strength, 0)
      tryBuff(crew, 'start', allies)
    }
  }

  function hit(target: Crew, value: number, blow: 'attack' | 'intercept' | 'counter'): boolean {
    const { unit, skill } = target
    const { role: job, strength } = role(target)
    const resistance = job === 'guard' && !target.guarded ? strength : 0
    target.guarded = true
    if (resistance) effect(target, 'onAttacked', 'action', [{ id: unit.id }])
    let damage = value - resistance
    if (skill?.kind === 'block' && !target.skillUsed &&
        (skill.when === 'hit' || skill.when === blow || (skill.when === 'attack' && blow === 'intercept'))) {
      target.skillUsed = true
      if (damage > 0) {
        damage -= skill.amount
        effect(target, blow === 'counter' ? 'afterAttack' : 'onAttacked', 'action', [{ id: unit.id }], true)
      }
    }
    if (damage <= 0) return false
    unit.health = Math.max(0, unit.health - damage)
    events.push({ type: 'Damage', unitId: unit.id, amount: damage, health: unit.health })
    if (!unit.health) events.push({ type: 'Death', unitId: unit.id })
    return true
  }

  // Opposite crews exchange damage on each beat. The next attacker advances one berth.
  for (let beat = 0; beat < 56; beat += 1) {
    const allies = living(turn)
    const opponents = living(other[turn])
    if (!allies.length || !opponents.length) break
    const attacker = allies.find(crew => crew.slot > lastSlot[turn]) ?? allies[0]
    const { skill } = attacker
    const ordered = byDistance(attacker, opponents)
    const closest = ordered[0]
    const guarded = ordered.find(crew => role(crew).role === 'guard' && Math.abs(crew.slot - closest.slot) <= 1) ?? closest
    const bypass = !attacker.hasAttacked && skill?.kind === 'bypass' && closest !== guarded &&
      meetsCondition(skill.condition, attacker, closest, allies, beat)
    const target = bypass ? closest : guarded
    const { role: job, strength } = role(attacker)
    let bonus = job === 'striker' ? strength : 0
    events.push({ type: 'Attack', attackerId: attacker.unit.id, targetId: target.unit.id })
    if (bypass) {
      bonus += skill.amount
      effect(attacker, 'attackTarget', skill.amount ? 'damage' : 'action', [{ id: target.unit.id }], true)
    } else if (!attacker.hasAttacked && (skill?.kind === 'strike' || skill?.kind === 'weaken') &&
        meetsCondition(skill.condition, attacker, target, allies, beat)) {
      if (skill.kind === 'strike') {
        bonus += skill.amount
        effect(attacker, 'onAttack', 'damage', [{ id: target.unit.id }], true)
      } else if (target.unit.attack > 1) {
        target.unit.attack = Math.max(1, target.unit.attack - skill.amount)
        effect(attacker, 'onAttack', 'action', [{ id: target.unit.id }], true)
        update(target)
      }
    }
    const counter = target.unit.attack
    const targetWounded = hit(target, attacker.unit.attack + bonus, target === closest ? 'attack' : 'intercept')
    const attackerWounded = hit(attacker, counter, 'counter')
    // Resolve the exchange before death and survival skills choose their recipients.
    if (targetWounded) tryBuff(target, target.unit.health ? 'afterWound' : 'death', opponents)
    if (attackerWounded) tryBuff(attacker, attacker.unit.health ? 'afterWound' : 'death', allies)
    if (!attacker.hasAttacked) tryBuff(attacker, 'afterAttack', allies)
    if (!target.unit.health) tryBuff(attacker, 'afterKill', allies)
    attacker.hasAttacked = true
    lastSlot[turn] = attacker.slot
    turn = other[turn]
  }

  const survivingVoyagers = (side: Side): Voyager[] => living(side).map(({ unit, slot, guarded }) => ({ unit, slot, guarded }))
  const survivors = { left: survivingVoyagers('left'), right: survivingVoyagers('right') }
  const winner = survivors.left.length && !survivors.right.length ? 'left'
    : !survivors.left.length && survivors.right.length ? 'right' : 'draw'
  const playerDamage = winner === 'draw' ? 0 : 2 + Number(survivors[winner].length >= 4)
  const battle: BattleView = { left, right, leftSeat, rightSeat, ghostSeat: null, events, winner, playerDamage }
  return { battle, survivors }
}
