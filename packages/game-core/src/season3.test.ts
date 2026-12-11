import assert from 'node:assert/strict'
import test from 'node:test'
import { heroAvailable, hasRace, season3Economy, season3HeroById, season3Heroes, season3RecruitUnits, season3Spells,
  season3Units, shopUnitAvailable, undeadCreationOptions, units } from '@autobattler/content'
import { BOARD_SIZE, snapshotSchema } from '@autobattler/protocol'
import type { Command } from '@autobattler/protocol'
import { advanceMatch, applyCommand, createMatch, snapshotFor } from './index.ts'
import type { Player } from './recruit.ts'
import { addSpell, gainUnit } from './recruit.ts'
import { assertInventory } from './test-support.ts'

function fixture(heroId: string, seed = 173781) {
  const state = createMatch(seed, 0)
  const player = state.players[0]
  player.heroOffers![0] = heroId
  assert.equal(applyCommand(state, 0, { type: 'ChooseHero', heroId }, 1), null)
  const snapshot = () => snapshotSchema.parse(snapshotFor(state, 0, state.deadline! - 1))
  const command = (value: Command) => applyCommand(state, 0, value, state.deadline! - 1)
  const add = (sourceId: string, owner: Player = player, slot = 0) => {
    const definition = season3Units[sourceId]
    const unit = { id: `fixture-${++state.nextId}`, unitId: definition.id, attack: definition.attack, health: definition.health,
      golden: false, keywords: [...(definition.keywords ?? [])], copies: 0 }
    owner.board[slot] = unit
    return unit
  }
  return { state, player, command, snapshot, add }
}

test('26.0.4 drafts five tribes and honors lobby tags independently of minion types', () => {
  const game = createMatch(173781, 0)
  const same = createMatch(173781, 1)
  assert.equal(new Set(game.activeRaces).size, 5)
  assert.deepEqual(game.activeRaces, same.activeRaces)
  assert.deepEqual(game.players.map(player => player.heroOffers), same.players.map(player => player.heroOffers))
  assert.equal(season3RecruitUnits.length, 192)
  assert.equal(season3Heroes.length, 92)
  assert.deepEqual(season3Economy.copies, [15, 15, 13, 11, 9, 7])
  assert.deepEqual(season3Economy.upgrade, [5, 7, 8, 11, 10])
  assert.equal(new Set(season3Heroes.map(hero => hero.buddyId)).size, 92)
  for (const player of game.players) for (const id of player.heroOffers!) {
    assert.ok(heroAvailable(season3HeroById[id], game.activeRaces!))
  }
  const dual = season3Units.BG25_040
  assert.ok(hasRace(dual, 'DRAGON') && hasRace(dual, 'MURLOC'))
  assert.ok(shopUnitAvailable(dual, ['DRAGON']) && shopUnitAvailable(dual, ['MURLOC']))
  const agamaggan = season3Units.BG20_205
  assert.ok(hasRace(agamaggan, 'BEAST'))
  assert.equal(shopUnitAvailable(agamaggan, ['QUILBOAR']), true)
  assert.equal(shopUnitAvailable(agamaggan, ['BEAST']), false)
  assert.equal(!!game.pool[season3Units.BG25_165.id], game.activeRaces!.includes('MECHANICAL'))
  assert.equal(season3Units.BG25_165.tier, 5)
  assert.deepEqual([season3Units.BGS_002.attack, season3Units.BGS_002.health], [3, 5])
  assert.equal(units.BGS_002.health, 3)
  assert.equal(season3Units.BG20_HERO_301_Buddy.tier, 3)
})

test('season hero powers spend their own cost and route their effects through recruitment', () => {
  const { command, snapshot, add } = fixture('TB_BaconShop_HERO_15')
  const target = add('BG24_009')
  assert.equal(snapshot().you.heroPower?.cost, 2)
  assert.equal(command({ type: 'UseHeroPower', targetId: target.id }), null)
  const after = snapshot()
  assert.equal(after.you.gold, 1)
  assert.ok(after.you.board[0]?.keywords.includes('shield'))
  assert.ok(after.you.effects?.events.some(event => event.heroId === 'TB_BaconShop_HERO_15'))
  assert.ok(command({ type: 'UseHeroPower', targetId: target.id }))
})

test('Bananarama rolls Big Bananas for Mukla and sends regular Bananas at turn end', () => {
  const { state, command, snapshot, add } = fixture('TB_BaconShop_HERO_38')
  const minion = add('BG25_001')
  const opponent = state.players[1]
  opponent.kind = 'human'
  opponent.ready = true
  state.random = 256

  assert.equal(command({ type: 'UseHeroPower' }), null)
  assert.equal(snapshot().you.gold, 2)
  const bananas = snapshot().you.spells!
  assert.deepEqual(bananas.map(spell => spell.spellId), ['BGS_Treasures_000', 'BGS_Treasures_000'])
  assert.equal(opponent.season?.spells?.length ?? 0, 0)

  const [attack, health] = [minion.attack, minion.health]
  assert.equal(command({ type: 'CastSpell', spellId: bananas[0].id, targetId: minion.id }), null)
  assert.deepEqual([minion.attack, minion.health], [attack + 2, health + 2])
  assert.equal(command({ type: 'Ready' }), null)
  assert.deepEqual(opponent.season?.spells?.map(spell => spell.spellId), ['EX1_014t'])
  assertInventory(state)
})

test('Blood Gems and Spellcraft share hand space and differ in persistence', () => {
  const { state, player, command, snapshot, add } = fixture('TB_BaconShop_HERO_15')
  const target = add('BG25_040')
  addSpell(state, player, 'BG20_GEM')
  addSpell(state, player, 'BG23_000t')
  const spells = snapshot().you.spells!
  assert.equal(spells.length, 2)
  assert.ok(spells.every(spell => spell.targetIds.includes(target.id)))
  assert.equal(command({ type: 'CastSpell', spellId: spells[0].id, targetId: target.id }), null)
  assert.equal(command({ type: 'CastSpell', spellId: spells[1].id, targetId: target.id }), null)
  assert.deepEqual([target.attack, target.health], [4, 4])
  for (const opponent of state.players.slice(1)) opponent.board = Array(BOARD_SIZE).fill(null)
  assert.equal(command({ type: 'Ready' }), null)
  assert.ok(advanceMatch(state, state.deadline!))
  assert.deepEqual([target.attack, target.health], [2, 4])
})

test('buddy prices reset for the second purchase and copies can form a golden Buddy', () => {
  const { state, player, command, snapshot } = fixture('BG20_HERO_301')
  const buddy = season3Units.BG20_HERO_301_Buddy
  assert.deepEqual(snapshot().you.buddy, { unitId: buddy.id, cost: 15, count: 0, canBuy: false })
  player.gold = 30
  assert.equal(command({ type: 'BuyBuddy' }), null)
  assert.equal(snapshot().you.buddy?.cost, 17)
  player.gold = 30
  assert.equal(command({ type: 'BuyBuddy' }), null)
  assert.ok(command({ type: 'BuyBuddy' }))
  assert.equal(player.bench.length, 1)
  assert.deepEqual([player.bench[0].unitId, player.bench[0].golden], [buddy.id, true])
  assertInventory(state)
})

test('damage is absorbed by Armor and the losing Buddy is discounted by two', () => {
  const { state, player, command, snapshot, add } = fixture('BG20_HERO_101')
  const opponent = state.players[1]
  opponent.kind = 'human'
  opponent.ready = true
  opponent.tier = 6
  add('BG25_050', opponent)
  assert.equal(snapshot().players[0].armor, 15)
  const cost = snapshot().you.buddy!.cost
  assert.equal(command({ type: 'Ready' }), null)
  const hit = state.battles.find(battle => battle.leftSeat === 0 || battle.rightSeat === 0)!
  assert.equal(hit.playerDamage, 12)
  assert.ok(advanceMatch(state, state.deadline!))
  assert.equal(player.health, 30)
  assert.equal(player.armor, 3)
  assert.equal(snapshot().you.buddy?.cost, cost - 2)
})

test('a discovered Ice Block prevents lethal damage once, through battle and restored state', () => {
  const { state, player, command, snapshot, add } = fixture('TB_BaconShop_HERO_21')
  const opponent = state.players[1]
  opponent.kind = 'human'
  opponent.ready = true
  opponent.tier = 6
  add('BG25_050', opponent)
  player.health = 6
  player.armor = 1
  for (let attempt = 0; attempt < 10 && !player.season?.iceBlockDiscovered; attempt += 1) {
    player.gold = 10
    assert.equal(command({ type: 'UseHeroPower' }), null)
    const choice = snapshot().you.choice!
    const ice = choice.options.find(option => option.id === 'TB_Bacon_Secrets_12')
    assert.equal(command({ type: 'ChooseOption', choiceId: choice.id, optionId: (ice ?? choice.options[0]).id }), null)
    if (!ice) {
      player.season!.secrets = []
      player.seasonHero!.usesThisTurn = 0
    }
  }
  assert.deepEqual(snapshot().you.secrets?.map(secret => secret.id), ['TB_Bacon_Secrets_12'])
  assert.equal(command({ type: 'Ready' }), null)
  const hit = state.battles.find(battle => battle.leftSeat === 0 || battle.rightSeat === 0)!
  assert.equal(hit.playerDamage, 0)
  assert.ok(hit.events.some(event => event.type === 'Effect' && event.effect.unitId === 'TB_Bacon_Secrets_12'))
  const restored = JSON.parse(JSON.stringify(state)) as typeof state
  assert.ok(advanceMatch(restored, restored.deadline!))
  const saved = restored.players[0]
  assert.deepEqual([saved.health, saved.armor, saved.season?.secrets?.length], [6, 1, 0])
  assert.equal(saved.season?.iceBlockDiscovered, true)
  assertInventory(restored)
})

test('Tickatus receives the tier-one prize on turn four and Ticket Collector offers the next tier', () => {
  const { state, command, snapshot, add } = fixture('TB_BaconShop_HERO_94')
  assert.match(snapshot().you.heroPower!.description!, /还剩3个回合/)
  state.round = 3
  assert.equal(command({ type: 'Ready' }), null)
  assert.ok(advanceMatch(state, state.deadline!))
  assert.equal(state.round, 4)
  const choice = snapshot().you.choice!
  assert.ok(choice.options.every(option => season3Spells[option.id].prizeTier === 1))
  assert.equal(command({ type: 'ChooseOption', choiceId: choice.id, optionId: choice.options[0].id }), null)
  assert.equal(snapshot().you.spells?.[0].spellId, choice.options[0].id)
  const buddy = add('TB_BaconShop_HERO_94_Buddy')
  assert.equal(command({ type: 'SellUnit', unitId: buddy.id }), null)
  assert.ok(snapshot().you.choice!.options.every(option => season3Spells[option.id].prizeTier === 2))
})

test('Denathrius chooses an opening quest and a completed combat quest survives the transition', () => {
  const { state, player, command, snapshot, add } = fixture('BG24_HERO_100')
  const choice = snapshot().you.choice!
  assert.equal(choice.options.length, 2)
  assert.ok(choice.options.every(option => 'label' in option && !option.label.includes('{0}')))
  assert.equal(command({ type: 'ChooseOption', choiceId: choice.id, optionId: choice.options[0].id }), null)
  assert.equal(snapshot().you.quests?.[0].progress, 0)
  player.season!.quests = [{ questId: 'BG24_Quest_124', goal: 1, progress: 0, rewardId: 'BG24_Reward_312' }]
  player.board.fill(null)
  add('BG25_001')
  const opponent = state.players[1]
  opponent.kind = 'human'
  opponent.ready = true
  const enemy = add('BG25_050', opponent)
  enemy.attack = 30
  assert.equal(command({ type: 'Ready' }), null)
  const restored = JSON.parse(JSON.stringify(state)) as typeof state
  assert.ok(advanceMatch(restored, restored.deadline!))
  assert.equal(restored.players[0].season?.quests?.[0].progress, 1)
  assert.equal(restored.players[0].season?.questRewards?.[0].id, 'BG24_Reward_312')
  assert.ok(advanceMatch(restored, restored.deadline!))
  const next = restored.battles.find(battle => battle.leftSeat === 0 || battle.rightSeat === 0)!
  assert.ok(next.events.some(event => event.type === 'Effect' && event.effect.unitId === 'BG24_Reward_312' &&
    event.effect.targets.some(target => target.attackGain === 12 && target.healthGain === 12)))
  assertInventory(restored)
})

test('a Wisdomball refresh can copy an unpooled token, offer a pair, or expand to seven offers', () => {
  const refresh = (random: number) => {
    const { state, player, command, snapshot, add } = fixture('TB_BaconShop_HERO_15')
    player.season!.questRewards = [{ id: 'BG24_Reward_313' }]
    add('BG25_001')
    add('TB_BaconShop_HP_105t', player, 1)
    state.random = random
    assert.equal(command({ type: 'RerollShop' }), null)
    assertInventory(state)
    return { state, player, command, view: snapshot().you }
  }

  const mirror = refresh(1979)
  const token = mirror.view.shop[1]!
  assert.equal(token.unitId, season3Units.TB_BaconShop_HP_105t.id)
  assert.equal(mirror.command({ type: 'BuyUnit', slot: 1, offerId: token.id }), '金币不足。')
  mirror.player.gold = 3
  assert.equal(mirror.command({ type: 'BuyUnit', slot: 1, offerId: token.id }), null)
  assert.equal(mirror.player.bench[0].copies, 0)
  assertInventory(mirror.state)

  assert.deepEqual(refresh(1980).view.shop.slice(-2).map(offer => offer?.unitId), Array(2).fill(season3Units.BG25_001.id))
  const repeats = refresh(1981).view.shop
  assert.equal(repeats.length, 7)
  assert.ok(repeats.every(offer => offer && offer.unitId === repeats[0]?.unitId))
  assert.ok(refresh(1974).view.shop.every(offer => offer && units[offer.unitId].tier > 1))
  assert.equal(refresh(1973).view.shop.filter(offer => offer?.golden).length, 1)
  assert.ok(refresh(1972).view.shop.every(offer => offer?.keywords?.includes('shield')))
  assert.ok(refresh(1982).view.shop.every(offer => offer?.attackBonus === 1 && offer.healthBonus === 1))
  assert.ok(!refresh(0).view.effects?.events.some(event => event.unitId === 'BG24_Reward_313'))
})

test('Putricide combines stats and a second component’s battlecry without tripling its creation', () => {
  const { state, player, command, snapshot, add } = fixture('BG25_HERO_100')
  const ally = add('BG25_001')
  const base = season3Units.BG26_RLK_833
  const extra = season3Units.BG_EX1_059
  assert.ok(undeadCreationOptions(1, 'primary').some(unit => unit.sourceId === 'BG_ICC_099'))
  assert.ok(undeadCreationOptions(1, 'primary', undefined, true).every(unit => unit.sourceId !== 'BG_ICC_099'))
  assert.ok(undeadCreationOptions(6, 'secondary', season3Units.BG25_009.id).every(unit =>
    !unit.keywords?.some(keyword => keyword === 'poisonous' || keyword === 'reborn')))
  gainUnit(state, player, base.id, 0)
  gainUnit(state, player, base.id, 0)
  player.gold = 10
  assert.equal(command({ type: 'UseHeroPower' }), null)
  const first = snapshot().you.choice!
  const primary = first.options.find(option => option.id === base.id) ?? first.options[0]
  assert.equal(command({ type: 'ChooseOption', choiceId: first.id, optionId: primary.id }), null)
  const second = snapshot().you.choice!
  assert.ok(second.options.some(option => option.id === extra.id))
  assert.equal(command({ type: 'ChooseOption', choiceId: second.id, optionId: extra.id }), null)
  assert.equal(player.bench.length, 3)
  const created = player.bench.at(-1)!
  assert.equal(created.unitId, season3Units.BG25_HERO_100pt.id)
  assert.deepEqual([created.attack, created.health], [units[primary.id].attack + extra.attack, units[primary.id].health + extra.health])
  assert.deepEqual(snapshot().you.benchPlayTargets?.[created.id]?.includes(ally.id), true)
  const [attack, health] = [ally.attack, ally.health]
  assert.equal(command({ type: 'PlayUnit', unitId: created.id, slot: 1, targetId: ally.id }), null)
  assert.deepEqual([ally.attack, ally.health], [health, attack])
  assertInventory(state)
})

test('new games finish through normal deadlines with valid snapshots and conserved inventory', () => {
  for (const seed of [0, 172, 173781, 66019]) {
    let state = createMatch(seed, 0)
    for (let phase = 0; state.phase !== 'finished' && phase < 60; phase += 1) {
      state = structuredClone(state)
      assert.ok(advanceMatch(state, state.deadline!))
      snapshotSchema.parse(snapshotFor(state, 0, state.deadline === null ? 0 : state.deadline - 1))
      assertInventory(state)
    }
    assert.equal(state.phase, 'finished')
  }
})
