import assert from 'node:assert/strict'
import { economy, season3Economy } from '@autobattler/content'
import { applyCommand, createMatch, recruitsFor } from './index.ts'
import { offerCopies } from './recruit.ts'
import type { MatchState } from './index.ts'

export function createRecruitFixture(seed: number, now: number, humanSeats?: readonly number[]) {
  const state = createMatch(seed, now, humanSeats, 'legacy')
  for (const player of state.players) {
    if (player.kind === 'human') assert.equal(applyCommand(state, player.seat, {
      type: 'ChooseHero', heroId: player.heroOffers![0],
    }, now), null)
  }
  for (const player of state.players) {
    delete player.heroId
    player.health = economy.startingHealth
  }
  return state
}

export function assertInventory(state: MatchState) {
  const rules = state.activeRaces ? season3Economy : economy
  for (const unit of recruitsFor(state)) {
    let count = state.pool[unit.id]
    assert.ok(count >= 0)
    for (const player of state.players) {
      for (const offer of [...player.shop, ...(player.seasonHero?.dormant?.map(entry => entry.offer) ?? [])]) {
        if (!offer) continue
        if (offer.unitId === unit.id) count += offerCopies(state, player, offer)
        count += player.season?.offers?.[offer.id]?.extraCopies?.[unit.id] ?? 0
      }
      if (state.activeRaces) {
        count += player.choice?.reserved?.filter(id => id === unit.id).length ?? 0
        count += player.seasonHero?.pending?.reserved?.filter(id => id === unit.id).length ?? 0
      } else {
        const prompt = player.choice?.prompt
        if (prompt?.kind === 'discover') count += prompt.options.filter(option => option.unitId === unit.id).length
      }
      for (const held of [...player.bench, ...player.board]) {
        if (!held) continue
        if (held.unitId === unit.id) count += held.copies
        count += held.extraCopies?.[unit.id] ?? 0
      }
    }
    assert.equal(count, rules.copies[unit.tier - 1], unit.id)
  }
}
