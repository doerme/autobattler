import assert from 'node:assert/strict'
import test from 'node:test'
import type { CaptainBattleSkillId } from '@autobattler/content'
import { BOARD_SIZE, combatEventSchema, snapshotSchema } from '@autobattler/protocol'
import type { BattleView, CombatEvent, UnitView } from '@autobattler/protocol'
import { advanceMatch, applyCommand, createMatch, simulateBattle, snapshotFor } from './index.ts'

function board(...berths: [slot: number, unit: UnitView][]) {
  const slots = Array<UnitView | null>(BOARD_SIZE).fill(null)
  for (const [slot, unit] of berths) slots[slot] = unit
  return slots
}

function crew(id: string, unitId: string, attack = 2, health = 40): UnitView {
  return { id, unitId, attack, health, golden: false, keywords: [] }
}

function exchanges(battle: BattleView) {
  const result: { attack: Extract<CombatEvent, { type: 'Attack' }>; events: CombatEvent[] }[] = []
  for (const event of battle.events) {
    if (event.type === 'Attack') result.push({ attack: event, events: [] })
    else result.at(-1)?.events.push(event)
  }
  return result
}

function captainTargets(events: CombatEvent[], skill: CaptainBattleSkillId) {
  return events.flatMap(event => {
    if (event.type !== 'Effect' || event.effect.heroId !== skill) return []
    combatEventSchema.parse(event)
    return event.effect.targets
  })
}

function damageTo(events: CombatEvent[], id: string) {
  return events.flatMap(event => event.type === 'Damage' && event.unitId === id ? [event.amount] : [])
}

function voyage(seed: number, heroId: CaptainBattleSkillId, left: (UnitView | null)[], right: (UnitView | null)[]) {
  const state = createMatch(seed, 0, [0, 1])
  assert.equal(applyCommand(state, 0, { type: 'ChooseHero', heroId }, 0), null)
  assert.equal(applyCommand(state, 1, { type: 'ChooseHero', heroId: state.players[1].heroOffers![0] }, 0), null)
  const choice = snapshotFor(state, 0, 0).you.choice
  assert.ok(choice?.kind === 'options')
  assert.equal(applyCommand(state, 0, { type: 'ChooseOption', choiceId: choice.id, optionId: choice.options[1].id }, 0), null)
  state.players[0].board = left
  state.players[1].board = right
  return state
}

test('opposing captain orders change initiative and modify the same counter', () => {
  const dragon = { skill: 'harbor-captain-dragon-8', targetId: 'left-lookout' } as const
  const murloc = { skill: 'harbor-captain-murloc-1', targetId: 'right-purser' } as const
  const left = board([0, crew(dragon.targetId, 'harbor-crew-dragon-5', 4)])
  const right = board([0, crew('right-lookout', 'harbor-crew-murloc-2')], [1, crew(murloc.targetId, 'harbor-crew-murloc-3')])
  const original = structuredClone([left, right])
  const baseline = simulateBattle(left, right, 0, 1, 1).battle
  assert.equal(exchanges(baseline)[0].attack.attackerId, 'right-lookout')

  const { battle } = simulateBattle(left, right, 0, 1, 1, { left: dragon, right: murloc })
  const turns = exchanges(battle)
  assert.deepEqual(turns[0].attack, { type: 'Attack', attackerId: dragon.targetId, targetId: 'right-lookout' })
  const leftTurns = turns.filter(({ attack }) => attack.attackerId === dragon.targetId)
  assert.deepEqual(leftTurns.slice(0, 2).map(({ events }) => damageTo(events, dragon.targetId)), [[3], [1]])
  assert.deepEqual(captainTargets(battle.events, dragon.skill), [
    { id: dragon.targetId, initiativeGain: 1 }, { id: 'right-lookout', attackLoss: 1 },
  ])
  assert.deepEqual(captainTargets(battle.events, murloc.skill), [
    { id: 'right-lookout', healthGain: 2 }, { id: dragon.targetId, damageBonus: 2 },
  ])
  assert.deepEqual([left, right], original)
  assert.deepEqual([battle.left, battle.right], original)
})

test('a Dragon guard mitigates each flank once and gains health after covering both', () => {
  const skill = 'harbor-captain-dragon-6'
  const attacker = 'harbor-crew-common-1'
  const left = board([0, crew('front-rival', attacker, 6)], [2, crew('back-rival', attacker, 6)])
  const guard = crew('guard', 'harbor-crew-dragon-2', 2, 60)
  for (const secondFlank of ['harbor-crew-dragon-4', attacker]) {
    const bothFlanks = secondFlank !== attacker
    const right = board([0, crew('front-wing', 'harbor-crew-dragon-4')], [1, guard], [2, crew('back-wing', secondFlank)])
    const { battle } = simulateBattle(left, right, 0, 1, 0, { right: { skill, targetId: guard.id } })
    const incoming = exchanges(battle).filter(({ attack }) => attack.attackerId.endsWith('-rival'))
    assert.deepEqual(incoming.slice(0, 4).map(({ attack, events }) => [attack.targetId, damageTo(events, guard.id)]), [
      [guard.id, [2]], [guard.id, [bothFlanks ? 4 : 6]], [guard.id, [6]], [guard.id, [6]],
    ])
    assert.deepEqual(captainTargets(battle.events, skill), bothFlanks ? [
      { id: guard.id, damageReduction: 2 }, { id: guard.id, damageReduction: 2 }, { id: guard.id, healthGain: 2 },
    ] : [{ id: guard.id, damageReduction: 2 }])
    if (bothFlanks) {
      const second = incoming[1].events
      const hit = second.findIndex(event => event.type === 'Damage' && event.unitId === guard.id)
      const buff = second.findIndex(event => event.type === 'Effect' && event.effect.heroId === skill && event.effect.outcome === 'buff')
      assert.ok(hit >= 0 && buff > hit)
    }
  }
})

test('Elemental echo waits for a real wound and empowers only the following ally attack', () => {
  const skill = 'harbor-captain-elemental-3'
  const selected = crew('selected', 'harbor-crew-elemental-3')
  const left = board([0, selected], [1, crew('next-berth', 'harbor-crew-elemental-2')])
  const right = board([0, crew('rival', 'harbor-crew-common-1', 1)])
  const { battle } = simulateBattle(left, right, 0, 1, 1, { left: { skill, targetId: selected.id } })
  const turns = exchanges(battle)
  assert.equal(turns[0].attack.targetId, selected.id)
  assert.deepEqual(damageTo(turns[0].events, selected.id), [])
  assert.deepEqual(captainTargets(turns[0].events, skill), [])
  assert.deepEqual(damageTo(turns[1].events, selected.id), [1])
  assert.deepEqual(captainTargets(turns[1].events, skill), [{ id: selected.id, healthGain: 2 }])
  const allyTurns = turns.filter(({ attack }) => attack.attackerId === 'next-berth')
  assert.deepEqual(allyTurns.slice(0, 2).map(({ events }) => damageTo(events, 'rival')), [[4], [2]])
  assert.deepEqual(captainTargets(battle.events, skill), [
    { id: selected.id, healthGain: 2 }, { id: 'rival', damageBonus: 2 },
  ])
})

test('Mechanical guard repair uses actual captain mitigation and caps at two hull points', () => {
  const skill = 'harbor-captain-mechanical-7'
  const guard = crew('guard', 'harbor-crew-mechanical-3')
  const protectedCrew = crew('protected', 'harbor-crew-mechanical-2')
  const right = board([0, protectedCrew], [1, guard])
  for (const [attack, repair, reduction] of [[2, 0, 0], [3, 1, 1], [5, 2, 3]]) {
    const left = board([0, crew('rival', 'harbor-crew-common-1', attack)])
    const { battle, settlement } = simulateBattle(left, right, 0, 1, 0, { right: { skill, targetId: guard.id } })
    const incoming = exchanges(battle).filter(exchange => exchange.attack.attackerId === 'rival')
    assert.equal(incoming[0].attack.targetId, guard.id)
    assert.deepEqual(damageTo(incoming[0].events, guard.id), [])
    assert.deepEqual(damageTo(incoming[1].events, guard.id), [attack])
    assert.deepEqual(captainTargets(battle.events, skill), reduction ? [{ id: guard.id, damageReduction: reduction }] : [])
    assert.equal(settlement.right.repair, repair)
    assert.equal(settlement.left.repair, 0)
  }

  const left = board([0, crew('rival', 'harbor-crew-common-1', 5)])
  const directHit = simulateBattle(left, board([1, guard]), 0, 1, 0, { right: { skill, targetId: guard.id } })
  assert.equal(directHit.settlement.right.repair, 0)
  assert.deepEqual(captainTargets(directHit.battle.events, skill), [])
})

test('Mechanical captain repair is applied to the returning ship', () => {
  const skill = 'harbor-captain-mechanical-7'
  const guard = crew('guard', 'harbor-crew-mechanical-3')
  const left = board([0, crew('protected', 'harbor-crew-mechanical-2')], [1, guard])
  const right = board([0, crew('rival-lookout', 'harbor-crew-common-4', 5, 2)])
  const state = voyage(3, skill, left, right)
  state.players[0].health = 7

  for (const [ordered, shipHealth] of [[false, 7], [true, 9]] as const) {
    const match = structuredClone(state)
    if (ordered) assert.equal(applyCommand(match, 0, { type: 'UseHeroPower', targetId: guard.id }, 0), null)
    assert.equal(match.players[0].health, 7)
    assert.ok(advanceMatch(match, match.deadline!))
    assert.ok(advanceMatch(match, match.deadline!))
    assert.equal(match.players[0].lastVoyage?.shipHealth, shipHealth)
  }
})

test('Murloc cargo passes to the earlier adjacent survivor and adds one capacity if that crew returns', () => {
  const skill = 'harbor-captain-murloc-5'
  const carrier = crew('carrier', 'harbor-crew-murloc-1', 2, 1)
  const earlier = crew('earlier', 'harbor-crew-murloc-3', 4, 12)
  const later = crew('later', 'harbor-crew-murloc-11', 4, 12)
  const left = board([0, earlier], [1, carrier], [2, later])
  const right = board([1, crew('rival', 'harbor-crew-common-1', 3, 6)])
  const { battle, settlement } = simulateBattle(left, right, 0, 1, 1, { left: { skill, targetId: carrier.id } })
  const opening = exchanges(battle)[0].events
  const death = opening.findIndex(event => event.type === 'Death' && event.unitId === carrier.id)
  const handoff = opening.findIndex(event => event.type === 'Effect' && event.effect.heroId === skill)
  assert.ok(death >= 0 && handoff > death)
  assert.deepEqual(captainTargets(battle.events, skill), [{ id: earlier.id, healthGain: 2 }])
  assert.equal(settlement.left.cargoCarrierId, earlier.id)
  assert.equal(settlement.right.cargoCarrierId, undefined)

  const state = voyage(4, skill, left, right)
  state.players[0].cargo = 6

  for (const [ordered, recipientHealth, delivered] of [[false, 12, 2], [true, 12, 3], [true, 1, 1]] as const) {
    const match = structuredClone(state)
    match.players[0].board[0]!.health = recipientHealth
    if (ordered) assert.equal(applyCommand(match, 0, { type: 'UseHeroPower', targetId: carrier.id }, 0), null)
    assert.ok(advanceMatch(match, match.deadline!))
    const snapshot = snapshotSchema.parse(snapshotFor(match, 0, match.battleStartedAt!))
    assert.ok(snapshot.battle)
    assert.deepEqual(captainTargets(snapshot.battle.events, skill), ordered ? [{ id: earlier.id, healthGain: 2 }] : [])
    assert.ok(advanceMatch(match, match.deadline!))
    assert.equal(match.players[0].lastVoyage?.delivered, delivered)
  }
})
