import { Euler, Quaternion, Vector3 } from 'three'
import type { Group } from 'three'
import type { Blueprint, Finish, Point, Sculpt } from '../sculpt.ts'

const sides = [-1, 1] as const
const iron = 0x414b5a
const steel = 0xa4b6bb
const brass = 0xd4a25b
const coal = 0x252d3b
const ceramic = 0xe6d9b9
const mint = 0x80ece0
const amber = 0xffbe5d
const front: Point = [Math.PI / 2, 0, 0]
const top: Point = [-Math.PI / 2, 0, 0]
const axle: Point = [0, 0, Math.PI / 2]
const sideRing: Point = [0, Math.PI / 2, 0]

function lens(s: Sculpt, part: Group, at: Point, size: number, light: number, rotation?: Point): void {
  const eye = s.group(part, at, rotation)
  s.disc(eye, coal, [0, 0, 0], [size * 1.03, size * 1.14, size * 0.47], front, 'metal')
  s.torus(eye, brass, [0, 0, size * 0.28], size * 0.85, size * 0.14, undefined, 'trim')
  s.ellipsoid(eye, light, [0, 0, size * 0.23], [size * 0.69, size * 0.69, size * 0.32], undefined, 'glow')
  s.facet(eye, 0xfff5d2, [-size * 0.21, size * 0.28, size * 0.54], [size * 0.19, size * 0.13, size * 0.05], [0, 0, 0.43], 'glow')
}

function bolts(s: Sculpt, part: Group, points: readonly Point[], size = 0.033, rotation = front): void {
  for (const at of points) s.disc(part, brass, at, [size * 0.79, size, size * 0.53], rotation, 'trim')
}

function ram(s: Sculpt, part: Group, from: Point, to: Point, size: number, enamel = iron): void {
  const dir = new Vector3(...to).sub(new Vector3(...from))
  const length = dir.length()
  const angles = new Euler().setFromQuaternion(new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), dir.normalize()))
  const rotation: Point = [angles.x, angles.y, angles.z]
  s.lathe(part, enamel, from, [[0, 0], [0.92, 0], [1, 0.08], [1, 0.48], [0.83, 0.57], [0.56, 0.57], [0, 0.57]]
    .map(([r, y]) => [r * size, y * length]), rotation, 'metal')
  s.lathe(part, steel, from, [[0.5, 0.49], [0.50, 0.86], [0.72, 0.90], [0.71, 1], [0, 1]]
    .map(([r, y]) => [r * size, y * length]), rotation, 'metal')
  s.disc(part, brass, new Vector3(...from).addScaledVector(dir, length * 0.49).toArray(),
    [size * 0.94, size * 1.04, size * 0.34], rotation, 'trim')
}

function wheel(s: Sculpt, parent: Group, at: Point, side: number, radius: number, depth: number, hub: number, tread = 0): void {
  const joint = s.joint(parent, 'wheel', at, side)
  s.lathe(joint, coal, [0, 0, 0], [[0, -0.48], [0.76, -0.48], [0.91, -0.42], [1, -0.24],
    [1, 0.24], [0.89, 0.45], [0.75, 0.50], [0, 0.50]].map(([r, x]) => [r * radius, x * depth]), axle)
  for (const face of side ? [side] : sides) {
    s.disc(joint, hub, [face * depth * 0.49, 0, 0], [radius * 0.70, radius * 0.73, depth * 0.19], axle, 'metal')
    s.torus(joint, brass, [face * depth * 0.60, 0, 0], radius * 0.53, radius * 0.066, sideRing, 'trim')
    s.disc(joint, steel, [face * depth * 0.67, 0, 0], [radius * 0.21, radius * 0.26, depth * 0.16], axle, 'metal')
  }
  for (let i = 0; i < tread; i++) {
    const a = i * Math.PI * 2 / tread
    s.bevel(joint, iron, [0, Math.cos(a) * radius, Math.sin(a) * radius], [depth * 0.86, radius * 0.11, radius * 0.29],
      [a, (i % 2 ? -1 : 1) * 0.14, 0], 'metal')
  }
}

function foot(s: Sculpt, root: Group, side: number, hip: Point, end: Point, size: number, enamel: number): Group {
  const leg = s.joint(root, 'leg', hip, side)
  const [x, y, z] = end
  const mid: Point = [x * 0.68, y * 0.53, z * 0.38 - 0.041]
  s.disc(leg, iron, [0, 0, 0], [size * 0.89, size * 0.89, size * 1.04], axle, 'metal')
  ram(s, leg, [0, 0, 0], mid, size * 0.67, enamel)
  ram(s, leg, mid, end, size * 0.53)
  s.disc(leg, brass, [mid[0] + side * size * 0.41, mid[1], mid[2]], [size * 0.48, size * 0.48, size * 0.49], axle, 'trim')
  s.bevel(leg, coal, [x, y - size * 0.19, z + size * 0.45], [size * 1.83, size * 0.56, size * 2.35])
  s.bevel(leg, enamel, [x, y + size * 0.16, z + size * 0.51], [size * 1.63, size * 0.63, size * 2.05], [-0.12, 0, 0], 'metal')
  return leg
}

function vent(s: Sculpt, part: Group, at: Point, width: number, height: number, rotation?: Point): void {
  const grill = s.group(part, at, rotation)
  s.bevel(grill, coal, [0, 0, 0], [width, height, height * 0.20], undefined, 'metal')
  for (const y of [-0.27, 0, 0.27]) s.bevel(grill, steel, [0, y * height, height * 0.14], [width * (y ? 0.73 : 0.82), height * 0.105, height * 0.12], [-0.32, 0, 0], 'metal')
}

function crest(s: Sculpt, part: Group, at: Point, radius: number, color: number, rotation?: Point): void {
  const badge = s.group(part, at, rotation)
  const outline = [[-0.89, 0.46], [0, 0.84], [0.89, 0.46], [0.76, -0.36], [0, -0.95], [-0.76, -0.36]] as const
  s.relief(badge, brass, outline.map(([x, y]) => [x * radius, y * radius]), radius * 0.29, [0, 0, 0], undefined, 'trim')
  s.relief(badge, color, outline.map(([x, y]) => [x * radius * 0.71, y * radius * 0.71]), radius * 0.15, [0, 0, radius * 0.18], undefined, 'metal')
}

function vessel(s: Sculpt, part: Group, at: Point, radius: number, length: number, casing: number, light: number, rotation?: Point): Group {
  const tank = s.group(part, at, rotation)
  s.lathe(tank, casing, [0, 0, 0], [[0, 0], [0.62, 0], [1, 0.14], [1, 0.82], [0.73, 0.95], [0.39, 0.97], [0, 0.97]]
    .map(([r, y]) => [r * radius, y * length]), undefined, 'metal')
  for (const y of [0.19, 0.79]) s.torus(tank, brass, [0, y * length, 0], radius * 0.97, radius * 0.14, top, 'trim')
  s.bevel(tank, light, [0, length * 0.48, radius * 0.89], [radius * 0.77, length * 0.48, radius * 0.28], undefined, 'glow')
  s.disc(tank, iron, [0, length * 0.99, 0], [radius * 0.41, radius * 0.51, length * 0.12], undefined, 'metal')
  return tank
}

function fin(s: Sculpt, parent: Group, at: Point, outline: readonly (readonly [number, number])[], color: number, tilt: Point,
  finish: Finish = 'metal', depth = 0.048): Group {
  const panel = s.group(parent, at, tilt)
  s.relief(panel, color, outline, depth, [0, 0, 0], undefined, finish)
  return panel
}

export const constructs: Record<string, Blueprint> = {
  // Holy Mecherel
  BG20_401: {
    height: 1.50, span: 1.92, motion: 'hover', lift: 0.26,
    build(s) {
      const { root } = s
      const blue = 0x498eac
      const ochre = 0xe7c784
      s.ellipsoid(root, blue, [0, 0.758, -0.133], [0.272, 0.311, 0.486], [-0.23, 0, 0], 'metal')
      s.ellipsoid(root, ceramic, [0, 0.628, 0.074], [0.237, 0.213, 0.342], [-0.22, 0, 0], 'metal')
      for (const [y, z, r] of [[0.769, -0.159, 0.278], [0.77, -0.346, 0.238], [0.737, -0.505, 0.16]]) {
        s.torus(root, ochre, [0, y, z], r, 0.024, [0, 0, 0], 'trim')
      }
      const head = s.joint(root, 'head', [0, 0.843, 0.208], 0, [-0.17, -0.18, 0.03])
      s.ellipsoid(head, blue, [0, 0.041, 0.104], [0.287, 0.244, 0.289], undefined, 'metal')
      s.bevel(head, ceramic, [0, -0.019, 0.302], [0.447, 0.181, 0.188], [-0.06, 0, 0], 'metal')
      const jaw = s.joint(head, 'jaw', [0, -0.063, 0.171], 0, [0.23, 0, 0])
      s.bevel(jaw, iron, [0, -0.068, 0.118], [0.362, 0.127, 0.226], undefined, 'metal')
      vent(s, head, [0, -0.042, 0.402], 0.31, 0.076)
      for (const side of sides) {
        lens(s, head, [side * 0.191, 0.088, 0.248], 0.103, 0xffdc8b, [-0.18, side * 0.61, 0])
        const wing = s.joint(root, 'wing', [side * 0.206, 0.656, -0.089], side, [0.42, side * 0.22, -side * 0.46])
        const panel = fin(s, wing, [side * 0.093, 0, -0.064], [[0, 0.112], [side * 0.447, 0.221], [side * 0.473, 0.064],
          [side * 0.326, -0.103], [side * 0.015, -0.077]], ceramic, [0, side * 0.24, -side * 0.3])
        s.tube(panel, brass, [[side * 0.083, 0.072, 0.03], [side * 0.261, 0.118, 0.034], [side * 0.442, 0.206, 0.028]], 0.021, 'trim')
        s.disc(wing, blue, [side * 0.375, -0.103, -0.07], [0.074, 0.079, 0.17], front, 'metal')
        s.ellipsoid(wing, mint, [side * 0.375, -0.103, -0.182], [0.054, 0.054, 0.041], undefined, 'glow')
      }
      const tail = s.joint(root, 'tail', [0, 0.738, -0.528], 0, [0, -0.26, 0])
      ram(s, tail, [0, 0, 0], [0, 0.01, -0.239], 0.104, blue)
      fin(s, tail, [0, 0, -0.201], [[-0.019, 0], [0.157, 0.254], [0.409, 0.358], [0.303, 0.087],
        [0.385, -0.258], [0.141, -0.144]], blue, [0, Math.PI / 2, 0], 'metal', 0.088)
      const halo = s.joint(head, 'crest', [0, 0.305, -0.027], 0, [0.41, 0.12, 0.07])
      s.torus(halo, ochre, [0, 0.091, 0], 0.30, 0.035, top, 'trim')
      s.torus(halo, amber, [0, 0.113, 0], 0.289, 0.012, top, 'glow')
      crest(s, head, [0, 0.173, 0.315], 0.087, blue, [-0.55, 0, 0])
    },
  },

  // Pupbot
  BG21_022: {
    height: 1.23, span: 1.57, motion: 'bound',
    build(s) {
      const { root } = s
      const pink = 0xbe746a
      const aqua = 0x578894
      s.ellipsoid(root, pink, [0, 0.564, -0.192], [0.275, 0.254, 0.397], [0.18, 0, 0], 'metal')
      s.bevel(root, ceramic, [0, 0.566, 0.123], [0.44, 0.291, 0.295], [-0.16, 0, 0], 'metal')
      for (const side of sides) {
        foot(s, root, side, [side * 0.189, 0.457, -0.399], [side * 0.061, -0.36, -0.009 + side * 0.075], 0.126, pink)
        const fore = foot(s, root, side, [side * 0.174, 0.462, 0.175], [side * 0.066, -0.366 + (side < 0 ? 0.096 : 0), 0.14], 0.122, ceramic)
        bolts(s, fore, [[side * 0.064, -0.334 + (side < 0 ? 0.096 : 0), 0.315]], 0.029)
      }
      const tail = s.joint(root, 'tail', [0, 0.634, -0.517], 1)
      s.tube(tail, aqua, [[0, 0, 0], [0.108, 0.154, -0.147], [0.173, 0.306, -0.183], [0.162, 0.386, -0.129]], [0.068, 0.056, 0.043, 0.022], 'metal')
      s.ellipsoid(tail, amber, [0.166, 0.391, -0.124], [0.043, 0.048, 0.042], undefined, 'glow')
      const head = s.joint(root, 'head', [0, 0.779, 0.131], 0, [-0.16, -0.13, 0.19])
      s.ellipsoid(head, pink, [0, 0.104, 0.095], [0.306, 0.251, 0.26], undefined, 'metal')
      s.bevel(head, ceramic, [0, -0.005, 0.291], [0.398, 0.20, 0.238], [-0.13, 0, 0], 'metal')
      s.bevel(head, coal, [0, 0.054, 0.425], [0.168, 0.091, 0.077], [-0.14, 0, 0], 'metal')
      const jaw = s.joint(head, 'jaw', [0, -0.071, 0.155], 0, [0.19, 0, 0])
      s.bevel(jaw, aqua, [0, -0.042, 0.136], [0.305, 0.094, 0.201], undefined, 'metal')
      s.ellipsoid(jaw, 0xe49393, [0, -0.033, 0.262], [0.064, 0.030, 0.081], [0.17, 0, 0], 'hide')
      for (const side of sides) {
        lens(s, head, [side * 0.175, 0.124, 0.291], 0.085, mint, [-0.16, side * 0.32, 0])
        const ear = s.joint(head, 'crest', [side * 0.247, 0.205, 0.013], side, [-0.16, side * 0.27, side * 0.66])
        s.relief(ear, aqua, [[-0.066, 0.076], [0.075, 0.081], [0.121, -0.082], [0.099, -0.315],
          [0.006, -0.374], [-0.096, -0.235], [-0.094, -0.057]], 0.1, [0, 0, 0], undefined, 'metal')
        s.bevel(ear, pink, [0.012, -0.175, 0.059], [0.108, 0.206, 0.031], [0, 0, 0.09], 'metal')
        bolts(s, ear, [[0.004, 0.013, 0.07]], 0.042)
      }
      crest(s, root, [0, 0.499, 0.303], 0.135, aqua, [-0.21, 0, 0])
      s.facet(root, mint, [0, 0.498, 0.345], [0.044, 0.057, 0.017], undefined, 'glow')
    },
  },

  // Grease Bot
  BG21_024: {
    height: 1.59, span: 1.89, motion: 'roll',
    build(s) {
      const { root } = s
      const enamel = 0xd68d47
      const green = 0x678d6a
      for (const side of sides) wheel(s, root, [side * 0.441, 0.339, -0.27], side, 0.309, 0.21, enamel, 9)
      wheel(s, root, [0, 0.173, 0.4], 0, 0.155, 0.19, iron)
      s.bevel(root, iron, [0, 0.49, -0.046], [0.914, 0.264, 1.041], [-0.03, 0, 0], 'metal')
      s.lathe(root, enamel, [0, 0, -0.18], [[0.24, 0.52], [0.34, 0.60], [0.36, 0.79], [0.31, 1.19],
        [0.229, 1.32], [0.137, 1.35], [0, 1.35]], undefined, 'metal')
      s.torus(root, brass, [0, 0.73, -0.18], 0.351, 0.038, top, 'trim')
      s.torus(root, iron, [0, 1.191, -0.18], 0.302, 0.032, top, 'metal')
      lens(s, root, [-0.121, 0.97, 0.151], 0.143, amber, [-0.18, -0.17, 0])
      for (const [i, y] of [0.808, 0.87, 0.932].entries()) s.bevel(root, i === 2 ? amber : 0x91c681, [0.131, y, 0.159 - i * 0.011],
        [0.109, 0.024, 0.025], [0, 0.34, 0], 'glow')
      const head = s.joint(root, 'head', [0, 1.29, -0.19], 0, [-0.12, -0.18, 0])
      s.bevel(head, green, [0, 0.112, 0.058], [0.434, 0.212, 0.385], undefined, 'metal')
      s.bevel(head, coal, [0, 0.089, 0.262], [0.337, 0.103, 0.063], [-0.19, 0, 0], 'metal')
      for (const side of sides) {
        s.bevel(head, mint, [side * 0.093, 0.095, 0.305], [0.10, 0.038, 0.023], [0, 0, side * 0.12], 'glow')
        bolts(s, root, [[side * 0.342, 0.543, 0.474]])
      }
      const nozzle = s.joint(root, 'arm', [0.251, 1.012, -0.089], 1, [-0.17, 0.08, 0.07])
      s.tube(nozzle, coal, [[0, 0, 0], [0.29, 0.19, -0.11], [0.51, 0.126, 0.085], [0.49, -0.039, 0.336]], 0.065)
      s.bevel(nozzle, green, [0.465, -0.035, 0.411], [0.221, 0.145, 0.261], [0.14, 0, 0.23], 'metal')
      s.tube(nozzle, brass, [[0.455, -0.052, 0.52], [0.429, -0.041, 0.689], [0.391, -0.139, 0.787]], [0.062, 0.045, 0.034], 'trim')
      s.ellipsoid(nozzle, 0xf1a850, [0.389, -0.205, 0.785], [0.043, 0.074, 0.044], [0.10, 0, 0.17], 'glow')
      s.socket(nozzle, 'cast', [0.39, -0.14, 0.787])
      const tank = vessel(s, root, [-0.388, 0.64, -0.225], 0.129, 0.55, green, 0xf1a655, [-0.16, -0.26, 0.22])
      s.tube(tank, coal, [[0, 0.55, 0], [-0.04, 0.69, -0.04], [0.174, 0.741, -0.164], [0.31, 0.547, -0.254]], 0.041)
      vent(s, root, [0, 0.495, 0.491], 0.39, 0.159, [-0.14, 0, 0])
    },
  },

  // Omega Buster
  BG21_025: {
    height: 1.96, span: 2.25, motion: 'stride',
    build(s) {
      const { root } = s
      const purple = 0x68609a
      const orange = 0xda824a
      s.bevel(root, iron, [0, 0.792, -0.127], [0.92, 0.372, 0.658], undefined, 'metal')
      s.relief(root, purple, [[-0.544, 0.20], [-0.418, 0.392], [0.36, 0.424], [0.567, 0.198], [0.434, -0.257],
        [0.163, -0.339], [-0.372, -0.269]], 0.65, [0, 1.17, -0.072], [-0.15, 0, 0], 'metal')
      s.bevel(root, iron, [0, 1.20, 0.271], [0.83, 0.44, 0.104], [-0.14, 0, 0], 'metal')
      for (const [i, [x, y]] of [[-0.216, 1.3], [0, 1.3], [0.216, 1.3], [-0.111, 1.096], [0.111, 1.096]].entries()) {
        s.bevel(root, coal, [x, y, 0.334], [0.169, 0.145, 0.094], [-0.12, 0, 0], 'metal')
        s.disc(root, brass, [x, y, 0.384], [0.055, 0.069, 0.055], front, 'trim')
        s.disc(root, i > 2 ? 0xe1a2ff : mint, [x, y, 0.417], [0.035, 0.037, 0.017], front, 'glow')
      }
      for (const side of sides) {
        foot(s, root, side, [side * 0.348, 0.78, -0.162], [side * 0.134, -0.65, 0.126 + side * 0.09], 0.224, purple)
        const stack = vessel(s, root, [side * 0.36, 1.08, -0.48], 0.124, 0.69, iron, 0xbaabfc, [0.08, side * 0.16, -side * 0.15])
        s.disc(stack, brass, [0, 0.748, 0], [0.074, 0.071, 0.082], undefined, 'trim')
      }
      const head = s.joint(root, 'head', [0, 1.51, 0.151], 0, [-0.12, -0.15, 0.03])
      s.bevel(head, orange, [0, 0.125, 0.025], [0.533, 0.262, 0.403], [0.10, 0, 0], 'metal')
      s.bevel(head, coal, [0, 0.095, 0.228], [0.451, 0.108, 0.067], [-0.18, 0, 0], 'metal')
      s.bevel(head, mint, [0, 0.097, 0.273], [0.319, 0.055, 0.025], [-0.18, 0, 0], 'glow')
      const crusher = s.joint(root, 'arm', [0.523, 1.301, -0.041], 1, [-0.22, 0, 0.10])
      s.ellipsoid(crusher, orange, [0.123, 0.025, 0], [0.23, 0.171, 0.25], undefined, 'metal')
      ram(s, crusher, [0.124, 0, 0], [0.32, -0.315, 0.274], 0.157, purple)
      s.bevel(crusher, purple, [0.333, -0.349, 0.356], [0.404, 0.288, 0.44], [-0.24, 0.12, 0.05], 'metal')
      for (const x of [0.214, 0.334, 0.454]) {
        s.bevel(crusher, orange, [x, -0.319, 0.568], [0.098, 0.239, 0.101], [0.24, 0, 0], 'metal')
        bolts(s, crusher, [[x, -0.296, 0.625]], 0.033)
      }
      const claw = s.joint(root, 'arm', [-0.489, 1.236, -0.04], -1, [-0.12, -0.22, -0.09])
      ram(s, claw, [-0.071, 0, 0], [-0.292, -0.34, 0.296], 0.148, orange)
      s.disc(claw, purple, [-0.324, -0.333, 0.337], [0.17, 0.18, 0.173], front, 'metal')
      for (const side of sides) {
        s.tube(claw, steel, [[-0.326 + side * 0.092, -0.32, 0.377], [-0.33 + side * 0.16, -0.28, 0.539],
          [-0.33 + side * 0.104, -0.238, 0.669]], [0.081, 0.065, 0.025], 'metal')
      }
      s.socket(crusher, 'impact', [0.336, -0.329, 0.56])
    },
  },

  // Dr. Boombox
  BG25_165: {
    height: 1.79, span: 1.99, motion: 'stride',
    build(s) {
      const { root } = s
      const green = 0x5f8068
      const orange = 0xd8894b
      s.bevel(root, green, [0, 0.98, -0.113], [0.95, 0.69, 0.69], [-0.13, 0, -0.10], 'metal')
      s.bevel(root, iron, [0, 0.966, 0.25], [0.834, 0.533, 0.105], [-0.13, 0, -0.10], 'metal')
      for (const [i, x] of [-0.219, 0.219].entries()) {
        const speaker = s.group(root, [x, 0.99 - x * 0.12, 0.318], [-0.14, x * 0.25, 0])
        s.lathe(speaker, coal, [0, 0, 0], [[0, -0.042], [0.177, -0.042], [0.193, -0.007], [0.185, 0.035],
          [0.146, 0.041], [0.102, -0.011], [0.054, -0.053], [0, -0.047]], front, 'metal')
        s.torus(speaker, orange, [0, 0, 0.021], 0.172, 0.026, undefined, 'trim')
        s.ellipsoid(speaker, i === 0 ? amber : 0xf0795c, [0, 0, 0.001], [0.059, 0.059, 0.038], undefined, 'glow')
      }
      const head = s.joint(root, 'head', [0, 1.294, 0.017], 0, [-0.127, -0.18, 0.09])
      s.bevel(head, orange, [0, 0.121, 0.013], [0.501, 0.235, 0.413], [0.10, 0, 0], 'metal')
      s.bevel(head, coal, [0, 0.101, 0.229], [0.421, 0.103, 0.066], undefined, 'metal')
      for (const side of sides) {
        s.bevel(head, 0x9eff96, [side * 0.113, 0.104, 0.272], [0.113, 0.039, 0.018], [0, 0, side * 0.18], 'glow')
        foot(s, root, side, [side * 0.28, 0.679, -0.102], [side * 0.08, -0.56, 0.105 + side * 0.113], 0.174, green)
        const arm = s.joint(root, 'arm', [side * 0.445, 1.122, -0.10], side, [0, side * 0.12, side * 0.10])
        ram(s, arm, [0, 0, 0], [side * 0.205, -0.277, 0.085 + side * 0.07], 0.113, orange)
        s.ellipsoid(arm, iron, [side * 0.212, -0.251, 0.139 + side * 0.07], [0.153, 0.139, 0.159], undefined, 'metal')
        const fuse = s.group(arm, [side * 0.209, -0.184, 0.234 + side * 0.083], [-0.23, 0, side * 0.26])
        s.disc(fuse, brass, [0, 0, 0], [0.089, 0.092, 0.085], undefined, 'trim')
        s.tube(fuse, 0x665448, [[0, 0.03, 0], [side * 0.054, 0.12, -0.018], [side * 0.048, 0.198, 0.018]], [0.025, 0.021, 0.012])
        s.facet(fuse, amber, [side * 0.053, 0.201, 0.018], [0.053, 0.056, 0.035], [0.2, 0, side * 0.33], 'glow')
      }
      s.tube(head, steel, [[0.153, 0.209, -0.103], [0.218, 0.359, -0.15], [0.177, 0.50, -0.202]], 0.024, 'metal')
      s.ellipsoid(head, amber, [0.178, 0.512, -0.206], [0.039, 0.042, 0.039], undefined, 'glow')
      s.socket(root, 'cast', [0, 1.007, 0.438])
    },
  },

  // Wargear
  BG_BOT_563: {
    height: 1.75, span: 2.12, motion: 'stalk',
    build(s) {
      const { root } = s
      const blue = 0x627789
      const red = 0xa04942
      s.bevel(root, iron, [0, 0.771, -0.17], [0.716, 0.323, 0.71], [-0.10, 0, 0], 'metal')
      s.relief(root, blue, [[0, 0.419], [0.429, 0.285], [0.441, -0.109], [0.239, -0.277], [-0.25, -0.279], [-0.446, -0.098],
        [-0.434, 0.287]], 0.52, [0, 1.032, -0.041], [-0.18, 0, 0], 'metal')
      crest(s, root, [0, 1.038, 0.274], 0.233, red, [-0.26, 0, 0])
      s.relief(root, brass, [[-0.086, 0.071], [-0.041, 0.071], [-0.041, -0.043], [0.041, -0.043], [0.041, 0.071],
        [0.086, 0.071], [0.086, -0.097], [-0.086, -0.097]], 0.025, [0, 1.043, 0.343], [-0.26, 0, 0], 'trim')
      for (const side of sides) {
        const leg = foot(s, root, side, [side * 0.282, 0.71, -0.093], [side * 0.163, -0.592, 0.159 + side * 0.14], 0.205, blue)
        s.bevel(leg, red, [side * 0.135, -0.379, 0.082], [0.24, 0.235, 0.187], [-0.14, 0, side * 0.22], 'metal')
        const arm = s.joint(root, 'arm', [side * 0.411, 1.139, -0.042], side, [-0.13, side * 0.08, -side * 0.16])
        s.bevel(arm, red, [side * 0.123, 0.074, -0.081], [0.329, 0.241, 0.399], [0.08, 0, side * -0.42], 'metal')
        ram(s, arm, [side * 0.043, -0.017, 0.037], [side * 0.193, -0.306, 0.305 + side * 0.08], 0.151, blue)
        const grapple = s.group(arm, [side * 0.19, -0.29, 0.312 + side * 0.08], [-0.13, side * 0.12, -side * 0.38])
        s.relief(grapple, iron, [[-0.196, 0.077], [-0.114, 0.111], [-0.061, -0.043], [0.055, -0.043], [0.119, 0.113],
          [0.21, 0.083], [0.162, -0.161], [-0.153, -0.164]], 0.186, [0, 0, 0], undefined, 'metal')
        for (const tine of sides) s.bevel(grapple, brass, [tine * 0.157, 0.044, 0.109], [0.066, 0.122, 0.045], [0, 0, tine * -0.19], 'trim')
        bolts(s, grapple, [[-0.069, -0.112, 0.108], [0.076, -0.108, 0.108]], 0.028)
      }
      const head = s.joint(root, 'head', [0, 1.286, 0.034], 0, [0.10, -0.17, 0])
      s.bevel(head, blue, [0, 0.167, 0.027], [0.472, 0.325, 0.346], [-0.08, 0, 0], 'metal')
      s.bevel(head, steel, [0, 0.248, 0.142], [0.549, 0.17, 0.266], [-0.18, 0, 0], 'metal')
      s.bevel(head, red, [0, 0.334, 0.018], [0.12, 0.087, 0.323], [0.14, 0, 0], 'metal')
      lens(s, head, [0, 0.127, 0.213], 0.113, 0xff9065)
    },
  },

  // Micro Mummy
  BG_ULD_217: {
    height: 1.28, span: 1.38, motion: 'stalk',
    build(s) {
      const { root } = s
      const linen = 0xc2ad83
      const pale = 0xe0ce9a
      const turquoise = 0x558c8b
      s.ellipsoid(root, iron, [0, 0.687, -0.025], [0.219, 0.276, 0.18], undefined, 'metal')
      for (const [i, [y, r]] of [[0.528, 0.192], [0.62, 0.219], [0.711, 0.234], [0.81, 0.203]].entries()) {
        s.torus(root, i % 2 ? linen : pale, [0, y, 0], r, 0.042, [-1.36 - i * 0.07, 0.09, i % 2 ? 0.12 : -0.24], 'cloth')
      }
      for (const side of sides) {
        const leg = foot(s, root, side, [side * 0.123, 0.524, -0.03], [side * 0.059, -0.427, 0.106 + side * 0.10], 0.103, linen)
        s.tube(leg, pale, [[-0.081, -0.315, 0.1], [0.025, -0.283, 0.107], [0.095, -0.277, 0.034]], 0.031, 'cloth')
        const arm = s.joint(root, 'arm', [side * 0.173, 0.811, 0], side, [-0.07, side * 0.12, -side * 0.10])
        const palm: Point = [side * 0.223, -0.092 + side * 0.109, 0.342]
        ram(s, arm, [0, 0, 0], palm, 0.098, iron)
        s.tube(arm, linen, [[0, 0, 0], [side * 0.147, -0.115, 0.143], palm], [0.081, 0.074, 0.065], 'cloth')
        s.ellipsoid(arm, pale, palm, [0.083, 0.061, 0.085], undefined, 'cloth')
        s.torus(arm, brass, [palm[0] * 0.81, palm[1] * 0.78, palm[2] - 0.077], 0.066, 0.021, [0.08, -side * 0.35, 0], 'trim')
        for (const x of [-0.044, 0.039]) s.tube(arm, pale, [[palm[0] + x, palm[1] + 0.013, palm[2] + 0.045],
          [palm[0] + x, palm[1] - 0.042, palm[2] + 0.115]], [0.029, 0.013], 'cloth')
      }
      const head = s.joint(root, 'head', [0, 0.887, 0.042], 0, [-0.12, -0.18, 0.16])
      s.ellipsoid(head, linen, [0, 0.178, 0.028], [0.268, 0.247, 0.247], undefined, 'cloth')
      s.ellipsoid(head, coal, [0, 0.18, 0.217], [0.217, 0.097, 0.048], [0, 0, 0.13], 'metal')
      lens(s, head, [-0.102, 0.185, 0.255], 0.072, mint, [0, -0.22, 0])
      s.bevel(head, mint, [0.073, 0.209, 0.263], [0.085, 0.037, 0.018], [0, 0, -0.14], 'glow')
      for (const [i, [y, z]] of [[0.08, 0.234], [0.278, 0.223], [0.348, 0.175]].entries()) {
        s.tube(head, pale, [[-0.237, y + 0.022, z * 0.4], [-0.149, y + 0.01, z * 0.86], [0.029, y + i * 0.029, z],
          [0.219, y + 0.063, z * 0.5]], 0.039, 'cloth')
      }
      const flap = s.joint(head, 'crest', [0.197, 0.285, -0.071], 1, [-0.42, 0.23, -0.28])
      s.ribbon(flap, pale, [[[-0.041, 0.025, 0], [0.057, 0.029, 0.004]], [[0.086, -0.015, -0.036], [0.177, -0.002, -0.023]],
        [[0.129, -0.176, -0.116], [0.213, -0.147, -0.119]], [[0.183, -0.27, -0.206], [0.254, -0.208, -0.205]]], 'cloth', 0.021)
      s.relief(head, turquoise, [[-0.107, -0.043], [-0.07, 0.073], [0.069, 0.073], [0.109, -0.043], [0, -0.016]],
        0.04, [0, 0.374, 0.19], [-0.49, 0, 0], 'metal')
      crest(s, root, [0, 0.747, 0.247], 0.104, turquoise)
    },
  },

  // Piloted Whirl-O-Tron
  BG21_HERO_030_Buddy: {
    height: 1.72, span: 2.19, motion: 'hover', lift: 0.19,
    build(s) {
      const { root } = s
      const red = 0xb94d43
      const green = 0x6f995f
      s.ellipsoid(root, red, [0, 0.76, -0.133], [0.393, 0.274, 0.531], [-0.11, 0, 0], 'metal')
      s.bevel(root, iron, [0, 0.649, -0.072], [0.788, 0.245, 0.88], [0.12, 0, 0], 'metal')
      s.lathe(root, iron, [0, 0, -0.151], [[0, 0.305], [0.202, 0.305], [0.27, 0.438], [0.262, 0.565], [0.205, 0.62]], undefined, 'metal')
      s.disc(root, mint, [0, 0.313, -0.151], [0.163, 0.161, 0.044], undefined, 'glow')
      s.torus(root, brass, [0, 0.36, -0.151], 0.222, 0.031, top, 'trim')
      const seat = s.group(root, [0, 0.932, 0.018], [-0.12, 0, 0])
      s.bevel(seat, iron, [0, 0.063, -0.199], [0.474, 0.314, 0.166], [-0.18, 0, 0], 'metal')
      s.ellipsoid(seat, 0x835c4e, [0, 0.063, -0.012], [0.166, 0.168, 0.132], undefined, 'cloth')
      const pilot = s.joint(seat, 'head', [0, 0.187, 0.025], 0, [0.04, -0.19, 0.13])
      s.ellipsoid(pilot, green, [0, 0.106, 0.042], [0.176, 0.151, 0.15], undefined, 'hide')
      s.ellipsoid(pilot, green, [0, 0.069, 0.181], [0.052, 0.049, 0.079], [0.28, 0, 0], 'hide')
      s.ellipsoid(pilot, 0x854c46, [0, 0.177, 0.006], [0.19, 0.108, 0.16], undefined, 'matte')
      for (const side of sides) {
        s.relief(pilot, green, [[0, -0.064], [side * 0.185, 0.137], [side * 0.133, -0.079], [side * 0.021, -0.09]],
          0.048, [side * 0.133, 0.098, -0.014], [0, 0, side * 0.11], 'hide')
        lens(s, pilot, [side * 0.081, 0.13, 0.156], 0.061, 0xb2e2d6, [0, side * 0.39, 0])
        s.tube(seat, green, [[side * 0.103, 0.11, -0.02], [side * 0.168, 0.076, 0.12], [side * 0.143, 0.124, 0.253]], 0.045, 'hide')
        s.tube(seat, iron, [[side * 0.145, -0.026, 0.24], [side * 0.145, 0.155, 0.264]], 0.023, 'metal')
        const skeg = s.joint(root, 'wing', [side * 0.317, 0.622, -0.137], side, [0.13, side * 0.21, side * -0.16])
        s.bevel(skeg, red, [side * 0.188, -0.078, 0], [0.458, 0.198, 0.63], undefined, 'metal')
        vent(s, skeg, [side * 0.199, -0.078, 0.319], 0.251, 0.109)
      }
      const hub = s.group(root, [0, 1.514, -0.296], [-Math.PI / 2, 0, -0.16])
      s.tube(root, steel, [[0, 1.00, -0.41], [0, 1.327, -0.408], [0, 1.515, -0.298]], 0.063, 'metal')
      const rotor = s.joint(hub, 'blade', [0, 0, 0])
      s.disc(rotor, brass, [0, 0, 0], [0.118, 0.127, 0.11], front, 'trim')
      for (let i = 0; i < 3; i++) {
        const blade = s.group(rotor, [0, 0, 0], [0, 0, i * Math.PI * 2 / 3])
        s.relief(blade, steel, [[-0.068, 0.068], [-0.114, 0.606], [0.027, 0.883], [0.139, 0.792], [0.099, 0.332], [0.052, 0.055]],
          0.049, [0, 0, 0], undefined, 'metal')
        s.bevel(blade, red, [0.02, 0.695, 0.032], [0.147, 0.102, 0.026], [0, 0, -0.14], 'metal')
      }
      lens(s, root, [0, 0.808, 0.399], 0.088, amber, [-0.12, 0, 0])
    },
  },

  // Submersible Scrubber
  BG22_HERO_200_Buddy: {
    height: 1.39, span: 1.97, motion: 'hover', lift: 0.21,
    build(s) {
      const { root } = s
      const teal = 0x458c8a
      const yellow = 0xdba853
      s.ellipsoid(root, teal, [0, 0.799, -0.126], [0.467, 0.315, 0.594], [-0.097, 0, 0], 'metal')
      s.ellipsoid(root, iron, [0, 0.697, -0.068], [0.435, 0.252, 0.543], [-0.09, 0, 0], 'metal')
      s.torus(root, brass, [0, 0.858, 0.21], 0.317, 0.039, [-0.11, 0, 0], 'trim')
      const port = s.joint(root, 'head', [0, 0.886, 0.299], 0, [0.08, -0.11, 0])
      s.disc(port, yellow, [0, 0, 0], [0.289, 0.295, 0.18], front, 'metal')
      s.torus(port, brass, [0, 0, 0.123], 0.235, 0.051, undefined, 'trim')
      s.ellipsoid(port, coal, [0, 0, 0.080], [0.215, 0.207, 0.091], undefined, 'metal')
      lens(s, port, [0.036, 0.028, 0.173], 0.105, mint, [-0.12, 0.2, 0])
      for (const side of sides) {
        bolts(s, port, [[side * 0.204, 0.137, 0.153], [side * 0.176, -0.17, 0.153]], 0.028)
        const nacelle = s.joint(root, 'wing', [side * 0.37, 0.699, -0.204], side, [0.10, side * 0.14, side * 0.13])
        vessel(s, nacelle, [side * 0.16, 0.025, -0.283], 0.147, 0.482, yellow, 0x8fdddd, [Math.PI / 2, 0, 0])
        s.ellipsoid(nacelle, mint, [side * 0.16, 0.024, -0.329], [0.077, 0.07, 0.035], undefined, 'glow')
        const arm = s.joint(root, 'arm', [side * 0.269, 0.629, 0.276], side, [0.11, side * 0.16, side * 0.15])
        ram(s, arm, [0, 0, 0], [side * 0.173, -0.184, 0.27], 0.079, teal)
        s.disc(arm, yellow, [side * 0.198, -0.186, 0.296], [0.124, 0.151, 0.087], undefined, 'metal')
        s.disc(arm, coal, [side * 0.198, -0.245, 0.296], [0.144, 0.133, 0.102], undefined, 'cloth')
        for (let i = 0; i < 8; i++) {
          const angle = i * Math.PI / 4
          s.bevel(arm, 0x8a7b61, [side * 0.198 + Math.sin(angle) * 0.125, -0.274, 0.296 + Math.cos(angle) * 0.125],
            [0.038, 0.084, 0.067], [0, angle, 0], 'cloth')
        }
      }
      s.tube(root, steel, [[0.012, 1.023, -0.28], [0.022, 1.30, -0.30], [0.032, 1.46, -0.212]], [0.057, 0.044, 0.041], 'metal')
      s.bevel(root, yellow, [0.029, 1.447, -0.134], [0.164, 0.126, 0.229], [0.13, 0, 0], 'metal')
      lens(s, root, [0.032, 1.44, -0.013], 0.047, amber)
    },
  },

  // Enhance-o Medico
  BG24_HERO_204_Buddy: {
    height: 1.65, span: 1.83, motion: 'hover', lift: 0.15,
    build(s) {
      const { root } = s
      const coral = 0xc45752
      const green = 0x517f78
      s.lathe(root, green, [0, 0, -0.143], [[0, 0.2], [0.255, 0.2], [0.281, 0.275], [0.171, 0.493],
        [0.247, 0.746], [0.319, 0.911], [0.303, 1.096]], undefined, 'metal')
      s.torus(root, brass, [0, 0.258, -0.143], 0.252, 0.032, top, 'trim')
      s.disc(root, mint, [0, 0.202, -0.143], [0.177, 0.159, 0.069], undefined, 'glow')
      s.bevel(root, ceramic, [0, 1.044, -0.031], [0.67, 0.527, 0.523], [-0.16, 0, 0], 'metal')
      s.bevel(root, coral, [0, 1.042, 0.241], [0.332, 0.113, 0.061], [-0.16, 0, 0], 'metal')
      s.bevel(root, coral, [0, 1.042, 0.241], [0.112, 0.308, 0.063], [-0.16, 0, 0], 'metal')
      const head = s.joint(root, 'head', [0, 1.308, 0.023], 0, [-0.11, -0.17, 0.10])
      s.bevel(head, ceramic, [0, 0.121, 0.052], [0.557, 0.267, 0.426], undefined, 'metal')
      s.bevel(head, green, [0, 0.088, 0.274], [0.465, 0.13, 0.073], [-0.18, 0, 0], 'metal')
      for (const side of sides) {
        s.ellipsoid(head, mint, [side * 0.105, 0.096, 0.311], [0.064, 0.038, 0.014], undefined, 'glow')
        vessel(s, root, [side * 0.259, 0.809, -0.346], 0.138, 0.508, coral, side > 0 ? 0xfcc773 : mint, [-0.26, side * 1.2, -side * 0.24])
      }
      const lamp = s.joint(head, 'crest', [0.027, 0.258, 0.012])
      s.disc(lamp, iron, [0, 0.018, 0], [0.118, 0.123, 0.057], undefined, 'metal')
      s.ellipsoid(lamp, 0xf17e60, [0, 0.074, 0], [0.078, 0.079, 0.077], undefined, 'glow')
      const syringe = s.joint(root, 'arm', [0.302, 1.098, -0.032], 1, [-0.23, 0.10, 0.08])
      ram(s, syringe, [0, 0, 0], [0.214, -0.199, 0.271], 0.088, green)
      const applicator = vessel(s, syringe, [0.213, -0.275, 0.29], 0.107, 0.402, ceramic, 0xa9ee9c, [1.16, 0, -0.12])
      s.tube(applicator, steel, [[0, 0.392, 0], [0, 0.604, 0]], [0.036, 0.004], 'metal')
      s.socket(applicator, 'cast', [0, 0.60, 0])
      const trayArm = s.joint(root, 'arm', [-0.321, 1.089, -0.048], -1, [-0.12, -0.16, -0.17])
      ram(s, trayArm, [0, 0, 0], [-0.229, -0.284, 0.266], 0.093, green)
      s.bevel(trayArm, ceramic, [-0.257, -0.269, 0.311], [0.316, 0.086, 0.43], [0.11, 0, 0.13], 'metal')
      for (const [z, color] of [[0.24, mint], [0.391, amber]]) {
        s.ellipsoid(trayArm, color, [-0.252, -0.207, z], [0.073, 0.044, 0.047], [0, 0.22, 0], 'glow')
      }
    },
  },

  // Elementium Squirrel Bomb
  TB_BaconShop_HERO_17_Buddy: {
    height: 1.42, span: 1.71, motion: 'bound',
    build(s) {
      const { root } = s
      const copper = 0xa76650
      const lime = 0xa5d476
      s.ellipsoid(root, iron, [0, 0.595, -0.089], [0.275, 0.313, 0.289], [-0.23, 0, 0], 'metal')
      s.ellipsoid(root, copper, [0, 0.635, -0.178], [0.267, 0.277, 0.283], [-0.22, 0, 0], 'metal')
      const tail = s.joint(root, 'tail', [0.047, 0.601, -0.334], 1, [0.13, -0.32, -0.18])
      s.tube(tail, iron, [[0, 0, 0], [0.17, -0.062, -0.194], [0.32, 0.186, -0.32], [0.326, 0.51, -0.352],
        [0.185, 0.663, -0.315]], [0.129, 0.149, 0.205, 0.185, 0.043], 'metal')
      for (const [x, y, z, angle] of [[0.147, -0.052, -0.209, -0.72], [0.299, 0.117, -0.295, -0.32], [0.329, 0.335, -0.34, 0.10],
        [0.29, 0.538, -0.344, 0.58]]) {
        s.ellipsoid(tail, copper, [x, y, z], [0.192, 0.131, 0.202], [0.11, 0, angle], 'metal')
        s.facet(tail, brass, [x + 0.13, y + 0.016, z + 0.122], [0.055, 0.056, 0.073], [0.1, -0.4, angle], 'trim')
      }
      const head = s.joint(root, 'head', [0, 0.89, 0.076], 0, [-0.16, -0.22, 0.11])
      s.ellipsoid(head, copper, [0, 0.081, 0.101], [0.235, 0.229, 0.215], undefined, 'metal')
      s.bevel(head, ceramic, [0, -0.006, 0.267], [0.281, 0.141, 0.166], [0.16, 0, 0], 'metal')
      s.ellipsoid(head, coal, [0, 0.028, 0.372], [0.063, 0.035, 0.036], undefined, 'metal')
      for (const side of sides) {
        lens(s, head, [side * 0.145, 0.109, 0.247], 0.073, lime, [-0.11, side * 0.41, 0])
        fin(s, head, [side * 0.149, 0.222, 0.005], [[-0.071, -0.02], [-0.091, 0.119], [0.006, 0.267],
          [0.094, 0.14], [0.089, -0.017]], copper, [-0.28, side * 0.21, -side * 0.23], 'metal', 0.064)
        s.bevel(head, brass, [side * 0.177, 0.325, 0.02], [0.052, 0.084, 0.035], [0, 0, -side * 0.28], 'trim')
        foot(s, root, side, [side * 0.16, 0.454, -0.211], [side * 0.088, -0.351, 0.204 + side * 0.11], 0.127, copper)
        const arm = s.joint(root, 'arm', [side * 0.178, 0.755, 0.091], side)
        s.tube(arm, iron, [[0, 0, 0], [side * 0.113, -0.141, 0.165], [side * 0.072, -0.172, 0.275]], [0.061, 0.064, 0.045], 'metal')
        s.ellipsoid(arm, copper, [side * 0.072, -0.157, 0.275], [0.074, 0.059, 0.067], undefined, 'metal')
      }
      s.ellipsoid(root, coal, [0, 0.616, 0.313], [0.173, 0.19, 0.151], undefined, 'metal')
      s.torus(root, brass, [0, 0.612, 0.429], 0.101, 0.031, undefined, 'trim')
      s.ellipsoid(root, lime, [0, 0.61, 0.45], [0.062, 0.07, 0.03], undefined, 'glow')
      s.tube(root, 0x716749, [[0.011, 0.771, 0.316], [0.079, 0.817, 0.376], [0.138, 0.89, 0.395]], [0.025, 0.022, 0.008])
      s.facet(root, amber, [0.141, 0.9, 0.395], [0.048, 0.046, 0.043], [0.3, 0, 0.31], 'glow')
    },
  },

  // Clockwork Assistant
  TB_BaconShop_HERO_28_Buddy: {
    height: 1.56, span: 1.57, motion: 'roll',
    build(s) {
      const { root } = s
      const burgundy = 0x815669
      const teal = 0x527f86
      wheel(s, root, [0, 0.321, -0.074], 0, 0.295, 0.25, burgundy, 6)
      s.bevel(root, iron, [0, 0.488, -0.077], [0.48, 0.273, 0.57], undefined, 'metal')
      const casework = s.group(root, [0, 0.924, -0.073], [-0.14, 0, -0.09])
      s.disc(casework, burgundy, [0, 0, 0], [0.395, 0.378, 0.527], front, 'metal')
      s.torus(casework, brass, [0, 0, 0.277], 0.324, 0.049, undefined, 'trim')
      s.disc(casework, ceramic, [0, 0, 0.264], [0.29, 0.291, 0.053], front, 'metal')
      for (let i = 0; i < 12; i++) {
        const angle = i * Math.PI / 6
        s.bevel(casework, iron, [Math.sin(angle) * 0.235, Math.cos(angle) * 0.235, 0.302],
          [i % 3 ? 0.024 : 0.034, i % 3 ? 0.047 : 0.063, 0.015], [0, 0, -angle], 'metal')
      }
      const dial = s.joint(casework, 'blade', [0, 0, 0.327])
      s.relief(dial, teal, [[-0.026, -0.047], [0.025, -0.048], [0.023, 0.143], [0, 0.188], [-0.023, 0.144]], 0.025,
        [0, 0, 0], undefined, 'metal')
      s.bevel(casework, burgundy, [0.074, -0.048, 0.316], [0.161, 0.029, 0.024], [0, 0, -0.59], 'metal')
      s.disc(dial, brass, [0, 0, 0.013], [0.057, 0.06, 0.045], front, 'trim')
      const head = s.joint(root, 'head', [0, 1.299, -0.055], 0, [-0.09, -0.14, 0.17])
      s.ellipsoid(head, teal, [0, 0.096, 0.046], [0.228, 0.175, 0.19], undefined, 'metal')
      s.bevel(head, burgundy, [0, 0.199, 0.061], [0.511, 0.105, 0.396], [-0.16, 0, 0], 'metal')
      for (const side of sides) {
        lens(s, head, [side * 0.094, 0.074, 0.196], 0.068, mint, [-0.11, side * 0.27, 0])
        const arm = s.joint(root, 'arm', [side * 0.334, 1.031, -0.057], side, [-0.16, side * 0.16, side * 0.17])
        ram(s, arm, [0, 0, 0], [side * 0.192, -0.278 + side * 0.074, 0.226], 0.082, teal)
        s.ellipsoid(arm, burgundy, [side * 0.193, -0.281 + side * 0.074, 0.229], [0.088, 0.072, 0.087], undefined, 'metal')
      }
      const key = s.joint(root, 'crest', [-0.103, 1.209, -0.331], -1, [0.14, 0.22, -0.24])
      s.tube(key, brass, [[0, 0, 0.03], [-0.091, 0.096, -0.12], [-0.152, 0.247, -0.159]], 0.045, 'trim')
      for (const side of sides) s.torus(key, brass, [-0.155 + side * 0.105, 0.257, -0.163], 0.097, 0.028, [0, 0.25, 0.19], 'trim')
    },
  },

  // Rusted Reggo Rover
  BG25_807t: {
    height: 1.42, span: 1.97, motion: 'roll',
    build(s) {
      const { root } = s
      const rust = 0x9f5d45
      const alloy = 0x655370
      const fel = 0xc2fa68
      for (const side of sides) wheel(s, root, [side * 0.408, 0.319, -0.178], side, 0.288, 0.239, rust, 7)
      s.bevel(root, alloy, [0, 0.519, -0.182], [0.736, 0.345, 0.884], [0.13, 0, 0], 'metal')
      s.relief(root, rust, [[-0.359, 0.129], [-0.218, 0.258], [0.239, 0.269], [0.41, 0.107], [0.27, -0.182],
        [0.02, -0.239], [-0.336, -0.175]], 0.425, [0, 0.817, -0.089], [-0.13, 0, 0], 'metal')
      const head = s.joint(root, 'head', [0, 0.862, 0.169], 0, [0.09, -0.13, -0.06])
      s.bevel(head, alloy, [0, 0.046, 0.105], [0.483, 0.331, 0.353], [0.17, 0, 0], 'metal')
      s.bevel(head, coal, [0, 0.032, 0.293], [0.392, 0.112, 0.068], undefined, 'metal')
      const jaw = s.joint(head, 'jaw', [0, -0.061, 0.145], 0, [0.17, 0, 0])
      s.bevel(jaw, rust, [0, -0.069, 0.15], [0.409, 0.131, 0.202], [0.12, 0, 0], 'metal')
      for (const side of sides) {
        s.bevel(head, fel, [side * 0.103, 0.03, 0.332], [0.14, 0.042, 0.019], [0, side * 0.22, side * 0.24], 'glow')
        s.tube(head, brass, [[side * 0.176, 0.107, 0.04], [side * 0.28, 0.17, 0.002], [side * 0.345, 0.294, -0.036]], [0.079, 0.056, 0.008], 'trim')
        s.facet(jaw, steel, [side * 0.133, -0.01, 0.231], [0.049, 0.10, 0.044], [-0.2, 0, -side * 0.17], 'metal')
        const arm = s.joint(root, 'arm', [side * 0.309, 0.764, 0.017], side, [-0.19, side * 0.14, -side * 0.13])
        ram(s, arm, [0, 0, 0], [side * 0.196, -0.207, 0.29 + side * 0.105], 0.102, alloy)
        s.bevel(arm, rust, [side * 0.194, -0.193, 0.273 + side * 0.105], [0.201, 0.172, 0.274], [-0.12, 0, side * 0.16], 'metal')
        for (const tine of sides) s.tube(arm, steel, [[side * 0.194 + tine * 0.059, -0.194, 0.364 + side * 0.105],
          [side * 0.194 + tine * 0.087, -0.217, 0.475 + side * 0.105], [side * 0.194 + tine * 0.039, -0.259, 0.543 + side * 0.105]], [0.048, 0.038, 0.006], 'metal')
        vent(s, root, [side * 0.26, 0.844, -0.36], 0.18, 0.115, [-0.51, side * 1.19, 0])
      }
      s.disc(root, brass, [0, 0.579, 0.316], [0.104, 0.12, 0.079], front, 'trim')
      s.facet(root, fel, [0, 0.579, 0.37], [0.078, 0.073, 0.035], undefined, 'glow')
    },
  },

  // Magtheridon Prime
  BG25_807t2: {
    height: 1.86, span: 2.18, motion: 'stalk',
    build(s) {
      const { root } = s
      const alloy = 0x6c5c78
      const burgundy = 0x854b60
      const fel = 0xc5fc6e
      s.ellipsoid(root, alloy, [0, 0.735, -0.25], [0.421, 0.353, 0.527], [-0.11, 0, 0], 'metal')
      s.relief(root, alloy, [[-0.531, 0.143], [-0.318, 0.363], [0.309, 0.379], [0.532, 0.133], [0.369, -0.195],
        [0.06, -0.323], [-0.359, -0.232]], 0.461, [0, 1.055, 0.129], [-0.23, 0, 0], 'metal')
      crest(s, root, [0, 1.017, 0.393], 0.246, burgundy, [-0.23, 0, 0])
      s.facet(root, fel, [0, 1.02, 0.46], [0.124, 0.167, 0.072], [0.22, 0, 0], 'glow')
      const head = s.joint(root, 'head', [0, 1.27, 0.364], 0, [0.15, -0.12, 0.06])
      s.relief(head, burgundy, [[-0.235, 0.14], [-0.184, 0.309], [0.033, 0.357], [0.199, 0.278], [0.256, 0.098],
        [0.132, -0.108], [-0.13, -0.101]], 0.332, [0, 0.033, 0.064], [0.13, 0, 0], 'metal')
      s.bevel(head, coal, [0, 0.122, 0.261], [0.43, 0.139, 0.101], [0.12, 0, 0], 'metal')
      const lower = s.joint(head, 'jaw', [0, -0.026, 0.155], 0, [0.23, 0, 0])
      s.bevel(lower, alloy, [0, -0.065, 0.096], [0.377, 0.175, 0.244], [0.089, 0, 0], 'metal')
      for (const side of sides) {
        s.tube(head, steel, [[side * 0.176, 0.182, 0], [side * 0.338, 0.171, -0.116], [side * 0.473, 0.277, -0.133],
          [side * 0.495, 0.458, -0.105]], [0.127, 0.104, 0.079, 0.008], 'metal')
        s.bevel(head, fel, [side * 0.108, 0.133, 0.316], [0.15, 0.048, 0.022], [0, 0, side * 0.28], 'glow')
        s.facet(lower, brass, [side * 0.133, -0.038, 0.214], [0.057, 0.112, 0.041], [0.1, 0, -side * 0.24], 'trim')
        foot(s, root, side, [side * 0.303, 0.703, -0.425], [side * 0.112, -0.581, -0.12 + side * 0.094], 0.215, alloy)
        foot(s, root, side, [side * 0.32, 0.725, 0.217], [side * 0.197, -0.609, 0.277 + side * 0.075], 0.237, burgundy)
        const shield = s.joint(root, 'arm', [side * 0.428, 1.14, 0.213], side, [-0.22, side * 0.25, -side * 0.15])
        ram(s, shield, [0, 0, 0], [side * 0.211, -0.39, 0.18], 0.125, alloy)
        s.relief(shield, alloy, [[-0.175, 0.184], [0.113, 0.238], [0.222, 0.046], [0.143, -0.26], [-0.102, -0.293],
          [-0.219, -0.072]], 0.211, [side * 0.174, -0.247, 0.226], [0.05, side * 0.21, 0], 'metal')
        crest(s, shield, [side * 0.174, -0.242, 0.35], 0.126, burgundy, [0.05, side * 0.21, 0])
        s.facet(shield, brass, [side * 0.228, -0.053, 0.21], [0.082, 0.164, 0.088], [0.13, 0, side * -0.41], 'trim')
      }
      const tail = s.joint(root, 'tail', [0, 0.686, -0.637])
      s.tube(tail, alloy, [[0, 0, 0], [-0.114, -0.056, -0.235], [-0.362, 0.017, -0.365], [-0.524, 0.17, -0.351]],
        [0.161, 0.109, 0.069, 0.011], 'metal')
      s.facet(tail, brass, [-0.499, 0.144, -0.353], [0.127, 0.065, 0.068], [0.18, 0, -0.54], 'trim')
    },
  },

  // Baltharak
  BG25_807t3: {
    height: 1.77, span: 2.11, motion: 'fly', lift: 0.24,
    build(s) {
      const { root } = s
      const alloy = 0x665375
      const red = 0x9e546b
      const fel = 0xb5f882
      s.ellipsoid(root, alloy, [0, 0.88, -0.028], [0.268, 0.457, 0.269], [0.24, 0, 0.14], 'metal')
      s.lathe(root, iron, [0, 0, -0.08], [[0, 0.164], [0.137, 0.184], [0.17, 0.313], [0.12, 0.586], [0.198, 0.791]],
        [-0.14, 0, 0], 'metal')
      s.ellipsoid(root, fel, [0, 0.262, -0.136], [0.081, 0.104, 0.083], undefined, 'glow')
      crest(s, root, [0, 0.952, 0.218], 0.186, red, [-0.15, 0, 0])
      s.facet(root, fel, [0, 0.947, 0.27], [0.089, 0.139, 0.063], [-0.17, 0, 0.14], 'glow')
      const head = s.joint(root, 'head', [0, 1.237, 0.061], 0, [-0.10, 0.21, -0.12])
      s.relief(head, red, [[-0.227, 0.206], [0, 0.324], [0.229, 0.204], [0.189, 0.031], [0.08, -0.107],
        [-0.073, -0.133], [-0.182, 0.024]], 0.304, [0, 0.019, 0.081], [0.18, 0, 0], 'metal')
      s.bevel(head, coal, [0, 0.112, 0.262], [0.384, 0.092, 0.061], [0.18, 0, 0], 'metal')
      for (const side of sides) {
        s.bevel(head, fel, [side * 0.105, 0.118, 0.297], [0.132, 0.037, 0.022], [0, 0, side * 0.30], 'glow')
        s.tube(head, brass, [[side * 0.123, 0.184, -0.027], [side * 0.208, 0.331, -0.108], [side * 0.183, 0.515, -0.205]],
          [0.073, 0.05, 0.004], 'trim')
        const wing = s.joint(root, 'wing', [side * 0.198, 1.063, -0.203], side, [0.22, side * 0.19, side * 0.09])
        s.tube(wing, iron, [[0, 0, 0], [side * 0.301, 0.234, -0.112], [side * 0.492, 0.321, -0.172]], [0.096, 0.071, 0.047], 'metal')
        for (const [i, y] of [0.253, 0.105, -0.048].entries()) {
          const edge = 0.58 + (2 - i) * 0.07
          fin(s, wing, [side * (0.39 - i * 0.063), y, -0.116 - i * 0.039], [[0, 0.104], [side * (edge - 0.18), 0.189],
            [side * edge, 0.098], [side * 0.319, -0.119], [side * 0.056, -0.10]], i === 1 ? red : alloy, [0.26, side * 0.26, side * 0.13])
          s.facet(wing, fel, [side * (0.647 - i * 0.101), y + 0.046, -0.079 - i * 0.031], [0.123, 0.029, 0.019], [0, side * 0.28, side * 0.25], 'glow')
        }
        const arm = s.joint(root, 'arm', [side * 0.235, 1.044, 0.029], side, [side * -0.13, side * 0.19, 0.07])
        ram(s, arm, [0, 0, 0], [side * 0.225, -0.267, 0.244], 0.093, red)
        s.ellipsoid(arm, alloy, [side * 0.258, -0.271, 0.264], [0.116, 0.114, 0.131], undefined, 'metal')
        s.tube(arm, steel, [[side * 0.274, -0.211, 0.315], [side * 0.41, -0.248, 0.414], [side * 0.402, -0.333, 0.487]],
          [0.074, 0.055, 0.006], 'metal')
      }
      const coil = s.joint(root, 'tail', [0, 0.693, -0.268], -1)
      s.tube(coil, red, [[0, 0, 0], [-0.137, -0.199, -0.234], [-0.356, -0.17, -0.365], [-0.553, 0.047, -0.312]],
        [0.097, 0.081, 0.052, 0.009], 'metal')
      s.facet(coil, fel, [-0.526, 0.017, -0.317], [0.098, 0.056, 0.05], [0.16, 0, -0.43], 'glow')
    },
  },

  // Damaged Golem
  BG_EX1_556t: {
    height: 1.27, span: 1.72, motion: 'stalk',
    build(s) {
      const { root } = s
      const wood = 0x9a7450
      const copper = 0x9c5f43
      s.bevel(root, iron, [0, 0.602, -0.081], [0.492, 0.195, 0.386], [-0.03, 0, 0.10], 'metal')
      s.relief(root, wood, [[-0.339, 0.093], [-0.24, 0.29], [-0.096, 0.364], [0.054, 0.203], [-0.018, 0.088],
        [0.158, -0.028], [0.097, -0.176], [-0.241, -0.221]], 0.264, [-0.024, 0.815, 0.064], [-0.1, 0, 0.16], 'matte')
      s.relief(root, copper, [[0, 0.128], [0.262, 0.211], [0.288, 0.075], [0.184, -0.14], [0.032, -0.183],
        [0.127, -0.038]], 0.146, [0.049, 0.798, 0.093], [-0.09, 0, 0.11], 'metal')
      s.tube(root, coal, [[0.274, 0.966, 0.155], [0.366, 1.007, 0.063], [0.387, 0.878, 0.005], [0.302, 0.731, 0.069]], 0.031)
      vent(s, root, [-0.153, 0.783, 0.212], 0.21, 0.129, [-0.22, -0.09, 0.16])
      bolts(s, root, [[-0.28, 0.879, 0.184], [-0.101, 1.008, 0.18], [0.242, 0.857, 0.181]], 0.038)
      const head = s.joint(root, 'head', [-0.127, 1.057, 0.095], 0, [0.22, -0.19, 0.32])
      s.relief(head, iron, [[-0.203, 0.017], [-0.156, 0.225], [0.099, 0.262], [0.206, 0.141], [0.107, -0.041],
        [-0.04, -0.071]], 0.213, [0, 0.035, 0], undefined, 'metal')
      lens(s, head, [-0.054, 0.095, 0.145], 0.096, amber, [0.1, -0.19, 0.14])
      s.tube(head, copper, [[0.064, 0.204, -0.055], [0.185, 0.258, -0.079], [0.258, 0.219, -0.03]], [0.034, 0.027, 0.007], 'metal')
      foot(s, root, -1, [-0.169, 0.602, -0.105], [-0.134, -0.51, 0.075], 0.168, copper)
      const peg = s.joint(root, 'leg', [0.194, 0.618, 0.003], 1, [0.02, 0.05, 0.17])
      ram(s, peg, [0, 0, 0], [0.088, -0.52, 0.168], 0.082, iron)
      s.bevel(peg, steel, [0.094, -0.53, 0.218], [0.189, 0.13, 0.285], [0.10, 0, 0.12], 'metal')
      const rake = s.joint(root, 'arm', [-0.289, 0.923, 0.045], -1, [-0.17, -0.11, 0.21])
      s.bevel(rake, wood, [-0.117, -0.185, 0.038], [0.192, 0.388, 0.194], [-0.19, 0, -0.24])
      s.bevel(rake, iron, [-0.166, -0.358, 0.134], [0.264, 0.131, 0.204], undefined, 'metal')
      for (const x of [-0.252, -0.168, -0.082]) s.tube(rake, steel, [[x, -0.394, 0.154], [x - 0.023, -0.504, 0.193],
        [x - 0.002, -0.546, 0.273]], [0.031, 0.033, 0.007], 'metal')
      for (const [x, y, z] of [[0.18, 0.963, -0.06], [0.24, 0.896, -0.028], [0.094, 0.985, -0.047]]) {
        s.tube(root, 0xbe9d63, [[x, y, z], [x + 0.091, y + 0.052, z + 0.06], [x + 0.154, y + 0.153, z + 0.061]],
          [0.023, 0.017, 0.003], 'cloth')
      }
    },
  },

  // Ball of Minions
  BG24_017: {
    height: 1.47, span: 1.77, motion: 'roll',
    build(s) {
      const { root } = s
      const ball = s.joint(root, 'wheel', [0, 0.702, 0], 0, [0.08, -0.33, -0.13])
      s.ellipsoid(ball, 0x52665f, [0, 0, 0], [0.51, 0.51, 0.49], undefined, 'hide')
      s.ellipsoid(ball, 0x69916b, [0.204, -0.221, -0.088], [0.35, 0.315, 0.299], [0.09, 0, -0.24], 'hide')
      s.ellipsoid(ball, 0x84739e, [-0.174, 0.119, -0.222], [0.366, 0.295, 0.331], [-0.32, 0.18, -0.6], 'hide')
      const face = s.joint(ball, 'head', [-0.155, 0.12, 0.398], -1, [0.05, -0.18, 0.16])
      s.ellipsoid(face, 0x8eaa5f, [0, 0.025, 0.065], [0.275, 0.213, 0.204], undefined, 'hide')
      s.ellipsoid(face, 0xd5b87b, [0, -0.089, 0.173], [0.206, 0.092, 0.137], undefined, 'hide')
      for (const side of sides) {
        const eye = s.group(face, [side * 0.156, 0.061, 0.183], [-0.13, side * 0.49, 0])
        s.ellipsoid(eye, 0xf8cc73, [0, 0, 0], [0.078, 0.083, 0.043])
        s.ellipsoid(eye, coal, [0, -0.006, 0.036], [0.036, 0.049, 0.019])
        s.tube(face, ceramic, [[side * 0.146, -0.086, 0.242], [side * 0.167, -0.137, 0.283], [side * 0.185, -0.173, 0.273]], [0.046, 0.034, 0.008])
      }
      const bird = s.joint(ball, 'head', [0.235, 0.374, 0.107], 1, [-0.21, 0.54, -0.37])
      s.ellipsoid(bird, 0xad624a, [0, 0.102, 0.052], [0.243, 0.211, 0.199], undefined, 'hide')
      s.tube(bird, 0xe3ab62, [[0, 0.086, 0.174], [0, 0.102, 0.298], [0.006, -0.044, 0.321]], [0.108, 0.092, 0.009], 'hide')
      for (const side of sides) {
        s.ellipsoid(bird, ceramic, [side * 0.148, 0.108, 0.171], [0.08, 0.084, 0.041], [0, side * 0.49, 0], 'hide')
        s.ellipsoid(bird, coal, [side * 0.162, 0.108, 0.202], [0.032, 0.043, 0.015], [0, side * 0.49, 0])
      }
      const claw = s.joint(ball, 'arm', [0.358, -0.159, 0.19], 1, [0.04, 0.18, -0.71])
      s.ellipsoid(claw, 0xbb634f, [0.115, 0.027, 0.089], [0.176, 0.154, 0.157], [0.23, 0, 0], 'hide')
      for (const side of sides) s.tube(claw, 0xc87755, [[0.19, side * 0.076, 0.099], [0.323, side * 0.143, 0.138],
        [0.419, side * 0.099, 0.18], [0.402, side * 0.029, 0.208]], [0.087, 0.071, 0.041, 0.008], 'hide')
      const plate = s.group(ball, [-0.362, -0.124, 0.309], [-0.17, -0.66, 0.18])
      for (const [i, y] of [-0.153, -0.015, 0.125].entries()) {
        s.bevel(plate, 0x677fa6, [0, y, 0], [0.297 - Math.abs(i - 1) * 0.046, 0.139, 0.15], [-0.04, 0, (i - 1) * 0.16], 'metal')
      }
      lens(s, plate, [0, -0.01, 0.084], 0.076, mint)
      s.torus(plate, brass, [0, -0.015, 0.035], 0.142, 0.023, undefined, 'trim')
      const hoof = s.joint(ball, 'leg', [0.255, -0.346, 0.22], 1, [0.59, 0.26, 0.48])
      s.ellipsoid(hoof, 0xe4be95, [0, -0.057, 0.056], [0.142, 0.111, 0.144], undefined, 'hide')
      for (const side of sides) s.bevel(hoof, 0x63454c, [side * 0.060, -0.112, 0.147], [0.109, 0.127, 0.124], [0.11, side * 0.12, 0])
      const tail = s.joint(ball, 'tail', [-0.248, 0.137, -0.36], -1)
      s.tube(tail, 0x846598, [[0, 0, 0], [-0.132, 0.223, -0.171], [-0.228, 0.398, -0.167], [-0.26, 0.415, -0.041]],
        [0.128, 0.102, 0.061, 0.009], 'hide')
    },
  },

  // Mishmash
  TB_BaconShop_HERO_33_Buddy: {
    height: 1.58, span: 1.87, motion: 'stride',
    build(s) {
      const { root } = s
      const green = 0x6f9b7a
      const violet = 0x8473a1
      const terracotta = 0xc37858
      s.ellipsoid(root, green, [-0.065, 0.738, -0.016], [0.303, 0.368, 0.306], [0.25, 0, -0.14], 'hide')
      s.ellipsoid(root, violet, [0.159, 0.76, -0.065], [0.26, 0.304, 0.281], [0.14, 0, -0.2], 'hide')
      s.ellipsoid(root, 0xc8aa6c, [0, 0.714, 0.211], [0.187, 0.249, 0.123], [-0.23, 0, 0], 'hide')
      const left = s.joint(root, 'leg', [-0.179, 0.5, 0.02], -1)
      s.tube(left, green, [[0, 0, 0], [-0.11, -0.172, -0.04], [-0.12, -0.4, 0.123]], [0.151, 0.114, 0.075], 'hide')
      s.ellipsoid(left, green, [-0.12, -0.42, 0.186], [0.154, 0.085, 0.229], undefined, 'hide')
      for (const x of [-0.205, -0.12, -0.036]) s.tube(left, ceramic, [[x, -0.413, 0.306], [x, -0.424, 0.403]], [0.046, 0.006], 'hide')
      foot(s, root, 1, [0.218, 0.544, -0.101], [0.053, -0.451, 0.09], 0.15, 0x597a8c)
      const big = s.joint(root, 'arm', [0.288, 0.931, 0.018], 1, [-0.24, 0.04, -0.08])
      s.tube(big, terracotta, [[0, 0, 0], [0.268, -0.159, 0.144], [0.302, -0.061, 0.34]], [0.136, 0.12, 0.104], 'hide')
      s.ellipsoid(big, terracotta, [0.297, -0.024, 0.382], [0.176, 0.145, 0.167], [0.14, 0, -0.21], 'hide')
      for (const side of sides) s.tube(big, terracotta, [[0.299 + side * 0.089, 0.01, 0.451], [0.301 + side * 0.152, 0.098, 0.56],
        [0.305 + side * 0.065, 0.189, 0.641]], [0.082, 0.071, 0.008], 'hide')
      const small = s.joint(root, 'arm', [-0.251, 0.926, 0.025], -1, [-0.14, -0.10, -0.18])
      s.tube(small, green, [[0, 0, 0], [-0.19, -0.203, 0.122], [-0.273, -0.212, 0.268]], [0.119, 0.089, 0.059], 'hide')
      s.ellipsoid(small, green, [-0.292, -0.205, 0.297], [0.086, 0.069, 0.092], undefined, 'hide')
      fin(s, small, [-0.087, -0.14, 0.113], [[0.015, 0.077], [-0.315, 0.165], [-0.28, 0.027], [-0.406, -0.085],
        [-0.164, -0.131], [0, -0.069]], 0x70a6ae, [0.21, 0.20, 0.21], 'hide')
      const tail = s.joint(root, 'tail', [0.084, 0.64, -0.296], 1)
      s.tube(tail, violet, [[0, 0, 0], [0.148, -0.089, -0.219], [0.371, 0.064, -0.363], [0.489, 0.293, -0.308]],
        [0.155, 0.109, 0.071, 0.008], 'hide')
      const head = s.joint(root, 'head', [-0.018, 1.041, 0.217], 0, [-0.14, 0.18, 0.13])
      s.ellipsoid(head, green, [0, 0.102, 0.029], [0.263, 0.244, 0.239], undefined, 'hide')
      s.ellipsoid(head, 0xc1ad73, [0, -0.012, 0.241], [0.203, 0.11, 0.151], [-0.13, 0, 0], 'hide')
      s.tube(head, ceramic, [[-0.143, 0.172, -0.074], [-0.278, 0.268, -0.104], [-0.295, 0.43, -0.144]], [0.087, 0.063, 0.008], 'hide')
      fin(s, head, [0.151, 0.181, -0.018], [[-0.05, -0.052], [0.035, 0.278], [0.111, 0.201], [0.2, 0.28], [0.118, -0.014]],
        violet, [-0.23, 0, -0.24], 'hide')
      lens(s, head, [0.167, 0.102, 0.204], 0.105, mint, [-0.20, 0.57, 0])
      s.ellipsoid(head, 0xf4cd79, [-0.138, 0.11, 0.223], [0.078, 0.083, 0.041], [-0.13, -0.43, 0])
      s.ellipsoid(head, coal, [-0.147, 0.102, 0.258], [0.032, 0.049, 0.016], [0, -0.35, 0])
      s.tube(head, 0x66564f, [[-0.178, -0.027, 0.265], [-0.044, -0.053, 0.359], [0.101, -0.035, 0.337], [0.18, -0.013, 0.276]], 0.014)
      crest(s, root, [0.057, 0.828, 0.322], 0.113, 0x748d70)
    },
  },

  // Nightmare Amalgam
  BG_GIL_681: {
    height: 1.68, span: 2.11, motion: 'prowl',
    build(s) {
      const { root } = s
      const violet = 0x6a5079
      const turquoise = 0x4b8182
      const rose = 0xa86185
      s.ellipsoid(root, violet, [0, 0.732, -0.227], [0.371, 0.326, 0.526], [-0.34, 0, 0.1], 'hide')
      s.ellipsoid(root, turquoise, [-0.036, 0.831, 0.137], [0.316, 0.385, 0.294], [0.25, 0, 0.16], 'hide')
      const tail = s.joint(root, 'tail', [0.017, 0.691, -0.625])
      s.tube(tail, violet, [[0, 0, 0], [0.147, -0.141, -0.169], [0.379, -0.062, -0.301], [0.565, 0.143, -0.267],
        [0.537, 0.382, -0.176], [0.362, 0.504, -0.123]], [0.196, 0.143, 0.103, 0.073, 0.051, 0.009], 'hide')
      for (const [i, z] of [0.192, 0.027, -0.157, -0.342, -0.523].entries()) {
        s.facet(root, i < 3 ? rose : turquoise, [0.036, 0.992 + (4 - i) * 0.044, z], [0.106, 0.177 - i * 0.013, 0.082],
          [-0.44, 0.13, -0.14], 'hide')
      }
      const head = s.joint(root, 'head', [-0.095, 0.937, 0.386], 0, [0.19, -0.23, 0.16])
      s.ellipsoid(head, turquoise, [0, 0.097, 0.073], [0.292, 0.274, 0.27], undefined, 'hide')
      s.ellipsoid(head, violet, [0.006, 0.018, 0.274], [0.236, 0.126, 0.222], [-0.15, 0, 0], 'hide')
      const jaw = s.joint(head, 'jaw', [0, -0.044, 0.123], 0, [0.36, 0, 0])
      s.ellipsoid(jaw, coal, [0, -0.062, 0.171], [0.204, 0.075, 0.194])
      s.ellipsoid(jaw, rose, [0, -0.108, 0.191], [0.204, 0.063, 0.201], undefined, 'hide')
      for (const side of sides) {
        const horn = side > 0 ? 0.115 : -0.037
        s.tube(head, ceramic, [[side * 0.168, 0.214, -0.092], [side * 0.325, 0.311, -0.137], [side * 0.409, 0.454 + horn, -0.104],
          [side * 0.387, 0.553 + horn, 0.002]], [0.103, 0.084, 0.047, 0.006], 'hide')
        const socket = s.group(head, [side * 0.209, 0.131, 0.228], [-0.13, side * 0.59, side * 0.22])
        s.ellipsoid(socket, coal, [0, 0, 0], [0.092, 0.072, 0.047])
        s.ellipsoid(socket, 0xdca5f4, [0, 0, 0.039], [0.076, 0.055, 0.024], undefined, 'glow')
        s.ellipsoid(socket, coal, [0, 0, 0.06], [0.025, 0.043, 0.01])
        for (const [i, z] of [0.239, 0.322, 0.393].entries()) {
          s.tube(head, ceramic, [[side * (0.175 - i * 0.012), -0.041, z], [side * (0.168 - i * 0.014), -0.12 + i * 0.011, z + 0.014]], [0.033, 0.005])
        }
        const fore = s.joint(root, 'leg', [side * 0.239, 0.668, 0.222], side)
        s.tube(fore, turquoise, [[0, 0, 0], [side * 0.159, -0.237, 0.041], [side * 0.181, -0.537, 0.27 + side * 0.122]],
          [0.165, 0.129, 0.081], 'hide')
        s.ellipsoid(fore, violet, [side * 0.181, -0.529, 0.297 + side * 0.122], [0.164, 0.098, 0.176], undefined, 'hide')
        for (const toe of [-1, 0, 1]) s.tube(fore, ceramic, [[side * 0.181 + toe * 0.086, -0.505, 0.414 + side * 0.122],
          [side * 0.181 + toe * 0.095, -0.557, 0.532 + side * 0.12]], [0.037, 0.005])
        const hind = s.joint(root, 'leg', [side * 0.251, 0.648, -0.416], side)
        s.tube(hind, violet, [[0, 0, 0], [side * 0.134, -0.194, -0.128], [side * 0.169, -0.517, 0.013]], [0.172, 0.132, 0.081], 'hide')
        s.ellipsoid(hind, violet, [side * 0.172, -0.538, 0.029], [0.144, 0.085, 0.179], undefined, 'hide')
        const finJoint = s.joint(head, 'crest', [side * 0.198, 0.064, -0.058], side)
        fin(s, finJoint, [0, 0, 0], [[-0.049, 0.069], [side * 0.253, 0.152], [side * 0.178, 0.013], [side * 0.318, -0.115],
          [side * 0.116, -0.156], [-0.04, -0.071]], rose, [0.18, side * 0.44, 0], 'hide')
      }
      s.torus(head, brass, [0, 0.229, 0.238], 0.081, 0.026, [-0.34, 0, 0], 'trim')
      s.facet(head, 0xe2a7f9, [0, 0.23, 0.26], [0.061, 0.081, 0.055], [-0.34, 0, 0], 'glow')
      s.socket(head, 'impact', [0, -0.036, 0.425])
    },
  },

  // Amalgam
  TB_BaconShop_HP_033t: {
    height: 1.24, span: 1.67, motion: 'bound',
    build(s) {
      const { root } = s
      const teal = 0x598e82
      const light = 0xb4ae78
      const blue = 0x536985
      s.ellipsoid(root, teal, [0, 0.607, -0.172], [0.318, 0.324, 0.387], [0.19, 0, 0], 'hide')
      s.ellipsoid(root, light, [0, 0.566, 0.113], [0.27, 0.259, 0.213], [0.19, 0, 0], 'hide')
      s.ellipsoid(root, blue, [0, 0.785, -0.322], [0.335, 0.226, 0.314], [0.1, 0, 0], 'metal')
      for (const side of sides) {
        const plate = s.group(root, [side * 0.19, 0.949, -0.27], [-1.15, 0, -side * 0.46])
        s.relief(plate, 0x789a9e, [[-0.114, 0.062], [-0.062, 0.148], [0.082, 0.148], [0.141, 0.03], [0.079, -0.115], [-0.068, -0.113]],
          0.049, [0, 0, 0], undefined, 'metal')
        const leg = s.joint(root, 'leg', [side * 0.206, 0.463, -0.274], side)
        s.tube(leg, teal, [[0, 0, 0], [side * 0.108, -0.149, -0.021], [side * 0.078, -0.365, 0.117]], [0.136, 0.115, 0.071], 'hide')
        s.ellipsoid(leg, light, [side * 0.078, -0.366, 0.153], [0.139, 0.078, 0.171], undefined, 'hide')
        const arm = s.joint(root, 'arm', [side * 0.225, 0.56, 0.127], side)
        s.tube(arm, teal, [[0, 0, 0], [side * 0.151, -0.136, 0.13], [side * 0.129, -0.261 + side * 0.07, 0.284]], [0.115, 0.092, 0.069], 'hide')
        s.ellipsoid(arm, teal, [side * 0.136, -0.257 + side * 0.07, 0.301], [0.115, 0.069, 0.132], undefined, 'hide')
        for (const toe of sides) s.tube(arm, ceramic, [[side * 0.136 + toe * 0.048, -0.244 + side * 0.07, 0.374],
          [side * 0.136 + toe * 0.053, -0.274 + side * 0.07, 0.44]], [0.028, 0.005])
      }
      const tail = s.joint(root, 'tail', [0, 0.541, -0.49], -1)
      s.tube(tail, teal, [[0, 0, 0], [-0.138, -0.011, -0.212], [-0.28, 0.154, -0.308]], [0.116, 0.087, 0.022], 'hide')
      fin(s, tail, [-0.261, 0.131, -0.282], [[0, 0.012], [-0.033, 0.235], [0.108, 0.376], [0.164, 0.13],
        [0.205, -0.058], [0.063, -0.047]], 0x817098, [0.29, 0.26, -0.18], 'hide')
      const head = s.joint(root, 'head', [-0.017, 0.832, 0.223], 0, [-0.12, -0.21, 0.15])
      s.ellipsoid(head, teal, [0, 0.104, 0.039], [0.303, 0.227, 0.278], undefined, 'hide')
      s.ellipsoid(head, light, [0, -0.009, 0.238], [0.225, 0.126, 0.164], [0.11, 0, 0], 'hide')
      s.tube(head, 0x485653, [[-0.181, -0.042, 0.319], [-0.111, -0.072, 0.378], [0, -0.095, 0.398], [0.134, -0.061, 0.361],
        [0.182, -0.033, 0.321]], 0.012)
      for (const side of sides) {
        s.ellipsoid(head, 0xe4bd6f, [side * 0.166, 0.091, 0.267], [0.081, 0.093, 0.041], [0, side * 0.41, 0])
        s.ellipsoid(head, coal, [side * 0.174, 0.088, 0.305], [0.035, 0.052, 0.018], [0, side * 0.41, 0])
        s.tube(head, ceramic, [[side * 0.17, -0.062, 0.308], [side * 0.198, 0.001, 0.354], [side * 0.196, 0.044, 0.358]],
          [0.043, 0.031, 0.007], 'hide')
        s.tube(head, ceramic, [[side * 0.154, 0.229, -0.083], [side * 0.222, 0.334, -0.121], [side * 0.197, 0.394, -0.208]],
          [0.069, 0.043, 0.007], 'hide')
      }
      fin(s, head, [0.25, 0.059, 0.015], [[-0.041, -0.054], [0.099, 0.174], [0.343, 0.217], [0.242, 0.041],
        [0.337, -0.122], [0.103, -0.126]], 0x907a9f, [0.29, 0.25, -0.19], 'hide')
      crest(s, head, [0, 0.23, 0.239], 0.078, blue, [-0.55, 0, 0])
    },
  },
}
