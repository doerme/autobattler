import { captainBattleSkills, economy, fleetInitiative, hasRace, units } from '@autobattler/content'
import type { CrewSkill, UnitDefinition } from '@autobattler/content'
import { BOARD_SIZE } from '@autobattler/protocol'
import type { BattleView, CombatEvent, Keyword, UnitEffect, UnitView } from '@autobattler/protocol'
import type { CaptainOrder, Side } from './captain-battle.ts'
import { nextInt } from './random.ts'

type Board = (UnitView | null)[]
type Trigger = CrewSkill['trigger']
type Action = CrewSkill['action']
type SkillState = { skill: CrewSkill; uses: number; deaths: number }
export type Voyager = { unit: UnitView; slot: number }
type Crew = Voyager & {
  side: Side
  definition: UnitDefinition
  originSlot?: number
  ability?: SkillState
  hasAttacked: boolean
  killer?: Crew
}
type Hit = { source: Crew; target: Crew; amount: number; poisonous?: boolean }
type Signal = { trigger: Trigger; crew: Crew; subject: Crew; enemy?: Crew; ability: SkillState; heroId?: string }

const sides = ['left', 'right'] as const
const opposite = { left: 'right', right: 'left' } as const
const maxTurns = 160
const maxEffects = 512
const stateFor = (skill: CrewSkill): SkillState => ({ skill, uses: 0, deaths: 0 })
const occupied = (crew: Crew | null): crew is Crew => crew !== null
const alive = (crew: Crew | undefined | null): crew is Crew => !!crew && crew.unit.health > 0
const has = (crew: Crew, keyword: Keyword) => crew.unit.keywords.includes(keyword)

function fighter(unit: UnitView, side: Side, slot: number, originSlot?: number): Crew {
  const definition = units[unit.unitId]
  return { unit, side, slot, definition, originSlot, hasAttacked: false,
    ...(definition.skill && { ability: stateFor(definition.skill) }),
  }
}

export function simulateBattle(left: Board, right: Board, leftSeat: number, rightSeat: number, seed: number,
  orders: Partial<Record<Side, CaptainOrder>> = {}) {
  const formation = (board: Board, side: Side) => board.map((unit, slot) => unit &&
    fighter({ ...unit, keywords: [...unit.keywords] }, side, slot, slot))
  const boards = { left: formation(left, 'left'), right: formation(right, 'right') }
  const events: CombatEvent[] = []
  const pending: Signal[] = []
  const living = (side: Side) => boards[side].filter(alive)
  const neighbors = (side: Side, slot: number) => [boards[side][slot - 1], boards[side][slot + 1]].filter(alive)
  let random = seed
  let nextSummonId = 0
  let effects = 0

  function choose<T>(candidates: readonly T[]): T | undefined {
    if (candidates.length < 2) return candidates[0]
    const [index, next] = nextInt(random, candidates.length)
    random = next
    return candidates[index]
  }

  function prepareCaptain(side: Side) {
    const order = orders[side]
    const power = order && captainBattleSkills[order.skill]
    if (!order || !power) return
    const matches = (crew: Crew) => power.race === 'NONE' || hasRace(crew.definition, power.race)
    const selected = living(side).find(crew => crew.unit.id === order.targetId && matches(crew))
    if (power.target === 'board' && !selected) return
    return { heroId: order.skill, selected, matches, ability: stateFor(power.effect) }
  }

  const captains = { left: prepareCaptain('left'), right: prepareCaptain('right') }

  function effect(source: Crew, trigger: UnitEffect['trigger'], outcome: UnitEffect['outcome'], targets: UnitEffect['targets'], signal?: Signal) {
    const { id, unitId, golden } = source.unit
    events.push({ type: 'Effect', effect: { trigger, outcome, sourceId: id, unitId, golden, targets,
      ...(signal?.heroId ? { heroId: signal.heroId } : signal ? { crewSkill: true } : {}),
    } })
  }

  function update({ unit }: Crew) {
    events.push({ type: 'Update', unitId: unit.id, attack: unit.attack, health: unit.health, keywords: unit.keywords })
  }

  function queue(crew: Crew, trigger: Trigger, subject = crew, enemy?: Crew) {
    const ability = crew.ability
    if (ability?.skill.trigger === trigger && ability.uses < (ability.skill.limit ?? 1)) {
      pending.push({ crew, trigger, subject, enemy, ability })
    }
  }

  function queueCaptain(side: Side, trigger: Trigger, subject: Crew, enemy?: Crew) {
    const captain = captains[side]
    if (!captain || captain.ability.skill.trigger !== trigger || !captain.matches(subject)) return
    const { selected, ability, heroId } = captain
    const fleetTrigger = trigger === 'combatStart' || trigger === 'onAllyDeath' || trigger === 'onAllyKill' ||
      trigger === 'onSummon' || trigger === 'avenge'
    if (selected && !fleetTrigger && selected !== subject) return
    pending.push({ crew: selected ?? subject, subject, trigger, enemy, ability, heroId })
  }

  function notify(trigger: Trigger, subject: Crew, enemy?: Crew) {
    if (trigger === 'onAllyDeath' || trigger === 'avenge' || trigger === 'onAllyKill' || trigger === 'onSummon') {
      for (const crew of living(subject.side)) queue(crew, trigger, subject, enemy)
    } else queue(subject, trigger, subject, enemy)
    queueCaptain(subject.side, trigger, subject, enemy)
  }

  function hitAll(hits: readonly Hit[]) {
    const results: { hit: Hit; shield: boolean; killed: boolean }[] = []
    for (const hit of hits) {
      const { source, target, amount, poisonous } = hit
      if (!alive(target) || amount <= 0) continue
      const { unit } = target
      if (has(target, 'shield')) {
        effect(target, 'shield', 'action', [{ id: unit.id }])
        unit.keywords = unit.keywords.filter(keyword => keyword !== 'shield')
        events.push({ type: 'ShieldBroken', unitId: unit.id })
        results.push({ hit, shield: true, killed: false })
        continue
      }
      unit.health = Math.max(0, unit.health - amount)
      if (poisonous && unit.health) {
        effect(source, 'poisonous', 'damage', [{ id: unit.id }])
        unit.health = 0
      }
      const killed = !unit.health
      if (killed) target.killer = source
      events.push({ type: 'Damage', unitId: unit.id, amount, health: unit.health })
      results.push({ hit, shield: false, killed })
    }
    // Both combatants land their blows before reactions or deathrattles can change the formation.
    for (const { hit: { source, target }, shield, killed } of results) {
      notify(shield ? 'onShieldLost' : 'onDamage', target, source)
      if (killed) notify('onAllyKill', source, target)
    }
  }

  function freeSlots(source: Crew): number[] {
    return boards[source.side].flatMap((crew, slot) => crew ? [] : [slot])
      .sort((a, b) => Math.abs(a - source.slot) - Math.abs(b - source.slot) || a - b)
  }

  function summon(source: Crew, definition: UnitDefinition, slot: number, reborn = false): Crew {
    const keywords = [...definition.keywords ?? []].filter(keyword => !reborn || keyword !== 'reborn')
    const view = { id: 'combat-' + (++nextSummonId), unitId: definition.id,
      attack: definition.attack, health: reborn ? 1 : definition.health, golden: false, keywords }
    const crew = fighter(view, source.side, slot, reborn ? source.originSlot : undefined)
    boards[crew.side][slot] = crew
    events.push({ type: 'Summon', side: crew.side, slot, unit: { ...view } })
    notify('onSummon', crew)
    return crew
  }

  function recipients(source: Crew, action: Extract<Action, { kind: 'buff' | 'keyword' }>): Crew[] {
    const candidates = (action.target === 'adjacent' ? neighbors(source.side, source.slot) : living(source.side))
      .filter(crew => (!action.race || hasRace(crew.definition, action.race)) &&
        (action.kind !== 'keyword' || !has(crew, action.keyword)))
    switch (action.target) {
      case 'self': return candidates.filter(crew => crew === source)
      case 'frontAlly': return candidates.slice(0, 1)
      case 'rearAlly': return candidates.slice(-1)
      case 'weakestAlly': return candidates.sort((a, b) => a.unit.health - b.unit.health).slice(0, 1)
      case 'randomAlly': return visit(choose(candidates))
      case 'adjacent':
      case 'allAllies': return candidates
    }
  }

  function visit(crew: Crew | undefined): Crew[] {
    return alive(crew) ? [crew] : []
  }

  function enemiesFor(signal: Signal, target: Extract<Action, { kind: 'damage' }>['target']): Crew[] {
    const enemies = living(opposite[signal.crew.side])
    switch (target) {
      case 'attacker':
      case 'defender': return visit(signal.enemy)
      case 'allEnemies': return enemies
      case 'weakestEnemy': return enemies.sort((a, b) => a.unit.health - b.unit.health).slice(0, 1)
      case 'randomEnemy': return visit(choose(enemies))
    }
  }

  function buff(source: Crew, trigger: Trigger, targets: Crew[], attack: number, health: number, signal?: Signal) {
    effect(source, trigger, 'buff', targets.map(({ unit }) => ({ id: unit.id,
      ...(attack && { attackGain: attack }), ...(health && { healthGain: health }),
    })), signal)
    for (const target of targets) {
      target.unit.attack += attack
      target.unit.health += health
      update(target)
    }
  }

  function perform(signal: Signal): boolean {
    const { crew, trigger, ability: { skill: { action } } } = signal
    if (action.kind === 'summon') {
      const slots = freeSlots(crew).slice(0, action.count)
      if (!slots.length) return false
      for (const slot of slots) {
        const unit = summon(crew, units[action.unitId], slot)
        effect(crew, trigger, 'summon', [{ id: unit.unit.id }], signal)
      }
      return true
    }
    const targets = action.kind === 'damage' ? enemiesFor(signal, action.target) : recipients(crew, action)
    if (!targets.length) return false
    switch (action.kind) {
      case 'buff': buff(crew, trigger, targets, action.attack, action.health, signal); break
      case 'keyword':
        effect(crew, trigger, 'buff', targets.map(({ unit }) => ({ id: unit.id, keywords: [action.keyword] })), signal)
        for (const target of targets) {
          target.unit.keywords = [...target.unit.keywords, action.keyword]
          update(target)
        }
        break
      case 'damage':
        effect(crew, trigger, 'damage', targets.map(({ unit }) => ({ id: unit.id })), signal)
        hitAll(targets.map(target => ({ source: crew, target, amount: action.amount })))
        break
    }
    return true
  }

  function resolveSignals() {
    // Reactions append to the same queue. A limit also bounds unusual recursive summon or damage chains.
    for (let i = 0; i < pending.length && effects < maxEffects; i += 1) {
      const signal = pending[i]
      const { ability, trigger, crew, subject } = signal
      if (ability.uses >= (ability.skill.limit ?? 1)) continue
      const mayUseFallenSource = trigger === 'deathrattle' || (signal.heroId && crew === subject &&
        captains[crew.side]?.selected === undefined && (trigger === 'onAllyDeath' || trigger === 'avenge'))
      if (!alive(crew) && !mayUseFallenSource) continue
      if (trigger === 'avenge' && ++ability.deaths % 2 !== 0) continue
      if (perform(signal)) {
        ability.uses += 1
        effects += 1
      }
    }
    pending.length = 0
  }

  function resolve() {
    resolveSignals()
    while (true) {
      const dead = sides.flatMap(side => boards[side].filter(occupied).filter(crew => !crew.unit.health))
      if (!dead.length) return
      for (const crew of dead) {
        boards[crew.side][crew.slot] = null
        events.push({ type: 'Death', unitId: crew.unit.id })
      }
      for (const crew of dead) {
        notify('deathrattle', crew, crew.killer)
        notify('onAllyDeath', crew, crew.killer)
        notify('avenge', crew, crew.killer)
      }
      resolveSignals()
      for (const crew of dead) {
        if (!has(crew, 'reborn')) continue
        const slot = freeSlots(crew)[0]
        if (slot === undefined) continue
        const replacement = summon(crew, crew.definition, slot, true)
        effect(crew, 'reborn', 'summon', [{ id: replacement.unit.id }])
      }
      resolveSignals()
    }
  }

  const initiative = { left: fleetInitiative(left), right: fleetInitiative(right) }
  const sizeDifference = living('left').length - living('right').length
  const advantage = sizeDifference || initiative.left - initiative.right
  const first = advantage ? (advantage > 0 ? 'left' : 'right') : choose(sides)!
  const opening = { left: living('left'), right: living('right') }
  const order = [first, opposite[first]] as const
  for (const side of order) {
    const captain = captains[side]
    const source = captain?.selected ?? opening[side].find(crew => captain?.matches(crew))
    if (alive(source)) queueCaptain(side, 'combatStart', source)
    resolve()
  }
  for (let i = 0; i < Math.max(opening.left.length, opening.right.length); i += 1) {
    for (const side of order) {
      const crew = opening[side][i]
      if (!alive(crew)) continue
      const { role, strength } = crew.definition.voyage
      const adjacent = neighbors(side, crew.slot)
      if (role === 'rigger' && adjacent.length) buff(crew, 'combatStart', adjacent, strength, 0)
      queue(crew, 'combatStart')
      resolve()
    }
  }

  function targetFor(side: Side): Crew | undefined {
    const enemies = living(opposite[side])
    const visible = enemies.filter(crew => !has(crew, 'stealth'))
    const candidates = visible.length ? visible : enemies
    const taunts = candidates.filter(crew => has(crew, 'taunt'))
    return choose(taunts.length ? taunts : candidates)
  }

  function strike(attacker: Crew, target: Crew, extra: boolean) {
    events.push({ type: 'Attack', attackerId: attacker.unit.id, targetId: target.unit.id })
    if (has(attacker, 'stealth')) {
      attacker.unit.keywords = attacker.unit.keywords.filter(keyword => keyword !== 'stealth')
      update(attacker)
    }
    if (extra) effect(attacker, 'windfury', 'action', [{ id: target.unit.id }])
    notify('onAttack', attacker, target)
    resolve()
    const { role, strength } = attacker.definition.voyage
    const bonus = !attacker.hasAttacked && role === 'striker' ? strength : 0
    attacker.hasAttacked = true
    if (alive(attacker) && alive(target)) {
      if (bonus) effect(attacker, 'onAttack', 'damage', [{ id: target.unit.id, damageBonus: bonus }])
      const amount = attacker.unit.attack + bonus
      const poisonous = has(attacker, 'poisonous')
      const splash = has(attacker, 'cleave') ? neighbors(target.side, target.slot) : []
      if (splash.length) effect(attacker, 'cleave', 'damage', splash.map(({ unit }) => ({ id: unit.id })))
      hitAll([
        { source: attacker, target, amount, poisonous },
        { source: target, target: attacker, amount: target.unit.attack, poisonous: has(target, 'poisonous') },
        ...splash.map(crew => ({ source: attacker, target: crew, amount, poisonous })),
      ])
      resolve()
    }
    if (alive(attacker)) {
      notify('afterAttack', attacker, target)
      resolve()
    }
  }

  let turn = first
  let passes = 0
  const lastSlot = { left: -1, right: -1 }
  for (let i = 0; i < maxTurns && effects < maxEffects && passes < 2; i += 1) {
    const side = turn
    turn = opposite[side]
    const allies = living(side)
    if (!allies.length || !living(turn).length) break
    const attackers = allies.filter(crew => crew.unit.attack > 0)
    const attacker = attackers.find(crew => crew.slot > lastSlot[side]) ?? attackers[0]
    const target = attacker && targetFor(side)
    if (!attacker || !target) {
      passes += 1
      continue
    }
    lastSlot[side] = attacker.slot
    passes = 0
    strike(attacker, target, false)
    const extra = alive(attacker) && has(attacker, 'windfury') && effects < maxEffects && targetFor(side)
    if (extra) strike(attacker, extra, true)
  }

  const remaining = { left: living('left'), right: living('right') }
  const winner = remaining.left.length && !remaining.right.length ? 'left'
    : !remaining.left.length && remaining.right.length ? 'right' : 'draw'
  const playerDamage = winner === 'draw' ? 0 : Math.min(economy.damageCap,
    1 + remaining[winner].reduce((damage, crew) => damage + crew.definition.tier, 0))
  const returning = (side: Side): Voyager[] => remaining[side].flatMap(({ unit, originSlot }) =>
    originSlot === undefined ? [] : [{ unit, slot: originSlot }])
  const survivors = { left: returning('left'), right: returning('right') }
  const battle: BattleView = { left, right, leftSeat, rightSeat, ghostSeat: null, events, winner, playerDamage, initiative }
  return { battle, survivors }
}
