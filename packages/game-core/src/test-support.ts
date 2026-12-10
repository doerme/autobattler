import assert from 'node:assert/strict'
import { economy, recruitUnits } from '@autobattler/content'
import type { MatchState } from './index.ts'

export function assertInventory(state: MatchState) {
  for (const unit of recruitUnits) {
    let count = state.pool[unit.id]
    assert.ok(count >= 0)
    for (const player of state.players) {
      count += player.shop.filter(offer => offer?.unitId === unit.id).length
      const prompt = player.choice?.prompt
      if (prompt?.kind === 'discover') count += prompt.options.filter(option => option.unitId === unit.id).length
      for (const held of [...player.bench, ...player.board]) {
        if (!held) continue
        if (held.unitId === unit.id) count += held.copies
        count += held.extraCopies?.[unit.id] ?? 0
      }
    }
    assert.equal(count, economy.copies[unit.tier - 1], unit.id)
  }
}
