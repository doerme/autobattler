import type { Group } from 'three'
import type { Blueprint, Motion, Point, Sculpt } from '../sculpt.ts'

const sides = [-1, 1] as const
const around = 2 * Math.PI
const flat: Point = [Math.PI / 2, 0, 0]
const leather = 0x50332c
const shadow = 0x302735
const ivory = 0xf2d6a0
const brass = 0xdcaa5e
const steel = 0x9ac1c9

type Outline = readonly (readonly [number, number])[]
type Prop = (s: Sculpt, grip: Group) => void

// Shoulder, hip and head proportions vary with the anatomy as well as the pose.
const frames = {
  human:    [0.34, 0.21, 0.24, 0.76, 0.58, 0.209, 0.238, 0.185],
  elf:      [0.29, 0.17, 0.19, 0.86, 0.62, 0.183, 0.249, 0.168],
  dwarf:    [0.38, 0.22, 0.27, 0.49, 0.57, 0.247, 0.247, 0.215],
  gnome:    [0.26, 0.16, 0.21, 0.48, 0.48, 0.229, 0.235, 0.194],
  goblin:   [0.28, 0.17, 0.20, 0.54, 0.47, 0.211, 0.219, 0.173],
  orc:      [0.47, 0.25, 0.32, 0.67, 0.62, 0.244, 0.233, 0.227],
  troll:    [0.34, 0.18, 0.22, 0.87, 0.62, 0.204, 0.269, 0.204],
  worgen:   [0.39, 0.19, 0.24, 0.74, 0.59, 0.215, 0.234, 0.22],
  tuskarr:  [0.46, 0.27, 0.34, 0.49, 0.54, 0.275, 0.239, 0.224],
  skeleton: [0.32, 0.17, 0.19, 0.78, 0.51, 0.218, 0.237, 0.197],
  forsaken: [0.31, 0.18, 0.21, 0.72, 0.55, 0.208, 0.245, 0.183],
  quilboar: [0.40, 0.23, 0.28, 0.57, 0.56, 0.238, 0.226, 0.211],
  pandaren: [0.43, 0.26, 0.32, 0.56, 0.53, 0.261, 0.251, 0.213],
  kobold:   [0.28, 0.17, 0.22, 0.47, 0.44, 0.202, 0.218, 0.196],
  tortollan:[0.39, 0.25, 0.31, 0.43, 0.47, 0.229, 0.195, 0.226],
  venthyr:  [0.32, 0.18, 0.21, 0.82, 0.66, 0.189, 0.257, 0.182],
  tauren:   [0.51, 0.28, 0.34, 0.71, 0.60, 0.264, 0.246, 0.239],
  murloc:   [0.29, 0.16, 0.21, 0.44, 0.43, 0.248, 0.212, 0.228],
  ogre:     [0.55, 0.29, 0.37, 0.60, 0.67, 0.264, 0.225, 0.208],
} as const

interface Stance {
  bend: number
  lean: number
  turn: number
  spread: number
  step: number
  left: Point
  right: Point
}

// Hand coordinates are relative to each shoulder, with positive X pointing away from the body.
const stances = {
  ready:   { bend: 0.02, lean: 0.04, turn: -0.16, spread: 0.09, step: 0.09, left: [0.15, -0.43, 0.23], right: [0.21, -0.26, 0.29] },
  lunge:   { bend: 0.12, lean: 0.31, turn: -0.32, spread: 0.15, step: 0.28, left: [0.21, -0.38, -0.14], right: [0.14, -0.16, 0.52] },
  sneak:   { bend: 0.19, lean: 0.30, turn: 0.29, spread: 0.14, step: -0.22, left: [0.16, -0.31, 0.40], right: [0.25, -0.30, 0.13] },
  swagger: { bend: 0.00, lean: -0.14, turn: 0.23, spread: 0.06, step: -0.15, left: [0.06, -0.40, 0.11], right: [0.30, -0.18, 0.27] },
  offer:   { bend: 0.02, lean: 0.12, turn: 0.12, spread: 0.04, step: 0.04, left: [0.03, -0.32, 0.40], right: [0.02, -0.28, 0.45] },
  heave:   { bend: 0.13, lean: -0.12, turn: -0.24, spread: 0.18, step: 0.11, left: [0.21, -0.29, 0.29], right: [0.20, 0.10, 0.26] },
  guard:   { bend: 0.08, lean: 0.14, turn: -0.30, spread: 0.18, step: -0.12, left: [0.07, -0.24, 0.46], right: [0.21, -0.33, 0.07] },
  charge:  { bend: 0.11, lean: 0.43, turn: 0.30, spread: 0.08, step: 0.33, left: [0.15, -0.24, 0.45], right: [0.24, -0.22, -0.11] },
  flourish:{ bend: 0.03, lean: -0.12, turn: -0.11, spread: 0.05, step: 0.17, left: [0.35, -0.27, 0.21], right: [0.22, 0.07, 0.35] },
  work:    { bend: 0.09, lean: 0.26, turn: 0.10, spread: 0.12, step: 0.06, left: [-0.07, -0.22, 0.34], right: [0.10, -0.43, 0.36] },
  aim:     { bend: 0.10, lean: 0.12, turn: 0.31, spread: 0.17, step: -0.17, left: [0.19, -0.02, 0.40], right: [-0.11, -0.05, 0.30] },
  spell:   { bend: 0.01, lean: -0.06, turn: -0.20, spread: 0.10, step: -0.08, left: [0.24, -0.02, 0.41], right: [0.24, -0.20, 0.16] },
} satisfies Record<string, Stance>

type Outfit = 'vest' | 'coat' | 'stripes' | 'rags' | 'sash' | 'apron' | 'furs' | 'robe' | 'cloak' | 'armor' | 'bones'
type Hat = 'tricorne' | 'bandana' | 'hood' | 'helmet' | 'cap' | 'topHat' | 'goggles' | 'crown' | 'turban' | 'toque' | 'wideHat'
type Hair = 'sweep' | 'bun' | 'braids' | 'beard' | 'crest' | 'mane'

interface FigureProfile {
  frame: keyof typeof frames
  stance: keyof typeof stances
  outfit: Outfit
  colors: readonly [skin: number, fabric: number, lining: number, trim: number, hair?: number]
  height: number
  span?: number
  lift?: number
  motion?: Motion
  hat?: Hat
  hair?: Hair
  eyes?: number
  mask?: 'veil' | 'patch' | 'blindfold'
  build: Prop
  offhand?: Prop
  back?: Prop
  headpiece?: Prop
  gearAngle?: Point
  breadth?: number
  peg?: boolean
  legless?: boolean
}

function circleStrip(s: Sculpt, root: Group, color: number, radius: number, y: number, thickness: number): void {
  s.lathe(root, color, [0, y, 0], [[radius - 0.012, -thickness], [radius, -thickness * 0.57],
    [radius, thickness * 0.55], [radius - 0.012, thickness]], undefined, 'trim')
}

function coatTails(s: Sculpt, body: Group, width: number, depth: number, length: number, fabric: number,
  lining: number, kind: Outfit): void {
  const robe = kind === 'robe'
  const cloak = kind === 'cloak'
  const tattered = kind === 'rags'
  for (const side of sides) {
    const edgeY = cloak ? length : 0.11
    const hem = (robe ? -0.60 : cloak ? -0.54 : -0.33) + side * (tattered ? 0.11 : 0.03)
    const rows = [0, 0.32, 0.68, 1].map(row => [0, 0.25, 0.50, 0.75, 1].map((u, column): Point => {
      const arc = (robe ? 0.13 : cloak ? 1.14 : 0.52) + u * (robe ? Math.PI - 0.13 : 2.57)
      const fold = (column % 2 ? -0.016 : 0.033) * row
      const flare = row * (robe ? 1.23 : 1.07)
      const notch = row === 1 ? (tattered ? [0.08, -0.09, 0.09, -0.05, 0.06][column] : 0.035 * Math.cos(u * 7)) : 0
      const x = (width * (cloak ? 0.95 : 0.64) + flare * 0.12 + fold) * Math.sin(arc)
      const z = (depth * 0.94 + flare * 0.075 + fold) * Math.cos(arc) - row * (cloak ? 0.20 : 0.06)
      return [side * x + 0.06 * row * row, edgeY * (1 - row) + hem * row + notch, z]
    }))
    s.ribbon(body, fabric, rows, 'cloth', 0.046)
    s.tube(body, lining, rows.map((row): Point => row[0]), [0.022, 0.020, 0.021, 0.014], 'cloth')
    if (cloak || robe) s.tube(body, lining, rows[3], 0.013, 'cloth')
  }
}

function dress(s: Sculpt, body: Group, f: FigureProfile, width: number, depth: number, length: number): void {
  const { outfit } = f
  const [skin, fabric, lining, trim] = f.colors
  const naked = outfit === 'sash' || outfit === 'bones'
  const belly = outfit === 'furs' || outfit === 'apron' ? 0.95 : 0.73
  const y = (fraction: number) => fraction * length
  const shell = s.group(body)
  shell.scale.z = depth / width
  const profile = [[0, -0.07], [0.68, -0.06], [0.76, 0.04], [belly, 0.27],
    [0.89, 0.54], [0.98, 0.78], [0.88, 0.93], [0.43, 1.02], [0, 1.03]] as const
  if (outfit === 'bones') {
    s.tube(body, skin, [[0, 0, -0.02], [0.015, y(0.5), -0.07], [0, length, -0.018]], [0.086, 0.061, 0.092], 'hide')
    s.ellipsoid(body, skin, [0, 0.021, 0], [width * 0.68, 0.12, depth * 0.67], undefined, 'hide')
    for (const side of sides) for (const row of [0, 1, 2, 3]) {
      const level = y(0.85 - row * 0.13)
      const reach = width * (0.95 - row * 0.08)
      s.tube(body, skin, [[0, level, -0.07], [side * reach, level - 0.015, 0.036],
        [side * reach * 0.67, level - 0.048, depth * 0.90], [side * 0.052, level - 0.064, depth]],
      [0.038, 0.035, 0.028, 0.024], 'hide')
    }
    s.tube(body, skin, [[0, y(0.38), depth], [0, y(0.65), depth * 1.03], [0, y(0.89), depth * 0.81]], 0.035, 'hide')
  } else {
    s.lathe(shell, naked ? skin : fabric, [0, 0, 0], profile.map(([r, h]) => [r * width, y(h)]), undefined, naked ? 'hide' : 'cloth')
    s.ellipsoid(body, skin, [0, y(1.03), 0], [width * 0.30, 0.134, depth * 0.51], undefined, 'hide')
  }

  if (outfit === 'stripes') {
    for (let i = 1; i < profile.length - 2; i++) {
      const [r, level] = profile[i]
      const [nr, ny] = profile[i + 1]
      s.lathe(shell, lining, [0, 0, 0], [[r * width + 0.008, y(level)],
        [(r * 0.48 + nr * 0.52) * width + 0.008, y(level * 0.48 + ny * 0.52)]], undefined, 'cloth')
    }
  } else if (outfit === 'armor') {
    const outline = [[-0.82, 0.88], [-0.41, 1.04], [0.41, 1.04], [0.82, 0.88], [0.84, 0.58],
      [0.64, 0.29], [0, 0.17], [-0.64, 0.29], [-0.84, 0.58]] as const
    const rows = [...outline, outline[0]].map(([x, h]) => [1, 0.75, 0.34, 0.05].map((k): Point =>
      [x * width * k, y(0.66 + (h - 0.66) * k), depth * (1.20 - k * 0.65 + (1 - Math.abs(x)) * 0.13)]))
    s.ribbon(body, lining, rows, 'metal', 0.068)
    s.ellipsoid(body, lining, [0, y(0.66), depth * 0.97], [width * 0.24, y(0.23), 0.079], undefined, 'metal')
    s.tube(body, trim, rows.map((row): Point => row[0]), 0.022, 'trim')
    s.facet(body, trim, [0, y(0.71), depth * 1.29 + 0.053], [0.084, 0.115, 0.028], undefined, 'trim')
    for (const side of sides) s.relief(body, lining, [[0, 0.037], [width * side * 0.62, 0.03],
      [width * side * 0.71, -0.13], [width * side * 0.35, -0.21], [0, -0.12]], 0.072,
    [side * 0.06, 0.01, depth * 0.55], [0.15, side * 0.36, side * 0.10], 'metal')
  } else if (outfit === 'sash' || outfit === 'bones') {
    s.ribbon(body, fabric, [
      [[-width * 0.68, y(0.97), depth * 0.62], [-width * 0.55, y(1.01), depth * 0.69], [-width * 0.42, y(1.06), depth * 0.48]],
      [[-width * 0.33, y(0.63), depth * 1.03], [-width * 0.20, y(0.71), depth * 1.09], [-width * 0.07, y(0.77), depth * 1.06]],
      [[width * 0.18, y(0.32), depth * 1.05], [width * 0.31, y(0.40), depth * 1.10], [width * 0.43, y(0.47), depth * 1.05]],
      [[width * 0.57, y(0.09), depth * 0.59], [width * 0.66, y(0.13), depth * 0.71], [width * 0.73, y(0.23), depth * 0.68]],
    ], 'cloth', 0.034)
  } else {
    for (const side of sides) {
      const lapel = [
        [side * width * 0.32, y(1.02), depth * 0.56], [side * width * 0.27, y(0.74), depth * 1.00],
        [side * width * 0.13, y(0.44), depth * 1.04], [side * width * 0.09, y(0.17), depth * 0.98],
      ] as const
      const lapelWidth = outfit === 'vest' ? 0.53 : 0.27
      s.ribbon(body, lining, lapel.map(([x, v, z], i): Point[] => [[x, v, z],
        [x + side * width * lapelWidth * 0.54, v + 0.01, z - 0.014],
        [x + side * width * lapelWidth, v - i * 0.016, z - 0.065]]), 'cloth', 0.040)
      if (outfit === 'coat' || outfit === 'robe') {
        s.tube(body, trim, lapel, 0.015, 'trim')
        for (const level of [0.44, 0.64, 0.83]) s.disc(body, trim, [side * width * 0.37, y(level), depth * 1.00],
          [0.027, 0.031, 0.015], [Math.PI / 2, side * 0.10, side * 0.20], 'trim')
      }
    }
  }

  if (outfit === 'coat' || outfit === 'robe' || outfit === 'cloak' || outfit === 'rags') {
    coatTails(s, body, width, depth, length, fabric, lining, outfit)
  }
  if (outfit === 'apron') {
    s.ribbon(body, lining, [[0.78, 0.57, 1.03], [0.43, 0.64, 1.06], [0.02, 0.80, 0.97], [-0.34, 0.72, 1.09]]
      .map(([h, w, z]) => [-1, -0.52, 0, 0.46, 1].map((x): Point =>
        [x * width * w, y(h) + 0.035 * x * x, depth * z + 0.051 * (1 - x * x)])), 'cloth', 0.041)
    s.bevel(body, fabric, [width * 0.30, y(0.16), depth + 0.065], [width * 0.51, 0.12, 0.042], [0.19, 0.22, -0.09])
  }
  if (outfit === 'furs' || outfit === 'cloak') {
    for (const side of sides) for (const [index, angle] of [0.40, 0.79, 1.23, 1.83, 2.52].entries()) {
      const x = side * Math.sin(angle) * width
      const z = Math.cos(angle) * depth
      s.tube(body, lining, [[x * 0.47, y(1.07), z * 0.55], [x * 0.81, y(0.91), z * 1.05],
        [x * 1.07, y(0.69 - (index % 2) * 0.10), z * 1.10]], [0.062, 0.085, 0.010], outfit === 'furs' ? 'hide' : 'cloth')
    }
  }

  s.lathe(shell, outfit === 'sash' ? lining : leather, [0, 0.075, 0], [[width * 0.73, -0.052],
    [width * 0.815, -0.041], [width * 0.819, 0.036], [width * 0.78, 0.054]], undefined, 'hide')
  s.bevel(body, trim, [0.016, 0.079, depth * 0.82 + 0.019], [0.165, 0.112, 0.057], [0, 0, -0.12], 'trim')
  s.bevel(body, leather, [0.023, 0.079, depth * 0.82 + 0.051], [0.088, 0.054, 0.017], [0, 0, -0.12])
}

function legs(s: Sculpt, f: FigureProfile, stance: Stance, hip: number, height: number, build: number): void {
  const [skin, fabric, lining, trim] = f.colors
  for (const side of sides) {
    const leg = s.joint(s.root, 'leg', [side * hip * 0.77, height, -0.016], side)
    const width = 0.105 + build * 0.065
    const step = side * stance.step
    const hover = f.lift && side < 0 ? 0.085 : 0
    const foot: Point = [side * stance.spread, -height + 0.14 + hover, step - 0.058]
    const knee: Point = [side * stance.spread * 0.74, foot[1] * 0.48, step * 0.53 + stance.bend * 0.65]
    if (f.peg && side < 0) {
      s.tube(leg, fabric, [[0, 0, 0], knee], [width * 1.19, width], 'cloth')
      s.tube(leg, 0x9a6839, [knee, [foot[0], foot[1] - 0.10, foot[2]]], [0.071, 0.045], 'hide')
      s.disc(leg, trim, knee, [0.108, 0.085, 0.09], [0.16, 0, side * 0.12], 'trim')
      s.disc(leg, trim, [foot[0], foot[1] - 0.09, foot[2]], [0.050, 0.059, 0.044], undefined, 'trim')
      continue
    }
    const skeletal = f.outfit === 'bones'
    s.tube(leg, skeletal ? skin : fabric, [[0, 0, 0], knee, foot], skeletal ? [0.072, 0.059, 0.045] :
      [width * 1.14, width, width * 0.80], skeletal ? 'hide' : 'cloth')
    const boot = s.group(leg, foot, [0.08 - step * 0.32, side * 0.22, 0])
    const armored = f.outfit === 'armor'
    const hoof = f.frame === 'tauren' || f.frame === 'quilboar'
    const color = armored || f.outfit === 'furs' ? lining : leather
    s.ellipsoid(boot, color, [0, -0.025, hoof ? 0.067 : 0.074], [width, 0.102, width * (hoof ? 1.16 : 1.59)],
      [-0.14, 0, 0], armored ? 'metal' : 'hide')
    s.bevel(boot, shadow, [0, -0.101, 0.063], [width * 1.93, 0.046, width * (hoof ? 2.21 : 2.90)])
    if (hoof) s.bevel(boot, shadow, [0, -0.022, width * 1.53], [0.021, 0.103, 0.060])
    else s.lathe(boot, color, [0, 0, 0], [[width * 0.78, -0.04], [width * 0.82, 0.071], [width * 1.05, 0.16],
      [width * 1.07, 0.198], [width * 0.81, 0.213]], undefined, armored ? 'metal' : 'hide')
    if (armored || f.outfit === 'coat' || f.outfit === 'vest') {
      s.bevel(boot, trim, [side * 0.035, 0.104, width * 0.86], [0.083, 0.062, 0.031], [0, side * 0.21, 0], 'trim')
    }
  }
}

function arm(s: Sculpt, body: Group, f: FigureProfile, side: number, palm: Point, width: number,
  shoulder: number, upper: number): Group {
  const [skin, fabric, lining, trim] = f.colors
  const skeletal = f.outfit === 'bones'
  const bare = f.outfit === 'sash' || skeletal
  const joint = s.joint(body, 'arm', [side * shoulder * 0.9, upper, 0.015], side)
  const [x, y, z] = palm
  const elbow: Point = [side * (x * 0.59 + 0.091), y * 0.38 - 0.155, z * 0.31 - 0.052]
  const hand: Point = [side * x, y, z]
  s.tube(joint, bare ? skin : fabric, [[0, 0.016, 0], elbow, hand], skeletal ? [0.063, 0.051, 0.045] :
    [width * 1.2, width * 0.92, width * 0.65], bare ? 'hide' : 'cloth')
  s.ellipsoid(joint, skeletal ? skin : bare ? skin : lining, [side * 0.042, -0.018, 0.01],
    [width * 1.17, width * 1.21, width * 1.22], [0.16, 0, side * 0.2], bare ? 'hide' : 'cloth')
  if (f.outfit === 'armor' || f.outfit === 'furs') {
    const armored = f.outfit === 'armor'
    s.ellipsoid(joint, lining, [side * 0.055, 0.071, 0.025], [width * 1.62, width * 0.86, width * 1.50],
      [0, 0, -side * 0.23], armored ? 'metal' : 'hide')
    for (const row of [0, 1]) s.tube(joint, armored ? trim : skin,
      [[side * width * 1.50, 0.052 - row * 0.073, width * 0.47], [side * width * 0.76, 0.062 - row * 0.073, width * 1.40],
        [-side * width * 0.55, 0.05 - row * 0.073, width * 1.15]], [0.02, 0.031, 0.016], armored ? 'trim' : 'hide')
  }
  const cuff: Point = [hand[0] * 0.78 + elbow[0] * 0.22, hand[1] * 0.78 + elbow[1] * 0.22, hand[2] * 0.78 + elbow[2] * 0.22]
  if (!skeletal) s.ellipsoid(joint, lining, cuff, [width * 0.89, width * 0.87, width * 0.86], undefined,
    f.outfit === 'armor' ? 'metal' : 'hide')
  const grip = s.group(joint, hand)
  s.ellipsoid(grip, skin, [0, 0, 0], [width * 0.80, width * 0.83, width * 0.76], undefined, 'hide')
  for (const i of [-1, 0, 1]) s.ellipsoid(grip, skin, [i * width * 0.37, -width * 0.32, width * 0.56],
    [width * 0.25, width * 0.42, width * 0.22], [0.15, 0, -side * 0.11], 'hide')
  s.ellipsoid(grip, skin, [-side * width * 0.59, width * 0.27, width * 0.43],
    [width * 0.31, width * 0.55, width * 0.31], [0.09, 0, side * 0.51], 'hide')
  return grip
}

function eyes(s: Sculpt, head: Group, x: number, y: number, z: number, size: number, color?: number, socket = shadow): void {
  for (const side of sides) {
    const tilt: Point = [0, side * 0.25, -side * 0.13]
    s.ellipsoid(head, socket, [side * x, y, z], [size * 1.28, size, size * 0.45], tilt)
    s.ellipsoid(head, color ?? ivory, [side * x, y, z + size * 0.30], [size * 0.88, size * 0.62, size * 0.34], tilt,
      color ? 'glow' : 'hide')
    if (!color) {
      s.ellipsoid(head, shadow, [side * x - size * 0.08, y, z + size * 0.61], [size * 0.36, size * 0.49, size * 0.15], tilt)
      s.ellipsoid(head, 0xffead2, [side * x - size * 0.16, y + size * 0.19, z + size * 0.74],
        [size * 0.11, size * 0.13, size * 0.06])
    }
  }
}

function teeth(s: Sculpt, head: Group, x: number, y: number, z: number, length: number, up: number): void {
  for (const side of sides) s.tube(head, ivory, [[side * x, y, z], [side * (x + length * 0.18), y + up * length * 0.61, z + length * 0.13],
    [side * (x + length * 0.34), y + up * length, z + length * 0.42]], [0.041, 0.027, 0.004], 'hide')
}

function face(s: Sculpt, head: Group, f: FigureProfile, radii: Point): void {
  const [skin, , , , hair = shadow] = f.colors
  const [w, h, d] = radii
  const species = f.frame
  const skull = species === 'skeleton'
  const ape = species === 'pandaren' || species === 'tuskarr' || species === 'kobold' || species === 'worgen' ||
    species === 'quilboar' || species === 'tauren' || species === 'tortollan'
  const beastNose = species === 'quilboar' || species === 'tuskarr' || species === 'tauren'
  const eyeZ = d * 0.89
  const eyeX = w * (ape ? 0.52 : 0.47)
  const eyeY = h * (ape ? 0.20 : 0.17)
  s.ellipsoid(head, skin, [0, 0.029, -0.020], [w, h * 0.89, d], undefined, 'hide')
  if (skull) {
    const jaw = s.joint(head, 'jaw', [0, -h * 0.53, d * 0.37])
    s.ellipsoid(jaw, skin, [0, -0.031, d * 0.26], [w * 0.72, h * 0.32, d * 0.65], undefined, 'hide')
    s.relief(head, shadow, [[-0.045, -0.027], [0, 0.063], [0.045, -0.027], [0.020, -0.048], [-0.018, -0.048]],
      0.025, [0, -0.047, d * 0.99])
    for (const x of [-0.10, -0.052, 0, 0.052, 0.10]) {
      s.bevel(head, skin, [x, -h * 0.42, d * 1.03 - Math.abs(x) * 0.25], [0.045, 0.071, 0.043])
      s.bevel(jaw, ivory, [x, 0.012, d * 0.72 - Math.abs(x) * 0.24], [0.039, 0.043, 0.037])
    }
  } else if (species === 'murloc') {
    const jaw = s.joint(head, 'jaw', [0, -0.091, d * 0.50])
    s.ellipsoid(head, skin, [0, -0.031, d * 0.80], [w * 0.91, 0.084, d * 0.66], [0.1, 0, 0], 'hide')
    s.ellipsoid(jaw, f.colors[2], [0, -0.051, d * 0.50], [w * 0.80, 0.061, d * 0.55], undefined, 'hide')
    for (const x of [-0.13, -0.05, 0.055, 0.135]) s.disc(head, ivory,
      [x, -0.094, d * 1.37 - x * x * 2], [0.026, 0.005, 0.060], [0.23, 0, x * 2.4], 'hide')
    for (const side of sides) {
      s.ellipsoid(head, skin, [side * w * 0.75, 0.067, d * 0.59], [0.116, 0.103, 0.108], undefined, 'hide')
      s.ellipsoid(head, 0xf6bb53, [side * w * 0.83, 0.074, d * 1.014], [0.068, 0.071, 0.031], [0, side * 0.27, 0])
      s.ellipsoid(head, shadow, [side * w * 0.83, 0.073, d * 1.145], [0.018, 0.043, 0.011], [0, side * 0.22, 0])
      s.relief(head, f.colors[2], [[0, 0.08], [side * 0.18, 0.11], [side * 0.11, 0.006],
        [side * 0.17, -0.08], [0, -0.056]], 0.024, [side * w * 0.90, -0.026, -0.066], [0, side * 0.34, 0], 'hide')
    }
    return
  } else if (ape) {
    const muzzleZ = d * (species === 'worgen' ? 1.04 : 0.87)
    const muzzle = beastNose || species === 'pandaren' || species === 'tortollan' ? ivory : skin
    for (const side of sides) s.ellipsoid(head, muzzle, [side * w * 0.29, -h * 0.38, muzzleZ],
      [w * (beastNose ? 0.58 : 0.46), h * 0.44, d * (species === 'worgen' ? 0.77 : 0.53)],
      [0.11, side * 0.17, side * 0.11], 'hide')
    const pig = species === 'quilboar'
    const noseZ = muzzleZ + d * (species === 'worgen' ? 0.71 : 0.49)
    s.ellipsoid(head, pig ? 0xcd8a7f : species === 'tortollan' ? skin : shadow,
      [0, -h * 0.27, noseZ], [w * (pig ? 0.54 : 0.33), h * (pig ? 0.26 : 0.16), d * 0.24], undefined, 'hide')
    if (pig || species === 'tauren') for (const side of sides) {
      s.ellipsoid(head, shadow, [side * w * 0.19, -h * 0.24, noseZ + d * 0.22], [0.031, 0.027, 0.013])
    }
    if (species === 'tuskarr') teeth(s, head, w * 0.51, -h * 0.44, muzzleZ + 0.055, 0.23, -1)
    if (pig || species === 'worgen') teeth(s, head, w * 0.45, -h * 0.55, muzzleZ + d * 0.39, pig ? 0.135 : 0.080, 1)
    if (species === 'pandaren') for (const side of sides) s.ellipsoid(head, hair, [side * eyeX, eyeY, eyeZ - 0.014],
      [0.090, 0.078, 0.043], [0, side * 0.40, -side * 0.40], 'hide')
  } else {
    const heavy = species === 'orc' || species === 'dwarf' || species === 'troll' || species === 'ogre'
    const longNose = species === 'goblin' || species === 'troll' || species === 'venthyr'
    s.ellipsoid(head, skin, [0, -h * 0.44, d * 0.16], [w * (heavy ? 0.90 : 0.73), h * 0.57, d * 0.83], undefined, 'hide')
    s.ellipsoid(head, skin, [0, -h * 0.12, d * 0.95], [w * (heavy ? 0.35 : 0.24), h * 0.24, d * (longNose ? 0.65 : 0.38)],
      [longNose ? -0.59 : -0.16, 0, 0], 'hide')
    s.tube(head, 0x694047, [[-w * 0.41, -h * 0.49, d * 0.86], [0, -h * 0.54, d * 1.002],
      [w * 0.41, -h * 0.45, d * 0.86]], [0.010, 0.015, 0.008], 'hide')
    if (heavy && species !== 'dwarf') teeth(s, head, w * 0.42, -h * 0.61, d * 0.93, species === 'troll' ? 0.22 : 0.133, 1)
    if (species === 'venthyr') teeth(s, head, w * 0.28, -h * 0.43, d * 0.98, 0.065, -1)
  }

  for (const side of sides) {
    if (species === 'worgen' || species === 'quilboar') {
      s.tube(head, skin, [[side * w * 0.71, h * 0.42, -0.04], [side * w * 1.01, h * 1.02, -0.09],
        [side * w * 1.13, h * (species === 'worgen' ? 1.70 : 1.37), -0.10]], [0.089, 0.060, 0.010], 'hide')
      s.ellipsoid(head, 0xae786d, [side * w, h * 1.01, -0.036], [0.044, 0.091, 0.028], [0, 0, -side * 0.29], 'hide')
    } else if (species === 'tauren') {
      s.tube(head, ivory, [[side * w * 0.62, h * 0.62, -0.06], [side * w * 1.40, h * 0.81, -0.046],
        [side * w * 1.78, h * 1.38, 0.026]], [0.085, 0.061, 0.006], 'hide')
      s.ellipsoid(head, hair, [side * w * 1.05, 0.071, -0.026], [0.121, 0.060, 0.075], [0, 0, side * 0.23], 'hide')
    } else if (species === 'pandaren' || species === 'kobold') {
      s.ellipsoid(head, hair, [side * w * 0.82, h * 0.78, -0.017], [0.101, 0.112, 0.064], [0, 0, -side * 0.29], 'hide')
      if (species === 'kobold') {
        s.ellipsoid(head, 0xd19288, [side * w * 0.86, h * 0.80, 0.033], [0.057, 0.07, 0.028], [0, 0, -side * 0.27], 'hide')
        s.tube(head, ivory, [[side * 0.065, -0.093, d * 1.29], [side * 0.174, -0.072, d * 1.37], [side * 0.306, -0.038, d * 1.29]],
          [0.010, 0.008, 0.002])
      }
    } else if (species === 'goblin' || species === 'elf' || species === 'troll' || species === 'orc' || species === 'venthyr' || species === 'ogre') {
      const reach = species === 'orc' || species === 'ogre' ? 0.105 : species === 'venthyr' ? 0.128 : 0.225
      s.tube(head, skin, [[side * w * 0.86, -0.021, -0.043], [side * (w + reach * 0.46), 0.055, -0.064],
        [side * (w + reach), 0.13 + reach * 0.32, -0.124]], [0.085, 0.056, 0.004], 'hide')
      s.ellipsoid(head, 0xae786d, [side * (w + reach * 0.28), 0.043, -0.005], [0.080, 0.031, 0.016], [0, 0, side * 0.48], 'hide')
    } else if (!skull && species !== 'tortollan') {
      const ear = species === 'tuskarr' ? 0.057 : 0.080
      s.ellipsoid(head, skin, [side * w * 0.94, -0.007, -0.04], [ear * 0.79, ear, ear * 0.77], [0, 0, side * 0.33], 'hide')
    }
    if (!skull && species !== 'pandaren') {
      s.tube(head, ape ? skin : hair, [[side * eyeX * 0.51, eyeY + 0.042, eyeZ + 0.028],
        [side * eyeX * 1.02, eyeY + 0.066, eyeZ + 0.016], [side * (eyeX + 0.064), eyeY + 0.047, eyeZ - 0.028]],
      [0.016, 0.026, 0.008], 'hide')
    }
  }
  eyes(s, head, eyeX, eyeY, eyeZ, skull ? 0.063 : ape ? 0.049 : 0.045, f.eyes, skull ? 0x322a3c : shadow)
  if (f.mask === 'patch') {
    s.tube(head, leather, [[-w, 0.131, -0.035], [-w * 0.49, 0.075, eyeZ + 0.064],
      [0, 0.012, d * 1.21], [w * 0.87, -0.073, d * 0.70]], 0.017, 'hide')
    s.ellipsoid(head, shadow, [-eyeX, eyeY, eyeZ + 0.063], [0.084, 0.070, 0.029], [0, -0.24, -0.29], 'hide')
  } else if (f.mask) {
    const low = f.mask === 'veil' ? -h * 0.84 : -h * 0.07
    const high = f.mask === 'veil' ? -h * 0.03 : h * 0.43
    s.ribbon(head, f.colors[2], [high, (high + low) / 2, low].map((y, i) => [-1, -0.56, 0, 0.56, 1].map((u): Point =>
      [u * w * (1.02 - i * 0.09), y + h * u * u * 0.14, d * (0.66 + (1.04 - u * u) * 0.61)])), 'cloth', 0.029)
  }
}

function hairstyle(s: Sculpt, head: Group, f: FigureProfile, [w, h, d]: Point): void {
  const [, fabric, , trim, hair = shadow] = f.colors
  if (!f.hair && !['human', 'elf', 'dwarf', 'gnome', 'troll', 'orc', 'forsaken', 'venthyr'].includes(f.frame)) return
  const kind = f.hair ?? 'sweep'
  if (kind === 'beard') {
    s.ellipsoid(head, hair, [0, -h * 0.63, d * 0.53], [w * 0.94, h * 0.59, d * 0.61], [0.24, 0, 0])
    for (const side of sides) {
      s.tube(head, hair, [[side * w * 0.48, -h * 0.56, d * 0.74], [side * w * 0.67, -h * 1.15, d * 0.91],
        [side * w * 0.35, -h * 1.71, d * 0.98]], [0.098, 0.079, 0.023])
      s.tube(head, hair, [[0, -h * 0.37, d * 1.01], [side * w * 0.42, -h * 0.46, d * 1.15],
        [side * w * 0.82, -h * 0.29, d * 0.88]], [0.031, 0.051, 0.006])
      s.disc(head, trim, [side * w * 0.43, -h * 1.51, d * 0.94], [0.058, 0.051, 0.048], [0, 0, side * 0.24], 'trim')
    }
  }
  if (kind === 'crest') {
    const crest = s.joint(head, 'crest', [0, h * 0.66, -d * 0.15])
    for (let i = 0; i < 5; i++) s.tube(crest, i % 2 ? fabric : hair,
      [[0, -0.02, d * (0.68 - i * 0.34)], [0.016 * i, 0.13 + i * 0.019, d * (0.56 - i * 0.34)],
        [0.035 * i, 0.20 + i * 0.021, d * (0.20 - i * 0.34)]], [0.070, 0.052, 0.005])
    return
  }
  if (!f.hat || kind === 'braids' || kind === 'mane' || kind === 'bun') {
    s.ellipsoid(head, hair, [0, h * 0.47, -d * 0.36], [w * 1.04, h * 0.66, d * 0.86])
    for (const side of sides) s.tube(head, hair, [[side * w * 0.24, h * 0.94, d * 0.31],
      [side * w * 0.74, h * 0.70, d * 0.56], [side * w * 0.94, h * 0.10, d * 0.28]], [0.064, 0.064, 0.017])
  }
  if (kind === 'bun') {
    s.ellipsoid(head, hair, [w * 0.22, h * 1.06, -d * 0.89], [w * 0.53, h * 0.49, d * 0.57])
    s.torus(head, trim, [w * 0.17, h * 0.92, -d * 0.72], w * 0.38, 0.017, [0.37, 0.23, 0], 'trim')
  }
  if (kind === 'braids' || kind === 'mane') for (const side of sides) {
    const braid = kind === 'braids'
    s.tube(head, hair, [[side * w * 0.91, h * 0.48, -d * 0.22], [side * w * 1.06, -h * 0.37, -0.012],
      [side * w * 1.19, -h * 1.0, d * 0.31], [side * w * 1.22, -h * (braid ? 1.90 : 1.53), d * 0.20]],
    [0.084, 0.078, 0.071, 0.014])
    if (braid) for (const y of [-h * 0.98, -h * 1.24, -h * 1.49]) s.disc(head, trim,
      [side * w * 1.19, y, d * 0.25], [0.065, 0.061, 0.041], [0.12, 0, side * -0.18], 'trim')
  }
}

function headwear(s: Sculpt, head: Group, f: FigureProfile, [width, height, depth]: Point): void {
  const [, fabric, lining, trim] = f.colors
  const hat = f.hat
  if (!hat) return
  const w = width + 0.031
  const cap = s.group(head, [0, height * 0.65, -depth * 0.22], [0.04, -0.1, -0.09])
  if (hat === 'tricorne') {
    s.ellipsoid(cap, fabric, [0, 0.018, 0], [w, 0.166, depth * 1.13], undefined, 'cloth')
    const rows = [0, 0.45, 0.83, 1].map(k => Array.from({ length: 25 }, (_, i): Point => {
      const turn = i * around / 24
      const corner = (1 + Math.cos(turn * 3)) / 2
      const radius = w * (0.82 + k * (0.47 + corner * 0.47))
      return [Math.sin(turn) * radius, -0.043 + k * (0.064 + corner * 0.15) * k, Math.cos(turn) * radius * 0.81]
    }))
    s.ribbon(cap, lining, rows, 'cloth', 0.048)
    s.tube(cap, trim, rows[3], 0.018, 'trim')
    s.facet(cap, trim, [0, 0.053, w * 1.46], [0.061, 0.100, 0.032], undefined, 'trim')
  } else if (hat === 'hood') {
    const rows = [[0.24, 0.12, 0.63], [0.12, 0.94, 1.17], [-0.03, 1.02, 1.04], [-0.23, 0.94, 0.98], [-0.36, 0.88, 1.03]]
      .map(([y, r, z]) => [-1, -0.85, -0.60, -0.30, 0, 0.30, 0.60, 0.85, 1].map((u): Point =>
        [Math.sin(u * Math.PI / 2) * w * r, y - Math.abs(u) * 0.06, depth * (0.68 - Math.cos(u * Math.PI / 2) * z * 1.74)]))
    s.ribbon(cap, fabric, rows, 'cloth', 0.057)
    s.tube(cap, lining, [...rows.slice().reverse().map(row => row[0]), [0, 0.244, depth * 0.65], ...rows.map(row => row[8])],
      [0.030, 0.023, 0.020, 0.023, 0.030], 'cloth')
  } else if (hat === 'bandana') {
    s.lathe(cap, lining, [0, 0, 0], [[w * 0.87, -0.102], [w, -0.067], [w * 0.98, 0.031],
      [w * 0.83, 0.111], [w * 0.37, 0.137], [0, 0.144]], undefined, 'cloth')
    const knot = s.joint(cap, 'crest', [w * 0.77, -0.039, -depth * 0.36], 1)
    s.ellipsoid(knot, lining, [0, 0, 0], [0.081, 0.065, 0.091], undefined, 'cloth')
    for (const tail of sides) s.tube(knot, lining, [[0.022, 0, -0.013], [0.104, -0.126, tail * 0.055 - 0.032],
      [0.163 + tail * 0.047, -0.29, -0.093]], [0.054, 0.040, 0.009], 'cloth')
  } else if (hat === 'helmet') {
    s.lathe(cap, lining, [0, 0, 0], [[w, -0.075], [w * 1.10, 0.021], [w, 0.122], [w * 0.62, 0.201], [0, 0.224]], undefined, 'metal')
    circleStrip(s, cap, trim, w * 1.08, 0.004, 0.025)
    for (const side of sides) s.relief(cap, lining, [[-0.072, 0.039], [0.095, 0.041], [0.101, -0.120],
      [0.029, -0.248], [-0.077, -0.207]], 0.045, [side * w * 0.85, -0.053, depth * 0.62], [0.08, side * 1.15, 0], 'metal')
    s.relief(cap, trim, [[-0.065, 0], [0, 0.10], [0.065, 0], [0.038, -0.20], [-0.031, -0.20]], 0.039,
      [0, 0.035, w * 0.96], [0.05, 0, 0], 'trim')
  } else if (hat === 'goggles') {
    s.ellipsoid(cap, leather, [0, 0.015, 0], [w, 0.144, depth * 1.27], undefined, 'hide')
    for (const side of sides) {
      const lens = s.group(head, [side * w * 0.46, height * 0.18, depth + 0.041], [0, side * 0.31, 0])
      s.disc(lens, 0x354755, [0, 0, 0.041], [0.072, 0.091, 0.086], flat, 'metal')
      s.torus(lens, trim, [0, 0, 0.087], 0.073, 0.020, undefined, 'trim')
      s.ellipsoid(lens, 0x63abb2, [0, 0, 0.091], [0.063, 0.063, 0.026], undefined, 'metal')
    }
  } else if (hat === 'crown') {
    circleStrip(s, cap, trim, w, -0.029, 0.039)
    for (let i = 0; i < 7; i++) {
      const angle = i * around / 7
      s.relief(cap, trim, [[-0.077, -0.035], [0.077, -0.035], [0.056, 0.054], [0, 0.119 + (i === 0 ? 0.09 : 0)], [-0.052, 0.061]],
        0.030, [Math.sin(angle) * w * 0.92, 0.01, Math.cos(angle) * w * 0.92], [-0.18, angle, 0], 'trim')
    }
    s.facet(cap, fabric, [0, 0.06, w + 0.019], [0.044, 0.067, 0.023], undefined, 'glow')
  } else if (hat === 'turban' || hat === 'toque') {
    const tall = hat === 'toque'
    s.lathe(cap, lining, [0, 0, 0], [[0, -0.061], [w * 0.88, -0.057], [w * 0.96, 0.026], [w * (tall ? 0.90 : 1.10), 0.117],
      [w * (tall ? 1.19 : 0.88), tall ? 0.28 : 0.176], [w * 0.80, tall ? 0.34 : 0.195], [0, tall ? 0.35 : 0.207]], undefined, 'cloth')
    circleStrip(s, cap, trim, w * 0.975, 0.026, 0.019)
    for (let i = 0; i < 7; i++) {
      const a = i * around / 7
      const fold = s.group(cap, [0, 0, 0], [0, a, 0])
      s.tube(fold, lining, [[0, 0.048, w * 0.91], [w * 0.18, tall ? 0.24 : 0.103, w * 1.07],
        [w * 0.24, tall ? 0.324 : 0.178, w * 0.82]], [0.037, 0.053, 0.019], 'cloth')
    }
  } else {
    const tall = hat === 'topHat'
    const brim = w * (hat === 'wideHat' ? 1.65 : 1.24)
    s.lathe(cap, lining, [0, 0, 0], [[w * 0.59, -0.082], [brim * 0.96, -0.065], [brim, -0.034], [brim * 0.92, -0.005],
      [w, 0.023], [w * 0.94, 0.074], [w * (tall ? 1.11 : 0.83), tall ? 0.303 : 0.139],
      [w * 0.88, tall ? 0.333 : 0.171], [0, tall ? 0.333 : 0.183]], undefined, 'cloth')
    circleStrip(s, cap, trim, w * 0.992, 0.048, 0.030)
  }
}

export function figure(f: FigureProfile): Blueprint {
  const { height, span = 1.87, motion = 'stride', lift } = f
  return {
    height, span, motion, lift,
    build(s) {
      const stance: Stance = stances[f.stance]
      const [shoulder, hips, depth, hipHeight, bodyLength, w, h, d] = frames[f.frame]
      const breadth = f.breadth ?? 1
      const hip = hipHeight - stance.bend
      const width = shoulder * breadth
      const torso = s.group(s.root, [stance.turn * 0.15, hip, stance.lean * 0.20],
        [stance.lean, stance.turn, -stance.turn * 0.17])
      if (!f.legless) legs(s, f, stance, hips * breadth, hip, width)
      dress(s, torso, f, width, depth * breadth, bodyLength)
      const head = s.joint(torso, 'head', [0, bodyLength + h * 0.62, 0.045], 0,
        [-stance.lean * 0.68, -stance.turn * 0.54, stance.turn * 0.23])
      face(s, head, f, [w, h, d])
      hairstyle(s, head, f, [w, h, d])
      headwear(s, head, f, [w, h, d])
      f.headpiece?.(s, head)
      for (const side of sides) {
        const palm = arm(s, torso, f, side, side < 0 ? stance.left : stance.right, 0.073 + width * 0.116, width, bodyLength * 0.81)
        const prop = side < 0 ? f.offhand : f.build
        if (!prop) continue
        const grip = s.group(palm, [0, 0, 0.054], side > 0 && f.gearAngle ? f.gearAngle : [0.07, side * 0.14, -side * 0.25])
        prop(s, grip)
        if (side > 0) s.socket(grip, 'cast', [0, 0.20, 0.10])
      }
      if (f.back) f.back(s, s.group(torso, [0, bodyLength * 0.57, -depth * breadth * 0.86], [0.11, 0, 0]))
    },
  }
}

export function haft(s: Sculpt, grip: Group, color: number, bottom: number, top: number, width = 0.045): void {
  s.tube(grip, color, [[0, bottom, 0], [0, 0, 0], [0.013, top, 0]], [width * 0.85, width, width * 0.91])
  for (const y of [-0.097, 0.094]) circleStrip(s, grip, brass, width * 1.27, y, 0.024)
  for (const y of [-0.060, -0.029, 0.005, 0.039, 0.069]) s.disc(grip, leather, [0, y, 0],
    [width * 1.07, width * 1.13, 0.022], [0, 0, -0.16], 'hide')
}

const blades = {
  cutlass: [[-0.086, 0], [0.080, 0], [0.139, 0.26], [0.107, 0.48], [-0.038, 0.61], [-0.231, 0.635],
    [-0.101, 0.505], [-0.067, 0.381], [-0.055, 0.233]],
  rapier: [[-0.055, 0], [0.050, 0], [0.037, 0.51], [-0.019, 0.77], [-0.041, 0.43]],
  dagger: [[-0.089, 0], [0.078, 0], [0.109, 0.169], [0.016, 0.437], [-0.068, 0.276], [-0.103, 0.122]],
  saber: [[-0.062, 0], [0.086, 0], [0.090, 0.30], [0.042, 0.56], [-0.113, 0.74], [-0.083, 0.49], [-0.067, 0.24]],
  greatsword: [[-0.11, 0], [0.114, 0], [0.132, 0.155], [0.082, 0.218], [0.103, 0.62],
    [0.032, 0.84], [-0.095, 0.641], [-0.100, 0.243], [-0.147, 0.14]],
  cleaver: [[-0.092, 0], [0.137, -0.02], [0.233, 0.098], [0.27, 0.388], [0.16, 0.51],
    [-0.182, 0.51], [-0.155, 0.387], [-0.182, 0.29], [-0.098, 0.20]],
} satisfies Record<string, Outline>

export function sword(kind: keyof typeof blades, color = steel, size = 1, trim = brass): Prop {
  return (s, parent) => {
    const grip = s.group(parent)
    grip.scale.setScalar(size)
    haft(s, grip, shadow, -0.18, 0.19, 0.039)
    s.ellipsoid(grip, trim, [0, -0.174, 0], [0.062, 0.065, 0.049], undefined, 'trim')
    const blade = blades[kind]
    s.relief(grip, color, blade, 0.060, [0, 0.132, 0], undefined, 'metal')
    s.relief(grip, 0xc8e3da, blade.map(([x, y]) => [x * 0.58 - 0.011, y * 0.94]), 0.017, [0, 0.146, 0.032], undefined, 'metal')
    const guard = kind === 'greatsword' || kind === 'cleaver' ? 0.176 : 0.117
    s.tube(grip, trim, [[-guard, 0.184, 0], [-guard * 0.72, 0.127, 0], [0, 0.105, 0.007], [guard, 0.156, 0]],
      [0.021, 0.033, 0.043, 0.023], 'trim')
    if (kind === 'cutlass' || kind === 'rapier') s.tube(grip, trim, [[guard, 0.154, 0], [guard * 1.29, -0.024, 0.026],
      [guard * 0.89, -0.129, 0.031], [0, -0.177, 0]], [0.026, 0.024, 0.023, 0.018], 'trim')
  }
}

function spyglass(s: Sculpt, hand: Group): void {
  const glass = s.group(hand, [0, 0.068, 0.10], [1.16, 0.10, 0])
  s.lathe(glass, 0x714d39, [0, 0, 0], [[0, -0.25], [0.070, -0.25], [0.075, -0.12], [0.085, -0.119],
    [0.085, 0.02], [0.109, 0.042], [0.109, 0.28], [0.090, 0.29], [0.083, 0.256]], undefined, 'hide')
  for (const [r, y] of [[0.078, -0.224], [0.091, -0.073], [0.112, 0.078], [0.117, 0.252]]) circleStrip(s, glass, brass, r, y, 0.036)
  s.ellipsoid(glass, 0x64bfc0, [0, 0.265, 0], [0.084, 0.020, 0.084], undefined, 'metal')
}

function coinStack(s: Sculpt, hand: Group, size: number, rise: number, turn = 0): void {
  const stack = s.group(hand, [0, rise, 0], [0.34, 0, turn])
  for (let i = 0; i < 4; i++) {
    s.disc(stack, brass, [size * Math.sin(i * 1.8) * 0.13, i * 0.034, size * Math.cos(i * 1.8) * 0.12],
      [size, size * 0.99, 0.028], [0, 0, 0.09 * (i % 2)], 'trim')
  }
  s.torus(stack, 0xe3ae50, [0.004, 0.118, 0.002], size * 0.78, 0.010, flat, 'trim')
  s.facet(stack, 0xd78636, [0.003, 0.123, 0.004], [size * 0.4, 0.012, size * 0.47], undefined, 'metal')
}

function purse(s: Sculpt, hand: Group): void {
  s.lathe(hand, 0x896043, [0, -0.22, 0.04], [[0, -0.10], [0.12, -0.10], [0.20, -0.032], [0.21, 0.06],
    [0.164, 0.15], [0.097, 0.205], [0.132, 0.255], [0.079, 0.264], [0.063, 0.222]], undefined, 'hide')
  s.torus(hand, brass, [0, -0.010, 0.04], 0.103, 0.021, flat, 'trim')
  coinStack(s, hand, 0.096, 0.016, -0.33)
}

function cards(s: Sculpt, hand: Group): void {
  for (let i = -1; i <= 1; i++) {
    const card = s.group(hand, [i * 0.094, 0.164 + (1 - Math.abs(i)) * 0.047, i * 0.029], [0.16, 0, -i * 0.38])
    s.bevel(card, ivory, [0, 0, 0], [0.174, 0.253, 0.027])
    s.bevel(card, i ? 0x8c383c : 0x303647, [0, 0, 0.016], [0.142, 0.220, 0.014])
    s.relief(card, brass, [[0, 0.061], [0.039, 0], [0, -0.062], [-0.039, 0]], 0.013, [0, 0, 0.028], undefined, 'trim')
  }
}

function anchor(s: Sculpt, hand: Group): void {
  s.torus(hand, steel, [0, 0.094, 0], 0.082, 0.029, undefined, 'metal')
  s.tube(hand, 0x50626b, [[0, 0.029, 0], [0.003, -0.32, 0.01], [0, -0.56, 0.025]], [0.057, 0.085, 0.062], 'metal')
  s.bevel(hand, brass, [0, -0.14, 0], [0.40, 0.085, 0.11], [0, 0, -0.09], 'trim')
  s.tube(hand, steel, [[-0.34, -0.36, 0.01], [-0.25, -0.52, 0.02], [0, -0.58, 0.025],
    [0.27, -0.48, 0.018], [0.34, -0.31, 0.01]], [0.050, 0.074, 0.079, 0.070, 0.052], 'metal')
  for (const side of sides) s.relief(hand, steel, [[0, 0.15], [side * 0.13, -0.09], [-side * 0.114, -0.054],
    [-side * 0.042, -0.018]], 0.076, [side * 0.322, -0.369, 0.015], [0, 0, side * 0.26], 'metal')
}

function mop(s: Sculpt, hand: Group): void {
  haft(s, hand, 0xa87345, -0.51, 0.74)
  s.disc(hand, brass, [0, -0.482, 0], [0.11, 0.134, 0.109], undefined, 'trim')
  for (let i = 0; i < 11; i++) {
    const t = i * around / 11
    const x = Math.cos(t)
    const z = Math.sin(t)
    s.tube(hand, i % 2 ? 0xc4b08b : 0x9b8365, [[x * 0.071, -0.49, z * 0.076],
      [x * 0.129, -0.594, z * 0.153], [x * 0.18 + 0.05, -0.712 + x * 0.055, z * 0.194]], [0.041, 0.035, 0.017], 'cloth')
  }
}

function bucket(s: Sculpt, hand: Group): void {
  s.tube(hand, steel, [[-0.19, -0.25, 0.01], [-0.14, -0.041, 0.014], [0, 0.007, 0.014],
    [0.15, -0.062, 0.014], [0.194, -0.25, 0.01]], 0.021, 'metal')
  s.lathe(hand, 0x96643c, [0, -0.31, 0.015], [[0, -0.25], [0.132, -0.25], [0.151, -0.222], [0.20, 0.071],
    [0.19, 0.095], [0.166, 0.085], [0.121, -0.188], [0, -0.188]], undefined, 'hide')
  circleStrip(s, hand, brass, 0.161, -0.505, 0.027)
  circleStrip(s, hand, brass, 0.205, -0.255, 0.028)
  s.ellipsoid(hand, 0x529793, [0, -0.278, 0.015], [0.158, 0.019, 0.158], undefined, 'metal')
}

function pick(s: Sculpt, hand: Group): void {
  haft(s, hand, 0x976346, -0.34, 0.55, 0.057)
  s.relief(hand, steel, [[-0.46, -0.107], [-0.315, 0.088], [-0.117, 0.163], [0.137, 0.13], [0.374, -0.037],
    [0.43, -0.153], [0.251, -0.047], [0.073, 0.002], [-0.18, 0.009]], 0.089, [0, 0.495, 0], undefined, 'metal')
  s.bevel(hand, brass, [0, 0.533, 0.022], [0.153, 0.17, 0.13], [0, 0, 0.11], 'trim')
}

function plankShield(s: Sculpt, hand: Group): void {
  const board = s.group(hand, [0, 0.067, 0.085], [0.09, 0.19, -0.13])
  const wood = 0x926143
  const shape = [[-0.241, 0.305], [0.218, 0.327], [0.254, 0.205], [0.228, -0.17], [0.05, -0.34], [-0.19, -0.217]] as const
  s.relief(board, wood, shape, 0.102, [0, 0, 0])
  for (const x of [-0.142, -0.011, 0.126]) s.tube(board, leather, [[x, -0.188, 0.063],
    [x - 0.012, 0.053, 0.07], [x + 0.013, 0.276, 0.064]], 0.009)
  s.tube(board, steel, [...shape, shape[0]].map(([x, y]): Point => [x, y, 0.015]), 0.033, 'metal')
  s.lathe(board, brass, [0, 0.071, 0.064], [[0.136, 0], [0.128, 0.038], [0.092, 0.057], [0.061, 0.091], [0, 0.108]], flat, 'trim')
}

function flag(cloth: number, trim: number): Prop {
  return (s, palm) => {
    haft(s, palm, leather, -0.26, 0.79, 0.041)
    const pennant = s.joint(palm, 'crest', [0, 0.65, 0], -1)
    const shape: Point[][] = [[[0, 0.043, 0], [-0.19, 0.019, 0.057], [-0.39, 0.03, 0.019], [-0.55, -0.018, -0.038]],
      [[0, -0.13, 0], [-0.19, -0.115, 0.077], [-0.39, -0.102, 0.041], [-0.49, -0.142, 0.005]],
      [[0, -0.29, 0], [-0.18, -0.272, 0.069], [-0.37, -0.224, 0.043], [-0.55, -0.235, -0.029]]]
    s.ribbon(pennant, cloth, shape, 'cloth', 0.033)
    s.tube(pennant, trim, shape[0], [0.024, 0.019, 0.018, 0.008], 'trim')
    s.tube(pennant, trim, shape[2], [0.021, 0.019, 0.017, 0.008], 'trim')
    s.relief(pennant, 0xf1d5aa, [[-0.075, -0.038], [-0.08, 0.055], [-0.036, 0.088], [0.044, 0.086],
      [0.078, 0.046], [0.074, -0.041], [0.029, -0.045], [0.03, -0.081], [-0.033, -0.081], [-0.042, -0.045]],
    0.018, [-0.22, -0.118, 0.079])
    for (const x of [-0.254, -0.187]) s.ellipsoid(pennant, cloth, [x, -0.115, 0.096], [0.021, 0.026, 0.013])
  }
}

function powderKeg(s: Sculpt, back: Group): void {
  const keg = s.group(back, [0, 0.038, -0.147], [0.03, 0, 1.34])
  s.lathe(keg, 0x885a3a, [0, 0, 0], [[0, -0.295], [0.168, -0.295], [0.218, -0.198], [0.241, 0],
    [0.226, 0.153], [0.170, 0.29], [0, 0.29]], undefined, 'hide')
  for (const side of sides) circleStrip(s, keg, 0x8b8f77, 0.229, side * 0.18, 0.042)
  s.tube(keg, ivory, [[0, 0.25, -0.047], [0.014, 0.358, -0.073], [0.090, 0.407, -0.072]], [0.023, 0.021, 0.012])
  s.facet(keg, 0xff9342, [0.097, 0.416, -0.07], [0.033, 0.052, 0.033], [0.06, 0, 0.47], 'glow')
}

function harpoon(s: Sculpt, hand: Group): void {
  haft(s, hand, 0x9b6b43, -0.32, 0.66, 0.052)
  s.relief(hand, steel, [[-0.053, 0.43], [-0.20, 0.54], [-0.22, 0.72], [-0.098, 0.637], [0.021, 0.91],
    [0.126, 0.657], [0.088, 0.658], [0.147, 0.45]], 0.057, [0, 0, 0], undefined, 'metal')
  for (const offset of [-0.054, 0, 0.054]) s.torus(hand, ivory, [0, -0.19 + offset, 0], 0.081, 0.019, flat)
}

function rigging(s: Sculpt, back: Group): void {
  const sail = s.joint(back, 'wing', [0, 0.24, -0.19], 1, [0.13, 0.02, -0.19])
  s.tube(sail, leather, [[0, -0.39, 0], [0, 0.102, 0], [0.03, 0.77, -0.06]], [0.050, 0.043, 0.029])
  s.tube(sail, 0xa5754b, [[-0.60, 0.43, -0.03], [0, 0.61, -0.052], [0.56, 0.48, -0.022]], [0.038, 0.044, 0.039])
  s.ribbon(sail, 0xd6d2b4, [[[-0.57, 0.43, -0.044], [-0.28, 0.54, -0.02], [0.04, 0.60, -0.054], [0.33, 0.53, -0.026], [0.54, 0.47, -0.025]],
    [[-0.44, 0.20, -0.144], [-0.25, 0.29, -0.20], [0.05, 0.37, -0.206], [0.30, 0.27, -0.187], [0.49, 0.27, -0.129]],
    [[-0.20, 0.015, -0.049], [-0.07, 0.041, -0.060], [0.06, 0.112, -0.084], [0.24, 0.17, -0.070], [0.38, 0.15, -0.059]]],
  'cloth', 0.035)
  s.tube(sail, brass, [[-0.56, 0.43, -0.018], [-0.29, 0.55, 0.01], [0, 0.61, -0.03], [0.55, 0.48, -0.009]], 0.017, 'trim')
  for (const side of sides) s.tube(back, ivory, [[side * 0.34, -0.38, -0.13], [side * 0.43, 0.28, -0.23],
    [side * 0.51, 0.65, -0.24]], 0.016)
}

export const pirates: Record<string, Blueprint> = {
  BG23_192: figure({ // First Mate Pip, a little officer with a watch glass and boarding saber
    frame: 'goblin', stance: 'swagger', outfit: 'coat', hat: 'tricorne', height: 1.52,
    colors: [0x90ae58, 0x285f70, 0x30404f, 0xe1ba70], build: spyglass, offhand: sword('saber', steel, 0.74),
  }),
  BG24_708: figure({ // Vanessa VanCleef, Defias red veil and paired daggers
    frame: 'human', stance: 'sneak', outfit: 'vest', hat: 'hood', hair: 'braids', mask: 'veil', height: 1.84,
    breadth: 0.81, motion: 'stalk', colors: [0xd29370, 0x492936, 0xb53442, 0xa16956, 0x2e2027],
    build: sword('dagger', 0xa6c7c6, 1.10), offhand: sword('dagger', 0x909fae, 0.91), gearAngle: [0.75, -0.2, -0.67],
  }),
  BG25_032: figure({ // Peggy Sturdybone, rib cage, ledger purse and bone-handled deck cleaver
    frame: 'skeleton', stance: 'heave', outfit: 'bones', hat: 'bandana', hair: 'braids', height: 1.91,
    colors: [0xe3d2a7, 0x553460, 0xa04665, 0xe2ad64, 0x613647], eyes: 0x8cf4c7,
    build: sword('cleaver', 0x8bb1b6, 0.92), offhand: purse,
  }),
  BGS_047: figure({ // Dread Admiral Eliza, spectral naval coat and a torn command pennant
    frame: 'forsaken', stance: 'spell', outfit: 'coat', hat: 'tricorne', hair: 'mane', height: 2.08, lift: 0.09,
    motion: 'hover', colors: [0x77b4ac, 0x294a58, 0x24433f, 0x69bcaa, 0x377174], eyes: 0x96ffe0,
    build: sword('greatsword', 0x69cbb4, 0.97, 0x66bda2), offhand: flag(0x2d786b, 0x77c4a8), gearAngle: [0.14, 0.19, -0.40],
  }),
  BGS_048: figure({ // Southsea Strongarm, bare shoulders bracing an iron anchor
    frame: 'orc', stance: 'heave', outfit: 'sash', hat: 'bandana', height: 1.92, breadth: 1.14,
    colors: [0x7a9c58, 0x995243, 0x4d6170, 0xb6a165, 0x35372f], build: anchor, offhand: plankShield,
  }),
  BGS_049: figure({ // Freedealing Gambler, fan of marked cards and a payout
    frame: 'goblin', stance: 'flourish', outfit: 'vest', hat: 'wideHat', height: 1.56,
    colors: [0x91a652, 0x713b70, 0xd0624e, 0xe1b052, 0x584049], build: cards,
    offhand(s, grip) { coinStack(s, grip, 0.138, 0.063, -0.20) },
  }),
  BGS_055: figure({ // Deck Swabbie, broom and water pail over a striped sailor shirt
    frame: 'goblin', stance: 'work', outfit: 'stripes', hat: 'cap', height: 1.43,
    colors: [0x829951, 0xd6c391, 0x456a70, 0xb78655], build: mop, offhand: bucket, gearAngle: [0.08, 0, -0.26],
  }),
  BGS_056: figure({ // Ripsnarl Captain, worgen mane, peg leg and crooked cutlass
    frame: 'worgen', stance: 'lunge', outfit: 'coat', hair: 'mane', height: 2.03, motion: 'stalk', peg: true,
    colors: [0x765d52, 0x69415e, 0x3c293c, 0xc39759, 0x453d46], build: sword('cutlass', steel, 1.24), offhand: anchor,
  }),
  BGS_061: figure({ // Scallywag, lit powder keg and a low boarding stance
    frame: 'human', stance: 'charge', outfit: 'rags', hat: 'bandana', mask: 'patch', height: 1.61, breadth: 0.84,
    colors: [0xbf7951, 0x856c4d, 0xc64d42, 0xbd9560, 0x593329], build: sword('dagger', steel, 0.85), back: powderKeg,
  }),
  BGS_066: figure({ // Goldgrubber, ore pick and an overstuffed sack of coins
    frame: 'dwarf', stance: 'work', outfit: 'apron', hair: 'beard', hat: 'hood', height: 1.68,
    colors: [0xc08c62, 0x496742, 0x9a6740, 0xeab545, 0x81452e], build: pick, offhand: purse,
  }),
  BGS_072: figure({ // Cap'n Hoggarr, broad quilboar with a war banner and long blade
    frame: 'quilboar', stance: 'swagger', outfit: 'armor', hair: 'crest', height: 2.02, breadth: 1.08,
    colors: [0xb07a63, 0x772f2f, 0x495259, 0xe0ae59, 0x5b282c], build: sword('greatsword', 0xa8bac0, 1.07),
    offhand: flag(0x8c3c35, 0xd8a258),
  }),
  BGS_081: figure({ // Salty Looter, sea-weathered harpooner with a stolen strongbox
    frame: 'troll', stance: 'sneak', outfit: 'rags', hat: 'bandana', height: 1.89,
    colors: [0x609a9a, 0x587154, 0x9b5646, 0x9e9d67, 0x4f363c], build: harpoon, gearAngle: [0.36, 0.1, -0.27],
    offhand(s, hand) {
      s.bevel(hand, 0x744c39, [0, -0.14, 0.10], [0.41, 0.25, 0.29])
      s.bevel(hand, 0xa07348, [0, 0.012, 0.10], [0.43, 0.11, 0.30], [0.17, 0, -0.06])
      for (const x of [-0.13, 0.13]) s.bevel(hand, brass, [x, -0.066, 0.248], [0.054, 0.223, 0.028], undefined, 'trim')
      s.torus(hand, steel, [0, 0.07, 0.091], 0.094, 0.028, undefined, 'metal')
      s.facet(hand, 0x8a9b67, [0.018, -0.05, 0.267], [0.047, 0.059, 0.021], undefined, 'trim')
    },
  }),
  BG_NEW1_027: figure({ // Southsea Captain, feathered officer's hat and cutlass above a ship-plank shield
    frame: 'human', stance: 'guard', outfit: 'coat', hat: 'tricorne', hair: 'beard', height: 1.99,
    colors: [0xcb8b64, 0x843e33, 0x4e2f37, 0xd7ae63, 0x493126], build: sword('cutlass', steel, 1.06), offhand: plankShield,
    back(s, g) { flag(0x305c65, brass)(s, s.group(g, [0.19, 0.13, -0.07], [0.04, 0.10, -0.37])) },
  }),
  TB_BaconShop_HERO_18_Buddy: figure({ // Tuskarr Raider, walrus tusks, fur parka and whaling harpoon
    frame: 'tuskarr', stance: 'guard', outfit: 'furs', hat: 'hood', height: 1.70,
    colors: [0x8e7469, 0x436b74, 0xd1b991, 0xbb895b, 0x685454], build: harpoon, offhand: bucket,
  }),
  TB_BaconShop_HERO_64_Buddy: figure({ // Dagwik Stickytoe, a quick-fingered kobold with a loot sack
    frame: 'kobold', stance: 'sneak', outfit: 'vest', hat: 'bandana', peg: true, motion: 'stalk', height: 1.46,
    colors: [0xbc8a71, 0x5d4658, 0x6e8a56, 0xe6b564, 0x623e44], build: sword('rapier', steel, 0.74), offhand: purse,
  }),
  BGS_061t: figure({ // Sky Pirate, gliding under a makeshift topsail
    frame: 'gnome', stance: 'charge', outfit: 'stripes', hat: 'goggles', motion: 'fly', height: 1.57, span: 1.73, lift: 0.18,
    colors: [0xd3976b, 0x4b666c, 0xc67153, 0xd8b769], build: sword('saber', steel, 0.80), back: rigging,
  }),
}
