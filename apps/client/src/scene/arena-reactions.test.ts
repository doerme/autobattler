import assert from 'node:assert/strict'
import test from 'node:test'
import type { TestContext } from 'node:test'
import type { ArenaId, UnitEffect } from '@autobattler/protocol'
import { ARENA_PULSE_LIMIT, createArenaReactions } from './arena-reactions.ts'

function fixture(t: TestContext, id: ArenaId = 'grassland') {
  const reactions = createArenaReactions(id, () => 0)
  t.after(() => {
    reactions.chips.geometry.dispose()
    reactions.chips.material.dispose()
    reactions.chips.dispose()
  })
  return reactions
}

test('arena reactions sample the impact position, normalize direction, and expire on the clip clock', t => {
  const reactions = fixture(t)
  const position = { x: 1, z: 2 }
  reactions.react('attack', position, 2, { x: 3, z: 4 })
  position.x = 8
  assert.equal(reactions.update(1.99, 10, false), 0)
  assert.equal(reactions.chips.count, 0)
  assert.ok(reactions.update(2.36, 10.4, false) > 0)
  assert.equal(reactions.gusts.arenaTime.value, 10.4)
  assert.deepEqual(reactions.gusts.arenaPulses.value[0].toArray().slice(0, 2), [1, 2])
  assert.deepEqual(reactions.gusts.arenaPulseDirections.value[0].toArray().slice(0, 2), [0.6, 0.8])
  assert.ok(reactions.chips.count > 0)
  assert.equal(reactions.update(2.80, 10.8, false), 0)
  assert.ok(reactions.gusts.arenaPulses.value.every(pulse => pulse.w === 0))
  assert.equal(reactions.chips.count, 0)
})

test('unit effects send separate source and impact waves and combine repeated targets', t => {
  const reactions = fixture(t)
  const effect: UnitEffect = {
    sourceId: 'source', unitId: 'example', golden: false, trigger: 'battlecry', outcome: 'damage',
    targets: [{ id: 'target' }, { id: 'target' }, { id: 'off-board' }],
  }
  const anchors = { source: { position: { x: -2, z: 0 } }, target: { position: { x: 1, z: 1 } } }
  reactions.reactToEffect(effect, id => anchors[id as keyof typeof anchors], 0.15, 0.45)
  reactions.update(0.30, 0.30, true)
  const activePulses = () => reactions.gusts.arenaPulses.value.filter(pulse => pulse.w > 0)
  assert.equal(reactions.gusts.arenaWind.value, 0)
  assert.deepEqual(activePulses().map(pulse => pulse.x), [-2])
  reactions.update(0.60, 0.60, true)
  assert.deepEqual(activePulses().map(pulse => pulse.x), [1, -2])
  reactions.clearReactions()
  assert.deepEqual(activePulses(), [])
  assert.equal(reactions.chips.count, 0)
})

test('large battles keep a fixed upper bound on grass waves and instanced debris', t => {
  const reactions = fixture(t, 'desert')
  for (let i = 0; i < 60; i += 1) reactions.react('damage', { x: i, z: 0 }, 0)
  reactions.update(0.40, 0.40, false)
  assert.equal(reactions.gusts.arenaPulses.value.filter(pulse => pulse.w > 0).length, ARENA_PULSE_LIMIT)
  assert.ok(reactions.chips.count <= reactions.chips.instanceMatrix.count)
  assert.ok(reactions.chips.instanceMatrix.array.every(Number.isFinite))
})
