import assert from 'node:assert/strict'
import test from 'node:test'
import { units } from '@autobattler/content'
import type { CrewSkill } from '@autobattler/content'
import { BOARD_SIZE, combatEventSchema } from '@autobattler/protocol'
import type { Keyword, UnitView } from '@autobattler/protocol'
import { simulateBattle } from './combat.ts'

function board(...crew: [number, UnitView][]) {
  const slots = Array<UnitView | null>(BOARD_SIZE).fill(null)
  for (const [slot, unit] of crew) slots[slot] = unit
  return slots
}

function crew(id: string, attack: number, health: number, keywords: Keyword[] = [], unitId = 'harbor-gear-keel'): UnitView {
  return { id, unitId, attack, health, keywords, golden: false }
}

const openingAttack = (battle: ReturnType<typeof simulateBattle>['battle']) => battle.events.find(event => event.type === 'Attack')

test('larger crews attack first, then lookout resolves an equal crew count', () => {
  const large = board([0, crew('front', 2, 10)], [1, crew('back', 2, 10)])
  const scout = Object.values(units).find(unit => unit.voyage.role === 'lookout' && !unit.keywords?.includes('stealth'))!
  const small = board([6, crew('lookout', 2, 10, [], scout.id)])
  const original = structuredClone([large, small])
  assert.equal(openingAttack(simulateBattle(large, small, 0, 1, 123).battle)?.attackerId, 'front')
  assert.equal(openingAttack(simulateBattle(board([0, large[0]!]), small, 0, 1, 123).battle)?.attackerId, 'lookout')
  assert.deepEqual([large, small], original)
})

test('seeded random attacks prioritize visible taunts anywhere on the opposing board', () => {
  const left = board([0, crew('a', 1, 30)], [2, crew('b', 1, 30)], [4, crew('c', 1, 30)], [6, crew('d', 1, 30)])
  const right = board([0, crew('ordinary', 1, 30)], [3, crew('guard A', 1, 30, ['taunt'])],
    [5, crew('guard B', 1, 30, ['taunt', 'stealth'])])
  const baseline = simulateBattle(left, right, 0, 1, 0)
  assert.deepEqual(openingAttack(baseline.battle), { type: 'Attack', attackerId: 'a', targetId: 'guard A' })
  assert.deepEqual(simulateBattle(left, right, 0, 1, 0), baseline)

  right[5]!.keywords = ['taunt']
  const targets = [1, 1_000].map(seed => openingAttack(simulateBattle(left, right, 0, 1, seed).battle)?.targetId)
  assert.deepEqual(new Set(targets), new Set(['guard A', 'guard B']))
})

test('simultaneous damage lands before the death wave, which can end in a draw', () => {
  const left = board([0, crew('a', 4, 4)])
  const right = board([0, crew('b', 4, 4)])
  const { battle, survivors } = simulateBattle(left, right, 0, 1, 1)
  assert.equal(battle.winner, 'draw')
  assert.equal(battle.playerDamage, 0)
  assert.deepEqual(battle.events.map(event => event.type), ['Attack', 'Damage', 'Damage', 'Death', 'Death'])
  assert.deepEqual(survivors, { left: [], right: [] })
})

test('a shield absorbs poison once, and a surviving windfury attacker can strike before the enemy turn', () => {
  const left = board([0, crew('hunter', 1, 20, ['poisonous', 'windfury'])], [6, crew('support', 1, 1)])
  const right = board([3, crew('target', 1, 10, ['shield'])])
  const { battle } = simulateBattle(left, right, 0, 1, 1)
  assert.deepEqual(battle.events.flatMap(event => event.type === 'Attack' ? [event.attackerId] : []), ['hunter', 'hunter'])
  assert.deepEqual(battle.events.filter(event => event.type === 'ShieldBroken'), [{ type: 'ShieldBroken', unitId: 'target' }])
  assert.deepEqual(battle.events.filter(event => event.type === 'Damage' && event.unitId === 'target'),
    [{ type: 'Damage', unitId: 'target', amount: 1, health: 0 }])
})

test('a cleaving attacker hits adjacent berths while only the primary target counterattacks', () => {
  const left = board([0, crew('cleaver', 4, 7, ['cleave'])], [1, crew('rigger', 1, 1)], [2, crew('scout', 1, 1)], [3, crew('guard', 1, 1)])
  const right = board([2, crew('near', 40, 4)], [3, crew('target', 1, 4, ['taunt'])], [4, crew('far', 40, 4)])
  const { battle, survivors } = simulateBattle(left, right, 0, 1, 1)
  assert.equal(battle.winner, 'left')
  assert.equal(survivors.left[0].unit.health, 6)
  assert.deepEqual(battle.events.flatMap(event => event.type === 'Damage' ? [event.unitId] : []), ['target', 'cleaver', 'near', 'far'])
})

function findCrew(trigger: CrewSkill['trigger'], kind: CrewSkill['action']['kind']) {
  const card = Object.values(units).find(unit => unit.skill?.trigger === trigger && unit.skill?.action.kind === kind &&
    unit.voyage.role !== 'rigger')
  assert.ok(card, `${trigger}: ${kind}`)
  return card.id
}

test('deathrattle reinforcements can win the battle but are excluded from returning crew', () => {
  const left = board([5, crew('caller', 4, 4, [], findCrew('deathrattle', 'summon'))])
  const right = board([0, crew('rival', 4, 4)])
  const { battle, survivors } = simulateBattle(left, right, 0, 1, 7)
  const summoned = battle.events.find(event => event.type === 'Summon')
  assert.ok(summoned && summoned.side === 'left' && summoned.slot === 5)
  assert.ok(battle.events.findIndex(event => event.type === 'Death' && event.unitId === 'caller') < battle.events.indexOf(summoned))
  assert.equal(battle.winner, 'left')
  assert.deepEqual(survivors, { left: [], right: [] })
  battle.events.forEach(event => combatEventSchema.parse(event))
})

test('reborn crew return at one health and retain their original escort berth', () => {
  const left = board([6, crew('escort', 4, 4, ['reborn'])])
  const right = board([0, crew('rival', 4, 4)])
  const { battle, survivors } = simulateBattle(left, right, 0, 1, 7)
  const revived = battle.events.find(event => event.type === 'Summon')
  assert.equal(revived?.unit.health, 1)
  assert.equal(revived?.unit.keywords.includes('reborn'), false)
  assert.deepEqual(survivors.left.map(({ slot, unit }) => [slot, unit.id, unit.health]), [[6, revived?.unit.id, 1]])
  assert.equal(battle.winner, 'left')
})
