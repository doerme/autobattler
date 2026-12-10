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

test('a fixed seed reproduces shields, damage and death summons', () => {
  const left = row(unit('silver-guard', 'guard'), unit('foundry-golem', 'golem'))
  const right = row({ ...unit('frost-stalker', 'hunter'), health: 4 })
  const first = simulateBattle(left, right, 0, 1, null, 1, 1, 172)
  assert.deepEqual(first, simulateBattle(left, right, 0, 1, null, 1, 1, 172))
  assert.deepEqual(first.events[0], { type: 'Attack', attackerId: 'guard', targetId: 'hunter' })
  assert.ok(first.events.some(event => event.type === 'ShieldBroken' && event.unitId === 'guard'))
  assert.ok(first.events.some(event => event.type === 'Summon' && event.unit.unitId === 'broken-golem'))
  assert.equal(left[0]?.health, 1)
  assert.deepEqual(left[0]?.keywords, ['taunt', 'shield'])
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
  const unitId = 'gear-scout'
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
