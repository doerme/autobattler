import assert from 'node:assert/strict'
import test from 'node:test'
import { economy, recruitUnits, tacticCards, units } from '@autobattler/content'
import { HAND_SIZE, snapshotSchema } from '@autobattler/protocol'
import type { UnitView } from '@autobattler/protocol'
import { advanceMatch, applyCommand, createMatch, snapshotFor } from './index.ts'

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

test('a Dragon guard power accepts eligible single- and dual-race crew once per contracted round', () => {
  const state = createMatch(163, 0)
  const player = state.players[0]
  assert.equal(applyCommand(state, 0, { type: 'ChooseHero', heroId: 'harbor-captain-dragon-6' }, 0), null)

  function crew(id: string, unitId: string): UnitView {
    const { attack, health } = units[unitId]
    return { id, unitId, attack, health, golden: false, keywords: [] }
  }

  const guard = crew('dragon-guard', 'harbor-crew-dragon-2')
  const mixedGuard = crew('mixed-guard', 'harbor-crew-mixed-9') // Quilboar first, Dragon second.
  const wrongRace = crew('naga-guard', 'harbor-crew-naga-3')
  const wrongRole = crew('dragon-lookout', 'harbor-crew-dragon-1')
  const benchedGuard = crew('benched-guard', 'harbor-crew-dragon-2')
  player.board.splice(0, 4, guard, mixedGuard, wrongRace, wrongRole)
  player.bench.push(benchedGuard)

  const usePower = (targetId?: string, now = 0) => applyCommand(state, 0, { type: 'UseHeroPower', targetId }, now)
  const power = (now: number) => snapshotSchema.parse(snapshotFor(state, 0, now)).you.heroPower
  assert.equal(power(0)?.canUse, false)
  const beforeContract = structuredClone(player)
  assert.ok(usePower(mixedGuard.id))
  assert.deepEqual(player, beforeContract)

  const chooseContract = (now: number) => {
    const choice = snapshotFor(state, 0, now).you.choice
    assert.ok(choice?.kind === 'options')
    assert.equal(applyCommand(state, 0, { type: 'ChooseOption', choiceId: choice.id, optionId: choice.options[1].id }, now), null)
  }
  chooseContract(0)
  assert.deepEqual(power(0), { used: false, canUse: true, cost: 2, targetIds: [guard.id, mixedGuard.id] })
  const beforeUse = structuredClone(player)
  for (const id of [undefined, wrongRace.id, wrongRole.id, benchedGuard.id]) assert.ok(usePower(id))
  assert.deepEqual(player, beforeUse)

  assert.equal(usePower(mixedGuard.id), null)
  assert.equal(player.gold, beforeUse.gold - 2)
  assert.deepEqual(player.board, beforeUse.board)
  assert.equal(player.health, beforeUse.health)
  assert.equal(player.cargo, beforeUse.cargo)
  assert.deepEqual(player.captainOrder, { skill: 'harbor-captain-dragon-6', targetId: mixedGuard.id })
  assert.equal(power(0)?.used, true)
  assert.equal(power(0)?.canUse, false)
  const afterUse = structuredClone(player)
  assert.ok(usePower(guard.id))
  assert.deepEqual(player, afterUse)

  assert.equal(applyCommand(state, 0, { type: 'Ready' }, 0), null)
  assert.deepEqual(player.board, beforeUse.board)
  const nextRound = state.deadline!
  assert.ok(advanceMatch(state, nextRound))
  assert.equal(state.round, 2)
  assert.equal(player.captainOrder, undefined)
  assert.equal(power(nextRound)?.used, false)
  assert.equal(power(nextRound)?.canUse, false)
  chooseContract(nextRound)
  assert.equal(power(nextRound)?.canUse, true)
  assert.equal(usePower(guard.id, nextRound), null)
})
