import assert from 'node:assert/strict'
import test from 'node:test'
import { economy, recruitUnits, units } from '@autobattler/content'
import { BOARD_SIZE, snapshotSchema } from '@autobattler/protocol'
import type { UnitView } from '@autobattler/protocol'
import { advanceMatch, applyCommand, createMatch, simulateBattle, snapshotFor } from './index.ts'
import type { MatchState } from './index.ts'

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

test('training rounds finish with unique rankings and preserve total shop inventory', () => {
  for (const seed of [1, 13, 23, 77, 195]) {
    const match = createMatch(seed, 0)
    for (let phase = 0; phase < economy.maxRounds * 2 && match.phase !== 'finished'; phase += 1) {
      assert.ok(advanceMatch(match, match.deadline!))
      assertInventory(match)
      snapshotSchema.parse(snapshotFor(match, 0, 1))
    }
    assert.equal(match.phase, 'finished')
    assert.deepEqual(match.players.map(player => player.rank).sort(), [1, 2, 3, 4])
  }
})
