import assert from 'node:assert/strict'
import test from 'node:test'
import { CONTENT_VERSION, heroRoster, minionRaces, recruitUnits } from '@autobattler/content'
import { ACTIVE_RACE_COUNT, BOARD_SIZE, MAX_PLAYERS, PROTOCOL_VERSION, snapshotSchema } from '@autobattler/protocol'
import type { BattleView, Snapshot } from '@autobattler/protocol'
import { Mesh, Vector3 } from 'three'
import { battleImpact, battleInitiative, battleSides, battleTiming, HERO_RECOVERY_MS, HERO_TRAVEL_MS, HERO_WINDUP_MS, heroesOnBoard, impactLoss,
  resolvedBattleBoards } from './battle-presentation.ts'
import { CharacterLibrary } from './characters.ts'
import { drawHeroEffects } from './hero-effects.ts'
import { heroAttack, heroAttackProfiles, heroBlueprint } from './hero-models.ts'

test('captains resolve their own models and moving attack sockets', () => {
  assert.equal(heroBlueprint('unknown-hero'), undefined)
  const library = new CharacterLibrary(heroBlueprint)
  try {
    for (const hero of heroRoster) {
      const figure = library.create(hero.id)
      assert.ok(figure, hero.id)
      const { x, y, z } = figure.bounds.getSize(new Vector3())
      assert.ok([x, y, z].every(n => Number.isFinite(n) && n > 0.4), hero.id)
      assert.ok(Math.max(x, z) <= 2.51 && y <= 2.76, `${hero.id} exceeds board size`)
      figure.model.updateMatrixWorld(true)
      figure.model.traverse(object => {
        if (!(object instanceof Mesh)) return
        const vertices = object.geometry.getAttribute('position').array
        assert.ok(vertices.every(Number.isFinite), hero.id)
        assert.ok(object.geometry.getAttribute('normal').array.every(Number.isFinite), hero.id)
      })
      const start = figure.socket('cast', new Vector3())
      const impact = figure.socket('impact', new Vector3())
      assert.ok(start && impact && start.distanceTo(impact) > 0.1, hero.id)
      const portrait = figure.model.getObjectByName('portrait')?.getWorldPosition(new Vector3())
      assert.ok(portrait?.toArray().every(Number.isFinite), `${hero.id} portrait`)
      figure.sample('attack', 0.44, 0, heroAttack(hero.id))
      const cast = figure.socket('cast', new Vector3())
      assert.ok(cast && cast.distanceTo(start) > 0.03, `${hero.id} cast socket does not move`)
      for (const socket of ['cast', 'impact'] as const) {
        assert.ok(figure.socket(socket, new Vector3())?.toArray().every(Number.isFinite), `${hero.id} ${socket}`)
      }
      figure.sample('hit', 0.5, 0)
      assert.ok(impact.distanceTo(figure.socket('impact', new Vector3())!) > 0.01, hero.id)
      figure.sample('death', 1, 0)
      assert.ok(figure.socket('impact', new Vector3())?.toArray().every(Number.isFinite), hero.id)
      figure.dispose()
    }
  } finally {
    library.dispose()
  }
})

test('each hero attack profile renders distinct finite effects across the charge, flight and hit cues', () => {
  const signatures = new Set<string>()
  const origin = { x: 80, y: 290 }
  const end = { x: 540, y: 115 }
  for (const [id, attack] of heroAttackProfiles) {
    const strokes: unknown[][] = []
    const context = new Proxy({}, {
      get(_object, name) {
        if (String(name).startsWith('create')) return () => ({ addColorStop() {} })
        return (...values: unknown[]) => {
          assert.ok(values.every(value => typeof value !== 'number' || Number.isFinite(value)), id)
          strokes.push([name, ...values])
        }
      },
    }) as CanvasRenderingContext2D
    drawHeroEffects(context, origin, end, attack, -390, 29, false)
    drawHeroEffects(context, origin, end, attack, -90, 29, false)
    drawHeroEffects(context, origin, end, attack, 50, 29, false)
    drawHeroEffects(context, end, origin, attack, 240, 29, true)
    assert.ok(strokes.length > 150, id)
    signatures.add(JSON.stringify(strokes))
  }
  assert.equal(signatures.size, heroAttackProfiles.size)
})

const board = Array<null>(BOARD_SIZE).fill(null)
const battle: BattleView = {
  left: board, right: board, leftSeat: 1, rightSeat: 4, ghostSeat: null, winner: 'left', playerDamage: 8, events: [],
}

test('the displayed initiative follows the viewer and marks the first actual attack even when tied', () => {
  const lookout = recruitUnits.find(unit => unit.voyage.role === 'lookout')!
  const crew = { id: 'left-crew', unitId: lookout.id, attack: lookout.attack, health: lookout.health, golden: false, keywords: [] }
  const left = [crew, { ...crew, id: 'left-lookout-2' }]
  const right = [{ ...crew, id: 'right-crew' }]
  const match: BattleView = {
    ...battle, left, right, events: [{ type: 'Attack', attackerId: 'left-crew', targetId: 'right-crew' }],
  }
  const sides = battleSides(match, match.rightSeat)
  const value = lookout.voyage.strength
  assert.deepEqual(battleInitiative(match, sides), { near: { value, first: false }, far: { value: value * 2, first: true } })
  match.left = [crew]
  match.events = [{ type: 'Attack', attackerId: 'right-crew', targetId: 'left-crew' }]
  assert.deepEqual(battleInitiative(match, sides), { near: { value, first: true }, far: { value, first: false } })
  match.left = match.right = []
  match.events = []
  assert.deepEqual(battleInitiative(match, sides), { near: { value: 0, first: false }, far: { value: 0, first: false } })
})
const snapshot = snapshotSchema.parse({
  type: 'Snapshot', round: 1, phase: 'combat', phaseId: 3, serverTime: 0, deadline: 3500, battleStartedAt: 0,
  arenaId: 'grassland', activeRaces: minionRaces.slice(0, ACTIVE_RACE_COUNT),
  contentVersion: CONTENT_VERSION, rulesVersion: '0.7.0', protocolVersion: PROTOCOL_VERSION,
  players: heroRoster.slice(0, MAX_PLAYERS).map(({ name, id, health }, seat) => ({ seat, name, heroId: id, kind: 'human',
    ready: false, health: seat === 4 ? 3 : health, armor: 0, tier: 1, rank: null })),
  you: { seat: 4, gold: 3, upgradeCost: null, frozen: false, shop: [], board, bench: [] },
  battle,
} satisfies Snapshot)

test('the correct combatants appear on each side and actual damage is capped by remaining health', () => {
  const right = heroesOnBoard(snapshot)
  assert.equal(right.near?.seat, 4)
  assert.equal(right.far?.seat, 1)
  const hit = battleImpact(snapshot, battle)
  assert.equal(hit?.near, true)
  assert.equal(hit?.amount, 3)
  assert.equal(hit?.health, 0)
  const left = { ...snapshot, you: { ...snapshot.you, seat: 1 } }
  assert.equal(heroesOnBoard(left).near?.seat, 1)
  assert.equal(battleImpact(left, battle)?.near, false)
  const spectator = { ...snapshot, you: { ...snapshot.you, seat: 7 } }
  assert.equal(heroesOnBoard(spectator).near?.seat, 1)
  assert.equal(battleImpact(snapshot, { ...battle, winner: 'draw' }), undefined)
  assert.equal(battleImpact(snapshot, { ...battle, playerDamage: 0 }), undefined)
  assert.deepEqual(heroesOnBoard({ ...snapshot, phase: 'recruit' }), { near: right.near })
})

test('a defeated phantom dissolves and a phantom victory damages its opponent', () => {
  const ghostBattle = { ...battle, ghostSeat: 4 }
  const ghost = { ...snapshot, battle: ghostBattle }
  const figures = heroesOnBoard(ghost)
  assert.equal(figures.near?.seat, 1)
  assert.equal(figures.far?.ghost, true)
  assert.deepEqual(battleImpact(ghost, ghostBattle), { near: false, seat: 4, name: '幻影', amount: 0, health: 0, ghost: true })
  const phantomWin = battleImpact(ghost, { ...ghostBattle, winner: 'right' })
  assert.equal(phantomWin?.near, true)
  assert.equal(phantomWin?.amount, 8)
  assert.equal(phantomWin?.ghost, undefined)
})

test('combat shows captain IDs and consumes armor before health', () => {
  const makeState = (armor: number): Snapshot => ({ ...snapshot, players: snapshot.players.map(player => player.seat === 4
    ? { ...player, heroId: heroRoster[0].id, armor }
    : player) })
  const shielded = makeState(11)
  const figures = heroesOnBoard(shielded)
  assert.equal(figures.near?.id, heroRoster[0].id)
  assert.equal(figures.near?.armor, 11)
  const blocked = battleImpact(shielded, battle)!
  assert.deepEqual({ amount: blocked.amount, health: blocked.health, armor: blocked.armor }, { amount: 0, health: 3, armor: 3 })
  assert.equal(impactLoss(blocked), '−8 护甲')
  const exposed = makeState(2)
  const hit = battleImpact(exposed, battle)!
  assert.deepEqual({ amount: hit.amount, health: hit.health, armor: hit.armor }, { amount: 3, health: 0, armor: 0 })
  assert.equal(impactLoss(hit), '−2 护甲 · −3 生命')
})

test('the flat battle board keeps the transformed definition and golden state through subsequent events', () => {
  const original = { id: 'actor', unitId: recruitUnits[0].id, attack: 1, health: 3, golden: false, keywords: [] }
  const transformed = { ...original, unitId: recruitUnits[1].id, attack: 6, health: 6, golden: true, keywords: ['taunt' as const] }
  const start = { ...battle, left: [original, ...board.slice(1)], events: [
    { type: 'Update', unitId: original.id, attack: 6, health: 6, keywords: transformed.keywords, unit: transformed },
    { type: 'Move', unitId: original.id, slot: 3 },
    { type: 'Damage', unitId: original.id, amount: 2, health: 4 },
  ] } satisfies BattleView
  const result = resolvedBattleBoards(start)
  assert.equal(result.left[0], null)
  assert.deepEqual(result.left[3], { ...transformed, health: 4 })
  assert.equal(start.left[0], original)
})

test('the complete windup, flight and fallout fit the server deadline at full and compressed speeds', () => {
  for (const [beats, window] of [[0, 3500], [3, 3720], [23, 16520], [250, 20000]]) {
    const timing = battleTiming(beats, window, true)
    assert.ok(timing.duration <= window - 69)
    assert.ok(timing.beatMs > 0 && timing.beatMs <= 640)
    assert.ok(timing.impactAt - (HERO_WINDUP_MS + HERO_TRAVEL_MS) * timing.scale >= timing.intro + beats * timing.beatMs)
    assert.equal(timing.scale, 1)
    assert.ok(Math.abs(timing.duration - timing.impactAt - HERO_RECOVERY_MS) < 0.001)
    const withoutImpact = battleTiming(beats, window, false)
    assert.ok(withoutImpact.duration < window)
    assert.equal(withoutImpact.duration, withoutImpact.impactAt)
  }
  const compressed = battleTiming(3, 500, true)
  assert.ok(compressed.scale < 1 && compressed.duration <= 480)
  assert.ok(Math.abs(compressed.duration - compressed.impactAt - HERO_RECOVERY_MS * compressed.scale) < 0.001)
})
