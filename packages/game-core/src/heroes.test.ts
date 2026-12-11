import assert from 'node:assert/strict'
import test from 'node:test'
import { economy, heroRoster, recruitUnits, units } from '@autobattler/content'
import type { HeroId } from '@autobattler/content'
import { BOARD_SIZE, HERO_OPTIONS_PER_SEAT, MAX_PLAYERS, snapshotSchema } from '@autobattler/protocol'
import type { Command, Keyword } from '@autobattler/protocol'
import { advanceMatch, applyCommand, createMatch as createGame, snapshotFor } from './index.ts'
import { shopSeed } from './random.ts'
import { endRecruitTurn, prepareRecruitTurn, recruitBot } from './recruit.ts'
import type { OwnedUnit } from './recruit.ts'
import { assertInventory, createRecruitFixture } from './test-support.ts'

const seats = Array.from({ length: MAX_PLAYERS }, (_, seat) => seat)
const createMatch = (seed: number, now: number, humanSeats?: readonly number[]) => createGame(seed, now, humanSeats, 'legacy')

function fixture(heroId: HeroId) {
  const state = createRecruitFixture(172, 0, seats)
  const player = state.players[0]
  player.heroId = heroId
  function add(unitId: string, slot?: number, keywords: Keyword[] = []) {
    const { attack, health } = units[unitId]
    const unit: OwnedUnit = { id: `test-${++state.nextId}`, unitId, attack, health, keywords, golden: false, copies: 0 }
    if (slot === undefined) player.bench.push(unit)
    else player.board[slot] = unit
    return unit
  }
  function offer(unitId: string, slot = 0) {
    const old = player.shop[slot]
    if (old) state.pool[old.unitId] += 1
    state.pool[unitId] -= 1
    const entry = { id: `test-${++state.nextId}`, unitId }
    player.shop[slot] = entry
    return entry
  }
  const command = (command: Command) => applyCommand(state, player.seat, command, state.deadline! - 1)
  const power = (targetId?: string) => command({ type: 'UseHeroPower', targetId })
  const buy = (unitId: string) => command({ type: 'BuyUnit', slot: 0, offerId: offer(unitId).id })
  return { state, player, add, offer, command, power, buy }
}

test('deterministic eight-seat draft offers three unique private heroes to every seat', () => {
  const state = createMatch(172, 0, seats)
  assert.equal(state.phase, 'heroSelect')
  assert.equal(state.deadline, 30_000)
  const offers = state.players.map(player => player.heroOffers!)
  assert.deepEqual(offers, createMatch(172, 10, seats).players.map(player => player.heroOffers))
  assert.notDeepEqual(offers, createMatch(173, 0, seats).players.map(player => player.heroOffers))
  assert.equal(new Set(offers.flat()).size, MAX_PLAYERS * HERO_OPTIONS_PER_SEAT)
  assert.equal(offers.flat().length, heroRoster.length)
  assert.equal(state.random, shopSeed(172))
  for (const seat of seats) {
    const snapshot = snapshotSchema.parse(snapshotFor(state, seat, 1))
    assert.deepEqual(snapshot.you.heroSelection?.offers, offers[seat])
    assert.equal(snapshot.you.heroSelection?.offers.length, HERO_OPTIONS_PER_SEAT)
    assert.equal(snapshot.you.shop.length, 0)
    assert.ok(snapshot.players.every(player => !player.heroLocked && !player.heroId))
    assert.ok(applyCommand(state, seat, { type: 'ChooseHero', heroId: offers[(seat + 1) % MAX_PLAYERS][0] }, 1))
  }
  assert.ok(applyCommand(state, 0, { type: 'Ready' }, 1))
  for (const seat of seats) {
    assert.equal(applyCommand(state, seat, { type: 'ChooseHero', heroId: offers[seat][2] }, seat + 10), null)
    if (seat < MAX_PLAYERS - 1) assert.equal(state.phase, 'heroSelect')
  }
  assert.equal(state.phase, 'recruit')
  assert.equal(state.deadline, 17 + economy.recruitMs)
  assert.equal(state.round, 1)
  assert.deepEqual(state.players.map(player => player.heroId), offers.map(options => options[2]))
  assert.ok(state.players.every(player => !player.heroOffers && player.shop.some(Boolean)))
  assert.equal(snapshotFor(state, 0, 18).you.heroSelection, undefined)
  assertInventory(state)
})

test('AI locks its first candidate and timeout fills only missing selections after cloning state', () => {
  const state = createMatch(13, 5, [0, 1])
  const offers = state.players.map(player => player.heroOffers!)
  assert.ok(state.players.slice(2).every(player => player.heroId === offers[player.seat][0]))
  assert.ok(applyCommand(state, 2, { type: 'ChooseHero', heroId: offers[2][1] }, 10))
  assert.equal(applyCommand(state, 0, { type: 'ChooseHero', heroId: offers[0][1] }, 10), null)
  assert.ok(applyCommand(state, 0, { type: 'ChooseHero', heroId: offers[0][2] }, 11))
  const loaded = structuredClone(state)
  const deadline = loaded.deadline!
  assert.ok(applyCommand(loaded, 1, { type: 'ChooseHero', heroId: offers[1][1] }, deadline))
  assert.equal(advanceMatch(loaded, deadline - 1), false)
  assert.equal(advanceMatch(loaded, deadline), true)
  assert.equal(loaded.phase, 'recruit')
  assert.deepEqual(loaded.players.map(player => player.heroId), offers.map((options, seat) => options[seat === 0 ? 1 : 0]))
  assert.equal(loaded.deadline, deadline + economy.recruitMs)
})

test('岩门镇长 starts with six additional health after the draft', () => {
  const state = createMatch(172, 0, seats)
  const mayor = state.players.find(player => player.heroOffers?.includes('stoneMayor'))!
  assert.equal(mayor.health, economy.startingHealth)
  assert.equal(applyCommand(state, mayor.seat, { type: 'ChooseHero', heroId: 'stoneMayor' }, 10), null)
  assert.equal(advanceMatch(state, state.deadline!), true)
  assert.equal(mayor.health, economy.startingHealth + 6)
})

test('锻炉监工 needs a valid mechanical target, charges once, and resets for the next turn', () => {
  const { state, player, add, power } = fixture('forgeForeman')
  const mech = add('BGS_027', 0)
  const wrong = add('EX1_509', 1)
  const before = structuredClone(state)
  assert.ok(power(wrong.id))
  assert.deepEqual(state, before)
  assert.deepEqual(snapshotFor(state, 0, 5).you.heroPower, { used: false, canUse: true, targetIds: [mech.id] })
  assert.equal(power(mech.id), null)
  assert.equal(mech.attack, units[mech.unitId].attack + 2)
  assert.equal(mech.health, units[mech.unitId].health + 1)
  assert.equal(player.gold, 2)
  assert.ok(power(mech.id))
  assert.equal(player.gold, 2)
  state.round += 1
  prepareRecruitTurn(state, player)
  assert.equal(snapshotFor(state, 0, 5).you.heroPower?.used, false)
  player.gold = 0
  assert.ok(power(mech.id))
  assert.equal(player.heroPowerUsed, undefined)
})

test('苔径猎手 and 浅湾调度官 buff only matching neighbors across gaps', () => {
  const beastGame = fixture('mossTracker')
  const beast = beastGame.add('CFM_315', 3)
  const left = beastGame.add('EX1_531', 0)
  const other = beastGame.add('BGS_027', 4)
  const blocked = beastGame.add('CFM_315', 5)
  assert.equal(beastGame.power(beast.id), null)
  assert.deepEqual([beast.attack, beast.health], [units[beast.unitId].attack + 1, units[beast.unitId].health + 2])
  assert.equal(left.health, units[left.unitId].health + 1)
  assert.equal(other.health, units[other.unitId].health)
  assert.equal(blocked.health, units[blocked.unitId].health)

  const fishGame = fixture('shoalDispatcher')
  const fish = fishGame.add('EX1_509', 1)
  const neighbor = fishGame.add('EX1_506', 4)
  assert.equal(fishGame.power(fish.id), null)
  assert.deepEqual([fish.attack, fish.health], [units[fish.unitId].attack + 1, units[fish.unitId].health + 1])
  assert.equal(neighbor.attack, units[neighbor.unitId].attack + 1)
})

test('灰契法师 adds health only to the rightmost deployed demon', () => {
  for (const rightmost of [false, true]) {
    const { add, power } = fixture('ashBinder')
    const demon = add('YOD_026', 1)
    if (!rightmost) add('BGS_027', 4)
    assert.equal(power(demon.id), null)
    assert.deepEqual([demon.attack, demon.health], [units[demon.unitId].attack + 3, units[demon.unitId].health + Number(rightmost)])
  }
})

test('白塔卫士 and 织盾师 enforce keyword and tier restrictions', () => {
  const tower = fixture('towerGuard')
  const taunt = tower.add('LOOT_013', 2, ['taunt'])
  const recruit = tower.add('EX1_509', 1)
  assert.ok(tower.power(taunt.id))
  assert.equal(tower.power(recruit.id), null)
  assert.deepEqual(recruit.keywords, ['taunt'])
  assert.equal(recruit.health, units[recruit.unitId].health + 2)

  const shield = fixture('shieldWeaver')
  const protectedUnit = shield.add('ICC_038', 0, ['shield'])
  const highTier = shield.add(recruitUnits.find(unit => unit.tier > 2)!.id, 2)
  const lowTier = shield.add('BGS_027', 1)
  assert.ok(shield.power(protectedUnit.id))
  assert.ok(shield.power(highTier.id))
  assert.equal(shield.power(lowTier.id), null)
  assert.deepEqual(lowTier.keywords, ['shield'])
  assert.equal(shield.player.gold, 1)
})

test('星轨铸师 buffs a same-tier offer and the bonus survives purchase', () => {
  const { player, offer, power, command, state } = fixture('starSmith')
  player.tier = 2
  const low = offer('BGS_027', 1)
  const same = offer('BGS_028')
  player.gold = 4
  assert.ok(power(low.id))
  assert.equal(power(same.id), null)
  assert.equal(command({ type: 'BuyUnit', slot: 0, offerId: same.id }), null)
  assert.deepEqual([player.bench[0].attack, player.bench[0].health], [units[same.unitId].attack + 2, units[same.unitId].health + 2])
  assertInventory(state)
})

test('货栈经纪 buys for two gold, rejects full benches, and preserves its bonus through a triple', () => {
  const { add, offer, player, power, state } = fixture('warehouseBroker')
  const chosen = offer('BGS_027')
  for (let i = 0; i < BOARD_SIZE; i += 1) add('CFM_315')
  assert.ok(power(chosen.id))
  assert.equal(player.gold, 3)
  player.bench[0].unitId = chosen.unitId
  const duplicate = add(chosen.unitId, 1)
  for (const unit of [player.bench[0], duplicate]) {
    unit.attack = units[chosen.unitId].attack
    unit.health = units[chosen.unitId].health
  }
  assert.equal(power(chosen.id), null)
  const golden = player.bench.find(unit => unit.golden)!
  assert.equal(golden.health, units[chosen.unitId].health * 2 + 1)
  assert.equal(player.gold, 1)
  assertInventory(state)
})

test('雾路向导 refreshes the shop and buffs its new leftmost offer', () => {
  const { state, player, power } = fixture('fogGuide')
  const old = player.shop.map(offer => offer?.id)
  player.frozen = true
  assert.ok(power(old[0]))
  assert.equal(power(), null)
  assert.equal(player.gold, 2)
  assert.equal(player.frozen, false)
  assert.ok(player.shop.every(offer => !old.includes(offer?.id)))
  assert.equal(player.shop[0]?.attackBonus, 1)
  assert.equal(player.shop[0]?.healthBonus, 2)
  assertInventory(state)
})

test('铜秤估价师 uses ordinary sale rules and gives one more gold', () => {
  const { state, player, power, buy } = fixture('copperAppraiser')
  assert.equal(buy('BGS_027'), null)
  const unit = player.bench[0]
  assert.equal(power(unit.id), null)
  assert.equal(player.gold, economy.sell + 1)
  assert.equal(player.bench.length, 0)
  assertInventory(state)
})

test('三巷掌柜 pays one to reduce the current upgrade and is unavailable at cost one', () => {
  const { player, power } = fixture('alleyKeeper')
  player.upgradeCost = 1
  assert.ok(power())
  player.upgradeCost = 2
  assert.equal(power(), null)
  assert.equal(player.upgradeCost, 0)
  assert.equal(player.gold, 2)
})

test('旧井寻宝人 draws from the shared pool at the current tier when it can receive the unit', () => {
  const { add, state, player, power } = fixture('wellProspector')
  player.tier = 2
  for (let i = 0; i < BOARD_SIZE; i += 1) add('CFM_315')
  const before = structuredClone(state)
  assert.ok(power())
  assert.deepEqual(state, before)
  player.bench.pop()
  assert.equal(power(), null)
  assert.equal(player.gold, 1)
  assert.equal(units[player.bench.at(-1)!.unitId].tier, 2)
  assertInventory(state)
})

test('余烬会计 and 拾火匠 add gold at the next recruit start only when eligible', () => {
  const saver = fixture('emberAccountant')
  saver.state.round = 2
  saver.player.gold = 1
  prepareRecruitTurn(saver.state, saver.player)
  assert.equal(saver.player.gold, 4)
  saver.player.gold = 2
  prepareRecruitTurn(saver.state, saver.player)
  assert.equal(saver.player.gold, 5)

  const salvager = fixture('sparkSalvager')
  salvager.state.round = 2
  for (const won of [true, false]) {
    salvager.player.lastCombat = { won, opponent: [] }
    prepareRecruitTurn(salvager.state, salvager.player)
    assert.equal(salvager.player.gold, won ? 4 : 5)
  }
})

test('钟楼工头 buffs the existing offers when the tavern upgrades', () => {
  const { player, command } = fixture('bellOverseer')
  player.gold = player.upgradeCost!
  assert.equal(command({ type: 'UpgradeTavern' }), null)
  assert.equal(player.gold, 0)
  assert.equal(player.tier, 2)
  assert.ok(player.shop.every(offer => offer?.healthBonus === 2))
})

test('绿炉学徒 counts successful purchases across turns and applies the fourth bonus before triple resolution', () => {
  const { state, buy, player } = fixture('greenApprentice')
  const unitId = 'BGS_027'
  player.gold = 9
  assert.equal(buy('EX1_509'), null)
  assert.equal(buy(unitId), null)
  assert.equal(buy(unitId), null)
  assert.ok(buy(unitId))
  state.round = 2
  prepareRecruitTurn(state, player)
  assert.equal(buy(unitId), null)
  const golden = player.bench.find(unit => unit.golden)!
  assert.deepEqual([golden.attack, golden.health], [units[unitId].attack * 2 + 2, units[unitId].health * 2 + 1])
  assertInventory(state)
})

test('粮仓主计 pays its bonus only for the second successful sale in the turn', () => {
  const { add, command, player } = fixture('granaryClerk')
  assert.ok(command({ type: 'SellUnit', unitId: 'stale' }))
  const initial = player.gold
  for (const gain of [1, 2, 1]) {
    const before = player.gold
    const item = add('BGS_027')
    assert.equal(command({ type: 'SellUnit', unitId: item.id }), null)
    assert.equal(player.gold - before, gain)
  }
  assert.equal(player.gold, initial + 4)
})

test('霜画匠 keeps buffing only the leftmost offer held through freezes', () => {
  const { player, state, command } = fixture('frostPainter')
  const original = player.shop.map(offer => offer?.id)
  assert.equal(command({ type: 'SetShopFrozen', frozen: true }), null)
  assert.equal(advanceMatch(state, state.deadline!), true)
  assert.equal(advanceMatch(state, state.deadline!), true)
  assert.deepEqual(player.shop.map(offer => offer?.id), original)
  assert.equal(player.shop[0]?.attackBonus, 2)
  assert.equal(player.shop[0]?.healthBonus, 1)
  assert.equal(player.shop[1]?.attackBonus, undefined)
  assertInventory(state)
})

test('筑垒官 and 薄暮驯灵人 apply their formation bonuses only at valid thresholds', () => {
  const warden = fixture('rampartWarden')
  const left = warden.add('BGS_039', 1, ['taunt'])
  endRecruitTurn(warden.state, warden.player)
  assert.equal(left.health, units[left.unitId].health)
  const other = warden.add('ICC_038', 3, ['taunt'])
  endRecruitTurn(warden.state, warden.player)
  assert.equal(left.health, units[left.unitId].health + 2)
  assert.equal(other.health, units[other.unitId].health)

  const tamer = fixture('duskTamer')
  const murloc = tamer.add('EX1_509', 0)
  const mech = tamer.add('BGS_027', 2)
  const neutral = tamer.add('ICC_038', 6)
  endRecruitTurn(tamer.state, tamer.player)
  assert.equal(murloc.attack, units[murloc.unitId].attack)
  tamer.add('CFM_315', 3)
  endRecruitTurn(tamer.state, tamer.player)
  for (const end of [murloc, neutral]) {
    assert.deepEqual([end.attack, end.health], [units[end.unitId].attack + 1, units[end.unitId].health + 1])
  }
  assert.equal(mech.attack, units[mech.unitId].attack)
})

test('龙迹抄录员 buffs the first dragon bought in each recruit phase', () => {
  const { player, state, buy } = fixture('dragonScribe')
  player.gold = 9
  assert.equal(buy('BGS_027'), null)
  assert.equal(buy('BGS_019'), null)
  assert.equal(buy('BGS_039'), null)
  const first = player.bench[1]
  const second = player.bench[2]
  assert.deepEqual([first.attack, first.health], [units[first.unitId].attack + 1, units[first.unitId].health + 2])
  assert.equal(second.health, units[second.unitId].health)
  state.round = 2
  prepareRecruitTurn(state, player)
  assert.equal(buy('BGS_019'), null)
  assert.equal(player.bench.at(-1)?.health, units.BGS_019.health + 2)
})

test('双环铸师 adds stats to the golden result without consuming extra copies', () => {
  const { player, state, buy } = fixture('twinRingSmith')
  player.gold = 9
  for (let i = 0; i < 3; i += 1) assert.equal(buy('BGS_027'), null)
  const [golden] = player.bench
  assert.equal(golden.golden, true)
  assert.deepEqual([golden.attack, golden.health], [units.BGS_027.attack * 2 + 1, units.BGS_027.health * 2 + 2])
  assertInventory(state)
})

test('雨塔巡商 refunds only the first refresh with an empty slot each turn', () => {
  const { player, state, buy, command } = fixture('rainMerchant')
  player.gold = 12
  assert.equal(command({ type: 'RerollShop' }), null)
  assert.equal(player.gold, 11)
  assert.equal(buy('BGS_027'), null)
  assert.equal(command({ type: 'RerollShop' }), null)
  assert.equal(player.gold, 8)
  assert.equal(buy('CFM_315'), null)
  assert.equal(command({ type: 'RerollShop' }), null)
  assert.equal(player.gold, 4)
  assertInventory(state)
})

test('AI uses the same hero skill and full hero matches preserve the shared pool', () => {
  const { add, player, state } = fixture('forgeForeman')
  player.kind = 'ai'
  player.gold = 1
  const unit = add('BGS_027', 0)
  recruitBot(state, player)
  assert.equal(unit.attack, units[unit.unitId].attack + 2)
  assert.equal(player.heroPowerUsed, true)
  assert.equal(player.gold, 0)

  for (const seed of [3, 99, 172]) {
    const match = createMatch(seed, 0)
    while (match.deadline !== null) assert.ok(advanceMatch(match, match.deadline))
    assert.equal(match.phase, 'finished')
    assert.equal(new Set(match.players.map(seat => seat.heroId)).size, MAX_PLAYERS)
    assertInventory(match)
  }
})
