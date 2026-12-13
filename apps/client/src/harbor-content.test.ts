import assert from 'node:assert/strict'
import { statSync } from 'node:fs'
import test from 'node:test'
import { heroes, units } from '@autobattler/content'
import { heroIllustration, unitPortrait } from './harbor-content.ts'

test('every voyage crew card and captain has a distinct bundled illustration', () => {
  const seen = new Set<string>()

  for (const [roster, lookup] of [[units, unitPortrait], [heroes, heroIllustration]] as const) {
    for (const id of Object.keys(roster)) {
      const portrait = lookup(id)
      assert.ok(portrait, id)
      assert.ok(statSync(new URL(portrait)).isFile(), id)
      assert.ok(!seen.has(portrait), id)
      seen.add(portrait)
    }
  }
})
