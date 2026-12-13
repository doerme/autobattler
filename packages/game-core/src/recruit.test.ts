import assert from 'node:assert/strict'
import test from 'node:test'
import { economy, recruitUnits, tacticCards } from '@autobattler/content'
import { HAND_SIZE } from '@autobattler/protocol'
import { applyCommand, createMatch, snapshotFor } from './index.ts'

function draft() {
  const state = createMatch(7, 0)
  const player = state.players[0]
  assert.equal(applyCommand(state, 0, { type: 'ChooseHero', heroId: player.heroOffers![0] }, 0), null)
  return { state, player }
}

test('contract choice locks once and generates cargo and tactic packages', () => {
  const { state, player } = draft()
  const choice = snapshotFor(state, 0, 0).you.choice!
  assert.equal(player.shop.length, 0)
  assert.ok(applyCommand(state, 0, { type: 'Ready' }, 0))
  assert.ok(applyCommand(state, 0, { type: 'ChooseOption', choiceId: 'stale', optionId: choice.options[0].id }, 0))
  assert.equal(applyCommand(state, 0, { type: 'ChooseOption', choiceId: choice.id, optionId: choice.options[0].id }, 0), null)
  assert.ok(applyCommand(state, 0, { type: 'ChooseOption', choiceId: choice.id, optionId: choice.options[1].id }, 0))
  assert.equal(player.shop.length, economy.shopSize)
  const cargoOffer = player.shop[0]!
  const tacticOffer = player.shop[1]!
  assert.equal(player.gold, economy.startingGold)
  assert.equal(applyCommand(state, 0, { type: 'BuyAndPlayUnit', slot: 0, offerId: cargoOffer.id, playSlot: 0 }, 1), null)
  assert.equal(player.board[0]?.unitId, cargoOffer.unitId)
  assert.equal(player.cargo, 1 + cargoOffer.cargo!)
  assert.ok(applyCommand(state, 0, { type: 'BuyUnit', slot: 0, offerId: cargoOffer.id }, 1))
  assert.equal(applyCommand(state, 0, { type: 'BuyUnit', slot: 1, offerId: tacticOffer.id }, 1), null)
  assert.equal(player.bench[0].unitId, tacticOffer.unitId)
  assert.equal(player.spells[0].spellId, tacticOffer.tacticId)
  assert.equal(player.gold, economy.startingGold - cargoOffer.cost! - tacticOffer.cost!)
})

test('a tactic package reserves space for its extra card without charging on failure', () => {
  const { state, player } = draft()
  const choice = snapshotFor(state, 0, 0).you.choice!
  assert.equal(applyCommand(state, 0, { type: 'ChooseOption', choiceId: choice.id, optionId: choice.options[0].id }, 0), null)
  const crew = recruitUnits[0]
  player.bench = Array.from({ length: HAND_SIZE - 1 }, (_, i) =>
    ({ id: 'reserved-' + i, unitId: crew.id, attack: 1, health: 1, golden: false, keywords: [] }))
  const offer = player.shop[1]!
  const before = structuredClone(player)
  assert.ok(snapshotFor(state, 0, 0).you.shopActions?.[offer.id]?.play)
  assert.ok(applyCommand(state, 0, { type: 'BuyUnit', slot: 1, offerId: offer.id }, 1))
  assert.deepEqual(player, before)
  assert.equal(applyCommand(state, 0, { type: 'BuyAndPlayUnit', slot: 1, offerId: offer.id, playSlot: 0 }, 1), null)
  assert.equal(player.bench.length, HAND_SIZE - 1)
  assert.equal(player.spells.length, 1)
})

test('tactics consume only the selected card and captain partners can be claimed once', () => {
  const { state, player } = draft()
  const choice = snapshotFor(state, 0, 0).you.choice!
  assert.equal(applyCommand(state, 0, { type: 'ChooseOption', choiceId: choice.id, optionId: choice.options[0].id }, 0), null)
  const card = Object.values(tacticCards).find(tactic => tactic.action.kind === 'cargo')!
  player.spells = [{ id: 'tactic-1', spellId: card.id }, { id: 'tactic-2', spellId: card.id }]
  assert.ok(applyCommand(state, 0, { type: 'CastSpell', spellId: 'tactic-1', targetId: 'no-target' }, 0))
  assert.equal(applyCommand(state, 0, { type: 'CastSpell', spellId: 'tactic-1' }, 0), null)
  assert.deepEqual(player.spells.map(tactic => tactic.id), ['tactic-2'])
  assert.equal(player.cargo, 3)
  assert.ok(applyCommand(state, 0, { type: 'BuyBuddy' }, 0))
  player.completed = 2
  assert.equal(applyCommand(state, 0, { type: 'BuyBuddy' }, 0), null)
  assert.ok(applyCommand(state, 0, { type: 'BuyBuddy' }, 0))
  assert.equal(player.bench.length, 1)
})
