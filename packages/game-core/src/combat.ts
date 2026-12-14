import { captainBattleSkills, fleetInitiative, hasRace, units } from '@autobattler/content'
import type { CrewSkill } from '@autobattler/content'
import type { BattleView, CombatEvent, UnitEffect, UnitView } from '@autobattler/protocol'
import { isAlive, isRear, role } from './captain-battle.ts'
import type { CaptainHit, CaptainOrder, CaptainSettlement, CaptainSkillFactory, CaptainSkillHooks, Crew, Exchange, HitResult, Side, Voyager } from './captain-battle.ts'
import { earlyCaptainSkills } from './captain-skills-early.ts'
import { lateCaptainSkills } from './captain-skills-late.ts'

type Board = (UnitView | null)[]
type Buff = Extract<CrewSkill, { kind: 'buff' }>
type AttackCondition = Extract<CrewSkill, { kind: 'strike' }>['condition']
export type { Voyager } from './captain-battle.ts'
const other = { left: 'right', right: 'left' } as const
const sides = ['left', 'right'] as const
const captainSkills: Record<CaptainOrder['skill'], CaptainSkillFactory> = { ...earlyCaptainSkills, ...lateCaptainSkills }

const buffTriggers = {
  start: 'combatStart', afterAttack: 'afterAttack', afterWound: 'onDamage', afterKill: 'afterAttack', death: 'deathrattle',
} as const satisfies Record<Buff['when'], UnitEffect['trigger']>

function formation(board: Board, side: Side): Crew[] {
  return board.flatMap((unit, slot) => unit ? [{
    unit: { ...unit, keywords: [...unit.keywords] }, side, slot, guarded: false, hasAttacked: false,
    skill: units[unit.unitId].skill, skillUsed: false,
  }] : [])
}

function byDistance(source: Crew, others: Crew[]): Crew[] {
  return others.toSorted((a, b) => Math.abs(a.slot - source.slot) - Math.abs(b.slot - source.slot) || a.slot - b.slot)
}

function adjacent(source: Crew, allies: Crew[]): Crew[] {
  return allies.filter(ally => Math.abs(ally.slot - source.slot) === 1)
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

export function simulateBattle(left: Board, right: Board, leftSeat: number, rightSeat: number, seed: number,
  orders: Partial<Record<Side, CaptainOrder>> = {}) {
  const line = { left: formation(left, 'left'), right: formation(right, 'right') }
  const events: CombatEvent[] = []
  const living = (side: Side) => line[side].filter(isAlive)
  const lastSlot = { left: -1, right: -1 }
  const settlement: Record<Side, CaptainSettlement> = { left: { repair: 0 }, right: { repair: 0 } }

  function update({ unit }: Crew) {
    events.push({ type: 'Update', unitId: unit.id, attack: unit.attack, health: unit.health, keywords: unit.keywords })
  }

  function effect({ unit }: Crew, trigger: UnitEffect['trigger'], outcome: UnitEffect['outcome'], targets: UnitEffect['targets'],
    crewSkill = false, heroId?: string) {
    events.push({ type: 'Effect', effect: {
      trigger, outcome, sourceId: unit.id, unitId: unit.unitId, golden: unit.golden, targets,
      ...(crewSkill && { crewSkill: true }), ...(heroId && { heroId }),
    } })
  }

  function buff(source: Crew, targets: Crew[], trigger: UnitEffect['trigger'], attack: number, health: number,
    crewSkill = false, heroId?: string) {
    if (!targets.length) return
    effect(source, trigger, 'buff', targets.map(({ unit }) => ({ id: unit.id,
      ...(attack && { attackGain: attack }), ...(health && { healthGain: health }),
    })), crewSkill, heroId)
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

  function captainEffect(side: Side, source: Crew, trigger: UnitEffect['trigger'], outcome: UnitEffect['outcome'],
    targets: Crew[], stats?: Omit<UnitEffect['targets'][number], 'id'>) {
    effect(source, trigger, outcome, targets.map(({ unit }) => ({ id: unit.id, ...stats })), false, orders[side]?.skill)
  }

  function prepareCaptain(side: Side): CaptainSkillHooks | undefined {
    const order = orders[side]
    if (!order) return
    const skill = captainBattleSkills[order.skill]
    const matches = (crew: Crew | undefined): crew is Crew => !!crew && crew.side === side && hasRace(units[crew.unit.unitId], skill.race)
    const sameRace = () => living(side).filter(matches)
    const selected = sameRace().find(crew => crew.unit.id === order.targetId && (!skill.role || role(crew).role === skill.role))
    if (skill.target === 'board' && !selected) return
    const hooks = captainSkills[order.skill]({
      selected, allies: () => living(side), matches,
      at: slot => sameRace().find(crew => crew.slot === slot),
      neighbors: crew => adjacent(crew, sameRace()),
      nearest: crew => byDistance(crew, sameRace().filter(ally => ally !== crew))[0],
      buff: (source, targets, trigger, attack, health) => buff(source, targets, trigger, attack, health, false, order.skill),
      show: (source, trigger, outcome, targets) => captainEffect(side, source, trigger, outcome, targets),
      weaken(source, target, trigger, amount) {
        const loss = Math.min(amount, Math.max(0, target.unit.attack - 1))
        if (!loss) return
        target.unit.attack -= loss
        captainEffect(side, source, trigger, 'action', [target], { attackLoss: loss })
        update(target)
      },
      settlement: settlement[side],
    })
    const source = selected ?? sameRace()[0] ?? living(side)[0]
    if (hooks.initiative && source) captainEffect(side, source, 'combatStart', 'action', [source], { initiativeGain: hooks.initiative })
    return hooks
  }

  const captains = { left: prepareCaptain('left'), right: prepareCaptain('right') }
  const initiative = {
    left: fleetInitiative(left) + (captains.left?.initiative ?? 0),
    right: fleetInitiative(right) + (captains.right?.initiative ?? 0),
  }
  let turn: Side = initiative.left === initiative.right ? sides[seed & 1] : initiative.left > initiative.right ? 'left' : 'right'
  for (const side of sides) {
    const allies = living(side)
    for (const crew of allies) {
      const { role: job, strength } = role(crew)
      if (job === 'rigger') buff(crew, adjacent(crew, allies), 'combatStart', strength, 0)
      tryBuff(crew, 'start', allies)
    }
    captains[side]?.start?.()
  }

  function hit(target: Crew, value: number, blow: CaptainHit['blow'], exchange: Exchange): HitResult {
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
    damage = Math.max(0, damage)
    const crewReduction = value - damage
    const captainReduction = Math.min(damage, captains[target.side]?.reduce?.({ ...exchange, victim: target, blow, damage }) ?? 0)
    if (captainReduction) captainEffect(target.side, target, blow === 'counter' ? 'afterAttack' : 'onAttacked', 'action',
      [target], { damageReduction: captainReduction })
    damage -= captainReduction
    if (damage) {
      unit.health = Math.max(0, unit.health - damage)
      events.push({ type: 'Damage', unitId: unit.id, amount: damage, health: unit.health })
      if (!unit.health) events.push({ type: 'Death', unitId: unit.id })
    }
    return { damage, crewReduction, captainReduction }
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
    const firstAttack = !attacker.hasAttacked
    const bypass = firstAttack && skill?.kind === 'bypass' && closest !== guarded &&
      meetsCondition(skill.condition, attacker, closest, allies, beat)
    const captainBypass = closest === guarded ? undefined : captains[turn]?.bypass?.({ beat, attacker, closest, guarded, firstAttack })
    const target = bypass || captainBypass !== undefined ? closest : guarded
    const exchange = { beat, attacker, closest, target, firstAttack }
    const { role: job, strength } = role(attacker)
    let bonus = job === 'striker' ? strength : 0
    events.push({ type: 'Attack', attackerId: attacker.unit.id, targetId: target.unit.id })
    if (captainBypass !== undefined) {
      bonus += captainBypass
      captainEffect(turn, attacker, 'attackTarget', captainBypass ? 'damage' : 'action', [target], { damageBonus: captainBypass })
    }
    if (bypass) {
      bonus += skill.amount
      effect(attacker, 'attackTarget', skill.amount ? 'damage' : 'action', [{ id: target.unit.id }], true)
    } else if (firstAttack && (skill?.kind === 'strike' || skill?.kind === 'weaken') &&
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
    const attackBonus = captains[turn]?.attack?.(exchange) ?? 0
    if (attackBonus) captainEffect(turn, attacker, 'onAttack', 'damage', [target], { damageBonus: attackBonus })
    const counterBonus = captains[other[turn]]?.counter?.(exchange) ?? 0
    const counter = target.unit.attack + counterBonus
    const targetHit = hit(target, attacker.unit.attack + bonus + attackBonus, target === closest ? 'attack' : 'intercept', exchange)
    if (counterBonus) captainEffect(other[turn], target, 'afterAttack', 'damage', [attacker], { damageBonus: counterBonus })
    const counterHit = hit(attacker, counter, 'counter', exchange)
    // Resolve the exchange before death and survival skills choose their recipients.
    if (targetHit.damage) tryBuff(target, target.unit.health ? 'afterWound' : 'death', opponents)
    if (counterHit.damage) tryBuff(attacker, attacker.unit.health ? 'afterWound' : 'death', allies)
    if (firstAttack) tryBuff(attacker, 'afterAttack', allies)
    if (!target.unit.health) tryBuff(attacker, 'afterKill', allies)
    const result = { ...exchange, targetHit, counterHit }
    captains[other[turn]]?.after?.(result)
    captains[turn]?.after?.(result)
    attacker.hasAttacked = true
    lastSlot[turn] = attacker.slot
    turn = other[turn]
  }

  const survivingVoyagers = (side: Side): Voyager[] => living(side).map(({ unit, slot, guarded }) => ({ unit, slot, guarded }))
  const survivors = { left: survivingVoyagers('left'), right: survivingVoyagers('right') }
  const winner = survivors.left.length && !survivors.right.length ? 'left'
    : !survivors.left.length && survivors.right.length ? 'right' : 'draw'
  const playerDamage = winner === 'draw' ? 0 : 2 + Number(survivors[winner].length >= 4)
  const battle: BattleView = { left, right, leftSeat, rightSeat, ghostSeat: null, events, winner, playerDamage,
    ...((captains.left?.initiative || captains.right?.initiative) && { initiative }),
  }
  return { battle, survivors, settlement }
}
