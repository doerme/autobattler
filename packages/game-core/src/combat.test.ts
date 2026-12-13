import assert from 'node:assert/strict'
import test from 'node:test'
import { recruitUnits } from '@autobattler/content'
import type { CrewRole } from '@autobattler/content'
import { BOARD_SIZE } from '@autobattler/protocol'
import type { UnitView } from '@autobattler/protocol'
import { simulateBattle } from './combat.ts'

const board = () => Array<UnitView | null>(BOARD_SIZE).fill(null)

function crew(id: string, kind: CrewRole, attack = 3, health = 10): UnitView {
  return { id, unitId: recruitUnits.find(unit => unit.voyage.role === kind)!.id, attack, health, golden: false, keywords: [] }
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
  assert.deepEqual(damage, { type: 'Damage', unitId: 'guard', amount: 2, health: 8 })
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
  assert.deepEqual(battle.events[1], { type: 'Update', unitId: 'guard', attack: 4, health: 10, keywords: [] })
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
