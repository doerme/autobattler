import assert from 'node:assert/strict'
import test from 'node:test'
import { economy, units } from '@autobattler/content'
import { MAX_PLAYERS, snapshotSchema } from '@autobattler/protocol'
import type { Command } from '@autobattler/protocol'
import { advanceMatch, applyCommand, createMatch, snapshotFor } from './index.ts'
import type { MatchState } from './index.ts'
import type { OwnedUnit } from './recruit.ts'
import { assertInventory } from './test-support.ts'

function fixture(seed = 172) {
  const state = createMatch(seed, 0, Array.from({ length: MAX_PLAYERS }, (_, seat) => seat))
  const player = state.players[0]
  const add = (unitId: string, slot?: number, golden = false): OwnedUnit => {
    const { attack, health, keywords = [], goldenKeywords = keywords } = units[unitId]
    const unit = {
      id: `fixture-${++state.nextId}`, unitId, copies: 0, golden,
      attack: attack * (golden ? 2 : 1), health: health * (golden ? 2 : 1),
      keywords: (golden ? goldenKeywords : keywords).slice(),
    }
    if (slot === undefined) player.bench.push(unit)
    else player.board[slot] = unit
    return unit
  }
  const command = (value: Command) => applyCommand(state, player.seat, value, state.deadline! - 1)
  const play = (unit: OwnedUnit, slot: number, target?: OwnedUnit) =>
    assert.equal(command({ type: 'PlayUnit', unitId: unit.id, slot, targetId: target?.id }), null)
  return { state, player, add, command, play }
}

test('targeted battlecries validate before deployment and resolve with the strongest Brann', () => {
  const { player, add, command, play } = fixture()
  add('LOE_077', 0, true)
  add('LOE_077', 1)
  const beast = add('CFM_315', 3)
  const hunter = add('DS1_070')
  const invalid = { type: 'PlayUnit', unitId: hunter.id, slot: 2, targetId: player.board[0]!.id } as const
  const before = structuredClone(player)
  assert.ok(command(invalid))
  assert.deepEqual(player, before)
  play(hunter, 2, beast)
  assert.deepEqual([beast.attack, beast.health, beast.keywords], [7, 7, ['taunt']])
})

test('playing battlecry and deathrattle minions buffs the corresponding board observers', () => {
  const { add, play } = fixture()
  const showoff = add('AT_121', 0)
  const kalecgos = add('BGS_041', 1, true)
  const dragon = add('BGS_039', 2)
  const saurolisk = add('BGS_075', 3)
  play(add('BGS_010'), 4)
  assert.deepEqual([showoff.attack, showoff.health], [5, 5])
  assert.deepEqual([kalecgos.attack, kalecgos.health], [10, 26])
  assert.deepEqual([dragon.attack, dragon.health], [4, 5])
  play(add('BOT_445'), 5)
  assert.deepEqual([saurolisk.attack, saurolisk.health], [4, 2])
})

test('summon watchers apply to played units and multiplied battlecry tokens', () => {
  const { player, add, play } = fixture()
  const caller = add('EX1_509', 0)
  add('DAL_575', 1, true)
  const hunter = add('EX1_506', undefined, true)
  play(hunter, 3)
  assert.equal(caller.attack, 5)
  const scouts = player.board.filter(unit => unit?.unitId === 'EX1_506a')
  assert.deepEqual(scouts.map(unit => [unit?.attack, unit?.health, unit?.golden, unit?.copies]),
    Array.from({ length: 3 }, () => [2, 2, true, 0]))
})

test('battlecry summons stay immediately to the right of the source through a tight formation', () => {
  const { player, add, play } = fixture()
  const mech = add('ICC_038', 3)
  const beast = add('CFM_315')
  play(beast, 2)
  assert.deepEqual(player.board.slice(2, 5).map(unit => unit?.unitId), [beast.unitId, 'CFM_315t', mech.unitId])
})

test('Khadgar copies summon buffs before Pack Leader and Mama Bear buff the new copy', () => {
  const { player, add, play } = fixture()
  add('DAL_575', 0)
  add('BGS_017', 1)
  add('BGS_021', 2)
  const beast = add('CFM_315')
  play(beast, 3)
  assert.deepEqual([beast.attack, beast.health], [9, 6])
  const cubs = player.board.filter(unit => unit?.unitId === 'CFM_315t')
  assert.deepEqual(cubs.map(unit => [unit?.attack, unit?.health]), [[9, 6], [17, 11]])
})

test('magnetic attachments work on a full board and their pool copies follow the host', () => {
  const { state, player, add, command } = fixture()
  const host = add('BOT_537', 2)
  const menace = add('BOT_312', undefined, true)
  const module = add('BOT_911')
  menace.copies = 3
  module.copies = 1
  state.pool[menace.unitId] -= 3
  state.pool[module.unitId] -= 1
  player.board.forEach((unit, slot) => { if (!unit) add('CFM_315', slot) })
  assert.ok(command({ type: 'PlayUnit', unitId: menace.id, slot: 1, magnetic: true }))
  for (const unit of [menace, module]) {
    assert.equal(command({ type: 'PlayUnit', unitId: unit.id, slot: 2, magnetic: true }), null)
  }
  assert.deepEqual([host.attack, host.health, host.keywords], [8, 11, ['shield', 'taunt']])
  assert.deepEqual(snapshotFor(state, 0, 0).you.board[2]?.deathrattles, [{ unitId: 'BOT_312', golden: true }])
  assertInventory(state)
  assert.equal(command({ type: 'SellUnit', unitId: host.id }), null)
  assertInventory(state)
})

test('Pogo-Hopper tracks previously played copies and recruit damage interacts with immunity and observers', () => {
  const { state, player, add, play } = fixture()
  play(add('BGS_028'), 0)
  const second = add('BGS_028', undefined, true)
  play(second, 1)
  assert.deepEqual([second.attack, second.health], [6, 6])
  const weaver = add('BGS_004', 2)
  const watcher = add('GVG_100', 3)
  play(add('LOOT_013'), 4)
  assert.deepEqual([player.health, weaver.attack, watcher.attack], [economy.startingHealth - 3, 3, 8])
  play(add('GVG_021'), 5)
  assert.deepEqual([player.health, weaver.attack, watcher.attack], [economy.startingHealth - 3, 5, 8])
  assert.equal(snapshotFor(state, 0, 0).you.board[3]?.attack, 10)
  const battlemaster = add('BGS_010')
  play(battlemaster, 6)
  assert.equal(battlemaster.health, 4)
})

test('Time Steward buffs reserved offers through a freeze and buying keeps the bonus', () => {
  const { state, player, add, command } = fixture()
  const steward = add('BGS_037', undefined, true)
  assert.equal(command({ type: 'SellUnit', unitId: steward.id }), null)
  assert.equal(command({ type: 'SetShopFrozen', frozen: true }), null)
  assert.ok(advanceMatch(state, state.deadline!))
  assert.ok(advanceMatch(state, state.deadline!))
  const offer = snapshotSchema.parse(snapshotFor(state, 0, 0)).you.shop[0]!
  assert.deepEqual([offer.attackBonus, offer.healthBonus], [2, 2])
  assert.equal(command({ type: 'BuyUnit', slot: 0, offerId: offer.id }), null)
  const [held] = player.bench
  assert.deepEqual([held.attack, held.health], [units[offer.unitId].attack + 2, units[offer.unitId].health + 2])
  assertInventory(state)
})

test('turn effects persist, Zerus transforms in reserve and returns the original pool copy', () => {
  const { state, player, add, command } = fixture()
  const automaton = add('BGS_027', 0)
  const engineer = add('GVG_027', 1)
  const turned = add('BGS_029')
  turned.copies = 1
  state.pool[turned.unitId] -= 1
  const dragon = add('BGS_033', 3)
  dragon.attack = dragon.health = 50
  assert.ok(advanceMatch(state, state.deadline!))
  assert.deepEqual([engineer.attack, automaton.attack, dragon.attack], [2, 3, 50])
  assert.ok(advanceMatch(state, state.deadline!))
  assert.deepEqual([automaton.attack, dragon.attack, dragon.health], [4, 52, 52])
  assert.ok(turned.shiftsInBench)
  assert.equal(turned.extraCopies?.BGS_029, 1)
  assertInventory(state)
  assert.equal(command({ type: 'SellUnit', unitId: turned.id }), null)
  assertInventory(state)
  assert.ok(player.lastCombat?.won)
})

test('Discover choices are private, persisted and completed at the deadline', () => {
  const { state, player, add, command, play } = fixture()
  player.tier = 2
  add('EX1_509', 0)
  play(add('BGS_020', undefined, true), 1)
  const initial = snapshotSchema.parse(snapshotFor(state, 0, 0)).you.choice!
  assert.equal(initial.kind, 'discover')
  if (initial.kind !== 'discover') throw new Error('Expected a discovery')
  assert.equal(snapshotFor(state, 1, 0).you.choice, undefined)
  assert.ok(initial.options.every(option => units[option.unitId].race === 'MURLOC' && option.unitId !== 'BGS_020'))
  assert.ok(initial.options.some(option => units[option.unitId].tier > player.tier))
  assertInventory(state)
  assert.ok(command({ type: 'Ready' }))
  assert.ok(command({ type: 'ChooseOption', choiceId: initial.id, optionId: 'not-offered' }))
  const restored = JSON.parse(JSON.stringify(state)) as MatchState
  const picked = initial.options[0]
  assert.equal(applyCommand(restored, 0, { type: 'ChooseOption', choiceId: initial.id, optionId: picked.id }, 1), null)
  assert.ok(restored.players[0].bench.some(unit => unit.unitId === picked.unitId))
  assert.notEqual(restored.players[0].choice?.prompt.id, initial.id)
  assertInventory(restored)
  assert.ok(advanceMatch(restored, restored.deadline!))
  assert.equal(restored.players[0].choice, undefined)
  assert.equal(restored.players[0].bench.reduce((copies, unit) => copies + unit.copies, 0), 2)
  assertInventory(restored)
})

test('Golden Megasaur applies two separate adaptations to every allied Murloc', () => {
  const { player, add, command, play } = fixture(31)
  const left = add('EX1_509', 0)
  const right = add('UNG_073', 1)
  const megasaur = add('BGS_031', undefined, true)
  play(megasaur, 4)
  const initial = player.choice?.prompt
  assert.equal(initial?.kind, 'adapt')
  for (let i = 0; i < 2; i += 1) {
    const prompt = player.choice!.prompt
    assert.equal(prompt.options.length, 3)
    const option = prompt.options[0]
    assert.equal(command({ type: 'ChooseOption', choiceId: prompt.id, optionId: option.id }), null)
  }
  assert.equal(player.choice, undefined)
  assert.equal(left.attack - 1, right.attack - 2)
  assert.equal(left.health - 2, right.health - 3)
  assert.deepEqual(left.keywords, right.keywords)
  assert.deepEqual(left.deathrattles, right.deathrattles)
  assert.ok(left.attack > 1 || left.health > 2 || left.keywords.length || left.deathrattles?.length)
  assert.deepEqual([megasaur.attack, megasaur.health], [10, 8])
})

test('Murozond uses the previous opponent’s starting board and generates its golden counterpart', () => {
  const { state, player, add, play } = fixture()
  state.players[1].board[0] = { ...add('EX1_103', 0), id: 'opponent', attack: 30 }
  player.board[0] = null
  assert.ok(advanceMatch(state, state.deadline!))
  assert.ok(advanceMatch(state, state.deadline!))
  play(add('BGS_043', undefined, true), 0)
  assert.deepEqual(player.bench.map(unit => [unit.unitId, unit.golden, unit.attack]), [['EX1_103', true, 4]])
  assertInventory(state)
})

test('lethal recruit damage eliminates the hero and releases their inventory immediately', () => {
  const { state, player, add, play } = fixture()
  player.health = 2
  const demon = add('LOOT_013')
  demon.copies = 1
  state.pool[demon.unitId] -= 1
  play(demon, 0)
  assert.equal(player.health, 0)
  assert.equal(player.rank, MAX_PLAYERS)
  assert.equal(state.ghost?.board[0]?.id, demon.id)
  assert.equal(player.board[0], null)
  assertInventory(state)
})
