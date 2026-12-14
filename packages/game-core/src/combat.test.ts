import assert from 'node:assert/strict'
import test from 'node:test'
import { recruitUnits, units } from '@autobattler/content'
import type { CrewRole } from '@autobattler/content'
import { BOARD_SIZE, combatEventSchema } from '@autobattler/protocol'
import type { BattleView, UnitView } from '@autobattler/protocol'
import { simulateBattle } from './combat.ts'

const board = () => Array<UnitView | null>(BOARD_SIZE).fill(null)

function crew(id: string, kind: CrewRole, attack = 3, health = 10): UnitView {
  return { id, unitId: recruitUnits.find(unit => unit.voyage.role === kind && unit.race === 'NONE' && !unit.races)!.id,
    attack, health, golden: false, keywords: [] }
}

function skillEvents(battle: BattleView) {
  return battle.events.flatMap(event => {
    combatEventSchema.parse(event)
    return event.type === 'Effect' && event.effect.crewSkill ? [event.effect] : []
  })
}

function damageTo(battle: BattleView, unitId: string) {
  return battle.events.flatMap(event => event.type === 'Damage' && event.unitId === unitId ? [event.amount] : [])
}

test('lookout initiative and a neighbouring guard change the first exchange', () => {
  const left = board()
  const right = board()
  left[0] = crew('lookout', 'lookout')
  right[0] = crew('carrier', 'carrier')
  right[1] = crew('guard', 'guard')
  const original = structuredClone([left, right])
  const { battle } = simulateBattle(left, right, 0, 1, 1)
  const attack = battle.events.find(event => event.type === 'Attack')
  assert.deepEqual(attack, { type: 'Attack', attackerId: 'lookout', targetId: 'guard' })
  const damage = battle.events.find(event => event.type === 'Damage')
  const guardStrength = units[right[1].unitId].voyage.strength
  assert.deepEqual(damage, { type: 'Damage', unitId: 'guard', amount: 3 - guardStrength, health: 7 + guardStrength })
  assert.deepEqual([left, right], original)
})

test('rigging strengthens adjacent crew for this fight and the replay carries the change', () => {
  const left = board()
  left[0] = crew('rigging', 'rigger')
  left[1] = crew('guard', 'guard')
  const right = board()
  right[0] = crew('rival', 'carrier')
  const { battle } = simulateBattle(left, right, 0, 1, 1)
  assert.equal(battle.events[0].type, 'Effect')
  const riggingStrength = units[left[0].unitId].voyage.strength
  assert.deepEqual(battle.events[1], { type: 'Update', unitId: 'guard', attack: 3 + riggingStrength, health: 10, keywords: [] })
  assert.equal(left[1].attack, 3)
})

test('simultaneous losses settle as a draw and empty ships never grant survival credit', () => {
  const left = board()
  const right = board()
  left[0] = crew('a', 'carrier', 4, 4)
  right[0] = crew('b', 'carrier', 4, 4)
  const { battle, survivors } = simulateBattle(left, right, 0, 1, 1)
  assert.equal(battle.winner, 'draw')
  assert.equal(battle.playerDamage, 0)
  assert.deepEqual(survivors, { left: [], right: [] })
  assert.equal(simulateBattle(left, board(), 0, 1, 1).battle.winner, 'left')
})

function card(unitId: string, attack = 3, health = 10): UnitView {
  assert.ok(units[unitId])
  return { id: unitId, unitId, attack, health, golden: false, keywords: [] }
}

test('grades of the same hunter change how its first attack benefits from neighbours', () => {
  const left = board()
  const right = board()
  left[0] = card('harbor-crew-beast-1')
  left[1] = crew('ally', 'carrier')
  right[0] = crew('rival', 'carrier', 1, 40)
  const duty = simulateBattle(left, right, 0, 1, 0).battle
  const dutyDamage = damageTo(duty, 'rival')
  assert.equal(dutyDamage[0], 5)
  assert.ok(dutyDamage.slice(1).includes(4))
  assert.equal(dutyDamage.filter(amount => amount === 5).length, 1)
  assert.equal(skillEvents(duty).filter(effect => effect.unitId === left[0]!.unitId).length, 1)

  left[0] = card('harbor-crew-beast-13')
  const accompanied = simulateBattle(left, right, 0, 1, 0).battle
  assert.equal(damageTo(accompanied, 'rival')[0], 5)
  assert.deepEqual(skillEvents(accompanied), [])
  left[2] = left[1]
  left[1] = null
  const alone = simulateBattle(left, right, 0, 1, 0).battle
  assert.equal(damageTo(alone, 'rival')[0], 9)
})

test('a dual-race card resolves its own skill independently of either race', () => {
  const left = board()
  const right = board()
  left[0] = card('harbor-crew-mixed-4', 4, 4)
  left[1] = crew('ally', 'carrier')
  right[0] = crew('rival', 'carrier', 4, 4)
  const { battle, survivors } = simulateBattle(left, right, 0, 1, 0)
  assert.deepEqual(skillEvents(battle).map(effect => [effect.trigger, effect.targets]), [
    ['deathrattle', [{ id: 'ally', attackGain: 1, healthGain: 1 }]],
  ])
  assert.deepEqual(survivors.left.map(({ unit }) => [unit.attack, unit.health]), [[4, 11]])
})

test('a selected dragon card bypasses a neighbouring guard on its first attack', () => {
  const left = board()
  const right = board()
  left[0] = card('harbor-crew-dragon-5', 2, 20)
  right[0] = crew('rival', 'carrier', 1, 16)
  right[1] = crew('guard', 'guard', 1, 20)
  const { battle } = simulateBattle(left, right, 0, 1, 1)
  assert.deepEqual(battle.events.flatMap(event => event.type === 'Attack' && event.attackerId === left[0]!.id ? [event.targetId] : [])
    .slice(0, 2), ['rival', 'guard'])
  assert.equal(damageTo(battle, 'rival')[0], 2)
  assert.deepEqual(skillEvents(battle).map(effect => effect.unitId), ['harbor-crew-dragon-5'])
})

test('after an exchange, only a surviving elemental can buff the preceding berth', () => {
  const left = board()
  const right = board()
  left[0] = crew('before', 'carrier')
  left[1] = card('harbor-crew-elemental-1')
  left[2] = crew('after', 'carrier')
  right[1] = crew('rival', 'carrier', 1, 40)
  const { battle } = simulateBattle(left, right, 0, 1, 0)
  assert.deepEqual(skillEvents(battle).map(effect => effect.targets), [[{ id: 'before', attackGain: 1 }]])
  left[1].health = 2
  assert.deepEqual(skillEvents(simulateBattle(left, right, 0, 1, 0).battle), [])
})

test('intercept mitigation stacks with guard resistance and only triggers on the first redirect', () => {
  const left = board()
  const right = board()
  left[0] = crew('rival', 'carrier', 5, 20)
  right[0] = crew('protected', 'carrier', 1, 20)
  right[1] = card('harbor-crew-mechanical-3', 1, 15)
  const { battle } = simulateBattle(left, right, 0, 1, 0)
  assert.deepEqual(damageTo(battle, right[1].id).slice(0, 2), [3, 5])
  assert.equal(skillEvents(battle).length, 1)

  right[0] = null
  const direct = simulateBattle(left, right, 0, 1, 0).battle
  assert.deepEqual(skillEvents(direct), [])
})

test('crystal track reinforces an occupied adjacent rear berth without persisting the buff', () => {
  const left = board()
  left[3] = crew('front', 'carrier')
  left[4] = card('harbor-crew-quilboar-1')
  left[5] = crew('rear', 'carrier')
  const { battle, survivors } = simulateBattle(left, board(), 0, 1, 0)
  assert.deepEqual(skillEvents(battle).map(effect => effect.targets), [[{ id: 'rear', healthGain: 1 }]])
  assert.deepEqual(survivors.left.map(({ unit }) => unit.health), [10, 10, 11])
  assert.ok(left.every(unit => !unit || unit.health === 10))
})

test('the tide skill reduces the counter before the exchange and cannot lower attack below one', () => {
  const left = board()
  const right = board()
  left[0] = card('harbor-crew-naga-1', 1)
  left[1] = { ...left[0], id: 'second' }
  right[0] = crew('rival', 'carrier', 2, 20)
  const { battle } = simulateBattle(left, right, 0, 1, 1)
  assert.equal(damageTo(battle, left[0].id)[0], 1)
  assert.deepEqual(skillEvents(battle).map(effect => effect.sourceId), [left[0].id])
  assert.equal(right[0].attack, 2)
})

test('the signal kite reduces its first counter even after an enemy attack', () => {
  const left = board()
  const right = board()
  left[0] = crew('rival', 'carrier', 4, 20)
  left[1] = crew('scout', 'lookout', 4, 20)
  left[2] = crew('second scout', 'lookout', 4, 20)
  right[0] = card('harbor-crew-pirate-5', 1, 20)
  const { battle } = simulateBattle(left, right, 0, 1, 0)
  assert.deepEqual(damageTo(battle, right[0].id).slice(0, 4), [4, 2, 4, 4])
  assert.deepEqual(skillEvents(battle).map(effect => effect.unitId), ['harbor-crew-pirate-5'])
})

test('a fallen lantern passes to the closest living ally after simultaneous damage', () => {
  const left = board()
  const right = board()
  left[0] = crew('lower', 'carrier', 1, 10)
  left[1] = card('harbor-crew-undead-1', 4, 4)
  left[2] = crew('upper', 'carrier', 1, 10)
  right[1] = crew('rival', 'carrier', 4, 4)
  const { battle, survivors } = simulateBattle(left, right, 0, 1, 1)
  assert.deepEqual(skillEvents(battle).map(effect => effect.targets), [[{ id: 'lower', attackGain: 1 }]])
  assert.deepEqual(survivors.left.map(({ unit }) => [unit.id, unit.attack, unit.health]), [['lower', 2, 10], ['upper', 1, 10]])
})
