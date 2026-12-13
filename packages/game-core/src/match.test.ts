import assert from 'node:assert/strict'
import test from 'node:test'
import { economy, getContent, minionRaces, units } from '@autobattler/content'
import { MAX_PLAYERS, snapshotSchema } from '@autobattler/protocol'
import { advanceMatch, applyCommand, createMatch, snapshotFor } from './index.ts'

test('the original catalog preserves the full roster and every crew belongs to the new namespace', () => {
  const { recruits, heroes, buddies, tokens, spells, quests, rewards } = getContent()
  assert.deepEqual([recruits.length, heroes.length, buddies.length, tokens.length, spells.length, quests.length, rewards.length],
    [192, 92, 92, 67, 97, 14, 32])
  assert.equal(tokens.filter(unit => unit.attachment).length, 2)
  for (const race of minionRaces) assert.equal(recruits.filter(unit => unit.race === race && !unit.races).length, 16)
  assert.equal(recruits.filter(unit => unit.race === 'NONE').length, 20)
  assert.equal(recruits.filter(unit => unit.races?.length === 2).length, 12)
  assert.ok(Object.keys(units).every(id => id.startsWith('harbor-')))
})

test('eight crews each meet seven distinct opponents and finish in score order', () => {
  for (const seed of [0, 17, 369]) {
    const state = createMatch(seed, 100, [])
    const seen = new Set<string>()
    for (let round = 1; round <= economy.maxRounds; round += 1) {
      assert.equal(state.phase, 'recruit')
      assert.equal(state.round, round)
      assert.ok(advanceMatch(state, state.deadline!))
      assert.equal(state.phase, 'combat')
      assert.equal(state.battles.length, MAX_PLAYERS / 2)
      for (const { leftSeat, rightSeat } of state.battles) {
        const pairing = [leftSeat, rightSeat].sort().join(':')
        assert.ok(!seen.has(pairing))
        seen.add(pairing)
      }
      const restored = structuredClone(state)
      assert.equal(advanceMatch(state, state.deadline!), true)
      assert.equal(advanceMatch(restored, restored.deadline!), true)
      assert.deepEqual(restored, state)
      for (const player of state.players) {
        assert.ok(player.lastVoyage)
        assert.ok(player.health >= 4)
        snapshotSchema.parse(snapshotFor(state, player.seat, 100))
      }
    }
    assert.equal(state.phase, 'finished')
    assert.equal(seen.size, 28)
    const standings = state.players.toSorted((a, b) => a.rank! - b.rank!)
    assert.deepEqual(standings.map(player => player.rank), [1, 2, 3, 4, 5, 6, 7, 8])
    assert.deepEqual(standings.map(player => player.score), standings.map(player => player.score).sort((a, b) => b - a))
  }
})

test('an escort scores only if the required rear berths survive the fight', () => {
  const state = createMatch(1, 0)
  const host = state.players[0]
  assert.equal(applyCommand(state, 0, { type: 'ChooseHero', heroId: host.heroOffers![0] }, 0), null)
  const choice = snapshotFor(state, 0, 1).you.choice!
  assert.equal(applyCommand(state, 0, { type: 'ChooseOption', choiceId: choice.id, optionId: choice.options[1].id }, 1), null)
  const offer = host.shop[0]!
  assert.equal(applyCommand(state, 0, { type: 'BuyAndPlayUnit', slot: 0, offerId: offer.id, playSlot: 6 }, 2), null)
  host.board[6]!.attack = 100
  host.board[6]!.health = 100
  assert.equal(applyCommand(state, 0, { type: 'Ready' }, 3), null)
  const incomplete = structuredClone(state)
  incomplete.survivors[0][0].slot = 4
  advanceMatch(state, state.deadline!)
  advanceMatch(incomplete, incomplete.deadline!)
  assert.equal(incomplete.players[0].lastVoyage?.completed, false)
  assert.equal(host.lastVoyage?.completed, true)
  assert.equal(host.completed, 1)
  assert.equal(host.tier, 2)
  assert.equal(host.score, host.lastVoyage!.delivered + 3)
  assert.equal(state.phase, 'recruit')
  assert.equal(host.shop.length, 0)
})

test('a timed round assigns a contract before resolving a disconnected human', () => {
  const state = createMatch(52, 0, [0, 1])
  assert.ok(advanceMatch(state, state.deadline!))
  assert.ok(advanceMatch(state, state.deadline!))
  assert.equal(state.phase, 'combat')
  assert.ok(state.players.every(player => player.contractId))
  assert.ok(advanceMatch(state, state.deadline!))
  assert.ok(state.players.every(player => player.lastVoyage?.round === 1))
})
