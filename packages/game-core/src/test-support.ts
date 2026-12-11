import assert from 'node:assert/strict'
import { economy } from '@autobattler/content'
import { HOST_SEAT } from '@autobattler/protocol'
import { applyCommand, createMatch, recruitsFor } from './index.ts'
import { fillShop, offerCopies, returnPlayerUnits } from './recruit.ts'
import type { MatchState } from './index.ts'

export function createRecruitFixture(seed: number, now: number, humanSeats: readonly number[] = [HOST_SEAT]) {
  const state = createMatch(seed, now, humanSeats)
  for (const player of state.players) {
    if (player.kind === 'human') assert.equal(applyCommand(state, player.seat, {
      type: 'ChooseHero', heroId: player.heroOffers![0],
    }, now), null)
  }

  for (const player of state.players) {
    returnPlayerUnits(state, player)
    delete player.heroId
    delete player.seasonHero
    player.health = economy.startingHealth
    player.armor = 0
    player.gold = economy.startingGold
    player.upgradeCost = economy.upgrade[0]
    player.board.fill(null)
    player.bench = []
    player.season = {}
  }
  for (const player of state.players) fillShop(state, player)
  return state
}

export function assertInventory(state: MatchState) {
  for (const unit of recruitsFor(state)) {
    let count = state.pool[unit.id]
    assert.ok(count >= 0)
    for (const player of state.players) {
      for (const offer of [...player.shop, ...(player.seasonHero?.dormant?.map(entry => entry.offer) ?? [])]) {
        if (!offer) continue
        if (offer.unitId === unit.id) count += offerCopies(state, player, offer)
        count += player.season?.offers?.[offer.id]?.extraCopies?.[unit.id] ?? 0
      }
      count += player.choice?.reserved?.filter(id => id === unit.id).length ?? 0
      count += player.seasonHero?.pending?.reserved?.filter(id => id === unit.id).length ?? 0
      for (const held of [...player.bench, ...player.board]) {
        if (!held) continue
        if (held.unitId === unit.id) count += held.copies
        count += held.extraCopies?.[unit.id] ?? 0
      }
    }
    assert.equal(count, economy.copies[unit.tier - 1], unit.id)
  }
}
