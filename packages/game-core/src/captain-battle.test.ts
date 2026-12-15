import assert from 'node:assert/strict'
import test from 'node:test'
import { captainBattleSkills, economy, heroRoster, isCaptainBattleSkillId, units } from '@autobattler/content'
import { BOARD_SIZE, combatEventSchema, snapshotSchema } from '@autobattler/protocol'
import type { BattleView, UnitView } from '@autobattler/protocol'
import { advanceMatch, applyCommand, createMatch, simulateBattle, snapshotFor } from './index.ts'
import { recruitBot } from './recruit.ts'

function board(...berths: [slot: number, unit: UnitView][]) {
  const slots = Array<UnitView | null>(BOARD_SIZE).fill(null)
  for (const [slot, unit] of berths) slots[slot] = unit
  return slots
}

function crew(id: string, unitId: string, attack = 2, health = 40, keywords: UnitView['keywords'] = []): UnitView {
  return { id, unitId: 'harbor-crew-' + unitId, attack, health, golden: false, keywords }
}

function captainEffects(battle: BattleView, heroId: string) {
  return battle.events.flatMap(event => {
    if (event.type !== 'Effect' || event.effect.heroId !== heroId) return []
    combatEventSchema.parse(event)
    return [event.effect]
  })
}

function voyage(seed: number, heroId: string, left: (UnitView | null)[], right: (UnitView | null)[]) {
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

test('all 92 captain identities have a distinct capped battle power', () => {
  assert.equal(heroRoster.length, 92)
  assert.equal(Object.keys(captainBattleSkills).length, 92)
  assert.equal(isCaptainBattleSkillId('toString'), false)
  const triggers = new Set<string>()
  const actions = new Set<string>()
  const activations = new Set<string>()
  for (const hero of heroRoster) {
    assert.equal(hero.voyage.skill, hero.id)
    assert.equal(hero.powerId, hero.id + '-skill')
    assert.equal(hero.buddyId, hero.id + '-partner')
    assert.ok(isCaptainBattleSkillId(hero.id))
    const skill = captainBattleSkills[hero.id]
    assert.equal(hero.powerName, skill.name)
    assert.equal(hero.description, skill.description)
    assert.equal(hero.cost, skill.cost)
    assert.equal(hero.target, skill.target)
    assert.equal(hero.kind === 'passive', skill.passive === true)
    assert.ok((skill.effect.limit ?? 1) <= 4)
    triggers.add(skill.effect.trigger)
    actions.add(skill.effect.action.kind)
    activations.add(skill.passive ? 'passive' : skill.target)
  }
  assert.equal(triggers.size, 10)
  assert.equal(actions.size, 4)
  assert.deepEqual(activations, new Set(['board', 'none', 'passive']))
})

test('targeted powers use the selected unit independent of role and can affect adjacent mixed crews', () => {
  const skill = 'harbor-captain-dragon-6'
  const selected = crew('dragon-lookout', 'dragon-1')
  const left = board([0, crew('neutral', 'common-1')], [1, selected], [2, crew('mixed', 'mixed-9')])
  const right = board([0, crew('rival', 'common-1')])
  const state = voyage(163, skill, left, right)
  const player = state.players[0]
  assert.deepEqual(snapshotFor(state, 0, 0).you.heroPower?.targetIds, ['dragon-lookout', 'mixed'])
  assert.ok(applyCommand(state, 0, { type: 'UseHeroPower', targetId: 'neutral' }, 0))
  assert.equal(player.gold, economy.startingGold)
  assert.equal(applyCommand(state, 0, { type: 'UseHeroPower', targetId: selected.id }, 0), null)
  assert.equal(player.gold, economy.startingGold - 2)
  assert.ok(applyCommand(state, 0, { type: 'UseHeroPower', targetId: 'mixed' }, 0))
  const original = structuredClone(left)
  assert.ok(advanceMatch(state, state.deadline!))
  const battle = snapshotSchema.parse(snapshotFor(state, 0, state.battleStartedAt!)).battle!
  const [effect] = captainEffects(battle, skill)
  assert.equal(effect.sourceId, selected.id)
  assert.deepEqual(effect.targets, [{ id: 'neutral', keywords: ['shield'] }, { id: 'mixed', keywords: ['shield'] }])
  assert.deepEqual(player.board, original)
  assert.deepEqual(battle.left, original)
})

test('paid untargeted powers fire only from matching crew and discard their order for the next round', () => {
  const skill = 'harbor-captain-murloc-6'
  const left = board([0, crew('neutral', 'common-1')], [1, crew('shell', 'murloc-1')])
  const right = board([0, crew('rival', 'common-1')])
  const state = voyage(6, skill, left, right)
  const player = state.players[0]
  assert.ok(applyCommand(state, 0, { type: 'UseHeroPower', targetId: 'shell' }, 0))
  assert.equal(applyCommand(state, 0, { type: 'UseHeroPower' }, 0), null)
  assert.deepEqual(player.captainOrder, { skill })
  assert.ok(advanceMatch(state, state.deadline!))
  const [effect] = captainEffects(state.battles[0], skill)
  assert.equal(effect.sourceId, 'shell')
  assert.deepEqual(effect.targets, [{ id: 'shell', healthGain: 2 }])
  assert.ok(advanceMatch(state, state.deadline!))
  assert.equal(player.captainOrder, undefined)
  assert.equal(player.usedPower, false)
})

test('neutral targeted deathrattles can recruit an ally of any race as their source', () => {
  const skill = 'harbor-captain-common-1'
  const selected = crew('selected', 'dragon-2', 1, 1, ['taunt'])
  const left = board([0, selected])
  const right = board([0, crew('rival', 'common-1', 10)])
  const state = voyage(24, skill, left, right)
  assert.deepEqual(snapshotFor(state, 0, 0).you.heroPower?.targetIds, [selected.id])
  assert.equal(applyCommand(state, 0, { type: 'UseHeroPower', targetId: selected.id }, 0), null)
  assert.ok(advanceMatch(state, state.deadline!))
  const battle = state.battles[0]
  const [effect] = captainEffects(battle, skill)
  assert.equal(effect.trigger, 'deathrattle')
  assert.equal(effect.sourceId, selected.id)
  const summon = battle.events.find(event => event.type === 'Summon' && event.unit.id === effect.targets[0].id)
  assert.equal(summon?.type === 'Summon' && summon.unit.unitId, 'harbor-dispatch-common-2')
})

test('a passive power is shown without a use command and activates automatically after every two allied deaths', () => {
  const skill = 'harbor-captain-common-2'
  const left = board([0, crew('first', 'common-2', 1, 1, ['taunt'])],
    [1, crew('second', 'dragon-2', 1, 1, ['taunt'])], [2, crew('third', 'common-1')])
  const right = board([0, crew('rival', 'common-1', 10)])
  const state = voyage(26, skill, left, right)
  const player = state.players[0]
  const snapshot = snapshotSchema.parse(snapshotFor(state, 0, 0))
  assert.deepEqual(snapshot.you.heroPower, { used: false, canUse: false, cost: 0, targetIds: [], passive: true })
  assert.ok(applyCommand(state, 0, { type: 'UseHeroPower' }, 0))
  assert.equal(player.captainOrder, undefined)
  assert.equal(player.gold, economy.startingGold)
  assert.ok(advanceMatch(state, state.deadline!))
  const battle = state.battles[0]
  const [effect, ...others] = captainEffects(battle, skill)
  assert.equal(effect.trigger, 'avenge')
  assert.deepEqual(effect.targets, [{ id: 'third', healthGain: 3 }])
  assert.deepEqual(others, [])
})

test('untargeted captain reactions count only matching allies and share a combat limit', () => {
  const skill = 'harbor-captain-beast-9'
  const left = board([0, crew('neutral', 'common-2', 1, 1, ['taunt'])],
    ...([1, 2, 3] as const).map((slot): [number, UnitView] => [slot, crew('beast-' + slot, 'beast-1', 1, 1, ['taunt'])]))
  const right = board([0, crew('rival', 'common-1', 10)])
  const { battle } = simulateBattle(left, right, 0, 1, 31, { left: { skill } })
  const effects = captainEffects(battle, skill)
  assert.equal(effects.length, 2)
  assert.ok(effects.every(effect => effect.sourceId.startsWith('beast-') && effect.targets[0].id === 'rival'))
})

test('the recruit bot buys a second crew before paying for an optional captain power', () => {
  const state = createMatch(24, 0)
  assert.equal(applyCommand(state, 0, { type: 'ChooseHero', heroId: 'harbor-captain-common-1' }, 0), null)
  const player = state.players[0]
  const choice = snapshotFor(state, 0, 0).you.choice!
  assert.equal(applyCommand(state, 0, { type: 'ChooseOption', choiceId: choice.id, optionId: choice.options[0].id }, 0), null)
  player.board = board([0, crew('original', 'common-1')])
  player.shop = ['common-2', 'common-1'].map((id, slot) => ({ id: 'offer-' + slot, unitId: 'harbor-crew-' + id, cost: 3 }))
  recruitBot(state, player)
  assert.equal(player.board.filter(Boolean).length, 3)
  const boughtGuard = player.board.find(unit => unit?.unitId === 'harbor-crew-common-2')
  assert.deepEqual(boughtGuard?.keywords, units['harbor-crew-common-2'].keywords)
  assert.notEqual(boughtGuard?.keywords, units['harbor-crew-common-2'].keywords)
  assert.equal(player.gold, 0)
  assert.equal(player.captainOrder, undefined)
})
