import { Color, CubicInterpolant } from 'three'
import type { Group } from 'three'
import type { Blueprint, Finish, Point, Sculpt } from '../sculpt'

const sides = [-1, 1] as const
const ivory = 0xefd8af
const mouth = 0x291125

type Hide = { skin: number; scale: number; belly: number; eye: number }
type HeadShape = { width: number; muzzle: number; gape: number; teeth?: number; roundEyes?: boolean }
type ProfilePoint = readonly [number, number]
type WingShape = {
  wrist: ProfilePoint
  tips: readonly ProfilePoint[]
  fold: number
  sweep: number
  finish?: Finish
}
type WingRay = readonly [control: Point, tip: Point]
type HeadSection = readonly [z: number, width: number, top: number, bottom: number]

function scalePlate(s: Sculpt, parent: Group, color: number, at: Point, size: Point, rotation: Point, finish: Finish = 'matte'): void {
  const plate = s.group(parent, at, rotation)
  const outline = [[0.81, 0.57, -0.17], [0.38, 1, 0.28], [-0.27, 0.83, 0.73], [-0.94, 0.08, 0.55]]
  s.ribbon(plate, color, outline.map(([along, width, crest]) => [-1, 0, 1].map((across): Point => [
    across * width * size[0], (along + Math.abs(across) * 0.1) * size[1], (crest - Math.abs(across) * 0.53) * size[2],
  ])), finish, size[2] * 0.46)
}

function scaledTorso(s: Sculpt, hide: Hide, center: Point, radii: Point, pitch = 0): void {
  s.ellipsoid(s.root, hide.skin, center, radii, [pitch, 0, 0], 'hide')
  const flank = s.group(s.root, center, [pitch, 0, 0])
  const upper = new Color(hide.scale).lerp(new Color(hide.skin), 0.27).getHex()
  const lower = new Color(hide.scale).lerp(new Color(hide.skin), 0.55).getHex()
  const outline = [[0.99, 0.37, -0.26], [0.63, 0.87, 0.19], [0.12, 1, 0.64], [-0.55, 0.69, 0.72], [-1, 0.06, 0.16]]
  for (const side of sides) {
    for (const [angle, width, color, locations] of [[0.81, 0.29, upper, [-0.49, -0.12, 0.27]],
      [1.31, 0.22, lower, [-0.35, 0.055]]] as const) {
      for (const location of locations) {
        const rows = outline.map(([along, span, crest]) => [-1, -0.5, 0, 0.5, 1].map((across): Point => {
          const axial = location + 0.24 * along - 0.04 * across * across
          const azimuth = angle + across * span * width - 0.12 * along
          const ring = Math.sqrt(1 - axial * axial)
          const lift = 0.061 * (crest - Math.abs(across) * 0.36)
          return [side * Math.sin(azimuth) * (radii[0] * ring + lift), Math.cos(azimuth) * (radii[1] * ring + lift), radii[2] * axial]
        }))
        s.ribbon(flank, color, rows, 'hide', 0.023)
      }
    }
  }
}

function dragonEye(s: Sculpt, head: Group, hide: Hide, side: number, width: number, z: number, round: boolean): void {
  const socket = s.group(head, [side * width * 0.79, 0.108, z], [-0.13, side * 0.68, side * (round ? 0.10 : 0.26)])
  const span = Math.min(0.109, width * 0.36)
  const height = span * (round ? 0.81 : 0.57)
  s.ellipsoid(socket, mouth, [0, 0, 0.010], [span, height, 0.041])
  s.ellipsoid(socket, hide.eye, [0, -height * 0.10, 0.039], [span * 0.73, height * 0.72, 0.019], undefined, 'glow')
  s.ellipsoid(socket, mouth, [-side * span * 0.10, -height * 0.09, 0.055], [span * (round ? 0.25 : 0.14), height * 0.57, 0.009])
  const columns = [-1, -0.57, 0, 0.57, 1]
  s.ribbon(socket, hide.scale, [1, 0.56, 0].map(row => columns.map((u): Point => {
    const arch = 1 - u * u
    return [span * (u * (1.08 + 0.23 * row) + side * 0.08 * row),
      height * (0.10 + arch * 0.54 + u * side * 0.16 + row * (0.55 + arch * 0.53)),
      0.009 + arch * 0.046 - row * 0.049]
  })), 'hide', 0.033)
  s.ribbon(socket, hide.skin, [0, 1].map(row => columns.map((u): Point => {
    const arch = 1 - u * u
    return [span * u * (1.03 + 0.15 * row), height * (-0.16 - arch * (0.61 + row * 0.31)),
      0.006 + arch * 0.038 - row * 0.032]
  })), 'hide', 0.019)
}

function headHull(s: Sculpt, parent: Group, color: number, width: number, sections: readonly HeadSection[]) {
  const profile = new CubicInterpolant(Float32Array.from(sections.map(([z]) => z)),
    Float32Array.from(sections.flatMap(([, breadth, top, bottom]) => [breadth, top, bottom])), 3)
  const surface = (z: number, angle: number, lift = 0): Point => {
    const [breadth, top, bottom] = profile.evaluate(z)
    const x = Math.sin(angle)
    const y = Math.cos(angle)
    return [Math.sign(x) * Math.abs(x) ** 0.84 * (width * breadth + lift),
      (top + bottom) * 0.5 + Math.sign(y) * Math.abs(y) ** 0.7 * ((top - bottom) * 0.5 + lift), z]
  }
  const rings = sections.flatMap(([z], i) => {
    if (i === sections.length - 1) return [z]
    const step = (sections[i + 1][0] - z) / 3
    return [z, z + step, z + step * 2]
  })
  s.ribbon(parent, color, rings.map(z => Array.from({ length: 33 }, (_, i) => surface(z, (i / 16 - 1) * Math.PI))), 'hide', 0.014)
  return surface
}

function fang(s: Sculpt, parent: Group, root: Point, tip: Point, width: number): void {
  const profile = [[0, 1, 0.07], [0.34, 0.77, 0.50], [0.73, 0.45, 0.53], [1, 0.08, 0.04]]
  s.ribbon(parent, ivory, profile.map(([along, taper, curve]) => [-1, 0, 1].map((across): Point => [
    root[0] + (tip[0] - root[0]) * along + across * width * taper,
    root[1] + (tip[1] - root[1]) * along,
    root[2] + (tip[2] - root[2]) * along + curve * width * (1 - Math.abs(across)),
  ])), 'matte', width * 0.82)
}

function dragonHead(s: Sculpt, position: Point, hide: Hide, shape: HeadShape) {
  const { width, muzzle, gape, teeth = 3, roundEyes = false } = shape
  const head = s.joint(s.root, 'head', position)
  const jaw = s.joint(head, 'jaw', [0, -0.13, -0.055])
  const upper = headHull(s, head, hide.skin, width, [
    [-0.33, 0.08, 0.034, -0.067], [-0.22, 0.67, 0.158, -0.143], [-0.095, 0.97, 0.227, -0.196],
    [0.045, 1, 0.213, -0.148], [muzzle * 0.46, 0.84, 0.151, -0.092], [muzzle * 0.77, 0.70, 0.137, -0.086],
    [muzzle * 0.96, 0.57, 0.104, -0.073], [muzzle * 1.06, 0.35, 0.068, -0.061], [muzzle * 1.075, 0.08, 0.018, -0.042],
  ])
  const drop = gape * 0.67
  const lower = headHull(s, jaw, hide.belly, width, [
    [-0.145, 0.23, 0.076, -0.061], [-0.054, 0.77, 0.056 - drop * 0.23, -0.087 - drop * 0.23],
    [muzzle * 0.32 + 0.055, 0.81, 0.054 - drop * 0.69, -0.085 - drop * 0.76],
    [muzzle * 0.69 + 0.055, 0.69, 0.058 - drop, -0.067 - drop],
    [muzzle * 0.96 + 0.055, 0.46, 0.055 - drop, -0.037 - drop],
    [muzzle * 1.045 + 0.055, 0.09, 0.027 - drop, -0.012 - drop],
  ])
  s.ellipsoid(head, mouth, [0, -0.125 - gape * 0.32, muzzle * 0.41], [width * 0.70, 0.042 + gape * 0.39, muzzle * 0.59])
  s.ellipsoid(jaw, mouth, [0, 0.047 - drop, muzzle * 0.56 + 0.055], [width * 0.60, 0.030, muzzle * 0.44])

  const bridge = new Color(hide.scale).lerp(new Color(hide.skin), 0.38).getHex()
  s.ribbon(head, bridge, [[0.07, 0.13], [0.18, 0.44], [0.34, 0.65], [0.52, 0.72], [0.73, 0.74],
    [0.91, 0.62], [1.04, 0.35]].map(([z, span]) => [-1, -0.5, 0, 0.5, 1].map(u =>
    upper(z * muzzle, span * u, 0.012 + 0.019 * (1 - u * u)))), 'hide', 0.017)

  for (const side of sides) {
    dragonEye(s, head, hide, side, width, muzzle * 0.14 + 0.108, roundEyes)
    s.ribbon(head, bridge, [[-0.154, 1.40, 0.15], [-0.075, 1.64, 0.35], [0.018, 1.77, 0.39],
      [0.092, 1.90, 0.27], [muzzle * 0.48, 2.10, 0.09]].map(([z, angle, span]) => [-1, 0, 1].map(u =>
      upper(z, side * (angle + span * u), 0.012 + 0.036 * (1 - u * u)))), 'hide', 0.026)
    s.ribbon(head, mouth, [[0.77, 0.90, 0.024], [0.85, 1.00, 0.104], [0.91, 1.01, 0.088],
      [0.98, 0.95, 0.016]].map(([z, angle, span]) => [-1, 1].map(u =>
      upper(z * muzzle, side * (angle + span * u), 0.012))), 'matte', 0.010)
    const upperTeeth = teeth > 3 ? [0.38, 0.62, 0.85] : [0.57, 0.83]
    for (const t of upperTeeth) {
      const [x, y, z] = upper(muzzle * t, side * 2.28)
      const canine = t > 0.8
      fang(s, head, [x, y + 0.009, z], [x * 0.94, y - (canine ? 0.063 + gape * 0.22 : 0.045 + gape * 0.14), z - 0.013],
        canine ? 0.034 : 0.023)
    }
    if (gape < 0.08) continue
    const [x, y, z] = lower(muzzle * 0.53 + 0.055, side * 0.87)
    fang(s, jaw, [x, y - 0.007, z], [x * 0.96, y + 0.053, z - 0.016], 0.025)
  }
  return { head, jaw }
}

function dragonLeg(s: Sculpt, hide: Hide, side: number, hip: Point, foot: Point, bulk: number) {
  const leg = s.joint(s.root, 'leg', hip, side)
  const ankle: Point = [foot[0] - hip[0], foot[1] - hip[1], foot[2] - hip[2]]
  const hock: Point = [ankle[0] * 0.74, ankle[1] * 0.63, ankle[2] * 0.61 - bulk * 0.59]
  s.tube(leg, hide.skin, [[-side * bulk * 0.13, bulk * 0.32, 0],
    [ankle[0] * 0.33, ankle[1] * 0.23, ankle[2] * 0.23 + bulk * 0.24], hock, ankle],
  [bulk * 1.01, bulk * 1.13, bulk * 0.74, bulk * 0.56], 'hide')
  const [hx, hy, hz] = hock
  scalePlate(s, leg, hide.scale, [hx + side * bulk * 0.37, hy + bulk * 0.15, hz + bulk * 0.61],
    [bulk * 0.70, bulk * 0.86, bulk * 0.44], [-0.32, side * 0.41, -side * 0.33], 'hide')
  const [x, y, z] = ankle
  s.ellipsoid(leg, hide.skin, [x, y, z + 0.044], [bulk * 0.98, 0.081, bulk * 1.15], [0.09, side * 0.12, 0], 'hide')
  for (const digit of [-1, 0, 1]) {
    const toe = x + digit * bulk * 0.62
    const tip = z + bulk * (digit === 0 ? 1.39 : 1.16)
    s.ellipsoid(leg, hide.skin, [toe - digit * bulk * 0.08, y - 0.015, tip - 0.060],
      [bulk * 0.37, 0.060, 0.098], [0.13, digit * 0.22, 0], 'hide')
    s.tube(leg, ivory, [[toe, y - 0.009, tip], [toe + digit * 0.018, y - 0.033, tip + 0.049], [toe + digit * 0.024, y - 0.063, tip + 0.058]], [bulk * 0.23, bulk * 0.15, 0.003], 'hide')
  }
  return leg
}

function fourPaws(s: Sculpt, hide: Hide, front: Point, rear: Point, bulk: readonly [number, number]) {
  for (const side of sides) {
    dragonLeg(s, hide, side, [side * front[0], front[1], front[2]], [side * (front[0] + 0.07), 0.096, front[2] + 0.17], bulk[0])
    dragonLeg(s, hide, side, [side * rear[0], rear[1], rear[2]], [side * (rear[0] + 0.09), 0.096, rear[2] - 0.04], bulk[1])
  }
}

function scaledTail(s: Sculpt, hide: Hide, position: Point, path: readonly Point[], radii: readonly number[]) {
  const tail = s.joint(s.root, 'tail', position)
  s.tube(tail, hide.skin, path, radii, 'hide')
  for (let i = 1; i < path.length - 1; i++) {
    const [x, y, z] = path[i]
    const radius = radii[i]
    const next = path[i + 1]
    const previous = path[i - 1]
    const yaw = Math.atan2(next[0] - previous[0], next[2] - previous[2])
    const pitch = Math.atan2(next[1] - previous[1], Math.hypot(next[0] - previous[0], next[2] - previous[2]))
    scalePlate(s, tail, hide.scale, [x, y + radius * 0.86, z], [radius * 0.83, radius * 1.45, radius * 0.66],
      [-Math.PI / 2 - pitch * Math.cos(yaw) * 0.64, 0, yaw], 'hide')
  }
  return tail
}

function alongRay(wrist: Point, [control, tip]: WingRay, t: number): Point {
  const start = (1 - t) ** 2
  const middle = 2 * t * (1 - t)
  const end = t * t
  return [
    wrist[0] * start + control[0] * middle + tip[0] * end,
    wrist[1] * start + control[1] * middle + tip[1] * end,
    wrist[2] * start + control[2] * middle + tip[2] * end,
  ]
}

function wingPanel(s: Sculpt, wing: Group, wrist: Point, first: WingRay, second: WingRay, color: number,
  scallop: number, finish: Finish, vein?: number): void {
  const [, firstTip] = first
  const [, secondTip] = second
  const width = Math.hypot(firstTip[0] - secondTip[0], firstTip[1] - secondTip[1])
  const camber = 0.16 * Math.min(0.61, width)
  const surface = (along: number, across: number, lift = 0): Point => {
    const midspan = Math.sin(Math.PI * across)
    const reach = along - scallop * along ** 2.5 * midspan ** 1.18
    const a = alongRay(wrist, first, reach)
    const b = alongRay(wrist, second, reach)
    return [
      a[0] + (b[0] - a[0]) * across,
      a[1] + (b[1] - a[1]) * across,
      a[2] + (b[2] - a[2]) * across - camber * Math.sin(Math.PI * along * 0.91) * midspan + lift,
    ]
  }
  const rows = [0.025, 0.16, 0.33, 0.51, 0.69, 0.86, 1].map(along =>
    [0, 0.14, 0.30, 0.50, 0.70, 0.86, 1].map(across => surface(along, across)))
  s.ribbon(wing, color, rows, finish, 0.015)
  if (vein !== undefined) {
    const branch = [[0.19, 0.07, 0.040], [0.33, 0.18, 0.046], [0.52, 0.44, 0.048], [0.68, 0.62, 0.030], [0.83, 0.73, 0.004]]
    s.ribbon(wing, vein, branch.map(([along, across, halfWidth]) => [
      surface(along, across - halfWidth, 0.012), surface(along, across, 0.019), surface(along, across + halfWidth, 0.012),
    ]), finish, 0.008)
  }
}

function webbedWing(s: Sculpt, side: number, position: Point, rib: number, membrane: number, shape: WingShape) {
  const wing = s.joint(s.root, 'wing', position, side, [shape.fold, side * shape.sweep, 0])
  const [wristX, wristY] = shape.wrist
  const wrist: Point = [side * wristX, wristY, 0.028]
  const arm: WingRay = [[wrist[0] * 0.42, wristY * 0.72, 0.106], [0, 0, -0.008]]
  const digits = shape.tips.map(([x, y], index): WingRay => [
    [side * (wristX + (x - wristX) * 0.62 + 0.055), wristY + (y - wristY) * 0.29, 0.068 - index * 0.024], [side * x, y, -0.009],
  ])
  const trailing: WingRay = [[side * (wristX * 0.52 + 0.010), wristY * 0.46 - 0.086, -0.052], [side * 0.025, -0.15, -0.022]]
  const rays = [...digits, trailing, arm]
  const web = new Color(membrane)
  const boneColor = new Color(rib)
  const shaded = web.clone().lerp(boneColor, 0.16).getHex()
  const branch = web.clone().lerp(boneColor, 0.36).getHex()
  const finish = shape.finish ?? 'hide'
  for (let i = 1; i < rays.length; i++) {
    const betweenDigits = i < digits.length
    wingPanel(s, wing, wrist, rays[i - 1], rays[i], i % 2 ? membrane : shaded,
      betweenDigits ? 0.31 : 0.12, finish, betweenDigits ? branch : undefined)
  }
  s.tube(wing, rib, [arm[1], alongRay(wrist, arm, 0.67), alongRay(wrist, arm, 0.35), wrist], [0.105, 0.076, 0.056, 0.047], finish)
  for (const ray of digits) {
    s.tube(wing, rib, [wrist, alongRay(wrist, ray, 0.35), alongRay(wrist, ray, 0.72), ray[1]], [0.043, 0.029, 0.017, 0.006], finish)
  }
  s.tube(wing, ivory, [wrist, [wrist[0] + side * 0.046, wristY + 0.064, 0.05], [wrist[0] + side * 0.073, wristY + 0.062, 0.014]], [0.039, 0.025, 0.003], finish)
  return wing
}

function keelScales(s: Sculpt, parent: Group, color: number, centers: readonly Point[], size: Point) {
  for (const center of centers) s.facet(parent, color, center, size, [-0.32, 0, 0])
}

function diamondGlyph(s: Sculpt, parent: Group, color: number, width: number, height: number) {
  s.tube(parent, color, [[0, height, 0], [width, 0, 0], [0, -height, 0], [-width, 0, 0], [0, height, 0]], 0.019, 'glow')
  s.tube(parent, color, [[-width * 0.58, 0, 0.004], [width * 0.58, 0, 0.004]], 0.016, 'glow')
  s.facet(parent, color, [0, 0, 0.013], [0.042, 0.072, 0.033], undefined, 'glow')
}

export const dragons: Record<string, Blueprint> = {
  // Red Whelp
  BGS_019: {
    height: 1.32, span: 1.62, motion: 'bound',
    build(s) {
      const { root } = s
      const hide = { skin: 0xc3363c, scale: 0xe45847, belly: 0xf3a25c, eye: 0xffd468 }
      scaledTorso(s, hide, [0, 0.68, -0.08], [0.37, 0.42, 0.45])
      s.ellipsoid(root, hide.belly, [0, 0.71, 0.19], [0.278, 0.35, 0.235], [0.2, 0, 0])
      s.tube(root, hide.skin, [[0, 0.85, 0.05], [0, 1.07, 0.13], [0, 1.29, 0.22]], [0.31, 0.26, 0.23])
      fourPaws(s, hide, [0.23, 0.51, 0.25], [0.24, 0.5, -0.32], [0.153, 0.175])
      const { head } = dragonHead(s, [0, 1.32, 0.25], hide, { width: 0.322, muzzle: 0.32, gape: 0.035, teeth: 2, roundEyes: true })
      for (const side of sides) {
        s.tube(head, ivory, [[side * 0.18, 0.136, -0.15], [side * 0.253, 0.288, -0.206], [side * 0.241, 0.419, -0.265]], [0.091, 0.058, 0.006], 'trim')
        s.ellipsoid(head, hide.belly, [side * 0.269, -0.064, 0.14], [0.071, 0.049, 0.061])
        webbedWing(s, side, [side * 0.263, 0.95, -0.24], hide.skin, 0xe77c57, {
          wrist: [0.32, 0.28], tips: [[0.51, 0.17], [0.42, -0.14], [0.19, -0.21]], fold: 0.52, sweep: 0.35,
        })
      }
      keelScales(s, root, hide.scale, [[0, 1.065, -0.23], [0, 0.981, -0.38], [0, 0.86, -0.47]], [0.111, 0.16, 0.116])
      const tail = scaledTail(s, hide, [0, 0.58, -0.38], [[0, 0, 0], [0.08, -0.08, -0.23], [0.22, 0, -0.43], [0.33, 0.21, -0.45], [0.29, 0.31, -0.38]], [0.183, 0.133, 0.089, 0.057, 0.02])
      s.facet(tail, hide.scale, [0.295, 0.31, -0.4], [0.094, 0.142, 0.092], [-0.4, 0, -0.28])
      s.facet(tail, 0xffa346, [0.3, 0.373, -0.412], [0.047, 0.084, 0.048], undefined, 'glow')
    },
  },

  // Herald of Flame
  BGS_032: {
    height: 1.82, span: 2.08, motion: 'prowl',
    build(s) {
      const { root } = s
      const hide = { skin: 0x602738, scale: 0x983740, belly: 0xc56042, eye: 0xffbe45 }
      const ember = 0xff8628
      scaledTorso(s, hide, [0, 0.69, -0.23], [0.383, 0.374, 0.627])
      s.ellipsoid(root, hide.scale, [0, 0.83, 0.24], [0.414, 0.416, 0.415], [0.28, 0, 0])
      s.ellipsoid(root, hide.belly, [0, 0.68, 0.45], [0.29, 0.301, 0.275])
      s.tube(root, hide.skin, [[0, 0.83, 0.17], [0, 1.12, 0.29], [0, 1.3, 0.55]], [0.325, 0.28, 0.214])
      fourPaws(s, hide, [0.3, 0.67, 0.31], [0.263, 0.53, -0.55], [0.179, 0.156])
      const { head, jaw } = dragonHead(s, [0, 1.32, 0.52], hide, { width: 0.308, muzzle: 0.47, gape: 0.153, teeth: 4 })
      s.ellipsoid(jaw, ember, [0, -0.046, 0.23], [0.117, 0.039, 0.179], undefined, 'glow')
      for (const side of sides) {
        s.tube(head, 0x42313b, [[side * 0.203, 0.115, -0.14], [side * 0.318, 0.273, -0.206], [side * 0.265, 0.425, -0.373]], [0.11, 0.072, 0.005])
        s.tube(head, ember, [[side * 0.249, 0.015, 0.342], [side * 0.229, 0.015, 0.417], [side * 0.169, 0.003, 0.467]], 0.018, 'glow')
        const wing = webbedWing(s, side, [side * 0.29, 0.99, -0.19], hide.scale, 0xd34e35, {
          wrist: [0.44, 0.31], tips: [[0.71, 0.19], [0.59, -0.22], [0.35, -0.37]], fold: 0.82, sweep: 0.52,
        })
        s.facet(wing, 0xac734c, [side * 0.398, 0.278, 0.038], [0.082, 0.104, 0.058], [0, 0, -side * 0.53], 'trim')
        s.facet(wing, ember, [side * 0.408, 0.289, 0.058], [0.054, 0.064, 0.033], [0, 0, -side * 0.53], 'glow')
      }
      const crest = s.joint(head, 'crest', [0, 0.171, 0.021])
      s.tube(crest, 0xe24d26, [[0, 0, 0.21], [0, 0.19, 0.04], [0, 0.47, -0.08], [0, 0.61, -0.27], [0, 0.62, -0.41]], [0.083, 0.142, 0.117, 0.063, 0.005])
      s.tube(crest, ember, [[0, 0.025, 0.22], [0, 0.242, 0.128], [0, 0.425, 0.034], [0, 0.556, -0.061]], [0.047, 0.076, 0.051, 0.004], 'glow')
      for (const z of [0.07, -0.15, -0.36, -0.58]) {
        s.tube(root, 0xe34a30, [[0, 1.025, z], [0, 1.212, z - 0.026], [0, 1.352, z - 0.13]], [0.107, 0.08, 0.004])
      }
      const tail = scaledTail(s, hide, [0, 0.58, -0.66], [[0, 0, 0], [-0.15, -0.11, -0.22], [-0.36, -0.07, -0.37], [-0.49, 0.13, -0.43]], [0.17, 0.116, 0.068, 0.033])
      s.facet(tail, 0xe95d32, [-0.525, 0.18, -0.44], [0.102, 0.172, 0.071], [0.24, 0, 0.55])
    },
  },

  // Hangry Dragon
  BGS_033: {
    height: 1.57, span: 1.96, motion: 'prowl',
    build(s) {
      const { root } = s
      const hide = { skin: 0x72863e, scale: 0x43552b, belly: 0xcbad64, eye: 0xdafb73 }
      scaledTorso(s, hide, [0, 0.737, -0.12], [0.493, 0.475, 0.543])
      s.ellipsoid(root, hide.belly, [0, 0.61, 0.166], [0.417, 0.359, 0.36], [0.22, 0, 0])
      s.ellipsoid(root, hide.skin, [0, 1.04, 0.216], [0.375, 0.357, 0.355], [0.26, 0, 0])
      fourPaws(s, hide, [0.356, 0.59, 0.21], [0.321, 0.64, -0.423], [0.211, 0.219])
      const { head, jaw } = dragonHead(s, [0, 1.245, 0.43], hide, { width: 0.435, muzzle: 0.45, gape: 0.275, teeth: 5 })
      s.ellipsoid(jaw, 0xc54f63, [0, -0.145, 0.285], [0.144, 0.044, 0.196], [0.25, 0, 0])
      for (const side of sides) {
        s.tube(jaw, ivory, [[side * 0.284, -0.233, 0.29], [side * 0.353, -0.143, 0.381], [side * 0.35, -0.014, 0.397]], [0.062, 0.044, 0.004], 'trim')
        s.tube(head, 0x8b7347, [[side * 0.27, 0.123, -0.139], [side * 0.43, 0.206, -0.181], [side * 0.49, 0.348, -0.222], [side * 0.425, 0.44, -0.181]], [0.108, 0.071, 0.039, 0.005])
        webbedWing(s, side, [side * 0.31, 1.004, -0.31], hide.scale, 0x9e9148, {
          wrist: [0.23, 0.31], tips: [[0.41, 0.21], [0.34, -0.128], [0.11, -0.21]], fold: 0.29, sweep: 0.74,
        })
      }
      const tail = scaledTail(s, hide, [0, 0.579, -0.58], [[0, 0, 0], [0.11, -0.19, -0.21], [0.35, -0.19, -0.36], [0.56, -0.038, -0.39]], [0.22, 0.157, 0.108, 0.041])
      s.ellipsoid(tail, hide.scale, [0.557, -0.05, -0.387], [0.147, 0.084, 0.113], [0, 0.36, 0])
    },
  },

  // Bronze Warden
  BGS_034: {
    height: 1.63, span: 2.13, lift: 0.27, motion: 'fly',
    build(s) {
      const { root } = s
      const hide = { skin: 0xaa7045, scale: 0xcb965a, belly: 0xf1c485, eye: 0x8effe1 }
      const brass = 0xe7bc65
      scaledTorso(s, hide, [0, 0.76, -0.12], [0.31, 0.316, 0.51], 0.2)
      s.tube(root, hide.skin, [[0, 0.76, 0.07], [0, 1.069, 0.19], [0, 1.39, 0.357]], [0.271, 0.224, 0.182])
      s.ellipsoid(root, hide.belly, [0, 0.945, 0.265], [0.204, 0.309, 0.169], [0.31, 0, 0])
      const { head } = dragonHead(s, [0, 1.415, 0.37], hide, { width: 0.23, muzzle: 0.345, gape: 0.036, teeth: 2 })
      for (const side of sides) {
        s.tube(head, brass, [[side * 0.164, 0.103, -0.128], [side * 0.26, 0.213, -0.187], [side * 0.277, 0.345, -0.271]], [0.077, 0.047, 0.005], 'trim')
        dragonLeg(s, hide, side, [side * 0.207, 0.62, 0.211], [side * 0.245, 0.226, 0.31], 0.112)
        dragonLeg(s, hide, side, [side * 0.192, 0.556, -0.36], [side * 0.23, 0.196, -0.37], 0.122)
        const wing = webbedWing(s, side, [side * 0.216, 0.868, -0.14], 0xb58148, 0xd7a460, {
          wrist: [0.56, 0.372], tips: [[0.85, 0.275], [0.706, -0.176], [0.471, -0.271], [0.22, -0.286]], fold: 0.83, sweep: 0.17,
        })
        s.relief(wing, brass, [[0, 0], [side * 0.2, 0.202], [side * 0.562, 0.447], [side * 0.483, 0.28], [side * 0.182, 0.079]], 0.042, [0, 0, 0.071], undefined, 'trim')
        for (const [x, y] of [[0.2, 0.15], [0.356, 0.258], [0.513, 0.35]]) {
          s.facet(wing, 0x83f5d2, [side * x, y, 0.098], [0.037, 0.038, 0.034], undefined, 'glow')
        }
      }
      const halo = s.joint(root, 'orbit', [0, 1.86, 0.265], 1, [1.36, 0, 0])
      s.torus(halo, brass, [0, 0, 0], 0.367, 0.032, undefined, 'trim')
      s.torus(halo, 0x83f5d2, [0, 0, 0], 0.3, 0.012, undefined, 'glow')
      for (let i = 0; i < 6; i++) {
        const angle = i * Math.PI / 3
        s.facet(halo, brass, [0.369 * Math.sin(angle), 0.369 * Math.cos(angle), 0], [0.041, 0.092, 0.047], [0, 0, -angle], 'trim')
      }
      const tail = scaledTail(s, hide, [0, 0.68, -0.498], [[0, 0, 0], [0.069, -0.095, -0.21], [0.225, -0.014, -0.405], [0.406, 0.114, -0.465]], [0.151, 0.105, 0.06, 0.02])
      s.facet(tail, brass, [0.411, 0.119, -0.491], [0.122, 0.056, 0.127], [0, -0.4, 0], 'trim')
    },
  },

  // Razorgore the Untamed
  BGS_036: {
    height: 1.94, span: 2.16, motion: 'stride',
    build(s) {
      const { root } = s
      const hide = { skin: 0x862e4b, scale: 0x452338, belly: 0xb85e55, eye: 0xff934c }
      const carapace = 0x532d4d
      scaledTorso(s, hide, [0, 0.756, -0.214], [0.493, 0.457, 0.62])
      s.ellipsoid(root, hide.skin, [0, 0.922, 0.247], [0.486, 0.463, 0.403])
      s.ellipsoid(root, hide.belly, [0, 0.81, 0.454], [0.375, 0.369, 0.244])
      s.tube(root, hide.skin, [[0, 0.98, 0.16], [0, 1.208, 0.269], [0, 1.446, 0.465]], [0.38, 0.284, 0.235])
      fourPaws(s, hide, [0.351, 0.753, 0.298], [0.355, 0.644, -0.486], [0.226, 0.211])
      const { head } = dragonHead(s, [0, 1.433, 0.456], hide, { width: 0.342, muzzle: 0.41, gape: 0.123, teeth: 4 })
      s.relief(head, carapace, [[-0.24, 0.039], [-0.189, 0.23], [0, 0.33], [0.189, 0.23], [0.24, 0.039], [0, 0.092]], 0.094, [0, 0.005, 0.141], [-0.56, 0, 0])
      for (const side of sides) {
        s.tube(head, ivory, [[side * 0.201, 0.105, -0.13], [side * 0.432, 0.217, -0.186], [side * 0.559, 0.416, -0.202], [side * 0.55, 0.62, -0.249]], [0.133, 0.102, 0.061, 0.006])
        s.tube(head, carapace, [[side * 0.257, -0.026, -0.087], [side * 0.406, 0.026, -0.207], [side * 0.455, 0.139, -0.302]], [0.097, 0.056, 0.004])
        webbedWing(s, side, [side * 0.401, 1.09, -0.084], carapace, 0x9a3358, {
          wrist: [0.448, 0.498], tips: [[0.686, 0.39], [0.584, -0.192], [0.378, -0.271], [0.127, -0.344]], fold: 0.45, sweep: 0.36,
        })
        for (const [x, y, z] of [[0.303, 1.242, 0.217], [0.269, 1.181, -0.084], [0.235, 1.122, -0.372]]) {
          scalePlate(s, root, carapace, [side * x, y, z], [0.186, 0.225, 0.208], [-1.14, side * 0.68, -side * 0.21])
        }
      }
      s.tube(root, carapace, [[0, 1.134, 0.035], [0, 1.573, -0.006], [0, 1.664, -0.206]], [0.166, 0.108, 0.004])
      s.tube(root, carapace, [[0, 1.095, -0.354], [0, 1.421, -0.454], [0, 1.51, -0.633]], [0.159, 0.081, 0.004])
      const tail = scaledTail(s, hide, [0, 0.661, -0.654], [[0, 0, 0], [0.126, -0.11, -0.252], [0.37, 0.031, -0.398], [0.576, 0.2, -0.419]], [0.21, 0.153, 0.107, 0.063])
      s.ellipsoid(tail, carapace, [0.553, 0.197, -0.415], [0.178, 0.133, 0.157], [0, 0.38, 0])
      for (const x of [0.447, 0.566, 0.669]) {
        s.facet(tail, ivory, [x, 0.282, -0.43], [0.062, 0.152, 0.065], [-0.29, 0, -0.34], 'trim')
      }
    },
  },

  // Steward of Time
  BGS_037: {
    height: 1.76, span: 1.53, motion: 'stride',
    build(s) {
      const { root } = s
      const hide = { skin: 0xb18b57, scale: 0xd3a65e, belly: 0xf0cf9b, eye: 0x9effd8 }
      const fabric = 0x2e6661
      const brass = 0xe6b760
      s.lathe(root, fabric, [0, 0, -0.015], [[0.23, 0.216], [0.356, 0.3], [0.314, 0.531], [0.245, 0.854], [0.255, 1.107], [0.217, 1.343], [0.14, 1.447]])
      s.ellipsoid(root, hide.skin, [0, 1.27, 0.017], [0.267, 0.232, 0.203])
      s.ellipsoid(root, hide.scale, [0, 1.464, 0.096], [0.164, 0.243, 0.163], [0.37, 0, 0])
      s.torus(root, brass, [0, 1.226, 0.064], 0.228, 0.035, [1.2, 0, 0], 'trim')
      s.relief(root, 0x519087, [[-0.168, 0.27], [0.168, 0.27], [0.136, -0.27], [0, -0.37], [-0.136, -0.27]], 0.058, [0, 0.778, 0.236])
      s.relief(root, brass, [[-0.28, 0.056], [0.28, 0.056], [0.245, -0.056], [-0.245, -0.056]], 0.067, [0, 0.9, 0.199], [0.05, 0, 0], 'trim')
      s.facet(root, 0x92efe1, [0, 0.897, 0.258], [0.082, 0.077, 0.043], undefined, 'glow')
      const { head } = dragonHead(s, [0, 1.63, 0.135], hide, { width: 0.229, muzzle: 0.299, gape: 0.027, teeth: 2 })
      for (const side of sides) {
        dragonLeg(s, hide, side, [side * 0.158, 0.622, 0.006], [side * 0.23, 0.098, 0.127 + side * 0.07], 0.12)
        s.tube(head, ivory, [[side * 0.135, 0.109, -0.09], [side * 0.256, 0.219, -0.155], [side * 0.255, 0.355, -0.273], [side * 0.196, 0.415, -0.331]], [0.081, 0.064, 0.038, 0.005])
        s.ellipsoid(root, 0x579489, [side * 0.242, 1.25, -0.02], [0.168, 0.114, 0.199], [0.31, 0, -side * 0.24])
      }
      const left = s.joint(root, 'arm', [-0.249, 1.206, -0.028], -1)
      s.tube(left, hide.skin, [[0, 0, 0], [-0.102, -0.27, 0.074], [-0.141, -0.436, 0.284]], [0.116, 0.099, 0.069])
      s.ellipsoid(left, hide.scale, [-0.147, -0.453, 0.31], [0.095, 0.082, 0.108])
      s.torus(left, brass, [-0.13, -0.396, 0.235], 0.087, 0.021, [1.06, 0, 0], 'trim')
      const right = s.joint(root, 'arm', [0.253, 1.212, -0.004], 1)
      s.tube(right, hide.skin, [[0, 0, 0], [0.187, -0.24, 0.122], [0.313, -0.2, 0.374]], [0.116, 0.103, 0.071])
      s.ellipsoid(right, hide.scale, [0.321, -0.181, 0.415], [0.133, 0.072, 0.126])
      const glass = s.group(right, [0.342, 0.11, 0.433], [0.03, 0, -0.18])
      s.disc(glass, brass, [0, -0.207, 0], [0.18, 0.166, 0.058], undefined, 'trim')
      s.disc(glass, brass, [0, 0.217, 0], [0.166, 0.18, 0.058], undefined, 'trim')
      s.lathe(glass, 0xfac475, [0, 0, 0], [[0.132, -0.181], [0.119, -0.142], [0.066, -0.096], [0.024, -0.077], [0, -0.073]])
      s.lathe(glass, 0xffd07b, [0, 0, 0], [[0.018, 0.018], [0.038, 0.068], [0.085, 0.117], [0.113, 0.16], [0.1, 0.186]], undefined, 'glow')
      s.tube(glass, 0xffd07b, [[0, -0.097, 0], [0, -0.026, 0], [0, 0.053, 0]], 0.013, 'glow')
      for (const angle of [0.55, 2.65, 4.75]) {
        const x = Math.cos(angle) * 0.155
        const z = Math.sin(angle) * 0.155
        s.tube(glass, brass, [[x, -0.207, z], [x * 1.08, 0, z * 1.08], [x, 0.217, z]], 0.024, 'trim')
      }
      scaledTail(s, hide, [0, 0.571, -0.176], [[0, 0, 0], [-0.114, -0.08, -0.218], [-0.361, -0.101, -0.412], [-0.551, 0.081, -0.392], [-0.563, 0.207, -0.291]], [0.148, 0.117, 0.081, 0.049, 0.012])
    },
  },

  // Twilight Emissary
  BGS_038: {
    height: 1.67, span: 2.06, lift: 0.23, motion: 'hover',
    build(s) {
      const { root } = s
      const hide = { skin: 0x513976, scale: 0x39294e, belly: 0x9a72b1, eye: 0xf3a8ff }
      const silver = 0xb38bc8
      scaledTorso(s, hide, [0, 0.721, -0.156], [0.313, 0.324, 0.46])
      s.tube(root, hide.skin, [[0, 0.702, -0.183], [0, 0.9, 0.152], [0, 1.252, 0.203], [0, 1.48, 0.381]], [0.274, 0.256, 0.193, 0.179])
      s.ellipsoid(root, hide.belly, [0, 0.974, 0.259], [0.192, 0.314, 0.172], [0.29, 0, 0])
      const { head } = dragonHead(s, [0, 1.458, 0.324], hide, { width: 0.228, muzzle: 0.351, gape: 0.067 })
      for (const side of sides) {
        s.tube(head, hide.scale, [[side * 0.129, 0.092, -0.135], [side * 0.231, 0.218, -0.175], [side * 0.234, 0.364, -0.144], [side * 0.171, 0.45, -0.052]], [0.092, 0.074, 0.043, 0.004])
        dragonLeg(s, hide, side, [side * 0.201, 0.695, 0.116], [side * 0.216, 0.332, 0.208], 0.12)
        dragonLeg(s, hide, side, [side * 0.169, 0.533, -0.386], [side * 0.194, 0.223, -0.406], 0.103)
        const wing = webbedWing(s, side, [side * 0.218, 0.917, -0.181], hide.scale, 0x8059a8, {
          wrist: [0.5, 0.544], tips: [[0.86, 0.398], [0.69, -0.275], [0.383, -0.423], [0.169, -0.36]], fold: 0.68, sweep: 0.29,
        })
        s.tube(wing, silver, [[side * 0.25, 0.15, 0.016], [side * 0.46, 0.318, 0.027], [side * 0.688, 0.332, 0.012]], [0.018, 0.029, 0.008], 'trim')
        s.facet(wing, 0xcf83ff, [side * 0.506, 0.371, 0.034], [0.054, 0.098, 0.035], [0, 0, -side * 0.68], 'glow')
        s.tube(root, silver, [[side * 0.192, 1.195, 0.243], [side * 0.148, 1.043, 0.374], [side * 0.063, 0.981, 0.402]], 0.027, 'trim')
      }
      const seal = s.group(root, [0, 0.997, 0.432], [-0.283, 0, 0])
      s.disc(seal, hide.scale, [0, 0, 0], [0.158, 0.147, 0.077], [Math.PI / 2, 0, 0])
      s.torus(seal, silver, [0, 0, 0.046], 0.137, 0.024, undefined, 'trim')
      s.ellipsoid(seal, 0xd283fc, [0.039, 0.019, 0.051], [0.077, 0.103, 0.035], undefined, 'glow')
      s.ellipsoid(seal, hide.scale, [-0.019, 0.037, 0.081], [0.075, 0.095, 0.033])
      const tail = scaledTail(s, hide, [0, 0.66, -0.471], [[0, 0, 0], [-0.056, -0.122, -0.226], [-0.227, -0.08, -0.398], [-0.411, 0.084, -0.491]], [0.156, 0.105, 0.066, 0.03])
      for (const side of sides) {
        s.facet(tail, silver, [-0.422 + side * 0.087, 0.113, -0.54], [0.084, 0.085, 0.145], [0.32, 0.2 + side * 0.37, 0], 'trim')
      }
    },
  },

  // Dragonspawn Lieutenant
  BGS_039: {
    height: 1.74, span: 1.59, motion: 'stride',
    build(s) {
      const { root } = s
      const hide = { skin: 0x9a5143, scale: 0xc17b50, belly: 0xe3ab7a, eye: 0xe6f68a }
      const bronze = 0xc59250
      const steel = 0x415867
      const cloth = 0x317877
      s.ellipsoid(root, hide.skin, [0, 0.742, -0.024], [0.291, 0.302, 0.221])
      s.ellipsoid(root, steel, [0, 1.129, 0.036], [0.316, 0.349, 0.223], [-0.16, 0, 0], 'metal')
      s.ellipsoid(root, hide.skin, [0, 1.426, 0.109], [0.173, 0.232, 0.16], [0.34, 0, 0])
      s.tube(root, cloth, [[-0.245, 1.327, 0.16], [-0.106, 1.35, 0.241], [0.09, 1.302, 0.257], [0.237, 1.306, 0.178]], 0.066)
      s.tube(root, cloth, [[-0.188, 1.31, 0.208], [-0.162, 1.092, 0.269], [-0.252, 0.931, 0.259]], [0.073, 0.052, 0.019])
      s.bevel(root, bronze, [0, 0.87, 0.147], [0.52, 0.133, 0.25], undefined, 'trim')
      s.facet(root, bronze, [0, 1.091, 0.259], [0.12, 0.141, 0.037], undefined, 'trim')
      const { head } = dragonHead(s, [0, 1.563, 0.193], hide, { width: 0.25, muzzle: 0.312, gape: 0.05 })
      s.relief(head, steel, [[-0.197, 0], [-0.157, 0.19], [0, 0.268], [0.157, 0.19], [0.197, 0], [0, 0.063]], 0.096, [0, 0.082, 0.119], [-0.64, 0, 0], 'metal')
      for (const side of sides) {
        const leg = dragonLeg(s, hide, side, [side * 0.189, 0.676, -0.019], [side * 0.287, 0.095, 0.109 + side * 0.102], 0.165)
        s.bevel(leg, steel, [side * 0.061, -0.32, 0.064], [0.216, 0.265, 0.126], [-0.2, 0, side * 0.16], 'metal')
        s.tube(head, ivory, [[side * 0.176, 0.111, -0.145], [side * 0.264, 0.217, -0.207], [side * 0.267, 0.318, -0.27]], [0.084, 0.052, 0.004])
      }
      const guard = s.joint(root, 'arm', [-0.298, 1.252, 0.025], -1)
      s.tube(guard, hide.skin, [[0, 0, 0], [-0.129, -0.229, 0.083], [-0.12, -0.298, 0.303]], [0.139, 0.108, 0.088])
      s.bevel(guard, bronze, [-0.04, 0.017, -0.018], [0.287, 0.179, 0.287], [0.18, 0, 0.26], 'trim')
      const shield = s.group(guard, [-0.136, -0.237, 0.347], [-0.31, -0.2, 0.16])
      const kite = [[-0.218, 0.179], [0, 0.255], [0.218, 0.179], [0.188, -0.102], [0, -0.311], [-0.188, -0.102]] as const
      s.relief(shield, bronze, kite, 0.067, [0, 0, 0], undefined, 'trim')
      s.relief(shield, steel, [[-0.167, 0.149], [0, 0.204], [0.167, 0.149], [0.133, -0.085], [0, -0.226], [-0.133, -0.085]], 0.038, [0, 0, 0.046], undefined, 'metal')
      s.facet(shield, bronze, [0, 0.022, 0.081], [0.059, 0.16, 0.049], undefined, 'trim')
      const spear = s.joint(root, 'arm', [0.29, 1.223, 0.011], 1)
      s.tube(spear, hide.skin, [[0, 0, 0], [0.142, -0.262, 0.104], [0.247, -0.178, 0.3]], [0.128, 0.107, 0.078])
      s.ellipsoid(spear, hide.scale, [0.246, -0.187, 0.317], [0.106, 0.106, 0.093])
      const pike = s.group(spear, [0.242, -0.184, 0.363], [-0.18, 0, -0.17])
      s.tube(pike, 0x51313a, [[0, -0.747, 0], [0, 0, 0], [0, 0.716, 0]], 0.034)
      s.facet(pike, 0xc3d5cc, [0, 0.912, 0], [0.088, 0.212, 0.048], undefined, 'metal')
      s.disc(pike, bronze, [0, 0.737, 0], [0.065, 0.058, 0.111], undefined, 'trim')
      s.relief(pike, cloth, [[0, 0.111], [-0.239, 0.086], [-0.183, -0.016], [-0.255, -0.126], [0, -0.09]], 0.024, [0, 0.576, 0.002], [0.22, 0, 0])
      scaledTail(s, hide, [0, 0.667, -0.198], [[0, 0, 0], [-0.076, -0.132, -0.26], [0.104, -0.139, -0.478], [0.354, 0.006, -0.545]], [0.168, 0.123, 0.078, 0.015])
    },
  },

  // Kalecgos, Arcane Aspect
  BGS_041: {
    height: 1.92, span: 2.23, lift: 0.31, motion: 'fly',
    build(s) {
      const { root } = s
      const hide = { skin: 0x386db4, scale: 0x284676, belly: 0x8bb9e8, eye: 0xb9ffff }
      const crystal = 0x75d6ff
      const silver = 0xb1d8ec
      scaledTorso(s, hide, [0, 0.769, -0.164], [0.353, 0.326, 0.498], 0.26)
      s.tube(root, hide.skin, [[0, 0.751, -0.074], [0, 1.06, 0.237], [0, 1.388, 0.295], [0, 1.555, 0.472]], [0.323, 0.266, 0.201, 0.164])
      s.ellipsoid(root, hide.belly, [0, 1.027, 0.328], [0.227, 0.385, 0.178], [0.22, 0, 0])
      for (const [y, z, width, pitch] of [[1.19, 0.492, 0.144, -0.47], [1.05, 0.495, 0.191, -0.22], [0.909, 0.464, 0.174, 0.18]]) {
        scalePlate(s, root, 0xa7cbea, [0, y, z], [width, 0.086, 0.061], [pitch, 0, 0])
      }
      const { head } = dragonHead(s, [0, 1.539, 0.43], hide, { width: 0.258, muzzle: 0.372, gape: 0.053 })
      s.facet(head, crystal, [0, 0.193, 0.167], [0.067, 0.136, 0.056], [-0.42, 0, 0], 'glow')
      for (const side of sides) {
        s.tube(head, ivory, [[side * 0.148, 0.094, -0.17], [side * 0.284, 0.193, -0.249], [side * 0.352, 0.339, -0.279], [side * 0.338, 0.481, -0.287]], [0.081, 0.068, 0.035, 0.004])
        s.relief(head, hide.belly, [[0, 0.056], [side * 0.255, 0.155], [side * 0.172, 0.004], [side * 0.32, -0.107], [side * 0.131, -0.08], [0, -0.039]], 0.046, [side * 0.183, -0.023, -0.071], [0.18, side * 0.69, side * 0.15])
        dragonLeg(s, hide, side, [side * 0.215, 0.765, 0.193], [side * 0.315, 0.298, 0.501], 0.114)
        dragonLeg(s, hide, side, [side * 0.22, 0.584, -0.351], [side * 0.26, 0.233, -0.301], 0.126)
        const wing = webbedWing(s, side, [side * 0.248, 0.974, -0.2], hide.skin, 0x619de3, {
          wrist: [0.586, 0.465], tips: [[0.94, 0.355], [0.78, -0.134], [0.554, -0.353], [0.303, -0.368]], fold: 0.89, sweep: 0.33, finish: 'matte',
        })
        for (const [x, y, angle] of [[0.353, 0.303, 0.73], [0.577, 0.405, 0.48], [0.699, 0.273, -0.41], [0.545, 0.167, -0.25]]) {
          s.facet(wing, silver, [side * x, y, 0.051], [0.054, 0.139, 0.047], [0, 0, -side * angle], 'trim')
          s.facet(wing, crystal, [side * x, y + 0.022, 0.082], [0.025, 0.093, 0.026], [0, 0, -side * angle], 'glow')
        }
      }
      const arcana = s.joint(root, 'orbit', [0, 1.473, -0.388], -1, [1.48, 0, 0])
      s.torus(arcana, silver, [0, 0, 0], 0.26, 0.015, undefined, 'trim')
      for (let i = 0; i < 4; i++) {
        const angle = Math.PI * (i * 0.5 + 0.25)
        s.facet(arcana, crystal, [0.257 * Math.cos(angle), 0.257 * Math.sin(angle), 0.018], [0.055, 0.055, 0.135], [0.18, 0, angle], 'glow')
      }
      s.facet(root, 0x9fe4ff, [0, 1.522, -0.385], [0.11, 0.196, 0.098], [0.18, 0, 0.13], 'glow')
      const tail = scaledTail(s, hide, [0, 0.672, -0.528], [[0, 0, 0], [-0.162, -0.084, -0.19], [-0.381, 0.023, -0.324], [-0.523, 0.247, -0.352], [-0.48, 0.407, -0.295]], [0.178, 0.128, 0.092, 0.064, 0.026])
      s.facet(tail, crystal, [-0.488, 0.392, -0.32], [0.081, 0.17, 0.075], [-0.48, 0, 0.16], 'glow')
    },
  },

  // Murozond
  BGS_043: {
    height: 1.76, span: 2.05, motion: 'slither',
    build(s) {
      const { root } = s
      const hide = { skin: 0x403b52, scale: 0x241d35, belly: 0x8a7e70, eye: 0x92e9ff }
      const faded = 0xae9c78
      const rift = 0x6fcbf0
      s.tube(root, hide.skin, [[0.498, 0.225, -0.259], [0.158, 0.21, -0.261], [-0.186, 0.461, -0.171], [-0.21, 0.836, -0.103], [0.03, 1.219, 0.009], [0.093, 1.48, 0.314]], [0.205, 0.245, 0.304, 0.316, 0.223, 0.185])
      s.tube(root, hide.belly, [[0.087, 0.282, -0.04], [-0.154, 0.528, 0.083], [-0.151, 0.882, 0.187], [0.063, 1.191, 0.205], [0.099, 1.426, 0.396]], [0.163, 0.195, 0.189, 0.131, 0.092])
      for (const [i, [x, y, z, width]] of [[-0.151, 0.583, 0.279, 0.174], [-0.147, 0.775, 0.349, 0.174], [-0.101, 0.947, 0.377, 0.152], [0.006, 1.113, 0.366, 0.133], [0.084, 1.278, 0.406, 0.101]].entries()) {
        scalePlate(s, root, i % 2 ? 0xa39581 : 0x978878, [x, y, z], [width, 0.122 - i * 0.01, 0.076], [0.2 - i * 0.14, 0.12, i * -0.09])
      }
      const { head } = dragonHead(s, [0.09, 1.461, 0.366], hide, { width: 0.285, muzzle: 0.442, gape: 0.114, teeth: 4 })
      for (const side of sides) {
        s.tube(head, hide.scale, [[side * 0.186, 0.087, -0.159], [side * 0.311, 0.26, -0.244], [side * 0.281, 0.448, -0.327], [side * 0.343, 0.563, -0.401]], [0.104, 0.075, 0.049, 0.006])
        s.tube(head, faded, [[side * 0.267, 0.192, -0.228], [side * 0.288, 0.276, -0.249], [side * 0.257, 0.346, -0.277]], [0.022, 0.017, 0.004], 'trim')
        webbedWing(s, side, [side * 0.198 - 0.137, 0.929, -0.187], hide.scale, 0x635673, {
          wrist: [0.43, 0.38], tips: [[0.73, 0.254], [0.571, -0.364], [0.275, -0.449]], fold: 0.69, sweep: 0.57 + side * 0.18,
        })
      }
      const tail = scaledTail(s, hide, [0.453, 0.239, -0.263], [[0, 0, 0], [0.235, -0.049, -0.212], [0.189, -0.063, -0.483], [-0.179, -0.067, -0.592], [-0.526, 0.015, -0.486], [-0.653, 0.212, -0.265]], [0.208, 0.164, 0.128, 0.104, 0.074, 0.02])
      s.facet(tail, faded, [-0.639, 0.193, -0.282], [0.102, 0.147, 0.088], [-0.382, 0.13, 0.2], 'trim')
      const clock = s.joint(root, 'orbit', [-0.096, 0.612, -0.219], -1, [1.28, 0.027, -0.18])
      for (const [start, end] of [[-0.72, 0.41], [0.64, 1.55], [1.84, 2.86], [3.16, 4.53], [4.78, 5.25]]) {
        const segment = Array.from({ length: 7 }, (_, i): Point => {
          const angle = start + (end - start) * i / 6
          return [Math.cos(angle) * 0.751, Math.sin(angle) * 0.751, 0]
        })
        s.tube(clock, faded, segment, 0.039, 'trim')
        for (const angle of [start + 0.14, end - 0.13]) {
          s.facet(clock, rift, [Math.cos(angle) * 0.77, Math.sin(angle) * 0.77, 0.036], [0.045, 0.091, 0.041], [0, 0, angle - Math.PI / 2], 'glow')
        }
      }
    },
  },

  // Glyph Guardian
  BGS_045: {
    height: 1.69, span: 1.92, motion: 'stride',
    build(s) {
      const { root } = s
      const hide = { skin: 0x406961, scale: 0x294d4c, belly: 0x71978a, eye: 0xaaffac }
      const jade = 0x8ff7af
      const stone = 0x7e9d8d
      s.ellipsoid(root, hide.skin, [0, 0.745, -0.134], [0.445, 0.432, 0.555])
      s.ellipsoid(root, hide.belly, [0, 0.773, 0.259], [0.365, 0.411, 0.328])
      s.tube(root, hide.skin, [[0, 0.823, 0.157], [0, 1.174, 0.29], [0, 1.395, 0.384]], [0.342, 0.263, 0.217])
      fourPaws(s, hide, [0.304, 0.63, 0.234], [0.284, 0.536, -0.477], [0.195, 0.184])
      const { head } = dragonHead(s, [0, 1.398, 0.377], hide, { width: 0.305, muzzle: 0.328, gape: 0.045, teeth: 2 })
      s.bevel(head, stone, [0, 0.123, 0.239], [0.198, 0.159, 0.166], [-0.545, 0, 0])
      s.facet(head, jade, [0, 0.193, 0.299], [0.048, 0.075, 0.038], [-0.545, 0, 0], 'glow')
      for (const side of sides) {
        s.tube(head, stone, [[side * 0.202, 0.117, -0.112], [side * 0.345, 0.228, -0.102], [side * 0.379, 0.399, 0.026], [side * 0.31, 0.45, 0.131]], [0.111, 0.088, 0.06, 0.006])
        s.bevel(head, hide.scale, [side * 0.274, -0.042, 0.076], [0.174, 0.156, 0.206], [0.16, side * 0.34, side * 0.29])
        const tablet = s.group(root, [side * 0.382, 0.989, 0.005], [-0.996, side * 0.088, -side * 0.26])
        s.relief(tablet, hide.scale, [[-0.235, -0.233], [-0.268, 0.147], [-0.157, 0.282], [0.159, 0.282], [0.256, 0.143], [0.216, -0.215], [0, -0.311]], 0.183, [0, 0, 0])
        s.bevel(tablet, stone, [0, 0, 0.112], [0.331, 0.393, 0.079], undefined, 'trim')
        diamondGlyph(s, s.group(tablet, [0, 0, 0.159]), jade, 0.124, 0.15)
        s.bevel(root, stone, [side * 0.363, 0.804, -0.402], [0.253, 0.209, 0.299], [0.37, side * 0.23, -side * 0.39])
      }
      for (const z of [-0.107, -0.308, -0.488]) {
        s.relief(root, stone, [[-0.094, -0.074], [0.112, -0.074], [0.073, 0.125], [-0.043, 0.188]], 0.132, [0, 1.11, z], [-0.31, -0.18, 0])
      }
      const tail = scaledTail(s, hide, [0, 0.58, -0.541], [[0, 0, 0], [0.093, -0.131, -0.23], [0.253, -0.103, -0.381], [0.436, 0.051, -0.428]], [0.187, 0.135, 0.095, 0.041])
      s.bevel(tail, stone, [0.428, 0.05, -0.416], [0.238, 0.22, 0.207], [0.27, -0.45, -0.4])
      s.facet(tail, jade, [0.441, 0.134, -0.422], [0.059, 0.076, 0.056], [0, -0.36, 0], 'glow')
    },
  },

  // Drakonid Enforcer
  BGS_067: {
    height: 1.94, span: 1.91, motion: 'stride',
    build(s) {
      const { root } = s
      const hide = { skin: 0x64528b, scale: 0x413b61, belly: 0xa98eb1, eye: 0xf7b7ff }
      const steel = 0x363746
      const rim = 0xd49885
      const energy = 0xd594ff
      s.ellipsoid(root, hide.skin, [0, 0.77, -0.037], [0.352, 0.31, 0.236])
      s.bevel(root, steel, [0, 1.19, 0.044], [0.682, 0.542, 0.414], [0.144, 0, 0], 'metal')
      s.ellipsoid(root, hide.skin, [0, 1.44, 0.096], [0.218, 0.264, 0.2])
      s.relief(root, rim, [[-0.285, 0.148], [0, 0.056], [0.285, 0.148], [0.212, -0.047], [0, -0.172], [-0.212, -0.047]], 0.074, [0, 1.163, 0.261], [-0.118, 0, 0], 'trim')
      s.facet(root, energy, [0, 1.154, 0.324], [0.085, 0.108, 0.043], [-0.22, 0, 0], 'glow')
      const { head } = dragonHead(s, [0, 1.63, 0.202], hide, { width: 0.279, muzzle: 0.351, gape: 0.052 })
      s.bevel(head, steel, [0, 0.148, -0.061], [0.482, 0.198, 0.28], [-0.3, 0, 0], 'metal')
      for (const side of sides) {
        const leg = dragonLeg(s, hide, side, [side * 0.24, 0.704, 0.012], [side * 0.322, 0.095, 0.138 - side * 0.047], 0.199)
        s.relief(leg, steel, [[-0.109, 0.16], [0.109, 0.16], [0.128, -0.048], [0, -0.19], [-0.128, -0.048]], 0.117, [side * 0.067, -0.361, 0.067], [0.23, 0, side * 0.13], 'metal')
        s.bevel(root, steel, [side * 0.262, 0.848, 0.135], [0.241, 0.24, 0.204], [0.15, side * 0.14, side * 0.33], 'metal')
        s.tube(head, ivory, [[side * 0.191, 0.051, -0.121], [side * 0.322, 0.163, -0.208], [side * 0.373, 0.312, -0.228], [side * 0.348, 0.416, -0.256]], [0.091, 0.072, 0.046, 0.004])
        s.bevel(root, steel, [side * 0.372, 1.409, 0.017], [0.307, 0.206, 0.339], [-0.12, 0, -side * 0.19], 'metal')
        s.facet(root, rim, [side * 0.441, 1.543, 0.039], [0.105, 0.157, 0.139], [0.19, 0, -side * 0.46], 'trim')
      }
      const shieldArm = s.joint(root, 'arm', [-0.38, 1.263, 0.017], -1)
      s.tube(shieldArm, hide.skin, [[0, 0, 0], [-0.131, -0.239, 0.123], [-0.148, -0.231, 0.405]], [0.176, 0.148, 0.104])
      const aegis = s.group(shieldArm, [-0.16, -0.147, 0.445], [-0.49, -0.24, 0.1])
      s.disc(aegis, steel, [0, 0, 0], [0.319, 0.304, 0.113], [Math.PI / 2, 0, 0], 'metal')
      s.torus(aegis, rim, [0, 0, 0.063], 0.285, 0.042, undefined, 'trim')
      for (let i = 0; i < 6; i++) {
        const angle = i * Math.PI / 3
        s.facet(aegis, rim, [0.23 * Math.sin(angle), 0.23 * Math.cos(angle), 0.073], [0.043, 0.089, 0.041], [0, 0, -angle], 'trim')
      }
      diamondGlyph(s, s.group(aegis, [0, 0, 0.078]), energy, 0.136, 0.161)
      const hammer = s.joint(root, 'arm', [0.378, 1.256, 0.018], 1)
      s.tube(hammer, hide.skin, [[0, 0, 0], [0.168, -0.244, 0.092], [0.241, -0.284, 0.272]], [0.161, 0.139, 0.098])
      s.ellipsoid(hammer, steel, [0.228, -0.269, 0.245], [0.14, 0.114, 0.137], undefined, 'metal')
      const maul = s.group(hammer, [0.235, -0.257, 0.298], [0.173, -0.21, -0.32])
      s.tube(maul, 0x57384e, [[0, -0.472, 0], [0, 0.293, 0]], 0.045)
      s.bevel(maul, steel, [0, 0.337, 0], [0.391, 0.21, 0.22], undefined, 'metal')
      for (const side of sides) s.bevel(maul, rim, [side * 0.177, 0.337, 0], [0.103, 0.254, 0.263], undefined, 'trim')
      scaledTail(s, hide, [0, 0.657, -0.186], [[0, 0, 0], [0.104, -0.15, -0.253], [0.32, -0.079, -0.433], [0.439, 0.076, -0.505]], [0.163, 0.122, 0.08, 0.016])
    },
  },

  // Cobalt Scalebane
  ICC_029: {
    height: 1.83, span: 1.94, motion: 'stalk',
    build(s) {
      const { root } = s
      const hide = { skin: 0x28589d, scale: 0x203d77, belly: 0x78a1d6, eye: 0xa7f7ff }
      const edge = 0x83d1e8
      s.ellipsoid(root, hide.skin, [0, 0.984, -0.052], [0.311, 0.409, 0.25], [0.367, 0, 0])
      s.ellipsoid(root, hide.belly, [0, 1.112, 0.133], [0.253, 0.324, 0.188], [0.37, 0, 0])
      s.tube(root, hide.skin, [[0, 1.093, 0.057], [0, 1.31, 0.178], [0, 1.507, 0.327]], [0.269, 0.213, 0.17])
      const { head } = dragonHead(s, [0, 1.509, 0.329], hide, { width: 0.272, muzzle: 0.436, gape: 0.083, teeth: 4 })
      const crest = s.joint(head, 'crest', [0, 0.13, -0.037])
      s.relief(crest, hide.scale, [[-0.298, -0.087], [-0.436, 0.253], [-0.2, 0.149], [-0.226, 0.429], [-0.038, 0.287], [0.058, 0.018], [0.091, -0.134]], 0.092, [0, 0.027, 0], [0, Math.PI / 2, 0])
      s.tube(crest, edge, [[0.041, 0.195, -0.088], [0.035, 0.334, 0.048], [0.028, 0.442, 0.227]], [0.034, 0.023, 0.004])
      for (const side of sides) {
        const leg = dragonLeg(s, hide, side, [side * 0.208, 0.787, -0.132], [side * 0.318, 0.095, 0.082 + side * 0.15], 0.172)
        s.facet(leg, edge, [side * 0.06, -0.338, 0.066], [0.092, 0.141, 0.074], [-0.22, 0, side * 0.19])
        s.tube(head, edge, [[side * 0.22, 0.072, -0.097], [side * 0.354, 0.113, -0.235], [side * 0.443, 0.199, -0.312]], [0.071, 0.044, 0.004])
        const arm = s.joint(root, 'arm', [side * 0.245, 1.173, 0.018], side)
        s.tube(arm, hide.skin, [[0, 0, 0], [side * 0.179, -0.262, -0.074], [side * 0.295, -0.37, 0.258]], [0.155, 0.124, 0.095])
        s.ellipsoid(arm, hide.scale, [side * 0.291, -0.399, 0.284], [0.114, 0.098, 0.148])
        const blade = s.group(arm, [side * 0.255, -0.21, 0.077], [0.447, side * 0.54, side * 0.12])
        s.relief(blade, hide.scale, [[-side * 0.106, -0.143], [side * 0.132, -0.274], [side * 0.478, 0.179], [side * 0.319, 0.116], [side * 0.438, 0.364], [side * 0.213, 0.291], [side * 0.016, 0.156]], 0.126, [0, 0, 0])
        s.tube(blade, edge, [[side * 0.127, -0.258, 0.036], [side * 0.289, -0.05, 0.051], [side * 0.46, 0.157, 0.027]], [0.04, 0.035, 0.005], 'trim')
        for (const offset of [-0.071, 0.009, 0.077]) {
          const x = side * 0.3 + offset
          s.tube(arm, ivory, [[x, -0.404, 0.36], [x + side * 0.015, -0.462, 0.437], [x + side * 0.009, -0.505, 0.437]], [0.029, 0.022, 0.003])
        }
      }
      keelScales(s, root, hide.scale, [[0, 1.374, -0.117], [0, 1.229, -0.238], [0, 1.06, -0.277], [0, 0.897, -0.291]], [0.105, 0.149, 0.201])
      const tail = scaledTail(s, hide, [0, 0.738, -0.209], [[0, 0, 0], [-0.112, -0.146, -0.257], [-0.347, -0.138, -0.501], [-0.561, 0.025, -0.601]], [0.188, 0.141, 0.093, 0.032])
      s.facet(tail, edge, [-0.544, 0.028, -0.59], [0.122, 0.094, 0.242], [0.33, 0.63, 0.16])
    },
  },
}
