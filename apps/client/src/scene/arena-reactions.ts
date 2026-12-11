import type { ArenaId, UnitEffect } from '@autobattler/protocol'
import {
  Color, IcosahedronGeometry, InstancedMesh, MathUtils, MeshBasicMaterial, Object3D, Vector4,
} from 'three'
import type { Vector3 } from 'three'

export const ARENA_PULSE_LIMIT = 8
const eventLimit = 32
const particleLimit = 120

export interface ArenaGustUniforms {
  arenaTime: { value: number }
  arenaWind: { value: number }
  arenaPulseCount: { value: number }
  arenaPulses: { value: Vector4[] }
  arenaPulseDirections: { value: Vector4[] }
}

const profiles = {
  move: { radius: 1.38, strength: 0.53, duration: 0.52, debris: 3 },
  attack: { radius: 2.11, strength: 1.06, duration: 0.75, debris: 7 },
  damage: { radius: 2.73, strength: 1.35, duration: 0.89, debris: 13 },
  summon: { radius: 2.34, strength: 1.08, duration: 1.04, debris: 9 },
  buff: { radius: 2.19, strength: 0.82, duration: 1.00, debris: 7 },
}

export type ArenaReaction = keyof typeof profiles
const directedCasts: Record<UnitEffect['outcome'], ArenaReaction> = {
  damage: 'attack', summon: 'buff', buff: 'buff', action: 'buff',
}
type Position = Pick<Vector3, 'x' | 'z'>
type Anchor = (id: string) => { position: Position } | undefined

interface Pulse {
  kind: ArenaReaction
  x: number
  y: number
  z: number
  dx: number
  dz: number
  at: number
}

const debrisColors = {
  grassland: [0x9da65c, 0xb8c470, 0x668641, 0xd3d594],
  desert: [0xc88e60, 0xe5b98a, 0xb8754d, 0xf0cb9c],
  'machine-city': [0xffc878, 0xffe5b5, 0xec9955, 0x9ce6ee],
} satisfies Record<ArenaId, number[]>

export function createArenaReactions(id: ArenaId, surfaceHeight: (x: number, z: number) => number) {
  const vectorArray = () => Array.from({ length: ARENA_PULSE_LIMIT }, () => new Vector4(0, 0, 0, 0))
  const gusts: ArenaGustUniforms = {
    arenaTime: { value: 0 }, arenaWind: { value: 0 }, arenaPulseCount: { value: 0 },
    arenaPulses: { value: vectorArray() }, arenaPulseDirections: { value: vectorArray() },
  }
  const pulses: Pulse[] = []
  const palette = debrisColors[id].map(hex => new Color(hex))
  const machine = id === 'machine-city'
  const desert = id === 'desert'
  const chips = new InstancedMesh(new IcosahedronGeometry(1, 0), new MeshBasicMaterial({
    transparent: true, opacity: desert ? 0.36 : 0.82, depthWrite: false, toneMapped: !machine,
  }), particleLimit)
  chips.name = machine ? 'Arena sparks' : desert ? 'Disturbed sand' : 'Loose grass and leaves'
  chips.count = 0
  chips.frustumCulled = false
  chips.raycast = () => {}
  const transform = new Object3D()
  const tint = new Color()

  function react(kind: ArenaReaction, position: Position, seconds: number, direction?: Pick<Vector3, 'x' | 'z'>): void {
    const { x, z } = position
    const dx = direction?.x ?? 0
    const dz = direction?.z ?? 0
    if (!Number.isFinite(x) || !Number.isFinite(z) || !Number.isFinite(seconds) || !Number.isFinite(dx) || !Number.isFinite(dz)) return
    // Simultaneous damage and effect cues can reach the same actor in the same beat.
    const previous = pulses.findLast(pulse => pulse.kind === kind && Math.abs(pulse.at - seconds) < 0.13
      && (pulse.x - x) ** 2 + (pulse.z - z) ** 2 < 0.34 ** 2)
    const length = Math.hypot(dx, dz) || 1
    if (previous) {
      if (dx || dz) {
        previous.dx = dx / length
        previous.dz = dz / length
      }
      return
    }
    if (pulses.length === eventLimit) pulses.shift()
    const pulse = { kind, x, y: surfaceHeight(x, z), z, dx: dx / length, dz: dz / length, at: seconds }
    const after = pulses.findLastIndex(active => active.at <= seconds)
    pulses.splice(after + 1, 0, pulse)
  }

  function reactToEffect(effect: UnitEffect, anchor: Anchor, seconds: number, targetsAt = seconds): void {
    const kind = effect.outcome === 'action' ? 'buff' : effect.outcome
    const source = anchor(effect.sourceId)
    const targetIds = new Set(effect.targets.map(({ id: target }) => target))
    if (source) {
      const hitsSource = !targetIds.size || targetIds.has(effect.sourceId)
      react(hitsSource ? kind : directedCasts[effect.outcome], source.position, seconds)
    }
    for (const target of targetIds) {
      if (target === effect.sourceId) continue
      const receiver = anchor(target)
      if (receiver) react(kind, receiver.position, targetsAt)
    }
  }

  function clearReactions(): void {
    pulses.length = 0
    chips.count = 0
    gusts.arenaPulseCount.value = 0
    for (const uniform of gusts.arenaPulses.value) uniform.w = 0
  }

  function drawDebris(pulse: Pulse, age: number, start: number): number {
    const { kind, x, y, z, dx, dz } = pulse
    const profile = profiles[kind]
    const count = machine && kind === 'move' ? 0 : profile.debris
    for (let i = 0; i < count && start < particleLimit; i += 1) {
      const scatter = (x * 0.23 + z * 0.41 + i * 0.618034) * Math.PI * 2
      const variation = (Math.sin(i * 16.31 + x * 3.81 + z) + 1) * 0.5
      const life = Math.min(1, Math.max(0, (age - 0.14 - variation * 0.11) * (1.52 + variation * 0.32)))
      const fade = MathUtils.smoothstep(life, 0, 0.14) * (1 - MathUtils.smoothstep(life, 0.52, 1))
      if (fade <= 0) continue
      const travel = life * (0.54 + variation * 1.19) * profile.strength
      const launch = 0.48 + variation * 0.53
      const lift = (desert ? 0.39 : 0.61) * Math.sin(Math.PI * life) * (launch + (kind === 'summon' ? 0.27 : 0))
      transform.position.set(x + Math.cos(scatter) * (launch + travel) + dx * life * 0.63,
        y + 0.045 + lift, z + Math.sin(scatter) * (launch + travel) + dz * life * 0.63)
      transform.rotation.set(life * 7 + scatter, scatter, life * 5 + i)
      const size = (desert ? 0.071 : machine ? 0.045 : 0.056) * (0.72 + variation * 0.56) * fade
      transform.scale.set(size * (machine ? 1.75 : 1.29), size * (desert ? 0.58 : 0.25), size)
      transform.updateMatrix()
      chips.setMatrixAt(start, transform.matrix)
      chips.setColorAt(start, tint.copy(palette[i % palette.length]).multiplyScalar(0.84 + variation * 0.16))
      start += 1
    }
    return start
  }

  function update(seconds: number, windTime: number, reduced: boolean): number {
    gusts.arenaTime.value = windTime
    gusts.arenaWind.value = reduced ? 0 : 1
    let count = 0
    let visiblePulses = 0
    let energy = 0
    for (let i = pulses.length - 1; i >= 0; i -= 1) {
      const pulse = pulses[i]
      const { radius, strength, duration } = profiles[pulse.kind]
      const age = (seconds - pulse.at) / duration
      if (age < 0) continue
      if (age >= 1) {
        pulses.splice(i, 1)
        continue
      }
      if (visiblePulses < ARENA_PULSE_LIMIT) {
        gusts.arenaPulses.value[visiblePulses].set(pulse.x, pulse.z, radius, strength)
        gusts.arenaPulseDirections.value[visiblePulses].set(pulse.dx, pulse.dz, age, 0)
        visiblePulses += 1
      }
      energy = Math.max(energy, Math.sin(Math.PI * age) * strength)
      count = drawDebris(pulse, age, count)
    }
    gusts.arenaPulseCount.value = visiblePulses
    for (let i = visiblePulses; i < ARENA_PULSE_LIMIT; i += 1) gusts.arenaPulses.value[i].w = 0
    chips.count = count
    if (count) {
      chips.instanceMatrix.needsUpdate = true
      if (chips.instanceColor) chips.instanceColor.needsUpdate = true
    }
    return Math.min(1, energy)
  }

  return { gusts, chips, react, reactToEffect, clearReactions, update }
}
