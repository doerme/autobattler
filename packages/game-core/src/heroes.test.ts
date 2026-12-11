import assert from 'node:assert/strict'
import test from 'node:test'
import { economy, heroAvailable, heroRoster, heroes } from '@autobattler/content'
import { HERO_OPTIONS_PER_SEAT, MAX_PLAYERS, snapshotSchema } from '@autobattler/protocol'
import { advanceMatch, applyCommand, createMatch, snapshotFor } from './index.ts'
import { shopSeed } from './random.ts'
import { assertInventory } from './test-support.ts'

const seats = Array.from({ length: MAX_PLAYERS }, (_, seat) => seat)

test('deterministic eight-seat draft offers three unique private heroes to every seat', () => {
  const state = createMatch(172, 0, seats)
  assert.equal(state.phase, 'heroSelect')
  assert.equal(state.deadline, 30_000)
  const offers = state.players.map(player => player.heroOffers!)
  assert.deepEqual(offers, createMatch(172, 10, seats).players.map(player => player.heroOffers))
  assert.notDeepEqual(offers, createMatch(173, 0, seats).players.map(player => player.heroOffers))
  assert.equal(new Set(offers.flat()).size, MAX_PLAYERS * HERO_OPTIONS_PER_SEAT)
  assert.equal(heroRoster.length, 92)
  assert.ok(offers.flat().every(id => heroAvailable(heroes[id], state.activeRaces)))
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
  assert.ok(state.players.every(player => !player.heroOffers && player.health === heroes[player.heroId!].health))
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

test('Patchwerk starts with 60 health after the draft', () => {
  const state = createMatch(1, 0, seats)
  const heroId = 'TB_BaconShop_HERO_34'
  const player = state.players.find(player => player.heroOffers?.includes(heroId))!
  assert.equal(player.health, economy.startingHealth)
  assert.equal(applyCommand(state, player.seat, { type: 'ChooseHero', heroId }, 10), null)
  assert.equal(advanceMatch(state, state.deadline!), true)
  assert.equal(player.health, 60)
})
