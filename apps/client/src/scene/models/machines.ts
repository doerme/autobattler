import { Euler, Quaternion, Vector3 } from 'three'
import type { Group } from 'three'
import type { Blueprint, Finish, Point, Sculpt } from '../sculpt'

const steel = 0x9bacb6
const iron = 0x445563
const rubber = 0x242936
const recess = 0x18232e
const brass = 0xcd9552
const ivory = 0xe8dbc1
const amber = 0xffb951
const ice = 0x79fff4
const copper = 0xb6653e
const leather = 0x705043
const wood = 0x74503b
const strawGold = 0xe8c16b

const sides = [-1, 1] as const
const turn = Math.PI * 2
const frontDisc: Point = [Math.PI / 2, 0, 0]
const axleDisc: Point = [0, 0, -Math.PI / 2]
const axleRing: Point = [0, Math.PI / 2, 0]
const topRing: Point = [-Math.PI / 2, 0, 0]
const patrolChevron = [[-1, 1], [0, 0.1], [1, 1], [0.92, -0.03], [0, -1], [-0.92, -0.03]] as const

function bolts(s: Sculpt, part: Group, points: readonly Point[], radius = 0.036, rotation = frontDisc): void {
  const hex = [[-1, 0], [-0.5, 0.866], [0.5, 0.866], [1, 0], [0.5, -0.866], [-0.5, -0.866]] as const
  for (const point of points) {
    const fastener = s.group(part, point, rotation)
    const spin = (point[0] * 3.1 + point[2] * 1.7) % 1.05
    s.disc(fastener, iron, [0, 0, 0], [radius * 1.01, radius * 1.14, radius * 0.22], undefined, 'metal')
    s.relief(fastener, brass, hex.map(([x, y]) => [x * radius * 0.83, y * radius * 0.83]), radius * 0.29,
      [0, -radius * 0.23, 0], [-Math.PI / 2, spin, 0], 'trim')
  }
}

function optic(s: Sculpt, part: Group, position: Point, radius: number, light: number, rotation?: Point): void {
  const socket = s.group(part, position, rotation)
  s.lathe(socket, recess, [0, 0, 0], [[0, -0.28], [1.10, -0.28], [1.10, -0.09], [0.99, 0.24],
    [0.75, 0.24], [0.65, 0.10], [0, 0.10]].map(([r, z]) => [r * radius, z * radius]), frontDisc, 'metal')
  s.lathe(socket, steel, [0, 0, 0], [[0.99, 0.17], [0.98, 0.35], [0.88, 0.48], [0.75, 0.46],
    [0.66, 0.25]].map(([r, z]) => [r * radius, z * radius]), frontDisc, 'trim')
  s.lathe(socket, light, [0, 0, 0], [[0.61, 0.12], [0.61, 0.22], [0.43, 0.34], [0.23, 0.39],
    [0, 0.41]].map(([r, z]) => [r * radius, z * radius]), frontDisc, 'glow')
  s.facet(socket, 0xfff5e3, [-radius * 0.16, radius * 0.19, radius * 0.39],
    [radius * 0.19, radius * 0.061, radius * 0.036], [0, 0, 0.47], 'glow')
}

function grille(s: Sculpt, part: Group, position: Point, width: number, height: number, rotation?: Point): void {
  const vent = s.group(part, position, rotation)
  const outline = [[-0.50, -0.30], [-0.41, -0.50], [0.41, -0.50], [0.50, -0.30],
    [0.50, 0.30], [0.41, 0.50], [-0.41, 0.50], [-0.50, 0.30]] as const
  s.relief(vent, iron, outline.map(([x, y]) => [x * width, y * height]), 0.053, [0, 0, 0], undefined, 'metal')
  s.relief(vent, recess, outline.map(([x, y]) => [x * width * 0.89, y * height * 0.79]), 0.017, [0, 0, 0.036])
  for (const row of [-1, 0, 1]) {
    const half = width * (row === 0 ? 0.412 : 0.375)
    const lip = height * 0.075
    s.relief(vent, steel, [[-half, -lip], [half, -lip], [half * 0.92, lip], [-half * 0.94, lip * 0.85]],
      0.020, [0, row * height * 0.243, 0.053], [-0.51, 0, 0], 'metal')
  }
}

function piston(s: Sculpt, part: Group, from: Point, to: Point, radius: number, casing = iron): void {
  const travel = new Vector3().subVectors(new Vector3(...to), new Vector3(...from))
  const length = travel.length()
  const angles = new Euler().setFromQuaternion(new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), travel.normalize()))
  const rotation: Point = [angles.x, angles.y, angles.z]
  s.lathe(part, casing, from, [[0, 0], [0.91, 0], [1, 0.055], [1, 0.15], [0.84, 0.18],
    [0.84, 0.51], [0.99, 0.53], [0.99, 0.60], [0.83, 0.64], [0.50, 0.64]]
    .map(([r, y]) => [r * radius, y * length]), rotation, 'metal')
  s.lathe(part, steel, from, [[0.50, 0.64], [0.46, 0.68], [0.46, 0.92], [0.66, 0.94], [0.59, 1], [0, 1]]
    .map(([r, y]) => [r * radius, y * length]), rotation, 'metal')
}

function coil(s: Sculpt, part: Group, position: Point, radius: number, length: number, turns: number, rotation?: Point): void {
  const spring = s.group(part, position, rotation)
  const steps = turns * 10
  const points: Point[] = Array.from({ length: steps + 1 }, (_, index) => {
    const angle = index * turn / 10
    return [Math.cos(angle) * radius, index * length / steps, Math.sin(angle) * radius]
  })
  s.tube(spring, brass, points, radius * 0.20, 'trim')
}

function bearing(s: Sculpt, part: Group, at: Point, radius: number, side: number, enamel: number, capFinish: Finish = 'trim'): void {
  const rotation: Point = [0, 0, side * -Math.PI / 2]
  s.lathe(part, enamel, at, [[0.99, -0.17], [1, 0], [0.88, 0.10], [0.69, 0.10], [0.61, 0.045], [0, 0.045]]
    .map(([r, y]) => [r * radius, y * radius]), rotation, 'metal')
  s.lathe(part, brass, at, [[0.60, 0.045], [0.59, 0.18], [0.42, 0.27], [0.23, 0.24], [0.18, 0.11], [0, 0.11]]
    .map(([r, y]) => [r * radius, y * radius]), rotation, capFinish)
  for (const angle of [0.22, 2.31, 4.41]) {
    s.facet(part, steel, [at[0] + side * radius * 0.12, at[1] + Math.cos(angle) * radius * 0.77,
      at[2] + Math.sin(angle) * radius * 0.77], [radius * 0.092, radius * 0.11, radius * 0.11], undefined, 'metal')
  }
}

function wheel(s: Sculpt, part: Group, position: Point, side: number, radius: number, width: number, hub: number): void {
  const rim = s.joint(part, 'wheel', position, side)
  s.lathe(rim, rubber, [0, 0, 0], [[0, -0.5], [0.79, -0.5], [0.95, -0.40], [1, -0.22],
    [1, 0.22], [0.95, 0.40], [0.79, 0.5], [0, 0.5]].map(([r, x]) => [r * radius, x * width]), axleDisc)
  for (let index = 0; index < 8; index++) {
    const angle = index * turn / 8
    s.bevel(rim, iron, [0, Math.cos(angle) * radius, Math.sin(angle) * radius],
      [width * 0.91, 0.036, radius * 0.39], [angle, (index % 2 ? -1 : 1) * 0.19, 0], 'metal')
  }
  for (const face of side === 0 ? sides : [side]) {
    bearing(s, rim, [face * width * 0.51, 0, 0], radius * 0.77, face, hub)
  }
}

function track(s: Sculpt, part: Group, position: Point, side: number): void {
  const belt = s.group(part, position)
  const run = 0.55
  const radius = 0.27
  const width = 0.29
  const outline: [number, number][] = []
  for (const end of [1, -1]) {
    for (let index = 0; index <= 8; index++) {
      const angle = (index / 8 - 0.5) * Math.PI
      outline.push([end * (run + Math.cos(angle) * radius), end * Math.sin(angle) * radius])
    }
  }
  s.relief(belt, rubber, outline, width, [0, 0, 0], axleRing)
  for (const row of sides) {
    for (let index = -3; index <= 3; index++) {
      s.bevel(belt, iron, [0, row * radius, index * run / 3], [width + 0.03, 0.048, 0.139], undefined, 'metal')
    }
  }
  for (const end of sides) {
    for (const angle of [-Math.PI / 3, 0, Math.PI / 3]) {
      const y = Math.sin(angle)
      const z = end * Math.cos(angle)
      s.bevel(belt, iron, [0, y * radius, end * run + z * radius],
        [width + 0.03, 0.048, 0.139], [Math.atan2(z, y), 0, 0], 'metal')
    }
  }
  s.relief(belt, iron, [[-0.65, -0.095], [-0.55, -0.166], [0.55, -0.166], [0.65, -0.095],
    [0.65, 0.095], [0.55, 0.166], [-0.55, 0.166], [-0.65, 0.095]], 0.033,
    [side * width * 0.50, 0, 0], axleRing, 'metal')
  for (const z of [-run, 0, run]) {
    const roller = s.joint(belt, 'wheel', [side * width * 0.5, 0, z], side)
    bearing(s, roller, [side * 0.026, 0, 0], 0.188, side, steel)
  }
}

function sawBlade(s: Sculpt, part: Group): void {
  const outline: [number, number][] = []
  for (let index = 0; index < 14; index++) {
    for (const [offset, radius] of [[0, 0.36], [0.23, 0.45], [0.45, 0.425], [0.82, 0.36]]) {
      const angle = (index + offset) * turn / 14
      outline.push([Math.cos(angle) * radius, Math.sin(angle) * radius])
    }
  }
  s.relief(part, steel, outline, 0.052, [0, 0, 0], undefined, 'metal')
  s.torus(part, iron, [0, 0, 0.026], 0.29, 0.024, undefined, 'metal')
  s.disc(part, iron, [0, 0, 0.042], [0.19, 0.20, 0.069], frontDisc, 'metal')
  bolts(s, part, [[-0.121, 0, 0.084], [0.121, 0, 0.084], [0, 0.121, 0.084], [0, -0.121, 0.084]], 0.024)
  s.disc(part, brass, [0, 0, 0.093], [0.065, 0.087, 0.067], frontDisc, 'trim')
  for (const angle of [0.5, 2.6, 4.7]) {
    s.bevel(part, recess, [Math.cos(angle) * 0.245, Math.sin(angle) * 0.245, 0.032],
      [0.043, 0.10, 0.019], [0, 0, angle], 'metal')
  }
}

function kangarooHead(s: Sculpt, head: Group, size: number): void {
  const p = (x: number, y: number, z: number): Point => [x * size, y * size, z * size]
  s.ellipsoid(head, copper, p(0, 0.14, 0.01), p(0.25, 0.24, 0.25), [-0.16, 0, 0], 'metal')
  s.relief(head, ivory, [[-0.15, 0.06], [-0.07, 0.105], [0.09, 0.095], [0.16, 0.045], [0.13, -0.045],
    [0.061, -0.086], [-0.084, -0.087], [-0.148, -0.03]].map(([x, y]) => [x * size, y * size]),
    0.105 * size, p(0, 0.047, 0.291), [0.15, 0, 0], 'metal')
  s.bevel(head, iron, p(0, 0.092, 0.363), p(0.141, 0.091, 0.084), [-0.26, 0, 0], 'metal')
  for (const side of sides) {
    optic(s, head, p(side * 0.148, 0.177, 0.197), 0.074 * size, ice, [-0.20, side * 0.45, 0])
    bolts(s, head, [p(side * 0.105, 0.041, 0.347)], 0.021 * size)
    const ear = s.group(head, p(side * 0.126, 0.302, -0.078), [-0.22, 0, -side * 0.27])
    s.relief(ear, copper, [[-0.061, 0], [-0.086, 0.177], [-0.067, 0.302], [-0.011, 0.39], [0.047, 0.347],
      [0.084, 0.239], [0.071, 0.104], [0.041, 0]].map(([x, y]) => [x * size, y * size]), 0.097 * size, [0, 0, 0], undefined, 'metal')
    s.relief(ear, brass, [[-0.034, 0.103], [-0.041, 0.239], [-0.006, 0.328], [0.034, 0.245], [0.025, 0.132]]
      .map(([x, y]) => [x * size, y * size]), 0.019 * size, p(0, 0, 0.057), undefined, 'trim')
    s.disc(ear, iron, p(0, 0.041, 0), [0.059 * size, 0.059 * size, 0.145 * size], axleDisc, 'metal')
  }
}

function straw(s: Sculpt, part: Group, position: Point, length: number, rotation: Point): void {
  const tuft = s.group(part, position, rotation)
  for (let index = -2; index <= 2; index++) {
    const reach = length * (1 - Math.abs(index) * 0.14)
    s.tube(tuft, index % 2 === 0 ? strawGold : brass, [
      [index * 0.016, 0, 0],
      [index * 0.028, reach * 0.49, -index * 0.014],
      [index * 0.049, reach, index * 0.021 + 0.031],
    ], [0.016, 0.014, 0.004])
  }
}

export const machines: Record<string, Blueprint> = {
  // Sneed's Old Shredder
  BGS_006: {
    height: 1.82, span: 2.05, motion: 'roll',
    build(s) {
      const root = s.root
      const red = 0xa94938
      for (const side of sides) {
        track(s, root, [side * 0.66, 0.30, -0.12], side)
        s.bevel(root, red, [side * 0.65, 0.61, -0.14], [0.35, 0.13, 1.40], undefined, 'metal')
        const service = s.group(root, [side * 0.51, 0.98, -0.37], [-0.09, side * Math.PI / 2, 0])
        s.relief(service, 0x773d37, [[-0.32, -0.15], [0.26, -0.15], [0.31, -0.06], [0.28, 0.19],
          [-0.25, 0.19], [-0.32, 0.12]], 0.036, [0, 0, 0], undefined, 'metal')
        grille(s, service, [0, 0.024, 0.027], 0.39, 0.19)
        bolts(s, service, [[-0.25, 0.107, 0.028], [0.22, -0.093, 0.028]], 0.025)
      }
      s.bevel(root, iron, [0, 0.51, -0.10], [1.18, 0.42, 1.37], undefined, 'metal')
      s.bevel(root, red, [0, 0.93, -0.32], [1.04, 0.62, 0.96], [-0.09, 0, 0], 'metal')
      s.bevel(root, brass, [0, 1.25, -0.34], [1.04, 0.10, 0.86], [-0.09, 0, 0], 'trim')
      s.bevel(root, iron, [-0.10, 1.37, -0.34], [0.65, 0.20, 0.58], undefined, 'metal')
      const bumper = [[-0.52, 0.095], [0.52, 0.115], [0.62, 0.022], [0.58, -0.11], [0.333, -0.17],
        [-0.34, -0.18], [-0.62, -0.106], [-0.64, 0.016]] as const
      s.relief(root, iron, bumper, 0.13, [0, 0.54, 0.575], [-0.18, 0.02, 0], 'metal')
      s.relief(root, steel, bumper.map(([x, y]) => [x * 0.94, y * 0.71]), 0.034, [0, 0.516, 0.644], [-0.18, 0.02, 0], 'metal')
      bolts(s, root, [[-0.47, 0.558, 0.669], [0.45, 0.558, 0.647]], 0.04)
      grille(s, root, [-0.13, 1.11, 0.181], 0.55, 0.23)
      optic(s, root, [-0.44, 0.87, 0.248], 0.10, amber)
      bolts(s, root, [[-0.43, 1.31, 0.095], [0.43, 1.31, 0.095]])
      for (const x of [-0.36, 0.27]) {
        s.lathe(root, iron, [x, 1.23, -0.64], [[0.12, 0], [0.12, 0.07], [0.066, 0.11], [0.066, 0.44], [0.093, 0.47], [0.093, 0.52]], undefined, 'metal')
        s.disc(root, recess, [x, 1.744, -0.64], [0.067, 0.067, 0.013])
      }
      s.disc(root, iron, [-0.29, 1.50, -0.16], [0.107, 0.107, 0.065], undefined, 'metal')
      s.ellipsoid(root, amber, [-0.29, 1.58, -0.16], [0.066, 0.077, 0.066], undefined, 'glow')
      s.tube(root, iron, [[-0.53, 1.16, 0.04], [-0.54, 0.98, 0.43], [-0.28, 0.65, 0.54]], 0.044, 'metal')

      const arm = s.joint(root, 'arm', [0.34, 0.89, 0.19], 1)
      s.disc(arm, steel, [0.07, 0, 0], [0.17, 0.17, 0.22], axleDisc, 'metal')
      bearing(s, arm, [0.185, 0, 0], 0.139, 1, iron, 'metal')
      s.bevel(arm, red, [0.081, -0.026, 0.38], [0.23, 0.19, 0.81], [0.14, 0, 0], 'metal')
      piston(s, arm, [-0.047, 0.13, 0.06], [0.013, 0.045, 0.65], 0.066)
      const blade = s.group(arm, [0.045, -0.06, 0.61], [-0.28, 0.69, 0])
      sawBlade(s, s.joint(blade, 'blade', [0, 0, 0]))
      s.tube(blade, red, [[-0.46, 0.05, -0.037], [-0.35, 0.33, -0.037], [-0.12, 0.46, -0.037], [0.11, 0.47, -0.037]], 0.063, 'metal')
    },
  },

  // Piloted Shredder
  BGS_023: {
    height: 1.68, span: 1.88, motion: 'roll',
    build(s) {
      const root = s.root
      const yellow = 0xd39844
      const olive = 0x617257
      s.bevel(root, iron, [0, 0.39, -0.08], [1.14, 0.29, 1.22], undefined, 'metal')
      s.bevel(root, yellow, [0, 0.67, -0.02], [1.06, 0.40, 1.13], [-0.08, 0, 0], 'metal')
      s.bevel(root, olive, [0, 0.94, 0.35], [0.79, 0.23, 0.53], [-0.15, 0, 0], 'metal')
      grille(s, root, [0, 0.80, 0.62], 0.49, 0.24, [-0.17, 0, 0])
      for (const side of sides) {
        wheel(s, root, [side * 0.66, 0.407, -0.43], side, 0.38, 0.30, yellow)
        wheel(s, root, [side * 0.64, 0.286, 0.47], side, 0.26, 0.23, yellow)
        s.bevel(root, yellow, [side * 0.62, 0.83, -0.41], [0.40, 0.11, 0.67], undefined, 'metal')
        s.bevel(root, steel, [side * 0.54, 0.56, 0.35], [0.32, 0.08, 0.44], undefined, 'trim')
        optic(s, root, [side * 0.40, 0.66, 0.65], 0.078, amber)
      }

      const cab = s.group(root, [0, 0.98, -0.28])
      s.bevel(cab, olive, [0, 0.27, -0.15], [0.69, 0.56, 0.45], undefined, 'metal')
      s.bevel(cab, recess, [0, 0.29, 0.095], [0.61, 0.42, 0.065], [-0.20, 0, 0])
      const windscreen = s.group(cab, [0, 0.30, 0.135], [-0.20, 0, 0])
      s.bevel(windscreen, 0x78b6ad, [0, 0, 0], [0.52, 0.33, 0.041], undefined, 'metal')
      s.relief(windscreen, 0xaacebb, [[-0.251, 0.09], [-0.15, 0.156], [0.086, 0.156], [-0.252, -0.048]],
        0.006, [0, 0, 0.019], undefined, 'metal')
      s.bevel(windscreen, iron, [0.052, -0.062, 0.028], [0.030, 0.21, 0.016], [0, 0, -0.68], 'metal')
      s.bevel(windscreen, steel, [0.11, 0.008, 0.035], [0.025, 0.18, 0.014], [0, 0, 0.33], 'trim')
      s.bevel(cab, yellow, [0, 0.57, -0.084], [0.80, 0.13, 0.65], undefined, 'metal')
      for (const side of sides) {
        s.bevel(cab, iron, [side * 0.314, 0.30, 0.104], [0.080, 0.47, 0.085], [-0.20, 0, 0], 'metal')
        s.bevel(cab, 0x78b6ad, [side * 0.341, 0.34, -0.14], [0.024, 0.25, 0.24], undefined, 'metal')
        s.tube(cab, iron, [[side * 0.34, 0.33, 0.11], [side * 0.49, 0.31, 0.12]], 0.029, 'metal')
        s.bevel(cab, steel, [side * 0.52, 0.34, 0.12], [0.13, 0.14, 0.064], [0, side * 0.30, 0], 'trim')
      }
      s.tube(cab, steel, [[0.19, 0.59, -0.27], [0.24, 0.76, -0.29], [0.29, 0.91, -0.34]], 0.023, 'metal')
      s.ellipsoid(cab, amber, [0.29, 0.91, -0.34], [0.040, 0.044, 0.040], undefined, 'glow')

      s.bevel(root, olive, [0, 0.38, 0.74], [1.11, 0.22, 0.33], undefined, 'metal')
      s.disc(root, iron, [0, 0.29, 0.81], [0.162, 0.162, 1.07], axleDisc, 'metal')
      for (const x of [-0.47, -0.28, -0.09, 0.09, 0.28, 0.47]) {
        s.torus(root, steel, [x, 0.29, 0.81], 0.157, 0.027, axleRing, 'trim')
        s.bevel(root, brass, [x, 0.32, 0.956], [0.090, 0.105, 0.078], [-0.2, 0, x * 0.9], 'trim')
      }
    },
  },

  // Micro Machine
  BGS_027: {
    height: 1.34, span: 1.49, motion: 'stride',
    build(s) {
      const root = s.root
      const enamel = 0xba413d
      s.bevel(root, iron, [0, 0.62, -0.045], [0.69, 0.30, 0.47], undefined, 'metal')
      s.bevel(root, enamel, [0, 0.99, -0.02], [0.89, 0.58, 0.61], [-0.055, 0, 0], 'metal')
      const chest = s.group(root, [0, 0.99, 0.3], [-0.12, 0, 0])
      s.relief(chest, ivory, [[-0.34, 0.20], [0.34, 0.20], [0.32, -0.055], [0.18, -0.175], [-0.18, -0.175], [-0.32, -0.055]],
        0.078, [0, 0, 0], undefined, 'metal')
      grille(s, chest, [0, 0.016, 0.051], 0.40, 0.19)
      bolts(s, chest, [[-0.267, 0.125, 0.053], [0.267, 0.125, 0.053]], 0.027)
      for (const side of sides) {
        const leg = s.joint(root, 'leg', [side * 0.25, 0.61, -0.08], side)
        piston(s, leg, [0, 0, 0], [side * 0.033, -0.42, 0.066], 0.11)
        s.bevel(leg, enamel, [side * 0.03, -0.31, 0.11], [0.26, 0.24, 0.23], undefined, 'metal')
        s.bevel(leg, rubber, [side * 0.03, -0.546, 0.14], [0.32, 0.135, 0.51])
        s.bevel(leg, steel, [side * 0.03, -0.460, 0.22], [0.29, 0.131, 0.32], undefined, 'trim')
        const arm = s.joint(root, 'arm', [side * 0.48, 1.105, 0.01], side, [-0.15, 0, side * 0.19])
        s.disc(arm, iron, [0, 0, 0], [0.151, 0.151, 0.17], axleDisc, 'metal')
        bearing(s, arm, [side * 0.17, -0.07, 0.037], 0.094, side, iron)
        s.bevel(arm, ivory, [side * 0.076, 0.018, 0.006], [0.27, 0.22, 0.35], [0, 0, -side * 0.14], 'metal')
        s.bevel(arm, enamel, [side * 0.092, -0.30, 0.049], [0.26, 0.34, 0.31], undefined, 'metal')
        s.bevel(arm, iron, [side * 0.094, -0.49, 0.084], [0.24, 0.154, 0.26], undefined, 'metal')
        bolts(s, arm, [[side * 0.091, -0.29, 0.211]], 0.045)
      }
      s.bevel(root, amber, [0.575, 0.81, 0.214], [0.089, 0.037, 0.024], undefined, 'glow')
      const head = s.joint(root, 'head', [0, 1.28, 0.033])
      s.disc(head, iron, [0, 0.036, 0], [0.17, 0.17, 0.117], undefined, 'metal')
      s.bevel(head, enamel, [0, 0.23, 0.012], [0.65, 0.35, 0.49], undefined, 'metal')
      s.bevel(head, recess, [0, 0.212, 0.258], [0.59, 0.128, 0.065], undefined, 'metal')
      for (const side of sides) {
        s.relief(head, amber, [[side * 0.025, -0.025], [side * 0.206, -0.019], [side * 0.229, 0.031], [side * 0.029, 0.022]],
          0.011, [0, 0.215, 0.296], undefined, 'glow')
        s.facet(head, 0xffead2, [side * 0.167, 0.229, 0.304], [0.046, 0.011, 0.008], undefined, 'glow')
      }
      s.bevel(head, steel, [0, 0.335, 0.22], [0.61, 0.065, 0.18], [-0.14, 0, 0], 'trim')
      for (const x of [-0.22, 0.22]) {
        s.lathe(root, iron, [x, 0.82, -0.33], [[0.102, 0], [0.102, 0.47], [0.071, 0.50], [0.071, 0.56]], undefined, 'metal')
        s.torus(root, brass, [x, 1.34, -0.33], 0.072, 0.021, topRing, 'trim')
      }
    },
  },

  // Pogo-Hopper
  BGS_028: {
    height: 1.76, span: 1.36, motion: 'bound',
    build(s) {
      const root = s.root
      const lilac = 0x747fc5
      const pink = 0xffafd9
      s.disc(root, iron, [0, 0.19, -0.08], [0.28, 0.24, 0.16], undefined, 'metal')
      for (const side of sides) {
        const shoe = s.joint(root, 'leg', [side * 0.18, 0.13, 0], side, [0, side * 0.15, 0])
        s.bevel(shoe, rubber, [0, -0.072, 0.19], [0.31, 0.118, 0.72])
        s.bevel(shoe, lilac, [0, 0.016, 0.23], [0.28, 0.16, 0.58], undefined, 'metal')
        s.bevel(shoe, steel, [0, 0.067, 0.41], [0.21, 0.052, 0.23], [-0.13, 0, 0], 'trim')
      }
      s.disc(root, steel, [0, 0.52, -0.08], [0.074, 0.10, 0.67], undefined, 'metal')
      coil(s, root, [0, 0.24, -0.08], 0.185, 0.52, 4)
      s.disc(root, iron, [0, 0.79, -0.08], [0.29, 0.23, 0.14], undefined, 'metal')
      s.ellipsoid(root, lilac, [0, 1.005, -0.08], [0.37, 0.31, 0.32], undefined, 'metal')
      s.ellipsoid(root, ivory, [0, 0.985, 0.173], [0.26, 0.20, 0.117], undefined, 'metal')
      optic(s, root, [0, 0.99, 0.279], 0.072, pink)
      const tail = s.joint(root, 'tail', [0, 0.99, -0.35])
      s.torus(tail, brass, [0, 0.02, -0.05], 0.11, 0.033, axleRing, 'trim')
      s.ellipsoid(tail, lilac, [0, 0.06, -0.15], [0.115, 0.113, 0.121], undefined, 'metal')

      const head = s.joint(root, 'head', [0, 1.27, 0.055])
      s.ellipsoid(head, lilac, [0, 0.17, 0.014], [0.37, 0.27, 0.305], undefined, 'metal')
      s.ellipsoid(head, ivory, [0, 0.059, 0.246], [0.235, 0.104, 0.128], undefined, 'metal')
      s.facet(head, pink, [0, 0.103, 0.367], [0.070, 0.045, 0.042], undefined, 'glow')
      s.bevel(head, ivory, [0, 0.008, 0.344], [0.102, 0.105, 0.064], undefined, 'metal')
      for (const side of sides) {
        optic(s, head, [side * 0.186, 0.216, 0.258], 0.084, ice, [-0.12, side * 0.30, 0])
        const ear = s.joint(head, 'crest', [side * 0.191, 0.323, -0.058], side, [side === -1 ? 0.19 : -0.22, side * 0.16, -side * (side === -1 ? 0.40 : 0.23)])
        s.disc(ear, brass, [0, 0.024, 0], [0.104, 0.104, 0.22], axleDisc, 'trim')
        s.relief(ear, lilac, [[-0.081, 0.07], [-0.116, 0.30], [-0.078, 0.54], [0.016, 0.62], [0.099, 0.53], [0.115, 0.29], [0.072, 0.07]],
          0.128, [0, 0, 0], undefined, 'metal')
        s.relief(ear, pink, [[-0.041, 0.17], [-0.051, 0.33], [-0.024, 0.51], [0.025, 0.54], [0.060, 0.40], [0.041, 0.19]],
          0.024, [0, 0, 0.073], undefined, 'glow')
      }
    },
  },

  // Deflect-o-Bot
  BGS_071: {
    height: 1.73, span: 1.61, motion: 'stalk',
    build(s) {
      const root = s.root
      const turquoise = 0x389c9f
      s.bevel(root, iron, [0, 0.83, -0.07], [0.67, 0.40, 0.53], undefined, 'metal')
      s.ellipsoid(root, turquoise, [0, 1.26, -0.15], [0.46, 0.45, 0.35], undefined, 'metal')
      grille(s, root, [0, 1.39, -0.475], 0.54, 0.25, [0, Math.PI, 0])
      for (const side of sides) {
        const leg = s.joint(root, 'leg', [side * 0.265, 0.78, -0.04], side)
        s.disc(leg, steel, [0, -0.27, 0.06], [0.13, 0.13, 0.24], axleDisc, 'trim')
        piston(s, leg, [0, -0.23, 0.07], [side * 0.055, -0.65, 0.13], 0.094)
        s.bevel(leg, turquoise, [side * 0.067, -0.53, 0.156], [0.26, 0.30, 0.28], undefined, 'metal')
        s.bevel(leg, iron, [side * 0.067, -0.704, 0.175], [0.31, 0.15, 0.46], undefined, 'metal')
      }
      const head = s.joint(root, 'head', [0, 1.61, -0.09])
      s.bevel(head, iron, [0, 0.15, 0], [0.67, 0.33, 0.46], undefined, 'metal')
      s.bevel(head, turquoise, [0, 0.305, 0.008], [0.59, 0.12, 0.44], [-0.08, 0, 0], 'metal')
      optic(s, head, [0, 0.16, 0.235], 0.105, ice)
      for (const side of sides) {
        s.tube(head, steel, [[side * 0.26, 0.23, -0.065], [side * 0.39, 0.46, -0.10]], 0.026, 'trim')
        s.ellipsoid(head, ice, [side * 0.39, 0.46, -0.10], [0.042, 0.044, 0.042], undefined, 'glow')
      }

      const arm = s.joint(root, 'arm', [-0.39, 1.27, 0.02], -1)
      piston(s, arm, [0.026, 0, 0], [0.18, -0.18, 0.37], 0.14)
      const shield = s.group(arm, [0.42, -0.18, 0.46], [-0.24, 0.075, 0])
      s.lathe(shield, iron, [0, 0, 0], [[0, -0.12], [0.45, -0.12], [0.61, -0.065], [0.65, 0.014], [0.59, 0.085], [0.43, 0.122], [0, 0.142]], frontDisc, 'metal')
      s.lathe(shield, brass, [0, 0, 0], [[0.64, 0.019], [0.643, 0.055], [0.608, 0.081], [0.566, 0.095],
        [0.548, 0.088]], frontDisc, 'trim')
      s.lathe(shield, turquoise, [0, 0, 0], [[0.56, 0.089], [0.508, 0.127], [0.43, 0.141],
        [0.26, 0.165], [0, 0.168]], frontDisc, 'metal')
      optic(s, shield, [0, 0, 0.187], 0.143, ice)
      for (let index = 0; index < 6; index++) {
        const angle = index * turn / 6
        const sector = s.group(shield, [0, 0, 0], [0, 0, angle])
        s.relief(sector, iron, [[0.20, 0], [0.34, -0.135], [0.53, -0.19], [0.558, -0.07], [0.56, 0.094],
          [0.39, 0.079]], 0.05, [0, 0, 0.135], [0, 0.075, 0], 'metal')
        s.relief(sector, steel, [[0.26, 0], [0.36, -0.095], [0.51, -0.154], [0.522, -0.05], [0.529, 0.062],
          [0.397, 0.043]], 0.022, [0, 0, 0.156], [0, 0.075, 0], 'trim')
        s.relief(sector, ice, [[0.32, -0.01], [0.407, -0.055], [0.485, -0.074], [0.486, -0.05], [0.404, -0.032]],
          0.01, [0, 0, 0.179], [0, 0.075, 0], 'glow')
      }
    },
  },

  // Security Rover
  BOT_218: {
    height: 1.48, span: 1.94, motion: 'roll',
    build(s) {
      const root = s.root
      const blue = 0x375b7c
      const beacon = 0xff6e58
      s.bevel(root, iron, [0, 0.39, -0.051], [1.19, 0.43, 1.53], undefined, 'metal')
      s.bevel(root, blue, [0, 0.69, -0.13], [1.20, 0.48, 1.43], undefined, 'metal')
      s.bevel(root, blue, [0, 0.62, 0.53], [1.07, 0.31, 0.42], [0.33, 0, 0], 'metal')
      s.relief(root, steel, [[-0.61, 0.04], [-0.51, 0.19], [0.51, 0.19], [0.61, 0.04], [0.48, -0.10], [-0.48, -0.10]],
        0.142, [0, 0.39, 0.78], undefined, 'trim')
      grille(s, root, [0, 0.45, 0.869], 0.55, 0.18)
      for (const side of sides) {
        for (const z of [-0.56, -0.12, 0.43]) wheel(s, root, [side * 0.68, 0.256, z], side, 0.233, 0.203, blue)
        s.bevel(root, steel, [side * 0.69, 0.58, -0.12], [0.30, 0.11, 1.42], undefined, 'trim')
        s.bevel(root, ivory, [side * 0.49, 0.864, 0.03], [0.14, 0.033, 1.03], undefined, 'metal')
        optic(s, root, [side * 0.457, 0.58, 0.749], 0.098, ice)
        s.bevel(root, beacon, [side * 0.42, 0.65, -0.83], [0.15, 0.07, 0.041], undefined, 'glow')
      }
      s.bevel(root, iron, [0, 0.987, -0.31], [0.85, 0.21, 0.86], undefined, 'metal')
      s.bevel(root, blue, [0, 1.09, -0.32], [0.69, 0.113, 0.69], undefined, 'metal')
      for (const x of [-0.22, 0, 0.22]) s.bevel(root, recess, [x, 1.153, -0.457], [0.129, 0.046, 0.29])
      for (const y of [0.711, 0.813]) {
        s.relief(root, ivory, patrolChevron.map(([x, mark]) => [x * 0.124, mark * 0.053]),
          0.023, [0, y, 0.742 - (y - 0.711) * 0.31], [0.33, 0, 0], 'metal')
      }
      const turret = s.joint(root, 'head', [0, 1.12, 0.069])
      s.disc(turret, iron, [0, 0.04, 0], [0.26, 0.29, 0.12], undefined, 'metal')
      s.bevel(turret, blue, [0, 0.17, 0], [0.66, 0.23, 0.37], undefined, 'metal')
      s.bevel(turret, recess, [0, 0.16, 0.194], [0.52, 0.135, 0.055])
      optic(s, turret, [0, 0.16, 0.225], 0.091, amber)
      s.bevel(turret, iron, [0, 0.304, 0], [0.66, 0.09, 0.24], undefined, 'metal')
      s.bevel(turret, beacon, [-0.18, 0.366, 0], [0.22, 0.08, 0.172], undefined, 'glow')
      s.bevel(turret, 0x75bfff, [0.18, 0.366, 0], [0.22, 0.08, 0.172], undefined, 'glow')
      s.tube(root, steel, [[-0.37, 1.04, -0.63], [-0.40, 1.31, -0.68], [-0.46, 1.64, -0.75]], 0.024, 'metal')
      s.ellipsoid(root, beacon, [-0.46, 1.64, -0.75], [0.039, 0.044, 0.039], undefined, 'glow')
    },
  },

  // Replicating Menace
  BOT_312: {
    height: 1.35, span: 1.99, motion: 'stalk',
    build(s) {
      const root = s.root
      const purple = 0x67609a
      const violet = 0xd1abff
      s.bevel(root, iron, [0, 0.54, -0.22], [0.94, 0.36, 1.14], undefined, 'metal')
      s.ellipsoid(root, purple, [0, 0.77, -0.32], [0.54, 0.38, 0.56], undefined, 'metal')
      for (const side of sides) {
        for (const z of [-0.62, -0.25, 0.12]) {
          const leg = s.joint(root, 'leg', [side * 0.43, 0.58, z], side, [0, side * z * 0.51, 0])
          s.tube(leg, iron, [[0, 0, 0], [side * 0.27, 0.06, 0], [side * 0.41, -0.43, 0.08]], [0.098, 0.074, 0.038], 'metal')
          s.disc(leg, brass, [side * 0.266, 0.063, 0], [0.112, 0.112, 0.10], frontDisc, 'trim')
          piston(s, leg, [side * 0.253, 0.015, 0.085], [side * 0.401, -0.40, 0.126], 0.044)
          s.bevel(leg, rubber, [side * 0.42, -0.529, 0.12], [0.19, 0.105, 0.23], undefined)
        }
        s.tube(root, brass, [[side * 0.48, 0.77, -0.61], [side * 0.58, 0.89, -0.22], [side * 0.49, 0.91, 0.41]], 0.043, 'trim')
      }

      const magnet = s.joint(root, 'arm', [0, 0.91, 0.47])
      s.relief(magnet, steel, [[-0.56, -0.36], [-0.56, 0.16], [-0.47, 0.40], [-0.26, 0.54], [0.26, 0.54],
        [0.47, 0.40], [0.56, 0.16], [0.56, -0.36], [0.30, -0.36], [0.30, 0.13], [0.21, 0.25],
        [-0.21, 0.25], [-0.30, 0.13], [-0.30, -0.36]], 0.215, [0, 0, 0], topRing, 'metal')
      for (const side of sides) {
        const pole = side === -1 ? 0xd66a59 : 0x4daeca
        s.bevel(magnet, pole, [side * 0.43, -0.006, 0.42], [0.30, 0.23, 0.30], undefined, 'metal')
        s.bevel(magnet, brass, [side * 0.43, 0, 0.285], [0.315, 0.25, 0.062], undefined, 'trim')
        for (const x of [-0.061, 0.061]) {
          s.relief(magnet, violet, [[-0.029, -0.057], [0.029, -0.057], [0.029, 0.037], [0.012, 0.057], [-0.029, 0.057]],
            0.014, [side * 0.43 + x, 0.115, 0.448], topRing, 'glow')
        }
        bolts(s, magnet, [[side * 0.43, -0.045, 0.572]], 0.054)
      }
      for (const x of [-0.28, 0, 0.28]) {
        s.lathe(root, iron, [x, 0.96, -0.57], [[0.137, 0], [0.137, 0.14], [0.106, 0.19], [0.106, 0.235]], undefined, 'metal')
        s.torus(root, brass, [x, 1.11, -0.57], 0.12, 0.019, topRing, 'trim')
        s.ellipsoid(root, violet, [x, 1.184, -0.57], [0.081, 0.069, 0.081], undefined, 'glow')
      }
      const head = s.joint(root, 'head', [0, 1.11, -0.13])
      s.bevel(head, purple, [0, 0.10, 0.09], [0.51, 0.25, 0.44], [-0.18, 0, 0], 'metal')
      optic(s, head, [0, 0.104, 0.328], 0.114, violet, [-0.26, 0, 0])
      bolts(s, head, [[-0.184, 0.097, 0.299], [0.184, 0.097, 0.299]], 0.025)
    },
  },

  // Mecharoo
  BOT_445: {
    height: 1.65, span: 1.86, motion: 'bound',
    build(s) {
      const root = s.root
      s.ellipsoid(root, copper, [0, 1.01, -0.16], [0.43, 0.53, 0.40], [0.27, 0, 0], 'metal')
      s.bevel(root, leather, [0, 0.88, -0.13], [0.56, 0.31, 0.59], undefined, 'metal')
      const pouch = s.group(root, [0, 0.98, 0.237], [-0.30, 0, 0])
      s.relief(pouch, iron, [[-0.35, 0.22], [-0.19, 0.27], [0.19, 0.27], [0.35, 0.22], [0.27, -0.15], [0.14, -0.26], [-0.14, -0.26], [-0.27, -0.15]],
        0.15, [0, 0, 0], undefined, 'metal')
      s.relief(pouch, ivory, [[-0.31, 0.10], [-0.18, 0.052], [0.18, 0.052], [0.31, 0.10], [0.24, -0.143], [0.123, -0.218], [-0.123, -0.218], [-0.24, -0.143]],
        0.091, [0, 0, 0.108], undefined, 'metal')
      s.tube(pouch, brass, [[-0.31, 0.104, 0.161], [-0.155, 0.05, 0.169], [0.155, 0.05, 0.169], [0.31, 0.104, 0.161]], 0.027, 'trim')
      bolts(s, pouch, [[-0.19, -0.093, 0.161], [0.19, -0.093, 0.161]], 0.026)
      const joey = s.group(pouch, [0, 0.13, 0.102], [0.11, -0.17, 0.10])
      kangarooHead(s, joey, 0.52)

      for (const side of sides) {
        const leg = s.joint(root, 'leg', [side * 0.355, 0.83, -0.21], side)
        s.ellipsoid(leg, copper, [side * 0.034, -0.09, -0.067], [0.202, 0.32, 0.28], [0.36, 0, 0], 'metal')
        bearing(s, leg, [side * 0.227, -0.162, -0.03], 0.145, side, leather)
        piston(s, leg, [side * 0.124, -0.23, -0.122], [side * 0.102, -0.643, 0.17], 0.092, leather)
        s.bevel(leg, rubber, [side * 0.075, -0.755, 0.34], [0.34, 0.151, 0.77])
        s.bevel(leg, copper, [side * 0.075, -0.65, 0.36], [0.30, 0.153, 0.69], undefined, 'metal')
        for (const x of [-0.068, 0.068]) s.bevel(leg, brass, [side * 0.075 + x, -0.579, 0.592], [0.055, 0.055, 0.17], [-0.19, 0, 0], 'trim')

        const arm = s.joint(root, 'arm', [side * 0.325, 1.36, 0.055], side)
        piston(s, arm, [0, 0, 0], [side * 0.035, -0.23, 0.187], 0.082, copper)
        s.ellipsoid(arm, copper, [side * 0.013, -0.252, 0.265], [0.097, 0.076, 0.13], [-0.36, side * 0.21, 0], 'metal')
      }
      const tail = s.joint(root, 'tail', [0, 0.94, -0.46])
      s.tube(tail, iron, [[0, 0, 0], [0, -0.24, -0.23], [0.045, -0.50, -0.49], [0.103, -0.56, -0.77]], [0.166, 0.136, 0.087, 0.034], 'metal')
      s.tube(tail, copper, [[0, 0.09, -0.04], [0.007, -0.096, -0.24], [0.048, -0.397, -0.47], [0.104, -0.516, -0.75]], [0.121, 0.102, 0.072, 0.032], 'metal')
      for (const [y, z, radius] of [[-0.17, -0.18, 0.147], [-0.31, -0.33, 0.120], [-0.45, -0.49, 0.098]]) {
        s.torus(tail, brass, [0.027, y, z], radius, 0.023, [-0.74, 0, 0], 'trim')
      }
      const head = s.joint(root, 'head', [0, 1.48, 0.033], 0, [-0.12, 0.09, 0])
      s.disc(head, iron, [0, 0, 0], [0.14, 0.17, 0.18], undefined, 'metal')
      kangarooHead(s, head, 1)
    },
  },

  // Mechano-Egg
  BOT_537: {
    height: 1.52, span: 1.35, motion: 'plant',
    build(s) {
      const root = s.root
      const ceramic = 0xb5cbc4
      const green = 0x567a71
      const shellProfile = [[0, 0.19], [0.24, 0.23], [0.40, 0.31], [0.51, 0.44], [0.565, 0.57],
        [0.587, 0.71], [0.588, 0.82], [0.566, 0.97], [0.528, 1.10], [0.472, 1.24], [0.409, 1.39],
        [0.334, 1.53], [0.247, 1.65], [0.149, 1.735], [0.062, 1.775], [0, 1.785]] as const
      s.lathe(root, ceramic, [0, 0, 0], shellProfile, undefined, 'metal')
      s.lathe(root, green, [0, 0, 0], [[0.37, 0.19], [0.37, 0.245], [0.493, 0.35], [0.552, 0.48], [0.557, 0.52]], undefined, 'metal')
      s.lathe(root, iron, [0, 0, 0], [[0.48, 0.71], [0.606, 0.714], [0.615, 0.748], [0.615, 0.81], [0.599, 0.842]], undefined, 'metal')
      s.torus(root, brass, [0, 0.814, 0], 0.600, 0.026, topRing, 'trim')
      s.torus(root, green, [0, 0.469, 0], 0.553, 0.032, topRing, 'metal')
      for (let index = 0; index < 4; index++) {
        const angle = (index + 0.5) * turn / 4
        const rib = shellProfile.slice(6, 15).map(([radius, y]): Point => [Math.sin(angle) * (radius + 0.01), y, Math.cos(angle) * (radius + 0.01)])
        s.tube(root, green, rib, 0.022, 'metal')
      }
      for (let index = 0; index < 3; index++) {
        const foot = s.group(root, [0, 0.075, 0], [0, index * turn / 3, 0])
        s.bevel(foot, iron, [0, 0, 0.48], [0.31, 0.15, 0.45], undefined, 'metal')
        s.bevel(foot, green, [0, 0.151, 0.408], [0.23, 0.17, 0.37], [0.49, 0, 0], 'metal')
        s.disc(foot, brass, [0, 0.108, 0.643], [0.052, 0.069, 0.042], undefined, 'trim')
      }
      const hatch = s.group(root, [0, 1.071, 0.50], [-0.24, 0, 0])
      s.relief(hatch, iron, [[-0.28, -0.16], [-0.33, 0.066], [-0.21, 0.254], [0.21, 0.254], [0.33, 0.066], [0.28, -0.16]],
        0.099, [0, 0, 0], undefined, 'metal')
      s.relief(hatch, ivory, [[-0.235, -0.11], [-0.26, 0.061], [-0.167, 0.201], [0.168, 0.201], [0.26, 0.061], [0.235, -0.11]],
        0.049, [0, 0, 0.064], undefined, 'metal')
      s.relief(hatch, green, [[-0.203, -0.064], [-0.194, -0.037], [-0.081, -0.017], [-0.007, 0.071], [0.078, 0.018],
        [0.196, 0.042], [0.204, 0.014], [0.073, -0.015], [-0.004, 0.032], [-0.065, -0.043]],
        0.015, [0, 0, 0.096], undefined, 'metal')
      for (const side of sides) {
        s.bevel(hatch, brass, [side * 0.161, -0.135, 0.064], [0.128, 0.08, 0.064], undefined, 'trim')
        bolts(s, hatch, [[side * 0.195, 0.151, 0.095]], 0.021)
      }
      s.bevel(hatch, recess, [0, 0.123, 0.098], [0.256, 0.067, 0.02], undefined, 'metal')
      for (const x of [-0.074, 0, 0.074]) s.bevel(hatch, amber, [x, 0.123, 0.113], [0.046, 0.033, 0.015], undefined, 'glow')
      const crown = s.joint(root, 'crest', [0, 1.69, 0])
      s.lathe(crown, iron, [0, 0, 0], [[0.125, 0], [0.125, 0.072], [0.092, 0.10], [0.092, 0.125]], undefined, 'metal')
      s.torus(crown, brass, [0, 0.109, 0], 0.093, 0.020, topRing, 'trim')
      s.ellipsoid(crown, ice, [0, 0.126, 0], [0.076, 0.058, 0.076], undefined, 'glow')
    },
  },

  // Kaboom Bot
  BOT_606: {
    height: 1.52, span: 1.55, motion: 'bound',
    build(s) {
      const root = s.root
      const shell = 0x46415a
      const orange = 0xf97549
      s.ellipsoid(root, shell, [0, 0.94, -0.05], [0.54, 0.55, 0.51], undefined, 'metal')
      s.torus(root, copper, [0, 0.929, -0.05], 0.516, 0.045, topRing, 'trim')
      for (const side of sides) {
        const leg = s.joint(root, 'leg', [side * 0.243, 0.52, -0.06], side)
        piston(s, leg, [0, -0.01, 0], [side * 0.057, -0.37, 0.099], 0.099)
        s.bevel(leg, rubber, [side * 0.051, -0.451, 0.164], [0.32, 0.14, 0.47])
        s.bevel(leg, copper, [side * 0.052, -0.369, 0.198], [0.28, 0.10, 0.36], undefined, 'metal')
        const arm = s.joint(root, 'arm', [side * 0.467, 0.91, -0.065], side, [0, 0, side * 0.23])
        s.disc(arm, iron, [0, 0, 0], [0.118, 0.131, 0.16], axleDisc, 'metal')
        s.tube(arm, steel, [[side * 0.041, 0, 0], [side * 0.163, -0.092, 0.046], [side * 0.174, -0.248, 0.143]], 0.059, 'metal')
        s.bevel(arm, shell, [side * 0.183, -0.283, 0.156], [0.18, 0.17, 0.21], undefined, 'metal')
        for (const offset of [-0.055, 0.055]) s.bevel(arm, brass, [side * 0.183 + offset, -0.329, 0.267], [0.043, 0.12, 0.085], [0.28, 0, 0], 'trim')
      }
      const mask = s.group(root, [0, 0.984, 0.431], [-0.13, 0, 0])
      s.relief(mask, iron, [[-0.32, 0], [-0.26, 0.174], [0.24, 0.174], [0.32, 0.04], [0.251, -0.146], [-0.236, -0.146]],
        0.115, [0, 0, 0], undefined, 'metal')
      optic(s, mask, [-0.129, 0.042, 0.067], 0.101, orange)
      optic(s, mask, [0.128, 0.049, 0.067], 0.068, amber)
      s.bevel(mask, recess, [0, -0.097, 0.068], [0.22, 0.052, 0.028])
      bolts(s, mask, [[-0.255, 0.081, 0.065], [0.257, 0.082, 0.065]], 0.024)

      const fuse = s.joint(root, 'crest', [0.04, 1.40, -0.07], 0, [0, 0, -0.23])
      s.lathe(fuse, iron, [0, 0, 0], [[0.18, 0], [0.18, 0.088], [0.127, 0.124], [0.102, 0.17]], undefined, 'metal')
      s.torus(fuse, brass, [0, 0.097, 0], 0.14, 0.028, topRing, 'trim')
      s.tube(fuse, copper, [[0, 0.16, 0], [0.01, 0.281, 0], [-0.072, 0.398, 0.028], [-0.208, 0.424, 0.111]], [0.061, 0.053, 0.042, 0.029], 'trim')
      s.facet(fuse, amber, [-0.212, 0.43, 0.12], [0.084, 0.104, 0.077], [0.38, 0.22, 0.44], 'glow')
      s.facet(fuse, orange, [-0.291, 0.501, 0.175], [0.036, 0.071, 0.031], [0.24, 0, 0.52], 'glow')
      s.facet(fuse, amber, [-0.176, 0.555, 0.103], [0.026, 0.061, 0.029], [0, 0, -0.56], 'glow')
    },
  },

  // Annoy-o-Module
  BOT_911: {
    height: 1.64, span: 1.76, motion: 'plant',
    build(s) {
      const root = s.root
      const yellow = 0xdbaf49
      const light = 0xffe689
      s.bevel(root, iron, [0, 0.73, -0.11], [1.05, 0.45, 0.68], undefined, 'metal')
      s.relief(root, ivory, [[-0.67, -0.22], [-0.64, 0.24], [-0.46, 0.42], [0.46, 0.42], [0.64, 0.24],
        [0.67, -0.22], [0.46, -0.39], [-0.46, -0.39]], 0.53, [0, 1.19, -0.07], [-0.14, 0, 0], 'metal')
      s.bevel(root, yellow, [0, 1.50, -0.103], [0.82, 0.20, 0.43], [-0.09, 0, 0], 'metal')
      grille(s, root, [0, 1.59, -0.095], 0.51, 0.249, topRing)
      s.bevel(root, recess, [0, 0.926, 0.268], [0.47, 0.099, 0.055], [-0.15, 0, 0])
      for (const x of [-0.14, 0, 0.14]) s.bevel(root, light, [x, 0.93, 0.303], [0.081, 0.035, 0.025], undefined, 'glow')
      for (const side of sides) {
        const foot = s.joint(root, 'leg', [side * 0.39, 0.67, -0.055], side)
        piston(s, foot, [0, 0, 0], [side * 0.042, -0.461, 0.121], 0.131)
        s.bevel(foot, rubber, [side * 0.055, -0.579, 0.147], [0.49, 0.18, 0.59])
        s.bevel(foot, yellow, [side * 0.055, -0.463, 0.201], [0.42, 0.15, 0.46], undefined, 'metal')
        const speaker = s.group(root, [side * 0.313, 1.228, 0.235], [-0.23, side * 0.13, 0])
        s.disc(speaker, recess, [0, 0, -0.014], [0.254, 0.264, 0.12], frontDisc, 'metal')
        s.lathe(speaker, iron, [0, 0, 0], [[0.235, 0.033], [0.239, 0.074], [0.223, 0.087],
          [0.195, 0.086], [0.151, 0.071], [0.080, 0.057], [0, 0.054]], frontDisc, 'metal')
        s.lathe(speaker, brass, [0, 0, 0], [[0.266, 0.062], [0.276, 0.084], [0.249, 0.112], [0.223, 0.100]], frontDisc, 'trim')
        for (const angle of [0.52, 2.62, 4.71]) {
          s.relief(speaker, steel, [[-0.025, 0.094], [0.025, 0.094], [0.031, 0.225], [-0.031, 0.225]],
            0.022, [0, 0, 0.080], [0, 0, angle], 'metal')
        }
        s.ellipsoid(speaker, light, [0, 0, 0.063], [0.067, 0.067, 0.040], undefined, 'glow')
        const siren = s.joint(root, 'crest', [side * 0.438, 1.49, -0.11], side, [0, 0, -side * 0.31])
        s.disc(siren, iron, [0, 0.095, 0], [0.113, 0.13, 0.22], undefined, 'metal')
        s.ellipsoid(siren, light, [0, 0.24, 0], [0.105, 0.106, 0.101], undefined, 'glow')
        s.torus(siren, brass, [0, 0.205, 0], 0.107, 0.021, topRing, 'trim')
        s.bevel(root, yellow, [side * 0.508, 1.12, -0.367], [0.23, 0.34, 0.27], undefined, 'metal')
      }
      s.tube(root, steel, [[-0.66, 1.39, 0.258], [-0.73, 1.15, 0.345], [-0.68, 0.88, 0.386],
        [-0.50, 0.746, 0.41], [0.50, 0.746, 0.41], [0.68, 0.88, 0.386], [0.73, 1.15, 0.345], [0.66, 1.39, 0.258]], 0.052, 'trim')
    },
  },

  // Harvest Golem
  EX1_556: {
    height: 1.75, span: 1.94, motion: 'stride',
    build(s) {
      const root = s.root
      const cloth = 0x9c4c3d
      s.bevel(root, iron, [0, 0.71, 0], [0.48, 0.20, 0.36], undefined, 'metal')
      s.bevel(root, wood, [0, 1.12, 0.015], [0.72, 0.68, 0.40], [0.12, 0, 0])
      for (const x of [-0.235, 0, 0.235]) {
        s.bevel(root, x === 0 ? 0x9c6d46 : 0x885b40, [x, 1.11, 0.215], [0.208, 0.59, 0.082], [0.12, 0, x * 0.12])
      }
      s.bevel(root, iron, [0, 1.107, 0.263], [0.095, 0.70, 0.06], [0.07, 0, -0.68], 'metal')
      s.bevel(root, leather, [0, 0.86, 0.254], [0.69, 0.102, 0.081], undefined, 'metal')
      bolts(s, root, [[-0.258, 0.86, 0.303], [0.258, 0.86, 0.303], [-0.176, 1.315, 0.306], [0.135, 0.978, 0.311]], 0.031)
      optic(s, root, [0.02, 1.106, 0.302], 0.079, amber)
      s.bevel(root, wood, [0, 1.44, -0.071], [1.18, 0.162, 0.24], [0, 0, 0.064])
      s.relief(root, cloth, [[-0.47, 0.064], [0.47, 0.064], [0.405, -0.118], [0.24, -0.059], [0.10, -0.159],
        [-0.05, -0.094], [-0.253, -0.18], [-0.312, -0.075], [-0.45, -0.1]], 0.093, [0, 1.46, 0.205])
      straw(s, root, [-0.27, 1.35, -0.131], 0.34, [0.29, 0, 1.17])
      straw(s, root, [0.20, 0.89, -0.116], 0.31, [0.48, 0, -2.15])
      for (const side of sides) {
        const leg = s.joint(root, 'leg', [side * 0.232, 0.76, 0], side, [0, 0, side * 0.08])
        s.bevel(leg, wood, [side * 0.02, -0.247, -0.018], [0.19, 0.48, 0.19], [0.08, 0, 0.085])
        s.disc(leg, steel, [side * 0.05, -0.34, 0.005], [0.114, 0.114, 0.22], axleDisc, 'trim')
        piston(s, leg, [side * 0.08, -0.305, -0.045], [side * 0.068, -0.61, 0.072], 0.068)
        s.bevel(leg, iron, [side * 0.072, -0.685, 0.144], [0.29, 0.151, 0.46], undefined, 'metal')
        s.bevel(leg, steel, [side * 0.072, -0.62, 0.27], [0.242, 0.10, 0.22], [-0.13, 0, 0], 'trim')
        straw(s, leg, [side * 0.102, -0.47, 0], 0.22, [0, 0, -side * 2.26])
      }
      const rake = s.joint(root, 'arm', [-0.53, 1.397, 0], -1, [-0.24, 0, -0.38])
      s.bevel(rake, wood, [-0.038, -0.245, 0.04], [0.176, 0.54, 0.163], [0, 0, 0.12])
      s.bevel(rake, iron, [-0.083, -0.49, 0.116], [0.29, 0.110, 0.16], undefined, 'metal')
      for (const x of [-0.18, -0.081, 0.018]) s.tube(rake, steel, [[x, -0.5, 0.125], [x, -0.65, 0.174], [x, -0.69, 0.261]], [0.032, 0.028, 0.011], 'metal')
      straw(s, rake, [-0.09, -0.105, 0.023], 0.25, [0.3, 0, 1.58])

      const sickle = s.joint(root, 'arm', [0.53, 1.46, 0.01], 1, [-0.47, 0, 0.42])
      s.bevel(sickle, wood, [0.11, -0.238, 0.108], [0.174, 0.58, 0.17], [-0.19, 0, 0.29])
      piston(s, sickle, [0.06, -0.04, -0.041], [0.17, -0.42, 0.079], 0.05)
      s.relief(sickle, steel, [[-0.093, 0.147], [0.01, 0.212], [0.253, 0.19], [0.377, 0.075], [0.424, -0.081],
        [0.386, -0.26], [0.276, -0.36], [0.32, -0.165], [0.267, -0.035], [0.146, 0.016], [-0.078, 0.014]],
        0.080, [0.20, -0.54, 0.204], [0.30, -0.35, 0.2], 'metal')
      bolts(s, sickle, [[0.19, -0.444, 0.257]], 0.036)

      const head = s.joint(root, 'head', [0, 1.52, 0.032], 0, [0, -0.07, 0.08])
      s.bevel(head, 0xb8915e, [0, 0.186, 0], [0.49, 0.40, 0.423], undefined)
      s.tube(head, leather, [[-0.14, 0.30, 0.217], [-0.103, 0.202, 0.217], [-0.12, 0.083, 0.21]], 0.015)
      for (const y of [0.118, 0.169, 0.222, 0.275]) s.bevel(head, leather, [-0.118, y, 0.225], [0.076, 0.019, 0.016], [0, 0, 0.26])
      optic(s, head, [0.129, 0.215, 0.219], 0.083, amber)
      s.bevel(head, recess, [-0.127, 0.207, 0.224], [0.095, 0.058, 0.019], [0, 0, -0.19])
      const hat = s.group(head, [0, 0.357, -0.028], [0.08, 0, -0.15])
      s.disc(hat, leather, [0, 0, 0], [0.397, 0.425, 0.077])
      s.lathe(hat, wood, [0, 0, 0], [[0.246, 0], [0.246, 0.068], [0.21, 0.16], [0.165, 0.234], [0, 0.256]])
      s.torus(hat, brass, [0, 0.068, 0], 0.235, 0.027, topRing, 'trim')
      straw(s, hat, [0.161, 0.088, -0.165], 0.29, [-0.52, 0, -0.87])
    },
  },

  // Iron Sensei
  GVG_027: {
    height: 1.83, span: 1.52, motion: 'stride',
    build(s) {
      const root = s.root
      const jade = 0x397b68
      const lacquer = 0x96483e
      s.disc(root, iron, [0, 0.914, -0.018], [0.24, 0.22, 0.39], undefined, 'metal')
      s.lathe(root, steel, [0, 0.76, -0.016], [[0.21, 0], [0.254, 0.019], [0.261, 0.038], [0.237, 0.051],
        [0.237, 0.088], [0.261, 0.107], [0.263, 0.126], [0.237, 0.146], [0.237, 0.184], [0.264, 0.204],
        [0.259, 0.231], [0.226, 0.246]], undefined, 'metal')
      s.relief(root, jade, [[-0.43, 0.24], [-0.34, 0.36], [0.34, 0.36], [0.43, 0.24], [0.29, -0.185], [0.145, -0.258],
        [-0.145, -0.258], [-0.29, -0.185]], 0.43, [0, 1.29, -0.034], [-0.10, 0, 0], 'metal')
      s.tube(root, brass, [[-0.355, 1.53, 0.22], [-0.192, 1.37, 0.24], [0.003, 1.19, 0.258], [0.19, 1.35, 0.24], [0.349, 1.52, 0.209]], 0.034, 'trim')
      s.facet(root, ice, [0, 1.367, 0.228], [0.076, 0.10, 0.052], [0, 0, 0], 'glow')
      s.bevel(root, lacquer, [0, 0.927, 0.013], [0.66, 0.145, 0.48], undefined, 'metal')
      s.bevel(root, brass, [0, 0.925, 0.27], [0.177, 0.12, 0.044], undefined, 'trim')
      s.relief(root, lacquer, [[-0.081, 0], [0.087, 0], [0.078, -0.40], [-0.021, -0.50], [-0.062, -0.433]],
        0.061, [0.122, 0.876, 0.261], [0.16, 0, 0.22], 'matte')

      for (const side of sides) {
        const leg = s.joint(root, 'leg', [side * 0.235, 0.844, -0.02], side, [0, side * 0.2, side * 0.13])
        piston(s, leg, [0, 0, 0], [side * 0.061, -0.638, -side * 0.092], 0.119)
        s.relief(leg, jade, [[-0.171, 0.173], [0.171, 0.182], [0.115, -0.221], [0, -0.276], [-0.115, -0.216]],
          0.134, [side * 0.043, -0.42, 0.111 - side * 0.071], [0.1, 0, side * 0.06], 'metal')
        bolts(s, leg, [[side * 0.043, -0.329, 0.194 - side * 0.071]], 0.038)
        s.bevel(leg, rubber, [side * 0.05, -0.77, 0.112 - side * 0.11], [0.32, 0.14, 0.55])
        s.bevel(leg, jade, [side * 0.05, -0.68, 0.156 - side * 0.11], [0.30, 0.13, 0.44], undefined, 'metal')

        const arm = s.joint(root, 'arm', [side * 0.401, 1.449, 0.003], side, [-0.14, 0, side * 0.13])
        s.disc(arm, brass, [side * 0.032, 0, 0], [0.156, 0.155, 0.128], axleDisc, 'trim')
        s.bevel(arm, jade, [side * 0.094, 0.033, 0], [0.26, 0.19, 0.35], [0, 0, -side * 0.23], 'metal')
        const elbow: Point = [side * 0.161, -0.28, 0.17]
        piston(s, arm, [side * 0.043, 0, 0], elbow, 0.078)
        s.ellipsoid(arm, iron, elbow, [0.10, 0.095, 0.10], undefined, 'metal')
        bearing(s, arm, [side * 0.242, elbow[1], elbow[2]], 0.073, side, jade)
        const guard = s.group(arm, [side * 0.055, -0.181, 0.274], [-0.46, side * 0.35, -side * 0.56])
        s.bevel(guard, jade, [0, 0, 0], [0.194, 0.31, 0.192], undefined, 'metal')
        s.bevel(guard, brass, [0, 0.09, 0.09], [0.177, 0.052, 0.041], undefined, 'trim')
        s.bevel(guard, iron, [0, 0.191, 0.035], [0.177, 0.115, 0.137], undefined, 'metal')
        for (const x of [-0.056, 0, 0.056]) s.bevel(guard, steel, [x, 0.24, 0.069], [0.047, 0.095, 0.074], [0.20, 0, 0], 'metal')
      }

      const head = s.joint(root, 'head', [0, 1.63, 0.042], 0, [0.035, 0.10, 0])
      s.bevel(head, jade, [0, 0.148, 0], [0.54, 0.34, 0.415], undefined, 'metal')
      s.relief(head, iron, [[-0.235, 0.115], [0.235, 0.115], [0.193, -0.08], [0.11, -0.135], [-0.11, -0.135], [-0.193, -0.08]],
        0.092, [0, 0.15, 0.186], undefined, 'metal')
      for (const side of sides) {
        s.bevel(head, ice, [side * 0.098, 0.178, 0.239], [0.136, 0.040, 0.024], [0, 0, side * 0.15], 'glow')
        s.bevel(head, ivory, [side * 0.196, 0.092, 0.211], [0.070, 0.186, 0.066], [0, 0, -side * 0.24], 'metal')
      }
      s.lathe(head, brass, [0, 0.278, 0], [[0.24, 0], [0.52, 0.034], [0.54, 0.071], [0.457, 0.101], [0.307, 0.17],
        [0.177, 0.246], [0.072, 0.283], [0, 0.287]], undefined, 'trim')
      s.torus(head, jade, [0, 0.361, 0], 0.469, 0.026, topRing, 'metal')
      s.ellipsoid(head, lacquer, [0, 0.574, 0], [0.073, 0.061, 0.073], undefined, 'metal')
    },
  },

  // Metaltooth Leaper
  GVG_048: {
    height: 1.35, span: 1.99, motion: 'prowl',
    build(s) {
      const root = s.root
      const ochre = 0xbe8454
      const teal = 0x3a8681
      s.ellipsoid(root, iron, [0, 0.794, -0.104], [0.35, 0.28, 0.71], undefined, 'metal')
      s.ellipsoid(root, ochre, [0, 0.931, 0.08], [0.38, 0.26, 0.55], [0.14, 0, 0], 'metal')
      for (const [y, z, width] of [[1.176, 0.25, 0.62], [1.152, 0, 0.55], [1.072, -0.24, 0.47], [0.995, -0.46, 0.39]]) {
        s.bevel(root, teal, [0, y, z], [width, 0.125, 0.19], [-0.27, 0, 0], 'metal')
        s.bevel(root, brass, [0, y + 0.056, z], [width * 0.82, 0.065, 0.052], [-0.27, 0, 0], 'trim')
      }
      for (const side of sides) {
        s.tube(root, copper, [[side * 0.277, 0.91, 0.331], [side * 0.383, 0.81, 0.02], [side * 0.305, 0.77, -0.38]], 0.046, 'metal')
        for (const z of [-0.49, 0.38]) {
          const front = z > 0
          const leg = s.joint(root, 'leg', [side * 0.28, front ? 0.864 : 0.724, z], side, [0, side * 0.12, 0])
          const knee: Point = [side * 0.14, front ? -0.33 : -0.25, front ? -0.016 : 0.18]
          const ankle: Point = [side * 0.135, front ? -0.71 : -0.57, front ? 0.12 : 0.03]
          s.ellipsoid(leg, ochre, [side * 0.06, -0.13, front ? -0.05 : 0.095], [0.175, 0.23, 0.18], [front ? 0.24 : -0.48, 0, side * 0.22], 'metal')
          s.disc(leg, brass, knee, [0.115, 0.115, 0.19], axleDisc, 'trim')
          piston(s, leg, knee, ankle, 0.086)
          s.bevel(leg, teal, [ankle[0], ankle[1] - 0.071, ankle[2] + 0.051], [0.236, 0.156, 0.32], undefined, 'metal')
          for (const x of [-0.071, 0, 0.071]) {
            s.bevel(leg, ivory, [ankle[0] + x, ankle[1] - 0.091, ankle[2] + 0.213], [0.052, 0.087, 0.112], [0.37, 0, 0], 'metal')
          }
        }
      }
      const tail = s.joint(root, 'tail', [0, 0.87, -0.68])
      s.tube(tail, iron, [[0, 0, 0], [0.044, 0.12, -0.17], [0.25, 0.26, -0.33], [0.46, 0.43, -0.30]], [0.113, 0.091, 0.059, 0.036], 'metal')
      for (const [x, y, z, radius] of [[0.063, 0.13, -0.173, 0.105], [0.155, 0.203, -0.274, 0.083], [0.27, 0.301, -0.319, 0.068]]) {
        s.torus(tail, brass, [x, y, z], radius, 0.026, [0.67, Math.PI / 3, 0], 'trim')
      }
      s.facet(tail, ivory, [0.488, 0.453, -0.293], [0.104, 0.071, 0.065], [0, 0, 0.58], 'metal')

      const head = s.joint(root, 'head', [0, 1.017, 0.479], 0, [-0.04, 0, 0])
      s.ellipsoid(head, ochre, [0, 0.112, 0.10], [0.332, 0.264, 0.361], undefined, 'metal')
      s.bevel(head, ivory, [0, 0.094, 0.294], [0.51, 0.206, 0.278], [-0.17, 0, 0], 'metal')
      s.bevel(head, recess, [0, 0.122, 0.441], [0.158, 0.103, 0.078], [-0.27, 0, 0])
      s.bevel(head, teal, [0, 0.294, 0.134], [0.147, 0.095, 0.289], [-0.33, 0, 0], 'metal')
      for (const side of sides) {
        const ear = s.group(head, [side * 0.23, 0.252, -0.073], [0.05, side * 0.16, -side * 0.31])
        s.relief(ear, ochre, [[-0.132, -0.035], [-0.103, 0.14], [-0.016, 0.259], [0.085, 0.17], [0.139, -0.018]],
          0.123, [0, 0, 0], undefined, 'metal')
        s.relief(ear, teal, [[-0.075, 0.013], [-0.058, 0.125], [-0.014, 0.191], [0.052, 0.125], [0.078, 0.024]],
          0.024, [0, 0, 0.073], undefined, 'metal')
        optic(s, head, [side * 0.217, 0.178, 0.314], 0.082, ice, [-0.29, side * 0.45, -side * 0.18])
        s.tube(head, ivory, [[side * 0.195, 0.037, 0.409], [side * 0.196, -0.064, 0.426], [side * 0.18, -0.168, 0.394]], [0.046, 0.037, 0.004], 'metal')
      }
      const jaw = s.joint(head, 'jaw', [0, -0.078, 0.079], 0, [0.10, 0, 0])
      s.bevel(jaw, iron, [0, -0.071, 0.207], [0.40, 0.102, 0.34], undefined, 'metal')
      s.bevel(jaw, teal, [0, -0.075, 0.37], [0.315, 0.12, 0.09], undefined, 'metal')
      bolts(s, jaw, [[-0.096, -0.074, 0.421], [0.096, -0.074, 0.421]], 0.029)
    },
  },

  // Screwjank Clunker
  GVG_055: {
    height: 1.76, span: 1.99, motion: 'stride',
    build(s) {
      const root = s.root
      const red = 0x964c3e
      const blue = 0x4e7d95
      s.bevel(root, iron, [0, 0.709, 0], [0.79, 0.31, 0.55], [0, 0, 0.09], 'metal')
      s.relief(root, red, [[-0.49, 0.239], [-0.27, 0.39], [0.40, 0.28], [0.436, -0.26], [0.204, -0.348], [-0.479, -0.245]],
        0.664, [0, 1.17, -0.049], [0.12, 0, -0.07], 'metal')
      s.bevel(root, blue, [0.151, 1.177, 0.314], [0.48, 0.53, 0.101], [0.12, 0.06, -0.09], 'metal')
      s.bevel(root, steel, [-0.243, 1.39, 0.282], [0.39, 0.223, 0.10], [0.12, 0, 0.16], 'trim')
      bolts(s, root, [[-0.364, 1.395, 0.357], [-0.117, 1.416, 0.366], [0.316, 1.349, 0.374],
        [0.293, 0.999, 0.432], [-0.041, 0.976, 0.435]], 0.040)
      grille(s, root, [0.101, 1.168, 0.382], 0.31, 0.208, [0.12, 0, -0.09])
      optic(s, root, [-0.269, 1.069, 0.323], 0.113, amber, [0.14, 0, 0])
      s.bevel(root, iron, [0.268, 1.38, -0.444], [0.36, 0.55, 0.233], [0.04, 0, -0.06], 'metal')
      for (const y of [1.29, 1.45, 1.61]) s.bevel(root, blue, [0.288, y, -0.544], [0.303, 0.086, 0.074], undefined, 'metal')
      s.tube(root, copper, [[0.369, 1.63, -0.45], [0.475, 1.70, -0.31], [0.50, 1.61, -0.14], [0.442, 1.416, 0.007]], 0.048, 'metal')

      for (const side of sides) {
        const leg = s.joint(root, 'leg', [side * 0.282, 0.68, -0.04], side, [0, side * 0.105, side * 0.06])
        piston(s, leg, [0, 0, 0], [0, -0.481, 0.072], 0.122)
        if (side === -1) {
          coil(s, leg, [0, -0.437, 0.052], 0.112, 0.258, 3, [-0.17, 0, 0])
        } else {
          s.bevel(leg, blue, [0.03, -0.331, 0.103], [0.32, 0.35, 0.271], undefined, 'metal')
          bolts(s, leg, [[0.034, -0.311, 0.259]], 0.055)
        }
        s.bevel(leg, rubber, [0, -0.591, 0.13], [0.36, 0.174, 0.51])
        s.bevel(leg, side === -1 ? red : iron, [0, -0.478, 0.13], [0.32, 0.138, 0.42], undefined, 'metal')
      }

      const riveter = s.joint(root, 'arm', [0.465, 1.31, 0.07], 1, [0.03, 0, 0.08])
      s.disc(riveter, brass, [0.075, 0, 0], [0.187, 0.179, 0.251], axleDisc, 'trim')
      piston(s, riveter, [0.11, -0.03, -0.06], [0.20, -0.193, 0.35], 0.118)
      s.bevel(riveter, blue, [0.198, -0.17, 0.33], [0.39, 0.35, 0.57], [0.12, -0.11, 0], 'metal')
      s.bevel(riveter, steel, [0.21, -0.021, 0.28], [0.35, 0.128, 0.32], undefined, 'trim')
      for (const z of [0.168, 0.281, 0.394]) s.disc(riveter, iron, [0.21, 0.062, z], [0.047, 0.058, 0.061], undefined, 'metal')
      s.lathe(riveter, steel, [0.171, -0.156, 0.51], [[0.133, 0], [0.133, 0.17], [0.103, 0.206], [0.103, 0.346], [0.129, 0.382], [0.129, 0.424]],
        [Math.PI / 2, -0.13, 0], 'metal')
      s.torus(riveter, brass, [0.117, -0.162, 0.881], 0.114, 0.029, undefined, 'trim')
      optic(s, riveter, [0.116, -0.16, 0.911], 0.080, amber)

      const wrench = s.joint(root, 'arm', [-0.489, 1.29, -0.005], -1, [-0.28, 0, -0.12])
      s.disc(wrench, steel, [-0.059, 0, 0], [0.159, 0.159, 0.21], axleDisc, 'trim')
      piston(s, wrench, [-0.073, -0.015, 0.022], [-0.175, -0.356, 0.139], 0.098)
      s.bevel(wrench, red, [-0.168, -0.34, 0.102], [0.223, 0.24, 0.25], undefined, 'metal')
      s.relief(wrench, iron, [[-0.122, 0.153], [0.117, 0.153], [0.134, 0.02], [0.224, -0.103], [0.21, -0.27], [0.112, -0.349],
        [0.103, -0.186], [0.045, -0.128], [-0.052, -0.128], [-0.11, -0.195], [-0.115, -0.351], [-0.221, -0.27], [-0.222, -0.092], [-0.13, 0.012]],
        0.129, [-0.177, -0.464, 0.239], [0.25, -0.13, -0.19], 'metal')
      bolts(s, wrench, [[-0.177, -0.43, 0.326]], 0.043)

      const head = s.joint(root, 'head', [-0.12, 1.54, 0.009], 0, [0.08, -0.18, 0.10])
      s.disc(head, iron, [0, 0.04, 0], [0.119, 0.129, 0.16], undefined, 'metal')
      s.bevel(head, red, [0, 0.213, 0], [0.51, 0.339, 0.411], undefined, 'metal')
      s.bevel(head, steel, [-0.084, 0.327, 0.019], [0.38, 0.112, 0.41], [0, 0.06, 0.12], 'trim')
      optic(s, head, [-0.079, 0.21, 0.223], 0.106, ice, [-0.17, -0.09, 0])
      s.bevel(head, amber, [0.139, 0.193, 0.218], [0.092, 0.043, 0.027], undefined, 'glow')
      s.tube(head, copper, [[-0.22, 0.227, -0.08], [-0.33, 0.332, -0.095], [-0.29, 0.465, -0.10]], 0.028, 'metal')
    },
  },

  // Junkbot
  GVG_106: {
    height: 1.69, span: 1.98, motion: 'stalk',
    build(s) {
      const root = s.root
      const green = 0x578053
      const hazard = 0xe2ad45
      s.bevel(root, iron, [0, 0.60, -0.054], [0.88, 0.39, 0.79], undefined, 'metal')
      s.relief(root, green, [[-0.65, 0.303], [-0.485, -0.30], [-0.285, -0.391], [0.285, -0.391], [0.485, -0.30], [0.65, 0.303]],
        0.93, [0, 1.102, -0.162], undefined, 'metal')
      s.bevel(root, recess, [0, 1.38, 0.025], [1.00, 0.19, 0.75], undefined, 'metal')
      for (const side of sides) {
        s.bevel(root, green, [side * 0.554, 1.38, 0.007], [0.16, 0.26, 0.91], [0, 0, -side * 0.14], 'metal')
        s.bevel(root, brass, [side * 0.559, 1.51, 0.022], [0.125, 0.056, 0.88], [0, 0, -side * 0.14], 'trim')
        const leg = s.joint(root, 'leg', [side * 0.32, 0.61, -0.10], side)
        piston(s, leg, [0, 0, 0], [side * 0.092, -0.434, 0.069], 0.15)
        s.bevel(leg, rubber, [side * 0.10, -0.531, 0.12], [0.46, 0.153, 0.62])
        s.bevel(leg, green, [side * 0.10, -0.42, 0.169], [0.43, 0.182, 0.51], undefined, 'metal')
        bolts(s, leg, [[side * 0.20, -0.411, 0.427], [side * 0.013, -0.411, 0.427]], 0.036)
      }

      s.bevel(root, recess, [0, 1.161, 0.331], [0.88, 0.38, 0.063], [-0.12, 0, 0])
      for (const [y, z] of [[1.224, 0.39], [1.447, 0.118]]) {
        s.disc(root, iron, [0, y, z], [0.132, 0.132, 0.96], axleDisc, 'metal')
        for (const x of [-0.402, -0.216, -0.03, 0.156, 0.342]) {
          s.disc(root, steel, [x, y, z], [0.154, 0.154, 0.052], axleDisc, 'metal')
          s.bevel(root, brass, [x + 0.051, y + 0.106, z + 0.077], [0.086, 0.116, 0.092], [0.53, 0, 0], 'trim')
        }
      }
      s.bevel(root, copper, [-0.245, 1.485, -0.227], [0.23, 0.17, 0.22], [0.28, -0.31, 0.45], 'metal')
      s.torus(root, steel, [0.08, 1.489, -0.26], 0.108, 0.04, [-0.98, 0.38, 0.3], 'metal')
      s.facet(root, green, [0.301, 1.46, -0.251], [0.14, 0.14, 0.12], [-0.35, 0.62, 0.21], 'metal')

      const gate = s.joint(root, 'jaw', [0, 0.961, 0.302])
      s.bevel(gate, green, [0, 0.041, 0.073], [0.96, 0.227, 0.191], [0.16, 0, 0], 'metal')
      s.bevel(gate, iron, [0, 0.062, 0.176], [0.82, 0.119, 0.037], [0.16, 0, 0], 'metal')
      for (let index = -2; index <= 2; index++) {
        s.bevel(gate, hazard, [index * 0.153, 0.064, 0.199], [0.064, 0.104, 0.028], [0.16, 0, -0.55], 'metal')
      }

      const grab = s.joint(root, 'arm', [0.558, 1.153, 0.061], 1, [-0.17, 0, 0.19])
      s.disc(grab, iron, [0.057, 0, 0], [0.173, 0.173, 0.171], axleDisc, 'metal')
      bearing(s, grab, [0.146, 0, 0], 0.162, 1, green)
      piston(s, grab, [0.07, 0, 0], [0.225, -0.3, 0.368], 0.135, green)
      s.bevel(grab, green, [0.229, -0.32, 0.394], [0.36, 0.22, 0.25], undefined, 'metal')
      for (const x of [0.095, 0.243, 0.39]) {
        s.tube(grab, steel, [[x, -0.311, 0.478], [x, -0.409, 0.593], [x - 0.032, -0.56, 0.587], [x - 0.055, -0.596, 0.501]],
          [0.062, 0.058, 0.041, 0.020], 'metal')
      }
      s.tube(root, copper, [[-0.446, 1.533, -0.298], [-0.656, 1.531, -0.23], [-0.714, 1.253, -0.11],
        [-0.664, 0.957, 0.13], [-0.487, 0.846, 0.154]], 0.066, 'metal')
      s.lathe(root, iron, [0.35, 1.427, -0.42], [[0.129, 0], [0.129, 0.2], [0.099, 0.237], [0.099, 0.277]], undefined, 'metal')
      s.torus(root, brass, [0.35, 1.656, -0.42], 0.098, 0.021, topRing, 'trim')
      const head = s.joint(root, 'head', [-0.23, 1.505, -0.373])
      s.bevel(head, green, [0, 0.176, 0], [0.51, 0.31, 0.405], [-0.14, 0, 0], 'metal')
      optic(s, head, [-0.041, 0.173, 0.221], 0.109, amber, [-0.24, 0, 0])
      s.bevel(head, steel, [0, 0.31, 0.14], [0.55, 0.091, 0.25], [-0.16, 0, 0], 'trim')
      s.bevel(head, amber, [0.161, 0.181, 0.218], [0.081, 0.072, 0.037], undefined, 'glow')
    },
  },

  // Foe Reaper 4000
  GVG_113: {
    height: 1.98, span: 2.07, motion: 'stalk',
    build(s) {
      const root = s.root
      const plum = 0x654258
      const crimson = 0xa54341
      const ember = 0xff7c50
      s.bevel(root, iron, [0, 0.77, -0.038], [0.76, 0.31, 0.58], undefined, 'metal')
      s.relief(root, plum, [[-0.516, 0.253], [-0.33, 0.414], [0.33, 0.414], [0.516, 0.253], [0.381, -0.225],
        [0.19, -0.44], [-0.19, -0.44], [-0.381, -0.225]], 0.60, [0, 1.37, -0.081], [-0.14, 0, 0], 'metal')
      s.relief(root, iron, [[-0.332, 0.211], [-0.15, 0.27], [0.15, 0.27], [0.332, 0.211], [0.256, -0.16], [0, -0.271], [-0.256, -0.16]],
        0.111, [0, 1.353, 0.238], [-0.14, 0, 0], 'metal')
      optic(s, root, [0, 1.401, 0.338], 0.156, ember, [-0.26, 0, 0])
      s.tube(root, brass, [[-0.294, 1.573, 0.294], [-0.231, 1.275, 0.279], [0, 1.095, 0.267], [0.231, 1.275, 0.279],
        [0.294, 1.573, 0.294]], 0.027, 'trim')

      const bladeOutline = [[-0.135, -0.09], [0.012, -0.155], [0.23, -0.071], [0.427, 0.108], [0.524, 0.333], [0.527, 0.52],
        [0.462, 0.679], [0.427, 0.44], [0.313, 0.269], [0.16, 0.154], [-0.077, 0.102]] as const
      const bladeEdge = [[0.011, -0.135], [0.22, -0.058], [0.42, 0.121], [0.509, 0.334], [0.51, 0.514],
        [0.465, 0.652], [0.473, 0.464], [0.463, 0.335], [0.378, 0.15], [0.194, -0.004]] as const
      for (const side of sides) {
        const leg = s.joint(root, 'leg', [side * 0.30, 0.80, -0.06], side, [0, side * 0.17, side * 0.05])
        piston(s, leg, [0, 0, 0], [side * 0.087, -0.58, 0.033], 0.133)
        s.relief(leg, plum, [[-0.136, 0.151], [0.136, 0.151], [0.127, -0.152], [0, -0.252], [-0.127, -0.152]],
          0.137, [side * 0.075, -0.444, 0.128], [0.08, 0, side * 0.093], 'metal')
        s.disc(leg, brass, [side * 0.103, -0.294, 0.167], [0.093, 0.118, 0.078], frontDisc, 'trim')
        s.bevel(leg, iron, [side * 0.09, -0.722, 0.112], [0.32, 0.142, 0.52], undefined, 'metal')
        for (const x of [-0.083, 0.083]) s.bevel(leg, steel, [side * 0.09 + x, -0.711, 0.346], [0.106, 0.124, 0.153], [0.23, 0, 0], 'trim')

        const upper = s.joint(root, 'arm', [side * 0.457, 1.631, -0.102], side, [-0.12, side * 0.27, side * 0.13])
        s.disc(upper, brass, [side * 0.065, 0.017, 0], [0.152, 0.165, 0.21], axleDisc, 'trim')
        s.bevel(upper, plum, [side * 0.141, 0.069, 0.025], [0.33, 0.212, 0.34], [0, 0, -side * 0.24], 'metal')
        s.tube(upper, iron, [[side * 0.08, 0.011, 0], [side * 0.363, -0.12, 0.066], [side * 0.38, -0.189, 0.335]],
          [0.106, 0.092, 0.074], 'metal')
        piston(s, upper, [side * 0.358, -0.072, 0.031], [side * 0.39, -0.123, 0.299], 0.067, crimson)
        const blade = s.group(upper, [side * 0.344, -0.209, 0.375], [-0.38, side * 0.29, side * 0.22])
        s.relief(blade, steel, bladeOutline.map(([x, y]) => [side * x, y] as const), 0.092, [0, 0, 0], undefined, 'metal')
        s.relief(blade, ivory, bladeEdge.map(([x, y]) => [side * x, y]), 0.015, [0, 0, 0.049], undefined, 'metal')
        s.relief(blade, iron, [[-0.095, -0.065], [0.086, -0.061], [0.224, 0.012], [0.333, 0.121],
          [0.38, 0.236], [0.266, 0.108], [0.124, 0.024], [-0.079, 0.018]].map(([x, y]) => [side * x, y]),
          0.023, [0, 0, 0.051], undefined, 'metal')
        bolts(s, blade, [[0, -0.06, 0.071], [side * 0.21, 0.037, 0.071]], 0.038)

        const lower = s.joint(root, 'arm', [side * 0.388, 1.174, 0.07], side, [-0.22, 0, -side * 0.14])
        piston(s, lower, [side * 0.029, 0, 0], [side * 0.152, -0.134, 0.382], 0.094)
        s.bevel(lower, crimson, [side * 0.118, -0.096, 0.29], [0.21, 0.21, 0.25], [0.21, 0, 0], 'metal')
        s.disc(lower, brass, [side * 0.145, -0.126, 0.419], [0.112, 0.119, 0.12], frontDisc, 'trim')
        for (const offset of [-1, 1]) {
          s.tube(lower, steel, [[side * 0.145 + offset * 0.067, -0.131, 0.426], [side * 0.145 + offset * 0.145, -0.202, 0.55],
            [side * 0.145 + offset * 0.099, -0.287, 0.656]], [0.058, 0.047, 0.018], 'metal')
        }
        s.tube(root, copper, [[side * 0.204, 1.07, -0.36], [side * 0.34, 1.36, -0.434], [side * 0.31, 1.668, -0.341]], 0.051, 'trim')
      }

      const head = s.joint(root, 'head', [0, 1.712, -0.023])
      s.bevel(head, iron, [0, 0.126, 0.009], [0.577, 0.316, 0.447], [-0.13, 0, 0], 'metal')
      s.relief(head, plum, [[-0.332, -0.091], [-0.255, 0.164], [-0.142, 0.22], [0.142, 0.22], [0.255, 0.164], [0.332, -0.091],
        [0.13, 0.01], [-0.13, 0.01]], 0.185, [0, 0.221, 0.111], [-0.13, 0, 0], 'metal')
      s.bevel(head, recess, [0, 0.135, 0.238], [0.471, 0.115, 0.051], undefined, 'metal')
      for (const side of sides) {
        s.bevel(head, ember, [side * 0.115, 0.137, 0.268], [0.154, 0.045, 0.021], [0, 0, side * 0.28], 'glow')
        s.bevel(head, steel, [side * 0.235, 0.021, 0.233], [0.080, 0.14, 0.080], [0.21, 0, side * 0.25], 'trim')
      }
    },
  },

  // Zoobot
  KAR_095: {
    height: 1.69, span: 1.72, motion: 'stride',
    build(s) {
      const root = s.root
      const teal = 0x468680
      const lime = 0xb2f28c
      const blue = 0x85dbff
      s.ellipsoid(root, ivory, [0, 1.095, -0.035], [0.42, 0.43, 0.325], [-0.1, 0, 0], 'metal')
      s.bevel(root, teal, [0, 0.723, -0.028], [0.58, 0.22, 0.50], undefined, 'metal')
      s.bevel(root, iron, [0, 1.166, 0.279], [0.614, 0.267, 0.104], [-0.22, 0, 0], 'metal')
      s.bevel(root, teal, [0, 1.168, 0.347], [0.531, 0.189, 0.063], [-0.22, 0, 0], 'metal')
      for (const [x, light] of [[-0.163, lime], [0, amber], [0.163, blue]]) optic(s, root, [x, 1.174, 0.387], 0.058, light, [-0.22, 0, 0])
      s.bevel(root, leather, [0, 1.094, -0.389], [0.89, 0.61, 0.36], undefined, 'metal')

      const supplyColors = [lime, amber, blue] as const
      for (const [index, light] of supplyColors.entries()) {
        const x = (index - 1) * 0.31
        const tank = s.group(root, [x, 0.97, -0.492], [-0.14, 0, (index - 1) * -0.10])
        s.lathe(tank, teal, [0, 0, 0], [[0.082, 0], [0.137, 0.091], [0.137, 0.463], [0.114, 0.512], [0.073, 0.543]], undefined, 'metal')
        s.bevel(tank, light, [0, 0.283, -0.127], [0.139, 0.264, 0.036], undefined, 'glow')
        s.torus(tank, brass, [0, 0.149, 0], 0.129, 0.028, topRing, 'trim')
        s.torus(tank, brass, [0, 0.442, 0], 0.129, 0.025, topRing, 'trim')
        s.disc(tank, iron, [0, 0.551, 0], [0.077, 0.087, 0.061], undefined, 'metal')
        s.ellipsoid(tank, light, [0, 0.601, 0], [0.061, 0.048, 0.061], undefined, 'glow')
      }

      for (const side of sides) {
        const leg = s.joint(root, 'leg', [side * 0.221, 0.69, -0.058], side, [0, side * 0.15, 0])
        piston(s, leg, [0, 0, 0], [side * 0.043, -0.492, 0.079], 0.093)
        s.bevel(leg, teal, [side * 0.043, -0.38, 0.11], [0.225, 0.29, 0.245], [0.095, 0, 0], 'metal')
        s.bevel(leg, leather, [side * 0.045, -0.624, 0.155], [0.33, 0.13, 0.54])
        s.bevel(leg, ivory, [side * 0.045, -0.530, 0.189], [0.286, 0.139, 0.45], undefined, 'metal')
        bolts(s, leg, [[side * 0.044, -0.386, 0.245]], 0.034)
      }
      const scoop = s.joint(root, 'arm', [0.371, 1.261, 0.016], 1, [-0.28, 0, 0.20])
      s.ellipsoid(scoop, teal, [0.063, 0.011, 0], [0.155, 0.144, 0.169], undefined, 'metal')
      piston(s, scoop, [0.06, -0.046, 0.026], [0.152, -0.322, 0.235], 0.099)
      s.bevel(scoop, ivory, [0.138, -0.274, 0.198], [0.20, 0.21, 0.24], [-0.44, 0, 0], 'metal')
      s.tube(scoop, leather, [[0.145, -0.33, 0.23], [0.167, -0.353, 0.45]], 0.049, 'metal')
      const bowl = s.group(scoop, [0.177, -0.35, 0.618], [0.15, 0, -0.12])
      s.lathe(bowl, teal, [0, 0, 0], [[0, -0.092], [0.105, -0.092], [0.176, -0.067], [0.213, -0.013], [0.219, 0.018],
        [0.192, 0.022], [0.163, -0.024], [0.095, -0.045], [0, -0.047]], undefined, 'metal')
      s.torus(bowl, brass, [0, 0.010, 0], 0.211, 0.026, topRing, 'trim')
      s.ellipsoid(bowl, strawGold, [0.042, -0.028, 0.068], [0.073, 0.045, 0.052])
      s.ellipsoid(bowl, 0xa86f4c, [-0.069, -0.024, 0.003], [0.058, 0.043, 0.054])

      const kit = s.joint(root, 'arm', [-0.385, 1.25, -0.045], -1, [-0.11, 0, -0.12])
      piston(s, kit, [-0.016, 0, 0], [-0.15, -0.32, 0.203], 0.102, teal)
      s.bevel(kit, leather, [-0.17, -0.297, 0.219], [0.241, 0.306, 0.235], [-0.18, 0, 0.12], 'metal')
      s.bevel(kit, teal, [-0.175, -0.242, 0.306], [0.218, 0.172, 0.086], [-0.18, 0, 0.12], 'metal')
      s.ellipsoid(kit, lime, [-0.173, -0.263, 0.357], [0.041, 0.035, 0.014], undefined, 'glow')
      for (const [x, y] of [[-0.218, -0.216], [-0.172, -0.195], [-0.128, -0.216]]) {
        s.ellipsoid(kit, lime, [x, y, 0.355], [0.018, 0.023, 0.014], undefined, 'glow')
      }

      const head = s.joint(root, 'head', [0, 1.485, 0.058])
      s.ellipsoid(head, ivory, [0, 0.178, 0], [0.34, 0.26, 0.278], undefined, 'metal')
      s.bevel(head, teal, [0, 0.18, 0.22], [0.57, 0.193, 0.16], [-0.25, 0, 0], 'metal')
      for (const side of sides) {
        optic(s, head, [side * 0.144, 0.192, 0.304], 0.096, ice, [-0.23, side * 0.15, 0])
        s.disc(head, brass, [side * 0.319, 0.168, -0.01], [0.114, 0.114, 0.075], axleDisc, 'trim')
      }
      s.bevel(head, teal, [0, 0.333, 0.07], [0.65, 0.094, 0.57], [-0.13, 0, 0], 'metal')
      s.ellipsoid(head, teal, [0, 0.363, -0.041], [0.298, 0.136, 0.225], undefined, 'metal')
      s.bevel(head, brass, [0, 0.389, 0.242], [0.187, 0.076, 0.046], [-0.16, 0, 0], 'trim')
      s.tube(head, steel, [[0.161, 0.412, -0.092], [0.224, 0.505, -0.13], [0.243, 0.577, -0.168]], 0.023, 'metal')
      s.ellipsoid(head, lime, [0.244, 0.58, -0.169], [0.034, 0.038, 0.034], undefined, 'glow')
    },
  },

  // Guard Bot
  BOT_218t: {
    height: 1.38, span: 1.37, motion: 'hover', lift: 0.10,
    build(s) {
      const root = s.root
      const blue = 0x375b7c
      s.ellipsoid(root, blue, [0, 0.97, -0.12], [0.47, 0.42, 0.39], undefined, 'metal')
      s.lathe(root, steel, [0, 0, -0.14], [[0.24, 0.19], [0.25, 0.24], [0.173, 0.335], [0.179, 0.54],
        [0.36, 0.69], [0.389, 0.78]], undefined, 'metal')
      s.torus(root, brass, [0, 0.239, -0.14], 0.227, 0.039, topRing, 'trim')
      s.disc(root, ice, [0, 0.189, -0.14], [0.161, 0.118, 0.087], undefined, 'glow')
      for (const side of sides) {
        const vane = s.joint(root, 'wing', [side * 0.342, 0.812, -0.199], side, [0, -side * 0.19, side * 0.19])
        s.bevel(vane, iron, [side * 0.168, 0, 0], [0.37, 0.127, 0.35], undefined, 'metal')
        s.bevel(vane, steel, [side * 0.234, 0.046, -0.038], [0.21, 0.107, 0.27], undefined, 'trim')
        s.bevel(vane, side === -1 ? 0xff6e58 : 0x75bfff, [side * 0.249, 0.108, -0.031], [0.14, 0.047, 0.13], undefined, 'glow')
        s.tube(root, steel, [[side * 0.283, 0.787, 0.148], [side * 0.402, 0.889, 0.267], [side * 0.363, 1.1, 0.319]], 0.042, 'trim')
      }

      const barrier = s.joint(root, 'arm', [0, 0.93, 0.319], 0, [-0.22, 0, 0])
      const outer = [[-0.456, 0.247], [-0.338, 0.34], [0.338, 0.34], [0.456, 0.247], [0.393, -0.157],
        [0.251, -0.342], [0, -0.484], [-0.251, -0.342], [-0.393, -0.157]] as const
      s.relief(barrier, steel, outer, 0.193, [0, 0, 0], undefined, 'trim')
      s.relief(barrier, blue, outer.map(([x, y]) => [x * 0.87, y * 0.86] as const), 0.062, [0, 0, 0.112], undefined, 'metal')
      s.relief(barrier, ice, patrolChevron.map(([x, y]) => [x * 0.259, y * 0.105]),
        0.022, [0, 0, 0.154], undefined, 'glow')
      s.relief(barrier, ivory, patrolChevron.map(([x, y]) => [x * 0.194, y * 0.099]),
        0.027, [0, -0.135, 0.154], undefined, 'metal')
      bolts(s, barrier, [[-0.348, 0.217, 0.138], [0.348, 0.217, 0.138], [0, -0.363, 0.143]], 0.025)

      const head = s.joint(root, 'head', [0, 1.249, -0.08])
      s.bevel(head, iron, [0, 0.111, 0], [0.49, 0.214, 0.36], undefined, 'metal')
      optic(s, head, [0, 0.113, 0.188], 0.096, amber, [-0.19, 0, 0])
      s.bevel(head, blue, [0, 0.229, 0.025], [0.55, 0.096, 0.41], [-0.11, 0, 0], 'metal')
      s.tube(head, steel, [[-0.169, 0.23, -0.089], [-0.233, 0.40, -0.141]], 0.022, 'trim')
      s.ellipsoid(head, ice, [-0.234, 0.403, -0.142], [0.034, 0.042, 0.034], undefined, 'glow')
    },
  },

  // Microbot
  BOT_312t: {
    height: 0.96, span: 1.27, motion: 'roll',
    build(s) {
      const root = s.root
      const purple = 0x67609a
      const violet = 0xd1abff
      wheel(s, root, [0, 0.526, -0.10], 0, 0.50, 0.30, purple)
      s.bevel(root, iron, [0, 0.703, -0.10], [0.54, 0.205, 0.76], undefined, 'metal')
      s.ellipsoid(root, purple, [0, 0.977, -0.061], [0.329, 0.348, 0.37], [0.18, 0, 0], 'metal')
      for (const side of sides) {
        s.tube(root, steel, [[side * 0.20, 0.912, -0.295], [side * 0.31, 0.707, -0.28], [side * 0.25, 0.521, -0.12]], 0.055, 'metal')
        s.disc(root, brass, [side * 0.261, 0.535, -0.10], [0.091, 0.109, 0.070], axleDisc, 'trim')
        s.bevel(root, iron, [side * 0.233, 0.105, -0.065], [0.146, 0.13, 0.28], undefined, 'metal')
      }
      const head = s.joint(root, 'head', [0, 1.031, -0.009], 0, [-0.14, 0, 0])
      s.bevel(head, purple, [0, 0.099, 0.156], [0.57, 0.29, 0.51], [-0.10, 0, 0], 'metal')
      optic(s, head, [0, 0.084, 0.421], 0.177, violet, [-0.18, 0, 0])
      s.bevel(head, steel, [0, 0.228, 0.238], [0.55, 0.115, 0.32], [-0.19, 0, 0], 'trim')
      bolts(s, head, [[-0.219, 0.074, 0.418], [0.219, 0.074, 0.418]], 0.034)
      for (const side of sides) {
        const feeler = s.joint(head, 'crest', [side * 0.172, 0.217, -0.013], side, [0.17, 0, -side * 0.40])
        s.disc(feeler, iron, [0, 0.041, 0], [0.056, 0.076, 0.10], undefined, 'metal')
        s.tube(feeler, brass, [[0, 0.064, 0], [0, 0.204, 0], [side * 0.045, side === -1 ? 0.356 : 0.287, -0.061]], 0.026, 'trim')
        s.ellipsoid(feeler, violet, [side * 0.046, side === -1 ? 0.36 : 0.29, -0.061], [0.045, 0.052, 0.048], undefined, 'glow')
      }
    },
  },

  // Jo-E Bot
  BOT_445t: {
    height: 1.02, span: 1.37, motion: 'bound',
    build(s) {
      const root = s.root
      s.ellipsoid(root, copper, [0, 0.674, -0.138], [0.293, 0.36, 0.30], [0.21, 0, 0], 'metal')
      s.ellipsoid(root, ivory, [0, 0.669, 0.105], [0.209, 0.263, 0.124], [-0.2, 0, 0], 'metal')
      s.bevel(root, leather, [0, 0.52, 0.165], [0.30, 0.10, 0.076], [0.18, 0, 0], 'metal')
      optic(s, root, [0, 0.711, 0.231], 0.062, amber, [-0.19, 0, 0])
      for (const side of sides) {
        const leg = s.joint(root, 'leg', [side * 0.175, 0.542, -0.174], side, [0, side * 0.19, side * 0.14])
        s.ellipsoid(leg, copper, [side * 0.046, -0.106, -0.033], [0.156, 0.214, 0.206], [0.34, 0, 0], 'metal')
        bearing(s, leg, [side * 0.183, -0.134, -0.009], 0.105, side, leather)
        piston(s, leg, [side * 0.06, -0.18, -0.036], [side * 0.065, -0.369, 0.158], 0.063)
        s.bevel(leg, rubber, [side * 0.067, -0.468, 0.25], [0.25, 0.14, 0.57])
        s.bevel(leg, copper, [side * 0.067, -0.387, 0.28], [0.229, 0.14, 0.49], undefined, 'metal')
        s.bevel(leg, brass, [side * 0.068, -0.328, 0.463], [0.16, 0.064, 0.103], [-0.22, 0, 0], 'trim')
        const arm = s.joint(root, 'arm', [side * 0.217, 0.81, 0.036], side)
        s.tube(arm, iron, [[0, 0, 0], [side * 0.045, -0.053, 0.104], [side * 0.021, -0.158, 0.185]], [0.062, 0.049, 0.038], 'metal')
        s.ellipsoid(arm, copper, [side * 0.015, -0.15, 0.181], [0.058, 0.052, 0.076], undefined, 'metal')
      }
      const tail = s.joint(root, 'tail', [0, 0.605, -0.369])
      s.tube(tail, copper, [[0, 0, 0], [0, -0.112, -0.174], [0.034, -0.175, -0.34], [0.16, -0.12, -0.441]], [0.102, 0.078, 0.056, 0.024], 'metal')
      s.torus(tail, brass, [0.025, -0.14, -0.277], 0.075, 0.019, [0.4, -0.19, 0], 'trim')
      const head = s.joint(root, 'head', [0, 0.934, 0.065], 0, [0.02, -0.13, 0.075])
      kangarooHead(s, head, 0.92)
    },
  },

  // Robosaur
  BOT_537t: {
    height: 1.91, span: 2.04, motion: 'stride',
    build(s) {
      const root = s.root
      const ceramic = 0xb5cbc4
      const green = 0x567a71
      s.ellipsoid(root, iron, [0, 0.983, -0.225], [0.401, 0.426, 0.562], [0.31, 0, 0], 'metal')
      s.ellipsoid(root, green, [0, 1.116, -0.257], [0.427, 0.425, 0.501], [0.28, 0, 0], 'metal')
      s.ellipsoid(root, ceramic, [0, 1.169, 0.116], [0.302, 0.351, 0.286], [-0.33, 0, 0], 'metal')
      s.tube(root, green, [[0, 1.053, 0.01], [0, 1.414, 0.071], [0, 1.646, 0.136], [0, 1.674, 0.307]],
        [0.25, 0.219, 0.154, 0.145], 'metal')
      for (const [y, z, radius] of [[1.299, 0.187, 0.229], [1.421, 0.199, 0.189], [1.545, 0.218, 0.16]]) {
        s.torus(root, brass, [0, y, z], radius, 0.026, [1.17, 0, 0], 'trim')
      }
      for (const side of sides) {
        const thigh = s.joint(root, 'leg', [side * 0.32, 0.948, -0.271], side, [0, side * 0.10, side * 0.14])
        s.ellipsoid(thigh, ceramic, [side * 0.079, -0.149, 0.065], [0.207, 0.34, 0.285], [-0.45, 0, 0], 'metal')
        s.disc(thigh, green, [side * 0.245, -0.178, 0.092], [0.151, 0.151, 0.078], axleDisc, 'metal')
        bearing(s, thigh, [side * 0.285, -0.178, 0.092], 0.141, side, green)
        s.tube(thigh, iron, [[side * 0.10, -0.26, 0.16], [side * 0.113, -0.496, -0.069], [side * 0.093, -0.797, 0.068]],
          [0.134, 0.105, 0.103], 'metal')
        piston(s, thigh, [side * 0.208, -0.373, -0.053], [side * 0.193, -0.778, 0.058], 0.062)
        s.bevel(thigh, green, [side * 0.087, -0.849, 0.157], [0.35, 0.171, 0.55], undefined, 'metal')
        for (const x of [-0.108, 0, 0.108]) {
          s.tube(thigh, ivory, [[side * 0.087 + x, -0.82, 0.347], [side * 0.087 + x, -0.846, 0.444],
            [side * 0.087 + x, -0.911, 0.514 - Math.abs(x) * 0.27]], [0.054, 0.042, 0.013], 'metal')
        }
        const arm = s.joint(root, 'arm', [side * 0.263, 1.276, 0.14], side, [-0.23, 0, side * 0.14])
        s.disc(arm, brass, [side * 0.039, 0, 0], [0.086, 0.086, 0.12], axleDisc, 'trim')
        s.tube(arm, green, [[0, 0, 0], [side * 0.06, -0.195, 0.038], [side * 0.056, -0.193, 0.245]], [0.074, 0.060, 0.049], 'metal')
        for (const x of [-0.038, 0.038]) s.tube(arm, ivory, [[side * 0.055 + x, -0.194, 0.213], [side * 0.055 + x, -0.235, 0.327]], [0.026, 0.014], 'metal')
      }

      const tail = s.joint(root, 'tail', [0, 1.066, -0.616])
      s.tube(tail, green, [[0, 0, 0], [0.023, -0.095, -0.201], [0.123, -0.157, -0.476], [0.273, -0.106, -0.714],
        [0.521, -0.067, -0.844]], [0.207, 0.157, 0.115, 0.071, 0.028], 'metal')
      for (const [x, y, z, radius] of [[0.031, -0.072, -0.154, 0.17], [0.099, -0.148, -0.393, 0.139], [0.198, -0.137, -0.594, 0.105]]) {
        s.torus(tail, brass, [x, y, z], radius, 0.024, [0.28, -0.36, 0], 'trim')
      }
      s.relief(tail, ceramic, [[-0.08, 0], [0.055, -0.02], [0.08, 0.108], [0.02, 0.116]],
        0.065, [0.039, 0.041, -0.216], axleRing, 'metal')
      for (const [y, z, size] of [[1.467, -0.42, 0.164], [1.410, -0.60, 0.131]]) {
        s.relief(root, ceramic, [[-0.63 * size, 0], [0.04, -0.03], [0.69 * size, size], [0.06, size * 0.98]],
          0.087, [0, y, z], axleRing, 'metal')
      }

      const head = s.joint(root, 'head', [0, 1.641, 0.238], 0, [0.08, 0, 0])
      s.relief(head, green, [[-0.33, -0.089], [-0.307, 0.209], [-0.16, 0.324], [0.18, 0.324], [0.322, 0.194], [0.346, -0.094]],
        0.47, [0, 0.095, 0.088], [-0.06, 0, 0], 'metal')
      s.bevel(head, ceramic, [0, 0.104, 0.387], [0.611, 0.269, 0.564], [0.12, 0, 0], 'metal')
      s.bevel(head, green, [0, 0.18, 0.543], [0.51, 0.119, 0.32], [0.19, 0, 0], 'metal')
      s.bevel(head, recess, [0, 0.092, 0.665], [0.28, 0.068, 0.047], [0.14, 0, 0])
      for (const side of sides) {
        optic(s, head, [side * 0.25, 0.213, 0.291], 0.104, amber, [-0.24, side * 0.57, 0])
        s.bevel(head, ceramic, [side * 0.233, 0.30, 0.276], [0.22, 0.099, 0.28], [0.23, side * 0.11, side * 0.16], 'metal')
        grille(s, head, [side * 0.286, 0.113, 0.505], 0.177, 0.117, [0.12, side * 1.18, -side * 0.08])
        for (const [index, z] of [0.31, 0.438, 0.548].entries()) {
          s.disc(head, ivory, [side * (0.253 - index * 0.016), -0.043, z], [0.048, 0.009, 0.141 - index * 0.021], [0.17, 0, side * 0.13], 'metal')
        }
      }
      const jaw = s.joint(head, 'jaw', [0, -0.029, 0.068], 0, [0.19, 0, 0])
      s.bevel(jaw, iron, [0, -0.122, 0.245], [0.517, 0.178, 0.51], [0.04, 0, 0], 'metal')
      s.bevel(jaw, green, [0, -0.136, 0.453], [0.457, 0.142, 0.206], [0.13, 0, 0], 'metal')
      for (const side of sides) {
        s.disc(jaw, brass, [side * 0.253, -0.078, 0.078], [0.086, 0.091, 0.054], axleDisc, 'trim')
        for (const z of [0.271, 0.402]) s.disc(jaw, ivory, [side * 0.215, -0.013, z], [0.008, 0.039, 0.083], undefined, 'metal')
      }
    },
  },

  // Damaged Golem
  skele21: {
    height: 1.31, span: 1.52, motion: 'stalk',
    build(s) {
      const root = s.root
      const cloth = 0x9c4c3d
      s.bevel(root, iron, [0.026, 0.676, 0.005], [0.437, 0.188, 0.318], [0.08, 0, -0.12], 'metal')
      s.tube(root, steel, [[0.03, 0.64, -0.012], [-0.008, 0.847, -0.038], [-0.117, 1.19, 0.003], [-0.153, 1.436, 0.036]],
        [0.089, 0.093, 0.079, 0.057], 'metal')
      s.relief(root, wood, [[-0.316, 0.287], [-0.12, 0.353], [0.024, 0.197], [-0.067, 0.083], [0.052, -0.034], [0.121, -0.224],
        [-0.276, -0.266], [-0.334, -0.105]], 0.23, [-0.053, 1.006, 0.059], [0.05, 0, -0.16])
      s.relief(root, 0x946649, [[-0.037, 0.14], [0.269, 0.249], [0.338, 0.167], [0.275, -0.095], [0.129, -0.156], [0.16, -0.01]],
        0.101, [0.017, 0.918, 0.093], [-0.13, 0, -0.11])
      s.tube(root, copper, [[-0.226, 0.926, 0.155], [-0.12, 0.86, 0.213], [0.052, 0.927, 0.216], [0.141, 1.098, 0.144]], 0.035, 'metal')
      optic(s, root, [-0.042, 1.025, 0.163], 0.091, amber, [-0.21, 0.16, 0])
      s.bevel(root, leather, [-0.29, 0.754, 0.107], [0.21, 0.07, 0.067], [0, 0, -0.27])
      bolts(s, root, [[-0.26, 0.927, 0.177], [-0.32, 1.205, 0.22]], 0.030)
      straw(s, root, [0.126, 1.076, -0.02], 0.29, [-0.25, -0.3, -1.12])

      const left = s.joint(root, 'leg', [-0.186, 0.657, -0.026], -1, [0, -0.17, -0.13])
      s.bevel(left, wood, [-0.037, -0.232, -0.016], [0.175, 0.459, 0.18], [0.11, 0, -0.07])
      s.disc(left, brass, [-0.092, -0.374, 0.024], [0.092, 0.103, 0.143], axleDisc, 'trim')
      s.bevel(left, iron, [-0.103, -0.579, 0.106], [0.284, 0.151, 0.424], undefined, 'metal')
      straw(s, left, [-0.08, -0.293, -0.016], 0.24, [0.31, 0, 2.33])
      const right = s.joint(root, 'leg', [0.231, 0.642, 0.002], 1, [0, 0.13, 0.20])
      piston(s, right, [0, 0, 0], [0.09, -0.439, 0.062], 0.092, copper)
      s.bevel(right, iron, [0.089, -0.568, 0.076], [0.245, 0.139, 0.311], undefined, 'metal')
      s.bevel(right, steel, [0.082, -0.576, 0.242], [0.126, 0.092, 0.121], [0.16, 0, 0], 'metal')

      const arm = s.joint(root, 'arm', [-0.296, 1.222, 0], -1, [-0.24, 0, -0.39])
      s.bevel(arm, wood, [-0.141, -0.143, 0.022], [0.197, 0.433, 0.184], [0.13, 0, -0.26])
      s.bevel(arm, iron, [-0.176, -0.34, 0.082], [0.234, 0.112, 0.206], undefined, 'metal')
      for (const x of [-0.247, -0.131]) s.tube(arm, steel, [[x, -0.355, 0.108], [x - 0.007, -0.489, 0.144],
        [x + 0.025, -0.522, 0.242]], [0.039, 0.031, 0.012], 'metal')
      straw(s, arm, [-0.151, -0.134, -0.018], 0.24, [0.1, 0, 1.51])
      s.tube(root, copper, [[0.196, 1.201, -0.016], [0.365, 1.189, 0.015], [0.411, 1.062, 0.089], [0.36, 0.974, 0.181]], 0.029, 'metal')
      s.bevel(root, steel, [0.197, 1.208, -0.012], [0.176, 0.148, 0.177], [0.06, 0, -0.33], 'metal')
      s.facet(root, amber, [0.357, 0.972, 0.182], [0.033, 0.057, 0.031], [0.23, 0.15, 0.4], 'glow')

      const head = s.joint(root, 'head', [-0.13, 1.319, 0.051], 0, [0.07, -0.12, 0.28])
      s.relief(head, 0xb8915e, [[-0.209, 0.055], [-0.202, 0.292], [-0.107, 0.369], [0.149, 0.339], [0.224, 0.226],
        [0.109, 0.124], [0.17, 0.036], [-0.094, 0.014]], 0.287, [0, 0, 0])
      s.relief(head, leather, [[-0.329, 0.006], [-0.282, 0.07], [-0.116, 0.088], [0.063, 0.069], [0.28, 0.081], [0.162, -0.019],
        [0.032, -0.03], [-0.061, -0.007], [-0.169, -0.03]], 0.38, [-0.061, 0.322, -0.056], [0.08, 0, 0.12])
      s.bevel(head, cloth, [-0.138, 0.385, 0.014], [0.26, 0.099, 0.25], [0.12, 0, 0.22])
      optic(s, head, [-0.081, 0.186, 0.154], 0.085, amber)
      s.tube(head, iron, [[0.057, 0.259, 0.154], [0.095, 0.214, 0.163], [0.058, 0.172, 0.164]], 0.024, 'metal')
      straw(s, head, [0.125, 0.137, -0.025], 0.21, [0.38, 0, -2.08])
    },
  },
}
