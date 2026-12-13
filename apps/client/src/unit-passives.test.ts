import assert from 'node:assert/strict'
import test from 'node:test'
import { crewRoleNames, recruitUnits } from '@autobattler/content'
import { passiveSummary, unitPassives } from './unit-passives.ts'

test('crew cards display the actual role used by the voyage rules', () => {
  for (const unit of recruitUnits) {
    assert.equal(passiveSummary(unitPassives({ unitId: unit.id, keywords: [] })), crewRoleNames[unit.voyage.role])
  }
})

test('return-to-port roles do not clutter the combat overlay', () => {
  const carrier = recruitUnits.find(unit => unit.voyage.role === 'carrier')!
  const guard = recruitUnits.find(unit => unit.voyage.role === 'guard')!
  assert.deepEqual(unitPassives({ unitId: carrier.id, keywords: [] }, true), [])
  assert.equal(passiveSummary(unitPassives({ unitId: guard.id, keywords: [] }, true)), '护卫')
})
