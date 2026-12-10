import assert from 'node:assert/strict'
import test from 'node:test'
import { economy, recruitUnits, units } from '@autobattler/content'
import { BOARD_SIZE, HOST_SEAT, LEGACY_PLAYER_COUNT, MAX_PLAYERS, snapshotSchema } from '@autobattler/protocol'
import type { UnitView } from '@autobattler/protocol'
import { advanceMatch, applyCommand, battleFor, createMatch, simulateBattle, snapshotFor } from './index.ts'
import type { MatchState } from './index.ts'
import { battleSeed } from './random.ts'

const allSeats = Array.from({ length: MAX_PLAYERS }, (_, seat) => seat)

function unit(unitId: string, id: string): UnitView {
  const data = units[unitId]
  return { id, unitId, attack: data.attack, health: data.health, golden: false, keywords: data.keywords ?? [] }
}

function row(...crew: UnitView[]): (UnitView | null)[] {
  return [...crew, ...Array<null>(BOARD_SIZE - crew.length).fill(null)]
}

function assertInventory(state: MatchState) {
  for (const unit of recruitUnits) {
    let count = state.pool[unit.id]
    assert.ok(count >= 0)
    for (const player of state.players) {
      count += player.shop.filter(offer => offer?.unitId === unit.id).length
      for (const held of [...player.bench, ...player.board]) if (held?.unitId === unit.id) count += held.copies
    }
    assert.equal(count, economy.copies[unit.tier - 1], unit.id)
  }
}

test('a fixed seed reproduces shields and damage', () => {
  const left = row(unit('ICC_038', 'guard'), unit('EX1_556', 'golem'))
  const right = row({ ...unit('EX1_534', 'hunter'), health: 4 })
  const first = simulateBattle(left, right, 0, 1, null, 1, 1, 172)
  assert.deepEqual(first, simulateBattle(left, right, 0, 1, null, 1, 1, 172))
  assert.deepEqual(first.events[0], { type: 'Attack', attackerId: 'guard', targetId: 'hunter' })
  assert.ok(first.events.some(event => event.type === 'ShieldBroken' && event.unitId === 'guard'))
  assert.ok(first.events.some(event => event.type === 'Damage' && event.unitId === 'hunter'))
  assert.equal(left[0]?.health, 1)
  assert.deepEqual(new Set(left[0]?.keywords), new Set(['taunt', 'shield']))
})

test('freezing preserves offers and stale offer IDs cannot purchase a replacement', () => {
  const match = createMatch(172, 0)
  const shop = structuredClone(match.players[0].shop)
  assert.equal(applyCommand(match, 0, { type: 'SetShopFrozen', frozen: true }, 1), null)
  assert.ok(advanceMatch(match, match.deadline!))
  assert.ok(advanceMatch(match, match.deadline!))
  assert.deepEqual(match.players[0].shop, shop)
  assert.equal(match.players[0].frozen, false)
  assert.equal(applyCommand(match, 0, { type: 'RerollShop' }, match.deadline! - 1), null)
  const gold = match.players[0].gold
  assert.equal(applyCommand(match, 0, { type: 'BuyUnit', slot: 0, offerId: shop[0]!.id }, match.deadline! - 1), '该商店位置已更新。')
  assert.equal(match.players[0].gold, gold)
  assertInventory(match)
})

test('three copies merge and selling the golden unit returns all three to the pool', () => {
  const match = createMatch(13, 0)
  const player = match.players[0]
  for (const offer of player.shop) if (offer) match.pool[offer.unitId] += 1
  const unitId = 'BGS_027'
  player.shop = Array.from({ length: 3 }, (_, i) => ({ id: `fixture-${i}`, unitId }))
  match.pool[unitId] -= 3
  player.gold = 9
  for (let i = 0; i < 3; i += 1) {
    assert.equal(applyCommand(match, 0, { type: 'BuyUnit', slot: i, offerId: `fixture-${i}` }, 1), null)
  }
  assert.equal(player.bench.length, 1)
  const [golden] = player.bench
  assert.ok(golden.golden)
  assert.equal(golden.copies, 3)
  assert.equal(golden.health, 4)
  assertInventory(match)
  assert.equal(applyCommand(match, 0, { type: 'SellUnit', unitId: golden.id }, 2), null)
  assertInventory(match)
})

test('upgrading and refreshing the tavern unlocks tier five and six offers', () => {
  const match = createMatch(172, 0)
  const player = match.players[0]
  for (let tier = 2; tier <= 6; tier += 1) {
    player.gold = economy.goldCap
    assert.equal(applyCommand(match, 0, { type: 'UpgradeTavern' }, 1), null)
    assert.equal(player.tier, tier)

    let offeredAtCurrentTier = false
    for (let refresh = 0; refresh < 20 && !offeredAtCurrentTier; refresh += 1) {
      player.gold = economy.goldCap
      assert.equal(applyCommand(match, 0, { type: 'RerollShop' }, 1), null)
      const shop = snapshotSchema.parse(snapshotFor(match, 0, 1)).you.shop
      assert.equal(shop.length, economy.shopSize[tier - 1])
      const offerTiers = shop.flatMap(offer => offer ? [units[offer.unitId].tier] : [])
      assert.ok(offerTiers.every(offerTier => offerTier <= tier))
      offeredAtCurrentTier = offerTiers.includes(tier)
    }
    assert.ok(offeredAtCurrentTier, `No tier ${tier} offer appeared`)
  }
  assert.equal(player.upgradeCost, null)
  const slot = player.shop.findIndex(offer => offer && units[offer.unitId].tier === 6)
  const offer = player.shop[slot]!
  assert.equal(applyCommand(match, 0, { type: 'BuyUnit', slot, offerId: offer.id }, 1), null)
  assert.equal(player.bench[0].unitId, offer.unitId)
  assertInventory(match)
})

test('real players ready independently and only bots recruit automatically', () => {
  const guestSeat = MAX_PLAYERS - 1
  const match = createMatch(172, 0, [HOST_SEAT, guestSeat])
  const initial = snapshotSchema.parse(snapshotFor(match, guestSeat, 0))
  assert.equal(initial.phase, 'recruit')
  assert.equal(initial.players.length, MAX_PLAYERS)
  assert.deepEqual(initial.players.filter(player => player.kind === 'human').map(player => [player.seat, player.name]),
    [[HOST_SEAT, '房主'], [guestSeat, `玩家 ${guestSeat + 1}`]])
  assert.ok(initial.players.every(player => !player.ready))

  assert.ok(applyCommand(match, 1, { type: 'Ready' }, 1))
  assert.equal(applyCommand(match, HOST_SEAT, { type: 'Ready' }, 1), null)
  const pending = snapshotFor(match, guestSeat, 1)
  assert.equal(pending.phase, 'recruit')
  assert.equal(pending.phaseId, initial.phaseId)
  assert.equal(pending.deadline, initial.deadline)
  assert.ok(pending.players[HOST_SEAT].ready)
  assert.equal(pending.players[guestSeat].ready, false)
  assert.ok(applyCommand(match, HOST_SEAT, { type: 'SetShopFrozen', frozen: true }, 2))
  assert.equal(applyCommand(match, guestSeat, { type: 'SetShopFrozen', frozen: true }, 2), null)
  assert.equal(match.players[HOST_SEAT].frozen, false)

  assert.equal(applyCommand(match, guestSeat, { type: 'Ready' }, 3), null)
  const combat = snapshotFor(match, guestSeat, 3)
  assert.equal(combat.phase, 'combat')
  assert.equal(combat.battleStartedAt, 3)
  assert.deepEqual(combat.you.shop, initial.you.shop)
  assert.equal(combat.you.gold, economy.startingGold)
  assert.ok(match.players[1].board.some(unit => unit !== null))
  assert.ok(advanceMatch(match, match.deadline!))
  assert.equal(match.phase, 'recruit')
  assert.ok(match.players.every(player => !player.ready))
  assert.equal(applyCommand(match, HOST_SEAT, { type: 'SetShopFrozen', frozen: true }, match.deadline! - 1), null)
})

test('the recruit deadline starts combat with an unready human', () => {
  const match = createMatch(172, 0, [HOST_SEAT, 1])
  const deadline = match.deadline!
  assert.equal(applyCommand(match, HOST_SEAT, { type: 'Ready' }, deadline - 1), null)
  assert.equal(advanceMatch(match, deadline - 1), false)
  assert.ok(applyCommand(match, 1, { type: 'Ready' }, deadline))
  assert.ok(advanceMatch(match, deadline))
  assert.equal(match.phase, 'combat')
  assert.equal(match.battleStartedAt, deadline)
  assert.equal(match.players[1].ready, false)
})

test('the eliminated host can start combat once only bots remain', () => {
  const guestSeat = 2
  const match = createMatch(172, 0, [HOST_SEAT, guestSeat])
  const host = match.players[HOST_SEAT]
  const guest = match.players[guestSeat]
  host.health = 1
  host.board[0] = { ...unit('BGS_027', 'host'), copies: 0 }
  match.players[1].board[0] = { ...unit('BGS_027', 'bot'), attack: 100, health: 100, copies: 0 }

  assert.ok(advanceMatch(match, match.deadline!))
  assert.ok(advanceMatch(match, match.deadline!))
  assert.equal(host.rank, MAX_PLAYERS)
  assert.equal(guest.rank, null)
  assert.ok(applyCommand(match, HOST_SEAT, { type: 'Ready' }, match.deadline! - 1))
  assert.equal(match.phase, 'recruit')

  guest.health = 1
  assert.equal(applyCommand(match, guestSeat, { type: 'Ready' }, match.deadline! - 1), null)
  assert.equal(match.phase, 'combat')
  assert.ok(advanceMatch(match, match.deadline!))
  assert.ok(guest.rank !== null)
  assert.ok(applyCommand(match, guestSeat, { type: 'Ready' }, match.deadline! - 1))
  assert.equal(applyCommand(match, HOST_SEAT, { type: 'Ready' }, match.deadline! - 1), null)
  assert.equal(match.phase, 'combat')
  assert.equal(host.ready, false)
})

test('eight active players meet every opponent once in seven rounds', () => {
  const match = createMatch(172, 0, allSeats)
  const opponents = allSeats.map(() => new Set<number>())
  for (let round = 1; round < MAX_PLAYERS; round += 1) {
    assert.equal(match.round, round)
    assert.ok(advanceMatch(match, match.deadline!))
    assert.equal(match.battles.length, MAX_PLAYERS / 2)
    const seats = match.battles.flatMap(battle => [battle.leftSeat, battle.rightSeat]).sort((a, b) => a - b)
    assert.deepEqual(seats, allSeats)
    for (const battle of match.battles) {
      const { leftSeat, rightSeat, ghostSeat } = battle
      assert.equal(ghostSeat, null)
      assert.equal(opponents[leftSeat].has(rightSeat), false)
      opponents[leftSeat].add(rightSeat)
      opponents[rightSeat].add(leftSeat)
      for (const seat of [leftSeat, rightSeat]) {
        assert.equal(battleFor(match.battles, seat), battle)
        assert.equal(snapshotFor(match, seat, match.battleStartedAt!).battle, battle)
      }
    }
    assert.ok(advanceMatch(match, match.deadline!))
  }
  assert.ok(opponents.every(seats => seats.size === MAX_PLAYERS - 1))
  const seeds = allSeats.flatMap(left =>
    allSeats.slice(left + 1).map(right => battleSeed(match.seed, 1, left, right, MAX_PLAYERS)))
  assert.equal(new Set(seeds).size, seeds.length)
})

test('seven survivors rotate through combat against the latest eliminated board', () => {
  const match = createMatch(172, 0, allSeats)
  const defeatedSeat = MAX_PLAYERS - 1
  const defeated = match.players[defeatedSeat]
  const ghostUnit = unit('BGS_027', 'ghost')
  const survivors = match.players.slice(0, -1)
  for (const player of survivors) {
    player.board[0] = { ...unit('BGS_027', `fighter-${player.seat}`), attack: 100, health: 100, copies: 0 }
  }
  defeated.board[0] = { ...ghostUnit, copies: 0 }
  defeated.health = 1
  assert.ok(advanceMatch(match, match.deadline!))
  assert.ok(advanceMatch(match, match.deadline!))
  assert.equal(defeated.rank, MAX_PLAYERS)
  assert.deepEqual(match.ghost?.board, row(ghostUnit))
  for (const player of survivors) player.board[0] = null

  const survivorSeats = survivors.map(player => player.seat)
  const ghostOpponents: number[] = []
  for (let round = 0; round < survivors.length; round += 1) {
    assert.ok(advanceMatch(match, match.deadline!))
    assert.equal(match.battles.length, MAX_PLAYERS / 2)
    const ghosts = match.battles.filter(battle => battle.ghostSeat !== null)
    assert.equal(ghosts.length, 1)
    const [ghostBattle] = ghosts
    assert.equal(ghostBattle.ghostSeat, defeatedSeat)
    assert.equal(ghostBattle.rightSeat, defeatedSeat)
    assert.deepEqual(ghostBattle.right, row(ghostUnit))
    ghostOpponents.push(ghostBattle.leftSeat)
    const fighting = match.battles.flatMap(battle => battle.ghostSeat === null
      ? [battle.leftSeat, battle.rightSeat] : [battle.leftSeat]).sort((a, b) => a - b)
    assert.deepEqual(fighting, survivorSeats)
    const target = match.players[ghostBattle.leftSeat]
    const health = target.health
    assert.equal(ghostBattle.winner, 'right')
    assert.ok(advanceMatch(match, match.deadline!))
    assert.equal(target.health, health - ghostBattle.playerDamage)
  }
  assert.deepEqual(ghostOpponents.sort((a, b) => a - b), survivorSeats)
})

test('migrated four-seat matches keep the original battle order and random streams', () => {
  const match = createMatch(172, 0, allSeats)
  for (const player of match.players.splice(LEGACY_PLAYER_COUNT)) {
    for (const offer of player.shop) if (offer) match.pool[offer.unitId] += 1
  }
  const boards = match.players.map(({ seat }) => row(unit('ICC_038', `${seat}-0`), unit('EX1_556', `${seat}-1`)))
  for (const player of match.players) {
    player.board = boards[player.seat].map(unit => unit && { ...unit, copies: 0 })
  }
  const rounds = [
    [[0, 1, 3516837703], [2, 3, 1137475329]],
    [[0, 2, 1259352649], [1, 3, 46770854]],
    [[0, 3, 1173733643], [1, 2, 3430155140]],
  ]
  for (const pairs of rounds) {
    assert.ok(advanceMatch(match, match.deadline!))
    assert.deepEqual(match.battles, pairs.map(([left, right, seed]) =>
      simulateBattle(boards[left], boards[right], left, right, null, 1, 1, seed)))
    assert.equal(snapshotSchema.parse(snapshotFor(match, HOST_SEAT, match.battleStartedAt!)).players.length, LEGACY_PLAYER_COUNT)
    assert.ok(advanceMatch(match, match.deadline!))
    assertInventory(match)
  }
})

test('battle views prefer a seat’s live combat and fall back for spectators', () => {
  const left = row(unit('EX1_556', 'golem'))
  const right = row()
  const ghost = simulateBattle(left, right, 0, 1, 1, 1, 1, 0)
  const first = simulateBattle(left, right, 2, 3, null, 1, 1, 0)
  const battles = [first, ghost] as const
  assert.equal(battleFor(battles, 0), ghost)
  assert.equal(battleFor(battles, 1), first)
  assert.equal(battleFor(battles, MAX_PLAYERS - 1), first)
  assert.equal(battleFor([], HOST_SEAT), null)
})

test('eight-seat training rounds finish with unique ranks and preserve total shop inventory', () => {
  for (const seed of [1, 13, 23, 77, 195]) {
    const match = createMatch(seed, 0)
    for (let phase = 0; phase < economy.maxRounds * 2 && match.phase !== 'finished'; phase += 1) {
      assert.ok(advanceMatch(match, match.deadline!))
      assertInventory(match)
      snapshotSchema.parse(snapshotFor(match, 0, 1))
    }
    assert.equal(match.phase, 'finished')
    assert.deepEqual(match.players.map(player => player.rank).sort(), allSeats.map(seat => seat + 1))
  }
})
