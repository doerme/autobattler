import { Vector3 } from 'three'
import type { Group } from 'three'
import type { Blueprint, Finish, Point, Sculpt } from '../sculpt.ts'

const sides = [-1, 1] as const
const ivory = 0xf5deb1
const dusk = 0x302438
const gold = 0xdca558

interface Scales {
  skin: number
  ridge: number
  belly: number
  eye: number
}

interface Face {
  width: number
  brow: number
  snout: number
  gape: number
  tilt: Point
}

type Wing = readonly [wrist: Point, ...tips: Point[]]

function claw(s: Sculpt, parent: Group, skin: number, at: Point, width: number, nail = ivory): void {
  const [x, y, z] = at
  s.ellipsoid(parent, skin, at, [width, width * 0.59, width * 1.25], undefined, 'hide')
  for (const toe of [-1, 0, 1]) {
    const tx = x + toe * width * 0.59
    const tz = z + width * (0.99 - Math.abs(toe) * 0.25)
    s.ellipsoid(parent, skin, [tx, y - width * 0.14, tz], [width * 0.37, width * 0.32, width * 0.60], undefined, 'hide')
    s.tube(parent, nail, [[tx, y + width * 0.05, tz + width * 0.25], [tx, y + width * 0.02, tz + width * 0.59],
      [tx, y - width * 0.25, tz + width * 0.86]], [width * 0.20, width * 0.13, 0.004])
  }
}

function leg(s: Sculpt, root: Group, side: number, hip: Point, foot: Point, width: number, hide: Scales): Group {
  const limb = s.joint(root, 'leg', hip, side)
  const [x, y, z] = foot
  s.ellipsoid(limb, hide.skin, [x * 0.28, y * 0.20, z * 0.38], [width, width * 1.29, width * 1.20], [0.33, 0, side * -0.25], 'hide')
  s.tube(limb, hide.skin, [[0, 0, 0], [x * 0.55, y * 0.51, z * 0.5 - width * 0.49], foot], [width * 0.91, width * 0.69, width * 0.48], 'hide')
  claw(s, limb, hide.ridge, foot, width * 0.83)
  return limb
}

function dragonHead(s: Sculpt, root: Group, at: Point, hide: Scales, face: Face, impact = true): Group {
  const head = s.joint(root, 'head', at, 0, face.tilt)
  const { width: w, brow: h, snout: l } = face
  s.ellipsoid(head, hide.skin, [0, h * 0.18, 0.029], [w, h, w * 0.93], [-0.21, 0, 0], 'hide')
  s.ellipsoid(head, hide.skin, [0, -h * 0.084, l * 0.60], [w * 0.77, h * 0.58, l * 0.56], [0.16, 0, 0], 'hide')
  s.ellipsoid(head, hide.ridge, [0, h * 0.065, l * 0.93], [w * 0.68, h * 0.39, l * 0.275], [0.12, 0, 0], 'hide')
  const jaw = s.joint(head, 'jaw', [0, -h * 0.39, w * 0.21], 0, [face.gape, 0, 0])
  s.ellipsoid(jaw, dusk, [0, -h * 0.055, l * 0.57], [w * 0.73, h * 0.28, l * 0.58])
  s.ellipsoid(jaw, hide.belly, [0, -h * 0.29, l * 0.54], [w * 0.78, h * 0.23, l * 0.59], undefined, 'hide')
  for (const side of sides) {
    const socket = s.group(head, [side * w * 0.78, h * 0.39, l * 0.45], [-0.12, side * 0.67, side * 0.19])
    s.ellipsoid(socket, dusk, [0, 0, 0], [w * 0.39, h * 0.36, w * 0.17])
    s.ellipsoid(socket, hide.eye, [0, -h * 0.007, w * 0.142], [w * 0.30, h * 0.25, w * 0.10], undefined, 'glow')
    s.ellipsoid(socket, dusk, [-side * w * 0.018, 0, w * 0.232], [w * 0.064, h * 0.21, w * 0.037])
    s.tube(socket, hide.ridge, [[-w * 0.41, h * 0.19, w * 0.05], [-w * 0.04, h * 0.32, w * 0.095], [w * 0.40, h * 0.27, w * 0.025]], [w * 0.08, w * 0.13, w * 0.046], 'hide')
    s.ellipsoid(head, dusk, [side * w * 0.43, h * 0.11, l * 1.11], [w * 0.14, h * 0.095, l * 0.06], [0.15, side * 0.45, 0])
    for (const factor of [0.55, 0.83]) {
      s.tube(head, ivory, [[side * w * (0.76 - factor * 0.14), -h * 0.39, l * factor],
        [side * w * (0.72 - factor * 0.14), -h * (0.85 - factor * 0.22), l * (factor + 0.02)]], [w * 0.126, 0.004])
    }
  }
  if (impact) s.socket(head, 'impact', [0, -h * 0.28, l * 1.1])
  return head
}

function horns(s: Sculpt, head: Group, color: number, path: readonly Point[], radii: readonly number[], finish: Finish = 'hide'): void {
  for (const side of sides) {
    s.tube(head, color, path.map(([x, y, z]): Point => [side * x, y, z]), radii, finish)
  }
}

function web(s: Sculpt, root: Group, side: number, at: Point, shape: Wing, rib: number, cloth: number,
  tilt: Point = [0, 0, 0], finish: Finish = 'hide', trailing: Point = [0.071, -0.041, -0.27]): Group {
  const wing = s.joint(root, 'wing', at, side, [tilt[0], side * tilt[1], side * tilt[2]])
  const point = ([x, y, z]: Point) => new Vector3(side * x, y, z)
  const wrist = point(shape[0])
  const tips = shape.slice(1).map(point)
  tips.push(point(trailing))
  const elbow = new Vector3(wrist.x * 0.43, wrist.y * 0.47 + 0.07, wrist.z * 0.55 + 0.02)
  s.tube(wing, rib, [[0, 0, 0], elbow.toArray(), wrist.toArray()], [0.093, 0.070, 0.042], 'hide')
  for (const [i, tip] of tips.entries()) {
    const bend = wrist.clone().lerp(tip, 0.52).add(new Vector3(side * 0.021, 0.048, 0.044))
    s.tube(wing, rib, [wrist.toArray(), bend.toArray(), tip.toArray()], [0.041, 0.027, 0.005], 'hide')
    if (i === tips.length - 1) break
    const next = tips[i + 1]
    const rows = [0.025, 0.23, 0.49, 0.76, 1].map(t => [0, 0.25, 0.5, 0.75, 1].map(u => {
      const arc = Math.sin(Math.PI * u)
      return wrist.clone().lerp(tip.clone().lerp(next, u), t * (1 - 0.15 * arc))
        .add(new Vector3(side * 0.023 * arc * t, 0.047 * Math.sin(Math.PI * t), 0.069 * arc * t)).toArray()
    }))
    s.ribbon(wing, cloth, rows, finish, 0.026)
  }
  s.tube(wing, ivory, [elbow.clone().lerp(wrist, 0.77).toArray(), wrist.toArray(),
    wrist.clone().add(new Vector3(-side * 0.035, 0.12, 0.025)).toArray()], [0.035, 0.038, 0.005], 'hide')
  return wing
}

function tail(s: Sculpt, root: Group, at: Point, path: readonly Point[], radii: readonly number[], color: number): Group {
  const joint = s.joint(root, 'tail', at)
  s.tube(joint, color, path, radii, 'hide')
  return joint
}

function plates(s: Sculpt, parent: Group, color: number, pieces: readonly (readonly [y: number, z: number, width: number])[], tilt: number): void {
  for (const [y, z, width] of pieces) {
    s.relief(parent, color, [[-0.93 * width, 0.024], [0, 0.061], [0.93 * width, 0.024],
      [0.76 * width, -0.043], [0, -0.070], [-0.77 * width, -0.04]], 0.032, [0, y, z], [tilt, 0, 0], 'hide')
  }
}

function jewel(s: Sculpt, part: Group, at: Point, radius: number, stone: number, rotation?: Point): void {
  const setting = s.group(part, at, rotation)
  s.relief(setting, gold, [[0, radius * 1.18], [radius, 0], [0, -radius * 1.08], [-radius, 0]], radius * 0.38, [0, 0, 0], undefined, 'trim')
  s.facet(setting, stone, [0, 0, radius * 0.19], [radius * 0.70, radius * 0.91, radius * 0.45], undefined, 'glow')
}

function flame(s: Sculpt, part: Group, at: Point, size: number, outer: number, core: number, tilt: Point): void {
  const fire = s.group(part, at, tilt)
  for (const [x, z, h, w] of [[0, 0, 1, 0.26], [-0.11, 0.04, 0.64, 0.12], [0.12, -0.04, 0.78, 0.11]]) {
    s.tube(fire, outer, [[x * size, 0, z * size], [(x - 0.06) * size, h * size * 0.35, z * size],
      [(x + 0.07) * size, h * size * 0.68, (z - 0.10) * size], [(x - 0.03) * size, h * size, (z - 0.16) * size]],
    [w * size * 0.45, w * size, w * size * 0.42, 0.005], 'glow')
  }
  s.ellipsoid(fire, core, [0, size * 0.25, size * 0.13], [size * 0.16, size * 0.29, size * 0.13], [-0.36, 0, 0], 'glow')
}

function broodWhelp(s: Sculpt, root: Group, size: number, beat: number, lead = false): Group {
  root.scale.setScalar(size)
  const hide = { skin: 0x674457, ridge: 0x3b2a43, belly: 0xda986a, eye: 0xffca6c }
  s.ellipsoid(root, hide.skin, [0, 0.52, -0.192], [0.265, 0.268, 0.381], [-0.34, 0, 0], 'hide')
  s.ellipsoid(root, hide.belly, [0, 0.56, 0.085], [0.206, 0.269, 0.181], undefined, 'hide')
  const head = dragonHead(s, root, [0, 0.748, 0.12], hide,
    { width: 0.239, brow: 0.208, snout: 0.266, gape: 0.29, tilt: [-0.12, beat * 0.28, 0.036] }, lead)
  horns(s, head, ivory, [[0.165, 0.097, -0.11], [0.248, 0.211, -0.19], [0.229, 0.312, -0.245]], [0.068, 0.050, 0.005])
  const shape: Wing = [[0.33, 0.332, -0.123], [0.66, 0.24, -0.159], [0.595, -0.132, -0.206], [0.31, -0.267, -0.263]]
  for (const side of sides) {
    const wing = web(s, root, side, [side * 0.173, 0.619, -0.184], shape, hide.ridge, 0xb75c5a,
      [0.11, 0.09, 0.17 + side * beat * 0.38], 'hide', [0.055, -0.188, -0.16])
    s.ellipsoid(wing, 0x884f61, [side * 0.089, 0.077, -0.051], [0.116, 0.096, 0.13], undefined, 'hide')
    leg(s, root, side, [side * 0.139, 0.399, -0.08], [side * 0.053, -0.293, 0.191 + side * beat * 0.077], 0.104, hide)
  }
  const back = tail(s, root, [0, 0.44, -0.48], [[0, 0, 0], [0.13, -0.105, -0.184], [0.297, -0.022, -0.33],
    [0.389, 0.139, -0.35]], [0.133, 0.104, 0.058, 0.012], hide.skin)
  s.facet(back, hide.ridge, [0.385, 0.129, -0.357], [0.081, 0.107, 0.049], [0.13, 0.4, -0.4], 'hide')
  jewel(s, root, [0, 0.584, 0.265], 0.096, 0xffa763, [-0.19, 0, 0])
  return head
}

export const wyrms: Record<string, Blueprint> = {
  // Prized Promo-Drake
  BG21_014: {
    height: 1.73, span: 2.10, motion: 'fly', lift: 0.17,
    build(s) {
      const { root } = s
      const hide = { skin: 0x788c6e, ridge: 0x4d6863, belly: 0xd7c794, eye: 0xffdd80 }
      s.ellipsoid(root, hide.skin, [0, 0.79, -0.206], [0.323, 0.288, 0.446], [0.19, 0, 0], 'hide')
      s.tube(root, hide.skin, [[0, 0.75, 0.013], [0, 0.98, 0.21], [0, 1.25, 0.23], [0, 1.37, 0.41]], [0.259, 0.219, 0.147, 0.138], 'hide')
      plates(s, root, hide.belly, [[0.86, 0.29, 0.199], [1, 0.397, 0.19], [1.13, 0.405, 0.153], [1.26, 0.407, 0.113]], -0.31)
      const head = dragonHead(s, root, [0, 1.38, 0.345], hide, { width: 0.239, brow: 0.193, snout: 0.315, gape: 0.26, tilt: [-0.15, -0.13, 0.12] })
      horns(s, head, ivory, [[0.151, 0.089, -0.08], [0.254, 0.18, -0.172], [0.277, 0.337, -0.23]], [0.069, 0.046, 0.006])
      const shape: Wing = [[0.43, 0.453, -0.17], [0.811, 0.46, -0.38], [0.74, -0.189, -0.54], [0.422, -0.257, -0.57]]
      for (const side of sides) {
        const wing = web(s, root, side, [side * 0.208, 0.89, -0.16], shape, hide.ridge, 0x9c7096, [0.11, 0.18, 0.02])
        s.tube(wing, gold, [[side * 0.03, 0.029, -0.004], [side * 0.234, 0.286, -0.085], [side * 0.43, 0.43, -0.144]], [0.031, 0.028, 0.011], 'trim')
        leg(s, root, side, [side * 0.186, 0.737, 0.183], [side * 0.059, -0.377, 0.125], 0.11, hide)
        leg(s, root, side, [side * 0.21, 0.696, -0.397], [side * 0.033, -0.43, -0.062 + side * 0.09], 0.127, hide)
      }
      const back = tail(s, root, [0, 0.728, -0.546], [[0, 0, 0], [0.07, -0.182, -0.246], [0.249, -0.25, -0.518], [0.474, -0.147, -0.595]], [0.173, 0.117, 0.065, 0.009], hide.skin)
      s.facet(back, hide.ridge, [0.473, -0.139, -0.592], [0.096, 0.104, 0.049], [0.2, 0.15, -0.78], 'hide')
      const ribbon = s.joint(root, 'crest', [0, 1.00, 0.423], 0, [-0.18, 0, -0.09])
      for (const side of sides) s.relief(ribbon, 0x613fa2, [[-0.062, 0], [0.065, 0], [0.10, -0.38], [0.029, -0.32], [-0.032, -0.405]], 0.026,
        [side * 0.076, 0, 0.028], [0, 0, side * -0.33], 'cloth')
      s.disc(ribbon, gold, [0, 0.036, 0.065], [0.153, 0.149, 0.071], [Math.PI / 2, 0, 0], 'trim')
      jewel(s, ribbon, [0, 0.036, 0.109], 0.089, 0xc6a6ff)
    },
  },

  // Tarecgosa
  BG21_015: {
    height: 1.94, span: 2.28, motion: 'fly', lift: 0.21,
    build(s) {
      const { root } = s
      const hide = { skin: 0x407bb9, ridge: 0x314e87, belly: 0x9bc6e4, eye: 0xc6f5ff }
      s.ellipsoid(root, hide.skin, [-0.096, 0.769, -0.163], [0.334, 0.343, 0.482], [0.35, 0, -0.12], 'hide')
      s.tube(root, hide.skin, [[-0.114, 0.751, 0.029], [-0.201, 1.02, 0.188], [-0.143, 1.308, 0.149],
        [0.057, 1.578, 0.256], [0.171, 1.696, 0.43]], [0.275, 0.221, 0.169, 0.139, 0.119], 'hide')
      for (const [i, [x, y, z, w]] of [[-0.166, 0.844, 0.205, 0.224], [-0.186, 1.014, 0.362, 0.182], [-0.17, 1.171, 0.356, 0.154],
        [-0.109, 1.325, 0.328, 0.126], [-0.009, 1.46, 0.342, 0.101]].entries()) {
        s.ellipsoid(root, hide.belly, [x, y, z], [w, 0.076, 0.053], [-0.22 + i * 0.12, 0.17, i * -0.11], 'hide')
      }
      const head = dragonHead(s, root, [0.172, 1.669, 0.365], hide, { width: 0.229, brow: 0.173, snout: 0.378, gape: 0.14, tilt: [0.04, 0.34, -0.064] })
      horns(s, head, ivory, [[0.133, 0.071, -0.123], [0.24, 0.183, -0.23], [0.274, 0.318, -0.335], [0.234, 0.458, -0.431]], [0.066, 0.057, 0.035, 0.004])
      jewel(s, head, [0, 0.155, 0.224], 0.106, 0x83e0ff, [-0.45, 0, 0])
      const shape: Wing = [[0.486, 0.36, -0.272], [0.969, 0.224, -0.523], [0.805, -0.217, -0.61],
        [0.556, -0.355, -0.552], [0.311, -0.299, -0.45]]
      for (const side of sides) {
        const wing = web(s, root, side, [side * 0.218 - 0.069, 0.978, -0.222], shape, hide.ridge, 0x77a7d8, [0.22 + side * 0.04, 0.31, -0.12 + side * 0.16])
        for (const [x, y, z, angle] of [[0.336, 0.206, -0.144, 0.51], [0.585, 0.248, -0.295, 0.72], [0.591, 0.033, -0.37, -0.14]]) {
          s.facet(wing, 0x9cddf8, [side * x, y, z], [0.039, 0.101, 0.022], [0.22, side * 0.25, -side * angle], 'glow')
        }
        leg(s, root, side, [side * 0.19 - 0.075, 0.722, 0.144], [side * 0.064, -0.34 + side * 0.066, 0.351], 0.121, hide)
        leg(s, root, side, [side * 0.179 - 0.065, 0.638, -0.394], [side * 0.061, -0.309, 0.034], 0.133, hide)
      }
      const back = tail(s, root, [-0.12, 0.758, -0.535], [[0, 0, 0], [0.202, -0.142, -0.230], [0.49, -0.047, -0.41],
        [0.654, 0.268, -0.437], [0.562, 0.532, -0.348]], [0.179, 0.124, 0.096, 0.059, 0.013], hide.skin)
      s.relief(back, hide.ridge, [[-0.1, 0], [0.056, -0.037], [0.135, 0.075], [0.026, 0.083], [-0.065, 0.232], [-0.121, 0.111]],
        0.069, [0.568, 0.502, -0.347], [-0.1, 0, 0.4], 'hide')
      const rune = s.joint(root, 'orbit', [0.29, 0.77, -0.24], -1, [-1.22, 0, 0.22])
      s.torus(rune, 0xb1d6e7, [0, 0, 0], 0.257, 0.021, undefined, 'trim')
      for (const a of [0, 2.09, 4.19]) s.facet(rune, 0x77cfff, [Math.sin(a) * 0.257, Math.cos(a) * 0.257, 0.018], [0.039, 0.071, 0.045], [0, 0, -a], 'glow')
    },
  },

  // Evolving Chromawing
  BG21_027: {
    height: 1.37, span: 1.86, motion: 'bound',
    build(s) {
      const { root } = s
      const hide = { skin: 0x785590, ridge: 0x534366, belly: 0xca93a7, eye: 0xffaf7c }
      s.ellipsoid(root, hide.skin, [0, 0.49, -0.205], [0.319, 0.279, 0.408], [-0.13, 0, 0], 'hide')
      s.ellipsoid(root, hide.belly, [0, 0.503, 0.142], [0.261, 0.238, 0.192], [0.17, 0, 0], 'hide')
      const head = dragonHead(s, root, [0, 0.737, 0.202], hide, { width: 0.259, brow: 0.228, snout: 0.256, gape: 0.28, tilt: [-0.17, -0.14, 0.09] })
      const shape: Wing = [[0.266, 0.37, -0.08], [0.54, 0.41, -0.19], [0.477, 0.016, -0.32], [0.255, -0.188, -0.35]]
      for (const side of sides) {
        web(s, root, side, [side * 0.195, 0.646, -0.186], shape, hide.ridge, side === 1 ? 0xe08951 : 0x56ad9e, [0.17, 0.28, -0.23 + side * 0.22])
        leg(s, root, side, [side * 0.187, 0.43, 0.168], [side * 0.063, -0.34 + (side > 0 ? 0.13 : 0), 0.229], 0.129, hide)
        leg(s, root, side, [side * 0.213, 0.431, -0.33], [side * 0.098, -0.337, -0.149 + side * 0.081], 0.144, hide)
        s.facet(head, side > 0 ? 0xec9b54 : 0x6cd1a5, [side * 0.189, 0.237, -0.099], [0.086, 0.223 - side * 0.05, 0.083], [-0.39, side * 0.24, -side * 0.32], 'hide')
      }
      const back = tail(s, root, [0, 0.435, -0.504], [[0, 0, 0], [-0.106, -0.08, -0.205], [-0.322, 0.017, -0.383],
        [-0.461, 0.255, -0.411], [-0.398, 0.421, -0.347]], [0.151, 0.112, 0.077, 0.045, 0.007], hide.skin)
      for (const [x, y, z, color] of [[-0.16, 0.054, -0.282, 0x68bcb4], [-0.33, 0.148, -0.363, 0xd688b7], [-0.439, 0.325, -0.413, 0xf0ad61]]) {
        s.facet(back, color, [x, y, z], [0.073, 0.118, 0.067], [0.25, -0.2, 0.47], 'hide')
      }
      jewel(s, head, [0, 0.195, 0.144], 0.098, 0xeb9adb, [-0.56, 0, 0])
    },
  },

  // Atramedes
  BG23_362: {
    height: 1.86, span: 2.30, motion: 'prowl',
    build(s) {
      const { root } = s
      const hide = { skin: 0x4e414f, ridge: 0x272936, belly: 0x92746a, eye: 0xfe844c }
      s.ellipsoid(root, hide.skin, [0, 0.819, -0.28], [0.405, 0.383, 0.519], [-0.37, 0, 0], 'hide')
      s.tube(root, hide.skin, [[0, 0.92, 0.06], [0, 1.13, 0.307], [-0.066, 1.083, 0.53]], [0.298, 0.22, 0.17], 'hide')
      plates(s, root, hide.belly, [[0.816, 0.40, 0.22], [0.958, 0.468, 0.168], [1.099, 0.477, 0.141]], -0.30)
      const head = dragonHead(s, root, [-0.066, 1.09, 0.481], hide, { width: 0.287, brow: 0.186, snout: 0.413, gape: 0.46, tilt: [0.18, -0.22, 0.074] })
      horns(s, head, 0xbca184, [[0.187, 0.066, -0.084], [0.324, 0.149, -0.176], [0.478, 0.238, -0.23],
        [0.507, 0.372, -0.279]], [0.10, 0.083, 0.046, 0.004])
      const blindfold = [[-0.37, 0.069], [-0.224, 0.136], [0, 0.083], [0.224, 0.136], [0.37, 0.069],
        [0.298, -0.053], [0.126, -0.046], [0, -0.072], [-0.126, -0.046], [-0.298, -0.053]] as const
      s.relief(head, 0x373c4d, blindfold, 0.112, [0, 0.099, 0.272], [-0.19, 0, 0], 'metal')
      s.tube(head, gold, [[-0.331, 0.144, 0.311], [-0.188, 0.207, 0.335], [0, 0.162, 0.387], [0.198, 0.209, 0.335], [0.333, 0.132, 0.313]], [0.016, 0.028, 0.028, 0.028, 0.014], 'trim')
      jewel(s, head, [0, 0.106, 0.358], 0.063, 0xfc9153)
      const shape: Wing = [[0.429, 0.66, -0.136], [0.813, 0.686, -0.355], [0.757, 0.146, -0.58],
        [0.476, -0.193, -0.542], [0.254, -0.27, -0.48]]
      for (const side of sides) {
        web(s, root, side, [side * 0.254, 1.058, -0.20], shape, hide.ridge, 0x93504d, [0.21, 0.32, 0.09 + side * 0.08])
        leg(s, root, side, [side * 0.27, 0.675, 0.216], [side * 0.112, -0.547, 0.272 + side * 0.142], 0.189, hide)
        leg(s, root, side, [side * 0.251, 0.649, -0.438], [side * 0.119, -0.52, -0.148], 0.2, hide)
      }
      tail(s, root, [0, 0.721, -0.64], [[0, 0, 0], [0.164, -0.186, -0.239], [0.413, -0.16, -0.403], [0.701, 0.069, -0.37]], [0.212, 0.144, 0.082, 0.008], hide.skin)
      const echo = s.joint(head, 'crest', [0, 0.20, 0.332])
      for (const [i, radius] of [0.26, 0.36].entries()) {
        const arc = Array.from({ length: 11 }, (_, j): Point => {
          const angle = 0.24 + j * 0.269
          return [Math.cos(angle) * radius, Math.sin(angle) * radius, i * 0.065]
        })
        s.tube(echo, i === 0 ? 0xffa560 : 0xc97958, arc, 0.018, i === 0 ? 'glow' : 'trim')
      }
    },
  },

  // Nether Drake
  BG24_003: {
    height: 1.52, span: 2.16, motion: 'fly', lift: 0.34,
    build(s) {
      const { root } = s
      const hide = { skin: 0x4b3e76, ridge: 0x5d77b3, belly: 0x8379c2, eye: 0x87e6fc }
      const aura = 0x67b6ee
      s.ellipsoid(root, hide.skin, [0, 0.80, -0.22], [0.24, 0.223, 0.466], [-0.16, 0, 0], 'hide')
      s.tube(root, hide.skin, [[0, 0.768, 0.087], [0.032, 1.005, 0.233], [0.114, 1.179, 0.455]], [0.195, 0.142, 0.105], 'hide')
      s.tube(root, hide.belly, [[0.007, 0.736, 0.174], [0.021, 0.901, 0.34], [0.091, 1.11, 0.472]], [0.106, 0.09, 0.053], 'hide')
      const head = dragonHead(s, root, [0.131, 1.163, 0.423], hide, { width: 0.176, brow: 0.141, snout: 0.35, gape: 0.19, tilt: [-0.01, 0.18, 0.065] })
      horns(s, head, hide.ridge, [[0.126, 0.066, -0.057], [0.259, 0.143, -0.204], [0.367, 0.19, -0.396]], [0.065, 0.043, 0.005])
      const shape: Wing = [[0.51, 0.31, -0.28], [0.959, 0.43, -0.60], [0.807, 0.086, -0.688], [0.570, -0.26, -0.60]]
      for (const side of sides) {
        const wing = web(s, root, side, [side * 0.165, 0.883, -0.194], shape, hide.ridge, 0x846bc0, [0.36, 0.11, -0.14 + side * 0.17])
        s.tube(wing, aura, [[side * 0.206, 0.114, -0.107], [side * 0.513, 0.323, -0.262], [side * 0.736, 0.357, -0.419],
          [side * 0.953, 0.43, -0.595]], [0.014, 0.028, 0.019, 0.004], 'glow')
        leg(s, root, side, [side * 0.155, 0.655, -0.36], [side * 0.053, -0.219, 0.175], 0.09, hide)
      }
      const back = tail(s, root, [0, 0.79, -0.565], [[0, 0, 0], [-0.19, -0.069, -0.19], [-0.391, 0.012, -0.325],
        [-0.547, 0.219, -0.294], [-0.613, 0.404, -0.14]], [0.136, 0.102, 0.070, 0.047, 0.012], hide.skin)
      for (const [x, y, z, a] of [[-0.191, 0.03, -0.201, 0.47], [-0.386, 0.11, -0.325, 0.27], [-0.538, 0.286, -0.291, 0.16],
        [-0.611, 0.45, -0.14, -0.25]]) {
        s.facet(back, aura, [x, y, z], [0.045, 0.113, 0.05], [-0.37, 0, a], 'glow')
      }
      jewel(s, head, [0, 0.118, 0.205], 0.072, 0x83dbfc, [-0.47, 0, 0])
    },
  },

  // Dozy Whelp
  BG24_300: {
    height: 1.07, span: 1.56, motion: 'plant',
    build(s) {
      const { root } = s
      const hide = { skin: 0x7b749c, ridge: 0x67577b, belly: 0xd4ada9, eye: 0xf7bc8a }
      const cushion = 0x4e727e
      s.ellipsoid(root, cushion, [0, 0.144, -0.038], [0.558, 0.137, 0.511], [0, -0.24, 0], 'cloth')
      s.torus(root, 0xb59765, [0, 0.14, -0.038], 0.485, 0.028, [-Math.PI / 2, 0, 0], 'trim')
      s.ellipsoid(root, hide.skin, [0.086, 0.473, -0.206], [0.409, 0.267, 0.345], [0.08, -0.18, 0.09], 'hide')
      const back = tail(s, root, [0.279, 0.493, -0.413], [[0, 0, 0], [0.19, -0.139, 0.104], [0.238, -0.188, 0.375],
        [0.115, -0.183, 0.583], [-0.17, -0.111, 0.691]], [0.148, 0.123, 0.092, 0.057, 0.010], hide.skin)
      s.facet(back, hide.ridge, [-0.148, -0.082, 0.689], [0.09, 0.056, 0.057], [0, 0.23, 0.24], 'hide')
      const head = s.joint(root, 'head', [-0.167, 0.427, 0.136], -1, [0.12, -0.32, 0.25])
      s.ellipsoid(head, hide.skin, [0, 0.068, 0.062], [0.293, 0.249, 0.267], undefined, 'hide')
      s.ellipsoid(head, hide.belly, [0, -0.007, 0.246], [0.197, 0.121, 0.178], [0.14, 0, 0], 'hide')
      horns(s, head, ivory, [[0.143, 0.173, -0.052], [0.224, 0.276, -0.142], [0.20, 0.349, -0.217]], [0.074, 0.051, 0.007])
      const folded: Wing = [[0.23, 0.15, -0.18], [0.262, -0.022, -0.39], [0.146, -0.14, -0.47]]
      for (const side of sides) {
        web(s, root, side, [side * 0.242 + 0.079, 0.60, -0.141], folded, hide.ridge, 0x9e83a8, [0.14, -0.32, 0.3])
        const paw = s.joint(root, 'leg', [side * 0.142 - 0.043, 0.411, 0.095], side, [0.14, side * -0.18, 0])
        claw(s, paw, hide.ridge, [0, -0.119, 0.181], 0.10)
        s.tube(head, 0x4f3a58, [[side * 0.104, 0.121, 0.285], [side * 0.177, 0.109, 0.259], [side * 0.232, 0.138, 0.207]], [0.008, 0.019, 0.009], 'hide')
        s.ellipsoid(head, dusk, [side * 0.07, 0.025, 0.406], [0.025, 0.014, 0.011], [0, side * 0.46, 0])
      }
      for (const [x, y, size] of [[-0.064, 0.459, 0.063], [-0.128, 0.586, 0.042]]) {
        s.ellipsoid(head, 0xa2cbd9, [x, y, 0.305], [size, size, size * 0.74], undefined, 'hide')
        s.facet(head, 0xc9ebee, [x - size * 0.29, y + size * 0.28, 0.355], [size * 0.27, size * 0.32, 0.008])
      }
    },
  },

  // Amber Guardian
  BG24_500: {
    height: 1.73, span: 1.98, motion: 'stalk',
    build(s) {
      const { root } = s
      const hide = { skin: 0x94734b, ridge: 0x695941, belly: 0xcab884, eye: 0xffd976 }
      const amber = 0xe79b41
      s.ellipsoid(root, hide.skin, [0, 0.796, -0.19], [0.409, 0.33, 0.479], [0.21, 0, 0], 'hide')
      s.tube(root, hide.skin, [[0, 0.779, 0.02], [0, 1.056, 0.262], [0, 1.291, 0.44]], [0.288, 0.222, 0.169], 'hide')
      plates(s, root, hide.belly, [[0.841, 0.30, 0.235], [0.983, 0.434, 0.193], [1.104, 0.464, 0.151]], -0.48)
      const head = dragonHead(s, root, [0, 1.262, 0.401], hide, { width: 0.265, brow: 0.204, snout: 0.342, gape: 0.16, tilt: [0.10, -0.12, 0.016] })
      horns(s, head, amber, [[0.17, 0.092, -0.078], [0.285, 0.271, -0.141], [0.239, 0.448, -0.219]], [0.092, 0.071, 0.006], 'metal')
      jewel(s, head, [0, 0.165, 0.207], 0.101, 0xffce69, [-0.37, 0, 0])
      const shape: Wing = [[0.328, 0.38, -0.12], [0.577, 0.312, -0.34], [0.489, -0.091, -0.46], [0.247, -0.206, -0.46]]
      for (const side of sides) {
        web(s, root, side, [side * 0.285, 0.948, -0.27], shape, hide.ridge, 0xb97543, [0.14, 0.36, 0.19])
        const fore = leg(s, root, side, [side * 0.273, 0.669, 0.246], [side * 0.12, -0.553, 0.159 + side * 0.075], 0.171, hide)
        leg(s, root, side, [side * 0.25, 0.609, -0.393], [side * 0.095, -0.491, -0.116], 0.177, hide)
        s.facet(fore, amber, [side * 0.082, -0.26, 0.155], [0.122, 0.153, 0.061], [-0.19, side * 0.42, side * 0.25], 'metal')
        const shield = s.group(root, [side * 0.36, 0.965, 0.17], [-0.9, side * 0.56, side * -0.31])
        const plate = [[0, 0.285], [0.19, 0.12], [0.17, -0.15], [0, -0.244], [-0.17, -0.15], [-0.19, 0.12]] as const
        s.relief(shield, gold, plate, 0.138, [0, 0, 0], undefined, 'trim')
        s.facet(shield, amber, [0, 0.024, 0.106], [0.159, 0.211, 0.13], undefined, 'metal')
        s.facet(shield, 0xffde87, [0, 0.035, 0.192], [0.068, 0.096, 0.058], undefined, 'glow')
      }
      const back = tail(s, root, [0, 0.713, -0.536], [[0, 0, 0], [0.083, -0.196, -0.231], [0.319, -0.153, -0.417], [0.528, 0.048, -0.439]],
        [0.18, 0.12, 0.069, 0.014], hide.skin)
      s.facet(back, amber, [0.528, 0.044, -0.442], [0.106, 0.16, 0.087], [0.13, 0.31, -0.57], 'metal')
      const aura = s.joint(root, 'orbit', [0, 1.062, 0.437], -1, [-0.21, 0.05, 0.12])
      for (const side of sides) s.tube(aura, gold, [[side * 0.161, -0.314, 0], [side * 0.337, -0.225, 0], [side * 0.386, -0.013, 0],
        [side * 0.331, 0.148, 0]], [0.007, 0.027, 0.026, 0.006], 'trim')
    },
  },

  // Blazing Skyfin
  BG25_040: {
    height: 1.37, span: 1.94, motion: 'fly', lift: 0.27,
    build(s) {
      const { root } = s
      const orange = 0xe07f4a
      const ruby = 0xc6473e
      const blue = 0x548c9d
      s.ellipsoid(root, orange, [0, 0.73, -0.164], [0.326, 0.337, 0.436], [-0.27, 0, -0.08], 'hide')
      s.ellipsoid(root, 0xe4ba74, [0, 0.645, 0.075], [0.265, 0.282, 0.260], [0.12, 0, 0], 'hide')
      const head = s.joint(root, 'head', [0, 0.837, 0.163], 0, [-0.126, -0.19, 0.09])
      s.ellipsoid(head, orange, [0, 0.084, 0.088], [0.33, 0.265, 0.275], undefined, 'hide')
      s.ellipsoid(head, ruby, [0, -0.006, 0.28], [0.257, 0.103, 0.181], [-0.13, 0, 0], 'hide')
      const jaw = s.joint(head, 'jaw', [0, -0.063, 0.142], 0, [0.25, 0, 0])
      s.ellipsoid(jaw, dusk, [0, -0.01, 0.144], [0.224, 0.055, 0.173])
      s.ellipsoid(jaw, 0xd6ac70, [0, -0.051, 0.141], [0.231, 0.051, 0.187], undefined, 'hide')
      const wingProfile: Wing = [[0.39, 0.284, -0.2], [0.778, 0.323, -0.39], [0.64, 0.052, -0.51], [0.427, -0.195, -0.43]]
      for (const side of sides) {
        const eye = s.group(head, [side * 0.221, 0.132, 0.262], [-0.17, side * 0.60, -side * 0.14])
        s.ellipsoid(eye, 0x744d4e, [0, 0, 0], [0.132, 0.141, 0.076], undefined, 'hide')
        s.ellipsoid(eye, 0xfadd75, [0, 0, 0.067], [0.105, 0.109, 0.047])
        s.ellipsoid(eye, dusk, [0.013, -0.007, 0.101], [0.056, 0.078, 0.021])
        s.facet(eye, 0xfff4c9, [-0.009, 0.028, 0.119], [0.026, 0.031, 0.011])
        for (const [k, x] of [0.112, 0.179, 0.223].entries()) {
          s.tube(head, ivory, [[side * x, -0.055, 0.419 - k * 0.034], [side * x, -0.115, 0.43 - k * 0.036]], [0.025, 0.004])
        }
        web(s, root, side, [side * 0.219, 0.774, -0.12], wingProfile, blue, 0xe0a657, [0.34, 0.16, -0.39 + side * 0.13])
        const foot = s.joint(root, 'leg', [side * 0.118, 0.502, 0.025], side)
        s.tube(foot, ruby, [[0, 0, 0], [side * 0.084, -0.117, -0.066], [side * 0.149, -0.148, 0.017]], [0.089, 0.061, 0.043], 'hide')
        claw(s, foot, orange, [side * 0.15, -0.145, 0.041], 0.071)
      }
      const back = tail(s, root, [0, 0.67, -0.485], [[0, 0, 0], [0.09, -0.037, -0.23], [0.273, 0.037, -0.43]], [0.150, 0.110, 0.035], orange)
      s.relief(back, blue, [[0, 0], [0.14, 0.28], [0.369, 0.426], [0.269, 0.057], [0.348, -0.231], [0.101, -0.177]],
        0.068, [0.238, 0.037, -0.386], [0, Math.PI / 2, 0.19], 'hide')
      const crest = s.joint(head, 'crest', [0, 0.239, -0.049])
      s.relief(crest, ruby, [[-0.172, 0], [-0.39, 0.346], [-0.161, 0.249], [-0.074, 0.393], [0.01, 0.207], [0.101, 0.11], [0.112, 0]],
        0.051, [0, 0, 0], [0, -Math.PI / 2, 0], 'hide')
      jewel(s, head, [0, 0.231, 0.282], 0.092, 0xffb64f, [-0.52, 0, 0])
    },
  },

  // Cyborg Drake
  BG25_043: {
    height: 1.73, span: 2.21, motion: 'fly', lift: 0.15,
    build(s) {
      const { root } = s
      const hide = { skin: 0x357b80, ridge: 0x3f515e, belly: 0x9eb796, eye: 0x7ffcdd }
      const iron = 0x435061
      const enamel = 0x9aa8a8
      const light = 0x79eace
      s.ellipsoid(root, hide.skin, [0, 0.78, -0.185], [0.327, 0.303, 0.456], [0.18, 0, 0], 'hide')
      s.tube(root, hide.skin, [[0, 0.812, 0.079], [0, 1.116, 0.225], [0, 1.328, 0.391]], [0.25, 0.181, 0.137], 'hide')
      plates(s, root, hide.belly, [[0.855, 0.299, 0.185], [1.001, 0.354, 0.156], [1.139, 0.391, 0.111]], -0.41)
      const head = dragonHead(s, root, [0, 1.331, 0.366], hide, { width: 0.239, brow: 0.178, snout: 0.347, gape: 0.22, tilt: [-0.08, -0.13, 0.034] })
      s.tube(head, ivory, [[-0.151, 0.089, -0.082], [-0.242, 0.228, -0.174], [-0.263, 0.375, -0.257]], [0.076, 0.049, 0.007])
      s.bevel(head, iron, [0.159, 0.075, 0.109], [0.234, 0.255, 0.304], [-0.21, 0.39, -0.14], 'metal')
      s.torus(head, gold, [0.222, 0.077, 0.267], 0.103, 0.023, [-0.18, 0.63, 0], 'trim')
      s.ellipsoid(head, light, [0.236, 0.073, 0.277], [0.072, 0.068, 0.031], [-0.18, 0.63, 0], 'glow')
      s.tube(head, enamel, [[0.162, 0.155, -0.04], [0.27, 0.245, -0.152], [0.302, 0.438, -0.21]], [0.085, 0.061, 0.013], 'metal')
      const shape: Wing = [[0.36, 0.403, -0.14], [0.799, 0.347, -0.33], [0.684, -0.127, -0.50], [0.393, -0.283, -0.43]]
      web(s, root, -1, [-0.211, 0.899, -0.156], shape, hide.ridge, 0x759b9b, [0.16, 0.16, -0.12])
      const wing = s.joint(root, 'wing', [0.225, 0.914, -0.162], 1, [0.21, 0.16, 0.14])
      s.tube(wing, iron, [[0, 0, 0], [0.194, 0.311, -0.081], [0.443, 0.447, -0.193]], [0.121, 0.083, 0.078], 'metal')
      s.ellipsoid(wing, gold, [0.438, 0.433, -0.159], [0.112, 0.112, 0.071], undefined, 'trim')
      for (const [i, [x, y, z, angle]] of [[0.603, 0.341, -0.179, 0.35], [0.518, 0.169, -0.261, -0.06], [0.366, 0.021, -0.311, -0.32]].entries()) {
        const blade = s.group(wing, [x, y, z], [0.23, -0.22, angle])
        s.relief(blade, enamel, [[-0.205, 0.097], [0.31 - i * 0.042, 0.105], [0.259, -0.052], [0.093, -0.096], [-0.21, -0.052]],
          0.069, [0, 0, 0], undefined, 'metal')
        s.bevel(blade, light, [0.024, 0.039, 0.047], [0.29 - i * 0.03, 0.031, 0.016], undefined, 'glow')
      }
      for (const side of sides) {
        const fore = leg(s, root, side, [side * 0.202, 0.701, 0.178], [side * 0.083, -0.434, 0.186], 0.127, hide)
        leg(s, root, side, [side * 0.207, 0.67, -0.383], [side * 0.047, -0.421, 0.059], 0.145, hide)
        if (side > 0) {
          s.bevel(fore, iron, [0.053, -0.226, 0.147], [0.183, 0.254, 0.112], [-0.42, 0, 0.14], 'metal')
          s.bevel(fore, gold, [0.067, -0.237, 0.22], [0.103, 0.089, 0.023], [-0.42, 0, 0.14], 'trim')
        }
      }
      const back = tail(s, root, [0, 0.73, -0.539], [[0, 0, 0], [-0.132, -0.139, -0.212], [-0.37, -0.077, -0.419],
        [-0.573, 0.15, -0.423]], [0.171, 0.114, 0.079, 0.011], hide.skin)
      for (const [x, y, z, r] of [[-0.109, -0.123, -0.165, 0.123], [-0.243, -0.126, -0.337, 0.093], [-0.398, -0.057, -0.418, 0.070]]) {
        s.torus(back, iron, [x, y, z], r, 0.027, [-0.28, 0.57, 0.11], 'metal')
      }
      s.facet(back, light, [-0.562, 0.142, -0.423], [0.062, 0.13, 0.055], [0, 0, 0.69], 'glow')
    },
  },

  // General Drakkisath
  BG25_309: {
    height: 1.96, span: 2.00, motion: 'stride',
    build(s) {
      const { root } = s
      const hide = { skin: 0x684345, ridge: 0x482c3a, belly: 0xb4785b, eye: 0xff8f4a }
      const armor = 0x454050
      const carmine = 0xa04540
      s.ellipsoid(root, hide.skin, [0, 0.777, -0.214], [0.349, 0.319, 0.485], [0.13, 0, 0], 'hide')
      s.ellipsoid(root, hide.skin, [0, 1.10, 0.15], [0.291, 0.415, 0.266], [0.28, 0, 0], 'hide')
      s.relief(root, armor, [[-0.317, 0.18], [-0.236, 0.30], [0.235, 0.30], [0.318, 0.18], [0.239, -0.09], [0, -0.242], [-0.239, -0.091]],
        0.158, [0, 1.206, 0.352], [-0.16, 0, 0], 'metal')
      s.relief(root, carmine, [[-0.128, 0.056], [0.129, 0.058], [0.172, -0.257], [0.046, -0.353], [-0.154, -0.27]],
        0.045, [0, 0.961, 0.41], [-0.16, 0, 0.08], 'cloth')
      jewel(s, root, [0, 1.24, 0.452], 0.121, 0xff7750)
      const head = dragonHead(s, root, [0, 1.551, 0.269], hide,
        { width: 0.235, brow: 0.183, snout: 0.376, gape: 0.33, tilt: [0.02, -0.21, 0.08] }, false)
      horns(s, head, 0x3c3741, [[0.16, 0.10, -0.107], [0.274, 0.199, -0.232], [0.33, 0.362, -0.241], [0.304, 0.473, -0.231]],
        [0.077, 0.066, 0.037, 0.006], 'metal')
      for (const [i, rx] of [0.22, 0.196].entries()) {
        s.relief(head, carmine, [[-rx, 0], [-rx * 0.55, 0.107], [0, 0.153], [rx * 0.55, 0.107], [rx, 0], [0, 0.032]],
          0.051, [0, 0.115 + i * 0.055, 0.17 - i * 0.11], [-0.31, 0, 0], 'metal')
      }
      for (const side of sides) {
        const rear = leg(s, root, side, [side * 0.267, 0.642, -0.436], [side * 0.067, -0.531, -0.09], 0.156, hide)
        leg(s, root, side, [side * 0.231, 0.655, 0.195], [side * 0.085, -0.544, 0.192 + side * 0.111], 0.153, hide)
        s.bevel(rear, armor, [side * 0.049, -0.318, 0.027], [0.249, 0.249, 0.128], [0.19, side * 0.29, 0.12], 'metal')
        const arm = s.joint(root, 'arm', [side * 0.287, 1.329, 0.211], side, [-0.085, side * 0.075, side * 0.10])
        s.tube(arm, hide.skin, [[0, 0, 0], [side * 0.147, -0.243, -0.082], [side * 0.226, -0.258 + side * 0.11, 0.268]], [0.142, 0.107, 0.081], 'hide')
        s.bevel(arm, armor, [side * 0.075, 0.067, -0.019], [0.361, 0.18, 0.313], [0.13, 0, -side * 0.33], 'metal')
        s.facet(arm, gold, [side * 0.205, 0.167, -0.021], [0.079, 0.136, 0.098], [0.12, 0, side * -0.55], 'trim')
        s.ellipsoid(arm, hide.ridge, [side * 0.225, -0.254 + side * 0.11, 0.281], [0.109, 0.077, 0.101], undefined, 'hide')
        if (side > 0) {
          const glaive = s.group(arm, [0.229, -0.154, 0.293], [-0.23, -0.32, -0.33])
          s.tube(glaive, 0x6a4d45, [[0, -0.74, 0], [0, 0.587, 0]], 0.041, 'matte')
          s.relief(glaive, gold, [[0.01, -0.124], [0.14, -0.031], [0.267, 0.18], [0.176, 0.367], [0.032, 0.53],
            [0.08, 0.272], [-0.095, 0.126], [-0.142, -0.063]], 0.079, [0, 0.543, 0], undefined, 'trim')
          s.relief(glaive, 0xd15f41, [[0, -0.081], [0.118, 0.012], [0.207, 0.187], [0.15, 0.309], [0.114, 0.195], [-0.049, 0.086], [-0.083, -0.045]],
            0.027, [0, 0.543, 0.05], undefined, 'metal')
          s.socket(glaive, 'impact', [0.113, 0.754, 0.052])
        } else {
          for (const x of [-0.287, -0.222, -0.16]) s.tube(arm, ivory, [[x, -0.366, 0.296], [x - 0.019, -0.427, 0.359]], [0.032, 0.005])
        }
      }
      const back = tail(s, root, [0, 0.772, -0.58], [[0, 0, 0], [-0.117, -0.148, -0.22], [-0.379, -0.137, -0.413], [-0.597, 0.019, -0.412]],
        [0.191, 0.145, 0.081, 0.012], hide.skin)
      for (const [x, y, z] of [[-0.12, -0.017, -0.21], [-0.262, -0.027, -0.337], [-0.425, -0.014, -0.437]]) s.facet(back, armor, [x, y, z], [0.067, 0.119, 0.085], [0.5, 0.21, 0.35], 'metal')
    },
  },

  // Whelp Swarm
  BG22_HERO_305_Buddy: {
    height: 1.54, span: 2.12, motion: 'fly', lift: 0.17,
    build(s) {
      const lead = s.group(s.root, [0.021, 0.035, 0.25], [-0.045, -0.093, 0.065])
      broodWhelp(s, lead, 1.03, 0.22, true)
      broodWhelp(s, s.group(s.root, [-0.57, 0.51, -0.28], [-0.09, 0.18, 0.19]), 0.64, -0.53)
      broodWhelp(s, s.group(s.root, [0.57, 0.54, -0.41], [0.10, -0.27, -0.23]), 0.63, 0.67)
    },
  },

  // Drip of the Candle Dragon
  BG23_HERO_305_Buddy: {
    height: 1.62, span: 1.82, motion: 'hover', lift: 0.14,
    build(s) {
      const { root } = s
      const wax = 0xd0a374
      const cream = 0xf2cd8e
      const hide = { skin: wax, ridge: 0x9b654e, belly: cream, eye: 0xff9e59 }
      s.lathe(root, wax, [0, 0, -0.118], [[0, 0.15], [0.12, 0.15], [0.30, 0.24], [0.365, 0.43], [0.397, 0.68],
        [0.32, 0.965], [0.234, 1.17], [0.09, 1.24], [0, 1.25]], undefined, 'hide')
      s.ellipsoid(root, cream, [0, 0.754, 0.175], [0.286, 0.443, 0.201], [-0.26, 0, 0], 'hide')
      const head = dragonHead(s, root, [0.011, 1.154, 0.268], hide, { width: 0.285, brow: 0.222, snout: 0.334, gape: 0.32, tilt: [-0.028, 0.12, -0.10] })
      horns(s, head, 0xa06b52, [[0.176, 0.102, -0.075], [0.251, 0.215, -0.119], [0.265, 0.286, -0.165]], [0.080, 0.057, 0.006])
      const wingProfile: Wing = [[0.31, 0.286, -0.095], [0.566, 0.234, -0.21], [0.443, -0.101, -0.325], [0.273, -0.249, -0.315]]
      for (const side of sides) {
        const wing = web(s, root, side, [side * 0.267, 0.864, -0.207], wingProfile, hide.ridge, 0xd99b67, [0.19, 0.25, 0.17])
        s.tube(wing, cream, [[side * 0.228, 0.213, -0.04], [side * 0.275, 0.096, -0.045], [side * 0.263, -0.073, -0.054]], [0.054, 0.043, 0.015], 'hide')
        const arm = s.joint(root, 'arm', [side * 0.245, 0.742, 0.08], side, [-0.16, side * 0.26, 0])
        s.tube(arm, wax, [[0, 0, 0], [side * 0.148, -0.193, 0.158], [side * 0.185, -0.234, 0.293]], [0.139, 0.109, 0.09], 'hide')
        claw(s, arm, cream, [side * 0.187, -0.23, 0.32], 0.088)
      }
      const back = tail(s, root, [0, 0.39, -0.392], [[0, 0, 0], [-0.164, -0.116, -0.181], [-0.398, -0.128, -0.25], [-0.505, -0.051, -0.21]],
        [0.174, 0.122, 0.06, 0.008], wax)
      s.ellipsoid(back, cream, [-0.436, -0.067, -0.225], [0.085, 0.045, 0.078], undefined, 'hide')
      const wick = s.joint(head, 'crest', [0.015, 0.217, -0.01], 0, [0.11, 0, 0.09])
      s.lathe(wick, cream, [0, 0, 0], [[0.155, 0], [0.149, 0.101], [0.137, 0.287], [0.12, 0.317], [0.08, 0.306], [0, 0.29]], undefined, 'hide')
      s.torus(wick, gold, [0, 0.042, 0], 0.153, 0.027, [-Math.PI / 2, 0, 0], 'trim')
      s.tube(wick, 0x524049, [[0, 0.297, 0], [0.019, 0.394, 0.014]], 0.028)
      flame(s, wick, [0.018, 0.374, 0.014], 0.417, 0xff9453, 0xffe5a1, [-0.16, 0, -0.17])
      for (const [x, z] of [[-0.104, 0.111], [0.106, 0.098], [0.037, 0.141]]) {
        s.tube(wick, 0xf3ce94, [[x, 0.264, z], [x * 1.16, 0.183, z * 1.2], [x * 1.20, 0.099 + x, z * 1.26]], [0.042, 0.037, 0.018], 'hide')
      }
    },
  },

  // Valithria Dreamwalker
  TB_BaconShop_HERO_53_Buddy: {
    height: 1.90, span: 2.22, motion: 'prowl',
    build(s) {
      const { root } = s
      const hide = { skin: 0x3f8264, ridge: 0x285b50, belly: 0x9eb985, eye: 0xc1f691 }
      s.ellipsoid(root, hide.skin, [0.037, 0.742, -0.24], [0.328, 0.318, 0.571], [0.18, -0.15, 0], 'hide')
      s.tube(root, hide.skin, [[0.022, 0.782, 0.093], [-0.051, 1.047, 0.265], [-0.139, 1.304, 0.442], [-0.279, 1.445, 0.507]],
        [0.266, 0.22, 0.159, 0.115], 'hide')
      s.tube(root, hide.belly, [[-0.018, 0.762, 0.26], [-0.043, 1.007, 0.436], [-0.169, 1.253, 0.511], [-0.28, 1.406, 0.567]],
        [0.168, 0.138, 0.095, 0.059], 'hide')
      const head = dragonHead(s, root, [-0.272, 1.448, 0.481], hide, { width: 0.22, brow: 0.181, snout: 0.32, gape: 0.11, tilt: [-0.14, -0.36, 0.08] })
      horns(s, head, ivory, [[0.127, 0.075, -0.107], [0.234, 0.181, -0.219], [0.276, 0.317, -0.32], [0.242, 0.377, -0.414]],
        [0.074, 0.063, 0.035, 0.006])
      const shape: Wing = [[0.38, 0.385, -0.203], [0.858, 0.361, -0.506], [0.782, 0.027, -0.734], [0.54, -0.196, -0.674], [0.30, -0.301, -0.488]]
      for (const side of sides) {
        const wing = web(s, root, side, [side * 0.226 + 0.023, 0.967, -0.185], shape, hide.ridge, 0x8ebd80, [0.28, 0.39, 0.21 + side * 0.19])
        leg(s, root, side, [side * 0.219, 0.627, 0.23], [side * 0.093, -0.537, 0.271 + side * 0.156], 0.135, hide)
        leg(s, root, side, [side * 0.206 + 0.06, 0.615, -0.524], [side * 0.057, -0.515, -0.072], 0.151, hide)
        const markings = [[0.615, 0.222, -0.334, 0.075], [0.489, 0.14, -0.391, 0.041], [0.706, 0.215, -0.438, 0.041]]
        for (const [x, y, z, r] of markings) s.facet(wing, 0xc8eea6, [side * x, y, z], [r, r * 0.62, 0.026], [-0.26, 0, -side * 0.31], 'glow')
        s.relief(head, 0x4ea071, [[0, 0.051], [side * 0.233, 0.138], [side * 0.153, 0.014],
          [side * 0.294, -0.105], [side * 0.078, -0.078], [0, -0.031]], 0.037, [side * 0.154, 0.005, -0.081], [0, side * 0.54, 0], 'hide')
      }
      const back = tail(s, root, [0.087, 0.693, -0.663], [[0, 0, 0], [0.227, -0.149, -0.187], [0.523, -0.163, -0.26],
        [0.702, 0.061, -0.14], [0.658, 0.328, 0.043]], [0.181, 0.128, 0.090, 0.048, 0.008], hide.skin)
      s.relief(back, hide.ridge, [[-0.094, -0.057], [-0.10, 0.073], [0.04, 0.263], [0.12, 0.109], [0.108, 0.018], [0.048, -0.082]],
        0.039, [0.659, 0.278, 0.041], [0.17, 0.20, -0.38], 'hide')
      jewel(s, head, [0, 0.169, 0.204], 0.090, 0xc7e891, [-0.41, 0, 0])
      const crescent = s.joint(root, 'orbit', [-0.235, 1.106, -0.045], -1, [-0.24, 0.41, -0.08])
      s.relief(crescent, gold, [[-0.081, 0.285], [-0.26, 0.156], [-0.313, -0.012], [-0.247, -0.185], [-0.071, -0.23],
        [0.094, -0.14], [-0.04, -0.146], [-0.151, -0.063], [-0.171, 0.067], [-0.137, 0.174]], 0.043, [0, 0, 0], undefined, 'trim')
    },
  },

  // Vaelastrasz
  TB_BaconShop_HERO_56_Buddy: {
    height: 1.91, span: 2.25, motion: 'fly', lift: 0.21,
    build(s) {
      const { root } = s
      const hide = { skin: 0x9e403d, ridge: 0x6c333b, belly: 0xde9360, eye: 0xffd17a }
      s.ellipsoid(root, hide.skin, [0.031, 0.827, -0.26], [0.375, 0.356, 0.527], [0.38, 0, -0.1], 'hide')
      s.tube(root, hide.skin, [[-0.033, 0.893, -0.045], [-0.107, 1.149, 0.177], [-0.133, 1.404, 0.296], [-0.086, 1.568, 0.496]],
        [0.295, 0.244, 0.18, 0.152], 'hide')
      s.tube(root, hide.belly, [[0, 0.806, 0.202], [-0.067, 1.027, 0.369], [-0.105, 1.238, 0.437], [-0.108, 1.416, 0.488]],
        [0.197, 0.182, 0.124, 0.078], 'hide')
      const head = dragonHead(s, root, [-0.095, 1.523, 0.431], hide, { width: 0.276, brow: 0.213, snout: 0.419, gape: 0.43, tilt: [-0.15, 0.14, -0.056] })
      horns(s, head, 0xe3bb8b, [[0.181, 0.125, -0.121], [0.303, 0.234, -0.199], [0.34, 0.378, -0.17], [0.301, 0.484, -0.07]], [0.096, 0.073, 0.048, 0.006])
      const shape: Wing = [[0.404, 0.65, -0.149], [0.882, 0.658, -0.418], [0.837, 0.145, -0.64], [0.565, -0.222, -0.56], [0.261, -0.315, -0.431]]
      for (const side of sides) {
        const wing = web(s, root, side, [side * 0.268, 1.032, -0.209], shape, hide.ridge, 0xc46751, [0.23, 0.12, 0.17 + side * 0.11])
        s.tube(wing, 0xdf985d, [[side * 0.052, 0.078, 0.038], [side * 0.219, 0.418, -0.06], [side * 0.409, 0.644, -0.11]],
          [0.024, 0.026, 0.01], 'trim')
        leg(s, root, side, [side * 0.206, 0.727, 0.146], [side * 0.138, -0.387, 0.327 + side * 0.076], 0.135, hide)
        leg(s, root, side, [side * 0.226, 0.614, -0.424], [side * 0.077, -0.306, -0.064], 0.153, hide)
      }
      const back = tail(s, root, [0.044, 0.741, -0.639], [[0, 0, 0], [-0.105, -0.184, -0.222], [-0.362, -0.132, -0.457],
        [-0.63, 0.103, -0.505], [-0.744, 0.403, -0.34]], [0.205, 0.145, 0.095, 0.054, 0.009], hide.skin)
      s.facet(back, hide.ridge, [-0.729, 0.369, -0.344], [0.112, 0.167, 0.073], [-0.48, 0.13, 0.37], 'hide')
      jewel(s, head, [0, 0.19, 0.25], 0.097, 0xff8b4c, [-0.38, 0, 0])
      const fire = s.joint(head, 'crest', [0, -0.13, 0.43], 0, [0.92, 0.12, -0.07])
      flame(s, fire, [0, 0, 0], 0.343, 0xff7545, 0xffcd72, [0.42, 0, 0.31])
    },
  },

  // Onyxian Whelp
  BG22_HERO_305t: {
    height: 1.13, span: 1.59, motion: 'fly', lift: 0.18,
    build(s) {
      const head = broodWhelp(s, s.group(s.root, [0, 0, 0], [0.12, -0.21, -0.10]), 1, -0.33, true)
      s.tube(head, 0x944e59, [[0, 0.129, 0.118], [0, 0.247, -0.013], [0.039, 0.369, -0.196]], [0.067, 0.05, 0.006], 'hide')
      s.facet(head, 0x87606c, [0, 0.164, 0.176], [0.068, 0.052, 0.052], [-0.52, 0, 0], 'hide')
    },
  },

  // Smolderwing
  BG25_309t: {
    height: 1.28, span: 1.83, motion: 'fly', lift: 0.24,
    build(s) {
      const { root } = s
      const hide = { skin: 0xa64a36, ridge: 0x6b373c, belly: 0xdc9d58, eye: 0xffd788 }
      s.ellipsoid(root, hide.skin, [0, 0.556, -0.181], [0.25, 0.27, 0.323], [-0.31, 0, 0.08], 'hide')
      s.ellipsoid(root, hide.belly, [0, 0.556, 0.071], [0.196, 0.235, 0.162], [0.25, 0, 0], 'hide')
      const head = dragonHead(s, root, [0.06, 0.76, 0.136], hide, { width: 0.224, brow: 0.145, snout: 0.304, gape: 0.39, tilt: [0.035, 0.25, -0.14] })
      horns(s, head, hide.ridge, [[0.134, 0.076, -0.078], [0.238, 0.149, -0.22], [0.296, 0.248, -0.318]], [0.068, 0.045, 0.006])
      const shape: Wing = [[0.316, 0.207, -0.092], [0.664, 0.354, -0.26], [0.542, 0.032, -0.372], [0.366, -0.192, -0.34]]
      for (const side of sides) {
        const wing = web(s, root, side, [side * 0.162, 0.637, -0.16], shape, hide.ridge, 0xda6c41, [0.39, 0.11, -0.2 + side * 0.29])
        flame(s, wing, [side * 0.493, 0.221, -0.242], 0.294, 0xff8748, 0xffda7c, [-0.83, 0, -side * 0.84])
        leg(s, root, side, [side * 0.128, 0.43, -0.11], [side * 0.055, -0.257 + side * 0.042, 0.199], 0.111, hide)
      }
      const back = tail(s, root, [0, 0.49, -0.405], [[0, 0, 0], [-0.121, -0.054, -0.20], [-0.359, 0.089, -0.343], [-0.433, 0.295, -0.291]],
        [0.131, 0.101, 0.06, 0.012], hide.skin)
      flame(s, back, [-0.422, 0.231, -0.303], 0.33, 0xff8145, 0xffda86, [-0.38, 0, 0.48])
      jewel(s, root, [0, 0.568, 0.231], 0.077, 0xffad56, [-0.22, 0, 0])
      s.socket(head, 'cast', [0.043, -0.089, 0.338])
    },
  },

  // Bone Drake
  BG26_ICC_027: {
    height: 1.61, span: 2.10, motion: 'fly', lift: 0.23,
    build(s) {
      const { root } = s
      const pale = 0xc9c5ac
      const marrow = 0x868786
      const frost = 0x86e4ed
      const spine: Point[] = [[0, 0.668, -0.469], [0, 0.742, -0.251], [0, 0.887, 0.03], [0.013, 1.119, 0.171], [0.088, 1.347, 0.258]]
      s.tube(root, marrow, spine, [0.142, 0.135, 0.120, 0.09, 0.063], 'hide')
      s.ellipsoid(root, 0x52787e, [0, 0.753, -0.092], [0.125, 0.17, 0.263], undefined, 'glow')
      for (const [i, z] of [0.134, -0.039, -0.221, -0.386].entries()) {
        const y = 0.962 - i * 0.066
        const w = 0.317 - i * 0.036
        s.facet(root, pale, [0, y + 0.063, z], [0.09, 0.154 - i * 0.016, 0.09], [-0.37, 0, 0], 'hide')
        for (const side of sides) {
          s.tube(root, pale, [[0, y, z - 0.049], [side * w * 0.85, y - 0.101, z], [side * w, y - 0.269, z + 0.047],
            [side * w * 0.52, y - 0.443, z + 0.107], [side * 0.029, y - 0.415, z + 0.132]], [0.066, 0.058, 0.048, 0.034, 0.008], 'hide')
        }
      }
      const head = s.joint(root, 'head', [0.085, 1.327, 0.249], 0, [0.03, 0.23, -0.104])
      s.ellipsoid(head, pale, [0, 0.04, 0.054], [0.239, 0.195, 0.23], [-0.15, 0, 0], 'hide')
      s.bevel(head, pale, [0, 0.013, 0.26], [0.343, 0.150, 0.44], [0.18, 0, 0], 'hide')
      const jaw = s.joint(head, 'jaw', [0, -0.098, 0.071], 0, [0.27, 0, 0])
      const shape: Wing = [[0.408, 0.40, -0.229], [0.854, 0.41, -0.449], [0.741, -0.044, -0.563], [0.41, -0.233, -0.51]]
      for (const side of sides) {
        const socket = s.group(head, [side * 0.164, 0.061, 0.217], [0, side * 0.58, side * 0.26])
        s.ellipsoid(socket, dusk, [0, 0, 0], [0.103, 0.082, 0.045])
        s.ellipsoid(socket, frost, [0, -0.005, 0.037], [0.062, 0.050, 0.020], undefined, 'glow')
        s.tube(jaw, pale, [[side * 0.13, 0.004, 0], [side * 0.152, -0.064, 0.167], [side * 0.117, -0.047, 0.329],
          [0, -0.045, 0.368]], [0.046, 0.052, 0.038, 0.023], 'hide')
        for (const [i, z] of [0.196, 0.27, 0.35, 0.423].entries()) {
          s.tube(head, ivory, [[side * (0.149 - i * 0.01), -0.039, z], [side * (0.142 - i * 0.012), -0.116 + i * 0.009, z]], [0.029 - i * 0.003, 0.006])
        }
        web(s, root, side, [side * 0.125, 0.91, -0.174], shape, pale, 0x6c8594, [0.23, 0.16, -0.17 + side * 0.17], 'cloth')
        const limb = s.joint(root, 'leg', [side * 0.131, 0.695, -0.283], side)
        const knee: Point = [side * 0.145, -0.157, 0.047]
        s.tube(limb, pale, [[0, 0, 0], knee, [side * 0.148, -0.336, 0.184]], [0.071, 0.056, 0.039], 'hide')
        s.ellipsoid(limb, pale, knee, [0.083, 0.073, 0.071], undefined, 'hide')
        for (const toe of [-1, 0, 1]) s.tube(limb, ivory, [[side * 0.148, -0.336, 0.178], [side * 0.148 + toe * 0.052, -0.35, 0.273],
          [side * 0.148 + toe * 0.062, -0.395, 0.314 - Math.abs(toe) * 0.022]], [0.025, 0.020, 0.004])
      }
      horns(s, head, ivory, [[0.142, 0.126, -0.093], [0.271, 0.24, -0.193], [0.327, 0.404, -0.243]], [0.074, 0.052, 0.006])
      const back = tail(s, root, [0, 0.656, -0.454], [[0, 0, 0], [-0.153, -0.088, -0.207], [-0.369, -0.027, -0.389],
        [-0.568, 0.193, -0.40]], [0.102, 0.078, 0.048, 0.009], marrow)
      for (const [x, y, z, r] of [[0, 0.021, -0.032, 0.11], [-0.111, -0.036, -0.169, 0.094], [-0.245, -0.029, -0.303, 0.077],
        [-0.368, 0.02, -0.38, 0.061], [-0.496, 0.15, -0.413, 0.052]]) {
        s.ellipsoid(back, pale, [x, y, z], [r, r * 0.82, r], [0, -0.42, 0.24], 'hide')
        s.facet(back, pale, [x, y + r * 0.71, z - r * 0.16], [r * 0.46, r * 0.86, r * 0.53], [-0.55, 0, 0.4], 'hide')
      }
      jewel(s, head, [0, 0.151, 0.203], 0.073, frost, [-0.36, 0, 0])
    },
  },
}
