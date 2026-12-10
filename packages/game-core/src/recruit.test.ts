import assert from 'node:assert/strict'
import test from 'node:test'
import { economy, units } from '@autobattler/content'
import { BOARD_SIZE, MAX_PLAYERS, snapshotSchema } from '@autobattler/protocol'
import type { Command, ShopOffer, UnitEffect } from '@autobattler/protocol'
import { advanceMatch, applyCommand, snapshotFor } from './index.ts'
import type { MatchState } from './index.ts'
import { recruit } from './recruit.ts'
import type { OwnedUnit } from './recruit.ts'
import { assertInventory, createRecruitFixture } from './test-support.ts'

function fixture(seed = 172) {
  const state = createRecruitFixture(seed, 0, Array.from({ length: MAX_PLAYERS }, (_, seat) => seat))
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
  const stock = (unitId: string, slot = 0): ShopOffer => {
    const previous = player.shop[slot]
    if (previous) state.pool[previous.unitId] += 1
    state.pool[unitId] -= 1
    const offer = { id: `offer-${++state.nextId}`, unitId }
    player.shop[slot] = offer
    return offer
  }
  const command = (value: Command) => applyCommand(state, player.seat, value, state.deadline! - 1)
  const play = (unit: OwnedUnit, slot: number, target?: OwnedUnit) =>
    assert.equal(command({ type: 'PlayUnit', unitId: unit.id, slot, targetId: target?.id }), null)
  return { state, player, add, stock, command, play }
}

function effect(source: OwnedUnit, trigger: UnitEffect['trigger'], outcome: UnitEffect['outcome'],
  targets: UnitEffect['targets'] = []): UnitEffect {
  return { sourceId: source.id, unitId: source.unitId, golden: source.golden, trigger, outcome, targets }
}

test('buy and play bypasses a full bench and applies shop and first-dragon bonuses', () => {
  const { state, player, add, stock, command } = fixture()
  const offer = stock('BGS_039')
  offer.attackBonus = 2
  offer.healthBonus = 3
  player.heroId = 'dragonScribe'
  add('ICC_038', 0)
  const bench = Array.from({ length: BOARD_SIZE }, () => add('ICC_038'))
  const gold = player.gold
  const before = structuredClone(state)
  const { shopActions } = snapshotSchema.parse(snapshotFor(state, 0, 0)).you
  assert.deepEqual(shopActions?.[offer.id], { canBuy: false, play: { kind: 'deploy', slot: 1, targetIds: [] } })
  assert.ok(command({ type: 'BuyUnit', slot: 0, offerId: offer.id }))
  assert.deepEqual(state, before)

  assert.equal(command({ type: 'BuyAndPlayUnit', slot: 0, offerId: offer.id, playSlot: 1 }), null)
  const unit = player.board[1]!
  assert.deepEqual([unit.unitId, unit.attack, unit.health, unit.copies], [offer.unitId, 5, 8, 1])
  assert.deepEqual(player.bench, bench)
  assert.equal(player.heroTurnTriggers, 1)
  assert.equal(player.gold, gold - economy.buy)
  assert.equal(player.shop[0], null)
  assertInventory(state)
})

test('buy and play validates the entire command in the core before deploying a targeted unit', () => {
  const { state, player, add, stock, command } = fixture()
  const offer = stock('DS1_070')
  const observer = add('AT_121', 0)
  const beast = add('CFM_315', 3)
  player.heroId = 'greenApprentice'
  player.heroPurchaseCount = 3
  const quickPlay = { type: 'BuyAndPlayUnit', slot: 0, offerId: offer.id, playSlot: 1, targetId: beast.id } as const
  const effects = player.effects
  const before = structuredClone(state)
  assert.deepEqual(snapshotFor(state, 0, 0).you.shopActions?.[offer.id], {
    canBuy: true, play: { kind: 'deploy', slot: 1, targetIds: [beast.id] },
  })
  for (const change of [
    { offerId: 'stale' }, { slot: 0.5 }, { slot: player.shop.length },
    { playSlot: -1 }, { playSlot: BOARD_SIZE }, { playSlot: 1.5 }, { playSlot: 0 },
    { targetId: undefined }, { targetId: observer.id }, { targetId: 'departed' },
  ]) {
    assert.ok(recruit(state, player, { ...quickPlay, ...change }), JSON.stringify(change))
    assert.deepEqual(state, before)
    assert.equal(player.effects, effects)
  }
  player.gold = economy.buy - 1
  player.effects = undefined
  const withoutGold = structuredClone(state)
  assert.deepEqual(snapshotFor(state, 0, 0).you.shopActions?.[offer.id], { canBuy: false })
  assert.ok(recruit(state, player, quickPlay))
  assert.deepEqual(state, withoutGold)
  player.gold = before.players[0].gold
  player.effects = effects

  assert.equal(command(quickPlay), null)
  const hunter = player.board[1]!
  assert.deepEqual(player.effects?.events, [
    effect(hunter, 'battlecry', 'buff', [{ id: beast.id, attackGain: 2, healthGain: 2, keywords: ['taunt'] }]),
    effect(observer, 'onPlay', 'buff', [{ id: observer.id, attackGain: 1, healthGain: 1 }]),
  ])
  assert.equal(player.heroPurchaseCount, 4)
  assert.equal(player.effects?.revision, effects!.revision + 1)
  assertInventory(state)
})

test('buy and play previews a golden triple’s freed slots and excludes the merged battlecry targets', () => {
  const { state, player, add, stock, command } = fixture()
  const offer = stock('UNG_073')
  offer.attackBonus = 1
  offer.healthBonus = 2
  const left = add(offer.unitId, 2)
  const right = add(offer.unitId, 5)
  left.attack += 3
  left.keywords.push('shield')
  right.health += 4
  left.copies = right.copies = 1
  state.pool[offer.unitId] -= 2
  player.board.forEach((unit, slot) => { if (!unit) add('ICC_038', slot) })
  const bench = Array.from({ length: BOARD_SIZE }, () => add('ICC_038'))
  const quickPlay = { type: 'BuyAndPlayUnit', slot: 0, offerId: offer.id, playSlot: 2 } as const
  const before = structuredClone(state)
  assert.deepEqual(snapshotFor(state, 0, 0).you.shopActions?.[offer.id], {
    canBuy: false, play: { kind: 'deploy', slot: 2, targetIds: [] },
  })
  assert.ok(recruit(state, player, { ...quickPlay, targetId: right.id }))
  assert.deepEqual(state, before)

  assert.equal(command(quickPlay), null)
  const golden = player.board[2]!
  assert.deepEqual([golden.unitId, golden.golden, golden.attack, golden.health, golden.keywords, golden.copies],
    [offer.unitId, true, 8, 12, ['shield'], 3])
  assert.equal(player.board[5], null)
  assert.deepEqual(player.bench, bench)
  assert.deepEqual(player.effects?.events, [])
  assertInventory(state)
})

test('buy and play offers magnetic hosts only on a full board and keeps attachment copies', () => {
  const { state, player, add, stock, command } = fixture()
  const offer = stock('BOT_312')
  const plain = stock('BGS_039', 1)
  const host = add('BOT_537', 2)
  add('BOT_537', 4)
  player.board.forEach((unit, slot) => { if (!unit && slot !== 0) add('ICC_038', slot) })
  const bench = Array.from({ length: BOARD_SIZE }, () => add('ICC_038'))
  const action = { type: 'BuyAndPlayUnit', slot: 0, offerId: offer.id, playSlot: 2, magnetic: true } as const
  assert.deepEqual(snapshotFor(state, 0, 0).you.shopActions?.[offer.id], {
    canBuy: false, play: { kind: 'deploy', slot: 0, targetIds: [] },
  })
  const withVacancy = structuredClone(state)
  assert.ok(recruit(state, player, action))
  assert.deepEqual(state, withVacancy)

  add('ICC_038', 0)
  const { shopActions } = snapshotFor(state, 0, 0).you
  assert.deepEqual(shopActions?.[offer.id], { canBuy: false, play: { kind: 'magnetic', slots: [2, 4] } })
  assert.deepEqual(shopActions?.[plain.id], { canBuy: false })
  const full = structuredClone(state)
  assert.ok(recruit(state, player, { ...action, playSlot: 1 }))
  assert.ok(recruit(state, player, { ...action, slot: 1, offerId: plain.id }))
  assert.ok(recruit(state, player, { ...action, magnetic: false }))
  assert.deepEqual(state, full)

  assert.equal(command(action), null)
  assert.equal(player.board[2], host)
  assert.deepEqual([host.attack, host.health, host.deathrattles, host.extraCopies], [
    3, 6, [{ unitId: offer.unitId, golden: false }], { [offer.unitId]: 1 },
  ])
  assert.deepEqual(player.bench, bench)
  assertInventory(state)
  assert.equal(command({ type: 'SellUnit', unitId: host.id }), null)
  assertInventory(state)
})

for (const [unitId, kind] of [['BGS_020', 'discover'], ['BGS_031', 'adapt']] as const) {
  test(`buy and play opens the usual ${kind} choice`, () => {
    const { state, player, add, stock, command } = fixture()
    const offer = stock(unitId)
    add('EX1_509', 0)
    player.gold = economy.buy * 2
    assert.equal(command({ type: 'BuyAndPlayUnit', slot: 0, offerId: offer.id, playSlot: 1 }), null)
    const prompt = player.choice?.prompt
    assert.equal(prompt?.kind, kind)
    assert.deepEqual(player.effects?.events.at(-1), effect(player.board[1]!, kind, 'action'))
    const nextOffer = player.shop[1]!
    assert.deepEqual(snapshotFor(state, 0, 0).you.shopActions?.[nextOffer.id], { canBuy: false })
    const before = structuredClone(state)
    assert.ok(recruit(state, player, { type: 'BuyAndPlayUnit', slot: 1, offerId: nextOffer.id, playSlot: 2 }))
    assert.deepEqual(state, before)
    assertInventory(state)
    assert.equal(command({ type: 'ChooseOption', choiceId: prompt.id, optionId: prompt.options[0].id }), null)
    assert.equal(player.choice, undefined)
    assertInventory(state)
  })
}

test('targeted battlecries validate before deployment and resolve with the strongest Brann', () => {
  const { player, add, command, play } = fixture()
  const brann = add('LOE_077', 0, true)
  add('LOE_077', 1)
  const beast = add('CFM_315', 3)
  const hunter = add('DS1_070')
  const invalid = { type: 'PlayUnit', unitId: hunter.id, slot: 2, targetId: player.board[0]!.id } as const
  const before = structuredClone(player)
  assert.ok(command(invalid))
  assert.deepEqual(player, before)
  play(hunter, 2, beast)
  assert.deepEqual([beast.attack, beast.health, beast.keywords], [7, 7, ['taunt']])
  const gain = { id: beast.id, attackGain: 2, healthGain: 2 }
  const repeat = effect(hunter, 'battlecry', 'buff', [gain])
  assert.deepEqual(player.effects?.events, [
    effect(hunter, 'battlecry', 'buff', [{ ...gain, keywords: ['taunt'] }]),
    repeat, effect(brann, 'battlecryMultiplier', 'action', [{ id: hunter.id }]), repeat,
  ])
})

test('playing battlecry and deathrattle minions buffs the corresponding board observers', () => {
  const { player, add, play } = fixture()
  const showoff = add('AT_121', 0)
  const kalecgos = add('BGS_041', 1, true)
  const dragon = add('BGS_039', 2)
  const saurolisk = add('BGS_075', 3)
  play(add('BGS_010'), 4)
  assert.deepEqual([showoff.attack, showoff.health], [5, 5])
  assert.deepEqual([kalecgos.attack, kalecgos.health], [10, 26])
  assert.deepEqual([dragon.attack, dragon.health], [4, 5])
  assert.deepEqual(player.effects?.events.find(event => event.sourceId === kalecgos.id),
    effect(kalecgos, 'onPlay', 'buff', [kalecgos, dragon].map(unit => ({ id: unit.id, attackGain: 2, healthGain: 2 }))))
  play(add('BOT_445'), 5)
  assert.deepEqual([saurolisk.attack, saurolisk.health], [4, 2])
})

test('summon watchers apply to played units and multiplied battlecry tokens', () => {
  const { player, add, play } = fixture()
  const caller = add('EX1_509', 0)
  const khadgar = add('DAL_575', 1, true)
  const hunter = add('EX1_506', undefined, true)
  play(hunter, 3)
  assert.equal(caller.attack, 5)
  const scouts = player.board.filter(unit => unit?.unitId === 'EX1_506a')
  assert.deepEqual(scouts.map(unit => [unit?.attack, unit?.health, unit?.golden, unit?.copies]),
    Array.from({ length: 3 }, () => [2, 2, true, 0]))
  const observed = effect(caller, 'onSummon', 'buff', [{ id: caller.id, attackGain: 1 }])
  assert.deepEqual(player.effects?.events, [
    observed,
    effect(hunter, 'battlecry', 'summon', [{ id: scouts[0]!.id }]), observed,
    effect(khadgar, 'summonMultiplier', 'summon', [{ id: scouts[1]!.id }]), observed,
    effect(khadgar, 'summonMultiplier', 'summon', [{ id: scouts[2]!.id }]), observed,
  ])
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

test('summon feedback follows a golden token triple and omits copies stopped by board capacity', () => {
  const { player, add, play } = fixture()
  add('LOE_077', 0)
  const khadgar = add('DAL_575', 1, true)
  add('DAL_575', 2)
  add('ICC_038', 3)
  add('CFM_315t')
  add('CFM_315t')
  const hunter = add('CFM_315')
  add('ICC_038', 5)
  play(hunter, 4)
  const [golden] = player.bench
  assert.equal(golden.golden, true)
  const cub = player.board.find(unit => unit?.unitId === 'CFM_315t')!
  assert.deepEqual(player.effects?.events, [
    effect(hunter, 'battlecry', 'summon', [{ id: golden.id }]),
    effect(khadgar, 'summonMultiplier', 'summon', [{ id: cub.id }]),
  ])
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
  assert.deepEqual(player.effects?.events, [
    effect(module, 'magnetic', 'buff', [{ id: host.id, attackGain: 2, healthGain: 4, keywords: ['shield', 'taunt'] }]),
  ])
  assert.deepEqual([host.attack, host.health, host.keywords], [8, 11, ['shield', 'taunt']])
  assert.deepEqual(snapshotFor(state, 0, 0).you.board[2]?.deathrattles, [{ unitId: 'BOT_312', golden: true }])
  assertInventory(state)
  assert.equal(command({ type: 'SellUnit', unitId: host.id }), null)
  assertInventory(state)
})

test('Pogo-Hopper tracks previously played copies and recruit damage interacts with immunity and observers', () => {
  const { state, player, add, play } = fixture()
  play(add('BGS_028'), 0)
  assert.deepEqual(player.effects?.events, [])
  const second = add('BGS_028', undefined, true)
  play(second, 1)
  assert.deepEqual([second.attack, second.health], [6, 6])
  const weaver = add('BGS_004', 2)
  const watcher = add('GVG_100', 3)
  const demon = add('LOOT_013')
  play(demon, 4)
  assert.deepEqual([player.health, weaver.attack, watcher.attack], [economy.startingHealth - 3, 3, 8])
  assert.deepEqual(player.effects?.events.slice(0, 2), [
    effect(demon, 'battlecry', 'damage'), effect(watcher, 'onHeroDamage', 'buff', [{ id: watcher.id, attackGain: 2, healthGain: 2 }]),
  ])
  const guardian = add('GVG_021')
  play(guardian, 5)
  assert.deepEqual([player.health, weaver.attack, watcher.attack], [economy.startingHealth - 3, 5, 8])
  assert.deepEqual(player.effects?.events, [
    effect(guardian, 'heroImmune', 'action'),
    effect(weaver, 'onPlay', 'buff', [{ id: weaver.id, attackGain: 2, healthGain: 2 }]),
    effect(guardian, 'aura', 'buff', [watcher, demon].map(unit => ({ id: unit.id, attackGain: 2, healthGain: 2 }))),
  ])
  assert.equal(snapshotFor(state, 0, 0).you.board[3]?.attack, 10)
  const battlemaster = add('BGS_010')
  play(battlemaster, 6)
  assert.equal(battlemaster.health, 4)
})

test('Time Steward buffs reserved offers through a freeze and buying keeps the bonus', () => {
  const { state, player, add, command } = fixture()
  const steward = add('BGS_037', undefined, true)
  const offers = player.shop.flatMap(offer => offer ? [{ id: offer.id, attackGain: 2, healthGain: 2 }] : [])
  assert.equal(command({ type: 'SellUnit', unitId: steward.id }), null)
  assert.deepEqual(player.effects?.events, [effect(steward, 'sell', 'buff', offers)])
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
  assert.deepEqual(snapshotFor(state, 0, 0).you.effects?.events, [
    effect(engineer, 'turnEnd', 'buff', [{ id: automaton.id, attackGain: 2, healthGain: 2 }]),
  ])
  assert.ok(advanceMatch(state, state.deadline!))
  assert.deepEqual([automaton.attack, dragon.attack, dragon.health], [4, 52, 52])
  assert.ok(turned.shiftsInBench)
  assert.equal(turned.extraCopies?.BGS_029, 1)
  assert.deepEqual(player.effects?.events, [
    effect(automaton, 'turnStart', 'buff', [{ id: automaton.id, attackGain: 1 }]),
    effect(dragon, 'turnStart', 'buff', [{ id: dragon.id, attackGain: 2, healthGain: 2 }]),
    effect({ ...turned, unitId: 'BGS_029' }, 'transform', 'action', [{ id: turned.id }]),
  ])
  assertInventory(state)
  assert.equal(command({ type: 'SellUnit', unitId: turned.id }), null)
  assertInventory(state)
  assert.ok(player.lastCombat?.won)
})

test('Discover choices are private, persisted and completed at the deadline', () => {
  const { state, player, add, command, play } = fixture()
  player.tier = 2
  const caller = add('EX1_509', 0)
  const scout = add('BGS_020', undefined, true)
  play(scout, 1)
  const opened = snapshotSchema.parse(snapshotFor(state, 0, 0)).you
  const initial = opened.choice!
  assert.equal(initial.kind, 'discover')
  if (initial.kind !== 'discover') throw new Error('Expected a discovery')
  assert.deepEqual(opened.effects?.events, [
    effect(caller, 'onSummon', 'buff', [{ id: caller.id, attackGain: 1 }]), effect(scout, 'discover', 'action'),
  ])
  assert.equal(snapshotFor(state, 1, 0).you.choice, undefined)
  assert.deepEqual(snapshotFor(state, 1, 0).you.effects?.events, [])
  assert.ok(initial.options.every(option => units[option.unitId].race === 'MURLOC' && option.unitId !== 'BGS_020'))
  assert.ok(initial.options.some(option => units[option.unitId].tier > player.tier))
  assertInventory(state)
  assert.ok(command({ type: 'Ready' }))
  assert.ok(command({ type: 'ChooseOption', choiceId: initial.id, optionId: 'not-offered' }))
  assert.deepEqual(player.effects, opened.effects)
  const picked = initial.options[0]
  add(picked.unitId, 2)
  add(picked.unitId)
  const restored = JSON.parse(JSON.stringify(state)) as MatchState
  assert.equal(applyCommand(restored, 0, { type: 'ChooseOption', choiceId: initial.id, optionId: picked.id }, 1), null)
  const restoredPlayer = restored.players[0]
  const rewarded = restoredPlayer.bench.find(unit => unit.unitId === picked.unitId)!
  assert.equal(rewarded.golden, true)
  assert.deepEqual(restoredPlayer.effects?.events, [
    effect(scout, 'discover', 'summon', [{ id: rewarded.id }]), effect(scout, 'discover', 'action'),
  ])
  assert.notEqual(restoredPlayer.choice?.prompt.id, initial.id)
  assertInventory(restored)
  assert.ok(advanceMatch(restored, restored.deadline!))
  assert.equal(restoredPlayer.choice, undefined)
  assert.equal(restoredPlayer.bench.reduce((copies, unit) => copies + unit.copies, 0), 2)
  const [automaticReward] = restoredPlayer.bench.filter(unit => unit.id !== rewarded.id)
  assert.deepEqual(snapshotFor(restored, 0, 0).you.effects?.events, [
    effect(scout, 'discover', 'summon', [{ id: automaticReward.id }]),
  ])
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
  assert.deepEqual(player.effects?.events, [effect(megasaur, 'adapt', 'action')])
  for (let i = 0; i < 2; i += 1) {
    const prompt = player.choice!.prompt
    assert.equal(prompt.options.length, 3)
    const option = prompt.options[0]
    assert.equal(command({ type: 'ChooseOption', choiceId: prompt.id, optionId: option.id }), null)
    assert.deepEqual(player.effects?.events[0].targets.map(target => target.id), [left.id, right.id])
  }
  assert.equal(player.choice, undefined)
  assert.equal(left.attack - 1, right.attack - 2)
  assert.equal(left.health - 2, right.health - 3)
  assert.deepEqual(left.keywords, right.keywords)
  assert.deepEqual(left.deathrattles, right.deathrattles)
  assert.ok(left.attack > 1 || left.health > 2 || left.keywords.length || left.deathrattles?.length)
  assert.deepEqual([megasaur.attack, megasaur.health], [10, 8])
})

test('Adapt opens for deployed allies and keeps its source and beneficiaries after a move and reload', () => {
  const { state, player, add, command, play } = fixture()
  const murloc = add('UNG_073')
  murloc.keywords.push('windfury')
  play(add('BGS_031'), 0)
  const scout = add('BGS_020')
  play(scout, 1)
  assert.equal(player.choice, undefined)
  assert.deepEqual(player.effects?.events, [])

  play(murloc, 2, scout)
  assert.equal(command({ type: 'MoveUnit', unitId: murloc.id, slot: 5 }), null)
  const megasaur = add('BGS_031')
  play(megasaur, 3)
  assert.ok(command({ type: 'MoveUnit', unitId: murloc.id, slot: 6 }))
  const restored = JSON.parse(JSON.stringify(state)) as MatchState
  const { choice, effects } = snapshotFor(restored, 0, 1).you
  assert.equal(choice?.kind, 'adapt')
  assert.deepEqual(effects?.events, [effect(megasaur, 'adapt', 'action')])
  assert.equal(applyCommand(restored, 0, { type: 'ChooseOption', choiceId: choice.id, optionId: 'lightningSpeed' }, 1), null)
  assert.deepEqual(snapshotFor(restored, 0, 2).you.effects?.events, [
    effect(megasaur, 'adapt', 'buff', [{ id: scout.id, keywords: ['windfury'] }]),
  ])
})

test('Brann gets credit for an extra choice reward during the combat prelude', () => {
  const { state, player, add, command, play } = fixture()
  add('UNG_073', 0)
  const brann = add('LOE_077', 1)
  const scout = add('BGS_020')
  play(scout, 2)
  const first = player.choice!.prompt
  assert.deepEqual(player.effects?.events, [effect(scout, 'discover', 'action')])
  assert.equal(command({ type: 'ChooseOption', choiceId: first.id, optionId: first.options[0].id }), null)
  assert.ok(advanceMatch(state, state.deadline!))
  assert.deepEqual(snapshotFor(state, 0, 0).you.effects?.events, [
    effect(scout, 'discover', 'summon', [{ id: player.bench[1].id }]), effect(brann, 'battlecryMultiplier', 'action'),
  ])
})

test('effect revisions are seat-local and combat clears prior recruit actions on reload', () => {
  const { state, player, add, command, play } = fixture()
  delete player.effects
  assert.equal(snapshotFor(state, 0, 0).you.effects, undefined)
  assert.ok(command({ type: 'SellUnit', unitId: 'missing' }))
  assert.equal(player.effects, undefined)

  const beast = add('CFM_315', 0)
  const hunter = add('DS1_070')
  const nextId = state.nextId
  play(hunter, 1, beast)
  assert.equal(state.nextId, nextId)
  const batch = snapshotFor(state, 0, 1).you.effects!
  assert.equal(batch.revision, 1)
  assert.equal(applyCommand(state, 1, { type: 'SetShopFrozen', frozen: true }, 1), null)
  assert.ok(command({ type: 'BuyUnit', slot: 0, offerId: 'stale-offer' }))
  assert.deepEqual(snapshotFor(state, 0, 2).you.effects, batch)
  const spectator = state.players[2]
  spectator.rank = MAX_PLAYERS
  spectator.effects = structuredClone(batch)

  assert.ok(advanceMatch(state, state.deadline!))
  const restored = JSON.parse(JSON.stringify(state)) as MatchState
  for (const seat of [player.seat, spectator.seat]) {
    const combat = snapshotSchema.parse(snapshotFor(restored, seat, restored.battleStartedAt!))
    assert.equal(combat.phase, 'combat')
    assert.deepEqual(combat.you.effects, { revision: batch.revision + 1, events: [] })
  }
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
