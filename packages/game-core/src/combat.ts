import { economy, effectValue, summonPools, units } from '@autobattler/content'
import type { BuffEffect, DamageEffect, SummonEffect, UnitDefinition } from '@autobattler/content'
import { BOARD_SIZE } from '@autobattler/protocol'
import type { BattleView, CombatEvent, Keyword, UnitView } from '@autobattler/protocol'
import { adjacentUnits, auraStats, copySummon, summonMultipliers } from './effects.ts'
import { nextInt } from './random.ts'

type Side = 'left' | 'right'
type Board = (UnitView | null)[]
type Action = BuffEffect | DamageEffect | SummonEffect

interface CombatUnit {
  definition: UnitDefinition
  view: UnitView
  side: Side
  slot: number
  rawAttack: number
  maxHealth: number
  auraHealth: number
}

interface SummonPosition {
  side: Side
  after?: CombatUnit
}

interface EffectContext {
  golden?: boolean
  subject?: CombatUnit
  position?: SummonPosition
  initialDragons?: number
  attacker?: CombatUnit
}

interface Hit {
  source: CombatUnit
  target: CombatUnit
  amount: number
}

interface ShieldLoss {
  unit: CombatUnit
  observers: CombatUnit[]
}

const sides = ['left', 'right'] as const
const opposite = { left: 'right', right: 'left' } as const
const maxTurns = 160
const maxEvents = 8_000
const stat = (value: number) => Math.max(0, Math.min(Number.MAX_SAFE_INTEGER, value))
const hasKeyword = (unit: CombatUnit, keyword: Keyword) => unit.view.keywords.includes(keyword)

function combatUnit(view: UnitView, side: Side, slot: number, maxHealth = view.health): CombatUnit {
  return {
    definition: units[view.unitId], view, side, slot, rawAttack: view.attack, maxHealth, auraHealth: 0,
  }
}

export function simulateBattle(
  left: Board, right: Board, leftSeat: number, rightSeat: number, ghostSeat: number | null,
  leftTier: number, rightTier: number, seed: number,
): BattleView {
  const boards = {
    left: left.map((view, slot) => view && combatUnit(structuredClone(view), 'left', slot)),
    right: right.map((view, slot) => view && combatUnit(structuredClone(view), 'right', slot)),
  }
  const occupied = (side: Side) => boards[side].filter(unit => unit !== null)
  const present = (unit: CombatUnit) => boards[unit.side][unit.slot] === unit
  const alive = (unit: CombatUnit) => present(unit) && unit.view.health > 0
  const living = (side: Side) => occupied(side).filter(alive)
  // Keep an attacker's place in the order if it dies, and the places of deaths still resolving.
  const formation = { left: occupied('left'), right: occupied('right') }
  const lastAttacker: Partial<Record<Side, CombatUnit>> = {}
  const fallenMechs: Record<Side, CombatUnit[]> = { left: [], right: [] }
  const shieldLosses: ShieldLoss[] = []
  const events: CombatEvent[] = []
  const withinLimit = () => events.length < maxEvents
  const usedIds = new Set([...formation.left, ...formation.right].map(unit => unit.view.id))
  let random = seed
  let tokenId = 0
  let summons = 0

  function choose<T>(options: readonly T[]): T | undefined {
    if (!options.length) return undefined
    const [index, next] = nextInt(random, options.length)
    random = next
    return options[index]
  }

  function update(unit: CombatUnit) {
    const { id, attack, health, keywords } = unit.view
    events.push({ type: 'Update', unitId: id, attack, health, keywords: [...keywords] })
  }

  function reconcileAuras() {
    const views = { left: living('left').map(unit => unit.view), right: living('right').map(unit => unit.view) }
    for (const side of sides) {
      for (const unit of living(side)) {
        const aura = auraStats(unit.view, views[side], views[opposite[side]])
        const attack = stat(unit.rawAttack + aura.attack)
        // A health gain raises current health. Losing an aura lowers the maximum and clips excess health.
        const health = stat(Math.min(unit.maxHealth + aura.health,
          unit.view.health + Math.max(0, aura.health - unit.auraHealth)))
        unit.auraHealth = aura.health
        if (attack === unit.view.attack && health === unit.view.health) continue
        Object.assign(unit.view, { attack, health })
        update(unit)
      }
    }
  }

  function buffTargets(source: CombatUnit, effect: BuffEffect, subject?: CombatUnit): CombatUnit[] {
    const { target } = effect
    if (target === 'self') return alive(source) ? [source] : []
    if (target === 'subject') return subject && alive(subject) ? [subject] : []
    if (target === 'adjacent') {
      const order = formation[source.side]
      return adjacentUnits(order.map(unit => alive(unit) ? unit : null), order.indexOf(source))
    }
    const allies = living(source.side)
    if (target === 'allAllies') return allies
    if (target === 'taunts') return allies.filter(unit => hasKeyword(unit, 'taunt'))
    if (target === 'randomAlly') {
      const selected = choose(effect.keyword === 'shield' ? allies.filter(unit => !hasKeyword(unit, 'shield')) : allies)
      return selected ? [selected] : []
    }
    if ('oneEach' in target) {
      return target.oneEach.flatMap(race => {
        const selected = choose(allies.filter(unit => unit.definition.race === race))
        return selected ? [selected] : []
      })
    }
    const matching = allies.filter(unit => unit.definition.race === target.race && (!target.others || unit !== source))
    if (target.mode === 'all') return matching
    const selected = target.mode === 'chosen' && subject && matching.includes(subject) ? subject : choose(matching)
    return selected ? [selected] : []
  }

  function buff(source: CombatUnit, effect: BuffEffect, context: EffectContext) {
    const golden = context.golden ?? source.view.golden
    const scale = effect.scale === 'sourceAttack' ? source.view.attack
      : effect.scale === 'friendlyDragons' ? dragonCount(source.side) : 1
    const attackGain = effectValue(effect.attack, golden) * scale
    const healthGain = effectValue(effect.health, golden) * scale
    const repeats = effect.repeats === undefined ? 1 : effectValue(effect.repeats, golden)
    for (let i = 0; i < repeats && withinLimit(); i += 1) {
      for (const target of buffTargets(source, effect, context.subject)) {
        const { view } = target
        const attack = stat(view.attack + attackGain)
        const health = stat(view.health + healthGain)
        const keyword = effect.keyword && !hasKeyword(target, effect.keyword) ? effect.keyword : undefined
        if (attack === view.attack && health === view.health && !keyword) continue
        target.rawAttack = stat(target.rawAttack + attackGain)
        target.maxHealth = stat(target.maxHealth + healthGain)
        Object.assign(view, { attack, health })
        if (keyword) view.keywords.push(keyword)
        update(target)
      }
    }
  }

  function insertSummon(position: SummonPosition, unit: CombatUnit) {
    const { side, after } = position
    const board = boards[side]
    const order = formation[side]
    const index = after ? order.indexOf(after) + 1 : order.length
    const previous = order.slice(0, index).findLast(present)
    const following = order.slice(index).find(present)
    const preferredSlot = after ? after.slot + Number(present(after)) : BOARD_SIZE
    let slot = Math.max((previous?.slot ?? -1) + 1, Math.min(preferredSlot, following?.slot ?? BOARD_SIZE))

    function move(from: number, to: number) {
      const moved = board[from]!
      board[to] = moved
      board[from] = null
      moved.slot = to
      events.push({ type: 'Move', unitId: moved.view.id, slot: to })
    }

    const freeOnRight = board.indexOf(null, slot)
    if (freeOnRight >= 0) {
      for (let to = freeOnRight; to > slot; to -= 1) move(to - 1, to)
    } else {
      slot -= 1
      const freeOnLeft = board.lastIndexOf(null, slot)
      for (let to = freeOnLeft; to < slot; to += 1) move(to + 1, to)
    }
    unit.slot = slot
    board[slot] = unit
    order.splice(index, 0, unit)
    position.after = unit
    events.push({ type: 'Summon', side, slot, unit: structuredClone(unit.view) })
  }

  function spawn(position: SummonPosition, view: Omit<UnitView, 'id'>, maxHealth: number): CombatUnit | undefined {
    const { side } = position
    if (!withinLimit() || !boards[side].includes(null)) return undefined
    let id: string
    do { id = `combat-${++tokenId}` } while (usedIds.has(id))
    usedIds.add(id)
    const unit = combatUnit({ ...view, id, keywords: [...view.keywords] }, side, -1, maxHealth)
    insertSummon(position, unit)
    summons += 1
    reconcileAuras()
    for (const observer of living(side)) {
      const trigger = observer.definition.effects?.onSummon
      if (observer !== unit && trigger?.race === unit.definition.race) buff(observer, trigger.buff, { subject: unit })
    }
    return unit
  }

  function spawnBase(position: SummonPosition, definition: UnitDefinition, golden: boolean,
    keyword?: Keyword, reborn = false) {
    const keywords = new Set((golden ? definition.goldenKeywords ?? definition.keywords : definition.keywords) ?? [])
    if (keyword) keywords.add(keyword)
    if (reborn) keywords.delete('reborn')
    const multiplier = golden ? 2 : 1
    const maxHealth = definition.health * multiplier
    return spawn(position, {
      unitId: definition.id, golden, attack: definition.attack * multiplier, health: reborn ? 1 : maxHealth,
      keywords: [...keywords],
    }, maxHealth)
  }

  function summonMinion(source: CombatUnit, position: SummonPosition, definition: UnitDefinition,
    golden: boolean, keyword?: Keyword) {
    const multipliers = summonMultipliers(living(source.side).map(unit => unit.view))
    const original = spawnBase(position, definition, golden, keyword)
    if (!original) return

    // Khadgar copies the minion after summon buffs. Each copy can trigger earlier Khadgars and summon buffs again.
    copySummon(original, multipliers, unit => {
      const { unitId, golden, keywords, health } = unit.view
      return spawn(position, {
        unitId, golden, keywords, attack: unit.rawAttack, health: stat(health - unit.auraHealth),
      }, unit.maxHealth)
    })
  }

  function summon(source: CombatUnit, effect: SummonEffect, context: EffectContext) {
    const golden = context.golden ?? source.view.golden
    const side = effect.side === 'enemy' ? opposite[source.side] : source.side
    const position = context.position?.side === side ? context.position
      : { side, after: side === source.side ? source : formation[side].at(-1) }
    const count = effectValue(effect.count, golden) * (effect.scale === 'sourceAttack' ? source.view.attack : 1)
    const pool = effect.pool
    const canSummon = () => withinLimit() && boards[side].includes(null)
    if (typeof pool === 'object') {
      for (let i = 0; i < count && canSummon(); i += 1) {
        summonMinion(source, position, units[pool.unitId], golden && !!pool.golden, effect.keyword)
      }
      return
    }
    if (pool === 'fallenMechs') {
      for (const mech of fallenMechs[side].slice(0, count)) {
        if (!canSummon()) break
        summonMinion(source, position, mech.definition, mech.view.golden, effect.keyword)
      }
      return
    }
    const choices = summonPools[pool].filter(definition => definition.id !== source.view.unitId)
    if (!choices.length) return
    for (let i = 0; i < count && canSummon(); i += 1) {
      summonMinion(source, position, choose(choices)!, false, effect.keyword)
    }
  }

  function hitAll(hits: Hit[], attacker?: CombatUnit): number {
    const damaged: Hit[] = []
    let overkills = 0
    for (const hit of hits) {
      const { source, target, amount } = hit
      if (amount <= 0 || !alive(target)) continue
      const { view } = target
      if (hasKeyword(target, 'shield')) {
        view.keywords = view.keywords.filter(keyword => keyword !== 'shield')
        events.push({ type: 'ShieldBroken', unitId: view.id })
        shieldLosses.push({ unit: target, observers: living(target.side) })
      } else {
        if (source === attacker && target.side !== source.side && amount > view.health) overkills += 1
        view.health = hasKeyword(source, 'poisonous') ? 0 : Math.max(0, view.health - amount)
        events.push({ type: 'Damage', unitId: view.id, amount, health: view.health })
        damaged.push(hit)
      }
    }
    // Finish simultaneous damage before reacting. Mortally wounded units still occupy their slots here.
    for (const { source, target } of damaged) {
      const effect = target.definition.effects?.onDamage
      if (effect) summon(target, effect, {})
      if (target.view.health > 0 || source.side === target.side) continue
      for (const observer of living(source.side)) {
        const trigger = observer.definition.effects?.onAllyKill
        if (trigger?.race === source.definition.race) buff(observer, trigger.buff, { subject: source })
      }
    }
    return overkills
  }

  function resolveShieldLosses() {
    for (const { unit, observers } of shieldLosses.splice(0)) {
      for (const observer of observers) {
        const trigger = observer.definition.effects?.onShieldLost
        if (trigger && alive(observer) && (!trigger.othersOnly || observer !== unit)) {
          buff(observer, trigger, { subject: unit })
        }
      }
    }
  }

  function dragonCount(side: Side): number {
    return living(side).filter(unit => unit.definition.race === 'DRAGON').length
  }

  function damage(source: CombatUnit, effect: DamageEffect, context: EffectContext): number {
    const golden = context.golden ?? source.view.golden
    const repeats = effect.repeats === undefined ? 1 : effectValue(effect.repeats, golden)
    const scale = effect.scale === 'friendlyDragons' ? context.initialDragons ?? dragonCount(source.side) : 1
    const amount = stat(effectValue(effect.amount, golden) * scale)
    if (amount === 0) return 0
    let overkills = 0
    for (let i = 0; i < repeats && withinLimit(); i += 1) {
      const enemies = living(opposite[source.side])
      const target = effect.target === 'randomEnemy' ? choose(enemies) : enemies[0]
      const targets = effect.target === 'all' ? [...living('left'), ...living('right')] : target ? [target] : []
      overkills += hitAll(targets.map(target => ({ source, target, amount })), context.attacker)
    }
    return overkills
  }

  function applyEffect(source: CombatUnit, effect: Action, context: EffectContext = {}) {
    switch (effect.kind) {
      case 'buff': buff(source, effect, context); break
      case 'summon': summon(source, effect, context); break
      case 'damage': damage(source, effect, context); break
    }
  }

  function deathrattleMultiplier(allies: readonly CombatUnit[]): number {
    return allies.reduce((multiplier, unit) => Math.max(multiplier,
      effectValue(unit.definition.effects?.multipliers?.deathrattle, unit.view.golden)), 1)
  }

  function resolveDeaths() {
    while (true) {
      resolveShieldLosses()
      const dead = [...occupied('left'), ...occupied('right')].filter(unit => unit.view.health === 0)
      if (!dead.length) break
      // Baron's existing aura can apply when Baron dies in the same wave. A summon refreshes that aura.
      const multipliers = { left: deathrattleMultiplier(occupied('left')), right: deathrattleMultiplier(occupied('right')) }
      const summonsBeforeDeaths = summons
      for (const unit of dead) {
        boards[unit.side][unit.slot] = null
        events.push({ type: 'Death', unitId: unit.view.id })
        if (unit.definition.race === 'MECHANICAL') fallenMechs[unit.side].push(unit)
      }
      const observers = { left: living('left'), right: living('right') }
      reconcileAuras()
      if (!withinLimit()) break
      const reborn: { unit: CombatUnit; position: SummonPosition }[] = []
      for (const unit of dead) {
        const position = { side: unit.side, after: unit }
        const rattles = [{ unitId: unit.view.unitId, golden: unit.view.golden }, ...(unit.view.deathrattles ?? [])]
        for (const { unitId, golden } of rattles) {
          const effect = units[unitId]?.effects?.deathrattle
          if (!effect) continue
          const repeats = summons === summonsBeforeDeaths ? multipliers[unit.side] : deathrattleMultiplier(living(unit.side))
          for (let i = 0; i < repeats && withinLimit(); i += 1) applyEffect(unit, effect, { golden, position })
        }
        if (hasKeyword(unit, 'reborn')) reborn.push({ unit, position })
        for (const observer of observers[unit.side]) {
          const trigger = observer.definition.effects?.onAllyDeath
          if (alive(observer) && trigger?.race === unit.definition.race) {
            applyEffect(observer, trigger.action, { subject: unit })
          }
        }
      }
      for (const { unit, position } of reborn) {
        spawnBase(position, unit.definition, unit.view.golden, undefined, true)
      }
    }
    for (const side of sides) formation[side] = formation[side].filter(unit => present(unit) || unit === lastAttacker[side])
  }

  function startCombat() {
    reconcileAuras()
    resolveDeaths()
    const starters = {
      left: living('left').filter(unit => unit.definition.effects?.combatStart),
      right: living('right').filter(unit => unit.definition.effects?.combatStart),
    }
    const dragons = { left: dragonCount('left'), right: dragonCount('right') }
    const first = starters.left.length && starters.right.length ? choose(sides)! : 'left'
    const count = Math.max(starters.left.length, starters.right.length)
    for (let i = 0; i < count && withinLimit(); i += 1) {
      for (const side of [first, opposite[first]]) {
        const unit = starters[side][i]
        const effect = unit?.definition.effects?.combatStart
        if (effect && alive(unit)) {
          damage(unit, effect, { initialDragons: dragons[side] })
          resolveDeaths()
        }
      }
    }
  }

  function attackTarget(attacker: CombatUnit): CombatUnit | undefined {
    const enemies = living(opposite[attacker.side])
    if (!enemies.length) return undefined
    if (attacker.definition.effects?.attackTarget === 'lowestAttack') {
      const minimum = Math.min(...enemies.map(unit => unit.view.attack))
      return choose(enemies.filter(unit => unit.view.attack === minimum))
    }
    const taunts = enemies.filter(unit => hasKeyword(unit, 'taunt'))
    return choose(taunts.length ? taunts : enemies)
  }

  function strike(attacker: CombatUnit, target: CombatUnit) {
    events.push({ type: 'Attack', attackerId: attacker.view.id, targetId: target.view.id })
    const multiplier = effectValue(attacker.definition.effects?.attackMultiplier, attacker.view.golden)
    if (multiplier > 1) {
      const gain = (multiplier - 1) * attacker.view.attack
      attacker.rawAttack = stat(attacker.rawAttack + gain)
      attacker.view.attack = stat(attacker.view.attack + gain)
      update(attacker)
    }
    const hits: Hit[] = [
      { source: attacker, target, amount: attacker.view.attack },
      { source: target, target: attacker, amount: target.view.attack },
    ]
    if (attacker.definition.effects?.cleave) {
      for (const neighbor of adjacentUnits(boards[target.side], target.slot)) {
        hits.push({ source: attacker, target: neighbor, amount: attacker.view.attack })
      }
    }
    const effect = attacker.definition.effects?.overkill
    const position = { side: attacker.side, after: attacker }
    // Overkill damage is still part of the attack. Its next target must already be alive before deathrattles.
    for (let pending = hitAll(hits, attacker); effect && pending > 0 && withinLimit(); pending -= 1) {
      if (effect.kind === 'summon') summon(attacker, effect, { position })
      else pending += damage(attacker, effect, { attacker })
    }
    resolveDeaths()
  }

  let next = formation.left.length === formation.right.length ? choose(sides)!
    : formation.left.length > formation.right.length ? 'left' : 'right'
  startCombat()

  let idleTurns = 0
  for (let turn = 0; turn < maxTurns && withinLimit() && idleTurns < 2; turn += 1) {
    if (!living('left').length || !living('right').length) break
    const side = next
    next = opposite[side]
    const order = formation[side]
    const previous = lastAttacker[side]
    const start = previous ? order.indexOf(previous) + 1 : 0
    const attacker = [...order.slice(start), ...order.slice(0, start)]
      .find(unit => alive(unit) && unit.view.attack > 0)
    const target = attacker && attackTarget(attacker)
    if (!attacker || !target) {
      idleTurns += 1
      continue
    }
    idleTurns = 0
    lastAttacker[side] = attacker
    const swings = hasKeyword(attacker, 'megaWindfury') ? 4 : hasKeyword(attacker, 'windfury') ? 2 : 1
    strike(attacker, target)
    for (let i = 1; i < swings && withinLimit() && alive(attacker) && attacker.view.attack > 0; i += 1) {
      const nextTarget = attackTarget(attacker)
      if (!nextTarget) break
      strike(attacker, nextTarget)
    }
  }

  const remaining = { left: living('left'), right: living('right') }
  let winner: BattleView['winner'] = 'draw'
  if (withinLimit() && remaining.left.length && !remaining.right.length) winner = 'left'
  if (withinLimit() && remaining.right.length && !remaining.left.length) winner = 'right'
  const playerDamage = winner === 'draw' ? 0 : Math.min(
    economy.damageCap, (winner === 'left' ? leftTier : rightTier) +
    remaining[winner].reduce((sum, unit) => sum + unit.definition.tier, 0),
  )
  return { left, right, leftSeat, rightSeat, ghostSeat, winner, playerDamage, events }
}
