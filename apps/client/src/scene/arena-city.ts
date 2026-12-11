import {
  Color, InstancedBufferAttribute, InstancedBufferGeometry, InstancedMesh, MathUtils, Matrix4, Mesh,
  MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, ShaderMaterial, UniformsLib, UniformsUtils,
} from 'three'
import type { Group, Texture } from 'three'
import { Sculpt } from './sculpt.ts'
import type { Point } from './sculpt.ts'

const GROUND_Y = -0.77
const TURN = 2 * Math.PI
const FRONT_DISC: Point = [Math.PI / 2, 0, 0]
const SIDES = [-1, 1] as const

const slate = 0x2e3a46
const recess = 0x17232c
const iron = 0x364c5e
const steel = 0x4c6b80
const blue = 0x385970
const edge = 0x73909e
const brass = 0xa77948
const gold = 0xd2a369
const copper = 0x8e5e46
const amber = 0xf0be7b
const cyan = 0x91d7df

type Footprint = readonly [x: number, z: number, width: number, depth: number, yaw?: number]

interface Building {
  group: Group
  width: number
  depth: number
}

interface Rotor {
  group: Group
  speed: number
  rest: number
}

function plinth(s: Sculpt, { group, width, depth }: Building): void {
  s.bevel(group, slate, [0, 0.08, 0], [width, 0.16, depth])
  s.bevel(group, brass, [0, 0.17, 0], [width * 0.94, 0.045, depth * 0.94], undefined, 'metal')
  s.bevel(group, iron, [0, 0.21, 0], [width * 0.89, 0.08, depth * 0.89], undefined, 'metal')
}

function windows(s: Sculpt, parent: Group, at: Point, width: number, height: number, count: number,
  light: number, rotation?: Point): void {
  const bank = s.group(parent, at, rotation)
  s.bevel(bank, brass, [0, 0, 0], [width, height, 0.070], undefined, 'metal')
  s.bevel(bank, recess, [0, 0, 0.035], [width * 0.87, height * 0.86, 0.042])
  const pitch = width * 0.79 / count
  for (let i = 0; i < count; i += 1) {
    const x = (i - (count - 1) / 2) * pitch
    s.bevel(bank, light, [x, 0.015 * height, 0.061], [pitch * 0.54, height * 0.68, 0.016], undefined, 'glow')
  }
  s.bevel(bank, iron, [0, -height * 0.17, 0.072], [width * 0.90, 0.033, 0.030], undefined, 'metal')
}

function relayTower(s: Sculpt, building: Building, height: number, enamel: number): void {
  plinth(s, building)
  const { group, width: w, depth: d } = building
  const front = d * 0.37
  const shoulder = height * 0.69
  s.bevel(group, enamel, [0, (shoulder + 0.23) / 2, 0], [w * 0.76, shoulder - 0.23, d * 0.74], undefined, 'metal')
  s.bevel(group, iron, [0, height * 0.29, 0], [w * 0.83, 0.12, d * 0.82], undefined, 'metal')
  s.bevel(group, brass, [0, shoulder, 0], [w * 0.90, 0.077, d * 0.88], undefined, 'trim')
  s.bevel(group, steel, [0, shoulder + 0.075, 0], [w * 0.81, 0.106, d * 0.81], undefined, 'metal')

  windows(s, group, [0, height * 0.51, front], w * 0.60, height * 0.26, 3, amber)
  windows(s, group, [w * 0.38, height * 0.49, 0], d * 0.53, height * 0.26, 2, 0x78bec9, [0, Math.PI / 2, 0])
  s.bevel(group, recess, [0, height * 0.21, front], [w * 0.42, height * 0.16, 0.076])
  s.bevel(group, edge, [0, height * 0.25, front + 0.047], [w * 0.39, 0.045, 0.045], undefined, 'metal')
  for (const side of SIDES) {
    s.bevel(group, brass, [side * w * 0.34, height * 0.47, front - 0.008],
      [w * 0.058, height * 0.37, 0.106], undefined, 'metal')
  }

  s.relief(group, enamel, [
    [-w * 0.27, shoulder], [w * 0.27, shoulder], [w * 0.27, height * 0.79],
    [w * 0.12, height * 0.88], [-w * 0.21, height * 0.88], [-w * 0.27, height * 0.81],
  ], d * 0.57, [0, 0, -d * 0.06], undefined, 'metal')
  windows(s, group, [-w * 0.032, height * 0.79, d * 0.238], w * 0.33, height * 0.10, 2, cyan)
  s.bevel(group, brass, [-w * 0.046, height * 0.887, -d * 0.063], [w * 0.36, 0.053, d * 0.59], undefined, 'trim')
  s.disc(group, iron, [-w * 0.133, height * 0.923, 0], [0.067, 0.10, height * 0.061], undefined, 'metal')
  s.disc(group, gold, [-w * 0.133, height * 0.966, 0], [0.021, 0.039, height * 0.083], undefined, 'trim')
  s.facet(group, cyan, [-w * 0.133, height * 1.015, 0], [0.040, 0.057, 0.040], undefined, 'glow')
}

function pressureTower(s: Sculpt, building: Building, height: number, enamel: number): void {
  plinth(s, building)
  const { group, width: w, depth: d } = building
  const x = -w * 0.12
  const r = Math.min(w, d) * 0.33
  s.bevel(group, iron, [0, 0.34, 0], [w * 0.82, 0.25, d * 0.80], undefined, 'metal')
  s.lathe(group, enamel, [x, 0, 0], [
    [0, 0.43], [r * 0.88, 0.43], [r, height * 0.27], [r, height * 0.67],
    [r * 0.89, height * 0.76], [r * 0.56, height * 0.83], [r * 0.56, height * 0.94],
  ], undefined, 'metal')
  for (const y of [0.30, 0.60, 0.67]) {
    s.disc(group, y === 0.67 ? gold : brass, [x, height * y, 0], [r * 1.046, r * 1.046, 0.068], undefined, 'trim')
  }
  s.lathe(group, copper, [x, 0, 0], [
    [r * 0.56, height * 0.905], [r * 0.65, height * 0.94], [r * 0.65, height],
    [r * 0.43, height], [r * 0.41, height * 0.92], [0, height * 0.92],
  ], undefined, 'metal')
  s.disc(group, recess, [x, height * 0.925, 0], [r * 0.43, r * 0.43, 0.017])
  for (const yaw of [-0.38, 0, 0.38]) {
    windows(s, group, [x + r * 0.984 * Math.sin(yaw), height * 0.452, r * 0.984 * Math.cos(yaw)],
      r * 0.33, height * 0.20, 1, amber, [0, yaw, 0])
  }

  const pipeX = w * 0.29
  const pipeZ = d * 0.25
  s.tube(group, copper, [
    [pipeX - 0.17, 0.40, pipeZ], [pipeX + 0.025, 0.57, pipeZ], [pipeX + 0.025, height * 0.72, pipeZ],
    [pipeX - 0.044, height * 0.80, pipeZ], [x + r * 0.62, height * 0.80, r * 0.41],
  ], 0.092, 'metal')
  for (const y of [0.60, height * 0.48, height * 0.70]) {
    s.disc(group, brass, [pipeX + 0.025, y, pipeZ], [0.119, 0.119, 0.062], undefined, 'trim')
  }
  s.bevel(group, steel, [w * 0.27, 0.59, -d * 0.18], [w * 0.37, 0.51, d * 0.42], undefined, 'metal')
  s.disc(group, gold, [w * 0.27, 0.875, -d * 0.18], [0.13, 0.19, 0.071], undefined, 'trim')
}

function exhaustFan(s: Sculpt, wall: Group, at: Point, radius: number, speed: number): Rotor {
  const housing = s.group(wall, at)
  s.lathe(housing, edge, [0, 0, 0], [
    [0, -0.070], [radius * 1.12, -0.070], [radius * 1.12, 0.069], [radius, 0.113],
    [radius * 0.88, 0.113], [radius * 0.82, -0.027], [0, -0.027],
  ], FRONT_DISC, 'metal')
  s.disc(housing, recess, [0, 0, -0.014], [radius * 0.92, radius * 0.92, 0.026], FRONT_DISC)
  for (let i = 0; i < 4; i += 1) {
    const angle = (i + 0.5) * TURN / 4
    s.disc(housing, gold, [Math.cos(angle) * radius, Math.sin(angle) * radius, 0.101],
      [0.031, 0.043, 0.037], FRONT_DISC, 'trim')
  }

  const rotor = s.joint(housing, 'blade', [0, 0, 0.068])
  rotor.name = 'Exhaust fan'
  const blade = [
    [0.12, -0.08], [0.46, -0.31], [0.80, -0.29], [0.84, -0.02], [0.62, 0.15], [0.19, 0.13],
  ] as const
  for (let i = 0; i < 5; i += 1) {
    s.relief(rotor, brass, blade.map(([x, y]) => [x * radius, y * radius]), 0.039,
      [0, 0, 0], [0, 0, i * TURN / 5], 'metal')
  }
  s.disc(rotor, iron, [0, 0, 0.03], [radius * 0.26, radius * 0.30, 0.085], FRONT_DISC, 'metal')
  s.disc(rotor, gold, [0, 0, 0.085], [radius * 0.11, radius * 0.15, 0.053], FRONT_DISC, 'trim')
  return { group: rotor, speed, rest: 0.31 }
}

function turbineHall(s: Sculpt, building: Building, height: number, speed: number): Rotor {
  plinth(s, building)
  const { group, width: w, depth: d } = building
  const eave = height * 0.76
  const front = d * 0.40
  s.bevel(group, blue, [0, (eave + 0.23) / 2, 0], [w * 0.83, eave - 0.23, d * 0.80], undefined, 'metal')
  s.bevel(group, brass, [0, eave, 0], [w * 0.93, 0.10, d * 0.87], undefined, 'metal')
  const roof = [
    [-w * 0.44, eave], [w * 0.44, eave], [w * 0.44, eave + 0.055],
    [0, height * 0.97], [0, eave + 0.055], [-w * 0.44, height],
  ] as const
  s.relief(group, iron, roof, d * 0.77, [0, 0.026, -0.02], undefined, 'metal')
  for (const [left, right, top] of [[-w * 0.44, 0, height], [0, w * 0.44, height * 0.97]]) {
    const rise = top - eave - 0.055
    s.bevel(group, steel, [(left + right) / 2, eave + 0.069 + rise / 2, -0.02],
      [Math.hypot(right - left, rise) + 0.054, 0.057, d * 0.85], [0, 0, -Math.atan2(rise, right - left)], 'trim')
  }

  for (const x of [-w * 0.38, w * 0.045, w * 0.38]) {
    s.bevel(group, edge, [x, (eave + 0.25) / 2, front], [0.097, eave - 0.25, 0.135], undefined, 'metal')
  }
  windows(s, group, [w * 0.211, height * 0.51, front], w * 0.27, height * 0.35, 2, amber)
  windows(s, group, [w * 0.42, height * 0.57, -d * 0.09], d * 0.49, height * 0.26, 3, 0x7bb8c4, [0, Math.PI / 2, 0])
  s.tube(group, copper, [
    [w * 0.32, 0.28, front + 0.17], [w * 0.37, 0.48, front + 0.17],
    [w * 0.46, 0.52, d * 0.29], [w * 0.47, 0.52, -d * 0.30],
  ], 0.064, 'metal')
  s.disc(group, brass, [w * 0.47, 0.52, -d * 0.20], [0.093, 0.093, 0.056], FRONT_DISC, 'trim')
  return exhaustFan(s, group, [-w * 0.166, height * 0.48, front], w * 0.167, speed)
}

function gear(s: Sculpt, parent: Group, at: Point, teeth: number, scale: number, speed: number, rest: number): Rotor {
  const wheel = s.joint(parent, 'wheel', at)
  wheel.scale.setScalar(scale)

  s.lathe(wheel, brass, [0, 0, 0], [
    [0.79, -0.076], [0.98, -0.076], [1.01, -0.047], [1.01, 0.050],
    [0.96, 0.095], [0.82, 0.095], [0.79, 0.055], [0.79, -0.076],
  ], FRONT_DISC, 'metal')
  s.lathe(wheel, gold, [0, 0, 0], [
    [0.83, 0.091], [0.94, 0.091], [0.92, 0.118], [0.845, 0.118], [0.83, 0.091],
  ], FRONT_DISC, 'trim')
  const halfTooth = 2.1 / teeth
  for (let i = 0; i < teeth; i += 1) {
    const angle = i * TURN / teeth
    s.relief(wheel, i % 3 === 0 ? gold : brass, [
      [-halfTooth, -0.066], [halfTooth, -0.066], [halfTooth * 0.73, 0.064], [-halfTooth * 0.73, 0.064],
    ], 0.146, [1.024 * Math.cos(angle), 1.024 * Math.sin(angle), -0.002], [0, 0, angle - Math.PI / 2], 'metal')
  }

  const spokes = teeth > 16 ? 6 : 4
  for (let i = 0; i < spokes; i += 1) {
    const angle = i * TURN / spokes
    s.relief(wheel, steel, [
      [0.21, -0.098], [0.57, -0.083], [0.86, -0.133], [0.87, 0.029], [0.57, 0.071], [0.23, 0.10],
    ], 0.119, [0, 0, 0], [0, 0, angle], 'metal')
    s.disc(wheel, gold, [0.885 * Math.cos(angle), 0.885 * Math.sin(angle), 0.126],
      [0.035, 0.046, 0.030], FRONT_DISC, 'metal')
  }
  s.lathe(wheel, iron, [0, 0, 0], [
    [0, -0.18], [0.25, -0.18], [0.32, -0.059], [0.32, 0.099], [0.26, 0.163], [0, 0.163],
  ], FRONT_DISC, 'metal')
  s.disc(wheel, gold, [0, 0, 0.172], [0.218, 0.26, 0.082], FRONT_DISC, 'trim')
  s.disc(wheel, recess, [0, 0, 0.218], [0.177, 0.184, 0.038], FRONT_DISC)
  return { group: wheel, speed, rest }
}

function pumpingStation(s: Sculpt, building: Building): Rotor[] {
  plinth(s, building)
  const { group } = building
  s.bevel(group, blue, [0, 0.42, 0.06], [2.53, 0.39, 1.28], undefined, 'metal')
  s.bevel(group, brass, [0, 0.59, 0.05], [2.59, 0.066, 1.33], undefined, 'trim')
  windows(s, group, [-0.49, 0.417, 0.708], 0.93, 0.21, 4, amber)
  s.relief(group, iron, [
    [-0.56, 0.42], [0.56, 0.42], [0.41, 0.98], [0.22, 1.79], [-0.22, 1.79], [-0.41, 0.98],
  ], 0.38, [0, 0, -0.13], undefined, 'metal')
  s.disc(group, steel, [0, 1.64, 0.37], [0.34, 0.37, 0.77], FRONT_DISC, 'metal')
  s.disc(group, brass, [0, 1.64, 0.68], [0.40, 0.40, 0.098], FRONT_DISC, 'trim')

  for (const side of SIDES) {
    const pier = s.group(group, [side * 1.30, 0, 0.079])
    s.relief(pier, blue, [
      [-0.33, 0.24], [0.33, 0.24], [0.26, 1.23], [0.13, 1.81], [-0.13, 1.81], [-0.26, 1.23],
    ], 0.66, [0, 0, 0], undefined, 'metal')
    s.bevel(pier, iron, [0, 0.51, 0.017], [0.69, 0.20, 0.78], undefined, 'metal')
    s.bevel(pier, brass, [0, 1.25, 0], [0.56, 0.091, 0.71], undefined, 'trim')
    s.bevel(pier, edge, [0, 1.78, 0], [0.32, 0.10, 0.72], undefined, 'metal')
    windows(s, pier, [side * 0.027, 1.02, 0.348], 0.30, 0.29, 2, 0x8ebdc0)
    s.tube(group, copper, [
      [side * 1.49, 0.30, -0.39], [side * 1.58, 0.56, -0.39], [side * 1.58, 1.46, -0.39],
      [side * 1.49, 1.76, -0.43], [side * 1.23, 1.88, -0.49], [side * 0.95, 1.88, -0.49],
    ], 0.112, 'metal')
    s.disc(group, gold, [side * 1.58, 0.74, -0.39], [0.146, 0.146, 0.072], undefined, 'trim')
    s.disc(group, brass, [side * 1.23, 1.875, -0.49], [0.15, 0.15, 0.081], [0, 0, Math.PI / 2], 'metal')
    s.bevel(group, iron, [side * 0.91, 1.76, -0.50], [0.27, 0.36, 0.32], undefined, 'metal')
  }

  const flywheel = gear(s, group, [0, 1.64, 0.87], 22, 1, -0.30, 0.09)
  flywheel.group.name = 'Pumping station flywheel'
  s.lathe(flywheel.group, cyan, [0, 0, 0.23], [
    [0, 0], [0.148, 0], [0.148, 0.023], [0.107, 0.061], [0.047, 0.078], [0, 0.078],
  ], FRONT_DISC, 'glow')
  s.torus(flywheel.group, 0xbcf1eb, [0, 0, 0.272], 0.123, 0.012, undefined, 'glow')
  s.disc(group, iron, [1.30, 0.668, 0.63], [0.26, 0.29, 0.45], FRONT_DISC, 'metal')
  const pinion = gear(s, group, [1.30, 0.668, 0.87], 11, 0.5, 0.60, 0.175)
  pinion.group.name = 'Pumping station pinion'
  s.disc(pinion.group, edge, [0, 0, 0.248], [0.086, 0.13, 0.066], FRONT_DISC, 'trim')
  return [flywheel, pinion]
}

function catwalk(s: Sculpt, street: Group, from: Point, to: Point): void {
  const dx = to[0] - from[0]
  const dz = to[2] - from[2]
  const length = Math.hypot(dx, dz)
  const span = s.group(street, [(from[0] + to[0]) / 2, from[1], (from[2] + to[2]) / 2], [0, -Math.atan2(dz, dx), 0])
  s.bevel(span, iron, [0, 0, 0], [length, 0.14, 0.52], undefined, 'metal')
  for (const side of SIDES) {
    const z = side * 0.24
    s.bevel(span, brass, [0, 0.37, z], [length, 0.050, 0.048], undefined, 'trim')
    s.bevel(span, edge, [0, 0.061, z], [length, 0.071, 0.061], undefined, 'metal')
    const pitch = length / 5
    const rise = 0.31
    for (let i = 0; i < 5; i += 1) {
      const x = -length / 2 + pitch * i
      s.bevel(span, edge, [x, 0.21, z], [0.048, 0.34, 0.048], undefined, 'metal')
      s.bevel(span, brass, [x + pitch / 2, 0.22, z], [Math.hypot(pitch, rise), 0.035, 0.041],
        [0, 0, (i % 2 === 0 ? 1 : -1) * Math.atan2(rise, pitch)], 'metal')
    }
  }
  s.tube(span, copper, [[-length / 2, -0.16, 0.14], [length / 2, -0.16, 0.14]], 0.077, 'metal')
  s.tube(span, brass, [[-length / 2, -0.16, -0.09], [length / 2, -0.16, -0.09]], 0.061, 'metal')
}

function utilityPump(s: Sculpt, building: Building): void {
  const { group, width: w, depth: d } = building
  s.bevel(group, slate, [0, 0.062, 0], [w, 0.124, d])
  s.bevel(group, blue, [-w * 0.17, 0.359, -d * 0.06], [w * 0.48, 0.57, d * 0.69], undefined, 'metal')
  s.bevel(group, brass, [-w * 0.17, 0.658, -d * 0.06], [w * 0.56, 0.10, d * 0.76], undefined, 'trim')
  windows(s, group, [-w * 0.17, 0.424, d * 0.294], w * 0.32, 0.29, 2, amber)
  s.tube(group, copper, [
    [-w * 0.19, 0.79, -d * 0.11], [w * 0.17, 0.79, -d * 0.11], [w * 0.29, 0.65, -d * 0.11],
    [w * 0.29, 0.30, -d * 0.11], [w * 0.25, 0.21, d * 0.21],
  ], 0.083, 'metal')
  s.disc(group, iron, [-w * 0.18, 0.744, -d * 0.11], [0.130, 0.14, 0.076], undefined, 'metal')
  s.disc(group, gold, [w * 0.29, 0.49, -d * 0.11], [0.114, 0.114, 0.078], undefined, 'trim')
  s.disc(group, brass, [w * 0.29, 0.49, d * 0.048], [0.049, 0.054, d * 0.30], FRONT_DISC, 'metal')
  const handleZ = d * 0.18
  s.torus(group, gold, [w * 0.29, 0.49, handleZ], 0.120, 0.022, undefined, 'trim')
  for (const angle of [0, TURN / 3, TURN * 2 / 3]) {
    const r = 0.058
    s.bevel(group, brass, [w * 0.29 + r * Math.cos(angle), 0.49 + r * Math.sin(angle), handleZ],
      [0.115, 0.032, 0.028], [0, 0, angle], 'metal')
  }
}

function serviceGrate(s: Sculpt, street: Group, at: Point, yaw: number): void {
  const grate = s.group(street, at, [0, yaw, 0])
  s.bevel(grate, iron, [0, 0.04, 0], [0.77, 0.08, 0.91], undefined, 'metal')
  s.bevel(grate, recess, [0, 0.08, 0], [0.63, 0.039, 0.76])
  for (let i = -3; i <= 3; i += 1) {
    s.bevel(grate, i % 3 === 0 ? brass : edge, [0, 0.108, i * 0.102], [0.62, 0.049, 0.045], undefined, 'metal')
  }
}

function streetConduit(s: Sculpt, street: Group): void {
  const run = s.group(street, [10.29, 0, 0.82], [0, 0.10, 0])
  s.bevel(run, slate, [0, 0.055, 1.17], [0.65, 0.11, 0.51])
  s.bevel(run, iron, [0, 0.144, 1.17], [0.53, 0.13, 0.36], undefined, 'metal')
  for (const z of [-0.55, 0.46]) {
    s.bevel(run, slate, [0, 0.074, z], [0.63, 0.148, 0.23])
  }
  for (const side of SIDES) {
    const x = side * 0.13
    s.tube(run, side < 0 ? brass : copper, [
      [x, 0.32, -1.45], [x, 0.216, -1.06], [x, 0.216, 0.72], [x, 0.163, 1.10],
    ], 0.071, 'metal')
    for (const z of [-0.55, 0.46]) {
      s.disc(run, gold, [x, 0.213, z], [0.094, 0.094, 0.076], FRONT_DISC, 'trim')
    }
  }
}

type DistantBuilding = readonly [x: number, z: number, width: number, height: number, roof: 'stack' | 'step' | 'shed']

const DISTRICTS: readonly (readonly DistantBuilding[])[] = [
  [
    [-14.3, -7.42, 2.1, 2.8, 'stack'], [-11.07, -8.12, 1.68, 2.42, 'step'],
    [-7.02, -9.05, 1.45, 1.63, 'shed'], [-2.83, -9.72, 1.77, 1.76, 'step'],
    [0.53, -10.38, 1.39, 1.41, 'stack'], [3.85, -10.91, 1.69, 1.73, 'shed'],
    [6.05, -13.45, 1.66, 1.82, 'step'], [8.79, -12.96, 1.86, 2.19, 'stack'],
    [11.42, -11.8, 1.92, 2.5, 'shed'], [14.08, -12.54, 2.3, 2.67, 'step'],
  ],
  [
    [-15.87, -10.82, 2.1, 2.83, 'step'], [-10.52, -12.2, 2.02, 2.51, 'shed'],
    [-6.20, -13.95, 1.85, 2.96, 'stack'], [-1.35, -14.72, 2.42, 2.51, 'step'],
    [2.82, -16.25, 2.48, 2.07, 'stack'], [7.02, -16.9, 2.24, 2.84, 'shed'],
    [10.87, -17.42, 2.38, 2.15, 'step'], [13.64, -15.54, 2.24, 2.71, 'stack'],
    [16.42, -13.90, 2.16, 2.40, 'shed'],
  ],
]

function distantBuilding(s: Sculpt, street: Group, site: DistantBuilding, far: boolean): void {
  const [x, z, w, h, roof] = site
  const d = w * 0.84
  const house = s.group(street, [x, 0, z], [0, x * 0.008, 0])
  const wall = far ? 0x4b606d : 0x3c5262
  const cap = far ? 0x596d78 : 0x50687a
  const band = far ? 0x656760 : 0x7a6d5a
  s.relief(house, wall, [[-w * 0.5, 0.022], [w * 0.5, 0.022], [w * 0.5, h * 0.72], [-w * 0.5, h * 0.72]],
    d - 0.044, [0, 0, 0])
  s.bevel(house, band, [0, h * 0.69, 0], [w * 1.05, 0.075, d * 1.06], undefined, 'metal')
  if (roof === 'stack') {
    for (const side of SIDES) {
      const top = side === 1 ? h : h * 0.9
      const px = w * 0.24 * side
      s.disc(house, cap, [px, (top + h * 0.68) / 2, -d * 0.08], [w * 0.118, w * 0.16, top - h * 0.68])
      s.disc(house, band, [px, top, -d * 0.08], [w * 0.14, w * 0.136, 0.075], undefined, 'metal')
    }
  } else if (roof === 'step') {
    s.relief(house, cap, [[-w * 0.42, h * 0.68], [w * 0.22, h * 0.68], [w * 0.22, h * 0.88],
      [w * 0.15, h * 0.93], [-w * 0.42, h * 0.93]], d * 0.67, [0, 0, -d * 0.10])
    s.bevel(house, band, [-w * 0.12, h * 0.96, -d * 0.12], [w * 0.36, h * 0.08, d * 0.39], undefined, 'metal')
  } else {
    s.relief(house, cap, [[-w * 0.47, h * 0.70], [w * 0.47, h * 0.70], [w * 0.47, h * 0.81], [-w * 0.47, h]],
      d * 0.94, [0, 0, 0])
  }
  for (let i = -1; i <= 1; i += 1) {
    const light = far ? 0x667e85 : i === 0 ? 0xa68764 : 0x64949b
    s.bevel(house, light, [i * w * 0.235, h * 0.51, d / 2], [w * 0.083, h * 0.20, 0.030], undefined, 'glow')
  }
}

function contactShadows(texture: Texture, footprints: readonly Footprint[]): InstancedMesh {
  const shadows = new InstancedMesh(new PlaneGeometry().rotateX(-Math.PI / 2), new MeshBasicMaterial({
    map: texture, color: 0x080d11, opacity: 0.54, transparent: true, depthWrite: false,
  }), footprints.length)
  const rotation = new Matrix4()
  const scale = new Matrix4()
  footprints.forEach(([x, z, w, d, yaw = 0], i) => {
    rotation.makeRotationY(yaw).multiply(scale.makeScale(w * 1.65, 1, d * 1.79))
    shadows.setMatrixAt(i, rotation.setPosition(x, GROUND_Y + 0.008, z + 0.07))
  })
  shadows.name = 'City contact shadows'
  return shadows
}

function createSteam(vents: readonly Point[]) {
  const plane = new PlaneGeometry()
  const geometry = new InstancedBufferGeometry()
  geometry.setIndex(plane.getIndex())
  geometry.setAttribute('position', plane.getAttribute('position'))
  geometry.setAttribute('uv', plane.getAttribute('uv'))
  geometry.instanceCount = vents.length * 7
  const outlets: number[] = []
  const cycles: number[] = []
  vents.forEach(([x, y, z], vent) => {
    for (let i = 0; i < 7; i += 1) {
      outlets.push(x, y, z)
      cycles.push(i / 7 + vent * 0.47, (i % 3 - 1) * 0.21, 0.87 + ((i + vent) % 4) * 0.11)
    }
  })
  geometry.setAttribute('outlet', new InstancedBufferAttribute(new Float32Array(outlets), 3))
  geometry.setAttribute('cycle', new InstancedBufferAttribute(new Float32Array(cycles), 3))
  plane.dispose()

  const uniforms = UniformsUtils.merge([UniformsLib.fog, {
    steamTime: { value: 0 }, steamPressure: { value: 0 }, steamColor: { value: new Color(0xc0d5d9) },
  }])
  const material = new ShaderMaterial({
    fog: true, transparent: true, depthWrite: false, uniforms,
    vertexShader: /* glsl */ `
      #include <fog_pars_vertex>
      attribute vec3 outlet;
      attribute vec3 cycle;
      uniform float steamTime;
      uniform float steamPressure;
      varying vec2 puff;
      varying float opacity;

      void main() {
        float age = fract(steamTime * 0.34 + cycle.x);
        vec3 center = outlet + vec3(age * (cycle.y + age * 0.67), age * (1.75 + steamPressure * 0.54), age * -0.28);
        vec4 mvPosition = modelViewMatrix * vec4(center, 1.0);
        mvPosition.xy += position.xy * (0.25 + age * 1.34) * cycle.z;
        gl_Position = projectionMatrix * mvPosition;
        puff = uv * 2.0 - 1.0;
        opacity = smoothstep(0.0, 0.15, age) * (1.0 - smoothstep(0.32, 1.0, age)) * (0.17 + steamPressure * 0.11);
        #include <fog_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      #include <fog_pars_fragment>
      uniform vec3 steamColor;
      varying vec2 puff;
      varying float opacity;

      void main() {
        vec2 drift = vec2(puff.x + sin(puff.y * 5.0) * 0.13, puff.y + sin(puff.x * 4.5) * 0.07);
        float body = 1.0 - smoothstep(0.08, 0.99, length(drift));
        gl_FragColor = vec4(steamColor, body * body * opacity);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }
    `,
  })
  const mesh = new Mesh(geometry, material)
  mesh.frustumCulled = false
  mesh.name = 'City steam'
  return { mesh, uniforms }
}

export function createCityScenery(shadowMap: Texture | null): {
  group: Group
  update(seconds: number, energy: number, reduced: boolean, impulse?: number): void
} {
  const s = new Sculpt()
  const street = s.group(s.root, [0, GROUND_Y, 0])
  const footprints: Footprint[] = []
  const plot = (site: Footprint): Building => {
    const [x, z, width, depth, yaw = 0] = site
    footprints.push(site)
    return { group: s.group(street, [x, 0, z], [0, yaw, 0]), width, depth }
  }

  const vents: Point[] = []
  const tower = (site: Footprint, height: number, enamel: number) => {
    pressureTower(s, plot(site), height, enamel)
    const [x, z, w, , yaw = 0] = site
    vents.push([x - w * 0.12 * Math.cos(yaw), GROUND_Y + height * 0.98, z + w * 0.12 * Math.sin(yaw)])
  }

  const rotors = pumpingStation(s, plot([-4.26, -6.66, 3.58, 1.82, 0.11]))
  tower([-11.48, -4.99, 2.27, 2.05, -0.19], 3.18, 0x4c6e7b)
  relayTower(s, plot([-8.39, -6.78, 1.89, 1.75, 0.10]), 2.66, blue)
  tower([-0.96, -8.38, 1.73, 1.65, -0.13], 2.39, steel)
  relayTower(s, plot([2.16, -8.22, 1.91, 1.77, 0.15]), 2.68, 0x3f6474)
  rotors.push(turbineHall(s, plot([-10.71, -1.57, 2.32, 1.76, 0.18]), 2.33, 0.77))
  rotors.push(turbineHall(s, plot([10.60, -3.81, 2.44, 2.01, -0.19]), 2.43, -0.68))
  tower([12.29, -6.72, 1.94, 1.84, -0.22], 3.18, 0x3e5f73)
  relayTower(s, plot([13.37, -9.30, 2.17, 2.03, -0.12]), 3.86, steel)

  catwalk(s, street, [-11.23, 1.52, -5.29], [-8.85, 1.52, -6.64])
  catwalk(s, street, [-0.98, 1.23, -8.52], [1.77, 1.23, -8.28])
  catwalk(s, street, [11.35, 1.24, -4.28], [12.07, 1.24, -6.65])
  utilityPump(s, plot([-10.20, 1.24, 1.51, 1.15, -0.19]))
  utilityPump(s, plot([10.32, -0.67, 1.56, 1.18, 0.18]))
  streetConduit(s, street)
  serviceGrate(s, street, [-10.63, 0, 2.71], 0.14)
  serviceGrate(s, street, [-12.95, 0, 1.78], -0.19)
  serviceGrate(s, street, [9.92, 0, 2.98], -0.07)
  serviceGrate(s, street, [12.84, 0, 0.09], -0.13)

  // Stagger the rear roofs above the street, with a gap across the far hero's silhouette.
  DISTRICTS.forEach((district, row) => district.forEach(site => distantBuilding(s, street, site, row > 0)))

  const lights = new MeshBasicMaterial({ vertexColors: true, toneMapped: false })
  const group = s.bake({
    matte: new MeshStandardMaterial({ vertexColors: true, metalness: 0.13, roughness: 0.84 }),
    metal: new MeshStandardMaterial({ vertexColors: true, metalness: 0.49, roughness: 0.50 }),
    trim: new MeshStandardMaterial({ vertexColors: true, metalness: 0.56, roughness: 0.36 }),
    glow: lights,
  })
  group.name = 'Machine city perimeter'
  if (shadowMap) group.add(contactShadows(shadowMap, footprints))
  const steam = createSteam(vents)
  group.add(steam.mesh)
  group.traverse(object => {
    if (object instanceof Mesh) object.raycast = () => {}
  })

  function update(seconds: number, energy: number, reduced: boolean, impulse = 0): void {
    for (const rotor of rotors) {
      rotor.group.rotation.z = rotor.rest + (reduced ? 0 : (seconds * rotor.speed) % TURN)
    }
    const flicker = reduced ? 0 : 0.038 * Math.sin(seconds * 1.36) + 0.12 * MathUtils.clamp(energy, 0, 1) + impulse * 0.11
    lights.color.setScalar(0.82 + flicker)
    steam.uniforms.steamTime.value = reduced ? 0 : seconds
    steam.uniforms.steamPressure.value = reduced ? 0 : energy + impulse * 0.64
  }

  update(0, 0, true)
  return { group, update }
}
