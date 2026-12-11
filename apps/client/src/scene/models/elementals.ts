import type { Group } from 'three'
import type { Blueprint, Finish, Point, Sculpt } from '../sculpt.ts'
import { brass, haft, horizontal, ink, posedArm, sides } from './tribe-parts.ts'

type SpiralSection = readonly [height: number, radius: number, halfWidth: number]

function spiral(s: Sculpt, parent: Group, color: number, sections: readonly SpiralSection[], turns: number,
  start: number, finish: Finish = 'matte'): void {
  s.ribbon(parent, color, sections.map(([y, radius, width], i) => {
    const t = i / (sections.length - 1)
    const a = start + t * turns * Math.PI * 2
    const arch = Math.sin(Math.PI * t) * 0.038
    return [-1, 0, 1].map((edge): Point => [Math.sin(a) * (radius - edge * width * 0.31),
      y + edge * width, Math.cos(a) * (radius - edge * width * 0.31) + (edge === 0 ? arch : 0)])
  }), finish, 0.048)
}

function vortexCore(s: Sculpt, parent: Group, color: number, shape: readonly SpiralSection[], turns: number,
  start: number, finish: Finish = 'matte'): void {
  const path = shape.map(([y, r], i): Point => {
    const a = start + i / (shape.length - 1) * turns * Math.PI * 2
    return [r * Math.sin(a), y, r * Math.cos(a)]
  })
  s.tube(parent, color, path, shape.map(([, , width]) => width), finish)
}

function mask(s: Sculpt, head: Group, width: number, depth: number, eyes: number, angle: number): void {
  for (const side of sides) {
    const x = side * width * 0.52
    s.ellipsoid(head, ink, [x, 0.044, depth], [width * 0.4, 0.066, 0.031], [0, side * 0.27, side * angle])
    s.ellipsoid(head, eyes, [x, 0.05, depth + 0.023], [width * 0.293, 0.032, 0.018], [0, side * 0.27, side * angle], 'glow')
  }
}

interface StoneShape {
  rock: number
  edge: number
  core: number
  body: Point
  head: Point
  arms: readonly [Point, Point]
  feet: number
}

function stoneBody(s: Sculpt, p: StoneShape) {
  const { root } = s
  const [width, height, depth] = p.body
  s.relief(root, p.rock, [[-width, height * 0.13], [-width * 0.62, height * 0.53], [width * 0.52, height * 0.48],
    [width, height * 0.18], [width * 0.59, -height * 0.40], [-width * 0.42, -height * 0.45]],
  depth, [0, p.head[1] - height * 0.63, 0], [0.018, -0.09, -0.05]);
  const head = s.joint(root, 'head', p.head, 0, [-0.08, 0.04, 0.04])
  s.relief(head, p.edge, [[-width * 0.49, -0.052], [-width * 0.27, 0.185], [width * 0.32, 0.195],
    [width * 0.49, -0.01], [width * 0.24, -0.159], [-width * 0.32, -0.135]], depth * 0.56, [0, 0, 0], [0.05, 0, 0.065])
  mask(s, head, width * 0.44, depth * 0.28 + 0.009, p.core, 0.28)
  const arms = p.arms.map((end, i) => {
    const side = sides[i]
    const arm = s.joint(root, 'arm', [side * width * 0.79, p.head[1] - height * 0.43, -0.011], side)
    const [x, y, z] = end
    s.facet(arm, p.edge, [x * 0.32, y * 0.37, z * 0.2], [width * 0.44, height * 0.40, depth * 0.34], [0.22, side * 0.36, 0.31 * side])
    s.tube(arm, p.core, [[x * 0.20, y * 0.37, z * 0.30], [x * 0.56, y * 0.65, z * 0.75], end], [width * 0.20, width * 0.27, width * 0.21], 'glow')
    return s.group(arm, end)
  })
  for (const side of sides) {
    const leg = s.joint(root, 'leg', [side * width * 0.46, p.head[1] - height * 0.96, 0.014], side)
    const drop = leg.position.y
    const x = side * p.feet
    s.bevel(leg, p.rock, [x * 0.62, -drop * 0.44, side * 0.07], [width * 0.49, drop * 0.79, depth * 0.62], [0.15, side * 0.18, side * 0.26])
    s.bevel(leg, p.edge, [x, -drop + 0.115, 0.112 + side * 0.09], [width * 0.75, 0.23, depth * 0.83], [-0.06, side * 0.23, -side * 0.04])
    s.facet(leg, brass, [x, -drop + 0.196, 0.21 + side * 0.09], [width * 0.17, 0.084, 0.065], [0.05, 0, side * 0.11], 'trim')
  }
  s.socket(head, 'impact', [0, 0.07, depth * 0.32])
  return { head, left: arms[0], right: arms[1] }
}

function waterFace(s: Sculpt, parent: Group, position: Point, shape: Point, water: number, foam: number,
  expression: number, turn: Point): Group {
  const head = s.joint(parent, 'head', position, 0, turn)
  s.ellipsoid(head, water, [0, 0, 0], shape, undefined, 'hide')
  mask(s, head, shape[0] * 0.93, shape[2] * 0.95, foam, expression)
  s.tube(head, foam, [[-shape[0] * 0.47, -0.135, shape[2] * 0.78], [-0.014, -0.164, shape[2] + 0.012],
    [shape[0] * 0.46, -0.112, shape[2] * 0.81]], [0.026, 0.024, 0.012], 'hide')
  s.socket(head, 'impact', [0, 0.052, shape[2] + 0.05])
  return head
}

export const elementals = {
  BG21_020: { // Dazzling Lightspawn
    height: 2.09, span: 1.99, lift: 0.18, motion: 'hover',
    build(s) {
      const { root } = s
      const amber = 0xe69942
      const light = 0xffe786
      const rays = s.joint(root, 'crest', [0, 1.07, -0.14], 1, [0.14, -0.18, -0.09])
      s.torus(rays, brass, [0, 0, 0], 0.47, 0.032, undefined, 'trim')
      for (const [a, length, width] of [[0, 0.42, 0.13], [0.77, 0.27, 0.09], [1.59, 0.36, 0.115], [2.55, 0.22, 0.091],
        [3.14, 0.29, 0.10], [3.87, 0.22, 0.09], [4.73, 0.36, 0.10], [5.52, 0.29, 0.09]]) {
        const ray = s.group(rays, [Math.sin(a) * 0.46, Math.cos(a) * 0.46, 0.014], [0.08, 0, -a])
        s.relief(ray, amber, [[-width, -0.068], [0.023, -0.152], [width, -0.048], [0.012, length]], 0.086, [0, 0, 0], undefined, 'metal')
        s.facet(ray, light, [0.005, length * 0.34, 0.048], [width * 0.51, length * 0.45, 0.025], undefined, 'glow')
      }
      const face = s.joint(root, 'head', [0, 1.11, 0.052]);
      s.ellipsoid(face, 0xcc7e3f, [0, 0, 0], [0.345, 0.384, 0.24], [-0.1, 0.14, 0], 'metal')
      mask(s, face, 0.26, 0.24, light, -0.14)
      s.facet(face, 0xffd370, [0, -0.037, 0.261], [0.046, 0.071, 0.049], [-0.22, 0, 0], 'trim')
      vortexCore(s, root, 0x77d0be, [[0.05, 0.144, 0.009], [0.18, 0.14, 0.068], [0.33, 0.26, 0.079],
        [0.51, 0.31, 0.116], [0.68, 0.22, 0.14], [0.88, 0.12, 0.18]], 0.91, 0.3, 'glow')
      s.socket(face, 'cast', [0, 0.21, 0.206])
      s.socket(face, 'impact', [0, 0.02, 0.30])
    },
  },
  BG21_021: { // Smogger
    height: 1.92, span: 1.90, lift: 0.07, motion: 'hover',
    build(s) {
      const { root } = s
      const ash = 0x6a6782
      const smoke = 0x9d7998
      const pot = s.group(root, [0, 0.44, 0.065], [0.08, 0.02, -0.13]);
      s.lathe(pot, 0x4d4b58, [0, 0, 0], [[0, -0.21], [0.29, -0.19], [0.39, -0.083], [0.41, 0.068],
        [0.36, 0.17], [0.42, 0.206], [0.395, 0.246], [0.304, 0.234], [0.30, 0.08]], undefined, 'metal')
      s.torus(pot, brass, [0, 0.198, 0], 0.389, 0.035, horizontal, 'trim')
      s.disc(pot, 0xde6a97, [0, 0.18, 0], [0.293, 0.262, 0.037], undefined, 'glow')
      for (const side of sides) s.torus(pot, 0x806979, [side * 0.387, 0.07, 0.049], 0.094, 0.034, [0.21, side * 0.6, 0], 'metal')
      s.tube(root, ash, [[0.09, 0.56, 0.042], [-0.12, 0.83, 0.014], [-0.209, 1.07, -0.11], [0.029, 1.32, -0.09]], [0.175, 0.24, 0.28, 0.192], 'hide')
      const head = s.joint(root, 'head', [-0.095, 1.17, 0.068], 0, [0, -0.18, 0.19]);
      s.ellipsoid(head, smoke, [0, 0.076, 0], [0.32, 0.219, 0.20], undefined, 'hide')
      mask(s, head, 0.208, 0.207, 0xff8abc, 0.30)
      const puff = s.joint(head, 'crest', [0.09, 0.18, -0.074])
      vortexCore(s, puff, smoke, [[0, 0.03, 0.112], [0.13, 0.22, 0.13], [0.31, 0.32, 0.113],
        [0.43, 0.26, 0.083], [0.49, 0.12, 0.006]], -0.57, 1.0, 'hide')
      spiral(s, root, 0x7b6781, [[0.06, 0.13, 0.013], [0.11, 0.29, 0.058], [0.21, 0.44, 0.077],
        [0.36, 0.5, 0.053], [0.6, 0.42, 0.012]], 0.69, -0.93, 'hide')
      s.socket(head, 'cast', [0, 0.165, 0.186])
      s.socket(head, 'impact', [0, 0.05, 0.25])
    },
  },
  BG21_040: { // Recycling Wraith
    height: 1.99, span: 1.99, lift: 0.16, motion: 'hover',
    build(s) {
      const { root } = s
      const plasma = 0xdd8eff
      s.lathe(root, 0x4d477c, [0.01, 0, -0.035], [[0.022, 0.024], [0.12, 0.21], [0.092, 0.42], [0.19, 0.68],
        [0.31, 0.94], [0.26, 1.22], [0.17, 1.43], [0, 1.49]], [0.12, 0, -0.15], 'hide')
      const head = s.joint(root, 'head', [0.055, 1.36, 0.095]);
      s.relief(head, 0x7b6b9f, [[-0.234, -0.09], [-0.269, 0.104], [-0.14, 0.29], [0.08, 0.36],
        [0.245, 0.115], [0.179, -0.19], [0.024, -0.28]], 0.21, [0, 0, 0], [0.07, -0.05, -0.14], 'metal')
      mask(s, head, 0.182, 0.108, plasma, 0.17)
      const rotor = s.joint(root, 'orbit', [0, 0.92, 0.015], 1, [0.16, 0.20, 0.31])
      s.torus(rotor, 0xa073b3, [0, 0, 0], 0.49, 0.041, horizontal, 'trim')
      for (const [a, size] of [[0, 1.0], [2.09, 0.85], [4.19, 1.15]]) {
        const arrow = s.group(rotor, [0.53 * Math.sin(a), 0, 0.53 * Math.cos(a)], [-0.16, a, 0.21]);
        arrow.scale.setScalar(size)
        s.relief(arrow, 0x765382, [[-0.30, -0.09], [0.052, -0.14], [0.073, -0.23], [0.298, -0.029],
          [0.117, 0.21], [0.085, 0.104], [-0.25, 0.08]], 0.094, [0, 0, 0], undefined, 'metal')
        s.facet(arrow, plasma, [0.061, -0.029, 0.061], [0.141, 0.07, 0.044], [0.12, 0, -0.04], 'glow')
      }
      s.socket(head, 'cast', [0, -0.09, 0.174])
      s.socket(head, 'impact', [0, 0.06, 0.168])
    },
  },
  BG25_041: { // Felemental
    height: 2.05, span: 2.03, lift: 0.12, motion: 'hover',
    build(s) {
      const { root } = s
      const rind = 0x4b5354
      const fel = 0xb5ff47
      s.tube(root, 0x629a49, [[0.26, 0.03, -0.21], [0.06, 0.26, -0.24], [-0.11, 0.61, -0.07], [0.033, 1.02, 0.02]], [0.01, 0.13, 0.24, 0.27], 'hide')
      s.relief(root, rind, [[-0.36, 0.15], [-0.245, 0.33], [-0.023, 0.22], [0.23, 0.39], [0.344, 0.14],
        [0.245, -0.13], [0.022, -0.36], [-0.202, -0.14]], 0.382, [0, 1.03, -0.017], [0.13, 0.1, -0.12])
      s.facet(root, fel, [0.013, 0.978, 0.28], [0.112, 0.218, 0.078], [0.01, 0, -0.14], 'glow')
      const head = s.joint(root, 'head', [0.033, 1.39, 0.075], 0, [0.07, -0.13, 0.07]);
      s.facet(head, rind, [0, 0.041, 0], [0.30, 0.29, 0.186], [0.05, 0.24, 0])
      mask(s, head, 0.161, 0.146, fel, 0.31)
      for (const side of sides) {
        s.tube(head, 0x84636a, [[side * 0.161, 0.064, -0.042], [side * 0.29, 0.21, -0.056],
          [side * 0.31, 0.38, -0.15], [side * 0.36, 0.49, -0.25]], [0.085, 0.073, 0.041, 0.004])
        const arm = s.joint(root, 'arm', [side * 0.33, 1.19, 0], side)
        const y = side < 0 ? -0.19 : 0.16
        s.tube(arm, 0x7fbb54, [[0, 0, 0], [side * 0.22, -0.11, 0.053], [side * 0.46, y, 0.18]], [0.126, 0.10, 0.078], 'glow')
        for (const digit of sides) s.relief(arm, rind, [[-0.075, -0.12], [0.053, -0.078], [0.108, 0.061], [0.032, 0.218], [-0.005, 0.089]],
          0.11, [side * 0.46 + digit * 0.082, y + 0.05, 0.203], [-0.2, side * 0.16, digit * -0.43], 'metal')
        s.facet(arm, brass, [side * 0.38, y - 0.03, 0.222], [0.077, 0.099, 0.045], [0, 0.23, side * -0.47], 'trim')
        if (side > 0) s.socket(arm, 'cast', [side * 0.51, y + 0.14, 0.24])
      }
      s.socket(head, 'impact', [0, 0, 0.206])
    },
  },
  BGS_100: { // Lil' Rag
    height: 2.14, span: 2.08, lift: 0.1, motion: 'hover',
    build(s) {
      const { root } = s
      const flame = 0xf9a244
      const iron = 0x493642
      vortexCore(s, root, 0xc64a46, [[0.02, 0.22, 0.014], [0.17, 0.25, 0.10], [0.35, 0.19, 0.155],
        [0.57, 0.25, 0.202], [0.83, 0.08, 0.28], [1.15, 0.028, 0.32]], 0.92, 1.27, 'hide')
      s.ellipsoid(root, flame, [0, 1.03, 0.06], [0.35, 0.367, 0.27], [0.17, 0, 0], 'glow')
      const crown = s.joint(root, 'head', [0, 1.32, 0.08], 0, [0, -0.08, -0.11]);
      s.relief(crown, iron, [[-0.29, 0.29], [-0.20, 0.035], [-0.101, 0.225], [0, 0.13], [0.092, 0.239],
        [0.18, 0.053], [0.301, 0.29], [0.24, -0.121], [0.139, -0.197], [0, -0.15], [-0.172, -0.196], [-0.26, -0.107]],
      0.231, [0, 0.049, 0.099], [0.05, 0, 0], 'metal')
      mask(s, crown, 0.203, 0.227, 0xffd37f, 0.30)
      s.tube(crown, flame, [[0.015, 0.142, -0.046], [-0.043, 0.32, -0.09], [0.05, 0.46, -0.12], [0.092, 0.57, -0.21]],
        [0.159, 0.144, 0.09, 0.005], 'glow')
      const hand = posedArm(s, root, 1, flame, [0.315, 1.16, -0.05], [0.215, -0.19, 0.02], [0.249, -0.031, 0.25], 0.129, 'glow')
      const mallet = s.group(hand, [0, 0.03, 0.025], [-0.21, 0.24, -0.33]);
      haft(s, mallet, -0.48, 0.51, 0.054, 0x7e524f)
      s.bevel(mallet, iron, [0, 0.529, 0], [0.63, 0.374, 0.37], [0, 0, -0.08], 'metal')
      for (const side of sides) {
        s.bevel(mallet, brass, [side * 0.262, 0.529, 0], [0.12, 0.398, 0.396], [0, 0, -0.08], 'trim')
        s.facet(mallet, flame, [side * 0.375, 0.529, 0], [0.145, 0.13, 0.143], undefined, 'glow')
      }
      const other = posedArm(s, root, -1, flame, [-0.31, 1.16, 0.02], [-0.13, -0.20, 0.014], [-0.24, -0.32, 0.26], 0.13, 'glow')
      s.bevel(other, iron, [0, 0.022, 0.09], [0.205, 0.218, 0.17], [0.18, -0.18, -0.12], 'metal')
      s.socket(mallet, 'cast', [0, 0.55, 0.2])
      s.socket(crown, 'impact', [0, 0, 0.27])
    },
  },
  BGS_115: { // Sellemental
    height: 1.83, span: 1.9, motion: 'slither',
    build(s) {
      const { root } = s
      const water = 0x478cb5
      const foam = 0xb0e5e7
      s.lathe(root, water, [0, 0, 0], [[0, 0.034], [0.27, 0.035], [0.43, 0.119], [0.384, 0.26], [0.275, 0.51],
        [0.258, 0.71], [0.34, 0.92], [0.286, 1.06], [0.16, 1.14]], [0, 0, -0.099], 'hide')
      const head = waterFace(s, root, [-0.10, 1.19, 0.067], [0.273, 0.247, 0.211], 0x5e9fbd, foam, -0.1, [0.05, 0.19, -0.13])
      s.ellipsoid(head, 0x9a595f, [0, 0.179, -0.058], [0.286, 0.132, 0.224], [0.07, 0.08, -0.13], 'cloth')
      s.disc(head, 0xa56462, [0, 0.151, -0.052], [0.32, 0.31, 0.041], [0.1, 0.05, -0.14], 'cloth')
      s.facet(head, brass, [0.026, 0.179, 0.181], [0.054, 0.058, 0.022], [0.16, 0, -0.2], 'trim')
      const hand = posedArm(s, root, 1, water, [0.237, 0.88, 0.006], [0.24, -0.18, 0.08], [0.24, -0.12, 0.32], 0.115)
      const jar = s.group(hand, [0, 0.142, 0.05], [0.25, 0.19, -0.32]);
      s.lathe(jar, 0x9f636e, [0, 0, 0], [[0, -0.173], [0.139, -0.174], [0.206, -0.111], [0.213, 0.042],
        [0.181, 0.124], [0.108, 0.166], [0.144, 0.198], [0.141, 0.231], [0.098, 0.23], [0.09, 0.133]])
      s.torus(jar, brass, [0, 0.205, 0], 0.121, 0.023, horizontal, 'trim')
      s.facet(jar, foam, [0, 0.033, 0.208], [0.065, 0.094, 0.035], [0, 0.09, 0], 'glow')
      posedArm(s, root, -1, water, [-0.276, 0.89, -0.03], [-0.193, -0.12, 0.08], [-0.195, 0.069, 0.26], 0.107)
      spiral(s, root, foam, [[0.087, 0.31, 0.022], [0.125, 0.404, 0.054], [0.22, 0.421, 0.064],
        [0.28, 0.379, 0.045], [0.33, 0.36, 0.013]], -0.57, -2.25, 'hide')
      s.socket(jar, 'cast', [0, 0.27, 0])
    },
  },
  BGS_116: { // Refreshing Anomaly
    height: 1.83, span: 1.72, lift: 0.19, motion: 'hover',
    build(s) {
      const { root } = s
      const anomaly = s.joint(root, 'orbit', [0, 0.79, 0], 1, [0.12, -0.19, -0.34])
      s.lathe(anomaly, 0x6f8ab1, [0, 0, 0], [[0, -0.56], [0.27, -0.52], [0.30, -0.42], [0.229, -0.23],
        [0.08, -0.045], [0.084, 0.041], [0.219, 0.22], [0.31, 0.417], [0.285, 0.504], [0, 0.526]], undefined, 'metal')
      for (const side of sides) {
        s.torus(anomaly, brass, [0, side * 0.473, 0], 0.28, 0.045, horizontal, 'trim')
        s.facet(anomaly, 0xf8858c, [0, side * 0.418, 0.247], [0.136, 0.16, 0.071], [0.19 * side, 0, 0], 'glow')
        s.tube(anomaly, 0xadc8e4, [[side * 0.213, -0.48, -0.08], [side * 0.381, -0.18, -0.08],
          [side * 0.396, 0.21, -0.06], [side * 0.21, 0.49, -0.08]], [0.049, 0.031, 0.032, 0.05], 'metal')
      }
      const head = s.joint(anomaly, 'head', [0, 0.088, 0.073])
      s.ellipsoid(head, 0x5576a3, [0, 0.12, 0.004], [0.195, 0.187, 0.136], [0.16, 0, 0], 'hide')
      mask(s, head, 0.168, 0.151, 0xc5eaff, -0.22)
      const drip = s.joint(root, 'tail', [0.17, 0.23, -0.08])
      s.tube(drip, 0x91b2d7, [[0, 0, 0], [-0.12, -0.127, 0.036], [-0.17, -0.211, 0.19], [-0.048, -0.247, 0.26]],
        [0.096, 0.084, 0.048, 0.005], 'hide')
      s.socket(head, 'cast', [0, 0.26, 0.14])
      s.socket(head, 'impact', [0, 0.1, 0.182])
    },
  },
  BGS_119: { // Crackling Cyclone
    height: 2.01, span: 1.91, lift: 0.07, motion: 'hover',
    build(s) {
      const { root } = s
      const wind = 0x7797b4
      const hot = 0xffda79
      vortexCore(s, root, wind, [[0.01, 0.11, 0.01], [0.19, 0.15, 0.078], [0.37, 0.18, 0.118], [0.56, 0.24, 0.149],
        [0.76, 0.33, 0.14], [0.93, 0.32, 0.153], [1.13, 0.27, 0.153], [1.30, 0.22, 0.115], [1.40, 0.073, 0.067]], 1.27, -0.6, 'hide')
      spiral(s, root, 0xb1c4d7, [[0.18, 0.19, 0.028], [0.30, 0.28, 0.067], [0.48, 0.37, 0.081], [0.66, 0.46, 0.102],
        [0.84, 0.51, 0.079], [1.01, 0.47, 0.087], [1.21, 0.49, 0.085], [1.41, 0.43, 0.043], [1.51, 0.32, 0.012]], 1.34, -1.3, 'hide')
      const head = s.joint(root, 'head', [0.02, 1.22, 0.19])
      s.ellipsoid(head, 0x587891, [0, 0.014, 0], [0.294, 0.208, 0.202], [0.16, 0.24, 0.1], 'hide')
      mask(s, head, 0.236, 0.186, hot, 0.25)
      for (const side of sides) {
        const arc = s.joint(root, 'arm', [side * 0.39, 0.9, 0.11], side, [0.06, -side * 0.42, -side * 0.21])
        s.relief(arc, hot, [[-0.049, -0.31], [0.055, -0.034], [-0.066, -0.016], [0.098, 0.375], [0.053, 0.10],
          [0.157, 0.083]], 0.045, [side * 0.065, side * 0.08, 0], [0.1, 0.11, -side * 0.55], 'glow')
        s.facet(arc, brass, [side * 0.049, -0.108, -0.011], [0.094, 0.105, 0.066], [0.2, 0.11, -side * 0.17], 'trim')
      }
      s.socket(head, 'cast', [0, 0.21, 0.19])
      s.socket(head, 'impact', [0, 0.03, 0.23])
    },
  },
  BGS_120: { // Party Elemental
    height: 2, span: 2.03, lift: 0.14, motion: 'bound',
    build(s) {
      const { root } = s
      const rose = 0xcb6f9b
      const head = s.joint(root, 'head', [-0.062, 1.12, 0.09], 0, [-0.1, 0.22, 0.20]);
      s.ellipsoid(head, rose, [0, 0, 0], [0.286, 0.289, 0.239], [-0.02, 0, 0.08], 'hide')
      mask(s, head, 0.22, 0.23, 0xffd085, -0.26)
      s.tube(head, 0x563e79, [[-0.147, -0.075, 0.186], [-0.063, -0.142, 0.236], [0.067, -0.139, 0.241], [0.146, -0.074, 0.186]],
        [0.018, 0.028, 0.028, 0.017], 'hide')
      const hat = s.joint(head, 'crest', [0.014, 0.277, -0.041], 1, [0.08, 0.17, -0.36]);
      s.disc(hat, 0x7f4c9a, [0, 0.138, 0], [0.03, 0.226, 0.303], undefined, 'cloth')
      s.torus(hat, brass, [0, 0.006, 0], 0.22, 0.024, horizontal, 'trim')
      s.ellipsoid(hat, 0xffb067, [0, 0.315, 0], [0.065, 0.067, 0.065], undefined, 'glow')
      s.tube(root, 0xd58391, [[0.07, 0.08, -0.14], [0.26, 0.29, -0.19], [0.21, 0.55, -0.01], [-0.026, 0.88, 0.01]],
        [0.025, 0.138, 0.196, 0.251], 'hide')
      const popperHand = posedArm(s, root, 1, rose, [0.182, 0.883, 0], [0.256, -0.083, 0.022], [0.303, 0.124, 0.22], 0.116)
      const popper = s.group(popperHand, [0.037, 0.09, 0.08], [0.38, 0.14, -0.76])
      s.disc(popper, 0xdf8458, [0, 0.077, 0], [0.151, 0.063, 0.32], undefined, 'cloth')
      s.disc(popper, brass, [0, 0.234, 0], [0.157, 0.148, 0.047], undefined, 'trim')
      s.disc(popper, 0x6b435f, [0, 0.259, 0], [0.107, 0.122, 0.012], undefined, 'metal')
      const streamer = posedArm(s, root, -1, rose, [-0.236, 0.921, 0.038], [-0.21, -0.081, 0.05], [-0.364, -0.014, 0.19], 0.105)
      spiral(s, streamer, 0x7cd5cd, [[-0.4, 0.067, 0.008], [-0.33, 0.17, 0.059], [-0.21, 0.185, 0.045],
        [-0.08, 0.159, 0.037], [0.021, 0.08, 0.021]], 0.82, -0.52, 'cloth')
      for (const [x, y, z] of [[-0.17, 0.39, 0.087], [0.065, 0.51, 0.04], [0.17, 0.36, -0.08]]) {
        s.facet(popper, 0xffdb76, [x, y, z], [0.047, 0.085, 0.034], [x, 0.12, y], 'glow')
      }
      s.socket(popper, 'cast', [0, 0.30, 0])
      s.socket(head, 'impact', [0, 0.05, 0.28])
    },
  },
  BGS_121: { // Gentle Djinni
    height: 2.17, span: 2.07, motion: 'hover',
    build(s) {
      const { root } = s
      const skin = 0x9e76ac
      const cloud = 0xcc9abb
      const lamp = s.group(root, [-0.106, 0.194, 0.048], [0.085, -0.31, -0.126])
      s.lathe(lamp, 0xa57659, [0, 0, 0], [[0, -0.14], [0.221, -0.139], [0.17, -0.081], [0.281, -0.015],
        [0.295, 0.07], [0.185, 0.143], [0.068, 0.181], [0, 0.18]], undefined, 'metal')
      s.tube(lamp, 0xc89769, [[0.21, 0.039, 0.012], [0.389, 0.102, 0.015], [0.46, 0.19, 0.014], [0.53, 0.223, 0.014]],
        [0.103, 0.088, 0.056, 0.051], 'metal')
      s.torus(lamp, brass, [0.53, 0.222, 0.014], 0.055, 0.015, [0.1, 1.28, -0.1], 'trim')
      s.torus(lamp, brass, [-0.281, 0.066, 0.013], 0.126, 0.024, [0.16, -0.04, 0.14], 'trim')
      s.tube(root, cloud, [[0.38, 0.43, 0.005], [0.407, 0.55, -0.04], [0.19, 0.69, -0.119], [-0.004, 0.88, -0.11],
        [0, 1.16, 0.01]], [0.055, 0.084, 0.132, 0.171, 0.24], 'hide')
      s.ellipsoid(root, skin, [0, 1.27, -0.032], [0.37, 0.273, 0.235], [0.15, -0.11, 0], 'hide')
      const head = s.joint(root, 'head', [0, 1.55, 0.087], 0, [0.07, 0.08, -0.1])
      s.ellipsoid(head, skin, [0, 0, 0], [0.182, 0.206, 0.157], undefined, 'hide')
      s.tube(head, 0x574768, [[0, -0.079, 0.126], [0.006, -0.15, 0.154], [0.035, -0.248, 0.25], [0.082, -0.236, 0.288]], [0.105, 0.094, 0.041, 0.009], 'hide')
      mask(s, head, 0.15, 0.141, 0xffd6a0, -0.18)
      s.ellipsoid(head, 0xd6b4ce, [0, 0.154, -0.02], [0.232, 0.132, 0.18], [0.18, 0, 0.15], 'cloth')
      s.facet(head, brass, [-0.005, 0.18, 0.148], [0.049, 0.069, 0.042], [0.14, 0, -0.16], 'trim')
      for (const side of sides) {
        const hand = posedArm(s, root, side, skin, [side * 0.311, 1.32, 0], [side * 0.17, -0.21, 0.10],
          [side * 0.079, side === 1 ? -0.19 : -0.26, 0.369], 0.121)
        s.disc(hand, brass, [0, -0.013, -0.045], [0.107, 0.119, 0.108], [1.4, 0.09, -side * 0.13], 'trim')
        if (side > 0) s.socket(hand, 'cast', [0, 0.065, 0.09])
      }
      s.socket(head, 'impact', [0, 0.04, 0.19])
    },
  },
  BGS_123: { // Tavern Tempest
    height: 1.97, span: 2.04, lift: 0.11, motion: 'hover',
    build(s) {
      const { root } = s
      const wind = 0x719fbd
      const head = s.joint(root, 'head', [0.054, 1.21, 0.043], 0, [-0.08, -0.23, -0.18]);
      s.ellipsoid(head, wind, [0, 0, 0], [0.253, 0.227, 0.209], undefined, 'hide')
      mask(s, head, 0.2, 0.199, 0xe4f4f6, -0.21)
      s.tube(head, 0xc7d9e8, [[-0.211, 0.11, 0.02], [-0.125, 0.258, -0.024], [0.12, 0.26, -0.054], [0.228, 0.414, -0.116]],
        [0.062, 0.082, 0.095, 0.004], 'hide')
      vortexCore(s, root, wind, [[0.02, 0.18, 0.011], [0.16, 0.22, 0.073], [0.32, 0.19, 0.085], [0.52, 0.18, 0.124],
        [0.66, 0.32, 0.142], [0.80, 0.29, 0.155], [0.97, 0.18, 0.14], [1.15, 0.13, 0.128]], -1.06, -0.3, 'hide')
      spiral(s, root, 0xadd2db, [[0.18, 0.25, 0.021], [0.3, 0.34, 0.072], [0.47, 0.42, 0.073], [0.67, 0.53, 0.09],
        [0.89, 0.42, 0.069], [1.06, 0.31, 0.025]], -0.98, 0.8, 'hide')
      const server = posedArm(s, root, -1, wind, [-0.24, 1.02, 0], [-0.229, -0.17, 0.044], [-0.37, -0.03, 0.22], 0.105, 'hide')
      const tray = s.group(server, [-0.035, 0.105, 0.037], [0.095, 0.1, -0.09]);
      s.disc(tray, brass, [0, 0, 0], [0.278, 0.254, 0.069], undefined, 'trim')
      for (const [x, z, h] of [[-0.11, 0.05, 0.256], [0.083, -0.048, 0.297]]) {
        s.disc(tray, 0x8d5c49, [x, h * 0.5, z], [0.088, 0.069, h], undefined, 'hide')
        s.torus(tray, 0xa79779, [x, h - 0.036, z], 0.082, 0.014, horizontal, 'metal')
        s.ellipsoid(tray, 0xf5d8ab, [x, h, z], [0.083, 0.052, 0.079], undefined, 'hide')
        s.torus(tray, brass, [x + 0.102, h * 0.49, z], 0.049, 0.013, [0, 0.14, 0.06], 'metal')
      }
      const hand = posedArm(s, root, 1, wind, [0.262, 0.93, 0.017], [0.20, -0.09, -0.053], [0.27, 0.12, 0.1], 0.097, 'hide')
      s.socket(hand, 'cast', [0, 0.07, 0.13])
      s.socket(head, 'impact', [0, 0.035, 0.262])
    },
  },
  BGS_124: { // Lieutenant Garr
    height: 2.26, span: 2.08, motion: 'plant',
    build(s) {
      const rock = 0x5f4e51
      const lava = 0xff973d
      const { head, left, right } = stoneBody(s, { rock, edge: 0x8b6964, core: lava,
        body: [0.55, 0.78, 0.61], head: [0, 1.66, 0.15], arms: [[-0.36, -0.37, 0.20], [0.31, -0.16, 0.31]], feet: 0.19 })
      s.relief(s.root, 0x986554, [[-0.49, 0.14], [-0.37, 0.43], [-0.15, 0.24], [0, 0.36], [0.18, 0.25], [0.38, 0.39],
        [0.45, 0.08], [0.24, -0.15], [0.016, -0.235], [-0.28, -0.15]], 0.13, [0, 1.19, 0.325], [0.06, -0.04, -0.08], 'metal')
      s.facet(s.root, lava, [0, 1.23, 0.423], [0.123, 0.139, 0.054], [0.04, 0, 0.2], 'glow')
      for (const side of sides) {
        s.facet(head, rock, [side * 0.179, 0.132, -0.03], [0.142, 0.276, 0.125], [0.22, 0.1, -side * 0.3])
        s.facet(s.root, 0xad7b63, [side * 0.43, 1.55, -0.045], [0.213, 0.262, 0.206], [0.3, -0.14, side * 0.61])
      }
      s.bevel(left, rock, [0, 0, 0.028], [0.41, 0.47, 0.39], [-0.20, 0.11, -0.28]);
      s.relief(right, 0x6d5b5d, [[-0.237, -0.09], [-0.182, 0.17], [0.028, 0.23], [0.211, 0.176], [0.25, -0.098],
        [0.029, -0.19]], 0.36, [0.055, -0.051, 0.019], [0.26, -0.13, 0.22])
      s.disc(right, brass, [0.073, 0.046, 0.19], [0.167, 0.144, 0.063], horizontal, 'trim')
      s.socket(right, 'cast', [0.08, 0.043, 0.26])
    },
  },
  BGS_126: { // Wildfire Elemental
    height: 1.93, span: 2.08, motion: 'prowl',
    build(s) {
      const { root } = s
      const orange = 0xfd7b42
      const yellow = 0xffc155
      const tail = s.joint(root, 'tail', [0, 0.62, -0.135], 1)
      s.tube(tail, 0xbe4f3d, [[0, 0, 0], [0.095, 0.03, -0.35], [0.26, 0.27, -0.65], [0.381, 0.63, -0.66]],
        [0.27, 0.222, 0.167, 0.005], 'hide')
      s.tube(tail, orange, [[-0.16, 0.15, 0.093], [-0.215, 0.26, -0.229], [-0.167, 0.47, -0.491], [-0.05, 0.64, -0.59]],
        [0.137, 0.163, 0.09, 0.005], 'glow')
      s.ellipsoid(root, 0xdd6739, [0, 0.69, 0.071], [0.35, 0.32, 0.41], [-0.13, 0.21, -0.14], 'hide')
      const head = s.joint(root, 'head', [0.028, 0.90, 0.389], 0, [-0.10, 0.142, 0.17]);
      s.relief(head, 0x74434c, [[-0.271, 0.03], [-0.207, 0.223], [-0.124, 0.142], [-0.045, 0.24], [0.151, 0.172],
        [0.263, 0.097], [0.172, -0.131], [0.027, -0.209], [-0.196, -0.119]], 0.177, [0, 0, 0], undefined, 'metal')
      mask(s, head, 0.213, 0.11, yellow, 0.38)
      s.tube(head, yellow, [[-0.081, 0.119, -0.03], [-0.15, 0.27, -0.14], [-0.082, 0.40, -0.31], [0.071, 0.47, -0.51]], [0.128, 0.115, 0.077, 0.003], 'glow')
      for (const side of sides) {
        const fore = s.joint(root, 'arm', [side * 0.23, 0.69, 0.176], side)
        const f: Point = [side * 0.29, -0.44, 0.352 + side * 0.13]
        s.tube(fore, orange, [[0, 0, 0], [side * 0.27, -0.13, 0.24], f], [0.158, 0.15, 0.11], 'glow')
        s.facet(fore, brass, [f[0], f[1] + 0.06, f[2] + 0.018], [0.144, 0.087, 0.126], [0.2, side * 0.1, -side * 0.22], 'trim')
        s.tube(fore, 0xc85942, [f, [f[0] - side * 0.15, f[1] - 0.15, f[2] + 0.1], [f[0] - side * 0.20, f[1] - 0.212, f[2] + 0.224]],
          [0.135, 0.093, 0.008], 'hide')
      }
      s.socket(head, 'cast', [0.071, -0.04, 0.207])
      s.socket(head, 'impact', [0, 0.01, 0.2])
    },
  },
  BGS_127: { // Molten Rock
    height: 1.83, span: 2.06, motion: 'plant',
    build(s) {
      const { root } = s
      const lava = 0xff8e3e
      const crust = 0x5a4a48
      s.ellipsoid(root, lava, [0.04, 0.55, -0.033], [0.53, 0.51, 0.436], [-0.19, 0.14, -0.14], 'glow')
      const head = s.joint(root, 'head', [-0.066, 0.81, 0.277], 0, [0.03, 0.23, -0.025]);
      s.relief(head, 0x7c5e52, [[-0.30, 0.159], [-0.147, 0.283], [0.214, 0.237], [0.29, 0.023], [0.13, -0.138],
        [-0.13, -0.169], [-0.27, -0.041]], 0.247, [0, 0, 0], [0.07, -0.12, 0.16]);
      mask(s, head, 0.215, 0.138, 0xffbc63, 0.32)
      for (const [x, y, z, width, angle] of [[-0.41, 0.47, 0.121, 0.24, -0.49], [0.38, 0.59, 0.20, 0.268, 0.66],
        [0.187, 0.569, 0.373, 0.188, -0.14], [-0.139, 1.01, -0.175, 0.359, -0.29], [0.48, 0.82, -0.17, 0.195, 0.12]]) {
        s.relief(root, crust, [[-width, -0.1], [-width * 0.78, 0.173], [-width * 0.04, 0.229], [width * 0.82, 0.097],
          [width, -0.057], [width * 0.32, -0.199], [-width * 0.43, -0.192]], 0.22, [x, y, z], [-0.23, x, angle]);
      }
      for (const side of sides) {
        const rubble = s.joint(root, 'leg', [side * 0.30, 0.35, 0.148], side)
        s.bevel(rubble, crust, [side * 0.11, -0.19, side * 0.15], [0.374, 0.34, 0.42], [-0.1, side * 0.3, side * 0.22]);
        s.facet(rubble, lava, [side * 0.21, -0.134, 0.245 + side * 0.15], [0.103, 0.12, 0.059], [0.23, 0, -side * 0.43], 'glow')
      }
      s.facet(head, brass, [0.081, 0.199, 0.15], [0.059, 0.104, 0.031], [0.2, 0, -0.16], 'trim')
      s.socket(head, 'impact', [0, 0.044, 0.198])
    },
  },
  BG22_HERO_004_Buddy: { // Varden's Aquarrior
    height: 2.13, span: 1.98, motion: 'slither',
    build(s) {
      const { root } = s
      const water = 0x538eae
      const foam = 0xc2eeec
      s.tube(root, water, [[0.19, 0.12, -0.24], [0.036, 0.30, -0.14], [-0.104, 0.63, -0.021], [0.016, 1.14, 0.045]],
        [0.16, 0.301, 0.292, 0.27], 'hide')
      s.ellipsoid(root, 0x589db9, [0.035, 1.04, -0.027], [0.345, 0.344, 0.26], [-0.15, 0.21, -0.065], 'hide')
      const head = waterFace(s, root, [0.05, 1.337, 0.136], [0.234, 0.236, 0.187], water, foam, 0.08, [-0.13, -0.25, 0.05])
      for (const side of sides) {
        s.relief(head, 0x70b7c8, [[0, -0.047], [side * 0.093, 0.143], [side * 0.212, 0.33], [side * 0.251, 0.226],
          [side * 0.176, 0.042], [side * 0.022, -0.137]], 0.093, [side * 0.101, 0.11, -0.111], [0.14, side * 0.29, 0], 'metal')
      }
      const left = posedArm(s, root, -1, water, [-0.27, 1.11, 0], [-0.169, -0.20, 0.01], [-0.183, -0.221, 0.249], 0.124);
      s.relief(left, 0x729cb9, [[-0.227, 0.074], [-0.152, 0.26], [0.09, 0.28], [0.201, 0.077], [0.07, -0.212],
        [-0.08, -0.199]], 0.092, [-0.053, 0.011, 0.12], [0.05, -0.33, -0.11], 'metal')
      s.facet(left, brass, [-0.062, 0.016, 0.194], [0.076, 0.147, 0.044], [0, -0.22, 0.08], 'trim')
      const right = posedArm(s, root, 1, water, [0.28, 1.12, 0], [0.15, -0.11, 0.015], [0.21, -0.061, 0.248], 0.103)
      const lance = s.group(right, [0.02, 0.09, 0.031], [0.46, -0.11, -0.29]);
      haft(s, lance, -0.65, 0.52, 0.042, 0x64748d)
      s.relief(lance, foam, [[-0.078, -0.121], [-0.127, 0.092], [-0.024, 0.311], [0.101, 0.149], [0.07, -0.104]],
        0.073, [0, 0.526, 0], [0, 0, -0.08], 'metal')
      s.socket(lance, 'cast', [0, 0.67, 0.08])
    },
  },
  TB_BaconShop_HERO_76_Buddy: { // Spirit of Air
    height: 2.00, span: 2.09, lift: 0.24, motion: 'fly',
    build(s) {
      const { root } = s
      const pearl = 0xc1d3d7
      const head = s.joint(root, 'head', [0, 1.20, 0.115], 0, [-0.19, -0.10, 0.08])
      s.relief(head, 0x7b8da3, [[-0.22, 0.11], [-0.18, 0.315], [0.039, 0.25], [0.18, 0.33], [0.21, 0.095],
        [0.083, -0.14], [0.022, -0.245], [-0.11, -0.149]], 0.176, [0, 0, 0], [0.07, -0.06, 0], 'metal')
      mask(s, head, 0.173, 0.102, 0xe6f2f0, 0.19)
      s.facet(head, brass, [0.01, -0.074, 0.135], [0.06, 0.13, 0.055], [-0.15, 0, -0.05], 'trim')
      s.tube(root, 0x90b5c8, [[-0.067, 0.024, -0.154], [0.179, 0.251, -0.191], [0.15, 0.545, -0.116],
        [-0.073, 0.812, -0.027], [0, 1.15, -0.039]], [0.006, 0.071, 0.133, 0.194, 0.17], 'hide')
      for (const side of sides) {
        const wing = s.joint(root, 'wing', [side * 0.13, 0.95, -0.034], side, [0.15, side * 0.29, -side * 0.14])
        for (const [x, y, length] of [[0.09, 0.22, 0.86], [0.125, 0.04, 0.83], [0.105, -0.115, 0.66]]) {
          s.ribbon(wing, pearl, [
            [[0, y * 0.51, 0], [side * x, y + 0.102, 0.081]],
            [[side * length * 0.36, y + 0.047, -0.017], [side * length * 0.53, y + 0.24, 0.036]],
            [[side * length * 0.74, y + 0.035, -0.072], [side * length * 0.94, y + 0.147, -0.019]],
            [[side * length * 0.98, y + 0.036, -0.14], [side * length, y + 0.044, -0.131]],
          ], 'hide', 0.048)
        }
        s.tube(wing, 0x85a5b9, [[0, 0.08, 0.034], [side * 0.38, 0.247, 0.053], [side * 0.75, 0.294, -0.046]], [0.059, 0.039, 0.005])
      }
      s.socket(head, 'cast', [0, 0.151, 0.152])
      s.socket(head, 'impact', [0, 0.055, 0.173])
    },
  },
  TB_BaconShop_HERO_78_Buddy: { // Snow Elemental
    height: 1.98, span: 2.01, motion: 'plant',
    build(s) {
      const { root } = s
      const ice = 0x9bc2e0
      const violet = 0x8e8abc
      s.ellipsoid(root, 0x789bbf, [0, 0.66, -0.042], [0.405, 0.492, 0.339], [0.2, -0.11, -0.1], 'hide')
      s.ellipsoid(root, ice, [0, 0.79, 0.106], [0.356, 0.365, 0.29], [0.2, 0.1, -0.12], 'hide')
      const head = s.joint(root, 'head', [-0.018, 1.183, 0.17], 0, [-0.08, -0.13, -0.13]);
      s.ellipsoid(head, 0xb1cadd, [0, 0, 0], [0.264, 0.228, 0.217], undefined, 'hide')
      mask(s, head, 0.198, 0.194, 0xeed9ff, -0.17)
      for (const [x, y, z, angle] of [[-0.33, 0.977, -0.12, 0.50], [0.35, 1.019, -0.09, -0.44], [0.14, 1.231, -0.197, -0.28],
        [-0.115, 1.26, -0.173, 0.24], [-0.246, 0.76, -0.245, 0.55]]) {
        s.facet(root, violet, [x, y, z], [0.145, 0.29, 0.14], [-0.38, 0.13, angle], 'metal')
        s.facet(root, 0xc0b6f1, [x + angle * -0.109, y + 0.13, z + 0.058], [0.056, 0.16, 0.041], [-0.32, 0.14, angle], 'metal')
      }
      for (const side of sides) {
        const hand = posedArm(s, root, side, ice, [side * 0.31, 0.97, 0.029], [side * 0.16, -0.22, 0.053],
          [side * 0.242, -0.32 + side * 0.16, 0.23], 0.129)
        s.facet(hand, violet, [0, -0.027, 0.09], [0.144, 0.157, 0.169], [0.48, 0.11, side * 0.18], 'metal')
      }
      s.ellipsoid(root, 0xb0d0dd, [-0.22, 0.194, 0.06], [0.282, 0.187, 0.31], [0.06, -0.07, 0.14], 'hide')
      s.ellipsoid(root, 0xb0d0dd, [0.24, 0.255, -0.041], [0.26, 0.242, 0.31], [0.04, 0.16, -0.24], 'hide')
      s.facet(root, brass, [0.037, 0.85, 0.391], [0.072, 0.108, 0.043], [0.1, 0, -0.17], 'trim')
      s.socket(head, 'cast', [0, 0.18, 0.19])
      s.socket(head, 'impact', [0, 0.045, 0.24])
    },
  },
  TB_BaconShop_HERO_91_Buddy: { // Phyresz
    height: 1.99, span: 2.04, lift: 0.22, motion: 'fly',
    build(s) {
      const { root } = s
      const ember = 0xf07559
      const crest = 0xfaae65
      s.ellipsoid(root, 0xbd5467, [0, 0.91, -0.03], [0.267, 0.338, 0.218], [0.31, 0.14, -0.11], 'hide')
      const head = s.joint(root, 'head', [0, 1.16, 0.123], 0, [-0.13, -0.19, 0.14]);
      s.ellipsoid(head, ember, [0, 0, 0], [0.191, 0.229, 0.18], [0.18, 0, 0], 'hide')
      mask(s, head, 0.165, 0.18, 0xffdf9d, 0.16)
      s.facet(head, brass, [0, -0.074, 0.181], [0.091, 0.078, 0.139], [-0.36, 0, 0], 'trim')
      s.tube(head, crest, [[0, 0.131, -0.056], [-0.051, 0.298, -0.112], [0.011, 0.406, -0.217]], [0.112, 0.084, 0.005], 'glow')
      for (const side of sides) {
        const wing = s.joint(root, 'wing', [side * 0.20, 0.998, -0.09], side, [0.24, side * 0.2, side * 0.12]);
        s.relief(wing, 0xd55f66, [[0, -0.109], [side * 0.169, 0.232], [side * 0.47, 0.28], [side * 0.75, 0.54],
          [side * 0.694, 0.262], [side * 0.789, 0.294], [side * 0.58, -0.063], [side * 0.303, -0.16]], 0.098, [0, 0, 0], [0.08, side * 0.21, 0], 'hide')
        s.tube(wing, crest, [[0, 0, 0.042], [side * 0.231, 0.131, 0.102], [side * 0.51, 0.289, -0.015],
          [side * 0.74, 0.544, -0.083]], [0.071, 0.054, 0.048, 0.005], 'glow')
      }
      const tail = s.joint(root, 'tail', [0, 0.67, -0.162], 1)
      for (const [x, reach, color] of [[-0.22, 0.53, 0xce5668], [0.032, 0.74, crest], [0.21, 0.52, ember]]) {
        s.tube(tail, color, [[x * 0.31, 0, 0], [x, -0.162, -reach * 0.42], [x * 1.27, -0.177, -reach * 0.74],
          [x * 1.12, -0.318, -reach]], [0.082, 0.085, 0.056, 0.004], 'hide')
      }
      s.socket(head, 'cast', [0, 0.175, 0.137])
      s.socket(head, 'impact', [0, -0.038, 0.202])
    },
  },
  BG22_HERO_001p_t1et: { // Stone Elemental
    height: 1.74, span: 1.85, motion: 'stride',
    build(s) {
      const granite = 0x666986
      const rune = 0xca9fff
      const { head, left, right } = stoneBody(s, { rock: granite, edge: 0x7a8a9e, core: rune,
        body: [0.38, 0.56, 0.45], head: [-0.018, 1.2, 0.107], arms: [[-0.22, -0.24, 0.17], [0.17, -0.45, 0.04]], feet: 0.10 })
      s.bevel(left, granite, [-0.035, -0.079, 0.071], [0.287, 0.28, 0.235], [-0.35, 0.15, -0.20]);
      s.relief(right, 0x77859c, [[-0.146, -0.066], [-0.103, 0.177], [0.064, 0.211], [0.166, 0.07], [0.117, -0.14],
        [0.009, -0.176]], 0.234, [0.04, 0, 0.046], [0.12, -0.36, 0.32]);
      s.relief(s.root, rune, [[-0.15, 0.072], [-0.03, 0.151], [0.149, 0.079], [0.10, -0.071], [0, -0.186],
        [-0.11, -0.052], [-0.012, -0.066], [0.052, -0.014], [0.086, 0.063], [-0.027, 0.093], [-0.107, 0.025]],
      0.037, [0, 0.847, 0.236], [0.021, -0.09, -0.063], 'glow')
      s.facet(head, 0x949bc7, [-0.03, 0.179, -0.045], [0.108, 0.17, 0.09], [-0.19, 0.11, -0.22], 'metal')
      s.socket(right, 'cast', [0.048, 0.055, 0.18])
    },
  },
  BGS_115t: { // Water Droplet
    height: 1.58, span: 1.64, motion: 'bound',
    build(s) {
      const { root } = s
      const water = 0x66a4cb
      const foam = 0xade1ee
      const body = s.joint(root, 'head', [0.003, 0.40, 0.067], 0, [0.07, -0.13, -0.11]);
      s.lathe(body, water, [0, 0, 0], [[0, -0.31], [0.235, -0.30], [0.353, -0.181], [0.341, 0.091],
        [0.273, 0.295], [0.174, 0.46], [0.068, 0.562], [0, 0.606]], [0.08, 0.01, -0.17], 'hide')
      mask(s, body, 0.203, 0.321, foam, -0.32)
      s.ellipsoid(body, 0x355f87, [0.021, -0.113, 0.332], [0.089, 0.068, 0.026], [-0.05, 0.11, -0.2])
      s.tube(body, foam, [[-0.201, 0.172, 0.183], [-0.157, 0.281, 0.206], [-0.041, 0.433, 0.149]], [0.031, 0.044, 0.015], 'hide')
      s.facet(body, brass, [0.192, -0.163, 0.246], [0.053, 0.091, 0.031], [0.12, 0.55, -0.29], 'trim')
      for (const side of sides) {
        const splash = s.joint(root, 'arm', [side * 0.241, 0.26, -0.028], side);
        s.tube(splash, water, [[0, 0, 0], [side * 0.13, -0.11, 0.052], [side * 0.31, -0.046, 0.108],
          [side * 0.342, side * 0.089 + 0.13, 0.118]], [0.121, 0.135, 0.076, 0.006], 'hide')
        s.ellipsoid(splash, foam, [side * 0.316, side * 0.12 + 0.222, 0.133], [0.055, 0.082, 0.049], [0.29, 0, side * 0.24], 'hide')
      }
      s.socket(body, 'impact', [0, 0.024, 0.39])
    },
  },
} satisfies Record<string, Blueprint>
