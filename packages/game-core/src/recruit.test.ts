import assert from 'node:assert/strict'
import test from 'node:test'
import { economy, hasRace, units } from '@autobattler/content'
import { BOARD_SIZE, HAND_SIZE, MAX_PLAYERS, snapshotSchema } from '@autobattler/protocol'
import type { Command, ShopOffer, UnitEffect } from '@autobattler/protocol'
import { advanceMatch, applyCommand, snapshotFor } from './index.ts'
import type { MatchState } from './index.ts'
import { addSpell, createOffer, recruit, releaseOffer } from './recruit.ts'
import type { OwnedUnit, Player } from './recruit.ts'
import { assertInventory, createRecruitFixture } from './test-support.ts'

function fixture(seed = 173781) {
  const state = createRecruitFixture(seed, 0, Array.from({ length: MAX_PLAYERS }, (_, seat) => seat))
  const player = state.players[0]
  const add = (unitId: string, { slot, golden = false, copies = 0, owner = player }:
    { slot?: number; golden?: boolean; copies?: number; owner?: Player } = {}): OwnedUnit => {
    const definition = units[unitId]
    if (copies) {
      assert.ok(state.pool[unitId] >= copies, unitId)
      state.pool[unitId] -= copies
    }
    const multiplier = golden && !definition.nativeGolden ? 2 : 1
    const unit: OwnedUnit = {
      id: `fixture-${++state.nextId}`, unitId, copies, golden,
      attack: golden ? definition.goldenAttack ?? definition.attack * multiplier : definition.attack,
      health: golden ? definition.goldenHealth ?? definition.health * multiplier : definition.health,
      keywords: [...(golden ? definition.goldenKeywords ?? definition.keywords ?? [] : definition.keywords ?? [])],
    }
    if (slot === undefined) owner.bench.push(unit)
    else {
      assert.equal(owner.board[slot], null)
      owner.board[slot] = unit
    }
    return unit
  }
  const stock = (unitId: string, slot = 0, bonus?: Partial<ShopOffer>) => {
    assert.ok(units[unitId].tier <= player.tier)
    const previous = player.shop[slot]
    if (previous) releaseOffer(state, player, previous)
    const offer = createOffer(state, player, unitId, slot, bonus)
    assert.ok(offer)
    return offer
  }
  const snapshot = (seat = 0) => snapshotSchema.parse(snapshotFor(state, seat, state.deadline! - 1))
  const command = (value: Command) => applyCommand(state, player.seat, value, state.deadline! - 1)
  const play = (unit: OwnedUnit, slot: number, targetId?: string) =>
    assert.equal(command({ type: 'PlayUnit', unitId: unit.id, slot, targetId }), null)
  return { state, player, add, stock, snapshot, command, play }
}

function effect(source: OwnedUnit, trigger: UnitEffect['trigger'], outcome: UnitEffect['outcome'],
  targets: UnitEffect['targets'] = []): UnitEffect {
  return { sourceId: source.id, unitId: source.unitId, golden: source.golden, trigger, outcome, targets }
}

test('buy and play bypasses a full hand and keeps the offer enchantments', () => {
  const { state, player, add, stock, snapshot, command } = fixture()
  const offer = stock('BG_UNG_073', 0, { attackBonus: 2, healthBonus: 3, keywords: ['shield'] })
  add('BG21_022', { slot: 0 })
  const bench = Array.from({ length: HAND_SIZE - 1 }, () => add('BG21_022'))
  assert.ok(addSpell(state, player, 'BG20_GEM'))
  const spells = structuredClone(player.season?.spells)
  const gold = player.gold
  const before = structuredClone(state)
  assert.deepEqual(snapshot().you.shopActions?.[offer.id], { canBuy: false, play: { kind: 'deploy', slot: 1, targetIds: [] } })
  assert.ok(command({ type: 'BuyUnit', slot: 0, offerId: offer.id }))
  assert.deepEqual(state, before)

  assert.equal(command({ type: 'BuyAndPlayUnit', slot: 0, offerId: offer.id, playSlot: 1 }), null)
  const unit = player.board[1]!
  assert.deepEqual([unit.unitId, unit.attack, unit.health, unit.keywords, unit.copies], [offer.unitId, 4, 6, ['shield'], 1])
  assert.deepEqual(player.bench, bench)
  assert.deepEqual(player.season?.spells, spells)
  assert.equal(player.gold, gold - economy.buy)
  assert.equal(player.shop[0], null)
  assertInventory(state)
})

test('buy and play validates the command before deploying a targeted Battlecry', () => {
  const { state, player, add, stock, snapshot, command } = fixture()
  player.tier = 4
  const offer = stock('BG25_004')
  const shopTarget = stock('BG25_001', 1)
  stock('BG21_022', 2)
  const observer = add('BG25_040', { slot: 0 })
  const target = add('BG25_001', { slot: 3 })
  const quickPlay = { type: 'BuyAndPlayUnit', slot: 0, offerId: offer.id, playSlot: 1, targetId: target.id } as const
  const effects = player.effects
  const before = structuredClone(state)
  assert.deepEqual(snapshot().you.shopActions?.[offer.id], {
    canBuy: true, play: { kind: 'deploy', slot: 1, targetIds: [target.id, shopTarget.id] },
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
  delete player.effects
  const withoutGold = structuredClone(state)
  assert.deepEqual(snapshot().you.shopActions?.[offer.id], { canBuy: false })
  assert.ok(recruit(state, player, quickPlay))
  assert.deepEqual(state, withoutGold)
  player.gold = before.players[0].gold
  player.effects = effects

  assert.equal(command(quickPlay), null)
  const banshee = player.board[1]!
  assert.deepEqual(player.effects?.events, [
    effect(banshee, 'battlecry', 'buff', [{ id: target.id, attackGain: 2, healthGain: 7, keywords: undefined }]),
    effect(observer, 'onPlay', 'buff', [{ id: observer.id, attackGain: 1, healthGain: 1, keywords: undefined }]),
  ])
  assert.equal(player.effects?.revision, effects!.revision + 1)
  assertInventory(state)
})

test('buy and play previews the slots freed by a triple, carries buffs, and grants its Discover spell', () => {
  const { state, player, add, stock, snapshot, command } = fixture()
  const offer = stock('BG_UNG_073', 0, { attackBonus: 1, healthBonus: 2 })
  const left = add(offer.unitId, { slot: 2, copies: 1 })
  const right = add(offer.unitId, { slot: 5, copies: 1 })
  left.attack += 3
  left.keywords.push('shield')
  right.health += 4
  player.board.forEach((unit, slot) => { if (!unit) add('BG21_022', { slot }) })
  const bench = Array.from({ length: HAND_SIZE - 1 }, () => add('BG21_022'))
  assert.ok(addSpell(state, player, 'BG20_GEM'))
  const quickPlay = { type: 'BuyAndPlayUnit', slot: 0, offerId: offer.id, playSlot: 2 } as const
  const before = structuredClone(state)
  assert.deepEqual(snapshot().you.shopActions?.[offer.id], { canBuy: false, completesTriple: true })
  assert.equal(recruit(state, player, quickPlay), '请先为三连奖励腾出一个手牌位置。')
  assert.deepEqual(state, before)

  const gem = snapshot().you.spells![0]
  assert.equal(command({ type: 'CastSpell', spellId: gem.id, targetId: left.id }), null)
  assert.deepEqual(snapshot().you.shopActions?.[offer.id], {
    canBuy: true, completesTriple: true, play: { kind: 'deploy', slot: 2, targetIds: [] },
  })
  assert.ok(recruit(state, player, { ...quickPlay, targetId: right.id }))
  assert.equal(command(quickPlay), null)
  const golden = player.board[2]!
  assert.deepEqual([golden.unitId, golden.golden, golden.attack, golden.health, golden.keywords, golden.copies],
    [offer.unitId, true, 9, 13, ['shield'], 3])
  assert.deepEqual([golden.gemAttack, golden.gemHealth], [1, 1])
  assert.equal(player.board[5], null)
  assert.deepEqual(player.bench, bench)
  const [reward] = snapshot().you.spells!
  assert.equal(reward.spellId, 'TB_BaconShop_Triples_01')
  assert.equal(command({ type: 'CastSpell', spellId: reward.id }), null)
  const choice = snapshot().you.choice
  assert.equal(choice?.kind, 'discover')
  assert.ok(choice.options.every(option => units[option.unitId].tier === player.tier + 1))
  assertInventory(state)
})

test('shop previews a triple from board and hand, respecting golden cards and reduced merge counts', () => {
  const { player, add, stock, snapshot, command } = fixture()
  const offer = stock('BG_UNG_073')
  const goldenOffer = stock(offer.unitId, 1, { golden: true })
  const boardCopy = add(offer.unitId, { slot: 2 })
  add(offer.unitId, { golden: true })
  assert.equal(snapshot().you.shopActions?.[offer.id]?.completesTriple, undefined)

  add(offer.unitId)
  player.gold = 0
  let { shopActions } = snapshot().you
  assert.deepEqual(shopActions?.[offer.id], { canBuy: false, completesTriple: true })
  assert.deepEqual(shopActions?.[goldenOffer.id], { canBuy: false })

  assert.equal(command({ type: 'SellUnit', unitId: boardCopy.id }), null)
  assert.equal(snapshot().you.shopActions?.[offer.id]?.completesTriple, undefined)
  player.season!.questRewards = [{ id: 'BG24_Reward_350' }]
  shopActions = snapshot().you.shopActions
  assert.equal(shopActions?.[offer.id]?.completesTriple, true)
  assert.equal(shopActions?.[goldenOffer.id]?.completesTriple, undefined)
})

test('normal Magnetic buy and play needs board space and transfers the Deathrattle and pool copies', () => {
  const { state, player, add, stock, snapshot, command } = fixture()
  player.tier = 3
  const offer = stock('BG_BOT_312', 0, { golden: true })
  const host = add('BG21_022', { slot: 2 })
  const blocker = add('BG_CFM_315', { slot: 0 })
  player.board.forEach((unit, slot) => { if (!unit) add('BG_CFM_315', { slot }) })
  const bench = Array.from({ length: HAND_SIZE }, () => add('BG21_022'))
  const action = { type: 'BuyAndPlayUnit', slot: 0, offerId: offer.id, playSlot: 2, magnetic: true } as const
  const full = structuredClone(state)
  assert.deepEqual(snapshot().you.shopActions?.[offer.id], { canBuy: false })
  assert.ok(command(action))
  assert.deepEqual(state, full)

  assert.equal(command({ type: 'SellUnit', unitId: blocker.id }), null)
  assert.deepEqual(snapshot().you.shopActions?.[offer.id], {
    canBuy: false, play: { kind: 'deploy', slot: 0, targetIds: [] },
  })
  const withVacancy = structuredClone(state)
  assert.ok(command({ ...action, playSlot: 1 }))
  assert.deepEqual(state, withVacancy)
  assert.equal(command(action), null)
  assert.equal(player.board[2], host)
  assert.deepEqual([host.attack, host.health, host.keywords, host.deathrattles, host.extraCopies], [
    8, 5, ['shield'], [{ unitId: offer.unitId, golden: true }], { [offer.unitId]: 1 },
  ])
  assert.deepEqual(player.effects?.events[0]?.targets, [{ id: host.id, attackGain: 6, healthGain: 4 }])
  assert.deepEqual(player.bench, bench)
  assertInventory(state)
  assert.equal(command({ type: 'SellUnit', unitId: host.id }), null)
  assertInventory(state)
})

test('a Mecha-Demon generated by Mecha-Jaraxxus attaches to a Demon on a full board', () => {
  const { state, player, add, command, play } = fixture()
  const host = add('BG21_029', { slot: 0 })
  for (let slot = 1; slot < BOARD_SIZE - 1; slot += 1) add('BG_CFM_315', { slot })
  play(add('BG25_807'), BOARD_SIZE - 1)
  const [attachment] = player.bench
  assert.ok(attachment.keywords.includes('magnetic'))
  const action = { type: 'PlayUnit', unitId: attachment.id, slot: 0, magnetic: true } as const
  assert.ok(command({ ...action, slot: 1 }))
  assert.equal(command(action), null)
  assert.deepEqual([host.attack, host.health], [1 + attachment.attack, 1 + attachment.health])
  assert.deepEqual(host.keywords, attachment.keywords.filter(keyword => keyword !== 'magnetic'))
  assert.equal(player.bench.length, 0)
  assertInventory(state)
})

test('buy and play opens Discover and blocks further recruitment until resolved', () => {
  const { state, player, add, stock, snapshot, command } = fixture()
  player.tier = 4
  const offer = stock('BGS_020')
  add('BG22_202', { slot: 0 })
  player.gold = economy.buy * 2
  assert.equal(command({ type: 'BuyAndPlayUnit', slot: 0, offerId: offer.id, playSlot: 1 }), null)
  const prompt = snapshot().you.choice
  assert.equal(prompt?.kind, 'discover')
  assert.deepEqual(player.effects?.events, [effect(player.board[1]!, 'discover', 'action')])
  const nextOffer = player.shop[1]!
  assert.deepEqual(snapshot().you.shopActions?.[nextOffer.id], { canBuy: false })
  const before = structuredClone(state)
  assert.ok(recruit(state, player, { type: 'BuyAndPlayUnit', slot: 1, offerId: nextOffer.id, playSlot: 2 }))
  assert.deepEqual(state, before)
  assertInventory(state)
  assert.equal(command({ type: 'ChooseOption', choiceId: prompt.id, optionId: prompt.options[0].id }), null)
  assert.equal(player.choice, undefined)
  assertInventory(state)
})

test('targeted Battlecries resolve with the strongest Brann and credit that card', () => {
  const { player, add, snapshot, command, play } = fixture()
  const normal = add('BG_LOE_077', { slot: 0 })
  const golden = add('BG_LOE_077', { slot: 1, golden: true })
  const ally = add('BG25_040', { slot: 3 })
  const hunter = add('BG_UNG_073')
  assert.deepEqual(snapshot().you.benchPlayTargets?.[hunter.id], [ally.id])
  const before = structuredClone(player)
  assert.ok(command({ type: 'PlayUnit', unitId: hunter.id, slot: 2, targetId: normal.id }))
  assert.deepEqual(player, before)
  play(hunter, 2, ally.id)
  assert.deepEqual([ally.attack, ally.health], [5, 7])
  const gain = { id: ally.id, attackGain: 1, healthGain: 1, keywords: undefined }
  const repeat = effect(hunter, 'battlecry', 'buff', [gain])
  assert.deepEqual(player.effects?.events, [
    effect(golden, 'battlecryMultiplier', 'action', [{ id: hunter.id }]),
    repeat, repeat, repeat, effect(ally, 'onPlay', 'buff', [gain]),
  ])
})

test('Saurolisk triggers for native and attached Deathrattles', () => {
  const { player, add, play } = fixture()
  const observer = add('BGS_075', { slot: 0 })
  play(add('BG25_354'), 1)
  assert.deepEqual(player.effects?.events, [])
  play(add('BGS_078'), 2)
  assert.deepEqual(player.effects?.events, [])
  assert.deepEqual([observer.attack, observer.health], [3, 2])

  play(add('BG_EX1_556'), 3)
  const attached = add('BG21_022')
  attached.deathrattles = [{ unitId: 'BG_BOT_312', golden: false }]
  play(attached, 4)
  assert.deepEqual([observer.attack, observer.health], [5, 6])
  assert.deepEqual(player.effects?.events, [
    effect(observer, 'onPlay', 'buff', [{ id: observer.id, attackGain: 1, healthGain: 2, keywords: undefined }]),
  ])
})

test('battlecry summons shift the formation and stop when the board is full', () => {
  const { player, add, play } = fixture()
  const mama = add('BGS_021', { slot: 0 })
  const brann = add('BG_LOE_077', { slot: 1 })
  const mech = add('BG21_022', { slot: 3 })
  add('BG21_022', { slot: 4 })
  add('BG21_022', { slot: 5 })
  const tiger = add('BG_CFM_315', { golden: true })
  play(tiger, 2)
  const cub = player.board[3]!
  assert.equal(player.board[4], mech)
  assert.deepEqual([cub.unitId, cub.attack, cub.health, cub.golden, cub.copies], ['BG_CFM_315t', 7, 7, true, 0])
  const buff = (unit: OwnedUnit) => effect(mama, 'onSummon', 'buff', [
    { id: unit.id, attackGain: 5, healthGain: 5, keywords: undefined },
  ])
  assert.deepEqual(player.effects?.events, [
    buff(tiger), effect(brann, 'battlecryMultiplier', 'action', [{ id: tiger.id }]),
    effect(tiger, 'battlecry', 'summon', [{ id: cub.id }]), buff(cub),
  ])
})

test('health-cost purchases use Armor and respect recruit damage immunity', () => {
  const { state, player, add, stock, snapshot, command } = fixture()
  player.tier = 3
  player.gold = 0
  player.health = 2
  player.armor = 1
  const offer = stock('BG25_520')
  const action = { type: 'BuyUnit', slot: 0, offerId: offer.id } as const
  const before = structuredClone(state)
  const view = snapshot().you
  assert.deepEqual([view.shop[0]?.cost, view.shop[0]?.costType], [economy.buy, 'health'])
  assert.deepEqual(view.shopActions?.[offer.id], { canBuy: false })
  assert.ok(command(action))
  assert.deepEqual(state, before)

  player.armor = 2
  assert.equal(command(action), null)
  assert.deepEqual([player.health, player.armor, player.gold], [1, 0, 0])
  assert.deepEqual(player.effects?.events, [effect(player.bench[0], 'onBuy', 'damage')])

  const guardian = add('BG21_039', { slot: 0 })
  const second = stock('BG25_520')
  assert.equal(snapshot().you.shopActions?.[second.id]?.canBuy, true)
  assert.equal(command({ ...action, offerId: second.id }), null)
  assert.deepEqual([player.health, player.armor, player.gold], [1, 0, 0])
  assert.deepEqual(player.effects?.events, [effect(guardian, 'heroImmune', 'action')])
  assertInventory(state)
})

test('a frozen offer carries permanent shop buffs while temporary buffs expire', () => {
  const { state, player, add, snapshot, command, play } = fixture()
  play(add('BG25_041'), 0)
  const engineer = add('BG_GVG_027', { slot: 1 })
  const mech = add('BG21_022', { slot: 2 })
  const offer = player.shop[0]!
  assert.ok(addSpell(state, player, 'BG23_000t', { expires: state.round }))
  const [spell] = snapshot().you.spells!
  assert.equal(command({ type: 'CastSpell', spellId: spell.id, targetId: offer.id }), null)
  assert.deepEqual([snapshot().you.shop[0]?.attackBonus, snapshot().you.shop[0]?.healthBonus], [3, 1])
  assert.equal(command({ type: 'SetShopFrozen', frozen: true }), null)
  assert.ok(advanceMatch(state, state.deadline!))
  assert.deepEqual(snapshot().you.effects?.events, [
    effect(engineer, 'turnEnd', 'buff', [{ id: mech.id, attackGain: 2, healthGain: 2, keywords: undefined }]),
  ])
  assert.ok(advanceMatch(state, state.deadline!))
  const carried = snapshot().you.shop[0]!
  assert.deepEqual([carried.id, carried.attackBonus, carried.healthBonus], [offer.id, 1, 1])
  assert.deepEqual([mech.attack, mech.health], [4, 3])
  assert.equal(player.gold, economy.startingGold + 1)
  assert.equal(command({ type: 'BuyUnit', slot: 0, offerId: carried.id }), null)
  const [held] = player.bench
  assert.deepEqual([held.attack, held.health], [units[offer.unitId].attack + 1, units[offer.unitId].health + 1])
  assertInventory(state)
})

test('Discover reservations survive reload and the remaining choice resolves at the deadline', () => {
  const { state, player, add, snapshot, command, play } = fixture()
  player.tier = 4
  const ally = add('BG22_202', { slot: 0 })
  const scout = add('BGS_020', { golden: true })
  play(scout, 1)
  const opened = snapshot().you
  const initial = opened.choice
  assert.equal(initial?.kind, 'discover')
  assert.deepEqual(opened.effects?.events, [effect(scout, 'discover', 'action')])
  assert.equal(snapshot(1).you.choice, undefined)
  assert.deepEqual(snapshot(1).you.effects?.events, [])
  assert.ok(initial.options.every(option => option.unitId !== scout.unitId && hasRace(units[option.unitId], 'MURLOC') &&
    units[option.unitId].tier <= player.tier))
  assertInventory(state)
  assert.ok(command({ type: 'Ready' }))
  assert.ok(command({ type: 'ChooseOption', choiceId: initial.id, optionId: 'unoffered' }))
  assert.deepEqual(player.effects, opened.effects)

  const picked = initial.options.find(option => option.unitId !== ally.unitId)!
  add(picked.unitId, { slot: 2, copies: 1 })
  add(picked.unitId, { copies: 1 })
  const restored = JSON.parse(JSON.stringify(state)) as MatchState
  const restoredPlayer = restored.players[0]
  assert.equal(applyCommand(restored, 0, { type: 'ChooseOption', choiceId: initial.id, optionId: picked.id }, restored.deadline! - 1), null)
  const [rewarded] = restoredPlayer.bench
  assert.deepEqual([rewarded.unitId, rewarded.golden, rewarded.copies], [picked.unitId, true, 3])
  assert.deepEqual(restoredPlayer.effects?.events, [
    effect(scout, 'discover', 'summon', [{ id: rewarded.id }]), effect(scout, 'discover', 'action'),
  ])
  assert.notEqual(restoredPlayer.choice?.prompt.id, initial.id)
  assertInventory(restored)

  assert.ok(advanceMatch(restored, restored.deadline!))
  assert.equal(restoredPlayer.choice, undefined)
  const automaticReward = restoredPlayer.bench[1]
  assert.equal(automaticReward.copies, 1)
  assert.deepEqual(restoredPlayer.effects?.events, [effect(scout, 'discover', 'summon', [{ id: automaticReward.id }])])
  assertInventory(restored)
})

test('effect revisions are seat-local and combat clears prior recruitment effects on reload', () => {
  const { state, player, add, snapshot, command, play } = fixture()
  delete player.effects
  assert.equal(snapshot().you.effects, undefined)
  assert.ok(command({ type: 'SellUnit', unitId: 'missing' }))
  assert.equal(player.effects, undefined)

  const ally = add('BG22_202', { slot: 0 })
  const hunter = add('BG_UNG_073')
  play(hunter, 1, ally.id)
  const batch = snapshot().you.effects!
  assert.equal(batch.revision, 1)
  assert.equal(applyCommand(state, 1, { type: 'SetShopFrozen', frozen: true }, 1), null)
  assert.ok(command({ type: 'BuyUnit', slot: 0, offerId: 'stale-offer' }))
  assert.deepEqual(snapshot().you.effects, batch)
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

test('golden Murozond copies the previous opponent’s starting minion from the pool', () => {
  const { state, player, add, play } = fixture(172)
  const opponent = state.players[1]
  add('BG_EX1_556', { owner: opponent, slot: 0, copies: 1 })
  const ally = add('BG21_022', { slot: 0 })
  ally.attack = ally.health = 10
  assert.ok(advanceMatch(state, state.deadline!))
  assert.ok(advanceMatch(state, state.deadline!))
  assert.deepEqual(player.lastCombat?.opponent, ['BG_EX1_556'])
  play(add('BGS_043', { golden: true }), 1)
  assert.deepEqual(player.bench.map(unit => [unit.unitId, unit.golden, unit.attack, unit.copies]), [['BG_EX1_556', true, 4, 1]])
  assertInventory(state)
})

test('lethal recruit damage releases the eliminated player’s inventory and pending Discover', () => {
  const { state, player, add, play } = fixture()
  player.health = 1
  player.season!.quests = [{ questId: 'BG24_Quest_114', goal: 1, progress: 0, rewardId: 'BG24_Reward_311' }]
  assert.ok(addSpell(state, player, 'BG20_GEM'))
  add('BGS_004', { slot: 0, copies: 1 })
  const demon = add('BG21_029', { copies: 1 })
  const nextId = state.nextId
  play(demon, 1)
  assert.equal(state.nextId, nextId + 1)
  assert.equal(player.health, 0)
  assert.equal(player.rank, MAX_PLAYERS)
  assert.equal(state.ghost?.board[1]?.id, demon.id)
  assert.equal(player.board[1], null)
  assert.deepEqual(player.shop, [])
  assert.equal(player.choice, undefined)
  assert.equal(player.season?.spells, undefined)
  assertInventory(state)
})
