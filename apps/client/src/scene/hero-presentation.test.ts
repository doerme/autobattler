import assert from 'node:assert/strict'
import test from 'node:test'
import { heroRoster } from '@autobattler/content'
import { BOARD_SIZE, PROTOCOL_VERSION } from '@autobattler/protocol'
import type { BattleView, Snapshot } from '@autobattler/protocol'
import { Mesh, Vector3 } from 'three'
import { battleImpact, battleTiming, HERO_RECOVERY_MS, HERO_TRAVEL_MS, HERO_WINDUP_MS, heroesOnBoard } from './battle-presentation.ts'
import { CharacterLibrary } from './characters.ts'
import { drawHeroEffects } from './hero-effects.ts'
import { heroAttack, heroBlueprints } from './hero-models.ts'

test('all draft heroes have distinct, fitted meshes and articulated attack and impact sockets', () => {
  assert.deepEqual([...heroBlueprints.keys()].sort(), heroRoster.map(hero => hero.id).sort())
  const library = new CharacterLibrary(heroBlueprints)
  const signatures = new Set<string>()
  try {
    for (const hero of heroRoster) {
      const model = library.create(hero.id)
      assert.ok(model, hero.id)
      const size = model.bounds.getSize(new Vector3())
      assert.ok(size.toArray().every(value => Number.isFinite(value) && value > 0.5), hero.id)
      const meshCounts: number[] = []
      model.model.traverse(object => {
        if (!(object instanceof Mesh)) return
        const { index, attributes } = object.geometry
        assert.ok(attributes.position.array.every(Number.isFinite), hero.id)
        assert.ok(attributes.normal.array.every(Number.isFinite), hero.id)
        meshCounts.push((index?.count ?? attributes.position.count) / 3)
      })
      assert.ok(meshCounts.length >= 16 && meshCounts.length <= 38, hero.id)
      assert.ok(meshCounts.reduce((sum, count) => sum + count, 0) >= 18_000, hero.id)
      signatures.add(meshCounts.join(','))
      const cast = model.socket('cast', new Vector3())
      const impact = model.socket('impact', new Vector3())
      assert.ok(cast && impact && cast.distanceTo(impact) > 0.1, hero.id)
      model.sample('attack', 0.44, 0, heroAttack(hero.id))
      assert.ok(cast.distanceTo(model.socket('cast', new Vector3())!) > 0.08, hero.id)
      model.sample('hit', 0.5, 0)
      assert.ok(impact.distanceTo(model.socket('impact', new Vector3())!) > 0.01, hero.id)
      model.sample('death', 1, 0)
      model.model.updateMatrixWorld(true)
      assert.ok(model.socket('impact', new Vector3())?.toArray().every(Number.isFinite), hero.id)
      model.dispose()
    }
    assert.equal(signatures.size, heroRoster.length)
  } finally {
    library.dispose()
  }
})

test('each hero renders a different finite attack across the charge, flight and hit cues', () => {
  const signatures = new Set<string>()
  const origin = { x: 80, y: 290 }
  const end = { x: 540, y: 115 }
  for (const hero of heroRoster) {
    const strokes: unknown[][] = []
    const context = new Proxy({}, {
      get(_object, name) {
        if (String(name).startsWith('create')) return () => ({ addColorStop() {} })
        return (...values: unknown[]) => {
          assert.ok(values.every(value => typeof value !== 'number' || Number.isFinite(value)), hero.id)
          strokes.push([name, ...values])
        }
      },
    }) as CanvasRenderingContext2D
    const profile = heroAttack(hero.id)
    drawHeroEffects(context, origin, end, profile, -390, 29, false)
    drawHeroEffects(context, origin, end, profile, -90, 29, false)
    drawHeroEffects(context, origin, end, profile, 50, 29, false)
    drawHeroEffects(context, end, origin, profile, 240, 29, true)
    assert.ok(strokes.length > 150, hero.id)
    signatures.add(JSON.stringify(strokes))
  }
  assert.equal(signatures.size, heroRoster.length)
})

const board = Array<null>(BOARD_SIZE).fill(null)
const battle: BattleView = {
  left: board, right: board, leftSeat: 1, rightSeat: 4, ghostSeat: null, winner: 'left', playerDamage: 8, events: [],
}
const snapshot: Snapshot = {
  type: 'Snapshot', round: 1, phase: 'combat', phaseId: 3, serverTime: 0, deadline: 3500, battleStartedAt: 0,
  contentVersion: '0.5.0', rulesVersion: '0.4.0', protocolVersion: PROTOCOL_VERSION,
  players: heroRoster.slice(0, 8).map(({ name, id }, seat) => ({ seat, name, heroId: id, kind: 'human',
    ready: false, health: seat === 4 ? 3 : 30, tier: 1, rank: null })),
  you: { seat: 4, gold: 3, upgradeCost: 5, frozen: false, shop: [], board, bench: [] },
  battle,
}

test('the correct combatants appear on each side and actual damage is capped by remaining health', () => {
  const right = heroesOnBoard(snapshot)
  assert.equal(right.near?.seat, 4)
  assert.equal(right.far?.seat, 1)
  const hit = battleImpact(snapshot, battle, right)
  assert.equal(hit?.near, true)
  assert.equal(hit?.amount, 3)
  assert.equal(hit?.health, 0)
  const left = { ...snapshot, you: { ...snapshot.you, seat: 1 } }
  assert.equal(heroesOnBoard(left).near?.seat, 1)
  assert.equal(battleImpact(left, battle, heroesOnBoard(left))?.near, false)
  const spectator = { ...snapshot, you: { ...snapshot.you, seat: 7 } }
  assert.equal(heroesOnBoard(spectator).near?.seat, 1)
  assert.equal(battleImpact(snapshot, { ...battle, winner: 'draw' }, right), undefined)
  assert.equal(battleImpact(snapshot, { ...battle, playerDamage: 0 }, right), undefined)
  assert.deepEqual(heroesOnBoard({ ...snapshot, phase: 'recruit' }), { near: right.near })
})

test('a defeated phantom dissolves, a phantom victory damages its opponent, and legacy damage survives', () => {
  const ghostBattle = { ...battle, ghostSeat: 4 }
  const ghost = { ...snapshot, battle: ghostBattle }
  const figures = heroesOnBoard(ghost)
  assert.equal(figures.near?.seat, 1)
  assert.equal(figures.far?.ghost, true)
  assert.deepEqual(battleImpact(ghost, ghostBattle, figures), { near: false, seat: 4, name: '幻影', amount: 0, health: 0, ghost: true })
  const phantomWin = battleImpact(ghost, { ...ghostBattle, winner: 'right' }, figures)
  assert.equal(phantomWin?.near, true)
  assert.equal(phantomWin?.amount, 8)
  assert.equal(phantomWin?.ghost, undefined)
  const oldMatch = { ...snapshot, players: snapshot.players.map(player => ({ ...player, heroId: undefined })) }
  assert.equal(heroesOnBoard(oldMatch).far, undefined)
  assert.equal(battleImpact(oldMatch, battle, heroesOnBoard(oldMatch))?.amount, 3)
})

test('the complete windup, flight and fallout fit the server deadline at full and compressed speeds', () => {
  for (const [beats, window] of [[0, 3500], [3, 3720], [23, 16520], [250, 20000]]) {
    const timing = battleTiming(beats, window, 'hero')
    assert.ok(timing.duration <= window - 69)
    assert.ok(timing.beatMs > 0 && timing.beatMs <= 640)
    assert.ok(timing.impactAt - (HERO_WINDUP_MS + HERO_TRAVEL_MS) * timing.scale >= timing.intro + beats * timing.beatMs)
    assert.equal(timing.scale, 1)
    assert.ok(Math.abs(timing.duration - timing.impactAt - HERO_RECOVERY_MS) < 0.001)
    assert.ok(battleTiming(beats, window, 'legacy').duration < window)
    assert.ok(battleTiming(beats, window, 'none').duration < window)
  }
})
