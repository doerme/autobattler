import type { Group } from 'three'
import type { Finish, Point, Sculpt } from '../sculpt.ts'

export const sides = [-1, 1] as const
export const bone = 0xe4d6b3
export const gold = 0xd4a253
export const ink = 0x211b2e
export const steel = 0x46536d
export const frost = 0x84e9ff
export const venom = 0xb5f663
export const front: Point = [Math.PI / 2, 0, 0]

export type LoftSection = readonly [y: number, x: number, z: number, width: number, depth: number]
type Outline = readonly (readonly [number, number])[]

export function mix(a: Point, b: Point, t: number): Point {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
}

// Stacked oval sections let the spine, brow, or hem bend independently of the width.
export function loft(s: Sculpt, parent: Group, color: number, sections: readonly LoftSection[], finish: Finish): void {
  const rows = sections.map(([y, x, z, width, depth]) => Array.from({ length: 25 }, (_, i): Point => {
    const a = (i / 12 - 1) * Math.PI
    return [x + Math.sin(a) * width, y, z + Math.cos(a) * depth]
  }))
  s.ribbon(parent, color, rows, finish, 0.018)
}

export function wisp(s: Sculpt, parent: Group, path: readonly Point[], width: number, color: number, light: number): void {
  const radii = path.map((_, i) => width * (1 - i / (path.length - 1)) ** 0.78 + 0.003)
  s.tube(parent, color, path, radii)
  s.tube(parent, light, path.map(([x, y, z], i): Point => [x, y, z + radii[i] * 0.62]),
    radii.map(r => r * 0.48), 'glow')
}

export function flame(s: Sculpt, parent: Group, at: Point, size: number, color: number, light: number): void {
  const fire = s.group(parent, at)
  fire.scale.setScalar(size)
  wisp(s, fire, [[0, 0.06, 0], [-0.04, 0.20, 0.02], [0.07, 0.34, 0], [0.08, 0.47, -0.055]], 0.125, color, light)
  wisp(s, fire, [[0.05, 0.06, -0.03], [0.13, 0.17, -0.037], [0.17, 0.29, -0.074]], 0.079, color, light)
}

export function candle(s: Sculpt, parent: Group, at: Point, size: number, light = 0xffd572): void {
  const wax = s.group(parent, at)
  wax.scale.setScalar(size)
  s.lathe(wax, 0xe9c997, [0, 0, 0], [[0, 0], [0.10, 0], [0.106, 0.05], [0.093, 0.21],
    [0.105, 0.29], [0.081, 0.32], [0.047, 0.287], [0, 0.287]], undefined, 'matte')
  s.tube(wax, 0xffdfae, [[0.086, 0.297, 0.044], [0.098, 0.219, 0.058], [0.083, 0.113, 0.058]], [0.018, 0.027, 0.008])
  s.torus(wax, gold, [0, 0.044, 0], 0.101, 0.018, front, 'trim')
  flame(s, wax, [0, 0.31, 0], 0.55, light === frost ? 0x448bcc : 0xe78739, light)
}

export function gem(s: Sculpt, parent: Group, at: Point, size: Point, light: number, rotation?: Point): void {
  const mount = s.group(parent, at, rotation)
  s.facet(mount, gold, [0, 0, 0], [size[0] * 1.23, size[1] * 1.18, size[2] * 0.84], undefined, 'trim')
  s.facet(mount, light, [0, 0, size[2] * 0.53], size, undefined, 'glow')
}

export function socketEye(s: Sculpt, parent: Group, at: Point, size: Point, light: number, yaw: number, tilt: number): void {
  const eye = s.group(parent, at, [0, yaw, tilt])
  const [x, y, z] = size
  s.ellipsoid(eye, ink, [0, 0, 0], size)
  s.ellipsoid(eye, light, [0, -y * 0.1, z * 0.82], [x * 0.53, y * 0.54, z * 0.29], undefined, 'glow')
}

const skulls = {
  broad: [[0.255, 0, -0.018, 0.012, 0.014], [0.233, 0, -0.02, 0.138, 0.128],
    [0.155, 0, -0.02, 0.216, 0.182], [0.031, 0, -0.018, 0.224, 0.199],
    [-0.056, 0, -0.019, 0.19, 0.174], [-0.126, 0, 0.054, 0.123, 0.141], [-0.144, 0, 0.063, 0.042, 0.044]],
  long: [[0.294, 0, -0.056, 0.011, 0.014], [0.252, 0, -0.044, 0.122, 0.12],
    [0.146, 0, -0.026, 0.171, 0.167], [0.01, 0, -0.02, 0.175, 0.193],
    [-0.085, 0, 0.043, 0.124, 0.156], [-0.158, 0, 0.076, 0.094, 0.12], [-0.173, 0, 0.081, 0.029, 0.058]],
  squat: [[0.209, -0.022, -0.034, 0.01, 0.012], [0.187, -0.018, -0.035, 0.173, 0.134],
    [0.128, -0.018, -0.028, 0.207, 0.183], [0.008, 0, -0.02, 0.225, 0.197],
    [-0.057, 0, 0.028, 0.198, 0.162], [-0.113, 0.01, 0.081, 0.15, 0.124], [-0.133, 0, 0.098, 0.04, 0.046]],
} as const satisfies Record<string, readonly LoftSection[]>

interface SkullOptions {
  shape?: keyof typeof skulls
  size?: number
  color?: number
  light?: number
  rotation?: Point
  gape?: number
}

export function skull(s: Sculpt, parent: Group, at: Point, options: SkullOptions = {}): Group {
  const { shape = 'broad', size = 1, color = bone, light = frost, rotation, gape = 0.14 } = options
  const head = s.joint(parent, 'head', at, 0, rotation)
  head.scale.setScalar(size)
  loft(s, head, color, skulls[shape], 'matte')
  const width = shape === 'long' ? 0.087 : 0.109
  const chin = shape === 'long' ? -0.145 : -0.12
  s.relief(head, ink, [[-0.038, -0.029], [-0.017, 0.022], [0.008, 0.028], [0.039, -0.028],
    [0.014, -0.047], [-0.004, -0.03], [-0.018, -0.043]], 0.03, [0, -0.046, 0.186])
  const jaw = s.joint(head, 'jaw', [0, chin, -0.024], 0, [gape, 0, 0])
  s.tube(jaw, color, [[-width * 1.42, 0.05, 0.02], [-width * 1.35, -0.055, 0.15],
    [-width * 0.66, -0.08, 0.225], [0, -0.078, 0.24], [width * 0.80, -0.062, 0.211],
    [width * 1.36, -0.038, 0.145], [width * 1.43, 0.053, 0.01]], [0.039, 0.042, 0.035, 0.036, 0.039, 0.043, 0.029])
  for (const side of sides) {
    socketEye(s, head, [side * width, 0.041, 0.16], [width * 0.77, 0.061, 0.039], light,
      side * 0.32, side * (shape === 'squat' ? 0.4 : 0.23))
    s.tube(head, color, [[side * width * 0.38, 0.088, 0.176], [side * width * 1.03, 0.111, 0.174],
      [side * width * 1.7, 0.113, 0.118]], [0.032, 0.04, 0.028])
    s.ellipsoid(head, color, [side * width * 1.33, -0.054, 0.128], [width * 0.57, 0.036, 0.065], [0, side * 0.46, side * 0.23])
  }
  for (const row of [-2, -1, 0, 1, 2]) {
    const x = row * width * 0.39
    const z = 0.21 - Math.abs(row) * 0.011
    s.bevel(head, color, [x, chin - 0.012 + Math.abs(row) * 0.004, z], [0.032, 0.058, 0.039], [0.04, row * 0.15, 0.035])
    s.bevel(jaw, color, [x, -0.041, z + 0.016], [0.031, 0.047, 0.037], [0.04, row * 0.17, 0.015])
  }
  return head
}

interface CorpseOptions {
  color: number
  ridge: number
  light: number
  size?: number
  stretch?: Point
  rotation?: Point
  bite?: number
}

export function corpseHead(s: Sculpt, parent: Group, at: Point, options: CorpseOptions): Group {
  const { color, ridge, light, size = 1, stretch = [1, 1, 1], rotation, bite = 0.15 } = options
  const head = s.joint(parent, 'head', at, 0, rotation)
  head.scale.set(stretch[0] * size, stretch[1] * size, stretch[2] * size)
  loft(s, head, color, [[0.257, 0.013, -0.059, 0.014, 0.013], [0.212, 0.014, -0.056, 0.149, 0.141],
    [0.136, 0, -0.035, 0.213, 0.19], [0.036, -0.013, -0.021, 0.196, 0.211],
    [-0.042, 0, 0.015, 0.217, 0.17], [-0.12, 0.011, 0.045, 0.169, 0.165],
    [-0.143, 0.021, 0.045, 0.082, 0.087]], 'hide')
  s.ellipsoid(head, ink, [0.01, -0.109, 0.171], [0.148, 0.069, 0.088])
  s.tube(head, ridge, [[-0.011, 0.07, 0.159], [-0.018, 0.003, 0.239], [0.021, -0.051, 0.231]], [0.048, 0.053, 0.039], 'hide')
  const jaw = s.joint(head, 'jaw', [0.01, -0.104, -0.033], 0, [bite, 0, -0.04])
  s.ellipsoid(jaw, ridge, [0, -0.056, 0.14], [0.16, 0.084, 0.136], [0.13, 0.08, 0], 'hide')
  for (const side of sides) {
    socketEye(s, head, [side * 0.102, 0.039, 0.164], [0.077, 0.047, 0.046], light, side * 0.37, side * 0.35)
    s.tube(head, ridge, [[side * 0.034, 0.071, 0.198], [side * 0.114, 0.10, 0.183], [side * 0.192, 0.103, 0.11]],
      [0.031, 0.037, 0.022], 'hide')
    s.tube(head, color, [[side * 0.172, 0.018, -0.018], [side * 0.228, 0.063, -0.035],
      [side * 0.297, 0.11 + side * 0.02, -0.062]], [0.057, 0.037, 0.006], 'hide')
    s.tube(jaw, bone, [[side * 0.113, -0.025, 0.212], [side * 0.119, 0.042, 0.252],
      [side * 0.099, 0.085, 0.253]], [0.026, 0.018, 0.004])
    s.bevel(head, bone, [side * 0.043, -0.095, 0.239], [0.039, 0.051, 0.031], [0, side * 0.2, side * 0.2])
  }
  return head
}

export function hood(s: Sculpt, parent: Group, color: number, lining: number, peak: number, sweep = 0): void {
  const profiles = [[peak, 0.024, -0.086, 0.048], [peak * 0.83, 0.174, 0.006, 0.164],
    [peak * 0.50, 0.239, -0.003, 0.195], [0.028, 0.245, -0.026, 0.178],
    [-0.168, 0.242, -0.064, 0.192], [-0.34, 0.321, -0.103, 0.161]]
  const rows = profiles.map(([y, width, rear, depth]) => Array.from({ length: 15 }, (_, i): Point => {
    const angle = 0.85 + i * (Math.PI * 2 - 1.7) / 14
    return [Math.sin(angle) * width + sweep * Math.max(0, y / peak), y, rear + Math.cos(angle) * depth]
  }))
  s.ribbon(parent, color, rows, 'cloth', 0.078)
  for (const edge of [0, 14]) s.tube(parent, lining, rows.map(row => row[edge]), [0.014, 0.024, 0.029, 0.029, 0.033, 0.008], 'cloth')
  s.tube(parent, color, [[-0.19, peak * 0.57, 0.117], [sweep, peak * 0.85, 0.166], [0.19, peak * 0.57, 0.117]],
    [0.061, 0.082, 0.061], 'cloth')
}

export function cowlMask(s: Sculpt, parent: Group, color: number, light: number, height = 1): void {
  s.relief(parent, color, [[-0.18, 0.13 * height], [-0.113, 0.206 * height], [0, 0.165 * height],
    [0.12, 0.206 * height], [0.178, 0.105 * height], [0.12, -0.113 * height], [0, -0.214 * height],
    [-0.118, -0.133 * height]], 0.11, [0, 0, 0.108], undefined, 'metal')
  for (const side of sides) {
    socketEye(s, parent, [side * 0.086, 0.056, 0.169], [0.061, 0.037, 0.024], light, side * 0.19, side * 0.39)
    s.tube(parent, gold, [[side * 0.148, 0.135 * height, 0.177], [side * 0.13, -0.032, 0.178],
      [side * 0.059, -0.128 * height, 0.182]], [0.023, 0.015, 0.006], 'trim')
  }
}

export function boneSegment(s: Sculpt, parent: Group, a: Point, b: Point, width: number, color = bone): void {
  s.tube(parent, color, [a, b], [width * 1.16, width * 0.9, width * 0.66, width * 0.69, width], 'matte')
  s.ellipsoid(parent, color, b, [width * 1.26, width * 1.03, width * 1.1])
}

interface LimbStyle {
  color: number
  width: number
  end?: number
  finish?: Finish
  skeletal?: boolean
  claws?: boolean
  grip?: boolean
}

export function arm(s: Sculpt, parent: Group, side: number, shoulder: Point, elbow: Point, wrist: Point, style: LimbStyle): Group {
  const { color, width, end = color, finish = 'hide', skeletal = false, claws = false, grip = false } = style
  const limb = s.joint(parent, 'arm', shoulder, side)
  const start: Point = [0, 0, 0]
  if (skeletal) {
    boneSegment(s, limb, start, elbow, width * 0.78, color)
    boneSegment(s, limb, elbow, wrist, width * 0.49, end)
    boneSegment(s, limb, [elbow[0] + side * width * 1.08, elbow[1], elbow[2] - width * 0.41], wrist, width * 0.4, end)
  } else {
    s.ellipsoid(limb, color, start, [width * 1.18, width * 1.13, width * 1.13], undefined, finish)
    s.tube(limb, color, [start, mix(start, elbow, 0.56), elbow, mix(elbow, wrist, 0.5), wrist],
      [width, width * 0.92, width * 0.70, width * 0.83, width * 0.59], finish)
  }
  const hand = s.group(limb, wrist)
  const size = width * (skeletal ? 0.92 : 0.83)
  s.ellipsoid(hand, end, [0, -size * 0.25, size * 0.18], [size, size * (grip ? 1.04 : 0.77), size * 0.72],
    [0.27, 0, side * 0.22], skeletal ? 'matte' : 'hide')
  for (const finger of [-1, 0, 1]) {
    const x = (finger * 0.63 + side * 0.13) * size
    s.tube(hand, end, [[x, -size * 0.45, size * 0.35], [x * 1.13, -size * (grip ? 0.87 : 1.09), size * 0.66],
      [x * 1.16, -size * (grip ? 0.64 : 1.28), size * 1.04]],
    [size * 0.34, size * 0.29, size * 0.21], skeletal ? 'matte' : 'hide')
    if (claws) s.tube(hand, bone, [[x * 1.16, -size * 1.19, size * 0.92], [x * 1.25, -size * 1.58, size * 1.18],
      [x * 1.2, -size * 1.88, size * 1.31]], [size * 0.23, size * 0.14, 0.004])
  }
  s.ellipsoid(hand, end, [-side * size * 0.75, -size * 0.1, size * 0.51],
    [size * 0.35, size * 0.55, size * 0.38], [0.35, 0, -side * 0.54])
  return hand
}

export function leg(s: Sculpt, parent: Group, side: number, hip: Point, knee: Point, foot: Point, style: LimbStyle): Group {
  const { color, width, end = color, finish = 'hide', skeletal = false, claws = false } = style
  const limb = s.joint(parent, 'leg', hip, side)
  if (skeletal) {
    boneSegment(s, limb, [0, 0, 0], knee, width, color)
    boneSegment(s, limb, knee, foot, width * 0.76, color)
    boneSegment(s, limb, [knee[0] + width * side, knee[1], knee[2] - width], foot, width * 0.52, end)
  } else {
    s.tube(limb, color, [[0, 0, 0], mix([0, 0, 0], knee, 0.60), knee, foot], [width * 1.17, width, width * 0.86, width * 0.70], finish)
  }
  const boot = s.group(limb, foot, [0, side * 0.13, 0])
  s.bevel(boot, end, [0, 0, width * 0.53], [width * 1.9, width * 1.24, width * 2.68],
    [0.10, 0, 0], skeletal ? 'matte' : finish)
  if (claws) {
    for (const x of [-0.65, 0, 0.65]) s.tube(boot, bone, [[x * width, 0.02, width * 1.34],
      [x * width * 1.17, 0.017, width * 1.99], [x * width * 1.15, -0.032, width * 2.43]], [width * 0.30, width * 0.20, 0.004])
  } else if (!skeletal) {
    s.bevel(boot, gold, [0, 0.039, width * 0.81], [width * 1.53, 0.061, width * 0.62], [0.23, 0, 0], 'trim')
  }
  return limb
}

export function ribs(s: Sculpt, parent: Group, at: Point, scale: Point, color = bone): Group {
  const cage = s.group(parent, at)
  cage.scale.set(...scale)
  s.tube(cage, color, [[0, -0.34, -0.03], [0, -0.166, -0.106], [0, 0.1, -0.165], [0, 0.30, -0.06]],
    [0.073, 0.064, 0.083, 0.092])
  s.ellipsoid(cage, ink, [0, 0.02, 0.01], [0.206, 0.275, 0.105])
  s.tube(cage, color, [[0, 0.235, 0.155], [0, 0.09, 0.225], [0, -0.185, 0.188]], [0.068, 0.059, 0.028])
  for (const side of sides) {
    s.tube(cage, color, [[0, -0.28, -0.016], [side * 0.209, -0.238, -0.072], [side * 0.207, -0.332, 0.101],
      [side * 0.081, -0.404, 0.097]], [0.084, 0.083, 0.072, 0.041])
    for (const [y, width, dip] of [[0.22, 0.24, 0.1], [0.124, 0.272, 0.119], [0.026, 0.245, 0.146], [-0.07, 0.206, 0.137]]) {
      s.tube(cage, color, [[side * 0.062, y, -0.131], [side * width * 0.86, y + 0.017, -0.066],
        [side * width, y - dip * 0.33, 0.076], [side * width * 0.67, y - dip, 0.17],
        [side * (y > 0.1 ? 0.026 : 0.059), y - dip - 0.012, 0.202]], [0.049, 0.041, 0.035, 0.031, 0.021])
    }
  }
  return cage
}

export function rag(s: Sculpt, parent: Group, at: Point, size: Point, color: number, rotation?: Point): void {
  const [width, length, billow] = size
  const panel = s.group(parent, at, rotation)
  const hem = [0.96, 0.82, 1.04, 0.91, 1.15, 0.78, 0.92]
  const pleats = [0.02, 0.54, 0.22, 1, 0.51, 0.86, 0.18]
  const rows = [[0, 0.73, 0, 0.55], [0.28, 0.91, -0.07, 0.88], [0.58, 0.97, 0.11, 1], [1, 1, 0.28, 0.5]]
    .map(([y, spread, drift, fold]) => pleats.map((p, i): Point => [width * ((i / 3 - 1) * spread + drift * y),
      -length * (y === 1 ? hem[i] : y), (p * fold + drift) * billow]))
  s.ribbon(panel, color, rows, 'cloth', 0.038)
  s.tube(panel, gold, rows.map(row => row[0]), [0.018, 0.015, 0.016, 0.004], 'trim')
}

export function belt(s: Sculpt, parent: Group, at: Point, width: number, depth: number, color: number): void {
  const band = s.group(parent, at)
  band.scale.z = depth / width
  s.lathe(band, color, [0, 0, 0], [[width * 0.93, -0.053], [width, -0.055], [width * 1.03, 0.036],
    [width * 0.97, 0.066], [width * 0.9, 0.057]], undefined, 'hide')
  s.bevel(parent, gold, [at[0], at[1], at[2] + depth + 0.012], [0.156, 0.13, 0.051], undefined, 'trim')
  s.bevel(parent, ink, [at[0], at[1], at[2] + depth + 0.036], [0.093, 0.061, 0.023])
}

export function plate(s: Sculpt, parent: Group, at: Point, outline: Outline, color: number, rotation?: Point, rim = gold): Group {
  const guard = s.group(parent, at, rotation)
  s.relief(guard, rim, outline, 0.075, [0, 0, 0], undefined, 'trim')
  s.relief(guard, color, outline.map(([x, y]) => [x * 0.83, y * 0.86]), 0.061, [0, 0, 0.039], undefined, 'metal')
  return guard
}

export function blade(s: Sculpt, hand: Group, outline: Outline, color: number, rotation?: Point): Group {
  const weapon = s.group(hand, [0, -0.028, 0.055], rotation)
  s.tube(weapon, ink, [[0, -0.16, 0], [0, 0.115, 0]], [0.04, 0.048, 0.044], 'hide')
  s.relief(weapon, color, outline, 0.057, [0, 0, 0], undefined, 'metal')
  s.bevel(weapon, gold, [0, 0.098, 0], [0.284, 0.068, 0.1], [0, 0, -0.13], 'trim')
  s.facet(weapon, gold, [0, -0.174, 0], [0.052, 0.068, 0.058], undefined, 'trim')
  const [tipX, tipY] = outline.reduce((tip, point) => point[1] > tip[1] ? point : tip)
  s.socket(weapon, 'impact', [tipX, tipY, 0.045])
  return weapon
}

export function staff(s: Sculpt, hand: Group, low: number, high: number, color = 0x57404c): Group {
  const pole = s.group(hand, [0, 0, 0.062])
  s.tube(pole, color, [[0, low, 0], [0, 0, 0], [0.027, high * 0.69, -0.013], [0.045, high, 0.014]],
    [0.033, 0.044, 0.038, 0.049], 'hide')
  for (const [x, y] of [[0, low + 0.045], [0, -0.117], [0.007, 0.098], [0.045, high]]) {
    s.lathe(pole, gold, [x, y, 0], [[0.041, -0.034], [0.062, -0.021], [0.066, 0.005],
      [0.053, 0.032], [0.042, 0.037]], undefined, 'trim')
  }
  return s.group(pole, [0.045, high + 0.032, 0.013])
}

export function vial(s: Sculpt, parent: Group, at: Point, size: number, liquid: number, rotation?: Point): void {
  const bottle = s.group(parent, at, rotation)
  bottle.scale.setScalar(size)
  s.lathe(bottle, liquid, [0, 0, 0], [[0, -0.20], [0.107, -0.188], [0.147, -0.138], [0.158, -0.049],
    [0.125, 0.027], [0.065, 0.086], [0.062, 0.179], [0, 0.18]], undefined, 'glow')
  s.lathe(bottle, gold, [0, 0, 0], [[0.067, 0.116], [0.085, 0.131], [0.083, 0.196], [0.071, 0.208],
    [0.048, 0.205]], undefined, 'trim')
  s.torus(bottle, gold, [0, -0.159, 0], 0.132, 0.025, front, 'trim')
  s.tube(bottle, 0xf6f0c0, [[-0.087, -0.101, 0.113], [-0.109, -0.035, 0.103], [-0.081, 0.023, 0.095]],
    [0.008, 0.016, 0.004], 'glow')
}

export function lantern(s: Sculpt, parent: Group, at: Point, size: number, color: number, tilt?: Point): void {
  const lamp = s.group(parent, at, tilt)
  lamp.scale.setScalar(size)
  const frame = 0x6b5267
  s.lathe(lamp, gold, [0, -0.185, 0], [[0, -0.058], [0.14, -0.045], [0.194, 0.003], [0.186, 0.063],
    [0.157, 0.079]], undefined, 'trim')
  s.lathe(lamp, frame, [0, 0.145, 0], [[0.188, -0.019], [0.204, 0.024], [0.153, 0.096],
    [0.08, 0.143], [0, 0.159]], undefined, 'metal')
  s.torus(lamp, gold, [0, 0.316, 0], 0.057, 0.022, undefined, 'trim')
  s.ellipsoid(lamp, color, [0, -0.014, 0], [0.087, 0.156, 0.088], [0.18, 0, -0.22], 'glow')
  for (const yaw of [0.56, 2.13, 3.70, 5.27]) {
    const bar = s.group(lamp, [0, 0, 0], [0, yaw, 0])
    s.tube(bar, frame, [[0, -0.15, 0.16], [0, -0.064, 0.185], [0, 0.088, 0.193], [0, 0.167, 0.173]],
      [0.033, 0.027, 0.029, 0.04], 'metal')
  }
}

export function stitches(s: Sculpt, parent: Group, path: readonly Point[], color: number, width: number): void {
  s.tube(parent, ink, path, width * 0.30, 'hide')
  for (const [i, [x, y, z]] of path.entries()) {
    s.tube(parent, color, [[x - width, y - width * 0.72, z], [x, y + 0.005, z + 0.016],
      [x + width, y + width * 0.56, z - 0.002]], [0.011, 0.014, 0.007], i % 3 === 1 ? 'trim' : 'matte')
  }
}
