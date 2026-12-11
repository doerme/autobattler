import type { Group } from 'three'
import type { Blueprint, Finish, Point, Sculpt } from '../sculpt.ts'
import {
  arm, belt, blade, bone, boneSegment, candle, corpseHead, cowlMask, flame, front, frost, gem, gold, hood,
  ink, lantern, leg, loft, mix, plate, rag, ribs, sides, skull, socketEye, staff, steel, stitches, venom, vial, wisp,
} from './undead-sculpt.ts'
import type { LoftSection } from './undead-sculpt.ts'

const teal = 0x3b827f
const ice = 0x548ab9
const lavender = 0xc5a2ff
const violet = 0x554071
const scarlet = 0xa63448
const leather = 0x664134
const ivory = 0xf3e3bd
const soul = 0x9af6d3
const amber = 0xffcd6d

const kite = [[-0.30, 0.30], [-0.17, 0.43], [0, 0.36], [0.19, 0.40], [0.31, 0.28],
  [0.28, -0.11], [0.15, -0.32], [0, -0.44], [-0.19, -0.29], [-0.29, -0.10]] as const
const shoulder = [[-0.225, -0.06], [-0.17, 0.128], [-0.071, 0.194], [0.115, 0.181],
  [0.232, 0.067], [0.193, -0.109], [0.039, -0.176]] as const
const sword = [[-0.105, 0.151], [-0.111, 0.42], [-0.086, 0.73], [-0.015, 0.91],
  [0.083, 0.737], [0.109, 0.404], [0.077, 0.151]] as const
const cleaver = [[-0.07, 0.14], [-0.15, 0.36], [-0.199, 0.59], [0.122, 0.66],
  [0.222, 0.568], [0.192, 0.335], [0.057, 0.15]] as const
const fang = [[-0.05, 0.14], [-0.096, 0.32], [-0.06, 0.48], [0.098, 0.60],
  [0.062, 0.419], [0.093, 0.273], [0.049, 0.143]] as const

type Bend = readonly [elbow: Point, wrist: Point]
interface Pose {
  left: Bend
  right: Bend
  feet: readonly [Point, Point]
}

const poses = {
  brace: { left: [[-0.18, -0.26, -0.01], [-0.10, -0.28, 0.34]],
    right: [[0.20, -0.22, 0.02], [0.25, -0.13, 0.31]], feet: [[-0.09, 0, 0.15], [0.11, 0, -0.13]] },
  beckon: { left: [[-0.13, -0.25, 0.035], [-0.24, -0.05, 0.31]],
    right: [[0.23, -0.15, 0.04], [0.32, 0.28, 0.19]], feet: [[-0.04, 0, -0.12], [0.12, 0, 0.12]] },
  serve: { left: [[-0.21, -0.24, -0.03], [-0.37, -0.11, 0.32]],
    right: [[0.18, -0.24, 0.01], [0.28, -0.30, 0.31]], feet: [[-0.08, 0, 0.02], [0.15, 0, -0.04]] },
  shamble: { left: [[-0.22, -0.25, 0.04], [-0.29, -0.43, 0.29]],
    right: [[0.20, -0.13, 0.18], [0.19, -0.06, 0.49]], feet: [[-0.16, 0, -0.26], [0.13, 0, 0.24]] },
  sneak: { left: [[-0.22, -0.1, -0.18], [-0.42, -0.28, 0.02]],
    right: [[0.11, -0.18, 0.20], [-0.03, -0.22, 0.53]], feet: [[-0.13, 0, 0.23], [0.17, 0, -0.27]] },
  strain: { left: [[-0.23, -0.13, 0.17], [-0.37, -0.32, 0.33]],
    right: [[0.20, -0.17, 0.13], [0.42, -0.37, 0.21]], feet: [[-0.21, 0, 0.09], [0.18, 0, 0.025]] },
} as const satisfies Record<string, Pose>

interface WalkerArms {
  y: number
  spread: number
  z?: number
  width: number
  color: number
  hands: number
  finish?: Finish
  skeletal?: boolean
  claws?: boolean
  grip?: boolean
}

function arms(s: Sculpt, pose: Pose, style: WalkerArms): readonly [Group, Group] {
  const { y, spread, z = 0, width, color, hands, finish = 'cloth', skeletal, claws, grip } = style
  const styleFor = { width, color, end: hands, finish, skeletal, claws, grip }
  return [arm(s, s.root, -1, [-spread, y, z], ...pose.left, styleFor),
    arm(s, s.root, 1, [spread, y - 0.035, z], ...pose.right, styleFor)]
}

function feet(s: Sculpt, pose: Pose, y: number, spread: number, width: number, color: number, boots: number,
  finish: Finish = 'hide', skeletal = false): void {
  for (const [i, side] of sides.entries()) {
    const [x, lift, z] = pose.feet[i]
    const foot: Point = [x, 0.095 - y + lift, z]
    leg(s, s.root, side, [side * spread, y, -0.028],
      [x * 0.64, (0.095 - y) * 0.52 + lift * 0.35, z * 0.48 + 0.077], foot,
      { width, color, end: boots, finish, skeletal })
  }
}

function coin(s: Sculpt, parent: Group, at: Point, size: number, turn: Point = front): void {
  const chip = s.group(parent, at, turn)
  s.disc(chip, gold, [0, 0, 0], [size * 0.96, size, size * 0.31], undefined, 'trim')
  s.torus(chip, 0xffd78a, [0, size * 0.18, 0], size * 0.78, size * 0.12, front, 'trim')
  s.facet(chip, 0xf3aa49, [0, size * 0.28, 0], [size * 0.38, size * 0.12, size * 0.48], undefined, 'trim')
}

function sunDisc(s: Sculpt, parent: Group, at: Point, radius: number, light: number, rays: number): Group {
  const sun = s.group(parent, at)
  s.disc(sun, 0x8a5637, [0, 0, 0], [radius, radius * 0.95, 0.095], front, 'metal')
  s.torus(sun, gold, [0, 0, 0.051], radius * 0.9, radius * 0.107, undefined, 'trim')
  s.disc(sun, light, [0, 0, 0.064], [radius * 0.62, radius * 0.68, 0.043], front, 'glow')
  for (let i = 0; i < rays; i += 1) {
    const ray = s.group(sun, [0, 0, 0], [0, 0, i * Math.PI * 2 / rays])
    s.facet(ray, gold, [0, radius * 1.10, 0.009], [radius * 0.17, radius * 0.32, 0.052], undefined, 'trim')
  }
  return sun
}

function helmet(s: Sculpt, parent: Group, at: Point, size: number, color: number, light: number, crest: number,
  rotation?: Point): Group {
  const head = s.joint(parent, 'head', at, 0, rotation)
  head.scale.setScalar(size)
  loft(s, head, color, [[0.265, 0, -0.055, 0.022, 0.031], [0.22, 0, -0.029, 0.168, 0.149],
    [0.111, 0, -0.01, 0.225, 0.191], [-0.005, 0, -0.017, 0.235, 0.181],
    [-0.155, 0, 0.035, 0.165, 0.148], [-0.198, 0, 0.043, 0.081, 0.11]], 'metal')
  cowlMask(s, head, color, light, 0.88)
  if (crest > 0) {
    const plume = s.joint(head, 'crest', [0, 0.17, -0.05])
    s.relief(plume, crest, [[0.19, 0.012], [0.15, 0.16], [0.035, 0.28], [-0.20, 0.252],
      [-0.31, 0.144], [-0.233, 0.146], [-0.19, 0.034], [-0.025, -0.012]], 0.096,
    [0, 0, 0], [0, Math.PI / 2, 0], 'cloth')
  }
  return head
}

function specter(s: Sculpt, color: number, sections: readonly LoftSection[], light: number, wake: readonly Point[]): void {
  loft(s, s.root, color, sections, 'cloth')
  const tail = s.joint(s.root, 'tail', wake[0])
  const [x, y, z] = wake[0]
  wisp(s, tail, wake.map(([a, b, c]): Point => [a - x, b - y, c - z]), 0.123, color, light)
}

function ghostFace(s: Sculpt, at: Point, color: number, light: number, size: number, rotation: Point): Group {
  const head = s.joint(s.root, 'head', at, 0, rotation)
  head.scale.setScalar(size)
  loft(s, head, color, [[0.245, -0.028, -0.034, 0.012, 0.02], [0.193, -0.018, -0.021, 0.181, 0.129],
    [0.096, 0, -0.003, 0.195, 0.155], [-0.007, 0.003, 0.025, 0.149, 0.143],
    [-0.113, 0.014, 0.049, 0.101, 0.12], [-0.237, -0.022, 0.024, 0.048, 0.053],
    [-0.275, -0.055, 0.037, 0.008, 0.015]], 'matte')
  s.ellipsoid(head, ink, [0, -0.123, 0.15], [0.062, 0.105, 0.049], [0.23, 0, -0.10])
  s.tube(head, light, [[-0.032, -0.161, 0.173], [-0.015, -0.194, 0.172], [0.028, -0.164, 0.177]], [0.008, 0.013, 0.008], 'glow')
  for (const side of sides) {
    socketEye(s, head, [side * 0.086, 0.054, 0.145], [0.063, 0.045, 0.041], light, side * 0.23, side * -0.31)
    s.tube(head, color, [[side * 0.154, 0.048, 0.117], [side * 0.125, -0.051, 0.163],
      [side * 0.064, -0.121, 0.166]], [0.037, 0.031, 0.011])
  }
  return head
}

function mane(s: Sculpt, head: Group, color: number, light: number, length: number): void {
  const crest = s.joint(head, 'crest', [0, 0.15, -0.08])
  for (const [x, y, curl] of [[-0.10, -0.045, 0.77], [0, 0.125, 1], [0.10, 0.0, 0.86]]) {
    wisp(s, crest, [[x, y, -0.013], [x * 1.5, y + 0.16, -length * 0.32],
      [x * 1.76, y + 0.18 * curl, -length * 0.61], [x * 2.1, y + 0.065, -length * curl]], 0.108, color, light)
  }
}

type HorseKind = 'blanchy' | 'charger' | 'bonemare'

function horse(s: Sculpt, kind: HorseKind): Group {
  const rearing = kind === 'bonemare'
  const spectral = kind === 'blanchy'
  const hide = spectral ? 0x80a5a3 : kind === 'charger' ? 0x625661 : 0x4c4059
  const frame = spectral ? 0xd5dacc : kind === 'charger' ? 0xa4a5a4 : bone
  const light = spectral ? soul : kind === 'charger' ? frost : lavender
  const stance = s.group(s.root, [0, 0, 0], [0, spectral ? -0.51 : rearing ? -0.44 : -0.19, 0])
  const torso = s.group(stance, [0, 0.74, -0.11], [rearing ? -0.39 : spectral ? -0.14 : 0.09, 0, 0])
  s.ellipsoid(torso, hide, [0, 0, -0.063], [0.264, 0.286, 0.51], undefined, 'hide')
  s.ellipsoid(torso, hide, [0, 0.017, -0.385], [0.289, 0.28, 0.253], [0.18, 0, 0], 'hide')
  s.tube(torso, hide, [[0, -0.019, 0.199], [0, 0.218, 0.279], [0, 0.446, 0.318], [0, 0.582, 0.351]],
    [0.236, 0.216, 0.146, 0.124], 'hide')
  for (const side of sides) {
    for (const [z, arc] of [[0.20, 1], [0.031, 1.06], [-0.131, 0.97], [-0.277, 0.86]]) {
      s.tube(torso, frame, [[side * 0.103, 0.222, z - 0.03], [side * 0.26 * arc, 0.101, z],
        [side * 0.274 * arc, -0.054, z + 0.061], [side * 0.19, -0.184, z + 0.123]], [0.037, 0.043, 0.039, 0.018])
    }
    for (const hind of [false, true]) {
      const stride = side * (hind ? -1 : 1)
      const hip: Point = [side * 0.17, hind ? 0.69 : rearing ? 0.94 : 0.76, hind ? -0.51 : 0.18]
      const limb = s.joint(stance, 'leg', hip, side)
      const knee: Point = [side * 0.035, rearing && !hind ? -0.26 : -0.36, (hind ? -0.16 : 0.075) + stride * 0.095]
      const hoof: Point = [side * 0.058, rearing && !hind ? -0.42 - stride * 0.09 : 0.091 - hip[1],
        rearing && !hind ? 0.46 + stride * 0.13 : stride * (spectral ? 0.32 : 0.15) + (hind ? -0.038 : 0.058)]
      s.tube(limb, hide, [[0, 0.03, hind ? -0.025 : 0], [side * 0.024, -0.17, 0.009], knee],
        [hind ? 0.151 : 0.114, 0.091, 0.056], 'hide')
      boneSegment(s, limb, knee, hoof, hind ? 0.051 : 0.043, frame)
      const shoe = s.group(limb, hoof, [rearing && !hind ? -0.65 : -0.14, 0, 0])
      s.bevel(shoe, ink, [0, -0.023, 0.035], [0.147, 0.137, 0.185])
      s.bevel(shoe, gold, [0, -0.059, 0.04], [0.145, 0.042, 0.171], undefined, 'trim')
    }
  }

  const head = s.joint(torso, 'head', [0, 0.546, 0.382], 0, [rearing ? -0.26 : spectral ? 0.24 : 0.05, -0.12, -0.05])
  s.ellipsoid(head, frame, [0, 0.072, 0.058], [0.174, 0.212, 0.186], [0.27, 0, 0])
  s.tube(head, frame, [[0, 0.102, 0.14], [0, -0.009, 0.268], [0, -0.078, 0.422]], [0.122, 0.103, 0.102])
  s.ellipsoid(head, spectral ? 0xafbcb6 : frame, [0, -0.085, 0.424], [0.119, 0.078, 0.129])
  const jaw = s.joint(head, 'jaw', [0, -0.086, 0.101], 0, [spectral ? 0.16 : 0.31, 0, 0])
  s.tube(jaw, frame, [[0, -0.042, 0.005], [0, -0.104, 0.161], [0, -0.054, 0.326]], [0.104, 0.081, 0.088])
  for (const side of sides) {
    socketEye(s, head, [side * 0.125, 0.087, 0.139], [0.076, 0.056, 0.046], light, side * 0.83, side * 0.36)
    s.ellipsoid(head, ink, [side * 0.079, -0.072, 0.507], [0.032, 0.029, 0.021], [0.15, side * 0.6, 0])
    s.tube(head, spectral ? frame : hide, [[side * 0.093, 0.207, -0.006], [side * 0.123, 0.308, -0.04],
      [side * (rearing ? 0.19 : 0.13), rearing ? 0.437 : 0.376, -0.071]], [0.056, 0.047, 0.008], 'hide')
    s.tube(head, gold, [[side * 0.131, -0.017, 0.078], [side * 0.103, -0.017, 0.216],
      [side * 0.101, -0.025, 0.391]], [0.028, 0.025, 0.018], 'trim')
  }
  if (kind === 'charger') {
    plate(s, head, [0, 0.134, 0.222], kite.map(([x, y]) => [x * 0.45, y * 0.40]), 0x73738d, [-0.26, 0, 0])
    plate(s, torso, [0, -0.069, 0.36], kite.map(([x, y]) => [x * 0.82, y * 0.87]), steel)
  } else {
    mane(s, head, spectral ? teal : violet, light, spectral ? 0.61 : 0.40)
  }
  const tail = s.joint(torso, 'tail', [0, 0.075, -0.56])
  wisp(s, tail, [[0, 0, 0], [-0.089, -0.025, -0.16], [-0.18, -0.135, -0.28], [-0.098, -0.347, -0.45]],
    0.123, spectral ? teal : hide, spectral ? soul : kind === 'charger' ? 0x9f879d : lavender)
  gem(s, head, [0, 0.151, 0.224], [0.064, 0.104, 0.043], light)
  return stance
}

function nerubian(s: Sculpt, royal: boolean): void {
  const shell = royal ? 0x34667e : 0x605b81
  const ridge = royal ? 0x6eb6bd : 0x938eac
  const eye = royal ? frost : 0xadffbd
  loft(s, s.root, shell, royal ? [[1.14, 0, 0.10, 0.02, 0.024], [0.97, 0, 0.02, 0.33, 0.27],
    [0.75, 0, -0.022, 0.44, 0.30], [0.52, 0, -0.016, 0.39, 0.31], [0.36, 0, -0.08, 0.232, 0.213],
    [0.23, 0, -0.116, 0.026, 0.051]] : [[0.836, 0, -0.29, 0.025, 0.072], [0.72, 0, -0.26, 0.36, 0.54],
    [0.535, 0, -0.18, 0.416, 0.572], [0.32, 0, -0.18, 0.273, 0.46], [0.18, 0, -0.12, 0.14, 0.25]], 'hide')
  for (const side of sides) {
    for (const [index, z] of [-0.41, -0.12, 0.19].entries()) {
      const leg = s.joint(s.root, 'leg', [side * 0.26, royal ? 0.61 : 0.46, z], side)
      const tips: readonly Point[] = [[0, 0, 0], [side * (0.27 + index * 0.032), 0.155 - index * 0.02, (index - 1) * 0.184],
        [side * (0.55 - index * 0.018), -0.072, (index - 1) * 0.32],
        [side * (0.53 + index * 0.038), royal ? -0.523 : -0.396, (index - 1) * 0.44 + 0.04]]
      s.tube(leg, shell, tips, [0.128, 0.108, 0.071, 0.016], 'metal')
      s.tube(leg, ridge, [tips[1], mix(tips[1], tips[2], 0.57), tips[2]], [0.102, 0.082, 0.066], 'metal')
      s.ellipsoid(leg, gold, tips[1], [0.114, 0.098, 0.099], undefined, 'trim')
    }
    const claw = s.joint(s.root, 'arm', [side * 0.32, royal ? 0.91 : 0.53, 0.198], side)
    const reach = royal ? 0.52 : 0.40
    s.tube(claw, shell, [[0, 0, 0], [side * 0.22, -0.105, 0.12], [side * 0.35, 0.019, reach]], [0.146, 0.109, 0.09], 'metal')
    s.tube(claw, royal ? ridge : bone, [[side * 0.32, 0.007, reach - 0.045], [side * 0.40, 0.084, reach + 0.144],
      [side * 0.25, royal ? 0.26 : 0.15, reach + 0.25], [side * 0.14, 0.23, reach + 0.248]], [0.116, 0.095, 0.049, 0.006])
    s.tube(claw, ridge, [[side * 0.33, -0.042, reach], [side * 0.272, -0.107, reach + 0.169],
      [side * 0.156, -0.046, reach + 0.205]], [0.06, 0.046, 0.006])
    plate(s, s.root, [side * 0.27, royal ? 0.964 : 0.653, -0.24], shoulder, ridge,
      [-0.62, side * 0.16, side * -0.28])
  }
  const head = s.joint(s.root, 'head', [0, royal ? 1.08 : 0.625, royal ? 0.25 : 0.37], 0, [-0.12, 0.09, 0])
  s.ellipsoid(head, shell, [0, 0.025, 0.019], royal ? [0.267, 0.189, 0.203] : [0.224, 0.156, 0.229], undefined, 'metal')
  const jaw = s.joint(head, 'jaw', [0, -0.071, 0.15], 0, [0.16, 0, 0])
  for (const side of sides) {
    socketEye(s, head, [side * 0.12, 0.029, 0.196], [0.078, 0.04, 0.041], eye, side * 0.47, side * 0.42)
    socketEye(s, head, [side * 0.16, -0.051, 0.164], [0.043, 0.031, 0.028], eye, side * 0.56, side * 0.17)
    s.tube(jaw, ridge, [[side * 0.138, 0, -0.035], [side * 0.188, -0.058, 0.124],
      [side * 0.134, -0.092, 0.216], [side * 0.053, -0.09, 0.224]], [0.066, 0.054, 0.039, 0.006])
    s.tube(head, shell, [[side * 0.174, 0.091, -0.036], [side * (royal ? 0.368 : 0.26), 0.206, -0.078],
      [side * (royal ? 0.439 : 0.35), royal ? 0.377 : 0.249, -0.143]], [0.085, 0.066, 0.004], 'metal')
  }
  if (royal) {
    s.tube(head, gold, [[0, 0.076, 0.162], [0, 0.29, 0.081], [0, 0.497, -0.012], [0, 0.56, -0.18]],
      [0.086, 0.117, 0.051, 0.005], 'trim')
    gem(s, head, [0, 0.248, 0.166], [0.074, 0.12, 0.055], frost)
  } else {
    for (const [x, y, z] of [[0, 0.82, -0.45], [0.15, 0.76, -0.31], [-0.15, 0.76, -0.31]]) {
      s.facet(s.root, ridge, [x, y, z], [0.104, 0.248, 0.14], [0.29, 0, x], 'metal')
    }
  }
}

function colossus(s: Sculpt, guarding: boolean): void {
  const stone = 0xb79563
  const dark = 0x766145
  const lapis = 0x285f87
  const torso = s.group(s.root, guarding ? [-0.086, 0.70, 0.09] : [0, 0.98, 0],
    guarding ? [0.30, -0.26, -0.12] : [-0.075, 0.09, 0.055])
  loft(s, torso, stone, [[0.44, 0, 0, 0.165, 0.16], [0.318, 0, 0, 0.389, 0.262],
    [0.08, 0, 0, 0.415, 0.285], [-0.128, 0, 0.014, 0.285, 0.22],
    [-0.288, 0.023, -0.025, 0.336, 0.22], [-0.39, 0.015, 0, 0.238, 0.155]], 'matte')
  belt(s, torso, [0, -0.236, -0.004], 0.30, 0.222, lapis)
  rag(s, torso, [0.032, -0.25, 0.225], [0.184, 0.40, 0.05], lapis, [-0.16, 0.035, -0.1])
  for (const side of sides) {
    const rise = guarding ? side * 0.08 : 0
    const shoulderPoint: Point = [side * 0.389, 0.244 + rise, 0]
    plate(s, torso, shoulderPoint, shoulder.map(([x, y]) => [x * 1.45, y * 1.33]), lapis, [0.08, side * 0.28, -side * 0.30])
    const elbow: Point = guarding ? [side * 0.25, side * 0.095 - 0.13, 0.225] : [side * 0.24, side > 0 ? 0.12 : -0.23, 0.078]
    const wrist: Point = guarding ? [side * 0.20, side > 0 ? 0.17 : -0.30, 0.54] : [side * 0.30, side > 0 ? 0.46 : -0.39, 0.225]
    const hand = arm(s, torso, side, shoulderPoint, elbow, wrist, { color: stone, width: 0.169, end: dark, finish: 'matte', grip: true })
    s.bevel(hand, lapis, [0, 0.092, -0.025], [0.245, 0.169, 0.23], [0.2, 0, side * 0.13], 'metal')
    s.torus(hand, gold, [0, 0.112, -0.027], 0.12, 0.026, front, 'trim')
    if (side > 0) {
      if (guarding) {
        const shield = s.group(hand, [-0.15, 0.01, 0.13], [-0.26, 0.18, 0])
        sunDisc(s, shield, [0, 0, 0], 0.35, amber, 8)
      } else {
        const top = staff(s, hand, -0.54, 0.29, lapis)
        sunDisc(s, top, [0, 0.16, 0], 0.19, amber, 8)
      }
    }
    const hip: Point = guarding ? [side * 0.244 - 0.07, 0.51, 0.02] : [side * 0.224, 0.73, 0.015]
    const knee: Point = guarding ? [side * 0.16, side < 0 ? -0.092 : -0.29, side < 0 ? 0.43 : -0.22] :
      [side * 0.064, -0.36, side < 0 ? 0.085 : -0.038]
    const foot: Point = guarding ? [side * 0.28, -0.41, side < 0 ? 0.40 : -0.34] : [side * 0.087, -0.63, side < 0 ? 0.135 : -0.072]
    const boot = leg(s, s.root, side, hip, knee, foot, { color: stone, end: dark, width: 0.146, finish: 'matte' })
    plate(s, boot, [knee[0], knee[1], knee[2] + 0.139], shoulder.map(([x, y]) => [x * 0.67, y * 0.85]), lapis)
  }
  const head = s.joint(torso, 'head', [0, 0.425, 0.047], 0, guarding ? [-0.26, 0.13, 0.09] : [0.03, -0.12, 0])
  s.ellipsoid(head, lapis, [0, 0.093, -0.029], [0.237, 0.198, 0.174], undefined, 'metal')
  s.relief(head, dark, [[-0.17, 0.185], [0.168, 0.185], [0.16, 0.003], [0.066, -0.194],
    [-0.053, -0.207], [-0.16, -0.021]], 0.098, [0, 0.027, 0.125], undefined, 'metal')
  s.tube(head, stone, [[0, 0.095, 0.184], [0, -0.028, 0.243], [0, -0.122, 0.239]], [0.061, 0.083, 0.048], 'metal')
  for (const side of sides) {
    socketEye(s, head, [side * 0.095, 0.064, 0.194], [0.066, 0.033, 0.031], amber, side * 0.15, side * 0.22)
    s.relief(head, lapis, [[-0.073, 0], [-0.095, 0.17], [0.024, 0.454], [0.114, 0.19], [0.084, -0.034]],
      0.103, [side * 0.17, 0.035, -0.036], [0.12, side * -0.10, -side * 0.26], 'metal')
    s.tube(head, gold, [[side * 0.084, 0.051, 0.157], [side * 0.211, 0.16, 0.108],
      [side * 0.305, 0.351, 0], [side * 0.265, 0.466, -0.021]], [0.042, 0.057, 0.042, 0.009], 'trim')
    s.tube(head, gold, [[side * 0.18, 0.009, 0.112], [side * 0.182, -0.102, 0.145],
      [side * 0.088, -0.216, 0.152]], [0.029, 0.031, 0.021], 'trim')
  }
  gem(s, head, [0, 0.203, 0.151], [0.095, 0.114, 0.05], amber)
  if (!guarding) sunDisc(s, torso, [0, 0.018, 0.302], 0.159, amber, 6)
}

function featherWing(s: Sculpt, parent: Group, at: Point, side: number, reach: number, rise: number, color: number,
  edge: number, feather: number, fanned: boolean): void {
  const wing = s.joint(parent, 'wing', at, side, [fanned ? 0.15 : 0.42, side * -0.26, side * 0.09])
  const outline: readonly Point[] = [[0, 0, 0], [side * reach * 0.44, rise * 0.45, -0.046],
    [side * reach * 0.78, rise * 0.84, -0.092], [side * reach, rise, -0.19]]
  s.tube(wing, edge, outline, [0.071, 0.068, 0.039, 0.006], 'trim')
  for (const [i, length] of (fanned ? [0.49, 0.68, 0.79, 0.78, 0.65, 0.52] : [0.53, 0.57, 0.59, 0.58, 0.56, 0.52]).entries()) {
    const t = 0.16 + 0.137 * i
    const plume = s.group(wing, [side * reach * t, rise * t, -0.03 - 0.091 * t],
      [0.14 + t * 0.43, side * t * 0.14, side * (fanned ? 0.34 + t * 0.63 : 0.07 + t * 0.40)])
    const profile = [[0, 0.52, 0.03], [0.27, 0.94, 0.091], [0.60, 1, 0.092], [0.82, 0.69, 0.048], [1, 0.07, -0.04]]
    s.ribbon(plume, i % 2 ? color : feather, profile.map(([y, width, z]) => [-1, -0.34, 0.31, 1].map((x): Point => [
      x * (0.075 + t * 0.025) * width + side * length * y * 0.16, -y * length, z * (1 - x * x) - y * y * 0.12,
    ])), 'cloth', 0.038)
    s.tube(plume, color, [[0, 0, 0.02], [side * length * 0.068, -length * 0.40, 0.095],
      [side * length * 0.14, -length * 0.89, -0.012]], [0.028, 0.021, 0.004], 'matte')
  }
}

function batWing(s: Sculpt, parent: Group, at: Point, side: number, width: number, color: number, frame: number): void {
  const wing = s.joint(parent, 'wing', at, side, [0.12, side * -0.29, side * 0.06])
  const leading: readonly Point[] = [[0, 0, 0], [0.235, 0.33, 0.015], [0.56, 0.489, -0.028], [0.897, 0.679, -0.145]]
  const trailing: readonly Point[] = [[0.007, -0.25, 0.014], [0.223, -0.449, -0.031], [0.517, -0.247, -0.062], [0.892, 0.063, -0.112]]
  const signed = ([x, y, z]: Point): Point => [x * side * width, y * width, z * width]
  const edge = leading.flatMap((a, i): Point[] => i === 3 ? [a] : [a, mix(a, leading[i + 1], 0.48)])
  const hem = trailing.flatMap((a, i): Point[] => {
    if (i === 3) return [a]
    const [x, y, z] = mix(a, trailing[i + 1], 0.5)
    return [a, [x, y + 0.13, z + 0.027]]
  })
  s.ribbon(wing, color, [edge, edge.map((a, i) => {
    const [x, y, z] = mix(a, hem[i], 0.53)
    return [x, y, z - 0.084 + i % 2 * 0.050] as Point
  }), hem].map(row => row.map(signed)), 'hide', 0.048)
  s.tube(wing, frame, leading.map(signed), [0.083, 0.066, 0.043, 0.007], 'metal')
  for (const i of [1, 2, 3]) {
    const [x, y, z] = mix(leading[i], trailing[i], 0.56)
    s.tube(wing, frame, [signed(leading[i]), signed([x, y, z + 0.018]), signed(trailing[i])],
      [0.04, 0.028, 0.005], 'metal')
  }
  s.facet(wing, gold, signed(leading[1]), [0.100, 0.113, 0.072], [0, 0, side * -0.35], 'trim')
}

function helpingHand(s: Sculpt, parent: Group, at: Point, size: number, spectral: boolean, tilt?: Point): void {
  const palm = s.group(parent, at, tilt)
  palm.scale.setScalar(size)
  const color = spectral ? 0xa5a6bc : 0xc9b38d
  const claw = spectral ? 0xe2d0e8 : ivory
  loft(s, palm, color, [[0.55, -0.018, 0.055, 0.247, 0.106], [0.41, 0.017, 0.045, 0.283, 0.141],
    [0.22, 0.036, -0.024, 0.193, 0.101], [0.06, 0.083, -0.081, 0.142, 0.105],
    [-0.108, 0.097, -0.144, 0.117, 0.083]], 'hide')
  const fingers: readonly (readonly Point[])[] = [
    [[-0.197, 0.474, 0.06], [-0.292, 0.708, 0.16], [-0.281, 0.806, 0.301], [-0.233, 0.744, 0.394]],
    [[-0.103, 0.549, 0.065], [-0.151, 0.873, 0.138], [-0.116, 1.019, 0.28], [-0.077, 0.939, 0.378]],
    [[0.023, 0.561, 0.065], [0.02, 0.925, 0.105], [0.072, 1.072, 0.246], [0.10, 0.998, 0.36]],
    [[0.137, 0.524, 0.055], [0.184, 0.836, 0.096], [0.228, 0.957, 0.206], [0.247, 0.898, 0.32]],
    [[0.19, 0.282, -0.001], [0.401, 0.401, 0.134], [0.431, 0.558, 0.266], [0.362, 0.594, 0.337]],
  ]
  for (const [i, [base, knuckle, bend, tip]] of fingers.entries()) {
    const digit = s.joint(palm, 'crest', base, i % 2 ? -1 : 1)
    const spread = spectral ? [-0.115, -0.052, 0.016, 0.088, 0.079][i] : 0
    const local = ([x, y, z]: Point): Point => [x - base[0] + spread * (y - base[1]) / 0.43, y - base[1], z - base[2]]
    s.tube(digit, color, [[0, 0, 0], local(knuckle), local(bend), local(tip)],
      [0.077, i === 4 ? 0.082 : 0.061, 0.057, 0.045], 'hide')
    s.ellipsoid(digit, 0x9b8499, local(knuckle), [0.068, 0.057, 0.052], undefined, 'hide')
    s.tube(digit, claw, [local(bend), local(tip), local([tip[0] - 0.024, tip[1] - 0.064, tip[2] + 0.083])],
      [0.041, 0.044, 0.007])
  }
  s.torus(palm, gold, [0.08, 0.011, -0.11], 0.143, 0.041, [1.06, -0.12, 0.02], 'trim')
  if (spectral) {
    gem(s, palm, [0.044, 0.336, 0.168], [0.085, 0.129, 0.054], lavender, [0, 0, 0.14])
    const trail = s.joint(palm, 'tail', [0.095, -0.074, -0.131])
    wisp(s, trail, [[0, 0, 0], [0.037, -0.133, 0.007], [0.154, -0.24, -0.072], [0.208, -0.211, -0.167]],
      0.107, violet, lavender)
  }
}

function barkLimb(s: Sculpt, parent: Group, path: readonly Point[], radii: readonly number[], bark: number, grain: number): void {
  s.tube(parent, bark, path, radii, 'hide')
  for (const side of sides) {
    s.tube(parent, grain, path.map(([x, y, z], i): Point => [x + side * radii[i] * 0.48,
      y - radii[i] * 0.17, z + radii[i] * (0.72 + (i % 2) * 0.12)]), radii.map(r => r * 0.25), 'hide')
  }
}

function fungus(s: Sculpt, parent: Group, at: Point, size: number, color: number, turn: Point): void {
  const cap = s.group(parent, at, turn)
  cap.scale.setScalar(size)
  s.tube(cap, 0xd2b68a, [[0, 0, 0], [0.022, 0.085, 0.012], [0.054, 0.158, 0.015]], [0.037, 0.044, 0.054], 'hide')
  s.lathe(cap, color, [0.054, 0.164, 0.015], [[0, -0.008], [0.064, -0.031], [0.132, -0.025],
    [0.149, 0.003], [0.118, 0.062], [0.073, 0.098], [0, 0.114]], undefined, 'hide')
  s.lathe(cap, 0xf1ce83, [0.054, 0.164, 0.015], [[0.065, -0.025], [0.111, -0.032], [0.141, -0.017]], undefined, 'matte')
}

function rottenFace(s: Sculpt, head: Group, color: number, light: number, size: number): void {
  const face = s.group(head, [0, 0, 0])
  face.scale.setScalar(size)
  for (const side of sides) {
    socketEye(s, face, [side * 0.114, 0.066, 0.165], [0.085, 0.047, 0.039], light, side * 0.37, side * 0.43)
    s.tube(face, color, [[side * 0.047, 0.104, 0.186], [side * 0.151, 0.15, 0.176],
      [side * 0.214, 0.21, 0.089]], [0.046, 0.05, 0.015], 'hide')
  }
  s.relief(face, ink, [[-0.153, -0.024], [-0.063, -0.056], [-0.006, -0.013], [0.033, -0.056], [0.151, -0.028],
    [0.086, -0.105], [0.035, -0.13], [-0.059, -0.108], [-0.13, -0.136]], 0.034, [0, 0.002, 0.176], [0.13, 0, 0])
}

function canopicJar(s: Sculpt, parent: Group, at: Point, size: number, glaze: number, light: number, turn?: Point): Group {
  const jar = s.group(parent, at, turn)
  jar.scale.setScalar(size)
  s.lathe(jar, glaze, [0, 0, 0], [[0, -0.255], [0.112, -0.256], [0.164, -0.196], [0.195, -0.082],
    [0.206, 0.041], [0.156, 0.139], [0.109, 0.149], [0.106, 0.203], [0, 0.211]], undefined, 'hide')
  s.lathe(jar, gold, [0, 0, 0], [[0.099, 0.116], [0.15, 0.124], [0.156, 0.156], [0.144, 0.197],
    [0.129, 0.214], [0.097, 0.214]], undefined, 'trim')
  s.torus(jar, gold, [0, -0.184, 0], 0.16, 0.025, front, 'trim')
  s.relief(jar, ivory, [[-0.081, 0.056], [-0.083, 0.153], [-0.043, 0.195], [0.077, 0.172],
    [0.092, 0.099], [0.136, 0.071], [0.092, 0.02], [-0.065, 0.021]], 0.122, [0, 0.179, 0.025], [0, -0.32, 0], 'matte')
  gem(s, jar, [0.004, -0.024, 0.194], [0.07, 0.103, 0.057], light)
  return jar
}

function wraps(s: Sculpt, parent: Group, y: number, width: number, depth: number, color: number, rotation?: Point): void {
  const strip = s.group(parent, [0, y, 0.016], rotation)
  strip.scale.z = depth / width
  s.lathe(strip, color, [0, 0, 0], [[width * 0.92, -0.052], [width * 0.994, -0.043], [width * 1.01, 0.017],
    [width * 0.965, 0.053], [width * 0.896, 0.045]], undefined, 'cloth')
}

function lens(s: Sculpt, parent: Group, at: Point, radius: number, color: number, rotation: Point): void {
  const tube = s.group(parent, at, rotation)
  s.disc(tube, steel, [0, 0, 0], [radius, radius * 0.88, 0.070], front, 'metal')
  s.torus(tube, gold, [0, 0, 0.041], radius * 0.86, 0.024, undefined, 'trim')
  s.disc(tube, color, [0, 0, 0.051], [radius * 0.63, radius * 0.77, 0.031], front, 'glow')
  s.facet(tube, 0xf3f3d2, [-radius * 0.23, radius * 0.24, 0.073], [radius * 0.27, radius * 0.15, 0.009],
    [0, 0, 0.63], 'glow')
}

export const undead: Record<string, Blueprint> = {
  BG24_005: { // Sinrunner Blanchy
    height: 1.69, span: 1.91, lift: 0.038, motion: 'bound',
    build(s) {
      const mount = horse(s, 'blanchy')
      const wake = s.joint(mount, 'orbit', [0, 0.065, -0.16])
      wisp(s, wake, [[0.01, 0.015, 0.59], [-0.286, 0.046, 0.26], [-0.33, 0.108, -0.17], [-0.19, 0.13, -0.49]],
        0.078, teal, soul)
    },
  },
  BG25_001: { // Risen Rider
    height: 1.89, span: 1.87, motion: 'bound',
    build(s) {
      const mount = horse(s, 'charger')
      const saddle = s.group(mount, [0, 0.99, -0.17])
      s.ellipsoid(saddle, leather, [0, 0, 0], [0.343, 0.116, 0.27], undefined, 'hide')
      loft(s, saddle, steel, [[0.52, 0, -0.014, 0.138, 0.124], [0.42, 0, -0.03, 0.255, 0.148],
        [0.19, 0, -0.025, 0.196, 0.152], [0.044, 0, 0, 0.174, 0.137]], 'metal')
      helmet(s, saddle, [0, 0.54, -0.008], 0.74, steel, frost, 0x5e8ca4)
      const shieldHand = arm(s, saddle, -1, [-0.22, 0.37, 0.018], [-0.17, -0.18, 0.055], [-0.29, -0.148, 0.21],
        { color: steel, end: bone, width: 0.076, finish: 'metal' })
      const guard = plate(s, shieldHand, [0.035, -0.021, 0.098], kite, 0x556b8e, [0, -0.28, 0.13])
      gem(s, guard, [0, 0.081, 0.087], [0.084, 0.131, 0.06], frost)
      const lanceHand = arm(s, saddle, 1, [0.22, 0.36, 0], [0.15, -0.14, 0.038], [0.23, 0.073, 0.21],
        { color: steel, end: bone, width: 0.076, finish: 'metal', grip: true })
      const lance = s.group(lanceHand, [0, 0, 0], [-0.23, 0.26, -0.35])
      const tip = staff(s, lance, -0.51, 0.51, steel)
      s.facet(tip, 0xb7d9df, [0, 0.105, 0], [0.091, 0.264, 0.07], undefined, 'metal')
      s.socket(tip, 'impact', [0, 0.29, 0.02])
      for (const side of sides) leg(s, saddle, side, [side * 0.13, 0.08, 0], [side * 0.19, -0.098, 0.10],
        [side * 0.212, -0.311, 0.08], { color: steel, end: ink, width: 0.084, finish: 'metal' })
    },
  },
  BG25_002: { // Ghoul of the Feast
    height: 1.48, span: 1.78, motion: 'stride',
    build(s) {
      const skin = 0x87986c
      loft(s, s.root, 0x6b4545, [[1.23, -0.035, 0.06, 0.23, 0.154], [1.11, 0.01, 0.024, 0.39, 0.204],
        [0.89, 0.027, 0.02, 0.324, 0.251], [0.56, 0.01, -0.009, 0.24, 0.17], [0.49, 0, -0.018, 0.18, 0.129]], 'cloth')
      feet(s, poses.serve, 0.57, 0.154, 0.099, leather, ink)
      const [left, right] = arms(s, poses.serve, { y: 1.032, spread: 0.311, z: 0.064, width: 0.108,
        color: skin, hands: skin, finish: 'hide', grip: true })
      const head = corpseHead(s, s.root, [-0.044, 1.33, 0.094], { color: skin, ridge: 0xadb47b, light: amber,
        stretch: [1.14, 0.81, 1], rotation: [0.07, -0.19, 0.15], bite: 0.20 })
      loft(s, head, ivory, [[0.407, 0.047, -0.077, 0.091, 0.088], [0.351, 0.024, -0.063, 0.206, 0.166],
        [0.244, 0, -0.058, 0.175, 0.146], [0.185, 0, -0.051, 0.158, 0.15]], 'cloth')
      rag(s, s.root, [0.026, 1.009, 0.208], [0.255, 0.548, 0.127], 0xc5b696, [-0.05, 0.02, 0.08])
      const dish = s.group(left, [-0.023, 0.071, 0.085], [0.17, 0, -0.18])
      s.lathe(dish, gold, [0, 0, 0], [[0.035, -0.025], [0.20, -0.019], [0.28, 0.005], [0.29, 0.044],
        [0.24, 0.038], [0.17, 0.016], [0, 0.016]], undefined, 'trim')
      s.ellipsoid(dish, 0x9e4a35, [0.021, 0.133, 0.006], [0.149, 0.11, 0.127], [0.29, 0.17, -0.35], 'hide')
      boneSegment(s, dish, [0.054, 0.14, 0.004], [-0.178, 0.21, 0.035], 0.047)
      blade(s, right, cleaver, 0xa2968a, [0.2, 0.24, -0.63])
    },
  },
  BG25_004: { // Possessive Banshee
    height: 1.85, span: 1.79, lift: 0.18, motion: 'hover',
    build(s) {
      const silk = 0x465788
      specter(s, silk, [[1.32, 0, 0, 0.31, 0.177], [1.10, 0.018, -0.005, 0.345, 0.19],
        [0.86, 0.07, 0.012, 0.19, 0.146], [0.62, 0.029, -0.075, 0.27, 0.19],
        [0.39, -0.08, -0.175, 0.32, 0.22], [0.17, -0.22, -0.259, 0.135, 0.109]], lavender,
      [[0.07, 0.53, -0.16], [-0.15, 0.24, -0.25], [-0.45, 0.16, -0.32], [-0.64, 0.28, -0.44]])
      const head = ghostFace(s, [0.035, 1.51, 0.075], 0xb6bbef, lavender, 1.06, [-0.19, 0.08, -0.08])
      const crown = [[-0.276, -0.049], [-0.27, 0.223], [-0.16, 0.134], [-0.101, 0.352], [0, 0.232],
        [0.115, 0.354], [0.168, 0.142], [0.276, 0.224], [0.262, -0.061]] as const
      plate(s, head, [0, 0.098, -0.096], crown, violet, [0.09, 0, 0])
      gem(s, head, [0, 0.208, 0.128], [0.095, 0.104, 0.05], lavender)
      for (const side of sides) {
        const sleeve = s.joint(s.root, 'arm', [side * 0.228, 1.22, 0.055], side)
        const palm: Point = [side * 0.43, side < 0 ? 0.07 : -0.12, 0.237]
        s.tube(sleeve, 0xa19bc7, [[0, 0, 0], [side * 0.266, -0.08, 0.034], palm], [0.089, 0.061, 0.047])
        s.ellipsoid(sleeve, 0xc3c2ef, palm, [0.098, 0.054, 0.092], [0, 0, side * 0.62])
        rag(s, sleeve, [side * 0.205, -0.027, 0.006], [0.187, side < 0 ? 0.56 : 0.48, 0.14], silk, [0.22, 0.16, side * 0.52])
        const orbit = s.joint(sleeve, 'orbit', palm, side)
        wisp(s, orbit, [[0.055, 0.012, 0.087], [side * 0.19, 0.15, 0.09], [side * 0.03, 0.26, 0.063],
          [-side * 0.106, 0.23, -0.04]], 0.051, 0x6d59b7, lavender)
        s.socket(sleeve, side > 0 ? 'cast' : 'impact', palm)
      }
    },
  },
  BG25_005: { // Jelly Belly
    height: 1.57, span: 1.79, motion: 'plant',
    build(s) {
      const jelly = 0x72985f
      loft(s, s.root, jelly, [[1.38, -0.12, -0.041, 0.018, 0.032], [1.28, -0.104, -0.067, 0.24, 0.241],
        [1.02, -0.086, -0.019, 0.43, 0.303], [0.72, 0.046, 0.013, 0.50, 0.414],
        [0.43, 0.10, 0.025, 0.55, 0.414], [0.21, 0.049, 0.008, 0.62, 0.439], [0.095, 0.046, -0.03, 0.41, 0.309]], 'hide')
      const face = skull(s, s.root, [-0.143, 1.094, 0.242], { shape: 'squat', size: 0.78, color: 0xc6d59b,
        light: venom, rotation: [0.07, -0.14, 0.18], gape: 0.36 })
      s.ellipsoid(face, jelly, [0.003, 0.153, -0.038], [0.22, 0.12, 0.18], undefined, 'hide')
      gem(s, s.root, [0.118, 0.657, 0.45], [0.151, 0.18, 0.063], venom, [0, 0, -0.30])
      for (const [x, y, z, r] of [[0.35, 0.401, 0.346, 0.14], [-0.23, 0.47, 0.371, 0.112],
        [0.261, 0.863, 0.296, 0.095], [-0.39, 0.711, 0.269, 0.081]]) {
        s.ellipsoid(s.root, 0xa9ca71, [x, y, z], [r, r * 0.88, r * 0.6], undefined, 'hide')
        s.facet(s.root, 0xd8ff93, [x - r * 0.26, y + r * 0.26, z + r * 0.52], [r * 0.43, r * 0.27, r * 0.15], [0, 0, 0.39], 'glow')
      }
      for (const side of sides) {
        const blob = s.joint(s.root, 'arm', [side * 0.361, side < 0 ? 0.72 : 0.48, 0.059], side)
        s.tube(blob, jelly, [[0, 0, 0], [side * 0.22, -0.078, 0.04], [side * 0.37, -0.258, 0.15],
          [side * 0.36, -0.367, 0.17]], [0.156, 0.172, 0.096, 0.023], 'hide')
      }
    },
  },
  BG25_006: { // Lich Doctor
    height: 1.79, span: 1.69, motion: 'stride',
    build(s) {
      const coat = 0x405c65
      loft(s, s.root, coat, [[1.41, 0, -0.04, 0.135, 0.124], [1.27, 0.018, -0.05, 0.345, 0.214],
        [0.98, 0.035, -0.009, 0.30, 0.193], [0.75, 0.029, -0.009, 0.205, 0.182],
        [0.39, -0.029, -0.048, 0.36, 0.235], [0.23, -0.054, -0.103, 0.38, 0.266]], 'cloth')
      feet(s, poses.beckon, 0.63, 0.15, 0.092, 0x50555c, ink)
      const [left, right] = arms(s, poses.beckon, { y: 1.225, spread: 0.30, width: 0.104,
        color: coat, hands: 0xb4c3b2, grip: true })
      const head = s.joint(s.root, 'head', [0.015, 1.51, 0.081], 0, [0.085, -0.17, -0.04])
      hood(s, head, coat, 0x88979c, 0.321, -0.027)
      s.tube(head, 0xbbc6ae, [[0, 0.102, 0.093], [0, 0.071, 0.219], [0, -0.076, 0.376],
        [0, -0.18, 0.396]], [0.128, 0.119, 0.053, 0.007])
      for (const side of sides) {
        s.torus(head, gold, [side * 0.121, 0.058, 0.178], 0.073, 0.022, [0, side * 0.47, 0], 'trim')
        socketEye(s, head, [side * 0.121, 0.058, 0.184], [0.048, 0.05, 0.026], venom, side * 0.47, 0)
      }
      vial(s, left, [-0.02, 0.032, 0.12], 1.13, venom, [-0.12, 0.14, -0.21])
      const lamp = staff(s, right, -0.68, 0.18)
      lantern(s, lamp, [0, 0.012, 0.044], 0.78, soul)
      s.socket(lamp, 'cast', [0, 0.05, 0.1])
      belt(s, s.root, [0.027, 0.74, -0.009], 0.218, 0.184, leather)
      vial(s, s.root, [0.243, 0.63, 0.148], 0.47, frost, [0, 0, 0.32])
    },
  },
  BG25_007: { // Anub'arak, Nerubian King
    height: 1.87, span: 2.04, motion: 'stalk',
    build(s) { nerubian(s, true) },
  },
  BG25_008: { // Eternal Knight
    height: 1.86, span: 1.64, motion: 'stride',
    build(s) {
      const armor = 0x495e83
      ribs(s, s.root, [0, 1.035, 0.011], [0.97, 1, 0.92], 0x8a9caa)
      feet(s, poses.brace, 0.764, 0.151, 0.092, armor, steel, 'metal')
      const [left, right] = arms(s, poses.brace, { y: 1.282, spread: 0.288, width: 0.095,
        color: armor, hands: 0x99a4b1, finish: 'metal', grip: true })
      plate(s, s.root, [0, 1.099, 0.175], kite.map(([x, y]) => [x * 0.92, y * 0.61]), armor)
      rag(s, s.root, [0, 0.85, 0.164], [0.132, 0.53, 0.058], 0x4878a7)
      for (const side of sides) plate(s, s.root, [side * 0.298, 1.318, 0.065], shoulder, armor, [0.03, side * 0.29, -side * 0.21])
      helmet(s, s.root, [0, 1.531, 0.027], 0.91, armor, frost, 0x4d7095)
      const guard = plate(s, left, [-0.022, -0.02, 0.077], kite, 0x314a73, [-0.07, -0.27, 0.20])
      gem(s, guard, [0, 0.103, 0.082], [0.088, 0.149, 0.062], frost)
      blade(s, right, sword, 0x9fc1dc, [0.31, -0.09, -0.35])
    },
  },
  BG25_009: { // Eternal Summoner
    height: 1.94, span: 1.85, lift: 0.13, motion: 'hover',
    build(s) {
      const cloth = 0x465d8d
      specter(s, cloth, [[1.44, 0, -0.04, 0.238, 0.176], [1.30, 0.019, -0.04, 0.342, 0.181],
        [1.00, 0.061, 0.013, 0.224, 0.164], [0.72, 0.018, -0.01, 0.27, 0.196],
        [0.39, -0.133, -0.076, 0.217, 0.144], [0.19, -0.311, -0.171, 0.069, 0.06]], frost,
      [[0.122, 0.65, -0.075], [0.126, 0.34, -0.149], [0.318, 0.165, -0.26], [0.48, 0.25, -0.42]])
      const [left, right] = arms(s, poses.beckon, { y: 1.33, spread: 0.28, width: 0.097,
        color: cloth, hands: 0xa6d3d6, grip: true })
      const head = skull(s, s.root, [0.047, 1.59, 0.073], { shape: 'long', size: 0.86, color: 0xa6bec8 })
      hood(s, head, 0x303f6b, ice, 0.43, -0.05)
      for (const side of sides) {
        const guard = plate(s, s.root, [side * 0.308, 1.37, 0.074], shoulder, steel, [0, side * 0.26, -side * 0.42])
        gem(s, guard, [0, 0.04, 0.077], [0.058, 0.095, 0.051], frost)
      }
      const portal = s.joint(right, 'orbit', [0.045, 0.18, 0.079])
      s.torus(portal, 0x5684b7, [0, 0, 0], 0.206, 0.045, [-0.27, 0.13, 0], 'metal')
      s.torus(portal, frost, [0, 0, 0.033], 0.162, 0.016, [-0.27, 0.13, 0], 'glow')
      helmet(s, portal, [0, 0.013, 0.014], 0.46, ice, frost, 0)
      const tip = staff(s, left, -0.72, 0.49, steel)
      gem(s, tip, [0, 0.084, 0], [0.103, 0.171, 0.09], frost)
      s.socket(portal, 'cast', [0, 0, 0.112])
    },
  },
  BG25_010: { // Handless Forsaken
    height: 1.67, span: 1.68, motion: 'stalk',
    build(s) {
      const skin = 0x9e9baa
      loft(s, s.root, 0x6f4b72, [[1.28, -0.014, 0.063, 0.186, 0.134], [1.155, 0.005, 0.064, 0.284, 0.163],
        [0.92, 0.031, -0.017, 0.194, 0.133], [0.68, -0.034, -0.08, 0.219, 0.159], [0.55, -0.033, -0.077, 0.166, 0.122]], 'cloth')
      feet(s, poses.shamble, 0.663, 0.141, 0.084, 0x736750, leather)
      const left = arm(s, s.root, -1, [-0.235, 1.171, 0.072], [-0.163, -0.26, -0.035], [-0.302, -0.18, 0.269],
        { color: 0x6f4b72, end: skin, width: 0.094, claws: true, finish: 'cloth' })
      s.torus(left, gold, [0, 0.011, 0.01], 0.075, 0.024, front, 'trim')
      const stump = s.joint(s.root, 'arm', [0.225, 1.148, 0.078], 1)
      s.tube(stump, skin, [[0, 0, 0], [0.167, -0.164, 0.105], [0.123, -0.092, 0.244], [0.088, 0.007, 0.413]], [0.089, 0.078, 0.078, 0.076], 'hide')
      s.tube(stump, 0xc7b4a9, [[0.14, -0.095, 0.248], [0.11, -0.042, 0.35], [0.088, 0.007, 0.414]], [0.088, 0.09, 0.086], 'cloth')
      s.disc(stump, gold, [0.086, 0.006, 0.425], [0.091, 0.094, 0.042], [1.06, 0.02, 0.08], 'trim')
      wisp(s, stump, [[0.084, 0.025, 0.447], [0.12, 0.093, 0.526], [0.248, 0.127, 0.548], [0.301, 0.208, 0.516]], 0.047, violet, lavender)
      corpseHead(s, s.root, [-0.047, 1.38, 0.131], { color: skin, ridge: 0xbeb2b2, light: lavender,
        stretch: [0.85, 1.17, 0.95], rotation: [-0.19, 0.19, 0.21], bite: 0.34 })
      rag(s, s.root, [-0.028, 1.227, -0.102], [0.322, 0.63, 0.12], 0x3d3048, [0.32, 0, -0.15])
    },
  },
  BG25_011: { // Nerubian Deathswarmer
    height: 1.26, span: 1.99, motion: 'stalk',
    build(s) { nerubian(s, false) },
  },
  BG25_013: { // Rot Hide Gnoll
    height: 1.54, span: 1.73, motion: 'prowl',
    build(s) {
      const hide = 0x8b7765
      loft(s, s.root, hide, [[1.33, 0, -0.139, 0.196, 0.17], [1.20, 0.02, -0.109, 0.404, 0.283],
        [0.97, 0.01, -0.094, 0.35, 0.22], [0.71, -0.031, -0.117, 0.216, 0.194],
        [0.55, -0.04, -0.172, 0.17, 0.131]], 'hide')
      feet(s, poses.sneak, 0.65, 0.156, 0.116, hide, 0x543e45)
      const [left, right] = arms(s, poses.shamble, { y: 1.13, spread: 0.324, z: -0.026, width: 0.129,
        color: hide, hands: 0x967c6e, finish: 'hide', claws: true, grip: true })
      const head = s.joint(s.root, 'head', [0.015, 1.27, 0.179], 0, [0.17, -0.21, -0.13])
      s.ellipsoid(head, hide, [0, 0.049, -0.035], [0.231, 0.185, 0.208], [0.11, 0, 0.03], 'hide')
      s.tube(head, 0xa28b74, [[0, -0.022, 0.094], [0, -0.046, 0.216], [0, -0.083, 0.351]], [0.142, 0.114, 0.084], 'hide')
      s.ellipsoid(head, ink, [0, -0.077, 0.368], [0.087, 0.054, 0.043])
      const jaw = s.joint(head, 'jaw', [0, -0.107, 0.035], 0, [0.29, 0, 0])
      s.tube(jaw, hide, [[0, -0.008, 0], [0, -0.068, 0.117], [0, -0.035, 0.277]], [0.1, 0.078, 0.081], 'hide')
      for (const side of sides) {
        s.relief(head, 0x674b42, [[-0.101, -0.058], [-0.104, 0.089], [0.043, 0.27], [0.113, 0.110],
          [0.089, -0.086]], 0.082, [side * 0.196, 0.15, -0.082], [0.15, side * 0.37, -side * 0.31], 'hide')
        socketEye(s, head, [side * 0.131, 0.044, 0.152], [0.067, 0.05, 0.038], 0xffac58, side * 0.53, side * 0.42)
        s.tube(jaw, bone, [[side * 0.073, -0.041, 0.21], [side * 0.077, 0.048, 0.254], [side * 0.091, 0.095, 0.215]],
          [0.032, 0.022, 0.004])
      }
      mane(s, head, 0x544049, 0x886656, 0.44)
      plate(s, right, [0, 0.073, -0.02], shoulder, 0x687064, [0.21, 0, -0.21])
      blade(s, left, fang, 0x979383, [0.05, 0.27, 1.82])
    },
  },
  BG25_014: { // Hungering Abomination
    height: 1.81, span: 1.99, motion: 'stride',
    build(s) {
      const flesh = 0xa68267
      loft(s, s.root, flesh, [[1.46, -0.01, -0.146, 0.204, 0.173], [1.33, -0.015, -0.09, 0.508, 0.297],
        [1.07, 0, 0.008, 0.511, 0.38], [0.82, 0.034, 0.03, 0.49, 0.432],
        [0.53, 0.009, -0.034, 0.377, 0.286], [0.43, -0.011, -0.121, 0.255, 0.182]], 'hide')
      feet(s, poses.strain, 0.54, 0.229, 0.147, flesh, 0x74544b)
      const [left, right] = arms(s, poses.strain, { y: 1.217, spread: 0.451, z: -0.05, width: 0.177,
        color: flesh, hands: 0x99715d, finish: 'hide', claws: true })
      s.ellipsoid(s.root, ink, [0.021, 0.923, 0.355], [0.319, 0.247, 0.18], [-0.11, 0, 0.18])
      s.torus(s.root, 0x814953, [0.019, 0.924, 0.435], 0.239, 0.074, [-0.11, 0, 0.18], 'hide')
      for (const side of sides) for (const x of [-0.16, -0.066, 0.043, 0.143]) {
        const y = 0.924 + side * (0.208 - x * x * 1.7) + x * 0.1
        s.tube(s.root, bone, [[x, y, 0.46], [x + 0.018, y - side * 0.081, 0.531],
          [x + 0.018, y - side * 0.117, 0.558]], [0.048, 0.031, 0.006])
      }
      corpseHead(s, s.root, [-0.12, 1.492, 0.072], { color: flesh, ridge: 0xb79971, light: 0xffa464,
        size: 0.89, stretch: [1.2, 0.83, 0.94], rotation: [0.23, 0.16, 0.12], bite: 0.39 })
      stitches(s, s.root, [[-0.38, 1.196, 0.205], [-0.306, 1.266, 0.221], [-0.209, 1.318, 0.238],
        [-0.103, 1.337, 0.231], [0.008, 1.345, 0.209]], bone, 0.044)
      plate(s, right, [0.04, 0.079, 0.02], shoulder, 0x7f534c, [0, -0.3, -0.24])
      s.socket(left, 'impact', [0, 0, 0.19])
    },
  },
  BG25_020: { // Sister Deathwhisper
    height: 1.94, span: 1.90, lift: 0.12, motion: 'hover',
    build(s) {
      const robe = 0x4e4478
      specter(s, robe, [[1.48, 0, -0.037, 0.191, 0.17], [1.351, -0.025, -0.043, 0.292, 0.184],
        [1.06, -0.025, 0.05, 0.192, 0.157], [0.81, 0.02, 0.011, 0.243, 0.191],
        [0.53, 0.03, -0.05, 0.36, 0.23], [0.18, 0.092, -0.122, 0.43, 0.243]], lavender,
      [[-0.023, 0.593, -0.14], [-0.1, 0.309, -0.239], [-0.32, 0.184, -0.31], [-0.43, 0.278, -0.412]])
      const head = skull(s, s.root, [0, 1.637, 0.071], { shape: 'long', size: 0.91, color: 0xb8bacb, light: lavender })
      hood(s, head, 0x33264d, 0x9678ae, 0.453, 0.073)
      rag(s, s.root, [0.023, 1.171, 0.177], [0.158, 0.902, 0.069], 0x7861a4, [-0.092, 0, -0.12])
      const [left, right] = arms(s, poses.serve, { y: 1.313, spread: 0.27, z: 0.027, width: 0.099,
        color: robe, hands: bone, grip: true })
      for (const side of sides) {
        s.tube(s.root, 0xa7b9cb, [[side * 0.164, 1.34, 0.069], [side * 0.304, 1.489, 0.104],
          [side * 0.462, 1.515, 0.065], [side * 0.543, 1.691, -0.024]], [0.10, 0.10, 0.067, 0.005])
        gem(s, s.root, [side * 0.291, 1.414, 0.168], [0.068, 0.119, 0.048], lavender)
      }
      const book = s.group(left, [-0.024, 0.044, 0.09], [0.50, -0.14, -0.25])
      for (const side of sides) {
        s.bevel(book, 0x6d437e, [side * 0.153, -0.02, 0], [0.314, 0.073, 0.43], [0, 0, side * 0.18], 'metal')
        s.bevel(book, ivory, [side * 0.143, 0.028, 0], [0.279, 0.044, 0.385], [0, 0, side * 0.16], 'cloth')
      }
      gem(s, book, [0, 0.08, 0.046], [0.079, 0.098, 0.059], lavender, front)
      const tip = staff(s, right, -0.48, 0.47, 0x464356)
      skull(s, tip, [0, 0.10, 0.037], { size: 0.48, shape: 'squat', light: lavender })
      s.socket(book, 'cast', [0, 0.19, 0.06])
    },
  },
  BG25_022: { // Scarlet Skull
    height: 1.55, span: 1.56, motion: 'stride',
    build(s) {
      const red = 0xa92d3c
      ribs(s, s.root, [0, 0.861, 0.018], [0.87, 0.83, 0.84])
      feet(s, poses.brace, 0.566, 0.136, 0.075, bone, bone, 'matte', true)
      const [left, right] = arms(s, poses.brace, { y: 1.059, spread: 0.223, width: 0.086,
        color: bone, hands: bone, skeletal: true, grip: true })
      const head = skull(s, s.root, [0.017, 1.251, 0.067], { shape: 'broad', size: 1.05, light: 0xffa561,
        rotation: [0.12, -0.24, -0.13], gape: 0.27 })
      rag(s, head, [-0.11, 0.13, 0.008], [0.138, 0.66, 0.078], red, [0.32, 1.22, -0.24])
      const scarf = s.group(s.root, [0, 1.151, 0.034])
      scarf.scale.z = 0.79
      s.lathe(scarf, red, [0, 0, 0], [[0.145, -0.112], [0.256, -0.077], [0.267, -0.016],
        [0.212, 0.044], [0.137, 0.056]], undefined, 'cloth')
      plate(s, s.root, [0.258, 1.042, 0.121], shoulder, red, [0.06, 0.42, -0.33])
      rag(s, s.root, [0.039, 0.733, 0.15], [0.144, 0.48, 0.068], red, [0.02, 0.13, 0.21])
      blade(s, right, fang, 0xb6a190, [0.11, 0.27, -0.68])
      candle(s, left, [-0.015, 0.041, 0.135], 0.56)
    },
  },
  BG25_023: { // Soulsplitter
    height: 1.94, span: 1.91, lift: 0.13, motion: 'hover',
    build(s) {
      const armor = 0x375968
      specter(s, 0x326c77, [[1.50, 0, -0.02, 0.198, 0.133], [1.335, 0, 0.01, 0.366, 0.188],
        [1.07, 0.018, 0.064, 0.278, 0.177], [0.8, -0.068, 0.015, 0.238, 0.168],
        [0.53, -0.177, -0.042, 0.18, 0.118], [0.31, -0.338, -0.13, 0.098, 0.061]], soul,
      [[-0.013, 0.745, 0.01], [-0.22, 0.498, -0.14], [-0.488, 0.247, -0.215], [-0.61, 0.291, -0.36]])
      helmet(s, s.root, [0.012, 1.586, 0.081], 1.03, armor, soul, 0x528f97, [-0.03, 0.14, -0.15])
      plate(s, s.root, [0.045, 1.161, 0.179], kite.map(([x, y]) => [x * 1.03, y * 0.72]), armor)
      const [left, right] = arms(s, poses.sneak, { y: 1.344, spread: 0.32, z: 0.055, width: 0.118,
        color: armor, hands: 0x8abebd, finish: 'metal', grip: true })
      for (const side of sides) plate(s, s.root, [side * 0.33, 1.38, 0.113], shoulder, armor, [-0.05, side * 0.38, side * -0.45])
      const weapon = blade(s, right, [[-0.06, 0.14], [-0.205, 0.43], [-0.19, 0.75], [0.075, 1.02],
        [0.018, 0.767], [0.206, 0.562], [0.109, 0.312], [0.042, 0.142]], 0x5bb3ba, [0.07, 0.20, -0.56])
      wisp(s, weapon, [[-0.135, 0.30, 0.056], [-0.232, 0.56, 0.07], [-0.119, 0.837, 0.058],
        [0.089, 1.035, 0.031]], 0.043, teal, soul)
      flame(s, left, [-0.042, 0.033, 0.079], 0.67, teal, soul)
    },
  },
  BG25_033: { // Corpse Refiner
    height: 1.70, span: 1.75, motion: 'stride',
    build(s) {
      const coat = 0x477c70
      loft(s, s.root, coat, [[1.35, 0.04, -0.01, 0.166, 0.143], [1.237, 0.032, -0.04, 0.318, 0.213],
        [0.967, 0.022, -0.017, 0.252, 0.189], [0.773, -0.006, -0.012, 0.226, 0.161],
        [0.47, -0.026, -0.093, 0.31, 0.205]], 'cloth')
      feet(s, poses.serve, 0.65, 0.146, 0.101, 0x74636b, leather)
      const [left, right] = arms(s, poses.serve, { y: 1.188, spread: 0.274, width: 0.103,
        color: coat, hands: 0x9ea780, grip: true })
      const head = corpseHead(s, s.root, [0.033, 1.45, 0.039], { color: 0x9ea780, ridge: 0xbbad8e, light: venom,
        stretch: [0.85, 1.07, 1], rotation: [0.03, -0.21, -0.11] })
      s.relief(head, 0x503347, [[-0.335, 0.057], [-0.246, 0.181], [-0.073, 0.325], [0.064, 0.31],
        [0.201, 0.197], [0.324, 0.197], [0.269, 0.061], [-0.014, 0.093]], 0.117, [0, 0.043, 0.037], undefined, 'cloth')
      gem(s, head, [-0.069, 0.214, 0.11], [0.07, 0.086, 0.039], amber)
      belt(s, s.root, [0, 0.801, -0.013], 0.253, 0.197, leather)
      rag(s, s.root, [0.068, 1.12, 0.208], [0.145, 0.69, 0.068], 0xb29a65, [0.02, 0.13, -0.16])
      const pan = s.group(left, [0, 0.057, 0.048], [0.2, -0.16, -0.12])
      s.lathe(pan, 0xad7a4c, [0, 0, 0], [[0.015, -0.11], [0.123, -0.088], [0.246, -0.013],
        [0.281, 0.048], [0.25, 0.055], [0.139, -0.01], [0, -0.063]], undefined, 'trim')
      coin(s, pan, [0.077, 0.053, 0.081], 0.104, [0.18, 0, 0.21])
      coin(s, pan, [-0.085, 0.057, 0.013], 0.126, [0.21, 0, -0.35])
      const hook = staff(s, right, -0.32, 0.266, steel)
      s.tube(hook, 0xafb4b0, [[0, -0.038, 0], [0.14, 0.034, 0], [0.153, 0.17, 0.012],
        [0.064, 0.229, 0.021], [-0.039, 0.144, 0.035]], [0.067, 0.059, 0.048, 0.033, 0.004], 'metal')
    },
  },
  BG25_050: { // Sun Giant Guardian / Colossus of the Sun
    height: 2.03, span: 1.98, motion: 'stride',
    build(s) { colossus(s, false) },
  },
  BG26_ICC_705: { // Bonemare
    height: 1.89, span: 1.95, motion: 'bound',
    build(s) {
      const mount = horse(s, 'bonemare')
      for (const side of sides) {
        const crest = s.joint(mount, 'crest', [side * 0.163, 1.00, -0.27], side, [0.16, side * 0.37, 0])
        s.tube(crest, bone, [[0, 0, 0], [side * 0.093, 0.16, -0.07], [side * 0.179, 0.31, -0.149],
          [side * 0.203, 0.57, -0.29]], [0.108, 0.083, 0.054, 0.006])
        gem(s, crest, [0.022 * side, 0.08, 0.072], [0.077, 0.112, 0.046], lavender)
      }
    },
  },
  BG20_HERO_280_Buddy: { // Living Nightmare
    height: 1.93, span: 1.80, lift: 0.15, motion: 'fly',
    build(s) {
      const shadow = 0x342b58
      const shade = 0x634783
      const glare = 0xed8bd8
      specter(s, shadow, [[1.383, 0, 0.01, 0.172, 0.139], [1.25, 0.02, 0.015, 0.314, 0.215],
        [1.006, 0.064, 0.051, 0.249, 0.166], [0.79, 0.044, -0.057, 0.203, 0.148],
        [0.48, -0.024, -0.162, 0.165, 0.118], [0.29, -0.14, -0.246, 0.057, 0.055]], glare,
      [[0.02, 0.94, -0.15], [0.18, 0.54, -0.28], [0.08, 0.27, -0.374], [-0.14, 0.2, -0.512]])
      const head = ghostFace(s, [0.042, 1.475, 0.183], 0x7670aa, glare, 1.06, [0.09, -0.11, 0.11])
      for (const side of sides) {
        s.tube(head, shadow, [[side * 0.128, 0.09, -0.052], [side * 0.21, 0.216, -0.072],
          [side * 0.295, 0.406, -0.091], [side * 0.195, 0.553, -0.134]], [0.095, 0.084, 0.052, 0.004], 'hide')
        batWing(s, s.root, [side * 0.241, 1.266, -0.179], side, 0.72, shade, shadow)
        arm(s, s.root, side, [side * 0.245, 1.251, 0.064], [side * 0.20, -0.18, 0.09],
          [side * 0.365, -0.132 + side * 0.08, 0.31], { color: shadow, end: shade, width: 0.081, claws: true })
      }
      gem(s, s.root, [0.024, 1.085, 0.228], [0.127, 0.173, 0.073], glare)
    },
  },
  BG20_HERO_282_Buddy: { // Monstrosity
    height: 1.83, span: 1.99, motion: 'prowl',
    build(s) {
      const hide = 0x7b8468
      const ridge = 0xa3ab75
      const rind = 0x515a4d
      loft(s, s.root, hide, [[1.48, -0.05, -0.22, 0.093, 0.089], [1.31, -0.086, -0.20, 0.34, 0.312],
        [1.05, -0.004, -0.09, 0.472, 0.408], [0.76, 0.081, 0.014, 0.42, 0.336],
        [0.55, 0.12, -0.03, 0.255, 0.237], [0.42, 0.161, -0.091, 0.131, 0.147]], 'hide')
      feet(s, poses.sneak, 0.60, 0.235, 0.137, hide, rind)
      const club = s.joint(s.root, 'arm', [-0.331, 1.173, -0.088], -1)
      s.tube(club, hide, [[0, 0, 0], [-0.23, -0.133, 0.06], [-0.392, -0.437, 0.239],
        [-0.423, -0.76, 0.348]], [0.218, 0.216, 0.167, 0.189], 'hide')
      s.ellipsoid(club, rind, [-0.422, -0.798, 0.361], [0.236, 0.24, 0.22], [-0.25, 0.22, -0.24], 'hide')
      s.torus(club, gold, [-0.408, -0.648, 0.297], 0.182, 0.039, [1.03, 0, 0.15], 'trim')
      const eyeHand = arm(s, s.root, 1, [0.384, 1.013, 0.015], [0.234, -0.262, -0.058], [0.34, -0.02, 0.338],
        { color: hide, width: 0.118, end: ridge, claws: true })
      gem(s, eyeHand, [0.009, 0.052, 0.135], [0.107, 0.12, 0.069], 0xd3e970)
      const head = corpseHead(s, s.root, [0.13, 1.351, 0.254], { color: hide, ridge, light: venom,
        size: 0.96, stretch: [1.09, 0.66, 1.17], rotation: [-0.10, -0.17, -0.22], bite: 0.37 })
      socketEye(s, head, [-0.03, 0.114, 0.146], [0.066, 0.058, 0.046], venom, -0.07, -0.17)
      for (const [x, y, z, a] of [[-0.25, 1.181, -0.147, 0.72], [-0.11, 1.372, -0.224, 0.58],
        [0.12, 1.32, -0.301, -0.37], [0.32, 1.092, -0.286, -0.72]]) {
        s.tube(s.root, bone, [[x, y, z], [x - a * 0.13, y + 0.18, z - 0.044],
          [x - a * 0.21, y + 0.317, z - 0.12]], [0.079, 0.057, 0.008])
      }
      stitches(s, s.root, [[-0.183, 0.944, 0.275], [-0.12, 0.883, 0.344], [-0.032, 0.829, 0.365],
        [0.089, 0.734, 0.31], [0.172, 0.683, 0.269]], bone, 0.050)
    },
  },
  BG22_HERO_001_Buddy: { // Spirit Raptor
    height: 1.83, span: 1.96, lift: 0.06, motion: 'bound',
    build(s) {
      const hide = 0x5a98a7
      const pale = 0x91bfbb
      const stance = s.group(s.root, [0, 0, 0], [0, -0.53, 0])
      const tail = s.joint(stance, 'tail', [0, 0.73, -0.28])
      wisp(s, tail, [[0, 0, 0], [-0.091, -0.01, -0.271], [-0.279, 0.135, -0.49],
        [-0.377, 0.275, -0.749], [-0.303, 0.265, -0.94]], 0.156, hide, frost)
      s.ellipsoid(stance, hide, [0, 0.795, -0.087], [0.243, 0.27, 0.436], [-0.29, 0, 0], 'hide')
      s.tube(stance, hide, [[0, 0.815, 0.13], [0.017, 0.973, 0.268], [0.034, 1.28, 0.295],
        [0.053, 1.367, 0.415]], [0.208, 0.149, 0.099, 0.117], 'hide')
      for (const side of sides) {
        const thigh = s.joint(stance, 'leg', [side * 0.171, 0.791, -0.154], side)
        const advance = side * 0.155
        s.tube(thigh, hide, [[0, 0, 0], [side * 0.109, -0.239, 0.187 + advance],
          [side * 0.10, -0.44, -0.098 + advance], [side * 0.129, -0.676, 0.112 + advance]],
        [0.148, 0.112, 0.063, 0.045], 'hide')
        for (const toe of [-1, 0, 1]) {
          s.tube(thigh, pale, [[side * 0.129, -0.676, 0.112 + advance], [side * 0.129 + toe * 0.092, -0.717, 0.239 + advance],
            [side * 0.129 + toe * 0.116, -0.697 - Math.abs(toe) * 0.019, 0.353 + advance]], [0.034, 0.031, 0.006])
        }
        arm(s, stance, side, [side * 0.146, 0.989, 0.245], [side * 0.113, -0.22, 0.068], [side * 0.171, -0.245, 0.293],
          { color: hide, end: pale, width: 0.056, claws: true })
        for (const [y, z] of [[0.997, 0.012], [0.904, -0.15], [0.85, -0.286]]) {
          s.tube(stance, pale, [[side * 0.018, y + 0.08, z], [side * 0.145, y + 0.048, z + 0.033],
            [side * 0.212, y - 0.059, z + 0.068]], [0.034, 0.041, 0.007])
        }
      }
      const head = s.joint(stance, 'head', [0.046, 1.331, 0.364], 0, [0.11, -0.12, -0.06])
      s.ellipsoid(head, hide, [0, 0.058, 0.073], [0.153, 0.143, 0.215], [0.23, 0, 0], 'hide')
      s.tube(head, pale, [[0, 0.027, 0.116], [0, -0.009, 0.265], [0, -0.041, 0.414]], [0.126, 0.10, 0.073])
      const jaw = s.joint(head, 'jaw', [0, -0.072, 0.058], 0, [0.32, 0, 0])
      s.tube(jaw, hide, [[0, 0, 0], [0, -0.051, 0.177], [0, -0.021, 0.334]], [0.123, 0.079, 0.053], 'hide')
      for (const side of sides) {
        socketEye(s, head, [side * 0.112, 0.07, 0.203], [0.073, 0.039, 0.038], frost, side * 0.79, side * 0.45)
        s.tube(head, hide, [[side * 0.076, 0.11, 0.091], [side * 0.097, 0.221, -0.052],
          [side * 0.119, 0.256, -0.23]], [0.078, 0.055, 0.005], 'hide')
      }
      const elements = s.joint(stance, 'orbit', [0, 0.87, -0.13])
      for (const [x, y, z, color] of [[-0.32, 0.24, 0.08, frost], [0.27, 0.29, 0.065, amber],
        [-0.18, 0.18, -0.44, venom], [0.23, 0.18, -0.398, lavender]]) {
        gem(s, elements, [x, y, z], [0.064, 0.093, 0.052], color, [0, 0, x])
      }
    },
  },
  BG23_HERO_306_Buddy: { // Nathanos Blightcaller
    height: 1.94, span: 1.73, motion: 'stride',
    build(s) {
      const burgundy = 0x72394a
      const mail = 0x544d61
      const skin = 0x9a9a91
      loft(s, s.root, mail, [[1.49, 0, -0.034, 0.129, 0.121], [1.349, 0.008, -0.018, 0.337, 0.204],
        [1.125, 0.012, -0.026, 0.27, 0.178], [0.837, 0.012, -0.04, 0.221, 0.162],
        [0.714, 0.03, -0.064, 0.201, 0.143]], 'metal')
      feet(s, poses.sneak, 0.823, 0.167, 0.105, mail, 0x44313e)
      const [left, right] = arms(s, poses.sneak, { y: 1.355, spread: 0.303, width: 0.116,
        color: mail, hands: skin, finish: 'metal', grip: true })
      const head = corpseHead(s, s.root, [0.018, 1.582, 0.08], { color: skin, ridge: 0xb2a49e, light: 0xff756c,
        size: 0.95, stretch: [0.82, 1.13, 0.88], rotation: [0.06, -0.19, -0.08], bite: 0.01 })
      hood(s, head, 0x442938, burgundy, 0.332, -0.048)
      rag(s, s.root, [-0.048, 1.39, -0.18], [0.383, 1.06, 0.112], burgundy, [0.30, 0.17, -0.17])
      for (const side of sides) plate(s, s.root, [side * 0.334, 1.402, 0.114], shoulder, burgundy, [0.09, side * 0.29, -side * 0.31])
      const bow = s.group(right, [0.012, -0.061, 0.048], [0.24, -0.40, -0.63])
      s.tube(bow, 0xaf816a, [[-0.111, -0.622, 0.011], [0.102, -0.449, 0.007], [0.183, -0.197, 0],
        [0.064, 0, 0], [0.182, 0.223, 0], [0.096, 0.442, 0.015], [-0.133, 0.655, 0.021]],
      [0.018, 0.046, 0.049, 0.057, 0.049, 0.046, 0.014], 'metal')
      s.tube(bow, 0xd7c4a6, [[-0.111, -0.622, 0.011], [-0.187, 0.011, 0.075], [-0.133, 0.655, 0.021]], 0.012)
      s.tube(bow, burgundy, [[0.085, -0.132, 0], [0.064, 0, 0], [0.091, 0.129, 0]], [0.056, 0.069, 0.055], 'hide')
      s.socket(bow, 'impact', [0.13, 0, 0.13])
      blade(s, left, fang, 0x969996, [0.61, -0.16, 2.25])
      belt(s, s.root, [0.02, 0.832, -0.019], 0.23, 0.177, leather)
    },
  },
  BG25_HERO_100_Buddy: { // Festergut
    height: 1.80, span: 1.99, motion: 'stride',
    build(s) {
      const skin = 0xb4a065
      const taint = 0xa0a554
      loft(s, s.root, skin, [[1.49, 0.01, -0.119, 0.136, 0.191], [1.324, 0.023, -0.074, 0.409, 0.341],
        [1.064, 0.017, -0.011, 0.486, 0.471], [0.796, -0.015, 0.051, 0.568, 0.507],
        [0.556, -0.024, 0, 0.478, 0.386], [0.406, -0.026, -0.047, 0.291, 0.236]], 'hide')
      feet(s, poses.strain, 0.52, 0.265, 0.132, skin, 0x67584b)
      const [left, right] = arms(s, poses.strain, { y: 1.196, spread: 0.456, z: -0.063, width: 0.164,
        color: skin, hands: 0xa99265, finish: 'hide', grip: true })
      const head = corpseHead(s, s.root, [-0.019, 1.488, 0.052], { color: skin, ridge: 0xc7b480, light: venom,
        size: 0.84, stretch: [1.23, 0.87, 0.95], rotation: [0.06, -0.11, -0.12], bite: 0.27 })
      s.tube(head, taint, [[-0.154, 0.116, -0.08], [-0.211, 0.225, -0.099], [-0.209, 0.358, -0.078]],
        [0.061, 0.079, 0.04], 'hide')
      for (const [i, [x, y, z, r]] of [[-0.303, 0.97, 0.392, 0.116], [-0.197, 0.821, 0.487, 0.151],
        [-0.057, 1.107, 0.415, 0.131], [0.292, 0.681, 0.382, 0.127], [0.36, 0.849, 0.354, 0.102]].entries()) {
        s.ellipsoid(s.root, taint, [x, y, z], [r, r * 0.89, r * 0.57], [0, x, z], 'hide')
        s.ellipsoid(s.root, i % 2 ? 0xd1f078 : 0xc6cf73, [x - 0.023, y + 0.029, z + r * 0.50],
          [r * 0.57, r * 0.51, r * 0.31], undefined, i % 2 ? 'glow' : 'hide')
      }
      stitches(s, s.root, [[0.36, 1.204, 0.274], [0.28, 1.116, 0.385], [0.228, 0.99, 0.455],
        [0.163, 0.851, 0.523], [0.073, 0.70, 0.501], [-0.064, 0.594, 0.438]], bone, 0.049)
      const hook = staff(s, left, -0.24, 0.05, 0x584a58)
      s.tube(hook, steel, [[0, -0.02, 0], [-0.17, 0.072, 0.02], [-0.247, 0.236, 0.05],
        [-0.111, 0.307, 0.066], [-0.052, 0.219, 0.082]], [0.069, 0.066, 0.05, 0.034, 0.004], 'metal')
      vial(s, right, [0.045, -0.055, 0.092], 1.09, venom, [0.12, 0, -0.41])
    },
  },
  BG25_HERO_103_Buddy: { // Shadowy Construct
    height: 1.83, span: 1.73, lift: 0.13, motion: 'hover',
    build(s) {
      const metal = 0x51466e
      specter(s, 0x494060, [[1.49, 0, -0.025, 0.175, 0.12], [1.292, -0.02, -0.053, 0.34, 0.217],
        [1.065, 0.023, 0.023, 0.371, 0.239], [0.85, 0.036, 0.012, 0.25, 0.182],
        [0.58, -0.082, -0.041, 0.137, 0.123], [0.317, -0.21, -0.206, 0.082, 0.063]], lavender,
      [[-0.127, 0.59, -0.045], [-0.209, 0.39, -0.264], [-0.443, 0.22, -0.374], [-0.627, 0.322, -0.429]])
      const mask = s.joint(s.root, 'head', [0.017, 1.528, 0.069], 0, [0.12, -0.18, 0.02])
      cowlMask(s, mask, metal, lavender, 1.3)
      s.facet(mask, 0x725e8c, [0, 0.163, -0.022], [0.237, 0.34, 0.167], [0.16, 0, 0], 'metal')
      for (const side of sides) {
        const construct = s.joint(s.root, 'arm', [side * 0.36, side < 0 ? 1.262 : 1.17, -0.038], side)
        const stones: readonly Point[] = [[side * 0.12, 0, 0.013], [side * 0.27, -0.157, 0.17], [side * 0.27, -0.309, 0.32]]
        for (const [i, point] of stones.entries()) {
          s.facet(construct, metal, point, i === 0 ? [0.199, 0.249, 0.174] : [0.147, 0.139, 0.158],
            [-0.30, side * 0.31, side * (i * -0.49 + 0.18)], 'metal')
          gem(s, construct, [point[0], point[1], point[2] + 0.12], [0.065, 0.098, 0.059], lavender)
        }
        wisp(s, construct, [[0, 0.025, 0], ...stones], 0.095, violet, lavender)
      }
      plate(s, s.root, [0.01, 1.124, 0.238], kite.map(([x, y]) => [x * 0.80, y * 0.74]), metal)
      gem(s, s.root, [0.015, 1.16, 0.315], [0.106, 0.177, 0.084], lavender)
    },
  },
  TB_BaconShop_HERO_25_Buddy: { // Unearthed Underling
    height: 1.33, span: 1.72, motion: 'stalk',
    build(s) {
      const earth = 0x654a49
      const cloak = 0x6b5367
      loft(s, s.root, earth, [[0.24, -0.12, 0.015, 0.083, 0.082], [0.192, -0.016, 0.022, 0.32, 0.22],
        [0.102, 0.019, 0.019, 0.511, 0.349], [0.035, 0.021, 0.034, 0.592, 0.409]], 'matte')
      loft(s, s.root, cloak, [[0.78, -0.121, -0.08, 0.119, 0.107], [0.682, -0.105, -0.056, 0.278, 0.174],
        [0.44, -0.069, 0.053, 0.277, 0.195], [0.145, -0.025, 0.119, 0.216, 0.17]], 'cloth')
      const head = skull(s, s.root, [-0.15, 0.897, 0.156], { shape: 'squat', size: 1.09, color: 0xc5b79a,
        light: 0xff976c, rotation: [-0.24, 0.22, -0.21], gape: 0.38 })
      hood(s, head, cloak, 0x9d7b85, 0.288, -0.081)
      const [left, right] = arms(s, poses.shamble, { y: 0.612, spread: 0.185, z: 0.085, width: 0.092,
        color: cloak, hands: bone, claws: true })
      for (const [x, y, z, a] of [[-0.44, 0.10, 0.11, 0.37], [-0.37, 0.06, 0.27, -0.48], [-0.13, 0.116, 0.34, 0.34],
        [0.24, 0.119, 0.25, -0.39], [0.41, 0.089, 0.15, 0.13], [0.49, 0.055, -0.03, -0.18]]) {
        s.facet(s.root, 0x907362, [x, y, z], [0.114, 0.093, 0.121], [0.13, a * 0.81, a])
      }
      coin(s, s.root, [0.261, 0.137, 0.326], 0.091, [0.59, -0.21, 0.27])
      s.socket(right, 'impact', [0, -0.10, 0.18])
      s.torus(left, gold, [0.02, 0.032, 0.006], 0.069, 0.025, front, 'trim')
    },
  },
  TB_BaconShop_HERO_34_Buddy: { // Weebomination
    height: 1.46, span: 1.78, motion: 'stride',
    build(s) {
      const hide = 0xb39b8e
      loft(s, s.root, hide, [[1.13, -0.018, -0.072, 0.202, 0.15], [0.968, -0.012, -0.04, 0.39, 0.27],
        [0.745, 0.009, 0.016, 0.437, 0.365], [0.493, 0.021, 0.019, 0.426, 0.338],
        [0.313, -0.023, -0.05, 0.336, 0.247]], 'hide')
      feet(s, poses.strain, 0.392, 0.194, 0.121, hide, 0x51424c)
      const [left, right] = arms(s, poses.serve, { y: 0.966, spread: 0.349, z: -0.013, width: 0.127,
        color: hide, hands: 0xa8817e, finish: 'hide', grip: true })
      const head = corpseHead(s, s.root, [-0.027, 1.235, 0.125], { color: hide, ridge: 0xcbaba1, light: amber,
        size: 1.12, stretch: [1.08, 0.83, 0.97], rotation: [0.13, -0.19, 0.14], bite: 0.13 })
      stitches(s, head, [[-0.156, 0.124, 0.144], [-0.089, 0.159, 0.157], [-0.021, 0.203, 0.139], [0.056, 0.22, 0.107]], ivory, 0.027)
      stitches(s, s.root, [[-0.251, 0.867, 0.275], [-0.203, 0.727, 0.334], [-0.07, 0.698, 0.384],
        [0.048, 0.612, 0.365], [0.191, 0.584, 0.303], [0.303, 0.52, 0.241]], ivory, 0.044)
      rag(s, s.root, [0.019, 0.63, 0.244], [0.241, 0.38, 0.063], scarlet, [0.04, 0.12, -0.26])
      blade(s, right, cleaver.map(([x, y]) => [x * 1.21, y * 0.86]), 0xaab9ad, [0.1, 0.16, -0.58])
      const chain = s.group(left, [0.019, -0.068, 0.084], [-0.11, 0, -0.14])
      for (const [i, x] of [0, 0.015, 0.043].entries()) {
        s.torus(chain, steel, [x, -i * 0.115, 0], 0.074, 0.021, [0, i % 2 * 1.29, 0.13], 'metal')
      }
      s.tube(chain, gold, [[0.046, -0.26, 0], [0.114, -0.37, 0.028], [0.087, -0.489, 0.044],
        [-0.026, -0.482, 0.059], [-0.076, -0.393, 0.059]], [0.047, 0.047, 0.042, 0.032, 0.006], 'trim')
    },
  },
  TB_BaconShop_HERO_702_Buddy: { // Mawsworn Soulkeeper
    height: 1.84, span: 1.79, motion: 'stride',
    build(s) {
      const armor = 0x4d5b6f
      const robe = 0x3e435b
      loft(s, s.root, robe, [[1.44, 0, -0.06, 0.175, 0.133], [1.29, 0, -0.058, 0.371, 0.232],
        [1.03, 0.02, -0.04, 0.284, 0.187], [0.776, 0.02, 0, 0.268, 0.172],
        [0.41, 0.04, -0.04, 0.406, 0.237]], 'cloth')
      feet(s, poses.brace, 0.639, 0.16, 0.113, armor, steel, 'metal')
      const [left, right] = arms(s, poses.brace, { y: 1.249, spread: 0.321, width: 0.12,
        color: armor, hands: 0xa8adb5, grip: true, finish: 'metal' })
      const head = helmet(s, s.root, [0, 1.511, 0.015], 0.90, armor, soul, 0, [0.11, 0.03, -0.09])
      for (const side of sides) {
        s.tube(head, armor, [[side * 0.134, 0.065, -0.049], [side * 0.201, 0.276, -0.084],
          [side * 0.148, 0.394, -0.078]], [0.065, 0.073, 0.006], 'metal')
        plate(s, s.root, [side * 0.326, 1.30, 0.117], shoulder, armor, [-0.11, side * 0.38, -side * 0.20])
      }
      rag(s, s.root, [0.02, 1.126, 0.162], [0.18, 0.836, 0.07], 0x69748c, [0.02, 0, -0.11])
      lantern(s, left, [-0.017, -0.248, 0.08], 1.28, soul, [0.19, 0.13, 0.22])
      s.socket(left, 'cast', [-0.017, -0.245, 0.14])
      const key = staff(s, right, -0.53, 0.27, armor)
      s.torus(key, gold, [0, 0.125, -0.006], 0.127, 0.042, undefined, 'trim')
      s.bevel(key, gold, [0.057, -0.13, -0.005], [0.164, 0.074, 0.067], undefined, 'trim')
      s.bevel(key, gold, [0.124, -0.102, -0.005], [0.068, 0.11, 0.063], undefined, 'trim')
    },
  },
  TB_BaconShop_HERO_70_Buddy: { // Lil' K.T.
    height: 1.52, span: 1.66, lift: 0.18, motion: 'hover',
    build(s) {
      const cloth = 0x584b83
      specter(s, cloth, [[1.07, 0, -0.018, 0.22, 0.177], [0.89, 0.019, -0.009, 0.331, 0.203],
        [0.72, 0.019, 0.01, 0.253, 0.182], [0.49, -0.038, -0.046, 0.237, 0.159],
        [0.275, -0.151, -0.155, 0.182, 0.097]], frost,
      [[-0.125, 0.474, -0.142], [-0.186, 0.233, -0.192], [-0.341, 0.162, -0.296], [-0.41, 0.249, -0.39]])
      const head = skull(s, s.root, [0.026, 1.182, 0.122], { shape: 'squat', size: 1.33, color: 0xd2cbc2,
        rotation: [0.10, -0.11, -0.10], gape: 0.24 })
      const crown = [[-0.29, -0.035], [-0.253, 0.203], [-0.164, 0.129], [-0.082, 0.197], [0, 0.332],
        [0.091, 0.196], [0.168, 0.136], [0.241, 0.208], [0.29, -0.025]] as const
      plate(s, head, [0, 0.092, -0.072], crown, 0x58618e)
      gem(s, head, [0, 0.235, 0.164], [0.078, 0.114, 0.060], frost)
      for (const side of sides) {
        s.tube(s.root, 0x88a4c6, [[side * 0.13, 0.923, 0.13], [side * 0.276, 1.039, 0.046],
          [side * 0.428, 1.075, 0.002], [side * 0.482, 1.188, -0.055]], [0.086, 0.087, 0.055, 0.006], 'metal')
        arm(s, s.root, side, [side * 0.257, 0.902, 0.016], [side * 0.091, -0.214, 0.126], [side * 0.082, -0.158, 0.313],
          { color: cloth, end: bone, width: 0.072, finish: 'cloth' })
      }
      const phylactery = s.joint(s.root, 'orbit', [0, 0.742, 0.391])
      s.torus(phylactery, gold, [0, 0.004, 0], 0.135, 0.023, [0.42, 0.22, 0], 'trim')
      gem(s, phylactery, [0, 0, 0], [0.092, 0.151, 0.1], frost)
      s.socket(phylactery, 'cast', [0, 0.04, 0.041])
    },
  },
  BG25_010t: { // Helping Hand
    height: 1.51, span: 1.57, lift: 0.085, motion: 'hover',
    build(s) { helpingHand(s, s.root, [0, 0.21, 0], 1, true, [-0.29, -0.33, -0.37]) },
  },
  BG25_HERO_100pt: { // Putricide's Creation
    height: 1.70, span: 1.91, motion: 'stalk',
    build(s) {
      const hide = 0x838f7a
      const purple = 0x665575
      loft(s, s.root, hide, [[1.447, -0.104, -0.055, 0.122, 0.118], [1.243, -0.08, -0.064, 0.408, 0.262],
        [0.984, 0.003, 0.034, 0.375, 0.327], [0.768, 0.081, 0.036, 0.344, 0.268],
        [0.554, 0.051, -0.059, 0.253, 0.197]], 'hide')
      leg(s, s.root, -1, [-0.155, 0.625, -0.034], [-0.084, -0.302, 0.146], [-0.15, -0.535, 0.229],
        { color: bone, width: 0.102, skeletal: true })
      leg(s, s.root, 1, [0.225, 0.65, 0.02], [0.099, -0.316, -0.019], [0.136, -0.547, -0.203],
        { color: purple, end: leather, width: 0.141, finish: 'hide' })
      const heavy = s.joint(s.root, 'arm', [-0.37, 1.212, -0.053], -1)
      s.tube(heavy, purple, [[0, 0, 0], [-0.208, -0.181, -0.02], [-0.387, -0.15, 0.077], [-0.44, -0.26, 0.302]],
        [0.174, 0.143, 0.13, 0.093], 'hide')
      helpingHand(s, heavy, [-0.419, -0.32, 0.244], 0.57, false, [0.45, -0.28, 2.37])
      const right = arm(s, s.root, 1, [0.281, 1.106, 0.063], [0.246, -0.194, 0.13], [0.364, -0.144, 0.31],
        { width: 0.11, color: bone, skeletal: true, claws: true })
      vial(s, right, [0.04, -0.055, 0.125], 0.77, venom, [0.16, 0.07, -0.39])
      const head = corpseHead(s, s.root, [-0.097, 1.429, 0.121], { color: hide, ridge: 0xb0ad8e, light: venom,
        stretch: [1.10, 0.87, 0.95], rotation: [0.21, 0.12, 0.19], bite: 0.41 })
      plate(s, head, [-0.133, 0.095, 0.13], shoulder.map(([x, y]) => [x * 0.53, y * 0.57]), purple, [-0.16, -0.41, -0.16])
      stitches(s, s.root, [[-0.275, 1.175, 0.207], [-0.206, 1.043, 0.299], [-0.106, 0.958, 0.355],
        [0.019, 0.808, 0.318], [0.112, 0.734, 0.258]], ivory, 0.048)
      vial(s, s.root, [0.3, 1.185, -0.102], 1.10, 0xadff8d, [0.22, 0.12, -0.41])
      s.tube(s.root, gold, [[0.335, 1.376, -0.073], [0.231, 1.524, -0.265], [0.047, 1.39, -0.278],
        [-0.022, 1.169, -0.293]], [0.038, 0.045, 0.046, 0.044], 'trim')
    },
  },
  BG26_CFM_636: { // Shadow Rager
    height: 1.69, span: 1.72, lift: 0.14, motion: 'hover',
    build(s) {
      const smoke = 0x483263
      const light = 0xe7a5fa
      specter(s, smoke, [[1.373, -0.044, -0.029, 0.139, 0.13], [1.219, -0.054, 0.025, 0.361, 0.202],
        [1.017, -0.016, 0.087, 0.389, 0.216], [0.791, 0.034, 0.043, 0.248, 0.182],
        [0.587, 0.13, -0.012, 0.177, 0.114], [0.38, 0.235, -0.114, 0.07, 0.051]], light,
      [[0.143, 0.678, -0.026], [0.264, 0.434, -0.145], [0.465, 0.277, -0.236], [0.61, 0.365, -0.31]])
      const head = s.joint(s.root, 'head', [-0.092, 1.31, 0.167], 0, [0.18, 0.08, 0.17])
      s.relief(head, 0x816193, [[-0.252, 0.093], [-0.158, 0.193], [-0.048, 0.158], [0.102, 0.22],
        [0.213, 0.141], [0.182, -0.047], [0.124, -0.124], [0.012, -0.09], [-0.116, -0.187], [-0.221, -0.068]],
      0.17, [0, 0, 0.024], [0.13, 0, -0.15], 'metal')
      for (const side of sides) {
        socketEye(s, head, [side * 0.105, 0.045, 0.131], [0.077, 0.032, 0.037], light, side * 0.23, side * 0.42)
        const flare = s.joint(s.root, 'arm', [side * 0.27, side < 0 ? 1.219 : 0.998, 0.022], side)
        wisp(s, flare, [[0, 0, 0], [side * 0.21, 0.096, 0.11], [side * 0.37, 0.247, 0.059],
          [side * 0.46, 0.492 + side * 0.10, -0.126]], 0.151, smoke, light)
        wisp(s, flare, [[side * 0.15, 0.03, -0.029], [side * 0.39, -0.036, 0.11],
          [side * 0.52, 0.075, 0.206]], 0.092, 0x7955a1, lavender)
      }
      const crest = s.joint(head, 'crest', [0, 0.097, -0.069])
      wisp(s, crest, [[0, 0, 0], [0.058, 0.205, -0.082], [0.154, 0.397, -0.184],
        [0.063, 0.54, -0.247]], 0.158, 0x78569c, light)
      s.torus(s.root, gold, [0.055, 0.757, 0.015], 0.229, 0.031, [1.38, -0.24, -0.14], 'trim')
      gem(s, s.root, [-0.01, 1.034, 0.307], [0.092, 0.143, 0.077], lavender, [-0.08, 0.09, 0.17])
    },
  },
  BG26_FP1_005: { // Shade of Naxxramas
    height: 1.86, span: 1.68, lift: 0.13, motion: 'hover',
    build(s) {
      const cloth = 0x3c4958
      const jade = 0x67ab9b
      specter(s, cloth, [[1.55, 0, -0.036, 0.194, 0.129], [1.36, -0.017, -0.023, 0.329, 0.192],
        [1.07, -0.015, 0.012, 0.247, 0.149], [0.77, 0.031, 0.002, 0.24, 0.181],
        [0.48, 0.074, -0.092, 0.326, 0.191], [0.21, 0.11, -0.218, 0.25, 0.147]], soul,
      [[0.168, 0.637, -0.11], [0.259, 0.375, -0.175], [0.354, 0.254, -0.284], [0.481, 0.374, -0.369]])
      const head = s.joint(s.root, 'head', [0, 1.542, 0.049], 0, [0.15, -0.12, -0.04])
      hood(s, head, cloth, jade, 0.501, -0.08)
      cowlMask(s, head, 0x375365, soul, 1.15)
      gem(s, head, [0, 0.179, 0.202], [0.048, 0.095, 0.049], soul)
      for (const side of sides) {
        const talon = arm(s, s.root, side, [side * 0.284, 1.338, 0.009], [side * 0.24, -0.192, -0.071],
          [side * 0.313, -0.035 + side * 0.115, 0.277], { color: cloth, end: jade, width: 0.109, finish: 'cloth', claws: true })
        s.torus(talon, gold, [0, 0.019, 0.031], 0.083, 0.024, front, 'trim')
        s.relief(s.root, 0x627e83, [[-0.143, -0.072], [-0.119, 0.094], [-0.028, 0.149], [0.111, 0.293],
          [0.125, 0.113], [0.179, -0.152], [-0.067, -0.188]], 0.088,
        [side * 0.279, 1.344, 0.127], [0.24, side * 0.28, side * -0.38], 'metal')
      }
      const sign = s.group(s.root, [0.009, 1.018, 0.19], [-0.18, 0, 0.08])
      s.torus(sign, gold, [0, 0, 0], 0.16, 0.025, undefined, 'trim')
      s.tube(sign, soul, [[-0.11, -0.057, 0.024], [0.051, -0.095, 0.032], [0.094, 0.064, 0.029],
        [-0.053, 0.095, 0.028], [0.019, -0.055, 0.038]], 0.015, 'glow')
      s.socket(sign, 'cast', [0, 0.029, 0.051])
    },
  },
  BG26_GIL_513: { // Lost Spirit
    height: 1.39, span: 1.49, lift: 0.21, motion: 'hover',
    build(s) {
      const mist = 0x587eae
      const light = 0xadebff
      specter(s, mist, [[1.054, -0.12, 0.024, 0.17, 0.128], [0.918, -0.116, 0.051, 0.276, 0.199],
        [0.696, -0.022, 0.039, 0.251, 0.168], [0.49, 0.096, -0.056, 0.187, 0.126],
        [0.338, 0.289, -0.156, 0.116, 0.084], [0.397, 0.419, -0.204, 0.026, 0.046]], light,
      [[0.066, 0.616, -0.073], [0.252, 0.426, -0.25], [0.505, 0.417, -0.362], [0.58, 0.61, -0.429]])
      const head = s.joint(s.root, 'head', [-0.13, 1.102, 0.122], 0, [0.17, 0.13, -0.23])
      s.ellipsoid(head, 0xadc8da, [0, 0, 0], [0.244, 0.266, 0.201], undefined, 'matte')
      s.ellipsoid(head, ink, [0.008, -0.132, 0.177], [0.042, 0.054, 0.03], [0.22, 0, -0.09])
      for (const side of sides) {
        socketEye(s, head, [side * 0.094, 0.035, 0.176], [0.082, 0.063, 0.042], light, side * 0.33, side * -0.24)
        s.tube(head, 0xbed9e7, [[side * 0.095, 0.123, 0.141], [side * 0.13, 0.142, 0.147],
          [side * 0.17, 0.142, 0.104]], [0.022, 0.019, 0.009])
      }
      const sleeve = s.joint(s.root, 'arm', [-0.267, 0.877, 0.067], -1)
      s.tube(sleeve, mist, [[0, 0, 0], [-0.165, -0.112, -0.025], [-0.26, -0.091, 0.137]], [0.104, 0.064, 0.041])
      lantern(s, sleeve, [-0.258, -0.293, 0.16], 0.68, light, [-0.09, 0, 0.22])
      const sparks = s.joint(s.root, 'orbit', [-0.09, 0.88, 0.067])
      s.facet(sparks, light, [0.37, 0.37, 0.041], [0.025, 0.049, 0.031], [0.29, 0.04, 0.34], 'glow')
      s.facet(sparks, light, [-0.23, 0.42, -0.14], [0.024, 0.033, 0.025], [-0.16, 0.14, -0.24], 'glow')
    },
  },
  BG26_GIL_616: { // Splitting Festeroot
    height: 1.88, span: 2, motion: 'plant',
    build(s) {
      const bark = 0x705643
      const grain = 0xa28252
      const rot = 0xb89767
      loft(s, s.root, bark, [[1.63, -0.21, -0.027, 0.03, 0.027], [1.48, -0.149, -0.018, 0.22, 0.176],
        [1.25, -0.077, -0.039, 0.36, 0.232], [0.947, 0.015, -0.028, 0.355, 0.288],
        [0.681, 0.054, 0.006, 0.298, 0.219], [0.32, -0.016, -0.032, 0.321, 0.268],
        [0.131, 0.019, 0.014, 0.454, 0.365]], 'hide')
      for (const [x, y, z, a] of [[-0.182, 0.255, 0.018, -0.37], [0.153, 0.277, -0.023, 0.69],
        [-0.05, 0.233, -0.18, -1.96], [0.147, 0.225, -0.154, 2.39], [-0.023, 0.211, 0.158, 0.10]]) {
        const root = s.joint(s.root, 'leg', [x, y, z], Math.sign(x), [0, a, 0])
        barkLimb(s, root, [[0, 0, 0], [0.096, -0.065, 0.14], [0.16, -0.145, 0.31], [0.215, -0.189, 0.479]],
          [0.151, 0.105, 0.06, 0.008], bark, grain)
      }
      for (const side of sides) {
        const branch = s.joint(s.root, 'arm', [side * 0.235 - 0.049, 1.164 + side * 0.09, -0.071], side)
        const fork: Point = [side * 0.339, side < 0 ? 0.106 : 0.311, 0.026]
        barkLimb(s, branch, [[0, 0, 0], [side * 0.174, 0.049, 0.014], fork,
          [side * 0.574, side < 0 ? 0.316 : 0.501, -0.118]], [0.142, 0.126, 0.102, 0.014], bark, grain)
        barkLimb(s, branch, [fork, [side * 0.439, 0.344 + side * 0.08, 0.098],
          [side * 0.385, 0.512 + side * 0.09, 0.159]], [0.069, 0.048, 0.006], rot, grain)
        fungus(s, branch, [side * 0.207, 0.12 + side * 0.06, 0.089], 0.84, 0xbda154, [0.25, 0.17, -side * 0.30])
      }
      const face = s.joint(s.root, 'head', [-0.103, 1.35, 0.19], 0, [0.11, -0.08, 0.18])
      s.relief(face, rot, [[-0.22, 0.145], [-0.208, 0.303], [-0.107, 0.223], [-0.037, 0.411],
        [0.117, 0.235], [0.229, 0.301], [0.216, 0.076], [0.139, -0.163], [0.027, -0.199], [-0.143, -0.163]],
      0.185, [0, 0, -0.008], undefined, 'hide')
      rottenFace(s, face, grain, venom, 1)
      const split = [[-0.024, 1.029, 0.25], [-0.089, 0.877, 0.278], [0.107, 0.749, 0.248],
        [0.089, 0.608, 0.257], [-0.026, 0.52, 0.244], [0.04, 0.35, 0.226]] as const
      s.tube(s.root, ink, split, [0.031, 0.055, 0.062, 0.048, 0.027, 0.006], 'matte')
      s.tube(s.root, venom, split.map(([x, y, z]): Point => [x, y, z + 0.046]), [0.008, 0.016, 0.027, 0.022, 0.009, 0.003], 'glow')
      fungus(s, s.root, [-0.246, 0.52, 0.18], 1.1, 0xc19955, [0.25, 0, 0.52])
      fungus(s, s.root, [-0.299, 0.428, 0.145], 0.74, 0xa28f55, [0.34, 0.16, 0.67])
      gem(s, s.root, [0.21, 0.476, 0.212], [0.091, 0.114, 0.058], venom, [0.24, 0.29, -0.23])
    },
  },
  BG26_ICC_026: { // Grim Necromancer
    height: 1.86, span: 1.72, motion: 'stride',
    build(s) {
      const robe = 0x414866
      loft(s, s.root, robe, [[1.39, 0.01, -0.05, 0.173, 0.132], [1.272, 0.005, -0.036, 0.283, 0.19],
        [1.045, -0.003, -0.047, 0.219, 0.171], [0.793, 0.016, -0.043, 0.205, 0.172],
        [0.48, 0.025, -0.088, 0.335, 0.212], [0.25, 0.036, -0.111, 0.36, 0.239]], 'cloth')
      feet(s, poses.serve, 0.69, 0.14, 0.088, robe, ink)
      const [left, right] = arms(s, poses.serve, { y: 1.253, spread: 0.264, width: 0.094,
        color: robe, hands: 0xadbbc0, grip: true })
      const head = skull(s, s.root, [0.024, 1.47, 0.075], { shape: 'long', size: 0.86, color: 0xb9c0c3,
        light: frost, rotation: [0.08, -0.08, -0.14] })
      hood(s, head, 0x383955, 0x798dad, 0.359, -0.056)
      rag(s, s.root, [0.013, 1.15, 0.173], [0.138, 0.82, 0.078], 0x6b7c9d, [0.07, 0.039, 0.12])
      const trophy = s.joint(left, 'orbit', [0.051, 0.157, 0.087])
      for (const side of sides) {
        skull(s, trophy, [side * 0.13, side * 0.067, 0.016], { size: 0.40, color: 0xaed4db, light: frost,
          rotation: [0.08, side * 0.34, side * -0.17] })
      }
      wisp(s, trophy, [[-0.203, -0.041, 0.055], [-0.063, -0.14, 0.122], [0.177, -0.087, 0.086],
        [0.185, 0.087, -0.039]], 0.039, ice, frost)
      const top = staff(s, right, -0.57, 0.69, steel)
      for (const side of sides) s.tube(top, bone, [[0, 0, 0], [side * 0.116, 0.103, -0.032],
        [side * 0.139, 0.227, -0.045], [side * 0.063, 0.307, -0.061]], [0.055, 0.047, 0.031, 0.004])
      gem(s, top, [0, 0.167, 0.016], [0.078, 0.127, 0.064], frost)
      s.socket(trophy, 'cast', [0, -0.035, 0.139])
    },
  },
  BG26_ICC_028: { // Sunborne Val'kyr
    height: 1.94, span: 2.03, lift: 0.16, motion: 'fly',
    build(s) {
      const bronze = 0xb98751
      const drape = 0xa77055
      const light = 0xffdd8a
      specter(s, drape, [[1.465, 0, 0, 0.162, 0.127], [1.32, 0.022, -0.02, 0.311, 0.17],
        [1.078, 0.017, 0.013, 0.202, 0.154], [0.861, -0.013, -0.01, 0.211, 0.146],
        [0.568, -0.041, -0.075, 0.285, 0.171], [0.34, -0.114, -0.18, 0.127, 0.082]], light,
      [[-0.034, 0.694, -0.071], [-0.192, 0.459, -0.257], [-0.303, 0.25, -0.302], [-0.429, 0.219, -0.413]])
      const head = helmet(s, s.root, [0.009, 1.532, 0.093], 0.84, 0xa38c7a, light, 0, [-0.03, 0.17, 0.05])
      s.torus(head, gold, [0, 0.22, -0.077], 0.268, 0.041, [0.08, 0.04, 0], 'trim')
      s.facet(head, light, [0, 0.478, -0.056], [0.057, 0.113, 0.046], undefined, 'glow')
      for (const side of sides) {
        featherWing(s, s.root, [side * 0.178, 1.294, -0.112], side, 0.722, side > 0 ? 0.70 : 0.53,
          0xd6a775, gold, 0xebc99b, true)
        plate(s, s.root, [side * 0.267, 1.317, 0.089], shoulder, bronze, [0.12, side * 0.33, side * -0.25])
      }
      const [left, right] = arms(s, poses.brace, { y: 1.305, spread: 0.274, z: 0.08, width: 0.084,
        color: bronze, hands: 0xd6bc9b, finish: 'metal', grip: true })
      sunDisc(s, left, [0.02, 0.064, 0.095], 0.202, light, 7)
      const spear = s.group(right, [0.004, 0, 0], [-0.07, 0.17, -0.58])
      const tip = staff(s, spear, -0.81, 0.54, 0x91614b)
      s.facet(tip, 0xffd680, [0, 0.119, 0.01], [0.114, 0.225, 0.049], [0, 0, 0.09], 'trim')
      s.facet(tip, light, [0, 0.112, 0.038], [0.063, 0.174, 0.031], undefined, 'glow')
      s.socket(tip, 'impact', [0, 0.27, 0.044])
    },
  },
  BG26_ICC_065: { // Bone Baron
    height: 1.94, span: 1.78, motion: 'stride',
    build(s) {
      const coat = 0x803e54
      const [left, right] = arms(s, poses.beckon, { y: 1.292, spread: 0.263, width: 0.105,
        color: coat, hands: bone, grip: true })
      ribs(s, s.root, [0, 1.026, 0.042], [0.84, 0.99, 0.84], bone)
      feet(s, poses.beckon, 0.725, 0.14, 0.098, violet, 0x483440)
      rag(s, s.root, [-0.18, 1.195, 0.073], [0.175, 0.95, 0.124], coat, [0.15, -0.39, -0.079])
      rag(s, s.root, [0.17, 1.206, 0.036], [0.177, 0.89, 0.136], coat, [0.21, 0.51, 0.13])
      const head = skull(s, s.root, [0.01, 1.52, 0.083], { shape: 'long', size: 0.96, light: lavender,
        rotation: [-0.075, -0.21, 0.14] })
      const hat = s.group(head, [0.024, 0.22, -0.011], [-0.10, 0.09, -0.18])
      s.lathe(hat, violet, [0, 0, 0], [[0.051, -0.035], [0.257, -0.036], [0.314, 0.012], [0.29, 0.058],
        [0.174, 0.043], [0.181, 0.16], [0.206, 0.293], [0.184, 0.314], [0, 0.313]], undefined, 'cloth')
      s.torus(hat, gold, [0, 0.09, 0], 0.185, 0.027, front, 'trim')
      gem(s, hat, [0, 0.114, 0.177], [0.063, 0.089, 0.057], lavender)
      const scepter = staff(s, right, -0.79, 0.13, 0x533746)
      skull(s, scepter, [0, 0.119, 0.022], { size: 0.53, shape: 'broad', light: lavender })
      coin(s, left, [-0.023, 0.12, 0.121], 0.135, [1.18, -0.32, 0.08])
      for (const side of sides) plate(s, s.root, [side * 0.296, 1.315, 0.096], shoulder, coat, [0.12, side * 0.41, -side * 0.45])
    },
  },
  BG26_LOOT_534: { // Gilded Gargoyle
    height: 1.54, span: 1.97, motion: 'prowl',
    build(s) {
      const stone = 0x78765b
      const gilt = 0xb49a5b
      loft(s, s.root, stone, [[1.177, 0.01, -0.087, 0.172, 0.15], [1.064, 0.019, -0.094, 0.358, 0.208],
        [0.833, -0.01, -0.045, 0.322, 0.233], [0.65, -0.035, -0.066, 0.282, 0.227], [0.466, -0.04, -0.156, 0.17, 0.162]], 'metal')
      for (const side of sides) {
        batWing(s, s.root, [side * 0.230, 0.998, -0.221], side, 0.81, 0x6f6650, gilt)
        leg(s, s.root, side, [side * 0.197, 0.622, -0.107], [side * 0.24, -0.269, 0.171],
          [side * 0.206, -0.518, 0.229], { color: stone, end: gilt, width: 0.113, finish: 'metal', claws: true })
        arm(s, s.root, side, [side * 0.274, 1.008, 0.013], [side * 0.24, -0.207, 0.066],
          [side * (side < 0 ? 0.33 : 0.09), -0.328, 0.348], { color: stone, end: gilt, width: 0.115, finish: 'metal', claws: true })
      }
      const head = s.joint(s.root, 'head', [0.029, 1.19, 0.169], 0, [0.15, -0.14, -0.13])
      s.ellipsoid(head, stone, [0, 0.04, 0], [0.233, 0.174, 0.171], undefined, 'metal')
      s.relief(head, gilt, [[-0.216, 0.112], [-0.177, 0.189], [-0.099, 0.158], [0.017, 0.098],
        [0.186, 0.164], [0.207, 0.101], [0.126, -0.143], [0, -0.184], [-0.139, -0.109]], 0.133,
      [0, -0.025, 0.117], undefined, 'metal')
      for (const side of sides) {
        socketEye(s, head, [side * 0.126, 0.028, 0.198], [0.079, 0.047, 0.043], amber, side * 0.27, side * 0.45)
        s.tube(head, gilt, [[side * 0.149, 0.092, -0.062], [side * 0.232, 0.231, -0.046],
          [side * 0.223, 0.442, -0.105]], [0.083, 0.074, 0.008], 'metal')
      }
      const jaw = s.joint(head, 'jaw', [0, -0.109, 0.087], 0, [0.19, 0, 0])
      s.bevel(jaw, gilt, [0, -0.05, 0.094], [0.26, 0.08, 0.172], [-0.12, 0, 0.10], 'metal')
      const treasure = s.joint(s.root, 'orbit', [0.28, 0.733, 0.511])
      coin(s, treasure, [0, 0, 0], 0.178, [1.20, 0.29, -0.25])
      coin(s, s.root, [-0.458, 0.092, 0.393], 0.093, [0.37, -0.15, 0.56])
    },
  },
  BG26_OG_248: { // Am'gam Rager
    height: 1.53, span: 1.84, motion: 'roll',
    build(s) {
      const rock = 0x65505b
      const magma = 0xff9960
      loft(s, s.root, 0x583b47, [[1.259, -0.099, -0.02, 0.157, 0.137], [1.146, -0.049, -0.111, 0.325, 0.287],
        [0.839, 0.05, -0.033, 0.417, 0.327], [0.56, 0.064, 0.023, 0.357, 0.321],
        [0.316, 0.018, 0.01, 0.35, 0.303], [0.108, -0.033, 0.029, 0.365, 0.31]], 'metal')
      const plates = [[-0.257, 0.967, 0.169, 0.20, 0.267], [0.194, 0.947, 0.193, 0.26, 0.282],
        [-0.25, 0.472, 0.19, 0.23, 0.212], [0.236, 0.418, 0.214, 0.186, 0.233], [-0.074, 0.216, 0.289, 0.179, 0.164]]
      for (const [i, [x, y, z, width, height]] of plates.entries()) {
        s.facet(s.root, i % 2 ? rock : 0x886761, [x, y, z], [width, height, 0.184], [i * 0.28, x, x * 2.4], 'metal')
      }
      const vein: readonly Point[] = [[-0.06, 1.139, 0.213], [-0.093, 0.964, 0.254], [0.089, 0.75, 0.326],
        [-0.045, 0.595, 0.346], [0.079, 0.457, 0.342], [0.093, 0.261, 0.304]]
      s.tube(s.root, gold, vein, [0.041, 0.055, 0.059, 0.064, 0.038, 0.017], 'trim')
      s.tube(s.root, magma, vein.map(([x, y, z]): Point => [x, y, z + 0.04]), [0.014, 0.025, 0.028, 0.024, 0.024, 0.006], 'glow')
      for (const side of sides) {
        const fist = s.joint(s.root, 'arm', [side * 0.303, 0.859 - side * 0.07, 0.03], side)
        s.tube(fist, 0x876863, [[0, 0, 0], [side * 0.222, -0.09, -0.06], [side * 0.347, -0.08 + side * 0.13, 0.181]],
          [0.152, 0.115, 0.094], 'metal')
        s.facet(fist, rock, [side * 0.37, -0.08 + side * 0.13, 0.203], [0.169, 0.232, 0.19], [0.42, side * 0.34, -side * 0.26], 'metal')
        s.facet(fist, magma, [side * 0.416, -0.079 + side * 0.13, 0.342], [0.058, 0.143, 0.051], [0.36, 0, -side * 0.42], 'glow')
      }
      const head = s.joint(s.root, 'head', [-0.064, 1.205, 0.184], 0, [0.19, -0.12, 0.085])
      s.relief(head, rock, [[-0.221, 0.128], [-0.19, 0.243], [0.013, 0.209], [0.202, 0.16], [0.24, -0.014],
        [0.104, -0.119], [-0.043, -0.096], [-0.137, -0.157]], 0.22, [0, 0, 0.01], undefined, 'metal')
      for (const side of sides) socketEye(s, head, [side * 0.116, 0.047, 0.142], [0.079, 0.047, 0.031], magma, side * 0.18, side * 0.33)
      flame(s, head, [0.03, 0.139, -0.075], 0.62, 0xc65849, magma)
    },
  },
  BG26_RLK_117: { // Incorporeal Corporal
    height: 1.74, span: 1.65, lift: 0.16, motion: 'hover',
    build(s) {
      const armor = 0x50748c
      const green = 0x7fd6d0
      loft(s, s.root, armor, [[1.404, -0.04, -0.06, 0.161, 0.12], [1.267, -0.016, -0.008, 0.32, 0.191],
        [1.007, 0.024, 0.018, 0.257, 0.172], [0.817, 0.041, 0.033, 0.212, 0.146]], 'metal')
      const head = skull(s, s.root, [-0.017, 1.499, 0.099], { shape: 'squat', size: 0.89, color: green, light: frost,
        rotation: [-0.04, 0.19, -0.04], gape: 0.33 })
      s.relief(head, armor, [[-0.245, 0.027], [-0.22, 0.152], [-0.123, 0.22], [0.028, 0.202], [0.196, 0.14],
        [0.246, 0.029], [0.095, 0.081], [-0.111, 0.065]], 0.174, [0, 0.073, 0.081], [0, 0, 0.12], 'metal')
      const [left, right] = arms(s, poses.brace, { y: 1.285, spread: 0.273, width: 0.097,
        color: armor, hands: green, finish: 'metal', grip: true })
      for (const side of sides) {
        const trail = s.joint(s.root, 'leg', [side * 0.12 + 0.025, 0.859, 0.038], side)
        wisp(s, trail, [[0, 0, 0], [side * 0.071, -0.178, side * 0.06], [side * 0.066, -0.407, -0.056],
          [side * 0.131, -0.58 + side * 0.09, -0.254]], 0.131, armor, green)
      }
      const thin = sword.map(([x, y]) => [x * 0.78, 0.11 + (y - 0.11) * 0.91] as const)
      const weapon = blade(s, right, thin, 0x91d5d5, [0.043, 0.13, -0.62])
      s.tube(weapon, frost, [[0.024, 0.19, 0.034], [0.003, 0.411, 0.041], [-0.004, 0.678, 0.039]],
        [0.012, 0.022, 0.009], 'glow')
      const badge = plate(s, left, [0.035, -0.033, 0.089], kite.map(([x, y]) => [x * 0.86, y * 0.84]), armor, [0.19, -0.25, 0.15])
      s.relief(badge, green, [[-0.12, 0.102], [0, -0.03], [0.12, 0.102], [0.091, 0.141], [0, 0.054],
        [-0.085, 0.145]], 0.019, [0, 0.024, 0.088], undefined, 'glow')
    },
  },
  BG26_RLK_119: { // Drakkari Embalmer
    height: 1.91, span: 1.83, motion: 'stride',
    build(s) {
      const robe = 0x677c77
      const turquoise = 0x508c88
      loft(s, s.root, robe, [[1.407, -0.023, 0.02, 0.154, 0.135], [1.268, -0.03, -0.007, 0.302, 0.173],
        [1.056, -0.004, 0.008, 0.235, 0.164], [0.79, 0.025, 0.003, 0.24, 0.147],
        [0.538, 0.049, -0.037, 0.3, 0.188], [0.344, 0.055, -0.082, 0.338, 0.214]], 'cloth')
      feet(s, poses.serve, 0.676, 0.154, 0.097, 0x938471, leather)
      const [left, right] = arms(s, poses.serve, { y: 1.267, spread: 0.251, width: 0.104,
        color: robe, hands: 0x7ba29a, grip: true })
      const head = corpseHead(s, s.root, [-0.042, 1.479, 0.077], { color: 0x6d969c, ridge: 0x7caeac, light: frost,
        stretch: [0.84, 1.20, 1.05], rotation: [0.10, -0.19, -0.11], bite: 0.19 })
      s.relief(head, turquoise, [[-0.173, 0.012], [-0.204, 0.13], [-0.092, 0.312], [0.028, 0.404],
        [0.10, 0.305], [0.231, 0.176], [0.169, 0.079], [0, 0.121]], 0.119, [0, 0.065, 0.115], undefined, 'metal')
      for (const side of sides) {
        s.tube(head, ivory, [[side * 0.126, -0.191, 0.173], [side * 0.212, -0.148, 0.246],
          [side * 0.235, -0.012, 0.301], [side * 0.18, 0.058, 0.321]], [0.045, 0.045, 0.028, 0.005])
        s.tube(head, gold, [[side * 0.148, 0.153, 0.208], [side * 0.152, 0.253, 0.18],
          [side * 0.082, 0.326, 0.185]], [0.025, 0.023, 0.006], 'trim')
      }
      gem(s, head, [0, 0.305, 0.201], [0.065, 0.112, 0.034], frost)
      rag(s, s.root, [0.004, 1.165, 0.175], [0.169, 0.79, 0.066], 0xc5b78e, [0.15, 0.06, -0.076])
      canopicJar(s, left, [-0.032, 0.143, 0.117], 0.98, turquoise, frost, [0.07, 0.25, -0.19])
      const crook = staff(s, right, -0.52, 0.42, 0x6e686a)
      s.tube(crook, gold, [[0, 0, 0], [0.032, 0.177, -0.023], [0.201, 0.269, -0.012],
        [0.302, 0.14, 0.023], [0.24, 0.056, 0.053]], [0.05, 0.063, 0.055, 0.042, 0.004], 'trim')
      s.socket(crook, 'cast', [0.20, 0.197, 0.046])
    },
  },
  BG26_RLK_824: { // Arms Dealer
    height: 1.71, span: 1.87, motion: 'stride',
    build(s) {
      const coat = 0x8b6144
      const hide = 0x8d9d78
      loft(s, s.root, coat, [[1.322, -0.03, -0.026, 0.17, 0.139], [1.19, -0.022, -0.039, 0.33, 0.206],
        [0.94, 0.012, -0.017, 0.31, 0.254], [0.687, -0.021, -0.023, 0.276, 0.204], [0.48, -0.034, -0.063, 0.342, 0.228]], 'hide')
      feet(s, poses.strain, 0.62, 0.155, 0.114, 0x635b59, leather)
      const [left, right] = arms(s, poses.beckon, { y: 1.14, spread: 0.291, width: 0.101, color: coat, hands: hide, grip: true })
      const head = corpseHead(s, s.root, [-0.031, 1.371, 0.111], { color: hide, ridge: 0xabb48c, light: amber,
        stretch: [1.02, 0.88, 1.12], rotation: [0.19, 0.19, -0.11], bite: 0.17 })
      const cap = s.group(head, [0.011, 0.141, -0.043], [0, 0, -0.17])
      s.lathe(cap, 0x61454d, [0, 0, 0], [[0, -0.045], [0.242, -0.041], [0.257, 0.008], [0.239, 0.06],
        [0.185, 0.141], [0.08, 0.192], [0, 0.182]], undefined, 'cloth')
      coin(s, cap, [0.102, 0.072, 0.219], 0.065)
      const rack = s.group(s.root, [0.01, 0.95, -0.293], [0.09, 0.1, -0.084])
      s.bevel(rack, 0x654348, [0, 0.008, -0.037], [0.54, 0.626, 0.267], [-0.10, 0, 0], 'hide')
      s.bevel(rack, gold, [0, 0.22, 0.003], [0.595, 0.105, 0.202], [0, 0, -0.09], 'trim')
      const stock = s.group(rack, [0.31, 0.243, -0.053], [0.22, 0.27, -0.3])
      helpingHand(s, stock, [0.002, 0.045, 0.012], 0.54, false, [-0.39, 0.16, -0.04])
      boneSegment(s, rack, [-0.206, 0.07, -0.03], [-0.433, 0.62, 0.117], 0.055)
      boneSegment(s, rack, [-0.306, 0.215, -0.104], [-0.50, 0.571, -0.063], 0.044)
      helpingHand(s, right, [0.011, 0.018, 0.057], 0.49, false, [0.65, -0.21, -0.63])
      coin(s, left, [-0.013, 0.093, 0.08], 0.116, [1.07, 0.11, 0.16])
      belt(s, s.root, [-0.012, 0.74, -0.023], 0.303, 0.237, leather)
    },
  },
  BG26_RLK_833: { // Foul Egg
    height: 1.24, span: 1.47, motion: 'plant',
    build(s) {
      const shell = 0x95af8e
      const highlight = 0xc4d09e
      const twig = 0x6b5b55
      const egg = s.joint(s.root, 'head', [-0.041, 0.39, 0.024], 0, [0.14, -0.13, -0.23])
      loft(s, egg, shell, [[0.89, -0.036, -0.011, 0.011, 0.01], [0.847, -0.039, -0.012, 0.151, 0.137],
        [0.745, -0.021, -0.012, 0.242, 0.214], [0.564, -0.001, -0.007, 0.315, 0.284],
        [0.358, 0.015, 0.018, 0.355, 0.326], [0.15, 0.017, 0.019, 0.326, 0.289],
        [-0.039, 0.006, 0.011, 0.246, 0.222], [-0.139, 0.003, 0.012, 0.157, 0.138], [-0.16, 0, 0.01, 0.016, 0.022]], 'hide')
      const crack: readonly Point[] = [[-0.272, 0.48, 0.144], [-0.175, 0.422, 0.266], [-0.061, 0.494, 0.306],
        [0.046, 0.345, 0.35], [0.146, 0.471, 0.291], [0.274, 0.415, 0.231], [0.345, 0.48, 0.09]]
      s.tube(egg, 0x43584a, crack, [0.019, 0.026, 0.049, 0.057, 0.042, 0.026, 0.007])
      s.tube(egg, venom, crack.map(([x, y, z]): Point => [x, y, z + 0.027]), [0.005, 0.008, 0.019, 0.026, 0.013, 0.009, 0.003], 'glow')
      s.tube(egg, 0x43584a, [[0.044, 0.345, 0.346], [0.077, 0.247, 0.344], [0.006, 0.126, 0.304],
        [0.035, 0.064, 0.286]], [0.036, 0.025, 0.017, 0.004])
      s.facet(egg, highlight, [0.026, 0.426, 0.373], [0.114, 0.049, 0.094], [-0.11, 0.18, 0.02], 'matte')
      for (const [x, y, z, r] of [[-0.184, 0.615, 0.22, 0.038], [0.087, 0.664, 0.236, 0.055],
        [0.164, 0.536, 0.269, 0.033], [-0.173, 0.193, 0.259, 0.061], [-0.108, 0.143, 0.272, 0.03]]) {
        s.ellipsoid(egg, 0x6f906f, [x, y, z], [r, r * 1.23, r * 0.49], [0, x * 2, y], 'hide')
      }
      s.lathe(s.root, twig, [0, 0.14, 0.014], [[0, -0.053], [0.33, -0.05], [0.446, 0.011], [0.491, 0.078],
        [0.435, 0.11], [0.359, 0.027], [0, 0.015]], undefined, 'hide')
      for (const [i, a] of [0, 1.15, 2.34, 3.12, 4.29, 5.27].entries()) {
        const stick = s.group(s.root, [0.031, 0.177, -0.002], [0, a, 0])
        s.tube(stick, i % 2 ? bone : twig, [[0.096, 0, 0.383], [0.271, 0.06, 0.383], [0.486, 0.104, 0.26]],
          [0.067, 0.046, 0.023], i % 2 ? 'matte' : 'hide')
      }
      coin(s, s.root, [0.249, 0.183, 0.362], 0.062, [0.25, 0.13, -0.31])
    },
  },
  BG26_ULD_274: { // Wasteland Assassin
    height: 1.48, span: 1.81, motion: 'stalk',
    build(s) {
      const linen = 0xbb9d79
      const shroud = 0x796773
      const lunge: Pose = { left: [[-0.23, -0.084, -0.06], [-0.486, -0.163, 0.14]],
        right: [[0.217, -0.085, 0.14], [0.183, -0.178, 0.463]], feet: [[-0.29, 0, 0.365], [0.26, 0, -0.342]] }
      loft(s, s.root, 0x918377, [[1.163, -0.064, 0.033, 0.145, 0.112], [1.057, -0.031, -0.003, 0.294, 0.171],
        [0.846, 0.027, -0.099, 0.238, 0.157], [0.605, 0.067, -0.164, 0.232, 0.14],
        [0.486, 0.058, -0.209, 0.156, 0.109]], 'cloth')
      feet(s, lunge, 0.58, 0.14, 0.097, linen, 0x817365, 'cloth')
      const [left, right] = arms(s, lunge, { y: 1.04, z: 0.035, spread: 0.245, width: 0.090,
        color: linen, hands: 0xc0a680, grip: true })
      const head = s.joint(s.root, 'head', [-0.098, 1.169, 0.202], 0, [0.29, -0.16, 0.18])
      loft(s, head, linen, [[0.251, -0.027, -0.03, 0.03, 0.03], [0.211, -0.014, -0.042, 0.161, 0.147],
        [0.108, 0, -0.015, 0.184, 0.176], [-0.016, 0.014, -0.03, 0.164, 0.167],
        [-0.133, 0.019, 0.001, 0.134, 0.125], [-0.21, 0.021, 0.014, 0.079, 0.074]], 'cloth')
      wraps(s, head, 0.111, 0.188, 0.169, 0xd5bc8c, [-0.018, 0, -0.27])
      wraps(s, head, -0.094, 0.162, 0.165, 0xd1b58e, [0.06, 0, 0.23])
      for (const side of sides) {
        socketEye(s, head, [side * 0.094, 0.022, 0.151], [0.075, 0.029, 0.039], amber, side * 0.27, side * 0.31)
      }
      rag(s, head, [0.025, -0.101, -0.083], [0.21, 0.56, 0.09], shroud, [0.58, -0.44, 0.23])
      rag(s, s.root, [0.14, 1.024, -0.077], [0.163, 0.62, 0.065], shroud, [0.28, 0.32, 0.38])
      belt(s, s.root, [0.068, 0.632, -0.143], 0.242, 0.152, leather)
      const curved = [[-0.059, 0.142], [-0.096, 0.295], [-0.006, 0.456], [0.178, 0.559], [0.151, 0.653],
        [0.257, 0.581], [0.236, 0.445], [0.117, 0.346], [0.056, 0.244], [0.047, 0.151]] as const
      blade(s, left, curved, 0xa9a298, [0.12, -0.18, 1.35])
      blade(s, right, curved, 0xb6a18e, [0.54, 0.41, -1.21])
    },
  },
  BG26_tt_004: { // Flesheating Ghoul
    height: 1.48, span: 1.82, motion: 'prowl',
    build(s) {
      const flesh = 0xa47a83
      const ridge = 0xc49893
      loft(s, s.root, flesh, [[1.283, -0.11, -0.186, 0.145, 0.151], [1.142, -0.061, -0.156, 0.335, 0.282],
        [0.952, -0.005, -0.096, 0.316, 0.295], [0.7, 0.046, -0.129, 0.217, 0.212],
        [0.544, 0.047, -0.234, 0.169, 0.137]], 'hide')
      const crouch: Pose = { left: [[-0.201, -0.262, -0.028], [-0.335, -0.552, 0.298]],
        right: [[0.19, -0.222, 0.077], [0.07, -0.225, 0.471]], feet: [[-0.168, 0, -0.158], [0.146, 0, 0.165]] }
      feet(s, crouch, 0.656, 0.146, 0.122, flesh, 0x6d535a)
      const [left, right] = arms(s, crouch, { y: 1.023, spread: 0.266, z: 0.016, width: 0.143,
        color: flesh, hands: ridge, finish: 'hide', claws: true })
      const head = corpseHead(s, s.root, [-0.04, 1.154, 0.236], { color: flesh, ridge, light: 0xffbe8e,
        size: 1.14, stretch: [1.01, 0.84, 1.16], rotation: [0.19, -0.15, 0.17], bite: 0.53 })
      s.relief(head, 0x613751, [[-0.164, 0.121], [-0.152, 0.175], [-0.103, 0.199], [-0.071, 0.125],
        [-0.108, 0.028], [-0.031, -0.076], [-0.102, -0.127], [-0.18, -0.033]], 0.034, [0.076, 0.009, 0.187],
      [0.20, -0.25, 0.31], 'hide')
      for (const [x, y, z] of [[-0.076, 1.21, -0.261], [-0.08, 1.28, -0.12], [-0.075, 1.23, 0.049]]) {
        s.tube(s.root, bone, [[x, y, z], [x - 0.031, y + 0.092, z - 0.039],
          [x - 0.06, y + 0.194, z - 0.085]], [0.063, 0.047, 0.006])
      }
      s.torus(left, gold, [0, 0.07, -0.01], 0.113, 0.031, [1.46, 0, -0.12], 'trim')
      boneSegment(s, right, [-0.079, -0.066, 0.125], [0.158, -0.084, 0.182], 0.047)
      s.ellipsoid(right, 0x914b55, [0.017, -0.069, 0.149], [0.129, 0.091, 0.069], [0.4, 0.2, -0.27], 'hide')
    },
  },
  BG_EX1_059: { // Crazed Alchemist
    height: 1.72, span: 1.74, motion: 'stride',
    build(s) {
      const linen = 0xc2b096
      const skin = 0x91a478
      loft(s, s.root, linen, [[1.385, -0.037, -0.07, 0.139, 0.128], [1.239, -0.032, -0.045, 0.315, 0.187],
        [0.991, 0.021, -0.021, 0.251, 0.166], [0.772, 0.027, -0.039, 0.217, 0.144],
        [0.527, -0.008, -0.037, 0.348, 0.204], [0.337, -0.061, -0.065, 0.394, 0.23]], 'cloth')
      feet(s, poses.beckon, 0.615, 0.145, 0.087, 0x706670, ink)
      const [left, right] = arms(s, poses.beckon, { y: 1.236, spread: 0.278, width: 0.087,
        color: linen, hands: skin, grip: true })
      const head = corpseHead(s, s.root, [-0.032, 1.449, 0.071], { color: skin, ridge: 0xb6b696, light: amber,
        stretch: [0.87, 1.12, 1.10], rotation: [0.27, 0.22, -0.23], bite: 0.35 })
      for (const [x, y, z] of [[-0.136, 0.156, -0.02], [-0.038, 0.199, -0.069], [0.075, 0.205, -0.087],
        [0.136, 0.134, -0.093]]) {
        s.tube(head, 0xe3dfbb, [[x, y, z], [x * 1.61, y + 0.12, z - 0.044], [x * 1.87 - 0.03, y + 0.205, z - 0.092]],
          [0.07, 0.043, 0.005], 'cloth')
      }
      lens(s, head, [-0.104, 0.052, 0.19], 0.100, venom, [-0.13, -0.27, 0.11])
      lens(s, head, [0.126, 0.065, 0.171], 0.068, 0xffa371, [0, 0.45, 0.1])
      belt(s, s.root, [0.016, 0.779, -0.001], 0.243, 0.161, 0x6f5256)
      vial(s, left, [-0.039, 0.047, 0.127], 1.17, 0xff9968, [0.12, 0, -0.23])
      vial(s, right, [0.011, 0.098, 0.067], 1.02, venom, [-0.24, -0.16, 0.38])
      const fume = s.joint(right, 'crest', [0.01, 0.284, 0.124], 1)
      wisp(s, fume, [[0, 0, 0], [-0.065, 0.078, -0.026], [0.041, 0.146, -0.071], [0.08, 0.227, -0.044]], 0.044, 0x81a46a, venom)
      s.socket(fume, 'cast', [0, 0.03, 0])
    },
  },
  BG_ICC_026t: { // Skeleton
    height: 1.45, span: 1.50, motion: 'stride',
    build(s) {
      const pose: Pose = { left: [[-0.148, -0.164, 0.009], [-0.136, -0.269, 0.18]],
        right: [[0.171, -0.212, -0.022], [0.18, -0.28, 0.288]], feet: [[-0.054, 0, -0.14], [0.065, 0, 0.16]] }
      ribs(s, s.root, [0.006, 0.911, -0.007], [0.85, 0.99, 0.88], ivory)
      feet(s, pose, 0.598, 0.132, 0.064, ivory, bone, 'matte', true)
      const [left, right] = arms(s, pose, { y: 1.119, spread: 0.217, width: 0.073,
        color: ivory, hands: bone, skeletal: true, grip: true })
      const head = skull(s, s.root, [0.015, 1.351, 0.05], { shape: 'broad', size: 0.96, color: ivory,
        light: frost, rotation: [0.03, 0.15, -0.09], gape: 0.24 })
      s.tube(head, 0x8d776a, [[0.117, 0.222, 0.053], [0.087, 0.174, 0.127],
        [0.107, 0.13, 0.148], [0.066, 0.113, 0.172]], [0.009, 0.013, 0.012, 0.004])
      s.torus(left, gold, [0, 0.071, -0.004], 0.061, 0.022, [1.37, 0, 0.16], 'trim')
      const broken = [[-0.06, 0.141], [-0.102, 0.415], [-0.051, 0.464], [-0.009, 0.392], [0.051, 0.491],
        [0.073, 0.442], [0.061, 0.158]] as const
      blade(s, right, broken, 0x8e8e89, [0.08, 0.12, -0.71])
    },
  },
  BG_ICC_032: { // Venomancer
    height: 1.86, span: 1.80, motion: 'slither',
    build(s) {
      const scales = 0x508463
      const bile = 0x9fc77b
      const gown = 0x5d6d55
      loft(s, s.root, gown, [[1.471, 0, 0.001, 0.115, 0.115], [1.344, -0.005, 0.019, 0.269, 0.162],
        [1.069, 0.022, 0.059, 0.211, 0.149], [0.856, 0.055, 0.036, 0.187, 0.141], [0.696, 0.104, -0.045, 0.205, 0.166]], 'cloth')
      const tail = s.joint(s.root, 'tail', [0.069, 0.747, -0.042])
      const coil: readonly Point[] = [[0, 0, 0], [0.06, -0.228, 0.023], [0.23, -0.464, 0.006],
        [0.132, -0.586, 0.191], [-0.201, -0.562, 0.21], [-0.39, -0.529, -0.023],
        [-0.285, -0.454, -0.303], [-0.03, -0.345, -0.391]]
      s.tube(tail, scales, coil, [0.171, 0.176, 0.149, 0.132, 0.123, 0.096, 0.055, 0.004], 'hide')
      for (const [i, point] of coil.slice(1, -1).entries()) {
        s.facet(tail, bile, [point[0] * 1.04, point[1] + 0.096, point[2] + 0.063], [0.072, 0.062, 0.096],
          [0.29, i * 0.65, 0.15], 'metal')
      }
      const [left, right] = arms(s, poses.serve, { y: 1.32, spread: 0.245, width: 0.087,
        color: gown, hands: 0x83af7b, grip: true })
      const head = skull(s, s.root, [0.013, 1.57, 0.082], { shape: 'long', color: 0xaac29f,
        light: venom, size: 0.96, rotation: [0.15, -0.13, -0.11], gape: 0.35 })
      for (const side of sides) {
        const frill = s.group(head, [side * 0.119, 0.062, -0.073], [0, side * -0.32, side * -0.28])
        s.relief(frill, scales, [[-0.089, -0.163], [-0.147, 0.022], [-0.288, 0.211], [0.042, 0.139],
          [0.198, 0.267], [0.143, 0.012], [0.075, -0.163]], 0.083, [0, 0, 0], undefined, 'hide')
        s.tube(head, bone, [[side * 0.112, -0.094, 0.166], [side * 0.145, -0.159, 0.218],
          [side * 0.126, -0.248, 0.232]], [0.042, 0.034, 0.004])
      }
      gem(s, head, [0.003, 0.216, 0.172], [0.065, 0.123, 0.052], venom)
      vial(s, left, [0.019, 0.166, 0.09], 1.04, venom, [0.25, 0.29, -0.32])
      const top = staff(s, right, -0.707, 0.796, 0x506550)
      s.tube(top, 0xa9a764, [[0, -0.118, 0], [0.099, -0.045, 0.007], [-0.06, 0.104, 0.044],
        [-0.106, 0.228, 0.072], [0.032, 0.293, 0.13]], [0.057, 0.053, 0.058, 0.076, 0.058], 'metal')
      s.ellipsoid(top, venom, [0.052, 0.285, 0.182], [0.056, 0.027, 0.047], [0.12, 0, -0.18], 'glow')
      s.socket(top, 'cast', [0.05, 0.284, 0.21])
    },
  },
  BG_ICC_094: { // Fallen Sun Cleric
    height: 1.88, span: 1.66, motion: 'stride',
    build(s) {
      const robe = 0x693f5c
      const desaturated = 0x807494
      loft(s, s.root, robe, [[1.396, 0, -0.028, 0.134, 0.104], [1.278, 0.022, -0.035, 0.272, 0.159],
        [1.054, 0.036, -0.029, 0.209, 0.153], [0.812, 0.019, -0.016, 0.183, 0.132],
        [0.54, -0.022, -0.056, 0.25, 0.168], [0.2, -0.057, -0.086, 0.39, 0.219]], 'cloth')
      feet(s, poses.serve, 0.582, 0.128, 0.083, robe, 0x45374e)
      const [left, right] = arms(s, poses.serve, { y: 1.249, spread: 0.243, width: 0.084,
        color: robe, hands: 0x9b93ae, grip: true })
      const head = corpseHead(s, s.root, [0.017, 1.477, 0.077], { color: 0x9b93ae, ridge: 0xbab0c4, light: amber,
        stretch: [0.72, 1.12, 0.89], rotation: [0.13, -0.10, -0.10], bite: 0.045 })
      const veil = s.group(head, [0, 0.106, -0.075], [-0.1, 0, 0])
      s.relief(veil, desaturated, [[-0.235, -0.103], [-0.23, 0.152], [-0.153, 0.282], [0, 0.419],
        [0.16, 0.283], [0.224, 0.114], [0.203, -0.177], [0, -0.088]], 0.108, [0, 0, 0], undefined, 'cloth')
      s.torus(head, gold, [0.016, 0.208, 0.188], 0.103, 0.025, [0.09, 0, 0.12], 'trim')
      s.facet(head, amber, [0.016, 0.23, 0.208], [0.05, 0.121, 0.032], undefined, 'glow')
      rag(s, s.root, [0.012, 1.126, 0.174], [0.143, 0.96, 0.075], desaturated, [0.04, 0.13, -0.15])
      sunDisc(s, s.root, [0.029, 1.144, 0.224], 0.124, amber, 6)
      const top = staff(s, right, -0.62, 0.68, 0x76546a)
      sunDisc(s, top, [0, 0.151, 0.028], 0.151, amber, 7)
      lantern(s, left, [-0.031, -0.257, 0.122], 0.79, 0xffbf7a, [0.12, 0.1, 0.26])
      s.socket(top, 'cast', [0, 0.151, 0.113])
    },
  },
  BG_ICC_099: { // Ticking Abomination
    height: 1.72, span: 1.92, motion: 'stride',
    build(s) {
      const flesh = 0xa89078
      const copper = 0xa36c50
      loft(s, s.root, flesh, [[1.378, -0.017, -0.076, 0.231, 0.197], [1.239, -0.019, -0.072, 0.416, 0.276],
        [0.959, 0.015, -0.029, 0.477, 0.388], [0.705, 0.029, 0, 0.464, 0.37], [0.433, 0.065, -0.045, 0.347, 0.263]], 'hide')
      feet(s, poses.brace, 0.545, 0.229, 0.14, flesh, 0x62616a)
      const [left, right] = arms(s, poses.strain, { y: 1.189, spread: 0.401, width: 0.157, color: flesh,
        hands: 0x9b817b, finish: 'hide', grip: true })
      const head = corpseHead(s, s.root, [-0.073, 1.389, 0.067], { color: flesh, ridge: 0xb29584, light: 0xff9974,
        stretch: [0.98, 0.79, 0.95], rotation: [0.17, 0.1, -0.11], bite: 0.28 })
      for (const side of sides) {
        s.tube(s.root, leather, [[side * 0.247, 1.314, -0.156], [side * 0.377, 1.155, 0.198],
          [side * 0.366, 0.89, 0.349], [side * 0.293, 0.578, 0.256], [side * 0.224, 0.477, 0.137]],
        [0.054, 0.069, 0.072, 0.063, 0.032], 'hide')
      }
      const timer = s.group(s.root, [0.023, 0.932, 0.368], [-0.14, 0.07, -0.14])
      s.disc(timer, steel, [0, 0, 0], [0.295, 0.31, 0.164], front, 'metal')
      s.disc(timer, 0xd1b68d, [0, 0, 0.093], [0.247, 0.261, 0.054], front, 'matte')
      s.torus(timer, gold, [0, 0, 0.137], 0.264, 0.041, undefined, 'trim')
      for (let i = 0; i < 8; i += 1) {
        const tick = s.group(timer, [0, 0, 0.164], [0, 0, i * Math.PI / 4])
        s.bevel(tick, copper, [0, 0.195, 0], [0.025, 0.063, 0.02], undefined, 'metal')
      }
      const dial = s.joint(timer, 'blade', [0, 0, 0.171], -1, [0, 0, -0.50])
      s.relief(dial, scarlet, [[-0.025, -0.047], [-0.033, 0.139], [0, 0.223], [0.033, 0.143], [0.025, -0.047]],
        0.021, [0, 0, 0.018], undefined, 'metal')
      s.disc(timer, gold, [0, 0, 0.198], [0.045, 0.046, 0.025], front, 'trim')
      const key = s.group(head, [0.139, 0.071, -0.174], [0.02, 0.74, -0.29])
      s.tube(key, copper, [[0, 0, -0.098], [0, 0, 0.151]], [0.042, 0.042, 0.043], 'metal')
      for (const side of sides) s.torus(key, gold, [side * 0.07, 0, 0.166], 0.082, 0.03, undefined, 'trim')
      s.socket(right, 'impact', [0.004, -0.02, 0.16])
      s.socket(left, 'cast', [0, 0, 0.11])
    },
  },
  BG_LOE_012: { // Tomb Pillager
    height: 1.61, span: 1.79, motion: 'stalk',
    build(s) {
      const linen = 0xb9a183
      const shroud = 0x536575
      loft(s, s.root, shroud, [[1.276, -0.014, -0.006, 0.158, 0.138], [1.143, -0.069, -0.045, 0.295, 0.195],
        [0.929, -0.021, -0.063, 0.247, 0.176], [0.661, 0.055, -0.106, 0.237, 0.151], [0.527, 0.08, -0.163, 0.176, 0.117]], 'cloth')
      feet(s, poses.sneak, 0.644, 0.142, 0.094, linen, 0x6d554e, 'cloth')
      const [left, right] = arms(s, poses.sneak, { y: 1.145, z: -0.006, spread: 0.247, width: 0.099,
        color: linen, hands: 0xb8a88c, grip: true })
      const head = skull(s, s.root, [-0.053, 1.311, 0.125], { shape: 'squat', size: 0.9, color: 0xcab68f,
        light: 0xf3ca7c, rotation: [0.21, -0.17, 0.13], gape: 0.18 })
      hood(s, head, shroud, 0x91a4a9, 0.277, -0.08)
      wraps(s, head, 0.111, 0.205, 0.214, linen, [0, 0, 0.27])
      belt(s, s.root, [0.025, 0.727, -0.087], 0.249, 0.177, leather)
      const sack = s.group(s.root, [0.29, 0.925, -0.233], [-0.26, 0.51, -0.45])
      loft(s, sack, 0x9b8158, [[0.37, 0, 0, 0.075, 0.083], [0.265, 0, 0, 0.089, 0.091],
        [0.086, 0.026, -0.019, 0.244, 0.202], [-0.198, 0.018, -0.016, 0.251, 0.225],
        [-0.305, 0.016, -0.019, 0.103, 0.119]], 'cloth')
      s.torus(sack, gold, [0.004, 0.245, -0.002], 0.091, 0.024, front, 'trim')
      coin(s, left, [-0.006, 0.072, 0.097], 0.176, [1.11, 0.21, -0.1])
      const tool = s.group(right, [-0.034, 0.038, 0.027], [0.16, 0.22, -0.39])
      const top = staff(s, tool, -0.38, 0.28, 0x796052)
      s.relief(top, 0xa4a898, [[-0.289, 0.153], [-0.131, 0.133], [0.058, 0.098], [0.237, -0.044], [0.269, -0.187],
        [0.137, -0.078], [0.024, -0.008], [-0.153, 0.014], [-0.278, 0.042]], 0.067, [0, 0, 0], undefined, 'metal')
      s.socket(top, 'impact', [0.224, -0.06, 0.057])
    },
  },
  BG_RLK_538: { // Devourer of Souls
    height: 1.91, span: 1.92, lift: 0.12, motion: 'hover',
    build(s) {
      const shadow = 0x343c61
      const rim = 0x646197
      const light = 0xafc5ff
      specter(s, shadow, [[1.27, 0, 0, 0.32, 0.16], [1.088, 0.005, -0.028, 0.43, 0.245],
        [0.875, -0.013, -0.072, 0.417, 0.187], [0.62, 0.052, -0.11, 0.36, 0.117],
        [0.392, 0.156, -0.201, 0.191, 0.093], [0.206, 0.255, -0.292, 0.06, 0.052]], light,
      [[0.093, 0.597, -0.12], [0.295, 0.419, -0.222], [0.457, 0.266, -0.374], [0.641, 0.322, -0.446]])
      const head = s.joint(s.root, 'head', [0, 1.247, 0.096], 0, [0.103, -0.06, 0.12])
      const aperture: readonly Point[] = [[0.006, 0.366, 0.211], [-0.218, 0.264, 0.168], [-0.346, 0.035, 0.198],
        [-0.226, -0.232, 0.249], [-0.04, -0.305, 0.28], [0.233, -0.22, 0.254],
        [0.347, 0.019, 0.239], [0.209, 0.285, 0.193], [0.006, 0.366, 0.211]]
      s.ellipsoid(head, ink, [0.002, 0.036, 0.117], [0.359, 0.349, 0.158], [0.06, 0.06, 0.05])
      s.tube(head, rim, aperture, [0.107, 0.103, 0.105, 0.074, 0.079, 0.096, 0.103, 0.076, 0.107], 'metal')
      for (const [index, [x, y, z]] of aperture.slice(0, -1).entries()) {
        s.tube(head, bone, [[x, y, z + 0.025], [x * 0.72 - y * 0.10, y * 0.74, z + 0.073],
          [x * 0.49 - y * 0.13, y * 0.58, z + 0.088]], [0.067, 0.039, 0.005])
        if (index % 2 === 0) s.facet(head, gold, [x * 1.02, y * 1.04, z + 0.068], [0.052, 0.076, 0.039],
          [0, 0, x * 2.8], 'trim')
      }
      const vortex = s.joint(head, 'orbit', [0, 0.036, 0.30])
      wisp(s, vortex, [[-0.204, -0.035, 0.012], [-0.126, 0.121, 0.028], [0.073, 0.144, 0.031],
        [0.165, 0.016, 0.025], [0.017, -0.056, 0.020], [-0.036, 0.011, -0.007]], 0.045, ice, light)
      s.facet(vortex, light, [0.047, 0.014, 0.042], [0.057, 0.089, 0.045], [0, 0.21, -0.26], 'glow')
      for (const side of sides) {
        const tendril = s.joint(s.root, 'arm', [side * 0.321, 1.026, -0.063], side)
        wisp(s, tendril, [[0, 0, 0], [side * 0.226, 0.145, 0.022], [side * 0.373, 0.341, 0.061],
          [side * 0.449, side < 0 ? 0.59 : 0.48, -0.112]], 0.116, shadow, light)
        socketEye(s, head, [side * 0.256, 0.285, 0.189], [0.065, 0.041, 0.046], light, side * 0.38, side * 0.23)
      }
      s.socket(vortex, 'cast', [0, 0, 0.12])
    },
  },
  BG_RLK_833t: { // Foul Fowl
    height: 1.45, span: 1.71, motion: 'bound',
    build(s) {
      const plume = 0x634f6a
      s.ellipsoid(s.root, plume, [0, 0.659, -0.069], [0.29, 0.273, 0.355], [0.02, 0, 0.12], 'hide')
      s.tube(s.root, bone, [[0, 0.786, 0.087], [-0.026, 0.997, 0.101], [-0.034, 1.125, 0.192]], [0.12, 0.073, 0.069])
      const head = s.joint(s.root, 'head', [-0.03, 1.143, 0.187], 0, [0.09, -0.24, 0.13])
      s.ellipsoid(head, bone, [0.008, 0.045, 0.028], [0.178, 0.156, 0.163])
      s.relief(head, 0xb98457, [[-0.09, 0.012], [-0.083, 0.072], [0.01, 0.087], [0.219, 0.031],
        [0.074, -0.043], [-0.058, -0.04]], 0.139, [0, -0.02, 0.215], [0, -Math.PI / 2, 0], 'matte')
      const jaw = s.joint(head, 'jaw', [0.002, -0.07, 0.12], 0, [0.11, 0, 0])
      s.tube(jaw, 0x9d674e, [[0, 0.016, 0], [0, -0.017, 0.133], [0, 0.028, 0.247]], [0.072, 0.062, 0.007])
      const comb = s.joint(head, 'crest', [0.005, 0.153, -0.006])
      s.relief(comb, scarlet, [[-0.17, -0.018], [-0.16, 0.112], [-0.107, 0.066], [-0.071, 0.164],
        [-0.006, 0.095], [0.052, 0.20], [0.101, 0.087], [0.176, 0.109], [0.145, -0.033]], 0.051, [0, 0, 0],
      [0, -Math.PI / 2, 0], 'hide')
      for (const side of sides) {
        socketEye(s, head, [side * 0.114, 0.061, 0.121], [0.071, 0.054, 0.032], venom, side * 0.66, side * 0.39)
        featherWing(s, s.root, [side * 0.19, 0.732, -0.065], side, 0.393, side > 0 ? 0.269 : 0.114,
          plume, gold, 0x8a6a8a, false)
        const leg = s.joint(s.root, 'leg', [side * 0.127, 0.487, -0.065], side)
        const ankle: Point = [side * 0.05, -0.36, side * 0.121]
        boneSegment(s, leg, [0, 0, 0], [side * 0.074, -0.17, -0.107 + side * 0.037], 0.056)
        boneSegment(s, leg, [side * 0.074, -0.17, -0.107 + side * 0.037], ankle, 0.044)
        for (const digit of [-1, 0, 1]) s.tube(leg, 0xc59563, [ankle, [ankle[0] + 0.076 * digit, -0.406, ankle[2] + 0.102],
          [ankle[0] + 0.111 * digit, -0.427, ankle[2] + 0.178 - 0.029 * Math.abs(digit)]], [0.039, 0.024, 0.005])
      }
      const tail = s.joint(s.root, 'tail', [0, 0.703, -0.342])
      for (const [x, y, z] of [[-0.085, 0.47, -0.31], [0.057, 0.61, -0.281], [0.18, 0.482, -0.179]]) {
        wisp(s, tail, [[0, 0, 0], [x * 0.6, y * 0.45, z * 0.72], [x, y, z]], 0.078, plume, 0xc59bc8)
      }
      gem(s, s.root, [-0.029, 0.729, 0.233], [0.063, 0.079, 0.049], venom)
    },
  },
  BG_RLK_957: { // Banshee
    height: 1.68, span: 1.64, lift: 0.20, motion: 'hover',
    build(s) {
      const hair = 0x7799c0
      const light = 0xbde8ff
      const silk = 0x5e709a
      specter(s, silk, [[1.16, 0, -0.017, 0.21, 0.144], [1.024, 0, 0.012, 0.258, 0.167],
        [0.847, 0.012, 0.025, 0.159, 0.115], [0.65, 0.032, -0.058, 0.201, 0.123],
        [0.403, 0.16, -0.18, 0.157, 0.093], [0.192, 0.325, -0.278, 0.057, 0.049]], light,
      [[0.061, 0.653, -0.099], [0.086, 0.324, -0.195], [0.351, 0.171, -0.283], [0.507, 0.26, -0.399]])
      const head = ghostFace(s, [-0.073, 1.314, 0.117], 0xc2cde8, light, 1.03, [-0.16, -0.17, 0.17])
      for (const side of sides) {
        const locks = s.joint(head, 'crest', [side * 0.119, 0.071, -0.062], side)
        wisp(s, locks, [[0, 0.095, 0], [side * 0.162, 0.178, -0.05], [side * 0.235, 0.269, -0.126],
          [side * 0.367, 0.343 + side * 0.085, -0.278]], 0.102, hair, light)
        wisp(s, locks, [[0, 0.073, 0], [side * 0.178, -0.019, -0.023], [side * 0.273, -0.091, -0.062],
          [side * 0.342, 0.008, -0.174]], 0.077, hair, 0xa5c2e2)
        const claw = arm(s, s.root, side, [side * 0.201, 1.03, 0.037], [side * 0.188, -0.131, 0.152],
          [side * 0.333, side < 0 ? 0.102 : -0.172, 0.32], { color: silk, end: 0xbbcadf, width: 0.083, claws: true })
        rag(s, claw, [0, -0.031, -0.045], [0.102, 0.27, 0.075], silk, [0.42, side * 0.28, side * 0.44])
      }
      s.torus(head, gold, [-0.064, 0.149, 0.128], 0.108, 0.023, [0.26, -0.12, 0.13], 'trim')
      gem(s, s.root, [0.006, 1.054, 0.18], [0.067, 0.096, 0.057], light)
    },
  },
  BG_RLK_958: { // Skeletal Sidekick
    height: 1.43, span: 1.58, motion: 'bound',
    build(s) {
      const blue = 0x5d769b
      const eager: Pose = { left: [[-0.136, -0.201, 0.116], [-0.194, -0.108, 0.299]],
        right: [[0.119, -0.05, 0.032], [0.225, 0.202, 0.183]], feet: [[-0.084, 0, 0.16], [0.112, 0.166, -0.13]] }
      ribs(s, s.root, [-0.024, 0.795, 0.014], [0.74, 0.76, 0.79], bone)
      feet(s, eager, 0.541, 0.126, 0.071, bone, bone, 'matte', true)
      const [left, right] = arms(s, eager, { y: 0.984, spread: 0.177, width: 0.074,
        color: bone, hands: bone, skeletal: true, grip: true })
      const head = skull(s, s.root, [-0.091, 1.181, 0.076], { shape: 'squat', size: 1.14, light: frost,
        rotation: [-0.19, 0.18, 0.19], gape: 0.41 })
      s.relief(head, blue, [[-0.235, 0.011], [-0.216, 0.113], [-0.113, 0.206], [0.154, 0.174],
        [0.23, 0.12], [0.282, 0.017], [0.111, 0.071], [-0.08, 0.03]], 0.133, [-0.002, 0.145, -0.023],
      [-0.12, -0.13, -0.34], 'metal')
      gem(s, head, [0.047, 0.266, 0.086], [0.055, 0.077, 0.034], frost)
      rag(s, s.root, [-0.113, 1.024, -0.074], [0.189, 0.575, 0.101], blue, [0.43, -0.18, -0.23])
      const pennant = s.group(right, [0, 0, 0.02], [0.09, -0.15, -0.43])
      const top = staff(s, pennant, -0.79, 0.252, 0x646476)
      rag(s, top, [0.118, 0.041, 0.017], [0.157, 0.337, 0.107], blue, [0.13, 0.02, 0.13])
      gem(s, top, [0, 0.061, 0.007], [0.051, 0.081, 0.047], frost)
      s.torus(left, gold, [0.025, 0.069, 0], 0.059, 0.018, front, 'trim')
    },
  },
  BG_ULD_205: { // Candletaker
    height: 1.62, span: 1.64, motion: 'stride',
    build(s) {
      const linen = 0xc4ac81
      const shadow = 0x8a765e
      loft(s, s.root, shadow, [[1.24, 0.004, -0.024, 0.14, 0.129], [1.118, -0.009, -0.022, 0.273, 0.178],
        [0.943, 0.018, 0.004, 0.256, 0.191], [0.733, 0.021, -0.049, 0.225, 0.152],
        [0.567, 0.014, -0.045, 0.186, 0.143]], 'cloth')
      feet(s, poses.shamble, 0.598, 0.142, 0.092, linen, 0x9f8a66, 'cloth')
      const [left, right] = arms(s, poses.beckon, { y: 1.09, spread: 0.236, width: 0.093,
        color: linen, hands: bone, grip: true })
      for (const [y, w, d, tilt] of [[1.08, 0.245, 0.186, -0.20], [0.979, 0.263, 0.203, 0.19],
        [0.872, 0.249, 0.193, -0.17], [0.765, 0.225, 0.165, 0.14], [0.674, 0.215, 0.163, 0.22]]) {
        wraps(s, s.root, y, w, d, linen, [0.19, 0.041, tilt])
      }
      const head = s.joint(s.root, 'head', [-0.039, 1.333, 0.117], 0, [0.16, 0.05, 0.13])
      s.ellipsoid(head, shadow, [0, 0.02, 0.004], [0.208, 0.218, 0.184], [0, 0, 0.09], 'cloth')
      wraps(s, head, 0.152, 0.192, 0.157, linen, [0.11, 0.03, 0.13])
      wraps(s, head, 0.086, 0.219, 0.174, 0xd0b488, [-0.21, 0.01, -0.23])
      wraps(s, head, -0.083, 0.202, 0.166, 0xdabf95, [-0.08, 0, -0.13])
      wraps(s, head, -0.146, 0.167, 0.134, linen, [0.14, -0.1, 0.21])
      for (const side of sides) socketEye(s, head, [side * 0.098, 0.013, 0.158], [0.076, 0.046, 0.041], amber,
        side * 0.32, side * 0.25)
      const tray = s.group(right, [0.01, 0.025, 0.086], [0.06, 0, -0.14])
      s.lathe(tray, gold, [0, 0, 0], [[0, -0.067], [0.093, -0.064], [0.161, -0.017], [0.174, 0.019],
        [0.143, 0.029], [0.077, 0.007]], undefined, 'trim')
      candle(s, tray, [0, 0.002, 0.004], 1.20)
      candle(s, left, [0.019, 0.011, 0.099], 0.82)
      s.socket(tray, 'cast', [0.002, 0.46, 0.07])
    },
  },
  BG_ULD_275: { // Bone Wraith
    height: 1.92, span: 1.94, lift: 0.12, motion: 'hover',
    build(s) {
      const linen = 0xa99b84
      const cloak = 0x6d5e78
      specter(s, cloak, [[1.345, 0, -0.104, 0.158, 0.151], [1.214, 0, -0.104, 0.296, 0.146],
        [0.985, -0.022, -0.082, 0.299, 0.16], [0.756, -0.043, -0.068, 0.339, 0.187],
        [0.493, 0.038, -0.155, 0.365, 0.172], [0.178, 0.181, -0.213, 0.188, 0.099]], lavender,
      [[0.089, 0.623, -0.181], [0.241, 0.367, -0.249], [0.474, 0.222, -0.347], [0.605, 0.323, -0.384]])
      ribs(s, s.root, [0, 1.079, 0.053], [1.08, 0.95, 0.96], linen)
      const head = skull(s, s.root, [0.003, 1.495, 0.125], { shape: 'long', size: 0.99, color: linen,
        light: lavender, rotation: [0.13, 0.07, 0.14], gape: 0.31 })
      for (const side of sides) {
        s.tube(head, linen, [[side * 0.125, 0.076, -0.069], [side * 0.234, 0.245, -0.13],
          [side * 0.247, 0.44, -0.203], [side * 0.148, 0.467, -0.249]], [0.091, 0.072, 0.043, 0.005])
        rag(s, s.root, [side * 0.164, 1.163, 0.084], [0.169, 0.79, 0.079], cloak, [0.03, -side * 0.30, side * 0.19])
      }
      const [left, right] = arms(s, poses.brace, { y: 1.322, spread: 0.252, z: 0.015, width: 0.096,
        color: linen, hands: bone, skeletal: true, grip: true })
      const guard = plate(s, left, [0.003, -0.078, 0.159], kite.map(([x, y]) => [x * 1.11, y * 1.18]), 0x66577a, [0.12, -0.22, 0.12])
      for (const side of sides) s.tube(guard, linen, [[0, 0.257, 0.086], [side * 0.18, 0.146, 0.091],
        [side * 0.153, -0.079, 0.096], [side * 0.079, -0.223, 0.085]], [0.043, 0.046, 0.044, 0.006])
      gem(s, guard, [0, 0.039, 0.108], [0.096, 0.14, 0.059], lavender)
      const bladeShape = [[-0.058, 0.14], [-0.068, 0.327], [-0.232, 0.595], [-0.177, 0.834],
        [0.041, 0.97], [-0.018, 0.788], [0.071, 0.561], [0.111, 0.325], [0.073, 0.14]] as const
      blade(s, right, bladeShape, 0xb4a58e, [0.24, -0.04, -0.45])
    },
  },
  BG_ULD_721: { // Sun Giant Guardian / Colossus of the Sun
    height: 1.74, span: 1.94, motion: 'plant',
    build(s) { colossus(s, true) },
  },
  BT_703t: { // Cursed Shadow
    height: 1.65, span: 1.88, lift: 0.115, motion: 'hover',
    build(s) {
      const shadow = 0x372f52
      const violetFog = 0x6a4c82
      const flare = 0xdba3ed
      specter(s, shadow, [[1.171, -0.18, 0.049, 0.164, 0.13], [1.041, -0.09, 0.021, 0.38, 0.217],
        [0.838, 0.005, -0.01, 0.404, 0.211], [0.67, 0.109, -0.059, 0.298, 0.165],
        [0.444, 0.273, -0.172, 0.209, 0.153], [0.283, 0.391, -0.245, 0.097, 0.072]], flare,
      [[0.171, 0.65, -0.078], [0.381, 0.434, -0.239], [0.572, 0.389, -0.347], [0.747, 0.501, -0.501]])
      const head = s.joint(s.root, 'head', [-0.201, 1.176, 0.169], 0, [0.20, -0.22, 0.36])
      s.ellipsoid(head, shadow, [0, 0.048, 0], [0.229, 0.231, 0.18], [0.24, 0, 0.18])
      s.relief(head, 0x987daa, [[-0.237, 0.157], [-0.116, 0.202], [-0.002, 0.169], [0.116, 0.229],
        [0.231, 0.166], [0.174, -0.055], [0.054, -0.145], [0.01, -0.203], [-0.127, -0.121], [-0.182, -0.026]],
      0.084, [0, 0, 0.145], [0, 0, -0.08], 'metal')
      const split: readonly Point[] = [[0.09, 0.193, 0.202], [0.052, 0.113, 0.212], [-0.011, 0.084, 0.227],
        [-0.012, 0.014, 0.231], [-0.062, -0.083, 0.217], [-0.05, -0.127, 0.21]]
      s.tube(head, ink, split, 0.017)
      socketEye(s, head, [-0.104, 0.047, 0.202], [0.079, 0.029, 0.026], flare, -0.36, -0.47)
      socketEye(s, head, [0.103, 0.042, 0.2], [0.069, 0.025, 0.038], flare, 0.27, 0.48)
      for (const side of sides) {
        const tendril = s.joint(s.root, 'arm', [side * 0.277 - 0.043, side < 0 ? 0.944 : 1.01, 0.045], side)
        wisp(s, tendril, [[0, 0, 0], [side * 0.199, -0.108, 0.133], [side * 0.331, side < 0 ? -0.28 : 0.03, 0.263],
          [side * 0.459, -0.061 + side * 0.145, 0.393]], 0.129, shadow, flare)
        for (const shift of [-0.076, 0.019, 0.11]) wisp(s, tendril,
          [[side * 0.301, -0.086 + side * 0.116, 0.266], [side * 0.399 + shift, -0.145 + side * 0.169, 0.378],
            [side * 0.443 + shift * 1.35, -0.184 + side * 0.195, 0.451]], 0.039, violetFog, flare)
      }
      s.torus(head, gold, [0.018, 0.167, -0.087], 0.242, 0.027, [0.09, 0.08, -0.11], 'trim')
      wisp(s, head, [[0.14, 0.173, -0.07], [0.221, 0.263, -0.169], [0.36, 0.309, -0.275],
        [0.524, 0.441, -0.348]], 0.093, violetFog, flare)
    },
  },
  GIL_616t: { // Splitting Sapling
    height: 1.44, span: 1.70, motion: 'plant',
    build(s) {
      const bark = 0x85644c
      const grain = 0xb29764
      loft(s, s.root, bark, [[1.41, -0.11, -0.022, 0.022, 0.031], [1.23, -0.09, -0.032, 0.172, 0.132],
        [1.023, -0.063, 0.005, 0.25, 0.185], [0.807, -0.024, 0.019, 0.225, 0.183],
        [0.535, 0.083, -0.038, 0.153, 0.138], [0.242, 0.083, -0.104, 0.224, 0.193],
        [0.125, 0.08, -0.082, 0.29, 0.235]], 'hide')
      for (const side of sides) {
        const root = s.joint(s.root, 'leg', [side * 0.161 + 0.077, 0.255, -0.092], side)
        barkLimb(s, root, [[0, 0, 0], [side * 0.16, -0.107, 0.091], [side * 0.274, -0.183, 0.185],
          [side * 0.318, -0.225, 0.305]], [0.105, 0.076, 0.048, 0.007], bark, grain)
        const branch = s.joint(s.root, 'arm', [side * 0.167, side < 0 ? 0.965 : 0.775, -0.036], side)
        barkLimb(s, branch, [[0, 0, 0], [side * 0.179, 0.09, 0.021], [side * 0.299, 0.203, -0.03],
          [side * 0.375, side > 0 ? 0.436 : 0.265, -0.07]], [0.095, 0.07, 0.049, 0.007], bark, grain)
      }
      const head = s.joint(s.root, 'head', [-0.085, 1.037, 0.137], 0, [0.09, 0.14, 0.13])
      s.relief(head, grain, [[-0.173, 0.19], [-0.25, 0.364], [-0.083, 0.259], [-0.021, 0.428],
        [0.065, 0.247], [0.198, 0.375], [0.229, 0.185], [0.171, -0.153], [-0.127, -0.166]],
      0.124, [0, 0, 0.01], [0, 0, -0.05], 'hide')
      rottenFace(s, head, bark, 0xd2f68b, 0.84)
      fungus(s, s.root, [0.199, 0.55, 0.068], 1.04, 0xceaa58, [-0.22, 0.11, -0.60])
      fungus(s, s.root, [-0.15, 0.412, 0.12], 0.84, 0x9e8862, [0.16, 0.13, 0.63])
      gem(s, s.root, [0.067, 0.678, 0.177], [0.073, 0.118, 0.05], 0xd2f68b, [0.20, -0.15, 0.25])
    },
  },
  GIL_616t2: { // Woodchip
    height: 1.21, span: 1.33, motion: 'bound',
    build(s) {
      const bark = 0x8e6749
      const grain = 0xbb9562
      const stump = s.joint(s.root, 'head', [-0.014, 0.424, 0], 0, [0.10, -0.24, 0.22])
      loft(s, stump, bark, [[0.718, -0.111, -0.043, 0.036, 0.038], [0.598, -0.078, -0.051, 0.191, 0.126],
        [0.371, -0.04, -0.007, 0.262, 0.202], [0.158, 0.003, 0.015, 0.276, 0.193],
        [-0.052, 0.027, 0.012, 0.215, 0.151], [-0.21, 0.025, -0.071, 0.151, 0.111]], 'hide')
      const splinters = [[-0.238, -0.11], [-0.213, 0.274], [-0.134, 0.208], [-0.083, 0.472],
        [-0.004, 0.305], [0.105, 0.384], [0.086, 0.252], [0.222, 0.328], [0.238, 0.087],
        [0.129, -0.228], [-0.062, -0.151], [-0.171, -0.242]] as const
      s.relief(stump, grain, splinters, 0.139, [-0.036, 0.319, 0.137], [-0.025, 0.06, -0.08], 'hide')
      const face = s.group(stump, [-0.038, 0.364, 0.132], [0.02, 0, 0.18])
      rottenFace(s, face, bark, 0xd8ed88, 0.69)
      for (const side of sides) {
        const twig = s.joint(s.root, 'arm', [side * 0.187 - 0.011, 0.59 + side * 0.036, 0.023], side)
        barkLimb(s, twig, [[0, 0, 0], [side * 0.163, 0.064, 0.027], [side * 0.253, 0.166 + side * 0.04, 0.094]],
          [0.065, 0.047, 0.006], bark, grain)
        const root = s.joint(s.root, 'leg', [side * 0.105, 0.282, -0.052], side)
        barkLimb(s, root, [[0, 0, 0], [side * 0.102, -0.107, side * 0.055], [side * 0.156, -0.22, 0.158 + side * 0.067]],
          [0.081, 0.059, 0.013], bark, grain)
      }
      fungus(s, stump, [0.113, 0.486, -0.013], 0.65, 0xce9657, [0.17, -0.11, -0.37])
      s.torus(stump, gold, [0.026, 0.013, -0.021], 0.196, 0.022, [1.32, 0, -0.13], 'trim')
    },
  },
}
