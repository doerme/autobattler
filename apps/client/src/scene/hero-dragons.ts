import type { Group } from 'three'
import type { Finish, Point, Sculpt } from './sculpt.ts'

const sides = [-1, 1] as const
const bone = 0xe2ceaa
const mouth = 0x281825
const horizontal: Point = [Math.PI / 2, 0, 0]

type Hide = { scales: number; ridge: number; keel: number; iris: number }
type Face = { width: number; length: number; taper: number; gape: number; bone?: number }
type JawSection = readonly [depth: number, width: number, center: number, height: number]

function jawSurface(s: Sculpt, parent: Group, color: number, sections: readonly JawSection[]) {
  s.ribbon(parent, color, sections.map(([z, width, center, height]) =>
    Array.from({ length: 21 }, (_, i): Point => {
      const angle = (i / 10 - 1) * Math.PI
      const y = Math.cos(angle)
      return [Math.sin(angle) * width, center + Math.sign(y) * Math.abs(y) ** 0.7 * height, z]
    })), 'hide', 0.018)
}

function dragonFace(s: Sculpt, at: Point, hide: Hide, face: Face, rotation?: Point) {
  const { width: w, length: l, taper, gape, bone: teeth = bone } = face
  const head = s.joint(s.root, 'head', at, 0, rotation)
  s.ellipsoid(head, hide.scales, [0, 0.016, -0.055], [w * 0.96, w * 0.79, 0.23], [0.13, 0, 0], 'hide')
  jawSurface(s, head, hide.scales, [
    [-0.21, w * 0.34, 0.012, 0.065], [-0.08, w * 0.94, 0.025, w * 0.78], [0.055, w, 0.042, w * 0.70],
    [l * 0.51, w * (taper + 0.16), 0.038, w * 0.45], [l * 0.81, w * taper, 0.033, w * 0.37],
    [l * 0.96, w * taper * 0.76, 0.015, w * 0.27], [l, w * taper * 0.19, -0.012, w * 0.13],
  ])
  s.ellipsoid(head, mouth, [0, -0.12 - gape * 0.33, l * 0.50], [w * taper * 0.98, 0.051 + gape * 0.41, l * 0.51])
  const jaw = s.joint(head, 'jaw', [0, -0.135, 0.008])
  jawSurface(s, jaw, hide.keel, [
    [-0.10, w * 0.57, 0.002, 0.060], [0.017, w * 0.85, -0.032, 0.084], [l * 0.41, w * 0.71, -gape * 0.68, 0.073],
    [l * 0.73, w * (taper + 0.034), -gape, 0.064], [l * 0.91, w * taper * 0.75, -gape, 0.047],
    [l * 0.98, w * taper * 0.2, -gape + 0.015, 0.019],
  ])
  s.ellipsoid(jaw, 0x753343, [0, -gape + 0.075, l * 0.62], [w * taper * 0.67, 0.028, l * 0.28])
  s.socket(jaw, 'cast', [0, -gape + 0.117, l * 0.98])

  for (const side of sides) {
    const eye = s.group(head, [side * w * 0.77, w * 0.26, l * 0.29], [0, side * 0.60, side * 0.19])
    s.ellipsoid(eye, mouth, [0, 0, 0], [w * 0.38, w * 0.22, 0.053])
    s.ellipsoid(eye, hide.iris, [0, -0.008, 0.044], [w * 0.27, w * 0.139, 0.025], undefined, 'glow')
    s.ellipsoid(eye, mouth, [-side * 0.017, -0.01, 0.066], [0.017, w * 0.11, 0.009])
    s.tube(eye, hide.ridge, [[-side * w * 0.36, 0.026, 0.036], [0, w * 0.25, 0.046],
      [side * w * 0.53, w * 0.25, -0.05]], [0.022, 0.047, 0.018], 'hide')
    s.ellipsoid(head, mouth, [side * w * taper * 0.69, w * 0.28, l * 0.84], [0.043, 0.023, 0.038],
      [-0.59, side * 0.48, side * 0.13])
    for (const [reach, spread, drop] of [[0.38, taper + 0.15, 0.064], [0.61, taper * 0.94, 0.055], [0.82, taper * 0.80, 0.093]]) {
      const x = side * w * spread
      const z = l * reach
      s.tube(head, teeth, [[x, -w * 0.25, z], [x * 0.97, -w * 0.25 - drop * 0.61, z + 0.014],
        [x * 0.88, -w * 0.25 - drop, z - 0.017]], [drop * 0.30, drop * 0.18, 0.004])
    }
    s.tube(jaw, teeth, [[side * w * 0.65, -gape * 0.75, l * 0.40], [side * w * 0.66, 0.065 - gape * 0.75, l * 0.41],
      [side * w * 0.61, 0.103 - gape * 0.75, l * 0.37]], [0.034, 0.021, 0.005])
  }
  return { head, jaw }
}

function chest(s: Sculpt, hide: Hide, at: Point, bulk: Point, neck: readonly Point[], radii: readonly number[], pitch = 0) {
  const { root } = s
  s.ellipsoid(root, hide.scales, at, bulk, [pitch, 0, 0], 'hide')
  s.tube(root, hide.scales, neck, radii, 'hide')
  const front = neck.map(([x, y, z], i): Point => [x, y - radii[i] * 0.23, z + radii[i] * 0.67])
  s.tube(root, hide.keel, front, radii.map(radius => radius * 0.67), 'hide')
  for (let i = 0; i < front.length - 1; i += 1) {
    const [x, y, z] = front[i]
    const [nextX, nextY, nextZ] = front[i + 1]
    const width = radii[i] * 0.65
    for (const t of [0.25, 0.72]) {
      const cy = y + (nextY - y) * t
      const cz = z + (nextZ - z) * t + width * 0.70
      const cx = x + (nextX - x) * t
      s.tube(root, hide.ridge, [[cx - width, cy + 0.035, cz - 0.054], [cx, cy, cz], [cx + width, cy + 0.035, cz - 0.054]],
        [0.009, 0.025, 0.009], 'hide')
    }
  }
  const [x, y, z] = front[0]
  s.socket(root, 'impact', [x, y + 0.06, z + radii[0] * 0.64])
}

function dragonClaw(s: Sculpt, hide: Hide, side: number, hip: Point, knee: Point, foot: Point, bulk: number, color = bone) {
  const leg = s.joint(s.root, 'leg', [hip[0] * side, hip[1], hip[2]], side)
  const offset = ([x, y, z]: Point): Point => [side * (x - hip[0]), y - hip[1], z - hip[2]]
  s.tube(leg, hide.scales, [[0, 0.08, 0], offset(knee), offset(foot)], [bulk, bulk * 1.01, bulk * 0.53], 'hide')
  const [x, y, z] = offset(foot)
  s.ellipsoid(leg, hide.ridge, [x, y - 0.027, z + 0.021], [bulk * 0.83, bulk * 0.46, bulk * 0.93], undefined, 'hide')
  for (const digit of [-1, 0, 1]) {
    const toe = x + digit * bulk * 0.54
    const front = z + bulk * (1.31 - Math.abs(digit) * 0.21)
    s.tube(leg, hide.scales, [[x + digit * bulk * 0.29, y, z], [toe, y - 0.038, front - 0.054], [toe, y - 0.049, front]],
      [bulk * 0.32, bulk * 0.29, bulk * 0.20], 'hide')
    s.tube(leg, color, [[toe, y - 0.035, front - 0.035], [toe + digit * 0.016, y - 0.041, front + bulk * 0.31],
      [toe + digit * 0.021, y - 0.088, front + bulk * 0.44]], [bulk * 0.25, bulk * 0.17, 0.004])
  }
  return leg
}

function dragonTail(s: Sculpt, hide: Hide, at: Point, path: readonly Point[], widths: readonly number[]) {
  const tail = s.joint(s.root, 'tail', at)
  s.tube(tail, hide.scales, path, widths, 'hide')
  for (let i = 1; i < path.length - 1; i += 1) {
    const [x, y, z] = path[i]
    const r = widths[i]
    s.tube(tail, hide.ridge, [[x, y + r * 0.58, z + r * 0.37], [x + r * 0.12, y + r * 1.32, z],
      [x + r * 0.33, y + r * 1.50, z - r * 0.57]], [r * 0.66, r * 0.47, 0.005], 'hide')
  }
  return tail
}

type Wing = {
  at: Point
  elbow: Point
  wrist: Point
  tips: readonly Point[]
  bone: number
  web: readonly [number, number]
  scallop: number
  width: number
  gaps?: readonly number[]
  finish?: Finish
}

function dragonWing(s: Sculpt, side: number, shape: Wing) {
  const { at, elbow, wrist, tips, bone: rib, web, scallop, width, gaps, finish = 'hide' } = shape
  const mirror = ([x, y, z]: Point): Point => [side * x, y, z]
  const wing = s.joint(s.root, 'wing', mirror(at), side)
  const fingers = tips.map(([x, y, z]): readonly [Point, Point] => [
    [x * 0.73 + wrist[0] * 0.27 + 0.069, wrist[1] * 0.66 + y * 0.34 + 0.087, wrist[2] * 0.62 + z * 0.38], [x, y, z],
  ])
  const rays: readonly (readonly [Point, Point])[] = [...fingers, [[0.11, -0.16, -0.28], [0.025, -0.28, -0.30]], [elbow, [0, 0, 0]]]
  const arc = ([mid, end]: readonly [Point, Point], t: number): Point => [
    (1 - t) ** 2 * wrist[0] + 2 * t * (1 - t) * mid[0] + t * t * end[0],
    (1 - t) ** 2 * wrist[1] + 2 * t * (1 - t) * mid[1] + t * t * end[1],
    (1 - t) ** 2 * wrist[2] + 2 * t * (1 - t) * mid[2] + t * t * end[2],
  ]
  for (let i = 1; i < rays.length; i += 1) {
    if (gaps?.includes(i - 1)) continue
    const surface = (row: number, u: number, lift = 0): Point => {
      const fold = Math.sin(u * Math.PI)
      const t = row - fold * row ** 3 * (i < tips.length ? scallop : scallop * 0.59)
      const a = arc(rays[i - 1], t)
      const b = arc(rays[i], t)
      return mirror([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u,
        a[2] + (b[2] - a[2]) * u - fold * Math.sin(row * 2.75) * 0.088 + lift])
    }
    s.ribbon(wing, web[(i - 1) % 2], [0.035, 0.17, 0.34, 0.55, 0.76, 0.90, 1].map(row =>
      [0, 0.17, 0.33, 0.5, 0.67, 0.83, 1].map(u => surface(row, u))), finish, 0.021)
    s.tube(wing, web[i % 2], [surface(0.18, 0.12, 0.013), surface(0.39, 0.28, 0.013),
      surface(0.62, 0.5, 0.013), surface(0.79, 0.64, 0.013)], [0.012, 0.011, 0.008, 0.002], finish)
  }
  s.tube(wing, rib, [[0, 0, 0], mirror(elbow), mirror(wrist)], [width, width * 0.76, width * 0.49], finish)
  for (const finger of fingers) s.tube(wing, rib, [mirror(wrist), mirror(arc(finger, 0.34)), mirror(arc(finger, 0.68)), mirror(finger[1])],
    [width * 0.51, width * 0.33, width * 0.2, 0.006], finish)
  const [x, y, z] = wrist
  s.tube(wing, rib, [mirror(wrist), mirror([x + 0.025, y + 0.13, z + 0.087]), mirror([x - 0.032, y + 0.21, z + 0.10])],
    [width * 0.51, width * 0.34, 0.005], finish)
  return wing
}

export function buildOnyxia(s: Sculpt): void {
  const hide = { scales: 0x35243f, ridge: 0x665075, keel: 0x866477, iris: 0xffa44e }
  chest(s, hide, [0, 0.83, -0.28], [0.49, 0.42, 0.64], [[0, 0.96, 0.15], [0, 1.31, 0.26], [0, 1.59, 0.48]], [0.37, 0.28, 0.20])
  const { head } = dragonFace(s, [0, 1.63, 0.46], hide, { width: 0.33, length: 0.49, taper: 0.66, gape: 0.12 }, [-0.06, -0.08, 0.035])
  s.socket(head, 'portrait', [0, 0.095, 0.20])
  for (const side of sides) {
    dragonClaw(s, hide, side, [0.33, 0.79, 0.22], [0.48, 0.47, 0.42], [0.47, 0.097, 0.56], 0.172)
    dragonClaw(s, hide, side, [0.33, 0.72, -0.58], [0.50, 0.43, -0.57], [0.51, 0.104, -0.46], 0.189)
    dragonWing(s, side, {
      at: [0.31, 1.08, -0.2], elbow: [0.22, 0.35, 0.12], wrist: [0.53, 1.05, -0.12],
      tips: [[0.75, 0.81, -0.31], [0.80, 0.29, -0.38], [0.61, -0.16, -0.43], [0.31, -0.34, -0.43]],
      bone: hide.ridge, web: [0xc05053, 0x894351], width: 0.105, scallop: 0.36,
    })
    s.tube(head, 0xad8a7c, [[side * 0.227, 0.132, -0.091], [side * 0.35, 0.28, -0.18],
      [side * 0.46, 0.30, -0.30], [side * 0.47, 0.23, -0.45]], [0.105, 0.075, 0.043, 0.006])
    s.tube(head, hide.ridge, [[side * 0.26, 0.01, -0.065], [side * 0.37, 0.09, -0.24],
      [side * 0.40, 0.11, -0.42]], [0.079, 0.059, 0.005], 'hide')
  }
  const tail = dragonTail(s, hide, [0, 0.78, -0.69], [[0, 0, 0], [0.18, -0.27, -0.27], [0.46, -0.38, -0.32],
    [0.74, -0.32, -0.20], [0.90, -0.16, -0.01]], [0.22, 0.157, 0.115, 0.071, 0.016])
  s.facet(tail, hide.ridge, [0.85, -0.19, -0.068], [0.119, 0.159, 0.084], [0.25, 0.2, -0.56], 'hide')
  for (const [x, y, z, tilt] of [[-0.67, 0.18, -0.25, 0.31], [-0.54, 0.137, -0.01, -0.20]]) {
    const egg = s.group(s.root, [x, y, z], [0.05, 0, tilt])
    s.lathe(egg, 0x573349, [0, 0, 0], [[0, -0.135], [0.101, -0.114], [0.141, -0.047], [0.146, 0.036],
      [0.104, 0.137], [0.053, 0.195], [0, 0.213]], undefined, 'hide')
    s.tube(egg, 0xd37551, [[-0.073, 0.103, 0.109], [-0.034, 0.047, 0.138], [0.037, 0.06, 0.135],
      [0.074, -0.014, 0.122]], [0.009, 0.012, 0.009, 0.004], 'glow')
  }
}

export function buildGalakrond(s: Sculpt): void {
  const hide = { scales: 0x655068, ridge: 0xa57c8a, keel: 0x987083, iris: 0xeac6ff }
  const marrow = 0xd0a69c
  chest(s, hide, [0, 1.02, -0.22], [0.57, 0.53, 0.64], [[0, 1.12, 0.14], [0, 1.5, 0.35], [-0.03, 1.87, 0.52]], [0.44, 0.34, 0.26])
  const { head, jaw } = dragonFace(s, [-0.03, 1.83, 0.47], hide, { width: 0.41, length: 0.51, taper: 0.78, gape: 0.22 }, [0.12, 0.14, 0.05])
  s.socket(head, 'portrait', [0, 0.14, 0.22])
  for (const side of sides) {
    dragonClaw(s, hide, side, [0.42, 1.02, 0.04], [0.65, 0.62, 0.22], [0.72, 0.16, 0.47], 0.205, marrow)
    dragonClaw(s, hide, side, [0.36, 0.90, -0.51], [0.54, 0.52, -0.59], [0.55, 0.13, -0.55], 0.174, marrow)
    dragonWing(s, side, {
      at: [0.41, 1.15, -0.27], elbow: [0.27, 0.27, 0.09], wrist: [0.47, 0.81, -0.20],
      tips: [[0.72, 0.63, -0.43], [0.77, 0.13, -0.42], [0.62, -0.39, -0.48], [0.39, -0.51, -0.37]],
      bone: marrow, web: [0x815573, 0x9c607d], width: 0.128, scallop: 0.55, gaps: [1],
    })
    s.tube(head, marrow, [[side * 0.27, 0.22, -0.12], [side * 0.40, 0.38, -0.21], [side * 0.49, 0.59, -0.31],
      [side * 0.36, 0.71, -0.40]], [0.122, 0.087, 0.057, 0.007])
    const wart = s.group(head, [side * 0.39, -0.064, 0.11], [0, side * 0.85, 0])
    s.ellipsoid(wart, 0x50304d, [0, 0, 0], [0.113, 0.103, 0.06], undefined, 'hide')
    s.ellipsoid(wart, 0xea8de5, [0, 0.006, 0.051], [0.057, 0.045, 0.024], undefined, 'glow')
    s.tube(jaw, marrow, [[side * 0.25, -0.12, 0.079], [side * 0.41, -0.07, 0.21], [side * 0.43, 0.04, 0.31],
      [side * 0.34, 0.124, 0.356]], [0.09, 0.065, 0.041, 0.007])
    for (const [z, y, w] of [[0.08, 1.35, 0.53], [-0.14, 1.35, 0.57], [-0.37, 1.32, 0.51], [-0.57, 1.21, 0.44]]) {
      s.tube(s.root, marrow, [[side * 0.08, y + 0.14, z - 0.06], [side * w * 0.79, y, z],
        [side * w, y - 0.21, z + 0.05], [side * w * 0.85, y - 0.38, z + 0.105]], [0.059, 0.048, 0.034, 0.006])
    }
  }
  dragonTail(s, hide, [0, 0.89, -0.69], [[0, 0, 0], [-0.22, -0.32, -0.27], [-0.49, -0.45, -0.32],
    [-0.75, -0.33, -0.27], [-0.91, -0.18, -0.16]], [0.25, 0.18, 0.123, 0.068, 0.011])
}

export function buildSindragosa(s: Sculpt): void {
  const hide = { scales: 0x365e76, ridge: 0x88c4cf, keel: 0x6a99a5, iris: 0xadfaff }
  const frost = 0xbadddf
  const { root } = s
  s.tube(root, hide.scales, [[0, 0.71, -0.63], [0, 0.91, -0.30], [0, 1.14, 0.15], [0, 1.51, 0.35],
    [0, 1.78, 0.48]], [0.205, 0.20, 0.24, 0.17, 0.134], 'hide')
  s.ellipsoid(root, 0x78d7ec, [0, 1.055, -0.096], [0.245, 0.23, 0.43], [0.24, 0, 0], 'glow')
  s.socket(root, 'impact', [0, 1.18, 0.39])
  const { head, jaw } = dragonFace(s, [0, 1.77, 0.47], hide, { width: 0.27, length: 0.46, taper: 0.64, gape: 0.17, bone: frost }, [-0.09, 0.09, 0])
  s.socket(head, 'portrait', [0, 0.095, 0.18])
  s.ellipsoid(jaw, hide.iris, [0, -0.065, 0.30], [0.104, 0.042, 0.117], undefined, 'glow')
  for (const side of sides) {
    dragonClaw(s, hide, side, [0.21, 1.07, 0.17], [0.42, 0.57, 0.19], [0.40, 0.27, 0.31], 0.111, frost)
    dragonClaw(s, hide, side, [0.17, 0.76, -0.49], [0.36, 0.46, -0.57], [0.31, 0.175, -0.43], 0.108, frost)
    dragonWing(s, side, {
      at: [0.22, 1.08, -0.03], elbow: [0.19, 0.48, 0.12], wrist: [0.51, 0.95, -0.18],
      tips: [[0.76, 0.70, -0.39], [0.84, 0.31, -0.53], [0.71, -0.23, -0.53], [0.44, -0.42, -0.48]],
      bone: frost, web: [0x527f9d, 0x6fabc3], width: 0.101, scallop: 0.65, gaps: [0, 2],
    })
    s.tube(head, frost, [[side * 0.18, 0.13, -0.07], [side * 0.26, 0.29, -0.19], [side * 0.31, 0.44, -0.39],
      [side * 0.24, 0.50, -0.49]], [0.085, 0.056, 0.028, 0.004])
    for (const [y, z, w] of [[1.2, 0.23, 0.35], [1.16, 0.035, 0.37], [1.09, -0.19, 0.34], [0.99, -0.39, 0.29], [0.91, -0.58, 0.235]]) {
      s.tube(root, frost, [[side * 0.03, y + 0.13, z], [side * w * 0.81, y + 0.057, z + 0.017],
        [side * w, y - 0.15, z + 0.05], [side * w * 0.54, y - 0.31, z + 0.086]], [0.054, 0.057, 0.044, 0.011])
    }
  }
  const tail = dragonTail(s, hide, [0, 0.72, -0.62], [[0, 0, 0], [0.10, -0.29, -0.26], [0.41, -0.49, -0.40],
    [0.71, -0.56, -0.32], [0.89, -0.54, -0.22]], [0.176, 0.142, 0.092, 0.048, 0.006])
  for (const [x, y, z, size] of [[0.11, -0.27, -0.25, 0.127], [0.41, -0.46, -0.4, 0.095], [0.7, -0.53, -0.33, 0.063]]) {
    s.facet(tail, frost, [x, y, z], [size, size * 1.7, size * 1.15], [0.4, 0, -0.44])
  }
  const crest = s.joint(head, 'crest', [0, 0.2, -0.09])
  s.facet(crest, hide.iris, [0, 0.16, -0.075], [0.075, 0.235, 0.117], [-0.46, 0, 0], 'glow')
}

export function buildDeathwing(s: Sculpt): void {
  const hide = { scales: 0x28232e, ridge: 0x544354, keel: 0x763942, iris: 0xffad36 }
  const iron = 0x565361
  const brass = 0xb58354
  const lava = 0xff782e
  chest(s, hide, [0, 0.85, -0.28], [0.59, 0.48, 0.64], [[0, 0.97, 0.15], [0, 1.24, 0.30], [0, 1.48, 0.50]], [0.43, 0.39, 0.31])
  const { head, jaw } = dragonFace(s, [0, 1.48, 0.52], hide, { width: 0.43, length: 0.47, taper: 0.89, gape: 0.16 }, [0.15, -0.10, 0])
  s.socket(head, 'portrait', [0, 0.095, 0.23])
  for (const side of sides) {
    const fore = dragonClaw(s, hide, side, [0.40, 0.83, 0.24], [0.62, 0.46, 0.41], [0.62, 0.115, 0.58], 0.207, brass)
    dragonClaw(s, hide, side, [0.41, 0.82, -0.52], [0.56, 0.48, -0.56], [0.54, 0.12, -0.36], 0.205, brass)
    s.bevel(fore, iron, [side * 0.18, -0.16, 0.11], [0.36, 0.37, 0.35], [-0.1, 0, side * 0.47], 'metal')
    const wing = dragonWing(s, side, {
      at: [0.41, 1.17, -0.30], elbow: [0.22, 0.42, 0.12], wrist: [0.48, 0.95, -0.31],
      tips: [[0.661, 0.77, -0.49], [0.68, 0.15, -0.50], [0.54, -0.17, -0.40]],
      bone: 0x51313b, web: [0x983d3c, 0x622c37], width: 0.15, scallop: 0.29, gaps: [1],
    })
    s.facet(wing, iron, [side * 0.24, 0.47, 0.10], [0.171, 0.288, 0.149], [-0.24, 0, side * -0.48], 'metal')
    s.tube(head, hide.ridge, [[side * 0.25, 0.19, -0.05], [side * 0.40, 0.39, -0.17], [side * 0.54, 0.54, -0.27],
      [side * 0.57, 0.65, -0.39]], [0.141, 0.108, 0.064, 0.007], 'hide')
    s.relief(jaw, iron, [[-0.18, 0.095], [0.15, 0.13], [0.22, 0.056], [0.19, -0.105], [0.012, -0.14], [-0.18, -0.080]],
      0.087, [side * 0.306, -0.105, 0.24], [0.01, side * 1.21, side * -0.12], 'metal')
    for (const z of [0.112, 0.28, 0.423]) s.disc(jaw, brass, [side * (0.367 - Math.max(0, z - 0.28) * 0.32), -0.099, z],
      [0.031, 0.043, 0.041], [0, 0, Math.PI / 2], 'trim')
    s.tube(s.root, lava, [[side * 0.49, 1.12, 0.32], [side * 0.55, 1.01, 0.19], [side * 0.578, 1.08, 0.013],
      [side * 0.56, 1.02, -0.19], [side * 0.56, 1.02, -0.42]], [0.013, 0.021, 0.015, 0.029, 0.009], 'glow')
  }
  s.bevel(jaw, iron, [0, -0.135, 0.427], [0.47, 0.19, 0.125], [0.16, 0, 0], 'metal')
  for (const [y, z, w] of [[1.29, 0.17, 0.37], [1.34, -0.08, 0.45], [1.31, -0.35, 0.44], [1.21, -0.60, 0.34]]) {
    s.facet(s.root, iron, [0, y, z], [w, 0.235, 0.225], [-0.41, 0, 0], 'metal')
    s.facet(s.root, lava, [0, y + 0.19, z + 0.107], [0.056, 0.048, 0.079], [-0.41, 0, 0], 'glow')
  }
  dragonTail(s, hide, [0, 0.70, -0.68], [[0, 0, 0], [0.21, -0.23, -0.25], [0.52, -0.32, -0.31],
    [0.80, -0.22, -0.20], [0.97, -0.16, -0.04]], [0.259, 0.205, 0.133, 0.079, 0.018])
}

export function buildYsera(s: Sculpt): void {
  const hide = { scales: 0x287a70, ridge: 0x57ab86, keel: 0x98cda0, iris: 0xd5fdad }
  const horn = 0xbac589
  chest(s, hide, [0, 0.82, -0.30], [0.39, 0.38, 0.56], [[0, 0.91, 0.09], [0, 1.34, 0.182], [-0.12, 1.69, 0.37],
    [-0.13, 1.98, 0.43]], [0.322, 0.245, 0.193, 0.166], 0.20)
  const { head } = dragonFace(s, [-0.13, 1.97, 0.42], hide, { width: 0.28, length: 0.42, taper: 0.62, gape: 0.052 }, [0.1, 0.16, -0.10])
  s.socket(head, 'portrait', [0, 0.14, 0.15])
  for (const side of sides) {
    dragonClaw(s, hide, side, [0.26, 0.86, 0.08], [0.43, 0.43, 0.27], [0.42, 0.10, 0.43], 0.142)
    dragonClaw(s, hide, side, [0.27, 0.71, -0.55], [0.43, 0.42, -0.57], [0.43, 0.10, -0.45], 0.151)
    const wing = dragonWing(s, side, {
      at: [0.29, 1.03, -0.20], elbow: [0.20, 0.32, 0.02], wrist: [0.41, 0.72, -0.15],
      tips: [[0.64, 1.00, -0.27], [0.80, 0.75, -0.42], [0.77, 0.40, -0.56], [0.55, 0.04, -0.54]],
      bone: hide.ridge, web: [0x518d80, 0x6ca985], width: 0.094, scallop: 0.13,
    })
    for (const [x, y, z] of [[0.50, 0.79, -0.17], [0.61, 0.72, -0.26], [0.68, 0.53, -0.37]]) {
      s.tube(wing, 0xa4cc85, [[side * (x - 0.068), y - 0.09, z + 0.047], [side * x, y, z],
        [side * (x + 0.075), y + 0.035, z - 0.033]], [0.007, 0.012, 0.003], 'hide')
    }
    s.tube(head, horn, [[side * 0.17, 0.15, -0.07], [side * 0.26, 0.30, -0.16], [side * 0.28, 0.43, -0.31],
      [side * 0.18, 0.50, -0.43]], [0.074, 0.058, 0.035, 0.004])
    s.tube(head, horn, [[side * 0.257, 0.32, -0.18], [side * 0.37, 0.39, -0.24], [side * 0.4, 0.49, -0.33]],
      [0.039, 0.025, 0.004])
    s.tube(head, hide.ridge, [[side * 0.18, 0.09, 0.17], [side * 0.32, -0.06, 0.022],
      [side * 0.438, -0.13, -0.29]], [0.056, 0.084, 0.006], 'hide')
  }
  const moon = s.group(head, [0, 0.255, 0.093], [-0.38, 0, -0.02])
  s.relief(moon, horn, [[-0.118, 0.084], [-0.105, -0.026], [-0.062, -0.093], [0.025, -0.108], [0.089, -0.064],
    [0.111, 0.022], [0.053, -0.021], [-0.006, -0.025], [-0.061, 0.01]], 0.032, [0, 0, 0], undefined, 'trim')
  s.facet(moon, hide.iris, [0.004, 0.023, 0.028], [0.034, 0.061, 0.019], undefined, 'glow')
  const tail = dragonTail(s, hide, [0, 0.73, -0.68], [[0, 0, 0], [0.13, -0.20, -0.25], [0.47, -0.21, -0.34],
    [0.76, -0.02, -0.27], [0.86, 0.23, -0.09]], [0.19, 0.126, 0.087, 0.05, 0.011])
  s.relief(tail, hide.ridge, [[0, -0.12], [-0.084, 0.045], [-0.065, 0.18], [0, 0.285], [0.092, 0.185], [0.098, 0.084]],
    0.035, [0.827, 0.137, -0.108], [-0.46, 0.21, -0.24], 'hide')
}

export function buildAlexstrasza(s: Sculpt): void {
  const hide = { scales: 0xb44438, ridge: 0xda6b47, keel: 0xe8a768, iris: 0xffdc75 }
  const gold = 0xd89e53
  const ruby = 0xeb4653
  chest(s, hide, [0, 0.85, -0.20], [0.49, 0.42, 0.59], [[0, 0.99, 0.19], [0.02, 1.32, 0.27], [0.13, 1.72, 0.45]], [0.37, 0.27, 0.21], 0.17)
  const { head } = dragonFace(s, [0.13, 1.75, 0.44], hide, { width: 0.31, length: 0.44, taper: 0.70, gape: 0.10 }, [-0.11, -0.26, 0.06])
  s.socket(head, 'portrait', [0, 0.16, 0.17])
  for (const side of sides) {
    const footZ = side > 0 ? 0.66 : 0.38
    const claw = dragonClaw(s, hide, side, [0.30, 0.84, 0.24], [0.47, 0.48, footZ * 0.80], [0.46, 0.10, footZ], 0.168)
    dragonClaw(s, hide, side, [0.34, 0.71, -0.53], [0.48, 0.44, -0.54], [0.49, 0.114, -0.41], 0.174)
    s.torus(claw, gold, [side * 0.16, -0.61, footZ - 0.26], 0.105, 0.024, horizontal, 'trim')
    dragonWing(s, side, {
      at: [0.34, 1.09, -0.22], elbow: [0.25, 0.46, 0.13], wrist: [0.53, 1.05, -0.03],
      tips: [[0.71, 1.01, -0.20], [0.77, 0.52, -0.39], [0.66, 0.11, -0.51], [0.44, -0.16, -0.43]],
      bone: hide.ridge, web: [0xdb7049, 0xbb453f], width: 0.108, scallop: 0.34,
    })
    s.tube(head, 0x4d3340, [[side * 0.21, 0.105, -0.083], [side * 0.31, 0.22, -0.15], [side * 0.37, 0.40, -0.26],
      [side * 0.31, 0.56, -0.36], [side * 0.21, 0.61, -0.42]], [0.093, 0.076, 0.056, 0.034, 0.005])
    s.tube(head, gold, [[side * 0.26, 0.17, -0.038], [side * 0.335, 0.255, -0.12], [side * 0.341, 0.32, -0.21]],
      [0.036, 0.03, 0.009], 'trim')
    s.tube(head, hide.ridge, [[side * 0.25, 0.03, 0.012], [side * 0.38, 0.086, -0.17], [side * 0.46, 0.18, -0.26]],
      [0.085, 0.064, 0.006], 'hide')
  }
  s.relief(head, gold, [[-0.226, 0.057], [-0.129, 0.003], [0, 0.122], [0.129, 0.003], [0.226, 0.057], [0.151, -0.092],
    [0, -0.16], [-0.151, -0.092]], 0.045, [0, 0.235, 0.13], [-0.57, 0, 0], 'trim')
  s.facet(head, ruby, [0, 0.266, 0.174], [0.071, 0.103, 0.055], [-0.57, 0, 0], 'glow')
  const tail = dragonTail(s, hide, [0, 0.74, -0.67], [[0, 0, 0], [-0.17, -0.26, -0.27], [-0.48, -0.31, -0.36],
    [-0.73, -0.20, -0.29], [-0.89, 0.055, -0.21]], [0.213, 0.15, 0.10, 0.059, 0.012])
  s.facet(tail, hide.ridge, [-0.873, 0.025, -0.236], [0.11, 0.176, 0.091], [0, 0.04, 0.30], 'hide')
}

export function buildNozdormu(s: Sculpt): void {
  const hide = { scales: 0xa96f45, ridge: 0xc99257, keel: 0xdabc81, iris: 0xffe493 }
  const bronze = 0xc18b4f
  chest(s, hide, [0, 0.84, -0.30], [0.39, 0.40, 0.55], [[0, 0.97, 0.11], [0.10, 1.35, 0.24], [0.12, 1.67, 0.27],
    [0.06, 1.95, 0.48]], [0.33, 0.24, 0.184, 0.15], 0.24)
  const { head } = dragonFace(s, [0.061, 1.95, 0.48], hide, { width: 0.256, length: 0.46, taper: 0.71, gape: 0.06 }, [0.09, -0.19, 0.04])
  s.socket(head, 'portrait', [0, 0.08, 0.16])
  for (const side of sides) {
    dragonClaw(s, hide, side, [0.27, 0.79, 0.12], [0.41, 0.47, 0.27], [0.40, 0.11, 0.47], 0.144)
    dragonClaw(s, hide, side, [0.27, 0.71, -0.53], [0.41, 0.38, -0.62], [0.37, 0.11, -0.51], 0.142)
    dragonWing(s, side, {
      at: [0.29, 1.05, -0.20], elbow: [0.23, 0.30, -0.01], wrist: [0.46, 0.67, -0.21],
      tips: [[0.81, 0.54, -0.49], [0.77, 0.16, -0.63], [0.62, -0.14, -0.64], [0.39, -0.28, -0.56]],
      bone: hide.ridge, web: [0xc48f66, 0xa37756], width: 0.088, scallop: 0.46,
    })
    s.tube(head, 0x7b533a, [[side * 0.18, 0.12, -0.081], [side * 0.31, 0.22, -0.22], [side * 0.33, 0.31, -0.42],
      [side * 0.23, 0.45, -0.52]], [0.088, 0.066, 0.043, 0.005])
    s.tube(head, bone, [[side * 0.205, -0.035, 0.19], [side * 0.30, -0.13, 0.085], [side * 0.321, -0.30, -0.036],
      [side * 0.242, -0.38, -0.12]], [0.041, 0.032, 0.019, 0.004])
  }
  const tail = dragonTail(s, hide, [0, 0.73, -0.67], [[0, 0, 0], [-0.26, -0.15, -0.27], [-0.62, -0.05, -0.31],
    [-0.86, 0.21, -0.13], [-0.80, 0.57, -0.016], [-0.58, 0.71, 0.09]], [0.187, 0.137, 0.096, 0.067, 0.04, 0.012])
  const hourglass = s.group(tail, [-0.60, 0.46, 0.11], [0.12, 0.23, -0.18])
  s.lathe(hourglass, 0x986849, [0, 0, 0], [[0, -0.17], [0.115, -0.151], [0.092, -0.103], [0.030, -0.016],
    [0.034, 0.022], [0.108, 0.127], [0.11, 0.172], [0, 0.172]], undefined, 'trim')
  for (const y of [-0.177, 0.179]) {
    s.disc(hourglass, bronze, [0, y, 0], [0.138, 0.138, 0.037], undefined, 'trim')
    s.torus(hourglass, bone, [0, y, 0], 0.128, 0.014, horizontal, 'trim')
  }
  for (const [x, z] of [[0, -1], [0.87, 0.5], [-0.87, 0.5]]) s.tube(hourglass, bronze,
    [[x * 0.114, -0.16, z * 0.114], [x * 0.139, 0, z * 0.139], [x * 0.113, 0.161, z * 0.113]], 0.016, 'trim')
  s.facet(hourglass, hide.iris, [0, 0.009, 0.061], [0.035, 0.137, 0.036], undefined, 'glow')
}

export function buildMalygos(s: Sculpt): void {
  const hide = { scales: 0x315c9d, ridge: 0x689ec3, keel: 0x7894bd, iris: 0xb6f0ff }
  const quartz = 0x9faff1
  chest(s, hide, [0, 0.88, -0.27], [0.44, 0.41, 0.54], [[0, 0.96, 0.12], [0, 1.33, 0.24], [0, 1.61, 0.49]], [0.35, 0.26, 0.191], 0.19)
  const { head } = dragonFace(s, [0, 1.64, 0.45], hide, { width: 0.297, length: 0.44, taper: 0.61, gape: 0.098 }, [-0.13, 0.09, 0.03])
  s.socket(head, 'portrait', [0, 0.18, 0.16])
  for (const side of sides) {
    dragonClaw(s, hide, side, [0.31, 0.83, 0.19], [0.49, 0.58, 0.26], [0.44, 0.30, 0.43], 0.153)
    dragonClaw(s, hide, side, [0.29, 0.70, -0.51], [0.43, 0.45, -0.57], [0.41, 0.16, -0.45], 0.154)
    const wing = dragonWing(s, side, {
      at: [0.31, 1.06, -0.21], elbow: [0.22, 0.39, 0.09], wrist: [0.39, 1.03, -0.15],
      tips: [[0.526, 1.16, -0.31], [0.645, 0.81, -0.45], [0.678, 0.42, -0.59], [0.51, -0.11, -0.59]],
      bone: hide.ridge, web: [0x6273ba, 0x465da5], width: 0.103, scallop: 0.29,
    })
    s.tube(wing, 0x9caff7, [[side * 0.28, 0.53, 0.042], [side * 0.40, 0.81, -0.04], [side * 0.52, 0.83, -0.20],
      [side * 0.62, 0.65, -0.37]], [0.008, 0.016, 0.01, 0.004], 'glow')
    s.tube(head, quartz, [[side * 0.206, 0.138, -0.084], [side * 0.34, 0.34, -0.17], [side * 0.42, 0.47, -0.25],
      [side * 0.36, 0.56, -0.42]], [0.096, 0.07, 0.048, 0.006])
    for (const [x, y, z, w] of [[0.12, 0.32, -0.035, 0.071], [0.25, 0.30, -0.10, 0.064], [0.33, 0.17, -0.18, 0.053]]) {
      s.facet(head, quartz, [side * x, y, z], [w, w * 2.31, w], [-0.27, 0, -side * 0.24])
    }
  }
  s.facet(head, hide.iris, [0, 0.33, 0.055], [0.09, 0.173, 0.082], [-0.24, 0, 0], 'glow')
  const tail = dragonTail(s, hide, [0, 0.75, -0.64], [[0, 0, 0], [0.19, -0.26, -0.29], [0.52, -0.20, -0.38],
    [0.75, 0.10, -0.25], [0.71, 0.41, -0.15]], [0.193, 0.131, 0.089, 0.054, 0.014])
  s.facet(tail, quartz, [0.73, 0.32, -0.17], [0.102, 0.227, 0.10], [-0.44, 0, 0.17])
  const seal = s.joint(s.root, 'orbit', [0, 1.09, 0.55])
  s.torus(seal, 0x88a8f0, [0, 0, 0], 0.172, 0.012, [0.15, 0, -0.19], 'glow')
  s.torus(seal, 0x6658b0, [0, 0, 0], 0.198, 0.013, [0.93, 0.41, 0.12], 'trim')
  s.facet(seal, hide.iris, [0, 0, 0], [0.071, 0.112, 0.071], [0.21, 0, 0.25], 'glow')
}
