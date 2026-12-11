import { CatmullRomCurve3, CubicInterpolant, Vector3 } from 'three'
import type { Group } from 'three'
import type { Blueprint, Finish, Point, Sculpt } from '../sculpt'

const sides = [-1, 1] as const
const ivory = 0xffe4b2
const ink = 0x231b24
const brass = 0xdca65d

type EyeShape = 'round' | 'slit' | 'bead'

function offset(point: Point, origin: Point): Point {
  return [point[0] - origin[0], point[1] - origin[1], point[2] - origin[2]]
}

function eye(s: Sculpt, parent: Group, at: Point, size: number, iris: number, yaw: number, shape: EyeShape = 'round', shines = false): void {
  const socket = s.group(parent, at, [-0.12, yaw, yaw * (shape === 'slit' ? 0.35 : 0.12)])
  const height = size * (shape === 'slit' ? 0.65 : 0.81)
  s.ellipsoid(socket, ink, [0, 0, 0], [size, height, size * 0.45])
  s.ellipsoid(socket, iris, [0, -height * 0.08, size * 0.35], [size * 0.76, height * 0.73, size * 0.24], undefined, shines ? 'glow' : 'matte')
  if (shape !== 'bead') {
    const pupil = shape === 'slit' ? [0.16, 0.66] : [0.34, 0.57]
    s.ellipsoid(socket, 0x1c1722, [0, -height * 0.06, size * 0.55], [size * pupil[0], height * pupil[1], size * 0.10])
  }
  s.facet(socket, 0xfff5db, [-size * 0.25, height * 0.29, size * 0.55], [size * 0.17, size * 0.15, size * 0.08])
}

function furLock(s: Sculpt, parent: Group, color: number, base: Point, tip: Point, width: number,
  outward: Point = [0, 0, 1], finish: Finish = 'matte'): void {
  const start = new Vector3(...base)
  const length = new Vector3(...tip).sub(start)
  const across = new Vector3(...outward).cross(length).normalize()
  const normal = length.clone().cross(across).normalize()
  // A broad root sits inside the coat while the crest sweeps toward a narrow tip.
  const profile = [[0, 0.72, -0.21, 0.25], [0.24, 1, -0.06, 0.71], [0.53, 0.78, 0.07, 0.64], [0.79, 0.43, 0.16, 0.43], [1, 0.055, 0, 0.06]]
  const crossSection = [[-1, 0], [-0.52, 0.58], [-0.05, 1], [0.49, 0.66], [1, 0]]
  const rows = profile.map(([along, halfWidth, sweep, crest]) => crossSection.map(([side, rise]): Point => {
    const point = start.clone().addScaledVector(length, along)
      .addScaledVector(across, (side * halfWidth + sweep) * width)
      .addScaledVector(normal, (crest * rise - 0.09 * Math.abs(side)) * width)
    return [point.x, point.y, point.z]
  }))
  s.ribbon(parent, color, rows, finish, width * 0.56)
}

function scute(s: Sculpt, parent: Group, color: number, at: Point, size: Point, rotation: Point): void {
  const plate = s.group(parent, at, rotation)
  const profile = [[0.79, 0.61, -0.24], [0.38, 1, 0.27], [-0.25, 0.88, 0.68], [-0.94, 0.11, 0.39]]
  s.ribbon(plate, color, profile.map(([along, width, rise]) => [-1, 0, 1].map((across): Point => [
    size[0] * across * width,
    size[1] * (along + Math.abs(across) * 0.11),
    size[2] * (rise - Math.abs(across) * 0.53),
  ])), 'matte', size[2] * 0.47)
}

function paw(s: Sculpt, parent: Group, at: Point, size: number, fur: number, nail: number): void {
  const [x, y, z] = at
  s.ellipsoid(parent, fur, at, [size, size * 0.62, size * 1.22])
  for (const toe of [-1, 0, 1]) {
    const toeX = x + toe * size * 0.56
    const toeZ = z + size * (1 - Math.abs(toe) * 0.17)
    s.ellipsoid(parent, fur, [toeX, y - size * 0.14, toeZ], [size * 0.39, size * 0.46, size * 0.55])
    s.tube(parent, nail, [
      [toeX, y - size * 0.09, toeZ + size * 0.30],
      [toeX, y - size * 0.17, toeZ + size * 0.55],
      [toeX, y - size * 0.40, toeZ + size * 0.78],
    ], [size * 0.20, size * 0.13, 0.004])
  }
}

function pawLeg(
  s: Sculpt, side: number, hip: Point, foot: Point, girth: number, coat: number, toes: number, bend: number, nail = ivory,
): Group {
  const leg = s.joint(s.root, 'leg', hip, side)
  const end = offset(foot, hip)
  const [x, y, z] = end
  s.ellipsoid(leg, coat, [x * 0.28, y * 0.23, z * 0.23 + bend * 0.39], [girth, girth - y * 0.15, girth * 1.15], [bend, 0, -side * 0.14])
  s.tube(leg, coat, [[0, 0, 0], [x * 0.45, y * 0.50, z * 0.50 + bend], [x * 0.86, y * 0.81, z - bend * 0.40], end],
    [girth * 0.86, girth * 0.74, girth * 0.54, girth * 0.53])
  paw(s, leg, end, girth * 0.88, toes, nail)
  return leg
}

function tigerStripes(s: Sculpt, center: Point, radii: Point, locations: readonly number[], stripe: number): void {
  for (const [index, location] of locations.entries()) {
    const profile = [[-1.34, 0.006], [-0.91, 0.035], [-0.46, 0.057], [0, 0.041], [0.48, 0.052], [0.90, 0.027], [1.39, 0.005]]
    const rows = profile.map(([angle, width]) => {
      // Leave room for both edges of the stripe before projecting it onto the hide.
      const limit = radii[2] * 0.97 - width
      const sweep = location + Math.abs(angle) ** 1.35 * (index % 2 ? 0.132 : -0.118) + angle * 0.015
      const middle = Math.max(-limit, Math.min(limit, sweep))
      return [-1, 0, 1].map((edge): Point => {
        const z = middle + width * edge
        const ring = Math.sqrt(1 - (z / radii[2]) ** 2)
        return [center[0] + Math.sin(angle) * (radii[0] * ring + 0.013), center[1] + Math.cos(angle) * (radii[1] * ring + 0.013), center[2] + z]
      })
    })
    s.ribbon(s.root, stripe, rows, 'matte', 0.011)
  }
}

function tigerTail(s: Sculpt, tail: Group, path: readonly Point[], radii: readonly number[], coat: number, stripe: number): void {
  s.tube(tail, coat, path, radii)
  for (let i = 1; i < path.length - 1; i += 2) {
    const direction = offset(path[i + 1], path[i - 1])
    const tilt: Point = [Math.atan2(direction[2], direction[1]), 0, -Math.asin(direction[0] / Math.hypot(...direction))]
    const radius = radii[i] + 0.012
    s.disc(tail, stripe, path[i], [radius, radius, radius * 0.79], tilt)
  }
  s.ellipsoid(tail, stripe, path[path.length - 1], [0.064, 0.074, 0.10])
}

type CoatSection = readonly [axis: number, x: number, center: number, halfWidth: number, halfDepth: number]
type CoatSurface = (axis: number, angle: number, lift?: number) => Point

function sculptCoat(s: Sculpt, parent: Group, color: number, sections: readonly CoatSection[], vertical = false): CoatSurface {
  const profile = new CubicInterpolant(Float32Array.from(sections.map(([axis]) => axis)),
    Float32Array.from(sections.flatMap(([, x, center, width, depth]) => [x, center, width, depth])), 4)
  const surface: CoatSurface = (axis, angle, lift = 0) => {
    const [x, center, width, depth] = profile.evaluate(axis)
    const across = x + Math.sin(angle) * (width + lift)
    const along = center + Math.cos(angle) * (depth + lift)
    return vertical ? [across, axis, along] : [across, along, axis]
  }
  const axes = sections.flatMap(([axis], index) => {
    if (index === sections.length - 1) return [axis]
    const step = (sections[index + 1][0] - axis) / 3
    return [axis, axis + step, axis + step * 2]
  })
  s.ribbon(parent, color, axes.map(axis => Array.from({ length: 33 }, (_, i) =>
    surface(axis, (i / 16 - 1) * Math.PI))), 'hide', 0.012)
  return surface
}

function coatStripe(s: Sculpt, parent: Group, surface: CoatSurface, color: number,
  axis: number, angle: number, reach: number, width: number, sweep: number, lean = 0): void {
  const rows = Array.from({ length: 25 }, (_, i) => {
    const t = i / 12 - 1
    const arc = Math.abs(t)
    const halfWidth = width * (0.045 + 0.955 * (1 - arc ** 1.45)) * (0.9 - 0.1 * Math.cos(t * 11))
    const center = axis + sweep * (arc ** 1.3 - 0.21 * Math.sin(arc * Math.PI * 2)) + t * lean
    return [-1, -0.5, 0, 0.5, 1].map(edge => surface(center + edge * halfWidth, angle + t * reach, 0.012))
  })
  s.ribbon(parent, color, rows, 'hide', 0.009)
}

function alleycatLeg(s: Sculpt, side: number, hip: Point, foot: Point, coat: number, pale: number, stripe: number, rear: boolean): void {
  const leg = s.joint(s.root, 'leg', hip, side)
  const [x, y, z] = offset(foot, hip)
  const ankle: CoatSection = [y + 0.072, x, z, 0.095, 0.106]
  const sections: readonly CoatSection[] = rear ? [
    [y + 0.015, x, z, 0.081, 0.086], ankle,
    [y * 0.72, x * 0.80, z - 0.14, 0.115, 0.116],
    [y * 0.45, x * 0.54, z + 0.126, 0.154, 0.182],
    [y * 0.18, side * 0.028, z * 0.12 + 0.089, 0.226, 0.270],
    [0.10, -side * 0.033, 0.048, 0.201, 0.232],
    [0.27, -side * 0.10, -0.013, 0.034, 0.064],
  ] : [
    [y + 0.015, x, z, 0.082, 0.084], ankle,
    [y * 0.73, x * 0.91, z * 0.72, 0.109, 0.124],
    [y * 0.52, x * 0.79, z * 0.43 - 0.075, 0.142, 0.153],
    [y * 0.25, side * 0.043, z * 0.20 - 0.063, 0.189, 0.201],
    [0.003, side * 0.016, -0.036, 0.227, 0.247],
    [0.17, -side * 0.039, -0.065, 0.187, 0.218],
    [0.31, -side * 0.14, -0.073, 0.032, 0.063],
  ]
  const surface = sculptCoat(s, leg, coat, sections, true)
  coatStripe(s, leg, surface, stripe, y * (rear ? 0.19 : 0.24), side * 0.85, 1.40, 0.045, -0.079, side * 0.037)
  coatStripe(s, leg, surface, stripe, y * 0.49, side * 0.76, 1.47, 0.037, 0.067, -side * 0.027)

  const pawColor = rear ? coat : pale
  s.ellipsoid(leg, pawColor, [x, y - 0.006, z + 0.057], [rear ? 0.178 : 0.188, 0.102, 0.198], undefined, 'hide')
  for (const toe of [-1, 0, 1]) {
    const front = z + 0.193 - Math.abs(toe) * 0.029
    s.ellipsoid(leg, pawColor, [x + toe * 0.103, y - 0.028, front], [0.065, 0.067, 0.082],
      [0.16, toe * 0.16, 0], 'hide')
  }
}

function alleycatTail(s: Sculpt, tail: Group, coat: number, stripe: number): void {
  const path: readonly Point[] = [[0, 0, 0], [0.068, 0.036, -0.240], [0.177, 0.149, -0.447], [0.33, 0.357, -0.563],
    [0.437, 0.594, -0.590], [0.513, 0.757, -0.540], [0.561, 0.819, -0.427], [0.581, 0.885, -0.357]]
  const curve = new CatmullRomCurve3(path.map(point => new Vector3(...point)))
  const radii = new CubicInterpolant(Float32Array.from(path, (_, i) => i / (path.length - 1)),
    new Float32Array([0.126, 0.111, 0.094, 0.080, 0.072, 0.066, 0.059, 0.005]), 1)
  const lateral = new Vector3(1, 0, 0)
  const ring = (t: number, lift: number): Point[] => {
    const center = curve.getPoint(t)
    const tangent = curve.getTangent(t)
    const up = tangent.clone().cross(lateral).normalize()
    const across = up.clone().cross(tangent)
    const r = radii.evaluate(t)[0] + lift
    return Array.from({ length: 25 }, (_, i): Point => {
      const angle = i * Math.PI / 12
      const point = center.clone().addScaledVector(across, Math.cos(angle) * r).addScaledVector(up, Math.sin(angle) * r)
      return [point.x, point.y, point.z]
    })
  }
  s.ribbon(tail, coat, Array.from({ length: 36 }, (_, i) => ring(i / 35, 0)), 'hide', 0.010)
  for (const [start, end] of [[0.158, 0.218], [0.324, 0.381], [0.478, 0.532], [0.623, 0.677], [0.755, 0.807], [0.89, 1]]) {
    s.ribbon(tail, stripe, Array.from({ length: 7 }, (_, i) => ring(start + (end - start) * i / 6, 0.007)), 'hide', 0.008)
  }
}

function tigerFace(s: Sculpt, head: Group, coat: number, light: number, stripe: number): void {
  const skull = sculptCoat(s, head, coat, [
    [-0.274, 0, 0.057, 0.055, 0.084], [-0.184, 0, 0.054, 0.250, 0.220],
    [-0.026, 0, 0.060, 0.359, 0.278], [0.129, 0, 0.057, 0.351, 0.263],
    [0.259, 0, 0.056, 0.293, 0.215], [0.351, 0, 0.020, 0.228, 0.156],
    [0.454, 0, -0.023, 0.163, 0.106], [0.532, 0, -0.048, 0.068, 0.065],
    [0.554, 0, -0.053, 0.016, 0.021],
  ])
  coatStripe(s, head, skull, stripe, 0.045, -0.02, 1.32, 0.027, -0.093)
  coatStripe(s, head, skull, stripe, 0.169, 0.05, 1.41, 0.033, -0.12)
  coatStripe(s, head, skull, stripe, 0.269, -0.04, 0.91, 0.024, -0.086)

  s.ellipsoid(head, 0xc58f61, [0, -0.161, 0.273], [0.233, 0.090, 0.222], [-0.09, 0, 0], 'hide')
  s.ellipsoid(head, light, [0, -0.169, 0.381], [0.158, 0.071, 0.137], [-0.09, 0, 0], 'hide')
  s.ribbon(head, 0x543038, [[0.041, 0.103, 0.526, 0.553], [0.009, 0.124, 0.530, 0.572],
    [-0.041, 0.084, 0.540, 0.574], [-0.078, 0.027, 0.544, 0.558]].map(([y, width, edge, bridge]) =>
    [-1, -0.53, 0, 0.53, 1].map((x): Point => [x * width, y - Math.abs(x) * 0.014, bridge + (edge - bridge) * x * x])), 'hide', 0.033)

  for (const side of sides) {
    s.ellipsoid(head, light, [side * 0.103, -0.078, 0.395], [0.147, 0.090, 0.154], [0.04, side * 0.14, side * -0.13], 'hide')
    s.ribbon(head, 0x563633, [
      [[0, -0.065, 0.555], [0, -0.126, 0.539]],
      [[side * 0.074, -0.143, 0.531], [side * 0.074, -0.156, 0.526]],
      [[side * 0.157, -0.149, 0.499], [side * 0.154, -0.169, 0.495]],
      [[side * 0.224, -0.131, 0.423], [side * 0.222, -0.154, 0.426]],
      [[side * 0.250, -0.112, 0.331], [side * 0.248, -0.126, 0.334]],
    ], 'hide', 0.018)
    s.ellipsoid(head, 0x311f27, [side * 0.071, -0.022, 0.568], [0.035, 0.016, 0.010], [0, side * 0.37, side * 0.30])
    s.tube(head, ivory, [[side * 0.173, -0.124, 0.468], [side * 0.177, -0.165, 0.467],
      [side * 0.162, -0.194, 0.447]], [0.032, 0.021, 0.003], 'hide')

    const ear = s.group(head, [side * 0.264, 0.301, 0.017], [0.11, side * 0.28, -side * 0.28])
    s.ellipsoid(ear, 0x754731, [0, 0.014, 0], [0.138, 0.151, 0.080], undefined, 'hide')
    s.ribbon(ear, 0xb47958, [[0.124, 0.034, 0.052], [0.093, 0.069, 0.070], [0.035, 0.090, 0.083],
      [-0.025, 0.074, 0.082], [-0.074, 0.039, 0.068]].map(([y, width, rim]) =>
      [-1, -0.5, 0, 0.5, 1].map((x): Point => [x * width, y - x * x * 0.012, rim - (1 - x * x) * 0.013])), 'hide', 0.019)

    furLock(s, head, 0xd59557, [side * 0.246, 0.092, 0.208], [side * 0.447, -0.091, 0.046],
      0.131, [side * 0.55, 0.08, 0.84], 'hide')
    furLock(s, head, light, [side * 0.209, -0.051, 0.291], [side * 0.401, -0.204, 0.127],
      0.115, [side * 0.48, -0.09, 0.86], 'hide')
    coatStripe(s, head, skull, stripe, 0.207, side * 1.63, 0.51, 0.032, -0.031, -side * 0.025)

    const orbit = s.group(head, [side * 0.179, 0.107, 0.338], [-0.14, side * 0.48, side * 0.16])
    s.ellipsoid(orbit, 0x392923, [0, 0, 0.017], [0.094, 0.055, 0.042])
    s.ellipsoid(orbit, 0xe3b75e, [0, -0.005, 0.049], [0.067, 0.037, 0.019])
    s.ellipsoid(orbit, ink, [-side * 0.008, -0.006, 0.065], [0.024, 0.028, 0.009])
    s.ellipsoid(orbit, 0xf8e8ba, [-side * 0.019, 0.009, 0.072], [0.009, 0.008, 0.004])
    const lidSamples = [-1, -0.58, 0, 0.58, 1]
    s.ribbon(orbit, 0xc4844a, [1, 0.52, 0].map(row => lidSamples.map((u): Point => {
      const arc = 1 - u * u
      return [u * 0.110, 0.014 + side * u * 0.022 + arc * 0.022 + row * (0.037 + arc * 0.027),
        0.010 + arc * 0.057 - row * 0.031]
    })), 'hide', 0.026)
    s.ribbon(orbit, 0xdfb477, [0, 1].map(row => lidSamples.map((u): Point => {
      const arc = 1 - u * u
      return [u * 0.100, -0.020 + side * u * 0.015 - arc * (0.023 + row * 0.022),
        0.009 + arc * (0.046 - row * 0.031)]
    })), 'hide', 0.020)
  }
}

function catMuzzle(s: Sculpt, head: Group, light: number, width: number, noseColor: number): void {
  s.ellipsoid(head, 0x59303a, [0, -0.135, 0.336], [width * 0.90, 0.085, 0.17])
  s.ellipsoid(head, light, [0, -0.168, 0.348], [width * 0.72, 0.063, 0.165])
  for (const side of sides) {
    s.ellipsoid(head, light, [side * width * 0.48, -0.075, 0.365], [width * 0.57, 0.103, 0.16])
    for (let i = 0; i < 3; i++) {
      s.facet(head, 0x653c38, [side * (width * 0.36 + i * 0.040), -0.072 + i * 0.018, 0.519 - i * 0.014], [0.014, 0.011, 0.008], [0, side * 0.44, 0.28])
    }
    for (const [height, reach] of [[-0.075, 0.139], [-0.115, 0.10]]) {
      s.tube(head, light, [[side * width * 0.58, height, 0.506], [side * (width + 0.037), height - 0.006, 0.457], [side * (width + reach), height - 0.038, 0.407]], [0.010, 0.008, 0.003])
    }
  }
  s.tube(head, 0x59303a, [[0, -0.05, 0.535], [0, -0.108, 0.523], [0, -0.133, 0.508]], [0.018, 0.013, 0.006])
  s.ellipsoid(head, noseColor, [0, -0.018, 0.50], [width * 0.46, 0.056, 0.060])
}

function ratFace(s: Sculpt, head: Group, coat: number, mask: number, ear: number, iris: number): void {
  s.ellipsoid(head, coat, [0, 0.015, 0.06], [0.271, 0.248, 0.325], [-0.19, 0, 0])
  s.ellipsoid(head, mask, [0, -0.087, 0.325], [0.158, 0.120, 0.255], [0.32, 0, 0])
  s.ellipsoid(head, 0xae5c69, [0, -0.078, 0.553], [0.081, 0.061, 0.057])
  for (const side of sides) {
    const pinna = s.group(head, [side * 0.22, 0.278, 0.008], [0.20, side * 0.32, -side * 0.43])
    s.ellipsoid(pinna, coat, [0, 0, 0], [0.163, 0.239, 0.068])
    s.ribbon(pinna, ear, [
      [[-0.046, 0.17, 0.047], [0, 0.192, 0.047], [0.049, 0.169, 0.046]],
      [[-0.105, 0.095, 0.062], [0, 0.112, 0.067], [0.109, 0.096, 0.060]],
      [[-0.111, 0.009, 0.068], [-side * 0.021, 0.007, 0.073], [0.114, 0.011, 0.066]],
      [[-0.074, -0.100, 0.061], [-side * 0.022, -0.089, 0.085], [0.071, -0.10, 0.06]],
      [[-0.031, -0.143, 0.049], [-side * 0.026, -0.151, 0.069], [0.028, -0.143, 0.053]],
    ], 'matte', 0.016)
    furLock(s, pinna, mask, [-side * 0.044, -0.15, 0.066], [side * 0.033, -0.021, 0.071], 0.044)
    eye(s, head, [side * 0.204, 0.059, 0.272], 0.068, iris, side * 0.66)
    s.bevel(head, ivory, [side * 0.038, -0.181, 0.481], [0.062, 0.093, 0.051], [0.27, 0, side * 0.09])
    for (let i = 0; i < 2; i++) {
      s.tube(head, mask, [[side * 0.102, -0.102, 0.505], [side * 0.245, -0.109 + i * 0.035, 0.469], [side * 0.372, -0.144 + i * 0.084, 0.396]], [0.016, 0.011, 0.004])
    }
  }
}

function hyenaMuzzle(s: Sculpt, head: Group, muzzle: number): void {
  s.ellipsoid(head, muzzle, [0, -0.079, 0.335], [0.229, 0.151, 0.276], [-0.09, 0, 0])
  s.ellipsoid(head, 0x2c2228, [0, -0.174, 0.374], [0.201, 0.062, 0.208])
  const jaw = s.joint(head, 'jaw', [0, -0.154, 0.10])
  s.ellipsoid(jaw, muzzle, [0, -0.080, 0.226], [0.171, 0.075, 0.210])
  s.ellipsoid(head, ink, [0, -0.015, 0.568], [0.139, 0.075, 0.056])
  for (const side of sides) {
    s.tube(head, ivory, [[side * 0.155, -0.132, 0.465], [side * 0.162, -0.177, 0.470], [side * 0.156, -0.220, 0.455]], [0.034, 0.025, 0.005])
  }
}

function spiderLegs(
  s: Sculpt, legs: readonly (readonly [Point, Point, Point])[], shell: number, shin: number, bands: number, width: number,
): void {
  for (const side of sides) {
    for (const [hipAt, kneeAt, footAt] of legs) {
      const hip: Point = [side * hipAt[0], hipAt[1], hipAt[2]]
      const knee: Point = [side * kneeAt[0], kneeAt[1], kneeAt[2]]
      const foot: Point = [side * footAt[0], footAt[1], footAt[2]]
      const leg = s.joint(s.root, 'leg', hip, side)
      const [x, y, z] = offset(knee, hip)
      s.ellipsoid(leg, shin, [0, 0, 0], [width * 1.22, width, width * 1.21])
      s.tube(leg, shell, [[0, 0, 0], [x * 0.43, y * 0.73, z * 0.42], [x * 0.78, y * 0.98, z * 0.76], [x, y, z]],
        [width * 1.14, width, width * 0.83, width * 0.63])
      const lower = s.joint(leg, 'leg', [x, y, z], side)
      const [fx, fy, fz] = offset(foot, knee)
      s.ellipsoid(lower, bands, [0, 0, 0], [width * 0.84, width * 0.72, width * 0.87])
      s.tube(lower, shin, [[0, 0, 0], [fx * 0.26, fy * 0.36, fz * 0.29], [fx * 0.54, fy * 0.72, fz * 0.68], [fx, fy, fz]],
        [width * 0.69, width * 0.58, width * 0.41, 0.013])
      scute(s, lower, shell, [fx * 0.32 + side * width * 0.51, fy * 0.39, fz * 0.34 + width * 0.29],
        [width * 0.68, -fy * 0.20, width * 0.64], [0.19, side * 0.84, side * 0.18])
    }
  }
}

export const beasts: Record<string, Blueprint> = {
  // Ghastcoiler
  BGS_008: {
    height: 1.94, span: 1.94, motion: 'slither',
    build(s) {
      const skin = 0x214d50
      const plates = 0x37857a
      const belly = 0xc3b881
      const coil: Point[] = []
      const girth: number[] = []
      for (let i = 0; i <= 24; i++) {
        const turn = i / 24
        const angle = -Math.PI / 2 + turn * Math.PI * 3.42
        coil.push([Math.cos(angle) * (0.79 - turn * 0.32), 0.09 + turn * 0.64, Math.sin(angle) * (0.86 - turn * 0.31) - 0.12])
        girth.push(0.063 + 0.21 * Math.min(1, turn * 3))
      }
      s.tube(s.root, skin, [...coil, [-0.50, 0.96, 0.16], [-0.28, 1.22, 0.34], [0.04, 1.46, 0.40], [0.13, 1.66, 0.52]],
        [...girth, 0.26, 0.225, 0.195, 0.175])
      for (let i = 3; i < coil.length; i++) {
        const [x, y, z] = coil[i]
        const yaw = Math.atan2(x, z + 0.12)
        const [dx, , dz] = offset(coil[Math.min(i + 1, coil.length - 1)], coil[i - 1])
        const radius = girth[i]
        scute(s, s.root, i % 2 ? 0x659f81 : 0x80b38c, [x, y + radius * 0.94, z],
          [radius * 0.40, 0.134, 0.066], [-Math.PI / 2, 0, Math.atan2(dx, dz)])
        scute(s, s.root, i % 2 ? plates : 0x4a9380,
          [x + Math.sin(yaw) * radius * 0.88, y + radius * 0.43, z + Math.cos(yaw) * radius * 0.88],
          [radius * 0.51, 0.111, 0.061], [-0.43, yaw, -0.84])
      }
      const throat: readonly Point[] = [[-0.45, 0.87, 0.45], [-0.39, 1.03, 0.51], [-0.27, 1.19, 0.55], [-0.09, 1.33, 0.57], [0.06, 1.47, 0.60]]
      for (const [i, position] of throat.entries()) {
        scute(s, s.root, i % 2 ? 0xd0c99c : belly, [position[0], position[1], position[2] + 0.034],
          [0.188 - i * 0.011, 0.107, 0.055], [0.19, 0.15, -0.43])
      }
      const head = s.joint(s.root, 'head', [0.13, 1.62, 0.48], 0, [0, -0.14, -0.06])
      s.ellipsoid(head, skin, [0, 0.077, 0.067], [0.305, 0.226, 0.306], [-0.16, 0, 0])
      s.ellipsoid(head, plates, [0, 0.064, 0.330], [0.228, 0.123, 0.250], [-0.12, 0, 0])
      s.relief(head, 0x9acc90, [[0, -0.10], [0.106, 0.06], [0, 0.147], [-0.106, 0.06]], 0.055, [0, 0.188, 0.284], [-0.58, 0, 0])
      const jaw = s.joint(head, 'jaw', [0, -0.065, 0.080])
      s.ellipsoid(jaw, 0x332b3a, [0, -0.063, 0.229], [0.194, 0.070, 0.238])
      s.ellipsoid(jaw, belly, [0, -0.099, 0.231], [0.195, 0.047, 0.211])
      for (const side of sides) {
        s.relief(head, 0x306861, [[0, -0.17], [side * 0.27, -0.19], [side * 0.42, 0.14], [side * 0.31, 0.31], [side * 0.10, 0.19]],
          0.075, [side * 0.153, 0.048, 0.012], [0.11, -side * 0.35, 0])
        for (let i = 0; i < 3; i++) {
          s.tube(head, plates, [[side * 0.23, -0.082, 0.105], [side * (0.35 + i * 0.043), 0.019 + i * 0.084, 0.076], [side * (0.48 - i * 0.029), 0.075 + i * 0.10, 0.143]], [0.039, 0.044, 0.009])
        }
        s.ellipsoid(head, 0x16333b, [side * 0.224, 0.104, 0.32], [0.102, 0.078, 0.119], [0, side * 0.37, side * 0.32])
        eye(s, head, [side * 0.235, 0.082, 0.399], 0.083, 0xd3ee62, side * 0.53, 'slit', true)
        s.ellipsoid(head, 0x193336, [side * 0.098, 0.103, 0.554], [0.039, 0.026, 0.032])
        s.tube(head, ivory, [[side * 0.145, 0.020, 0.484], [side * 0.150, -0.114, 0.514], [side * 0.124, -0.249, 0.468]], [0.053, 0.032, 0.005])
        s.tube(head, 0x70a983, [[side * 0.179, 0.211, 0.052], [side * 0.234, 0.313, 0.015], [side * 0.271, 0.373, -0.073]], [0.077, 0.048, 0.007])
      }
    },
  },

  // Goldrinn, the Great Wolf
  BGS_018: {
    height: 1.91, span: 2.02, motion: 'bound',
    build(s) {
      const coat = 0xa1b4c6
      const snow = 0xe1e7e7
      const shadow = 0x657b9c
      s.ellipsoid(s.root, coat, [0, 0.93, -0.18], [0.43, 0.405, 0.72], [-0.13, 0, 0])
      s.ellipsoid(s.root, shadow, [0, 0.84, -0.59], [0.356, 0.36, 0.36])
      s.ellipsoid(s.root, snow, [0, 1.10, 0.37], [0.47, 0.55, 0.438], [-0.28, 0, 0])
      for (const side of sides) {
        const fore = pawLeg(s, side, [side * 0.32, 1.06, 0.41], [side * 0.37, 0.116, 0.56 + side * 0.07], 0.213, coat, snow, -0.077, 0x566580)
        pawLeg(s, side, [side * 0.28, 0.88, -0.60], [side * 0.35, 0.104, -0.70 - side * 0.07], 0.19, shadow, coat, 0.19, 0x566580)
        furLock(s, fore, snow, [side * 0.14, -0.18, 0.039], [side * 0.201, -0.48, -0.14], 0.089, [side, 0, 0.37])
        for (let i = 0; i < 4; i++) {
          furLock(s, s.root, i < 2 ? snow : coat, [side * (0.27 + 0.035 * i), 1.45 - i * 0.15, 0.54 - i * 0.10],
            [side * (0.48 + i * 0.030), 1.24 - i * 0.152, 0.27 - i * 0.15], 0.160 - i * 0.013, [side * 0.78, 0.26, 0.61])
        }
        s.tube(s.root, 0x343d63, [[side * 0.43, 1.36, 0.33], [side * 0.42, 1.20, 0.611], [side * 0.23, 1.08, 0.761], [0, 1.05, 0.787]], [0.048, 0.051, 0.052, 0.057])
      }
      s.disc(s.root, brass, [0, 1.043, 0.815], [0.126, 0.126, 0.07], [Math.PI / 2, 0, 0], 'trim')
      s.facet(s.root, 0x79e0eb, [0, 1.053, 0.874], [0.077, 0.100, 0.044], undefined, 'glow')
      const tail = s.joint(s.root, 'tail', [0, 0.96, -0.73])
      s.tube(tail, shadow, [[0, 0, 0], [0.10, 0.13, -0.28], [0.31, 0.36, -0.61], [0.48, 0.54, -0.64]], [0.146, 0.166, 0.124, 0.019])
      furLock(s, tail, snow, [0.14, 0.22, -0.39], [0.53, 0.61, -0.71], 0.138, [0.25, 0.91, 0.27])
      furLock(s, tail, coat, [0.13, 0.08, -0.35], [0.49, 0.32, -0.69], 0.101, [0.17, -0.83, 0.54])
      const head = s.joint(s.root, 'head', [0, 1.43, 0.55])
      s.ellipsoid(head, coat, [0, 0.066, 0.047], [0.329, 0.274, 0.331])
      s.ellipsoid(head, shadow, [0, -0.052, 0.301], [0.23, 0.124, 0.270])
      s.ellipsoid(head, snow, [0, 0.000, 0.312], [0.211, 0.102, 0.246], [0.16, 0, 0])
      const jaw = s.joint(head, 'jaw', [0, -0.100, 0.142])
      s.ellipsoid(jaw, snow, [0, -0.048, 0.171], [0.166, 0.074, 0.217])
      s.ellipsoid(head, ink, [0, -0.024, 0.536], [0.131, 0.068, 0.073])
      s.facet(head, 0x83cdda, [0, 0.212, 0.309], [0.056, 0.092, 0.039], [-0.40, 0, 0], 'glow')
      for (const side of sides) {
        s.relief(head, snow, [[-0.143, -0.08], [0.140, -0.06], [side * 0.100, 0.293], [-side * 0.024, 0.222]], 0.119, [side * 0.211, 0.345, 0.001], [-0.18, side * 0.17, -side * 0.16])
        s.relief(head, 0x7e87a5, [[-0.083, -0.049], [0.079, -0.04], [side * 0.050, 0.186]], 0.053, [side * 0.221, 0.377, 0.070], [-0.18, side * 0.17, -side * 0.16])
        furLock(s, head, coat, [side * 0.218, -0.090, 0.133], [side * 0.401, -0.272, 0.028], 0.113)
        furLock(s, head, snow, [side * 0.210, 0.002, 0.245], [side * 0.448, -0.150, 0.108], 0.133)
        eye(s, head, [side * 0.191, 0.102, 0.333], 0.083, 0x82e9f1, side * 0.49, 'round', true)
        furLock(s, head, snow, [side * 0.09, 0.149, 0.353], [side * 0.308, 0.216, 0.221], 0.058)
        s.tube(head, ivory, [[side * 0.159, -0.067, 0.437], [side * 0.166, -0.138, 0.443], [side * 0.158, -0.186, 0.410]], [0.035, 0.025, 0.005])
      }
    },
  },

  // Mama Bear
  BGS_021: {
    height: 2.03, span: 1.79, motion: 'stride',
    build(s) {
      const coat = 0x835043
      const umber = 0x503439
      const honey = 0xc59260
      s.ellipsoid(s.root, umber, [0, 0.69, -0.02], [0.607, 0.55, 0.513], [-0.09, 0, 0])
      s.ellipsoid(s.root, coat, [0, 1.10, -0.09], [0.633, 0.666, 0.557], [-0.12, 0, 0])
      s.ellipsoid(s.root, honey, [0, 1.018, 0.317], [0.459, 0.511, 0.275], [-0.13, 0, 0])
      s.ellipsoid(s.root, coat, [0, 0.63, -0.553], [0.188, 0.173, 0.144])
      for (const side of sides) {
        pawLeg(s, side, [side * 0.36, 0.57, 0.003], [side * 0.40, 0.137, 0.22], 0.256, umber, coat, -0.04, 0x392830)
        const arm = s.joint(s.root, 'arm', [side * 0.48, 1.35, 0.08], side, [0, side * 0.08, side * 0.19])
        s.ellipsoid(arm, coat, [side * 0.087, -0.204, 0.053], [0.234, 0.388, 0.252], [-0.25, 0, side * 0.08])
        s.ellipsoid(arm, umber, [side * 0.135, -0.471, 0.203], [0.193, 0.244, 0.199], [-0.28, 0, 0])
        paw(s, arm, [side * 0.114, -0.608, 0.238], 0.191, coat, 0x48343a)
        for (let i = 0; i < 3; i++) {
          furLock(s, arm, i === 1 ? honey : coat, [side * (0.058 + i * 0.079), -0.14 - i * 0.026, 0.247],
            [side * (0.111 + i * 0.079), -0.45 + i * 0.056, 0.296], 0.088)
          furLock(s, s.root, i % 2 ? 0xdcab72 : honey, [side * (0.12 + i * 0.103), 1.39 - i * 0.026, 0.457],
            [side * (0.096 + i * 0.069), 1.10 + i * 0.036, 0.548], 0.104)
        }
        s.tube(s.root, 0x42664f, [[0, 1.245, 0.593], [side * 0.22, 1.34, 0.550], [side * 0.407, 1.475, 0.402], [side * 0.285, 1.574, 0.277]], 0.031)
      }
      s.relief(s.root, 0x699e60, [[0, -0.18], [-0.128, -0.048], [-0.112, 0.072], [0, 0.145], [0.111, 0.078], [0.122, -0.025]], 0.059, [0.056, 1.159, 0.631], [0, -0.18, -0.29])
      s.tube(s.root, brass, [[0.016, 1.255, 0.672], [0.072, 1.163, 0.673], [0.094, 1.039, 0.655]], [0.017, 0.014, 0.005], 'trim')
      for (const [x, y] of [[-0.122, 1.203], [-0.065, 1.274], [-0.019, 1.223]]) {
        s.ellipsoid(s.root, 0xb13b4d, [x, y, 0.624], [0.042, 0.047, 0.043])
      }
      const head = s.joint(s.root, 'head', [0, 1.606, 0.235], 0, [0.03, -0.12, -0.036])
      s.ellipsoid(head, coat, [0, 0.102, 0.042], [0.391, 0.317, 0.352])
      s.ellipsoid(head, umber, [0, -0.075, 0.270], [0.252, 0.155, 0.215])
      s.ellipsoid(head, honey, [0, -0.032, 0.352], [0.231, 0.134, 0.217], [-0.10, 0, 0])
      s.ellipsoid(head, ink, [0, 0.013, 0.543], [0.139, 0.079, 0.060])
      s.tube(head, 0x583b3f, [[-0.121, -0.119, 0.492], [0, -0.148, 0.518], [0.121, -0.119, 0.492]], [0.017, 0.022, 0.017])
      for (const side of sides) {
        s.ellipsoid(head, umber, [side * 0.283, 0.330, -0.009], [0.155, 0.168, 0.100], [0, side * 0.21, -side * 0.21])
        s.ellipsoid(head, 0xc1806c, [side * 0.288, 0.342, 0.065], [0.107, 0.111, 0.047], [0, side * 0.24, -side * 0.26])
        s.ellipsoid(head, 0xa46650, [side * 0.272, 0.011, 0.225], [0.146, 0.124, 0.132])
        eye(s, head, [side * 0.181, 0.121, 0.330], 0.066, 0xf3b464, side * 0.40)
        s.ellipsoid(head, honey, [side * 0.180, 0.177, 0.316], [0.104, 0.041, 0.051], [0, side * 0.34, side * 0.16])
      }
    },
  },

  // Gentle Megasaur
  BGS_031: {
    height: 1.85, span: 2.03, motion: 'stride',
    build(s) {
      const hide = 0x638066
      const ridge = 0xacc085
      const carapace = 0x384c3c
      const shellLip = 0xbb9858
      s.ellipsoid(s.root, hide, [0, 0.69, -0.17], [0.647, 0.442, 0.796])
      s.ellipsoid(s.root, 0xcfbc84, [0, 0.647, -0.11], [0.565, 0.318, 0.678])
      s.ellipsoid(s.root, carapace, [0, 1.038, -0.231], [0.901, 0.625, 0.971])
      s.ellipsoid(s.root, shellLip, [0, 0.989, -0.246], [0.924, 0.140, 0.988])
      for (const side of sides) {
        pawLeg(s, side, [side * 0.527, 0.73, 0.327], [side * 0.67, 0.120, 0.493], 0.231, hide, ridge, 0.10)
        pawLeg(s, side, [side * 0.515, 0.68, -0.64], [side * 0.653, 0.108, -0.656], 0.22, hide, ridge, -0.13)
        for (let i = 0; i < 4; i++) {
          const z = -0.98 + i * 0.463
          const x = (i === 0 || i === 3 ? 0.655 : 0.797) * side
          s.bevel(s.root, i % 2 ? 0xc0aa72 : 0x8d754a, [x, 1.080, z], [0.270, 0.173, 0.421], [0.15, side * (1.5 - i) * 0.24, side * -0.36])
        }
        for (let i = 0; i < 3; i++) {
          scute(s, s.root, i === 1 ? 0x8aa35f : 0x72945a, [side * 0.516, i === 1 ? 1.547 : 1.471, -0.739 + i * 0.487], [0.29, 0.27, 0.17],
            [-Math.PI / 2 + (i - 1) * 0.30, -side * 0.44, side * 0.12])
        }
      }
      for (let i = 0; i < 3; i++) {
        scute(s, s.root, i === 1 ? 0xc0c377 : 0xa2b367, [0, i === 1 ? 1.664 : 1.58, -0.758 + i * 0.50], [0.231, 0.281, 0.20],
          [-Math.PI / 2 + (i - 1) * 0.26, 0, 0])
      }
      const tail = s.joint(s.root, 'tail', [0, 0.59, -0.84])
      s.tube(tail, hide, [[0, 0, 0], [0.12, -0.14, -0.34], [0.28, -0.24, -0.50], [0.48, -0.26, -0.57]], [0.152, 0.126, 0.078, 0.012])
      s.tube(s.root, hide, [[0, 0.75, 0.35], [0, 0.88, 0.67], [0, 1.13, 0.87], [0, 1.24, 0.93]], [0.336, 0.277, 0.23, 0.238])
      s.ellipsoid(s.root, 0xc6c68e, [0, 0.937, 0.922], [0.214, 0.295, 0.142], [-0.36, 0, 0])
      const head = s.joint(s.root, 'head', [0, 1.24, 0.831])
      s.ellipsoid(head, hide, [0, 0.061, 0.101], [0.327, 0.263, 0.364], [-0.17, 0, 0])
      s.ellipsoid(head, 0xc2ac76, [0, -0.045, 0.346], [0.274, 0.143, 0.258], [-0.06, 0, 0])
      const jaw = s.joint(head, 'jaw', [0, -0.086, 0.13])
      s.ellipsoid(jaw, 0x77654a, [0, -0.061, 0.198], [0.242, 0.075, 0.235])
      s.ellipsoid(jaw, ridge, [0, -0.093, 0.173], [0.216, 0.064, 0.204])
      for (const side of sides) {
        s.ellipsoid(head, ridge, [side * 0.200, 0.106, 0.212], [0.14, 0.116, 0.158])
        eye(s, head, [side * 0.248, 0.092, 0.311], 0.077, 0xe3c760, side * 0.56)
        s.ellipsoid(head, 0x685b49, [side * 0.124, 0.018, 0.549], [0.042, 0.021, 0.028], [0.35, side * 0.22, 0])
        for (let i = 0; i < 3; i++) {
          s.ellipsoid(head, 0x8eaa78, [side * (0.084 + i * 0.057), 0.252 - i * 0.017, 0.079 - i * 0.076], [0.068, 0.051, 0.103], [0.22, 0, side * 0.23])
        }
      }
    },
  },

  // Rabid Saurolisk
  BGS_075: {
    height: 1.79, span: 1.93, motion: 'stalk',
    build(s) {
      const skin = 0x348477
      const dark = 0x235552
      const coral = 0xe1744f
      s.ellipsoid(s.root, dark, [0, 0.677, -0.29], [0.384, 0.339, 0.708], [-0.19, 0, 0])
      s.ellipsoid(s.root, skin, [0, 0.789, 0.032], [0.387, 0.374, 0.566], [-0.29, 0, 0])
      s.tube(s.root, skin, [[0, 0.72, 0.17], [-0.041, 0.91, 0.36], [-0.02, 1.22, 0.46], [0, 1.32, 0.58]], [0.277, 0.244, 0.186, 0.161])
      s.tube(s.root, 0xb6cc7a, [[0, 0.538, 0.20], [0, 0.742, 0.491], [0, 1.014, 0.627], [0, 1.209, 0.643]], [0.181, 0.163, 0.133, 0.084])
      for (const side of sides) {
        pawLeg(s, side, [side * 0.277, 0.751, 0.228], [side * 0.629, 0.087, 0.590 + side * 0.075], 0.162, skin, 0x7aab81, -0.134)
        pawLeg(s, side, [side * 0.306, 0.662, -0.61], [side * 0.567, 0.113, -0.558 - side * 0.095], 0.206, dark, skin, 0.143)
        for (let i = 0; i < 4; i++) {
          scute(s, s.root, i % 2 ? 0x80aa68 : 0x94b66c, [side * (0.332 + Math.sin(i) * 0.031), 0.894 - i * 0.038, 0.223 - i * 0.235],
            [0.137, 0.104, 0.088], [-0.26, side * 1.02, -side * 0.55])
          scute(s, s.root, 0x548b6c, [side * (0.364 + Math.sin(i) * 0.022), 0.748 - i * 0.029, 0.087 - i * 0.231],
            [0.105, 0.079, 0.072], [-0.13, side * 1.18, -side * 0.5])
        }
      }
      for (let i = 0; i < 5; i++) {
        s.tube(s.root, i % 2 ? 0xb34850 : coral, [[0, 1.092 - i * 0.045, 0.253 - i * 0.237], [0, 1.275 - i * 0.087, 0.194 - i * 0.212], [0, 1.345 - i * 0.105, 0.093 - i * 0.215]], [0.082 - i * 0.006, 0.050 - i * 0.005, 0.006])
      }
      const tail = s.joint(s.root, 'tail', [0, 0.657, -0.761])
      s.tube(tail, skin, [[0, 0, 0], [0.066, -0.1, -0.24], [0.294, -0.136, -0.49], [0.554, 0.029, -0.57], [0.716, 0.242, -0.427]], [0.205, 0.166, 0.106, 0.064, 0.007])
      s.tube(tail, coral, [[0.22, -0.032, -0.38], [0.445, -0.01, -0.532], [0.633, 0.112, -0.516]], [0.073, 0.063, 0.007])
      const head = s.joint(s.root, 'head', [0, 1.29, 0.491], 0, [0.13, 0.09, 0])
      s.ellipsoid(head, skin, [0, 0.004, 0.12], [0.271, 0.203, 0.321])
      s.bevel(head, skin, [0, -0.053, 0.345], [0.373, 0.195, 0.430], [-0.14, 0, 0])
      s.relief(head, coral, [[-0.32, -0.13], [-0.342, 0.23], [-0.217, 0.426], [-0.111, 0.273], [0.012, 0.542], [0.155, 0.188], [0.24, -0.05]],
        0.083, [0, 0.071, 0.079], [0, -Math.PI / 2, 0])
      const jaw = s.joint(head, 'jaw', [0, -0.132, 0.119], 0, [0.15, 0, 0])
      s.ellipsoid(jaw, 0x552742, [0, -0.038, 0.228], [0.169, 0.069, 0.246])
      s.ellipsoid(jaw, 0xa5b879, [0, -0.072, 0.227], [0.183, 0.041, 0.235])
      s.tube(jaw, 0xdd7292, [[0, -0.01, 0.353], [0.008, -0.03, 0.461], [0.085, -0.069, 0.563]], [0.041, 0.034, 0.012])
      for (const side of sides) {
        s.ellipsoid(head, 0xacc267, [side * 0.192, 0.115, 0.21], [0.124, 0.087, 0.155], [0, side * 0.32, side * 0.29])
        eye(s, head, [side * 0.219, 0.049, 0.286], 0.086, 0xfabe56, side * 0.69, 'slit', true)
        s.ellipsoid(head, dark, [side * 0.121, 0.019, 0.532], [0.043, 0.032, 0.028])
        for (let i = 0; i < 3; i++) {
          s.tube(head, ivory, [[side * 0.16, -0.097, 0.48 - i * 0.089], [side * 0.181, -0.163, 0.483 - i * 0.089], [side * 0.174, -0.210 + i * 0.017, 0.457 - i * 0.089]], [0.037 - i * 0.005, 0.026 - i * 0.005, 0.005])
        }
      }
    },
  },

  // Alleycat
  CFM_315: {
    height: 1.79, span: 1.95, motion: 'prowl',
    build(s) {
      const coat = 0xcb7c3e
      const dark = 0x453033
      const light = 0xe9c898
      const torso = sculptCoat(s, s.root, coat, [
        [-0.979, 0, 0.929, 0.053, 0.083], [-0.860, 0, 0.916, 0.226, 0.248],
        [-0.664, 0, 0.901, 0.373, 0.353], [-0.442, 0, 0.926, 0.327, 0.325],
        [-0.220, 0, 0.954, 0.363, 0.369], [0.039, 0, 0.979, 0.434, 0.436],
        [0.292, 0, 1.037, 0.440, 0.489], [0.521, 0, 1.101, 0.371, 0.407],
        [0.677, 0, 1.255, 0.281, 0.289], [0.751, 0, 1.326, 0.177, 0.178],
        [0.797, 0, 1.352, 0.087, 0.102],
      ])
      const underside = [[-0.889, 0.04], [-0.717, 0.27], [-0.560, 0.46], [-0.447, 0.49], [-0.340, 0.53],
        [-0.200, 0.56], [-0.05, 0.59], [0.10, 0.66], [0.229, 0.73], [0.338, 0.76], [0.443, 0.75],
        [0.541, 0.66], [0.611, 0.59], [0.677, 0.48], [0.738, 0.29], [0.774, 0.05]]
      s.ribbon(s.root, 0xd7ac7b, underside.map(([z, width], i) =>
        Array.from({ length: 17 }, (_, j) => torso(z, Math.PI + (j / 8 - 1) * width, 0.014 + 0.003 * Math.cos(i * 2)))),
      'hide', 0.012)
      coatStripe(s, s.root, torso, dark, -0.707, -0.03, 1.56, 0.058, 0.120, 0.020)
      coatStripe(s, s.root, torso, dark, -0.418, 0.04, 1.92, 0.069, -0.135, 0.029)
      coatStripe(s, s.root, torso, dark, -0.111, -0.03, 1.88, 0.071, -0.102, -0.025)
      coatStripe(s, s.root, torso, dark, 0.177, 0.05, 1.58, 0.065, -0.112)
      coatStripe(s, s.root, torso, dark, 0.407, 0.07, 1.25, 0.044, 0.102, 0.016)
      for (const side of sides) {
        alleycatLeg(s, side, [side * 0.324, 1.039, 0.383], [side * 0.384, 0.110, 0.579 + side * 0.113], coat, light, dark, false)
        alleycatLeg(s, side, [side * 0.303, 0.89, -0.650], [side * 0.365, 0.104, -0.658 - side * 0.08], coat, light, dark, true)
        furLock(s, s.root, 0xe0a971, [side * 0.160, 1.284, 0.684], [side * 0.267, 0.907, 0.665], 0.129,
          [side * 0.40, 0, 0.91], 'hide')
      }
      const tail = s.joint(s.root, 'tail', [0, 0.97, -0.835])
      alleycatTail(s, tail, coat, dark)
      const head = s.joint(s.root, 'head', [0, 1.387, 0.563], 0, [0.03, -0.12, 0])
      tigerFace(s, head, coat, light, dark)
      s.torus(head, brass, [0.354, 0.279, 0.058], 0.071, 0.017, [0, Math.PI * 0.40, -0.21], 'trim')
    },
  },

  // Tabbycat
  CFM_315t: {
    height: 1.39, span: 1.63, motion: 'bound',
    build(s) {
      const coat = 0xdfa35a
      const pale = 0xffe5b6
      const stripe = 0x7e443d
      const ribs: Point = [0, 0.815, -0.232]
      const ribSize: Point = [0.337, 0.341, 0.602]
      s.ellipsoid(s.root, coat, ribs, ribSize)
      s.ellipsoid(s.root, pale, [0, 0.716, -0.055], [0.268, 0.272, 0.491])
      s.ellipsoid(s.root, coat, [0, 0.963, 0.235], [0.286, 0.401, 0.343], [-0.45, 0, 0])
      tigerStripes(s, ribs, ribSize, [-0.409, -0.127, 0.128], stripe)
      for (const side of sides) {
        pawLeg(s, side, [side * 0.216, 0.887, 0.35], [side * 0.276, side === 1 ? 0.272 : 0.084, side === 1 ? 0.646 : 0.441], 0.150, coat, pale, -0.078)
        pawLeg(s, side, [side * 0.229, 0.773, -0.54], [side * 0.290, 0.091, -0.558 - side * 0.056], 0.174, coat, pale, 0.127)
      }
      const tail = s.joint(s.root, 'tail', [0, 0.841, -0.686])
      tigerTail(s, tail, [[0, 0, 0], [-0.111, 0.153, -0.195], [-0.185, 0.436, -0.297], [-0.152, 0.755, -0.319],
        [-0.012, 0.977, -0.299], [0.184, 1.022, -0.237], [0.279, 0.886, -0.209]], [0.104, 0.091, 0.081, 0.070, 0.067, 0.062, 0.054], coat, stripe)
      const head = s.joint(s.root, 'head', [0, 1.241, 0.428], 0, [-0.12, 0.19, -0.13])
      s.ellipsoid(head, coat, [0, 0.075, 0.074], [0.329, 0.278, 0.310])
      s.ellipsoid(head, pale, [0, -0.076, 0.195], [0.292, 0.146, 0.212])
      catMuzzle(s, head, pale, 0.189, 0xb05d66)
      for (const side of sides) {
        s.relief(head, coat, [[-0.137, -0.078], [0.14, -0.070], [side * 0.089, 0.245], [side * 0.006, 0.214]], 0.134, [side * 0.199, 0.323, 0.022], [0.11, side * 0.14, -side * 0.24])
        s.relief(head, 0xc67874, [[-0.095, -0.049], [0.097, -0.041], [side * 0.049, 0.148]], 0.048, [side * 0.215, 0.342, 0.096], [0.11, side * 0.14, -side * 0.24])
        eye(s, head, [side * 0.160, 0.089, 0.348], 0.101, 0xa7c77c, side * 0.47, 'slit')
        s.tube(head, stripe, [[side * 0.248, 0.242, 0.164], [side * 0.179, 0.239, 0.277], [side * 0.087, 0.184, 0.355]], [0.014, 0.032, 0.007])
        s.tube(head, stripe, [[side * 0.302, 0.096, 0.163], [side * 0.300, 0.047, 0.240], [side * 0.243, 0.012, 0.308]], [0.010, 0.026, 0.007])
      }
      s.torus(s.root, 0x337c76, [0, 1.135, 0.373], 0.226, 0.043, [Math.PI / 2 - 0.55, 0, 0])
      s.lathe(s.root, brass, [0, 0.979, 0.607], [[0.072, -0.06], [0.097, -0.041], [0.083, 0.014], [0.057, 0.063], [0.021, 0.081]], undefined, 'trim')
      s.ellipsoid(s.root, ink, [0, 0.930, 0.684], [0.042, 0.018, 0.011])
    },
  },

  // Rat Pack
  CFM_316: {
    height: 1.75, span: 1.96, motion: 'stalk',
    build(s) {
      const coat = 0x595a6b
      const muzzle = 0x9b8d97
      const ears = 0xb77588
      s.ellipsoid(s.root, 0x454454, [0.009, 0.662, -0.350], [0.421, 0.406, 0.642], [-0.33, 0, -0.11])
      s.ellipsoid(s.root, coat, [0, 0.924, 0.028], [0.384, 0.445, 0.488], [-0.43, 0, 0.08])
      s.ellipsoid(s.root, muzzle, [0.019, 0.817, 0.266], [0.267, 0.384, 0.296], [-0.40, 0, 0])
      for (const side of sides) {
        pawLeg(s, side, [side * 0.287, 0.612, -0.554], [side * 0.366, 0.097, -0.673], 0.17, coat, 0x9e6c81, 0.128)
        pawLeg(s, side, [side * 0.211, 0.927, 0.31], [side * 0.222, side > 0 ? 0.24 : 0.086, 0.609], 0.131, coat, 0xb37889, -0.116)
        furLock(s, s.root, 0x787789, [side * 0.156, 1.267, -0.099], [side * 0.337, 1.133, -0.452], 0.105, [side * 0.52, 1, 0.12])
        furLock(s, s.root, 0x696576, [side * 0.270, 1.157, -0.15], [side * 0.386, 0.962, -0.518], 0.115, [side, 0.47, 0.25])
      }
      const tail = s.joint(s.root, 'tail', [0.026, 0.552, -0.811])
      s.tube(tail, 0xa2687c, [[0, 0, 0], [-0.158, -0.124, -0.224], [-0.360, -0.183, -0.387],
        [-0.586, -0.113, -0.378], [-0.742, 0.052, -0.27], [-0.753, 0.188, -0.118]], [0.084, 0.071, 0.052, 0.037, 0.021, 0.006])
      s.ellipsoid(s.root, 0x3d4f40, [0.076, 1.276, -0.292], [0.190, 0.073, 0.258], [-0.20, 0, -0.21])
      for (const [x, y, z, r] of [[0.015, 1.325, -0.259, 0.070], [0.132, 1.327, -0.269, 0.094], [0.091, 1.273, -0.397, 0.074], [0.215, 1.273, -0.357, 0.053], [0.174, 1.220, -0.481, 0.048]]) {
        s.ellipsoid(s.root, 0x8fae62, [x, y, z], [r, r * 0.79, r * 0.91])
        s.ellipsoid(s.root, 0xd1df76, [x + r * 0.21, y + r * 0.68, z + r * 0.19], [r * 0.33, r * 0.26, r * 0.32], undefined, 'glow')
      }
      const head = s.joint(s.root, 'head', [0, 1.358, 0.422], 0, [-0.05, 0.13, -0.09])
      ratFace(s, head, coat, muzzle, ears, 0xe3706d)
      s.torus(head, brass, [-0.333, 0.274, 0.053], 0.051, 0.016, [0, -0.72, 0], 'trim')
      for (const [side, z, yaw, size] of [[-1, 0.329, -0.41, 0.52], [1, -0.387, 0.46, 0.57]]) {
        const runner = s.group(s.root, [side * 0.635, 0, z], [0, yaw, 0])
        runner.scale.setScalar(size)
        s.ellipsoid(runner, 0x6a6574, [0, 0.494, -0.130], [0.287, 0.289, 0.465])
        s.ellipsoid(runner, 0x9a929d, [0, 0.455, 0.121], [0.222, 0.242, 0.287])
        ratFace(s, s.group(runner, [0, 0.649, 0.301], [0.07, 0, side * -0.08]), 0x6a6574, 0xaa98a5, ears, 0xe26969)
        for (const legSide of sides) {
          s.tube(runner, 0x6a6574, [[legSide * 0.133, 0.410, 0.226], [legSide * 0.172, 0.227, 0.188], [legSide * 0.181, 0.097, 0.248]], [0.113, 0.081, 0.058])
          s.ellipsoid(runner, 0x6a6574, [legSide * 0.166, 0.249, -0.327], [0.133, 0.177, 0.167], [0.25, 0, legSide * 0.10])
          s.ellipsoid(runner, 0xa57587, [legSide * 0.181, 0.077, 0.302], [0.101, 0.069, 0.136])
          s.ellipsoid(runner, 0xa57587, [legSide * 0.191, 0.078, -0.289], [0.114, 0.069, 0.151])
        }
        s.tube(runner, 0xac778a, [[0, 0.426, -0.452], [side * 0.186, 0.181, -0.736], [side * 0.488, 0.119, -0.756], [side * 0.655, 0.230, -0.622]], [0.062, 0.047, 0.027, 0.007])
      }
    },
  },

  // Rat
  CFM_316t: {
    height: 1.29, span: 1.40, motion: 'bound',
    build(s) {
      const coat = 0x827488
      const pale = 0xc3a5aa
      s.ellipsoid(s.root, coat, [0, 0.646, -0.222], [0.342, 0.390, 0.563], [-0.25, 0, 0])
      s.ellipsoid(s.root, pale, [0, 0.709, 0.175], [0.260, 0.342, 0.278], [-0.18, 0, 0])
      for (const side of sides) {
        const arm = s.joint(s.root, 'arm', [side * 0.199, 0.814, 0.23], side)
        s.tube(arm, coat, [[0, 0, 0], [side * 0.064, -0.156, 0.093], [side * 0.029, -0.262, 0.249]], [0.119, 0.087, 0.068])
        paw(s, arm, [side * 0.02, -0.266, 0.271], 0.10, 0xbb8794, ivory)
        pawLeg(s, side, [side * 0.236, 0.553, -0.373], [side * 0.258, 0.096, -0.257], 0.178, coat, 0xbb8794, -0.096)
      }
      const tail = s.joint(s.root, 'tail', [0, 0.488, -0.650])
      s.tube(tail, 0xbe7e99, [[0, 0, 0], [0.214, -0.25, -0.247], [0.516, -0.35, -0.248], [0.723, -0.258, -0.049],
        [0.696, -0.019, 0.115], [0.562, 0.092, 0.173]], [0.081, 0.070, 0.053, 0.037, 0.023, 0.006])
      const head = s.joint(s.root, 'head', [0.008, 1.072, 0.333], 0, [-0.17, -0.21, 0.13])
      ratFace(s, head, coat, pale, 0xcf8b9e, 0xecb773)
      s.tube(head, 0xb897a0, [[-0.064, 0.226, 0.089], [0.016, 0.295, 0.208], [0.071, 0.203, 0.318]], [0.054, 0.074, 0.012])
      s.ellipsoid(s.root, 0xd0a578, [0.003, 0.551, 0.539], [0.133, 0.092, 0.071], [0.12, 0, -0.40])
      s.facet(s.root, 0xf2ca70, [0.019, 0.559, 0.589], [0.118, 0.086, 0.052], [0, 0, -0.40])
    },
  },

  // Scavenging Hyena
  EX1_531: {
    height: 1.83, span: 1.89, motion: 'stalk',
    build(s) {
      const coat = 0xb28755
      const rump = 0x8e623f
      const crest = 0x584036
      const muzzle = 0x514155
      s.ellipsoid(s.root, rump, [0, 0.767, -0.332], [0.353, 0.356, 0.667], [-0.30, 0, 0])
      s.ellipsoid(s.root, coat, [0, 1.074, 0.182], [0.426, 0.506, 0.596], [-0.44, 0, 0])
      s.ellipsoid(s.root, 0xd4ae73, [0, 1.060, 0.481], [0.321, 0.435, 0.353], [-0.40, 0, 0])
      for (let i = 0; i < 6; i++) {
        furLock(s, s.root, i % 2 ? 0x714d3c : crest, [0, 1.476 - i * 0.061, 0.445 - i * 0.191], [0.045, 1.69 - i * 0.085, 0.287 - i * 0.201], 0.139 - i * 0.011)
      }
      for (const side of sides) {
        const fore = pawLeg(s, side, [side * 0.313, 1.035, 0.352], [side * 0.362, 0.096, 0.507 + side * 0.110], 0.178, coat, 0x725342, -0.07)
        pawLeg(s, side, [side * 0.249, 0.699, -0.659], [side * 0.317, 0.084, -0.729], 0.159, rump, 0x725342, 0.147)
        furLock(s, fore, 0x7a533d, [side * 0.110, -0.148, 0.152], [side * 0.146, -0.449, 0.126], 0.097)
        for (const [x, y, z, size] of [[0.405, 1.244, 0.185, 0.080], [0.423, 1.075, 0.015, 0.101], [0.377, 1.259, -0.114, 0.071],
          [0.380, 0.947, -0.216, 0.067], [0.321, 1.062, -0.41, 0.085], [0.344, 0.902, -0.576, 0.075], [0.274, 0.978, -0.686, 0.052]]) {
          s.ellipsoid(s.root, crest, [side * x, y, z], [size, size * 0.65, 0.030], [0.16, side * 1.13, side * 0.21])
        }
      }
      const tail = s.joint(s.root, 'tail', [0, 0.805, -0.846])
      s.tube(tail, rump, [[0, 0, 0], [0.068, -0.098, -0.22], [0.183, -0.268, -0.354], [0.361, -0.383, -0.340]], [0.128, 0.105, 0.081, 0.027])
      furLock(s, tail, crest, [0.182, -0.253, -0.349], [0.438, -0.402, -0.335], 0.085)
      const head = s.joint(s.root, 'head', [0, 1.379, 0.531], 0, [0.13, -0.14, 0.06])
      s.ellipsoid(head, coat, [0, 0.061, 0.067], [0.328, 0.264, 0.322])
      s.ellipsoid(head, 0xc39b69, [0, 0.103, 0.263], [0.225, 0.174, 0.189])
      hyenaMuzzle(s, head, muzzle)
      for (const side of sides) {
        s.ellipsoid(head, crest, [side * 0.243, 0.319, -0.005], [0.127, 0.207, 0.080], [0.09, side * 0.15, -side * 0.31])
        s.ellipsoid(head, 0xb47570, [side * 0.253, 0.335, 0.063], [0.089, 0.151, 0.041], [0.09, side * 0.15, -side * 0.31])
        furLock(s, head, 0xd6ab71, [side * 0.234, -0.006, 0.188], [side * 0.374, -0.16, 0.068], 0.103)
        eye(s, head, [side * 0.205, 0.100, 0.314], 0.083, 0xf0ae49, side * 0.64)
        s.ellipsoid(head, 0xd1a475, [side * 0.184, 0.168, 0.315], [0.118, 0.051, 0.064], [0, side * 0.44, side * 0.36])
      }
      s.tube(s.root, 0x814b3e, [[-0.347, 1.207, 0.420], [-0.26, 1.030, 0.655], [0.06, 0.959, 0.800], [0.310, 1.099, 0.617]], 0.036)
      s.tube(s.root, ivory, [[-0.108, 1.022, 0.792], [-0.157, 0.859, 0.826], [-0.209, 0.731, 0.748]], [0.052, 0.070, 0.010])
      s.torus(s.root, brass, [-0.120, 0.995, 0.807], 0.052, 0.012, [Math.PI / 2 - 0.26, 0, -0.26], 'trim')
    },
  },

  // Savannah Highmane
  EX1_534: {
    height: 1.99, span: 2.02, motion: 'prowl',
    build(s) {
      const coat = 0xd49a52
      const pale = 0xffd99a
      const mane = 0x71382f
      const red = 0xab5440
      const gold = 0xd58243
      s.ellipsoid(s.root, coat, [0, 0.909, -0.375], [0.457, 0.402, 0.753], [-0.113, 0, 0])
      s.ellipsoid(s.root, 0xe8b16c, [0, 0.758, -0.069], [0.40, 0.295, 0.684])
      s.ellipsoid(s.root, mane, [0, 1.132, 0.327], [0.628, 0.633, 0.543], [-0.23, 0, 0])
      s.ellipsoid(s.root, 0x8a4938, [0, 1.413, 0.381], [0.598, 0.574, 0.490], [-0.22, 0, 0])
      for (let i = 0; i < 10; i++) {
        const angle = i * Math.PI / 5 + 0.14
        const x = Math.sin(angle)
        const y = Math.cos(angle)
        const sweptX = Math.sin(angle + 0.21)
        const maneTip: Point = [sweptX * (0.65 + (i % 3) * 0.025), 1.29 + y * 0.66, 0.46 - y * 0.15]
        const outward: Point = [x * 0.61, y * 0.53, 1]
        furLock(s, s.root, y > 0.35 ? red : mane, [x * 0.394, 1.41 + y * 0.39, 0.73], maneTip, 0.19, outward)
        furLock(s, s.root, y > 0.1 ? gold : red, [x * 0.267, 1.45 + y * 0.30, 0.8],
          [sweptX * 0.55, 1.34 + y * 0.55, 0.58 - y * 0.10], 0.133, outward)
      }
      for (const side of sides) {
        pawLeg(s, side, [side * 0.405, 1.044, 0.372], [side * 0.470, 0.115, 0.668 + side * 0.075], 0.214, coat, pale, -0.071)
        pawLeg(s, side, [side * 0.293, 0.849, -0.749], [side * 0.377, 0.114, -0.723 - side * 0.103], 0.204, 0xba7a42, coat, 0.164)
      }
      const tail = s.joint(s.root, 'tail', [0, 0.908, -0.936])
      s.tube(tail, coat, [[0, 0, 0], [0.188, -0.12, -0.221], [0.441, -0.147, -0.333], [0.694, -0.02, -0.258], [0.781, 0.216, -0.092]], [0.109, 0.095, 0.074, 0.059, 0.054])
      furLock(s, tail, red, [0.776, 0.172, -0.132], [0.759, 0.477, -0.100], 0.107)
      furLock(s, tail, mane, [0.789, 0.237, -0.122], [0.819, 0.445, -0.226], 0.084)
      const head = s.joint(s.root, 'head', [0, 1.489, 0.656], 0, [0, -0.09, 0.036])
      s.ellipsoid(head, coat, [0, 0.057, 0.065], [0.381, 0.298, 0.333])
      s.ellipsoid(head, 0xeeb36a, [0, 0.094, 0.196], [0.326, 0.245, 0.226])
      catMuzzle(s, head, pale, 0.249, 0x55363b)
      for (const side of sides) {
        s.ellipsoid(head, 0xa4653c, [side * 0.316, 0.285, -0.024], [0.142, 0.143, 0.093], [0.07, side * 0.17, side * -0.36])
        s.ellipsoid(head, 0xd38c68, [side * 0.331, 0.296, 0.043], [0.096, 0.096, 0.051], [0.07, side * 0.17, side * -0.36])
        eye(s, head, [side * 0.173, 0.117, 0.374], 0.084, 0xd7a34a, side * 0.45)
        s.ellipsoid(head, 0xf3bf75, [side * 0.161, 0.180, 0.363], [0.112, 0.060, 0.062], [0, side * 0.48, side * 0.34])
        furLock(s, head, pale, [side * 0.237, -0.025, 0.284], [side * 0.381, -0.173, 0.212], 0.103)
        s.tube(head, ivory, [[side * 0.181, -0.126, 0.464], [side * 0.184, -0.178, 0.458], [side * 0.163, -0.235, 0.437]], [0.041, 0.027, 0.005])
      }
      s.torus(head, brass, [-0.411, 0.225, 0.064], 0.083, 0.017, [0, -0.85, 0], 'trim')
    },
  },

  // Hyena
  EX1_534t: {
    height: 1.38, span: 1.60, motion: 'bound',
    build(s) {
      const coat = 0xb98c63
      const mane = 0x684b47
      s.ellipsoid(s.root, 0xa17960, [0, 0.647, -0.302], [0.298, 0.317, 0.578], [-0.20, 0, 0])
      s.ellipsoid(s.root, coat, [0, 0.825, 0.193], [0.347, 0.367, 0.461], [-0.35, 0, 0])
      s.ellipsoid(s.root, 0xd2ab85, [0, 0.799, 0.445], [0.296, 0.300, 0.251], [-0.24, 0, 0])
      for (let i = 0; i < 4; i++) {
        furLock(s, s.root, mane, [0, 1.119 - i * 0.041, 0.375 - i * 0.171], [-0.052, 1.329 - i * 0.058, 0.286 - i * 0.189], 0.127 - i * 0.014)
      }
      for (const side of sides) {
        pawLeg(s, side, [side * 0.254, 0.771, 0.307], [side * 0.329, 0.092, 0.561 - side * 0.153], 0.166, coat, 0xa3755e, -0.072)
        pawLeg(s, side, [side * 0.219, 0.628, -0.56], [side * 0.319, 0.091, -0.67 - side * 0.089], 0.162, coat, 0xa3755e, 0.105)
        for (const [x, y, z] of [[0.332, 0.940, 0.212], [0.324, 0.805, -0.018], [0.284, 0.873, -0.267], [0.286, 0.758, -0.433]]) {
          s.ellipsoid(s.root, 0x825944, [side * x, y, z], [0.059, 0.064, 0.029], [0, side * 1.27, 0.46])
        }
      }
      const tail = s.joint(s.root, 'tail', [0, 0.695, -0.72])
      s.tube(tail, 0x9e765c, [[0, 0, 0], [-0.17, -0.115, -0.249], [-0.341, -0.066, -0.359], [-0.463, 0.074, -0.30]], [0.118, 0.093, 0.078, 0.026])
      furLock(s, tail, mane, [-0.351, -0.078, -0.343], [-0.507, 0.113, -0.258], 0.088)
      const head = s.joint(s.root, 'head', [0, 1.032, 0.468], 0, [-0.05, 0.11, -0.14])
      s.ellipsoid(head, coat, [0, 0.067, 0.130], [0.325, 0.279, 0.333])
      hyenaMuzzle(s, head, 0x6e5159)
      s.tube(head, 0xca7881, [[0.049, -0.192, 0.482], [0.079, -0.219, 0.560], [0.091, -0.280, 0.582]], [0.083, 0.062, 0.030])
      for (const side of sides) {
        s.ellipsoid(head, mane, [side * 0.229, 0.325, 0.012], [0.143, 0.212, 0.087], [0.15, side * 0.21, -side * 0.39])
        s.ellipsoid(head, 0xcd907d, [side * 0.246, 0.345, 0.082], [0.107, 0.152, 0.044], [0.15, side * 0.21, -side * 0.39])
        eye(s, head, [side * 0.185, 0.112, 0.402], 0.091, 0xf7bd58, side * 0.47)
        s.ellipsoid(head, 0xd5a477, [side * 0.233, 0.013, 0.287], [0.120, 0.114, 0.120])
      }
    },
  },

  // The Beast
  EX1_577: {
    height: 2.05, span: 2.02, motion: 'stride',
    build(s) {
      const hide = 0x782f34
      const soot = 0x443039
      const scale = 0xb1533d
      const iron = 0x53546a
      const ember = 0xff9c37
      s.ellipsoid(s.root, soot, [0, 0.878, -0.377], [0.499, 0.470, 0.747], [-0.2, 0, 0])
      s.ellipsoid(s.root, hide, [0, 1.039, 0.309], [0.660, 0.593, 0.61], [-0.25, 0, 0])
      s.ellipsoid(s.root, 0x9e4637, [0, 0.948, 0.738], [0.467, 0.448, 0.273], [-0.30, 0, 0])
      for (const side of sides) {
        const fore = pawLeg(s, side, [side * 0.46, 1.005, 0.423], [side * 0.537, 0.128, 0.547 + side * 0.062], 0.261, hide, soot, -0.104)
        pawLeg(s, side, [side * 0.337, 0.824, -0.663], [side * 0.411, 0.114, -0.716], 0.209, soot, hide, 0.171)
        s.bevel(fore, iron, [side * 0.035, -0.554, 0.062], [0.385, 0.174, 0.428], [-0.11, 0, side * 0.12], 'metal')
        s.facet(fore, brass, [side * 0.064, -0.548, 0.299], [0.060, 0.060, 0.036], undefined, 'trim')
        s.bevel(s.root, iron, [side * 0.492, 1.299, 0.069], [0.325, 0.372, 0.676], [-0.17, -side * 0.23, -side * 0.47], 'metal')
        for (let i = 0; i < 3; i++) {
          const z = 0.289 - i * 0.254
          s.tube(s.root, 0xaca2a3, [[side * 0.56, 1.404 - i * 0.068, z], [side * 0.672, 1.543 - i * 0.094, z - 0.018], [side * 0.725, 1.606 - i * 0.102, z - 0.069]], [0.067, 0.043, 0.006], 'metal')
          s.facet(s.root, brass, [side * (0.671 - i * 0.018), 1.215 - i * 0.046, z], [0.038, 0.044, 0.042], undefined, 'trim')
        }
        s.tube(s.root, 0x3b2934, [[side * 0.378, 1.433, 0.195], [side * 0.521, 1.222, 0.648], [side * 0.353, 0.933, 0.889], [0, 0.824, 0.922]], [0.066, 0.072, 0.073, 0.068])
        s.ellipsoid(s.root, hide, [side * 0.316, 1.245, 0.517], [0.337, 0.386, 0.37], [0.22, side * 0.38, side * 0.22])
        const head = s.joint(s.root, 'head', [side * 0.364, 1.498 + side * 0.080, 0.564], side, [side * 0.085, side * 0.29, -side * 0.13])
        s.ellipsoid(head, hide, [0, 0.062, 0.056], [0.294, 0.266, 0.321])
        s.bevel(head, soot, [0, -0.020, 0.327], [0.440, 0.240, 0.450], [-0.10, 0, 0])
        s.ellipsoid(head, 0x2b202c, [0, 0.023, 0.538], [0.165, 0.071, 0.060])
        s.ellipsoid(head, 0x602b32, [0, -0.132, 0.373], [0.216, 0.085, 0.206])
        const jaw = s.joint(head, 'jaw', [0, -0.129, 0.095], side, [0.15, 0, 0])
        s.ellipsoid(jaw, soot, [0, -0.047, 0.222], [0.222, 0.119, 0.244])
        s.ellipsoid(jaw, 0xd75134, [0, 0.034, 0.248], [0.136, 0.035, 0.183], undefined, 'glow')
        s.facet(head, scale, [0, 0.267, 0.188], [0.137, 0.104, 0.106], [-0.29, 0, 0])
        for (const cheek of sides) {
          s.tube(head, 0x655262, [[cheek * 0.181, 0.214, -0.024], [cheek * 0.234, 0.363, -0.04], [cheek * 0.216, 0.511, -0.109]], [0.107, 0.074, 0.011])
          s.ellipsoid(head, scale, [cheek * 0.183, 0.184, 0.242], [0.132, 0.098, 0.140], [0, cheek * 0.39, cheek * 0.44])
          eye(s, head, [cheek * 0.194, 0.117, 0.342], 0.078, ember, cheek * 0.57, 'slit', true)
          s.ellipsoid(head, scale, [cheek * 0.228, -0.09, 0.176], [0.109, 0.124, 0.127], [0.31, cheek * 0.23, 0])
          s.tube(jaw, ivory, [[cheek * 0.179, -0.003, 0.313], [cheek * 0.202, 0.076, 0.369], [cheek * 0.175, 0.184, 0.338]], [0.062, 0.042, 0.008])
          s.tube(head, ivory, [[cheek * 0.151, -0.081, 0.472], [cheek * 0.146, -0.153, 0.456], [cheek * 0.131, -0.199, 0.428]], [0.039, 0.028, 0.006])
        }
      }
      s.relief(s.root, brass, [[-0.172, 0.117], [0.171, 0.117], [0.123, -0.1], [0, -0.217], [-0.126, -0.102]], 0.069, [0, 0.939, 0.955], [0.14, 0, 0], 'trim')
      s.facet(s.root, 0xef673a, [0, 0.914, 1.018], [0.092, 0.124, 0.052], undefined, 'glow')
      for (let i = 0; i < 4; i++) {
        s.facet(s.root, scale, [0, 1.413 - i * 0.059, -0.162 - i * 0.207], [0.135 - i * 0.020, 0.172 - i * 0.019, 0.129], [-0.35, 0, 0])
      }
      const tail = s.joint(s.root, 'tail', [0, 0.911, -0.919])
      s.tube(tail, soot, [[0, 0, 0], [-0.083, -0.081, -0.206], [-0.261, -0.025, -0.351], [-0.412, 0.152, -0.338]], [0.137, 0.110, 0.079, 0.046])
      s.tube(tail, scale, [[-0.304, 0.011, -0.354], [-0.449, 0.183, -0.336], [-0.417, 0.334, -0.280]], [0.078, 0.076, 0.006])
    },
  },

  // Maexxna
  FP1_010: {
    height: 1.91, span: 2.05, motion: 'stalk',
    build(s) {
      const shell = 0x584572
      const black = 0x29283f
      const lilac = 0x9883af
      const venom = 0xace573
      s.ellipsoid(s.root, black, [0, 1.132, -0.461], [0.615, 0.608, 0.746], [0.23, 0, 0])
      s.ellipsoid(s.root, shell, [0, 1.319, -0.505], [0.591, 0.502, 0.692], [0.25, 0, 0])
      s.ellipsoid(s.root, 0x474166, [0, 0.702, 0.332], [0.492, 0.338, 0.558], [-0.25, 0, 0])
      s.ellipsoid(s.root, shell, [0, 0.893, 0.386], [0.406, 0.291, 0.398], [0.19, 0, 0])
      spiderLegs(s, [
        [[0.343, 0.76, 0.443], [0.819, 1.297, 0.823], [1.194, 0.046, 1.124]],
        [[0.426, 0.758, 0.178], [1.092, 1.37, 0.402], [1.339, 0.042, 0.489]],
        [[0.411, 0.794, -0.082], [1.012, 1.401, -0.415], [1.283, 0.028, -0.572]],
        [[0.324, 0.846, -0.300], [0.808, 1.463, -0.77], [1.025, 0.036, -1.116]],
      ], shell, black, lilac, 0.106)
      for (const side of sides) {
        for (const [i, z] of [-0.948, -0.619, -0.291].entries()) {
          scute(s, s.root, i === 1 ? 0x88719d : 0x745988,
            [side * (i === 1 ? 0.434 : 0.374), i === 0 ? 1.511 : 1.682 - i * 0.058, z], [0.23, 0.198, 0.155], [-1.04, side * 0.54, side * (i - 1) * 0.23])
          s.tube(s.root, lilac, [[side * 0.434, 1.318 + i * 0.023, z - 0.14], [side * (0.558 + i * 0.01), 1.38 + i * 0.051, z - 0.079], [side * 0.641, 1.456 + i * 0.062, z - 0.111]], [0.080, 0.060, 0.008])
        }
        s.tube(s.root, 0x7db469, [[side * 0.090, 1.686, -0.165], [side * 0.159, 1.800, -0.425], [side * 0.127, 1.780, -0.694], [side * 0.046, 1.743, -0.879]], [0.023, 0.046, 0.041, 0.010])
        s.ellipsoid(s.root, 0x718a46, [side * 0.388, 0.677, 0.524], [0.162, 0.146, 0.146])
        s.ellipsoid(s.root, venom, [side * 0.437, 0.674, 0.621], [0.072, 0.078, 0.052], [0, side * 0.48, 0], 'glow')
      }
      s.facet(s.root, 0xc3e890, [0, 1.819, -0.508], [0.112, 0.084, 0.172], [0.19, 0, 0], 'glow')
      const face = s.joint(s.root, 'head', [0, 0.846, 0.582])
      s.ellipsoid(face, black, [0, 0.004, 0.191], [0.342, 0.224, 0.256], [0.20, 0, 0])
      s.relief(face, lilac, [[-0.283, 0.076], [-0.175, 0.203], [0, 0.128], [0.175, 0.203], [0.283, 0.076], [0.149, 0.009], [0, 0.059], [-0.149, 0.009]], 0.061,
        [0, 0.077, 0.284], [-0.31, 0, 0])
      for (const side of sides) {
        eye(s, face, [side * 0.109, 0.014, 0.419], 0.111, venom, side * 0.24, 'bead', true)
        for (const [x, y, z, size] of [[0.248, 0.054, 0.355, 0.066], [0.210, 0.157, 0.349, 0.046], [0.132, 0.192, 0.343, 0.034]]) {
          eye(s, face, [side * x, y, z], size, 0xd2eeab, side * 0.57, 'bead', true)
        }
        const fang = s.joint(face, 'jaw', [side * 0.180, -0.09, 0.258], side)
        s.ellipsoid(fang, shell, [side * 0.037, -0.025, 0.060], [0.121, 0.126, 0.158])
        s.tube(fang, ivory, [[side * 0.077, -0.042, 0.115], [side * 0.109, -0.108, 0.279], [side * 0.023, -0.224, 0.362], [-side * 0.067, -0.262, 0.328]], [0.091, 0.072, 0.040, 0.006])
      }
    },
  },

  // Kindly Grandmother
  KAR_005: {
    height: 1.83, span: 1.56, motion: 'stride',
    build(s) {
      const wool = 0x823d5b
      const shawl = 0x9c434a
      const linen = 0xf0dec2
      const skin = 0xd99a7f
      const hair = 0xb7adb8
      const bonnet = 0x725f87
      const weave = 0xba814f
      for (const side of sides) {
        const leg = s.joint(s.root, 'leg', [side * 0.204, 0.558, -0.036], side)
        s.ellipsoid(leg, 0x6c4a5e, [0, -0.288, 0.012], [0.112, 0.263, 0.112], [0.03, 0, -side * 0.08])
        s.bevel(leg, 0x4b3339, [side * 0.028, -0.478, 0.116], [0.258, 0.144, 0.366], [0, side * 0.13, 0])
        s.bevel(leg, wool, [side * 0.020, -0.412, 0.090], [0.219, 0.074, 0.091], [0.11, side * 0.18, 0])
      }
      const skirt = s.group(s.root)
      skirt.scale.z = 0.72
      s.lathe(skirt, wool, [0, 0, 0], [[0.50, 0.146], [0.590, 0.152], [0.612, 0.222], [0.553, 0.389], [0.485, 0.649], [0.351, 0.903], [0.295, 1.048], [0.291, 1.10]])
      s.lathe(skirt, 0xb2606f, [0, 0, 0], [[0.595, 0.174], [0.612, 0.213], [0.613, 0.234], [0.604, 0.254]])
      for (let i = 0; i < 9; i++) {
        const angle = i * Math.PI * 2 / 9
        const x = Math.sin(angle)
        const z = Math.cos(angle)
        s.tube(skirt, i % 2 ? 0x773551 : 0x98506b, [[x * 0.344, 0.911, z * 0.344], [x * 0.441, 0.665, z * 0.464],
          [x * 0.551, 0.395, z * 0.551], [x * 0.604, 0.235, z * 0.599]], [0.017, 0.033, 0.037, 0.015])
      }
      s.ellipsoid(s.root, wool, [0, 1.207, -0.023], [0.397, 0.405, 0.285], [-0.21, 0, 0])
      s.ellipsoid(s.root, shawl, [0, 1.396, 0.005], [0.444, 0.236, 0.31], [-0.12, 0, 0])
      const apron = s.group(s.root, [0, 0.668, 0.353], [-0.27, 0, -0.035])
      s.relief(apron, linen, [[-0.228, 0.309], [0.221, 0.309], [0.290, 0.105], [0.367, -0.334], [0.196, -0.399], [0, -0.412], [-0.229, -0.395], [-0.355, -0.331], [-0.282, 0.08]], 0.057, [0, 0, 0])
      s.tube(apron, 0xbab190, [[-0.332, -0.300, 0.038], [-0.197, -0.348, 0.043], [0, -0.365, 0.044], [0.211, -0.351, 0.042], [0.344, -0.306, 0.037]], 0.013)
      s.bevel(apron, 0xdbc7a8, [-0.169, -0.172, 0.055], [0.205, 0.194, 0.054], [0, 0, -0.12])
      s.tube(s.root, linen, [[-0.314, 0.991, 0.008], [-0.276, 0.973, 0.198], [0, 0.954, 0.292], [0.276, 0.972, 0.201], [0.314, 0.991, 0.006]], 0.028)
      for (const side of sides) {
        s.relief(s.root, 0xb85756, [[0, -0.23], [side * 0.215, -0.071], [side * 0.276, 0.057], [side * 0.132, 0.134], [0, 0.035]], 0.066, [0, 1.392, 0.286], [0.04, side * 0.24, 0])
        s.tube(s.root, 0xe09a6e, [[0, 1.186, 0.319], [side * 0.174, 1.290, 0.337], [side * 0.319, 1.398, 0.277], [side * 0.418, 1.442, 0.111]], 0.019)
      }
      s.disc(s.root, brass, [0, 1.343, 0.374], [0.064, 0.064, 0.027], [Math.PI / 2, 0, 0], 'trim')
      s.ellipsoid(s.root, 0xcc7358, [0, 1.345, 0.396], [0.036, 0.043, 0.017])
      const basketArm = s.joint(s.root, 'arm', [0.343, 1.383, 0.032], 1, [0, -0.06, 0.11])
      s.tube(basketArm, shawl, [[0, 0, 0], [0.163, -0.242, 0.121], [0.190, -0.340, 0.301], [0.104, -0.311, 0.428]], [0.144, 0.127, 0.105, 0.077])
      s.ellipsoid(basketArm, linen, [0.112, -0.316, 0.408], [0.096, 0.072, 0.076], [0.10, 0.32, 0.22])
      s.ellipsoid(basketArm, skin, [0.107, -0.318, 0.499], [0.078, 0.075, 0.091])
      s.ellipsoid(basketArm, 0xe4aa92, [0.077, -0.267, 0.515], [0.041, 0.063, 0.047], [0, 0, -0.34])
      const basket = s.group(basketArm, [0.154, -0.707, 0.501], [0.18, 0.22, -0.15])
      basket.scale.z = 0.86
      s.lathe(basket, 0x8d573d, [0, 0, 0], [[0, -0.096], [0.172, -0.093], [0.215, -0.050], [0.249, 0.070], [0.272, 0.194], [0.249, 0.195], [0.220, 0.068], [0.189, -0.035], [0, -0.037]])
      for (let row = 0; row < 5; row++) {
        const radius = 0.199 + row * 0.017
        s.torus(basket, row % 2 ? weave : 0xd29c65, [0, -0.055 + row * 0.062, 0], radius, row === 4 ? 0.030 : 0.020, [Math.PI / 2, 0, 0])
      }
      for (let i = 0; i < 14; i++) {
        const angle = i * Math.PI / 7
        const x = Math.sin(angle)
        const z = Math.cos(angle)
        s.tube(basket, i % 2 ? 0x9f6846 : 0xc68b57, [[x * 0.200, -0.049, z * 0.200], [x * 0.246, 0.081, z * 0.246], [x * 0.272, 0.204, z * 0.272]], [0.012, 0.019, 0.015])
      }
      s.tube(basket, weave, [[-0.247, 0.160, 0], [-0.205, 0.320, 0], [-0.076, 0.408, 0], [0.072, 0.412, 0], [0.211, 0.310, 0], [0.259, 0.156, 0]], 0.038)
      s.ellipsoid(basket, 0xddaa61, [-0.051, 0.182, 0.008], [0.13, 0.14, 0.143], [0.15, 0.04, 0.40])
      s.tube(basket, 0xffd18a, [[-0.157, 0.236, 0.035], [-0.098, 0.302, 0.030], [-0.032, 0.311, -0.034]], 0.014)
      s.tube(basket, 0xffd18a, [[-0.091, 0.254, 0.098], [-0.024, 0.301, 0.061], [0.021, 0.300, -0.015]], 0.014)
      s.ellipsoid(basket, 0xb8484d, [0.107, 0.184, 0.071], [0.089, 0.091, 0.084])
      furLock(s, basket, 0x6d8b59, [0.119, 0.258, 0.070], [0.190, 0.311, 0.105], 0.036)
      const freeArm = s.joint(s.root, 'arm', [-0.334, 1.386, 0.014], -1)
      s.tube(freeArm, shawl, [[0, 0, 0], [-0.112, -0.231, 0.101], [-0.088, -0.361, 0.312], [-0.061, -0.332, 0.453]], [0.147, 0.125, 0.103, 0.072])
      s.ellipsoid(freeArm, linen, [-0.067, -0.343, 0.423], [0.082, 0.077, 0.060], [0.28, 0.11, -0.33])
      s.ellipsoid(freeArm, skin, [-0.065, -0.335, 0.503], [0.067, 0.066, 0.095], [0.31, 0.15, -0.37])
      s.ellipsoid(freeArm, 0xe4aa92, [-0.031, -0.295, 0.513], [0.037, 0.052, 0.051], [0.12, 0, -0.42])
      s.ellipsoid(s.root, skin, [0, 1.526, 0.053], [0.120, 0.166, 0.114])
      const head = s.joint(s.root, 'head', [0, 1.651, 0.082], 0, [0.08, -0.14, 0.069])
      s.ellipsoid(head, bonnet, [0, 0.179, -0.061], [0.315, 0.302, 0.259], [-0.14, 0, 0])
      s.ellipsoid(head, hair, [0, 0.351, -0.202], [0.158, 0.139, 0.144], [0.38, 0, 0])
      s.ellipsoid(head, skin, [0, 0.123, 0.115], [0.207, 0.259, 0.175], [-0.08, 0, 0])
      s.ellipsoid(head, 0xe8af94, [0, -0.046, 0.187], [0.139, 0.096, 0.116])
      s.ellipsoid(head, 0xe5a789, [0, 0.076, 0.303], [0.060, 0.073, 0.069], [0.26, 0, 0])
      s.tube(head, 0x9b5557, [[-0.070, -0.023, 0.281], [0, -0.045, 0.301], [0.065, -0.022, 0.285]], [0.008, 0.015, 0.008])
      s.tube(head, 0xa792aa, [[-0.244, -0.029, 0.114], [-0.256, 0.230, 0.134], [-0.158, 0.383, 0.138], [0, 0.438, 0.118],
        [0.158, 0.385, 0.139], [0.253, 0.231, 0.134], [0.240, -0.028, 0.121]], [0.044, 0.039, 0.042, 0.043, 0.042, 0.039, 0.044])
      for (const side of sides) {
        furLock(s, head, hair, [side * 0.072, 0.317, 0.177], [side * 0.212, 0.095, 0.169], 0.079)
        furLock(s, head, 0xd4cbd3, [side * 0.017, 0.337, 0.188], [side * 0.186, 0.180, 0.252], 0.054)
        s.ellipsoid(head, 0xd48480, [side * 0.133, 0.033, 0.231], [0.080, 0.056, 0.061], [0, side * 0.27, 0])
        eye(s, head, [side * 0.097, 0.133, 0.262], 0.043, 0x82a1a2, side * 0.27)
        s.tube(head, 0x8b7787, [[side * 0.046, 0.190, 0.274], [side * 0.095, 0.206, 0.275], [side * 0.143, 0.186, 0.263]], [0.009, 0.017, 0.008])
        s.torus(head, brass, [side * 0.099, 0.134, 0.295], 0.076, 0.010, [0, side * 0.20, 0], 'trim')
        s.tube(head, brass, [[side * 0.167, 0.150, 0.285], [side * 0.200, 0.158, 0.233], [side * 0.224, 0.153, 0.171]], 0.010, 'trim')
        s.tube(head, linen, [[side * 0.224, -0.018, 0.127], [side * 0.137, -0.107, 0.195], [0, -0.125, 0.207]], [0.025, 0.020, 0.022])
      }
      s.tube(head, brass, [[-0.036, 0.147, 0.309], [0, 0.172, 0.319], [0.036, 0.147, 0.309]], 0.011, 'trim')
      s.ellipsoid(head, linen, [-0.007, -0.127, 0.205], [0.049, 0.037, 0.027])
    },
  },

  // Big Bad Wolf
  KAR_005a: {
    height: 1.60, span: 1.66, motion: 'stalk',
    build(s) {
      const coat = 0x6a7285
      const pale = 0xbabac4
      const shadow = 0x474456
      const gown = 0x88698e
      s.ellipsoid(s.root, shadow, [0, 0.779, -0.190], [0.338, 0.422, 0.362], [-0.29, 0, 0])
      s.ellipsoid(s.root, coat, [0, 1.157, -0.074], [0.453, 0.471, 0.442], [-0.46, 0, 0])
      s.ellipsoid(s.root, gown, [0, 0.95, 0.011], [0.392, 0.356, 0.411], [-0.36, 0, 0.09])
      s.ellipsoid(s.root, pale, [0, 1.291, 0.233], [0.374, 0.311, 0.351], [-0.39, 0, 0])
      s.tube(s.root, 0xac646b, [[-0.373, 1.015, 0.105], [-0.324, 0.909, 0.303], [-0.025, 0.870, 0.424], [0.268, 0.922, 0.323], [0.345, 1.016, 0.091]], 0.039)
      s.relief(s.root, 0xc5aeab, [[-0.135, 0.117], [0.112, 0.118], [0.189, -0.10], [0.095, -0.246], [0.040, -0.155], [-0.040, -0.229], [-0.191, -0.128]], 0.047, [0.02, 0.787, 0.355], [-0.16, 0, -0.13])
      for (const side of sides) {
        pawLeg(s, side, [side * 0.242, 0.778, -0.184], [side * 0.337, 0.113, 0.191 - side * 0.20], 0.199, shadow, coat, -0.16)
        const arm = s.joint(s.root, 'arm', [side * 0.343, 1.328, 0.121], side, [0, side * 0.18, side * 0.08])
        s.tube(arm, coat, [[0, 0, 0], [side * 0.201, -0.264, 0.034], [side * 0.150, -0.444, 0.185], [side * 0.120, -0.500, 0.367]], [0.177, 0.147, 0.115, 0.094])
        s.ellipsoid(arm, gown, [side * 0.105, -0.139, 0.048], [0.181, 0.223, 0.179], [-0.18, 0, side * 0.44])
        furLock(s, arm, pale, [side * 0.20, -0.208, 0.096], [side * 0.215, -0.447, 0.142], 0.098)
        paw(s, arm, [side * 0.103, -0.531, 0.388], 0.153, shadow, ivory)
        furLock(s, s.root, pale, [side * 0.228, 1.463, 0.307], [side * 0.407, 1.215, 0.362], 0.130)
      }
      const tail = s.joint(s.root, 'tail', [0, 0.849, -0.425])
      s.tube(tail, shadow, [[0, 0, 0], [-0.223, 0.019, -0.330], [-0.457, 0.103, -0.492], [-0.676, 0.305, -0.469], [-0.738, 0.479, -0.379]], [0.16, 0.171, 0.158, 0.10, 0.013])
      furLock(s, tail, coat, [-0.371, 0.145, -0.435], [-0.764, 0.513, -0.361], 0.115)
      const head = s.joint(s.root, 'head', [0, 1.519, 0.334], 0, [-0.15, 0.19, -0.074])
      s.ellipsoid(head, coat, [0, 0.057, 0.099], [0.339, 0.276, 0.323], [-0.21, 0, 0])
      s.ellipsoid(head, pale, [0, -0.044, 0.310], [0.264, 0.144, 0.305], [-0.20, 0, 0])
      s.ellipsoid(head, shadow, [0, 0.024, 0.456], [0.175, 0.099, 0.185], [0.12, 0, 0])
      s.ellipsoid(head, ink, [0, 0.009, 0.613], [0.134, 0.077, 0.067])
      s.ellipsoid(head, 0x583747, [0, -0.160, 0.338], [0.206, 0.085, 0.243])
      const jaw = s.joint(head, 'jaw', [0, -0.139, 0.110], 0, [0.11, 0, 0])
      s.ellipsoid(jaw, coat, [0, -0.059, 0.213], [0.195, 0.083, 0.249])
      s.ellipsoid(jaw, 0xa1546b, [0, -0.003, 0.246], [0.132, 0.036, 0.154])
      s.ellipsoid(head, gown, [-0.064, 0.259, -0.003], [0.309, 0.168, 0.242], [0.01, 0.06, -0.24])
      s.tube(head, 0xc2a7bd, [[-0.330, 0.173, 0.035], [-0.211, 0.279, 0.197], [-0.021, 0.272, 0.253], [0.181, 0.223, 0.224], [0.243, 0.152, 0.115]], 0.034)
      s.tube(head, gown, [[-0.140, 0.293, -0.018], [-0.274, 0.366, -0.178], [-0.375, 0.303, -0.282], [-0.407, 0.199, -0.262]], [0.129, 0.103, 0.072, 0.030])
      s.ellipsoid(head, 0xd1b8be, [-0.418, 0.169, -0.253], [0.075, 0.078, 0.077])
      for (const side of sides) {
        s.relief(head, shadow, [[-0.130, -0.096], [0.130, -0.088], [side * 0.113, 0.247], [-side * 0.021, 0.148]], 0.113,
          [side * 0.236, side > 0 ? 0.320 : 0.271, -0.010], [0.21, side * 0.25, -side * 0.28])
        s.relief(head, 0x9b6e7e, [[-0.072, -0.055], [0.074, -0.050], [side * 0.058, 0.139]], 0.049,
          [side * 0.243, side > 0 ? 0.344 : 0.285, 0.054], [0.21, side * 0.25, -side * 0.28])
        furLock(s, head, pale, [side * 0.242, -0.013, 0.194], [side * 0.431, -0.136, 0.137], 0.128)
        eye(s, head, [side * 0.189, 0.103, 0.350], 0.084, 0xe3b45e, side * 0.43)
        s.ellipsoid(head, coat, [side * 0.184, 0.167, 0.333], [0.117, 0.057, 0.057], [0, side * 0.33, side * 0.37])
        s.tube(head, ivory, [[side * 0.170, -0.091, 0.468], [side * 0.168, -0.184, 0.482], [side * 0.154, -0.232, 0.445]], [0.045, 0.029, 0.005])
        s.tube(jaw, ivory, [[side * 0.159, -0.004, 0.365], [side * 0.164, 0.062, 0.391], [side * 0.143, 0.109, 0.371]], [0.029, 0.022, 0.005])
      }
    },
  },

  // Cave Hydra
  LOOT_078: {
    height: 2.04, span: 2.03, motion: 'slither',
    build(s) {
      const hide = 0x617b49
      const deep = 0x394f49
      const ridge = 0xa9b268
      const belly = 0xdfba83
      const fin = 0x4f9e98
      s.ellipsoid(s.root, deep, [0, 0.632, -0.355], [0.525, 0.403, 0.695], [-0.23, 0, 0])
      s.ellipsoid(s.root, hide, [0, 0.794, 0.179], [0.574, 0.454, 0.501])
      s.ellipsoid(s.root, belly, [0, 0.727, 0.421], [0.417, 0.331, 0.258])
      for (const side of sides) {
        pawLeg(s, side, [side * 0.408, 0.64, 0.196], [side * 0.642, 0.102, 0.471 + side * 0.067], 0.184, hide, ridge, -0.13)
        pawLeg(s, side, [side * 0.379, 0.571, -0.592], [side * 0.550, 0.089, -0.662], 0.163, deep, hide, 0.14)
        for (const [x, y, z] of [[0.492, 0.947, 0.386], [0.531, 0.943, 0.152], [0.484, 0.901, -0.08], [0.463, 0.813, -0.346]]) {
          scute(s, s.root, ridge, [side * x, y, z], [0.143, 0.106, 0.077], [-0.36, side * 1.04, -side * 0.48])
          scute(s, s.root, 0x829656, [side * (x + 0.017), y - 0.124, z - 0.10], [0.104, 0.077, 0.064], [-0.15, side * 1.24, -side * 0.51])
        }
      }
      const tail = s.joint(s.root, 'tail', [0, 0.684, -0.869])
      s.tube(tail, deep, [[0, 0, 0], [0.083, -0.126, -0.26], [0.374, -0.163, -0.482], [0.639, -0.016, -0.472], [0.748, 0.192, -0.324]], [0.193, 0.154, 0.101, 0.065, 0.008])
      for (let i = 0; i < 4; i++) {
        s.facet(s.root, fin, [0, 1.063 - i * 0.041, -0.228 - i * 0.211], [0.103 - i * 0.014, 0.165 - i * 0.021, 0.131], [-0.39, 0, 0])
      }
      const necks: readonly {
        side: number; root: Point; shoulder: Point; throat: Point; head: Point; yaw: number; crest: number
      }[] = [
        { side: -1, root: [-0.229, 0.773, 0.156], shoulder: [-0.487, 1.003, 0.358], throat: [-0.708, 1.203, 0.434], head: [-0.784, 1.381, 0.559], yaw: -0.40, crest: 0.261 },
        { side: 0, root: [0, 0.881, 0.070], shoulder: [0.035, 1.197, 0.189], throat: [0.034, 1.495, 0.345], head: [0.036, 1.795, 0.494], yaw: 0.045, crest: 0.335 },
        { side: 1, root: [0.242, 0.773, 0.028], shoulder: [0.520, 0.971, 0.181], throat: [0.747, 1.283, 0.324], head: [0.834, 1.499, 0.438], yaw: 0.47, crest: 0.236 },
      ]
      for (const neck of necks) {
        const { side, root, shoulder, throat, head: at, yaw, crest } = neck
        const skin = side === 0 ? 0x77924e : hide
        s.tube(s.root, skin, [root, shoulder, throat, at], [0.263, 0.217, 0.158, 0.139])
        s.tube(s.root, belly, [[root[0], root[1] - 0.048, root[2] + 0.196], [shoulder[0], shoulder[1] - 0.041, shoulder[2] + 0.164],
          [throat[0], throat[1] - 0.045, throat[2] + 0.129], [at[0], at[1] - 0.087, at[2] + 0.084]], [0.145, 0.123, 0.090, 0.069])
        for (const [x, y, z] of [shoulder, throat]) {
          scute(s, s.root, 0xf0cc93, [x, y - 0.046, z + 0.232], [0.131, 0.072, 0.053], [0.21, yaw * 0.67, -side * 0.39])
          s.facet(s.root, fin, [x + side * 0.096, y + 0.137, z - 0.103], [0.087, 0.119, 0.087], [-0.46, 0, -side * 0.45])
        }
        const head = s.joint(s.root, 'head', at, side, [side * 0.055, yaw, -side * 0.106])
        s.ellipsoid(head, skin, [0, 0.022, 0.073], [0.227, 0.193, 0.245])
        s.ellipsoid(head, ridge, [0, -0.010, 0.287], [0.181, 0.104, 0.221], [0.06, 0, 0])
        s.ellipsoid(head, 0x51313b, [0, -0.081, 0.302], [0.173, 0.057, 0.207])
        const jaw = s.joint(head, 'jaw', [0, -0.085, 0.086], side, [0.156 + side * 0.057, 0, 0])
        s.ellipsoid(jaw, belly, [0, -0.058, 0.202], [0.154, 0.056, 0.205])
        s.ellipsoid(jaw, 0xa85560, [0, -0.020, 0.245], [0.097, 0.024, 0.117])
        s.relief(head, fin, [[-0.115, -0.040], [-0.172, crest * 0.56], [-0.075, crest], [0.031, crest * 0.78], [0.156, 0.008]], 0.062, [0, 0.115, -0.022], [0.04, Math.PI / 2, 0])
        for (const cheek of sides) {
          s.tube(head, 0x82c0a4, [[cheek * 0.151, -0.025, 0.074], [cheek * 0.249, 0.096, 0.019], [cheek * 0.265, 0.184, -0.081]], [0.084, 0.062, 0.006])
          s.ellipsoid(head, skin, [cheek * 0.157, 0.121, 0.238], [0.094, 0.065, 0.105], [0, cheek * 0.44, cheek * 0.29])
          eye(s, head, [cheek * 0.169, 0.073, 0.288], 0.064, 0xffcb5b, cheek * 0.47, 'slit', true)
          s.ellipsoid(head, deep, [cheek * 0.095, 0.051, 0.464], [0.033, 0.023, 0.026])
          for (let i = 0; i < 2; i++) {
            s.tube(head, ivory, [[cheek * (0.128 + i * 0.016), -0.048, 0.419 - i * 0.095], [cheek * 0.137, -0.111 + i * 0.017, 0.424 - i * 0.095],
              [cheek * 0.117, -0.178 + i * 0.041, 0.401 - i * 0.095]], [0.036 - i * 0.009, 0.023, 0.005])
          }
        }
      }
    },
  },

  // Infested Wolf
  OG_216: {
    height: 1.82, span: 1.93, motion: 'stalk',
    build(s) {
      const coat = 0x695d6a
      const ragged = 0x51434e
      const pale = 0xa49889
      const strap = 0x54413c
      const egg = 0x9bb373
      s.ellipsoid(s.root, ragged, [0, 0.757, -0.400], [0.357, 0.355, 0.633], [-0.24, 0, 0])
      s.ellipsoid(s.root, coat, [0, 0.963, 0.223], [0.438, 0.465, 0.501], [-0.25, 0, 0])
      s.ellipsoid(s.root, pale, [0, 1.049, 0.459], [0.327, 0.417, 0.343], [-0.5, 0, 0])
      for (const side of sides) {
        const fore = pawLeg(s, side, [side * 0.307, 0.926, 0.383], [side * 0.409, 0.108, 0.524 + side * 0.128], 0.196, coat, ragged, -0.091)
        pawLeg(s, side, [side * 0.248, 0.750, -0.651], [side * 0.344, 0.100, -0.610 - side * 0.095], 0.182, ragged, coat, 0.16)
        furLock(s, fore, pale, [side * 0.054, -0.11, 0.084], [side * 0.191, -0.324, 0.139], 0.106)
        for (let i = 0; i < 3; i++) {
          furLock(s, s.root, i % 2 ? 0x877d81 : pale, [side * (0.196 + i * 0.066), 1.311 - i * 0.133, 0.457 - i * 0.045],
            [side * (0.431 + i * 0.049), 1.146 - i * 0.143, 0.318 - i * 0.093], 0.106)
        }
        s.tube(s.root, strap, [[side * 0.21, 1.213, -0.348], [side * 0.432, 1.062, -0.255], [side * 0.406, 0.831, -0.174], [side * 0.24, 0.611, -0.155]], [0.052, 0.055, 0.050, 0.032])
        s.tube(s.root, strap, [[side * 0.315, 1.270, 0.101], [side * 0.392, 1.093, 0.515], [side * 0.251, 0.932, 0.698], [0, 0.844, 0.750]], [0.049, 0.055, 0.041, 0.038])
        s.bevel(s.root, brass, [side * 0.432, 0.936, -0.177], [0.069, 0.129, 0.138], [0.23, side * 0.18, side * 0.20], 'trim')
      }
      s.torus(s.root, 0xae926e, [0.024, 0.837, 0.747], 0.081, 0.022, undefined, 'trim')
      s.ellipsoid(s.root, 0x575d50, [0.022, 1.192, -0.349], [0.379, 0.239, 0.488], [-0.18, 0, 0])
      for (const [i, [x, y, z, d]] of [[-0.195, 1.260, -0.484, 0.123], [0.056, 1.313, -0.609, 0.127], [0.217, 1.243, -0.51, 0.117], [-0.104, 1.326, -0.270, 0.091], [0.265, 1.206, -0.239, 0.106]].entries()) {
        const sac = s.group(s.root, [x, y, z], [-0.40 + i * 0.09, 0, -x * 2.1])
        s.ellipsoid(sac, egg, [0, 0, 0], [d, d * 1.34, d * 0.92])
        s.ellipsoid(sac, 0xd8e095, [0.021, d * 0.65, 0.019], [d * 0.64, d * 0.71, d * 0.62])
        s.tube(sac, 0xc7c69f, [[-d * 0.67, -0.038, -d * 0.34], [-d * 0.82, d * 0.32, d * 0.48], [d * 0.21, d * 1.03, d * 0.63], [d * 0.63, d * 1.15, d * 0.22]], [0.012, 0.020, 0.017, 0.007])
      }
      const hitchhiker = s.group(s.root, [0.102, 1.508, -0.189], [0, 0.32, -0.08])
      s.ellipsoid(hitchhiker, 0x504263, [0, 0.051, -0.083], [0.191, 0.159, 0.223])
      s.ellipsoid(hitchhiker, 0x8c667d, [0, 0.163, -0.092], [0.129, 0.080, 0.151])
      s.ellipsoid(hitchhiker, 0x554361, [0, 0.023, 0.109], [0.126, 0.102, 0.101])
      for (const side of sides) {
        for (let i = 0; i < 4; i++) {
          s.tube(hitchhiker, 0x62536e, [[side * 0.084, 0.009, 0.145 - i * 0.068], [side * (0.243 - i * 0.021), 0.105, 0.215 - i * 0.127], [side * (0.300 - i * 0.023), -0.099, 0.263 - i * 0.159]], [0.039, 0.030, 0.007])
        }
        s.ellipsoid(hitchhiker, 0xe5ed72, [side * 0.049, 0.038, 0.191], [0.034, 0.033, 0.032], undefined, 'glow')
      }
      const tail = s.joint(s.root, 'tail', [0, 0.796, -0.863])
      s.tube(tail, ragged, [[0, 0, 0], [0.176, -0.187, -0.228], [0.422, -0.271, -0.309], [0.578, -0.172, -0.262]], [0.129, 0.139, 0.097, 0.013])
      furLock(s, tail, coat, [0.238, -0.211, -0.228], [0.575, -0.278, -0.296], 0.095)
      const head = s.joint(s.root, 'head', [0, 1.304, 0.501], 0, [0.11, -0.12, 0.07])
      s.ellipsoid(head, coat, [0, 0.045, 0.097], [0.304, 0.269, 0.314])
      s.ellipsoid(head, pale, [0, -0.039, 0.319], [0.231, 0.133, 0.291], [-0.10, 0, 0])
      s.ellipsoid(head, ragged, [0, 0.003, 0.392], [0.183, 0.090, 0.228])
      s.ellipsoid(head, ink, [0, -0.021, 0.600], [0.114, 0.068, 0.058])
      s.ellipsoid(head, 0x3d293d, [0, -0.127, 0.368], [0.189, 0.072, 0.253])
      const jaw = s.joint(head, 'jaw', [0, -0.104, 0.122], 0, [0.13, 0, 0])
      s.ellipsoid(jaw, ragged, [0, -0.076, 0.223], [0.175, 0.074, 0.223])
      for (const side of sides) {
        const tip = side > 0 ? 0.307 : 0.174
        s.relief(head, ragged, [[-0.117, -0.073], [0.131, -0.054], [side * 0.104, tip], [-side * 0.036, tip - 0.055]], 0.106,
          [side * 0.215, 0.304, -0.021], [0.15, side * 0.12, side * -0.27])
        s.relief(head, 0x956e75, [[-0.068, -0.052], [0.077, -0.042], [side * 0.047, tip * 0.66]], 0.041,
          [side * 0.222, 0.319, 0.041], [0.15, side * 0.12, side * -0.27])
        furLock(s, head, pale, [side * 0.224, -0.025, 0.199], [side * 0.373, -0.124, 0.099], 0.120)
        eye(s, head, [side * 0.178, 0.105, 0.335], 0.075, 0xd6e075, side * 0.56, 'round', true)
        s.ellipsoid(head, coat, [side * 0.159, 0.172, 0.329], [0.115, 0.045, 0.076], [0, side * 0.34, side * 0.37])
        s.tube(head, ivory, [[side * 0.150, -0.078, 0.471], [side * 0.152, -0.163, 0.478], [side * 0.125, -0.223, 0.448]], [0.043, 0.025, 0.005])
      }
    },
  },

  // Spider
  OG_216a: {
    height: 1.25, span: 1.54, motion: 'bound',
    build(s) {
      const shell = 0x9c563f
      const dark = 0x54364a
      const bands = 0xca8557
      s.ellipsoid(s.root, dark, [0, 0.757, -0.381], [0.429, 0.460, 0.563], [0.31, 0, 0])
      s.ellipsoid(s.root, shell, [0, 0.915, -0.432], [0.389, 0.382, 0.492], [0.28, 0, 0])
      s.ellipsoid(s.root, dark, [0, 0.597, 0.182], [0.316, 0.295, 0.385], [-0.25, 0, 0])
      spiderLegs(s, [
        [[0.228, 0.595, 0.299], [0.550, 0.930, 0.555], [0.745, 0.044, 0.845]],
        [[0.258, 0.588, 0.138], [0.686, 0.948, 0.276], [1.008, 0.053, 0.394]],
        [[0.254, 0.617, -0.036], [0.727, 0.966, -0.248], [0.979, 0.031, -0.399]],
        [[0.224, 0.642, -0.199], [0.591, 0.963, -0.561], [0.804, 0.049, -0.784]],
      ], shell, dark, bands, 0.069)
      for (let i = 0; i < 3; i++) {
        const z = -0.723 + i * 0.194
        s.tube(s.root, i === 1 ? 0xf1a15f : bands, [[-0.248, 1.104, z - 0.060], [-0.116, 1.219, z + 0.003], [0, 1.295, z + 0.084],
          [0.116, 1.220, z], [0.244, 1.103, z - 0.060]], [0.015, 0.031, 0.039, 0.031, 0.013])
      }
      const face = s.joint(s.root, 'head', [0, 0.632, 0.331], 0, [-0.10, 0.07, -0.07])
      s.ellipsoid(face, shell, [0, 0.056, 0.135], [0.293, 0.253, 0.234])
      s.ellipsoid(face, dark, [0, 0.042, 0.276], [0.244, 0.169, 0.138], [-0.23, 0, 0])
      for (const side of sides) {
        eye(s, face, [side * 0.102, 0.088, 0.391], 0.103, 0xffce73, side * 0.31, 'bead', true)
        eye(s, face, [side * 0.223, 0.140, 0.295], 0.055, 0xffa35a, side * 0.68, 'bead', true)
        s.ellipsoid(face, bands, [side * 0.135, 0.215, 0.161], [0.099, 0.049, 0.074], [-0.29, 0, side * 0.27])
        const fang = s.joint(face, 'jaw', [side * 0.156, -0.049, 0.231], side)
        s.ellipsoid(fang, shell, [side * 0.013, -0.026, 0.071], [0.093, 0.097, 0.103])
        s.tube(fang, ivory, [[side * 0.041, -0.050, 0.126], [side * 0.062, -0.114, 0.199], [side * 0.007, -0.176, 0.203]], [0.064, 0.043, 0.005])
      }
    },
  },

  // Ironhide Direhorn
  TRL_232: {
    height: 2.02, span: 2.03, motion: 'stride',
    build(s) {
      const hide = 0x526f67
      const dark = 0x3a4d4d
      const chin = 0xa5a581
      const iron = 0x455871
      const steel = 0x789297
      const edging = 0xcf914d
      s.ellipsoid(s.root, hide, [0, 0.833, -0.204], [0.605, 0.543, 0.801], [-0.13, 0, 0])
      s.ellipsoid(s.root, 0x718579, [0, 0.812, 0.369], [0.553, 0.498, 0.481], [-0.22, 0, 0])
      s.ellipsoid(s.root, chin, [0, 0.655, 0.115], [0.445, 0.342, 0.621])
      for (const side of sides) {
        const fore = pawLeg(s, side, [side * 0.449, 0.845, 0.455], [side * 0.512, 0.127, 0.622 + side * 0.056], 0.246, hide, dark, -0.092)
        const rear = pawLeg(s, side, [side * 0.461, 0.839, -0.654], [side * 0.563, 0.121, -0.655 - side * 0.073], 0.223, hide, dark, 0.138)
        for (const leg of [fore, rear]) {
          s.bevel(leg, iron, [side * 0.075, -0.449, 0.077], [0.370, 0.186, 0.356], [-0.08, 0, side * 0.12], 'metal')
          s.facet(leg, edging, [side * 0.084, -0.430, 0.265], [0.055, 0.061, 0.037], undefined, 'trim')
        }
        for (let i = 0; i < 3; i++) {
          const z = 0.322 - i * 0.461
          const x = side * (0.468 - i * 0.024)
          const y = 1.193 - i * 0.051
          s.bevel(s.root, iron, [x, y, z], [0.444, 0.348, 0.445], [0.06 - i * 0.14, -side * 0.14, -side * 0.56], 'metal')
          s.bevel(s.root, steel, [x + side * 0.038, y + 0.125, z], [0.380, 0.160, 0.393], [0.06 - i * 0.14, -side * 0.14, -side * 0.56], 'metal')
          s.ellipsoid(s.root, edging, [x + side * 0.216, y + 0.043, z + 0.087], [0.047, 0.049, 0.042], undefined, 'trim')
          s.ellipsoid(s.root, edging, [x + side * 0.197, y + 0.059, z - 0.088], [0.044, 0.044, 0.040], undefined, 'trim')
        }
      }
      for (let i = 0; i < 3; i++) {
        const z = 0.218 - i * 0.419
        const y = 1.366 - i * 0.053
        s.bevel(s.root, iron, [0, y, z], [0.525 - i * 0.047, 0.246, 0.417], [0.03 - i * 0.14, 0, 0], 'metal')
        s.facet(s.root, steel, [0, y + 0.162, z], [0.117 - i * 0.014, 0.129, 0.152], [-0.15, 0, 0], 'metal')
      }
      const tail = s.joint(s.root, 'tail', [0, 0.720, -0.850])
      s.tube(tail, hide, [[0, 0, 0], [-0.062, -0.139, -0.251], [-0.274, -0.199, -0.458], [-0.495, -0.033, -0.587]], [0.172, 0.132, 0.081, 0.009])
      s.facet(tail, iron, [-0.234, -0.095, -0.405], [0.109, 0.079, 0.140], [0.29, 0.45, 0], 'metal')
      const head = s.joint(s.root, 'head', [0, 1.272, 0.602], 0, [0.062, -0.076, 0.018])
      const frill = [[-0.24, -0.225], [-0.523, -0.083], [-0.664, 0.127], [-0.630, 0.346], [-0.465, 0.562], [-0.22, 0.661],
        [0, 0.588], [0.22, 0.661], [0.465, 0.562], [0.630, 0.346], [0.664, 0.127], [0.523, -0.083], [0.24, -0.225]] as const
      s.relief(head, edging, frill, 0.124, [0, 0.035, -0.065], [-0.23, 0, 0], 'trim')
      s.relief(head, iron, frill.map(([x, y]) => [x * 0.885, y * 0.89] as const), 0.095, [0, 0.057, 0.023], [-0.23, 0, 0], 'metal')
      s.ellipsoid(head, hide, [0, -0.015, 0.219], [0.356, 0.291, 0.374], [0.18, 0, 0])
      s.ellipsoid(head, chin, [0, -0.110, 0.457], [0.256, 0.181, 0.243], [0.11, 0, 0])
      s.bevel(head, dark, [0, -0.041, 0.584], [0.357, 0.176, 0.245], [-0.19, 0, 0])
      const jaw = s.joint(head, 'jaw', [0, -0.169, 0.24])
      s.ellipsoid(jaw, 0x627569, [0, -0.046, 0.231], [0.218, 0.085, 0.221])
      s.relief(head, steel, [[-0.185, 0.137], [0, 0.224], [0.185, 0.137], [0.133, -0.098], [0, -0.198], [-0.133, -0.098]], 0.078,
        [0, 0.198, 0.359], [-0.51, 0, 0], 'metal')
      for (const side of sides) {
        for (const [x, y, z, turn] of [[0.42, 0.53, 0.134, 0.36], [0.552, 0.337, 0.114, 0.68], [0.586, 0.120, 0.073, 0.97]]) {
          s.tube(head, steel, [[side * x * 0.52, y * 0.34, z + 0.091], [side * x * 0.87, y * 0.72, z + 0.03], [side * x, y, z]], [0.042, 0.045, 0.010], 'metal')
          s.facet(head, edging, [side * x, y - 0.016, z + 0.014], [0.041, 0.051, 0.037], [0, side * turn, 0], 'trim')
        }
        s.ellipsoid(head, dark, [side * 0.238, 0.174, 0.353], [0.129, 0.112, 0.143], [0, side * 0.41, side * 0.26])
        eye(s, head, [side * 0.268, 0.097, 0.447], 0.072, 0xffbf61, side * 0.52)
        s.ellipsoid(head, ink, [side * 0.119, 0.001, 0.697], [0.049, 0.031, 0.018], [0, side * 0.43, 0])
        s.tube(head, steel, [[side * 0.299, 0.192, 0.273], [side * 0.340, 0.261, 0.392], [side * 0.379, 0.308, 0.466]], [0.123, 0.118, 0.094], 'metal')
        s.tube(head, ivory, [[side * 0.349, 0.266, 0.419], [side * 0.448, 0.385, 0.581], [side * 0.544, 0.505, 0.726], [side * 0.594, 0.647, 0.769]], [0.105, 0.084, 0.050, 0.007])
      }
      s.tube(head, ivory, [[0, 0.016, 0.550], [0, 0.153, 0.641], [0, 0.317, 0.755]], [0.113, 0.084, 0.007])
    },
  },

  // Ironhide Runt
  TRL_232t: {
    height: 1.43, span: 1.59, motion: 'bound',
    build(s) {
      const hide = 0x729583
      const pale = 0xbac59b
      const trim = 0xc38953
      const iron = 0x637685
      s.ellipsoid(s.root, hide, [0, 0.696, -0.188], [0.468, 0.407, 0.601], [-0.11, 0, 0])
      s.ellipsoid(s.root, pale, [0, 0.687, 0.169], [0.350, 0.322, 0.379], [-0.26, 0, 0])
      s.bevel(s.root, 0x866450, [0, 0.978, -0.263], [0.726, 0.269, 0.630], [0.06, 0, 0])
      s.bevel(s.root, iron, [0, 1.091, -0.286], [0.553, 0.185, 0.480], [0.11, 0, 0], 'metal')
      s.facet(s.root, trim, [0, 1.199, -0.249], [0.086, 0.055, 0.114], undefined, 'trim')
      for (const side of sides) {
        const fore = pawLeg(s, side, [side * 0.300, 0.684, 0.258], [side * 0.348, side > 0 ? 0.182 : 0.112, 0.515 + side * 0.064], 0.191, hide, pale, -0.049)
        pawLeg(s, side, [side * 0.327, 0.665, -0.475], [side * 0.392, 0.105, -0.554], 0.200, hide, pale, 0.115)
        s.ellipsoid(fore, iron, [side * 0.047, -0.176, 0.054], [0.149, 0.182, 0.162], [0.13, 0, side * -0.27], 'metal')
        s.tube(s.root, 0xa27753, [[side * 0.224, 1.096, -0.081], [side * 0.381, 0.930, -0.102], [side * 0.423, 0.763, -0.122], [side * 0.332, 0.566, -0.131]], 0.040)
        s.ellipsoid(s.root, trim, [side * 0.444, 0.842, -0.114], [0.043, 0.060, 0.059], undefined, 'trim')
      }
      const tail = s.joint(s.root, 'tail', [0, 0.669, -0.678])
      s.tube(tail, hide, [[0, 0, 0], [0.075, -0.056, -0.225], [0.225, 0.039, -0.408], [0.338, 0.263, -0.421]], [0.157, 0.123, 0.076, 0.008])
      const head = s.joint(s.root, 'head', [0, 1.089, 0.370], 0, [-0.12, 0.114, -0.090])
      s.relief(head, 0x387476, [[-0.359, -0.113], [-0.483, 0.085], [-0.429, 0.318], [-0.205, 0.479], [0.004, 0.414], [0.208, 0.479], [0.432, 0.319], [0.483, 0.084], [0.352, -0.113]], 0.129,
        [0, 0.115, -0.021], [-0.29, 0, 0])
      s.ellipsoid(head, hide, [0, 0.068, 0.176], [0.335, 0.280, 0.279])
      s.ellipsoid(head, pale, [0, -0.070, 0.352], [0.264, 0.173, 0.234], [0.09, 0, 0])
      s.ellipsoid(head, 0x62775c, [0, 0.017, 0.428], [0.229, 0.100, 0.182], [0.12, 0, 0])
      s.bevel(head, iron, [0, 0.319, 0.143], [0.433, 0.155, 0.193], [-0.42, 0, 0], 'metal')
      s.facet(head, trim, [0, 0.345, 0.246], [0.087, 0.076, 0.047], [-0.31, 0, 0], 'trim')
      s.tube(head, 0x66735e, [[-0.165, -0.119, 0.471], [0, -0.164, 0.544], [0.165, -0.119, 0.471]], [0.011, 0.017, 0.011])
      for (const side of sides) {
        s.tube(head, pale, [[side * 0.297, 0.146, 0.103], [side * 0.369, 0.312, 0.105], [side * 0.282, 0.457, 0.113]], [0.022, 0.032, 0.008])
        s.tube(head, ivory, [[side * 0.225, 0.210, 0.273], [side * 0.276, 0.290, 0.375], [side * 0.299, 0.410, 0.439]], [0.091, 0.061, 0.007])
        eye(s, head, [side * 0.224, 0.119, 0.371], 0.096, 0xf6c377, side * 0.53)
        s.ellipsoid(head, 0x4e5c50, [side * 0.115, 0.055, 0.582], [0.043, 0.029, 0.020], [0.19, side * 0.38, 0])
      }
      s.tube(head, ivory, [[0, 0.060, 0.476], [0, 0.116, 0.541], [0, 0.208, 0.576]], [0.088, 0.061, 0.006])
    },
  },
}
