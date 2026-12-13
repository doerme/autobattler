import assert from 'node:assert/strict'
import test from 'node:test'
import { recruitUnits } from '@autobattler/content'
import type { BattleView, CombatEvent } from '@autobattler/protocol'
import { battleSounds } from './scene/battle-sounds.ts'
import { soundLengths, synthesize } from './sound-design.ts'
import type { Sound } from './sound-design.ts'
import { attackSound, createSoundPlayer, tacticSound } from './sound-effects.ts'

test('all effects have the intended duration, headroom and quiet endpoints', () => {
  for (const sound of Object.keys(soundLengths) as Sound[]) {
    const samples = synthesize(sound, 0, 32000)
    assert.equal(samples.length, soundLengths[sound] * 32, sound)
    assert.equal(samples[0], 0, sound)
    assert.ok(Math.abs(samples.at(-1)!) < 0.002, sound)
    assert.ok(samples.some(sample => sample > 0.05), sound)
    assert.ok(samples.every(sample => Math.abs(sample) < 1), sound)
  }
})

test('roles and tactic types select different sound families', () => {
  for (const unit of recruitUnits) {
    const role = unit.voyage.role
    const expected = { guard: 'heavy', repair: 'heavy', lookout: 'quick', striker: 'quick',
      carrier: 'hit', purser: 'hit', rigger: 'hit' }
    assert.equal(attackSound(role), expected[role])
  }
  assert.equal(tacticSound({ kind: 'equip', unitId: 'tool' }), 'equip')
  assert.equal(tacticSound({ kind: 'dispatch', race: 'BEAST' }), 'summon')
  assert.equal(tacticSound({ kind: 'cargo', amount: 1 }), 'spell')
})

function audioFixture() {
  const sources: { buffer: { data: Float32Array }; stopped: boolean }[] = []
  const output = { gain: { value: 0 }, connect: () => output }
  const ctx = {
    sampleRate: 32000, currentTime: 0, createGain: () => output, createWaveShaper: () => output,
    createBuffer: () => ({ copyToChannel(data: Float32Array) { Object.assign(this, { data }) } }),
    createBufferSource: () => ({
      buffer: { data: new Float32Array() }, stopped: false, connect() {},
      start() { sources.push(this) }, stop() { this.stopped = true },
    }),
  }
  const player = createSoundPlayer(ctx as unknown as AudioContext)
  return { ctx, player, sources }
}

test('clicks and attacks cycle through three cached variations', () => {
  for (const name of ['click', 'confirm', 'cancel', 'rush', 'hit', 'heavy', 'quick'] as const) {
    const { ctx, player, sources } = audioFixture()
    for (let i = 0; i < 4; i++) {
      ctx.currentTime += 0.15
      player.play(name)
    }
    assert.equal(new Set(sources.map(source => source.buffer)).size, 3)
    assert.notDeepEqual(sources[0].buffer, sources[1].buffer)
    assert.notDeepEqual(sources[1].buffer, sources[2].buffer)
    assert.equal(sources[0].buffer, sources[3].buffer)
  }
})

test('merge repeated effects within 80ms, limit to eight voices and favor impacts', () => {
  const { ctx, player, sources } = audioFixture()
  player.play('buff')
  ctx.currentTime = 0.079
  player.play('buff')
  assert.equal(sources.length, 1)
  ctx.currentTime = 0.081
  player.play('buff')
  assert.equal(sources.length, 2)
  for (let i = 0; i < 6; i++) player.play('click')
  player.play('rush')
  assert.equal(sources.length, 8)
  player.play('heavy')
  assert.equal(sources.filter(source => !source.stopped).length, 8)
  assert.ok(sources[2].stopped)
  player.stop(true)
  assert.equal(sources.filter(source => !source.stopped).length, 5)
  player.stop()
  assert.ok(sources.every(source => source.stopped))
})

test('the battle clock gives one rush and one hit per attack, even with two damage events or full resistance', () => {
  const guard = recruitUnits.find(unit => unit.voyage.role === 'guard')!
  const unit = { id: 'a', unitId: guard.id, attack: 2, health: 8, keywords: [], golden: false }
  const battle: BattleView = { left: [unit], right: [{ ...unit, id: 'b' }], leftSeat: 0, rightSeat: 1,
    ghostSeat: null, winner: 'left', playerDamage: 2, events: [] }
  const attack = { type: 'Attack', attackerId: 'a', targetId: 'b' } as const
  const cues: { time: number; event: CombatEvent }[] = [
    { time: 50, event: { type: 'Effect', effect: { trigger: 'combatStart', outcome: 'buff', sourceId: 'a', unitId: guard.id, golden: false, targets: [] } } },
    { time: 315, event: { type: 'Damage', unitId: 'a', amount: 2, health: 6 } },
    { time: 315, event: { type: 'Damage', unitId: 'b', amount: 2, health: 6 } },
    { time: 780, event: { type: 'Effect', effect: { trigger: 'onAttacked', outcome: 'action', sourceId: 'b', unitId: guard.id, golden: false, targets: [] } } },
    { time: 865, event: { type: 'Death', unitId: 'b' } },
  ]
  const timing = { intro: 100, beatMs: 500, attacks: [attack, attack], cues, impactAt: 1250 }
  const log: Sound[] = []
  const next = battleSounds(battle, timing, 0, sound => log.push(sound))
  next(50, 1)
  next(244, 1)
  assert.deepEqual(log, ['prepare'])
  next(245, 1)
  next(314, 1)
  assert.deepEqual(log, ['prepare', 'rush'])
  next(315, 1)
  next(315, 2)
  assert.deepEqual(log, ['prepare', 'rush', 'heavy'])
  next(800, 2)
  next(880, 2)
  next(1250, 2)
  assert.deepEqual(log, ['prepare', 'rush', 'heavy', 'rush', 'block', 'heavy', 'death', 'captainHit'])
  log.length = 0
  const reconnect = battleSounds(battle, timing, 315, sound => log.push(sound))
  reconnect(315, 1)
  reconnect(1200, 1)
  assert.deepEqual(log, [])
  reconnect(1260, 1)
  assert.deepEqual(log, ['captainHit'])
})
