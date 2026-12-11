import type { Group } from 'three'
import type { Blueprint, Point, Sculpt } from '../sculpt'

const sides = [-1, 1] as const
const brass = 0xc49353
const gold = 0xf1ca69
const bone = 0xffdf9e
const rope = 0xb79b71
const iron = 0x3a6270
const horizontal: Point = [Math.PI / 2, 0, 0]
const threeDigits = [-1, 0, 1] as const

function webFoot(s: Sculpt, side: number, hip: Point, bend: Point, ankle: Point, hide: number,
  web: number, width: number): void {
  const leg = s.joint(s.root, 'leg', hip, side)
  s.tube(leg, hide, [[-side * width * 0.18, width * 0.29, 0],
    [bend[0] * 0.51, bend[1] * 0.49, bend[2] * 0.49 + width * 0.09], bend, ankle],
    [width * 1.28, width * 1.40, width * 1.11, width * 0.76], 'hide')
  const foot = s.group(leg, ankle, [0, side * 0.23, 0])
  s.ribbon(foot, web, [
    [[-width * 0.62, -0.035, -0.040], [-width * 0.31, -0.042, -0.043], [0, -0.031, -0.044],
      [width * 0.31, -0.042, -0.043], [width * 0.62, -0.035, -0.040]],
    [[-width * 0.86, -0.029, 0.065], [-width * 0.45, -0.040, 0.073], [0, -0.027, 0.082],
      [width * 0.45, -0.040, 0.073], [width * 0.86, -0.029, 0.065]],
    [[-width * 1.14, -0.047, 0.147], [-width * 0.60, -0.057, 0.147], [0, -0.041, 0.174],
      [width * 0.60, -0.057, 0.147], [width * 1.14, -0.047, 0.147]],
    [[-width * 1.39, -0.057, 0.212], [-width * 0.74, -0.065, 0.173], [0, -0.053, 0.267],
      [width * 0.74, -0.065, 0.173], [width * 1.39, -0.057, 0.212]],
  ], 'hide', 0.020)
  s.ellipsoid(foot, hide, [0, -0.013, 0.044], [width * 0.97, 0.080, 0.119], [0.16, 0, 0], 'hide')
  for (const toe of threeDigits) {
    s.tube(foot, hide, [[toe * width * 0.51, -0.007, 0.033], [toe * width * 0.97, -0.023, 0.125],
      [toe * width * 1.41, -0.049, 0.277 - Math.abs(toe) * 0.057]], [width * 0.43, width * 0.32, width * 0.15], 'hide')
    s.facet(foot, bone, [toe * width * 1.39, -0.050, 0.271 - Math.abs(toe) * 0.055],
      [width * 0.15, width * 0.11, 0.025], [0.24, toe * 0.12, 0], 'hide')
  }
}

function webHand(s: Sculpt, body: Group, side: number, at: Point, elbow: Point, palm: Point, hide: number,
  web: number, width = 0.095): Group {
  const arm = s.joint(body, 'arm', at, side)
  const [x, y, z] = elbow
  s.tube(arm, hide, [[-side * width * 0.52, width * 0.34, -width * 0.28], [x * 0.39, y * 0.41, z * 0.39],
    elbow, [(x + palm[0]) * 0.5, (y + palm[1]) * 0.5, (z + palm[2]) * 0.5], palm],
    [width * 1.14, width * 1.18, width * 0.84, width * 0.91, width * 0.65], 'hide')
  const hand = s.group(arm, palm)
  s.ellipsoid(hand, hide, [0, 0, 0.017], [width, width * 0.70, width * 0.94], [0.12, 0, side * 0.12], 'hide')
  s.ribbon(hand, web, [[0.36, 0.54, 0.08, 0], [0.79, 0.62, 0.13, 0.09], [1.04, 0.69, 0.09, 0.13],
    [1.31, 0.71, -0.04, 0.25]].map(([z, spread, y, hollow]) => [-1, -0.5, 0, 0.5, 1].map((u): Point => {
    const dip = 1 - Math.cos(Math.PI * u * 2)
    return [width * u * spread, width * (y - dip * 0.055), width * (z - dip * hollow * 0.5)]
  })), 'hide', width * 0.17)
  for (const finger of threeDigits) {
    s.tube(hand, hide, [[finger * width * 0.49, width * 0.23, width * 0.31], [finger * width * 0.66, width * 0.21, width * 0.92],
      [finger * width * 0.76, width * 0.08, width * 1.31], [finger * width * 0.76, -0.034, width * 1.45]],
    [width * 0.33, width * 0.28, width * 0.23, width * 0.11], 'hide')
  }
  return hand
}

interface FishEyeOptions {
  lid?: number
  squint?: number
  gaze?: number
  gleaming?: boolean
}

function fishEye(s: Sculpt, head: Group, at: Point, size: number, base: number, iris: number, turn: number,
  { lid = base, squint = 0.18, gaze = 0, gleaming = false }: FishEyeOptions = {}): void {
  const side = Math.sign(turn)
  const eye = s.group(head, at, [-0.14, turn, side * 0.06])
  s.ellipsoid(eye, base, [0, -size * 0.04, 0], [size * 1.23, size * 1.08, size * 0.83], undefined, 'hide')
  s.ellipsoid(eye, iris, [0, 0, size * 0.46], [size * 0.94, size * 0.89, size * 0.58], undefined,
    gleaming ? 'glow' : 'matte')
  const pupilX = gaze - side * 0.13
  s.ellipsoid(eye, 0x212b37, [size * pupilX, -size * 0.082, size * 0.962],
    [size * (0.33 - squint * 0.095), size * (0.53 - squint * 0.08), size * 0.114], [0, 0, side * -0.09])
  s.ellipsoid(eye, 0xffebc2, [size * (pupilX - 0.12), size * 0.145, size * 1.057],
    [size * 0.096, size * 0.091, size * 0.032])
  const lidSurface = (x: number, y: number): Point => {
    const orbit = 0.83 * Math.sqrt(Math.max(0, 1 - (x / 1.23) ** 2 - ((y + 0.04) / 1.08) ** 2))
    const globe = 1 - (x / 0.94) ** 2 - (y / 0.89) ** 2
    const z = Math.max(orbit, globe > 0 ? 0.46 + 0.58 * Math.sqrt(globe) : 0)
    return [size * x, size * y, size * (z + 0.038)]
  }
  const columns = [-1, -0.81, -0.53, -0.27, 0, 0.27, 0.53, 0.81, 1]
  s.ribbon(eye, lid, [1, 0.53, 0].map(row => columns.map(u => {
    const arch = 1 - u * u
    const y = 0.37 + arch * 0.37 - squint * (0.21 + arch * 0.42 - side * u * 0.17)
    return lidSurface(u * (1.02 + row * 0.14), y + row * (0.19 + arch * 0.20))
  })), 'hide', size * 0.17)
  s.ribbon(eye, base, [0, 0.46, 1].map(row => columns.map(u => {
    const arch = 1 - u * u
    const y = -0.25 - arch * (0.50 - squint * 0.22) - row * (0.11 + arch * 0.21)
    return lidSurface(u * (1.02 + row * 0.07), y)
  })), 'hide', size * 0.13)
}

function mouth(s: Sculpt, head: Group, at: Point, width: number, length: number, lip: number, chin: number,
  gape = 0.058, teeth = 3): Group {
  const columns = [-1, -0.85, -0.63, -0.34, 0, 0.34, 0.63, 0.85, 1]
  s.ellipsoid(head, 0x342431, [at[0], at[1] - gape * 0.16, at[2] + length * 0.29], [width * 0.94, gape * 1.22, length * 0.79])
  s.ellipsoid(head, lip, [at[0], at[1] + gape * 0.81, at[2] - length * 0.20],
    [width * 0.96, 0.101, length * 1.07], [-0.10, 0, 0], 'hide')
  const upper = [[0.84, 0.112, -0.37], [0.96, 0.082, -0.13], [1, 0.052, 0.015],
    [0.99, 0.019, 0.043], [0.96, 0.002, -0.003], [0.86, -0.008, -0.15]]
  s.ribbon(head, lip, upper.map(([spread, rise, reach]) => columns.map((u): Point => {
    const edge = u * u
    return [at[0] + width * spread * u, at[1] + rise * (1 - edge * 0.45) + 0.027 * edge,
      at[2] + length * (1.01 + reach - 0.75 * edge - 0.22 * edge * edge)]
  })), 'hide', 0.029)
  const jaw = s.joint(head, 'jaw', [at[0], at[1] - gape, at[2] - length * 0.61])
  s.ellipsoid(jaw, chin, [0, -0.026, length * 0.79], [width * 0.90, 0.077, length * 0.94], [0.065, 0, 0], 'hide')
  const lower = [[0.84, 0.039, -0.13], [0.95, 0.031, 0.005], [0.98, 0.005, 0.028],
    [0.91, -0.034, -0.015], [0.77, -0.062, -0.17]]
  s.ribbon(jaw, chin, lower.map(([spread, rise, reach]) => columns.map((u): Point => {
    const edge = u * u
    return [width * spread * u, rise * (1 - edge * 0.38) + 0.018 * edge,
      length * (1.71 + reach - 0.77 * edge - 0.24 * edge * edge)]
  })), 'hide', 0.022)
  s.ellipsoid(jaw, 0x965254, [0, 0.034, length * 1.27], [width * 0.39, 0.020, length * 0.28], [-0.14, 0, 0])
  for (let i = 0; i < teeth; i++) {
    const u = (i / Math.max(1, teeth - 1) - 0.5) * 1.35
    const x = width * u
    const z = length * (1.58 - 0.81 * u * u)
    const height = 0.030 + gape * 0.46 + Math.abs(x) * 0.092 + (i % 2) * 0.008
    s.tube(jaw, bone, [[x, 0.018, z], [x * 1.015, 0.024 + height * 0.52, z + 0.008],
      [x * 0.97, 0.018 + height, z - 0.009]], [0.025, 0.018, 0.003])
  }
  return jaw
}

function fishSkull(s: Sculpt, head: Group, hide: number, center: Point, radii: Point): void {
  const [cx, cy, cz] = center
  const [width, height, length] = radii
  const sections = [[-0.97, 0.11, 0.09, 0.07], [-0.74, 0.65, 0.62, 0.64], [-0.42, 0.87, 0.92, 0.89],
    [-0.12, 0.98, 1, 0.88], [0.19, 1, 0.86, 0.79], [0.48, 0.94, 0.68, 0.65],
    [0.72, 0.78, 0.51, 0.49], [0.90, 0.56, 0.28, 0.33], [0.99, 0.19, 0.06, 0.13], [1, 0.03, 0.012, 0.025]]
  s.ribbon(head, hide, sections.map(([z, breadth, crown, throat]) => Array.from({ length: 29 }, (_, i): Point => {
    const angle = (i / 14 - 1) * Math.PI
    const x = Math.sin(angle)
    const y = Math.cos(angle)
    return [cx + width * breadth * Math.sign(x) * Math.abs(x) ** 0.88,
      cy + y * height * (y > 0 ? crown : throat), cz + length * z]
  })), 'hide', 0.013)
}

function fin(s: Sculpt, parent: Group, at: Point, rotation: Point, outline: readonly (readonly [number, number])[],
  rays: readonly (readonly [number, number])[], membrane: number, rib: number): void {
  const frame = s.group(parent, at, rotation)
  let area = 0
  let centroidX = 0
  let centroidY = 0
  for (const [i, [x, y]] of outline.entries()) {
    const [nextX, nextY] = outline[(i + 1) % outline.length]
    const cross = x * nextY - nextX * y
    area += cross
    centroidX += (x + nextX) * cross
    centroidY += (y + nextY) * cross
  }
  // Keep the radial center close enough to the root to reach the notched edges.
  const originX = centroidX / (area * 5)
  const originY = centroidY / (area * 5)
  const boundary = [...outline, outline[0]]
  const edge = boundary.flatMap(([x, y], i) => {
    const a: Point = [x, y, 0]
    if (i === boundary.length - 1) return [a]
    const [bx, by] = boundary[i + 1]
    return [a, [(x + bx) * 0.5, (y + by) * 0.5, -Math.min(0.027, Math.hypot(bx - x, by - y) * 0.15)] as Point]
  })
  const surface = (t: number, [x, y, fold]: Point): Point => [originX + (x - originX) * t,
    originY + (y - originY) * t, 0.032 * (1 - t * t) + fold * Math.sin(Math.PI * t * 0.79)]
  s.ribbon(frame, membrane, [0.012, 0.17, 0.37, 0.61, 0.82, 1].map(t => edge.map(point => surface(t, point))), 'hide', 0.021)
  for (const [tipX, tipY] of rays) {
    const x = tipX - originX
    const y = tipY - originY
    const length = Math.hypot(x, y)
    const points = [0.062, 0.29, 0.58, 0.83, 0.994].map(t => {
      const [px, py, z] = surface(t, [tipX, tipY, 0])
      const curve = Math.sin(Math.PI * t) * length * 0.078
      return [px - y / length * curve, py + x / length * curve, z] as Point
    })
    const width = Math.min(0.024, length * 0.16)
    s.tube(frame, rib, points, [width, width * 0.93, width * 0.69, width * 0.47, 0.003], 'hide')
  }
}

function gills(s: Sculpt, head: Group, at: Point, side: number, size: number, dark: number, ridge: number): void {
  for (let i = 0; i < 3; i++) {
    const z = at[2] - i * size * 0.38
    const x = at[0] + side * size * (0.13 - i * 0.052)
    const rows = [[0.75, -0.22, 0.11, 0.019], [0.44, 0.016, -0.043, 0.105], [0.12, 0.13, -0.01, 0.137],
      [-0.19, 0.058, 0.11, 0.120], [-0.48, -0.08, 0.25, 0.079], [-0.68, -0.20, 0.44, 0.014]] as const
    const scale = size * (1 - i * 0.09)
    s.ribbon(head, dark, rows.map(([y, bulge, sweep, width]) => [-1, 1].map(u =>
      [x + side * scale * bulge, at[1] + scale * y, z + scale * (sweep + u * width)] as Point)), 'hide', 0.008)
    s.ribbon(head, ridge, rows.map(([y, bulge, sweep, width]) => [
      [x + side * scale * (bulge - 0.07), at[1] + scale * y, z + scale * (sweep - width * 2.25)],
      [x + side * scale * (bulge + 0.13), at[1] + scale * y, z + scale * (sweep - width * 1.38)],
      [x + side * scale * (bulge + 0.026), at[1] + scale * y, z + scale * (sweep - width * 0.68)],
    ]), 'hide', 0.013)
  }
}

function scutes(s: Sculpt, body: Group, at: Point, radius: Point, colors: readonly [number, number]): void {
  for (const side of sides) {
    for (let row = 0; row < 2; row++) {
      const height = 0.33 - row * 0.37
      for (let column = 0; column < 3; column++) {
        const angle = 0.91 + column * 0.37 + row * 0.12
        const rows = [[0.15, 0.082, -0.008], [0.054, 0.196, 0.012], [-0.047, 0.183, 0.032],
          [-0.185, 0.024, 0.014]].map(([offset, width, relief]) => [-1, -0.5, 0, 0.5, 1].map((edge): Point => {
          const latitude = height + offset + edge * 0.020
          const longitude = side * (angle + edge * width + offset * 0.37)
          const surface = Math.sqrt(1 - latitude * latitude)
          const rise = relief * (1 - edge * edge * 0.69)
          return [at[0] + (radius[0] + rise) * surface * Math.sin(longitude), at[1] + radius[1] * latitude,
            at[2] + (radius[2] + rise) * surface * Math.cos(longitude)]
        }))
        s.ribbon(body, colors[(row + column) % 2], rows, 'hide', 0.012)
      }
    }
  }
}

function haft(s: Sculpt, parent: Group, bottom: number, top: number, wood: number, radius = 0.039): void {
  s.tube(parent, wood, [[-0.025, bottom, 0.006], [0, 0.01, 0], [0.019, top, -0.021]], [radius * 0.83, radius, radius * 0.9])
  for (const y of [-0.09, 0, 0.09, top - 0.047]) {
    s.torus(parent, rope, [0.008, y, 0], radius, 0.013, [1.51, 0, 0.19])
  }
}

export const murlocs: Record<string, Blueprint> = {
  BGS_020: { // Primalfin Lookout
    height: 2.05, motion: 'stride',
    build(s) {
      const hide = 0x358e7e
      const mint = 0x9ac88b
      const finRed = 0xd35445
      webFoot(s, -1, [-0.216, 0.746, 0.012], [-0.156, -0.272, 0.106], [-0.204, -0.669, 0.106], hide, mint, 0.123)
      webFoot(s, 1, [0.191, 0.744, -0.04], [0.161, -0.27, -0.016], [0.187, -0.667, -0.215], hide, mint, 0.124)
      const body = s.group(s.root, [0, 1.018, -0.022], [0.112, -0.19, -0.126])
      s.ellipsoid(body, hide, [0, 0, 0], [0.334, 0.465, 0.28])
      s.ellipsoid(body, mint, [-0.022, -0.075, 0.187], [0.244, 0.342, 0.154])
      scutes(s, body, [0, 0, 0], [0.334, 0.465, 0.28], [0x50a895, 0x77b696])
      const tail = s.joint(body, 'tail', [0, -0.283, -0.198])
      s.tube(tail, hide, [[0, 0, 0], [0.077, -0.067, -0.293], [0.263, 0.014, -0.468], [0.383, 0.183, -0.533]],
        [0.154, 0.126, 0.069, 0.013])
      fin(s, tail, [0.247, -0.014, -0.429], [-0.18, -0.89, -0.27], [[0, 0], [-0.046, 0.105], [0.106, 0.271],
        [0.163, 0.112], [0.259, 0.035], [0.137, -0.096]], [[0.106, 0.271], [0.259, 0.035]], finRed, 0xf7a457)
      const head = s.joint(body, 'head', [0.019, 0.421, 0.11], 0, [-0.09, -0.23, 0.064])
      fishSkull(s, head, hide, [0, 0.027, -0.026], [0.346, 0.258, 0.265])
      mouth(s, head, [0, -0.107, 0.16], 0.248, 0.189, mint, 0xd5d28f, 0.052, 4)
      for (const side of sides) {
        fishEye(s, head, [side * 0.245, 0.084, 0.139], 0.102, 0x68b797, 0xffc166, side * 0.7,
          { lid: hide, squint: 0.10, gaze: -0.11 })
        gills(s, head, [side * 0.316, -0.034, 0.038], side, 0.133, 0x245c5c, 0x69b191)
      }
      const comb = s.joint(head, 'crest', [0, 0.151, -0.103])
      fin(s, comb, [0, 0, 0], [0, -1.57, 0.03], [[-0.243, -0.072], [-0.149, 0.119], [-0.089, 0.313], [0.011, 0.193],
        [0.135, 0.343], [0.236, 0.224], [0.341, 0.257], [0.339, 0.022], [0.227, -0.13], [0.047, -0.166]],
      [[-0.089, 0.313], [0.135, 0.343], [0.341, 0.257], [0.339, 0.022]], finRed, 0xf5aa5c)
      const glass = webHand(s, body, -1, [-0.275, 0.153, 0.029], [-0.184, 0.031, 0.158], [-0.141, 0.342, 0.19], hide, mint)
      const scope = s.group(glass, [-0.04, 0.079, 0.088], [1.44, 0.18, 0.28])
      s.lathe(scope, 0x465463, [0, 0, 0], [[0.063, -0.235], [0.084, -0.196], [0.074, 0], [0.113, 0.113],
        [0.115, 0.275], [0.092, 0.277], [0.08, 0.211]], undefined, 'metal')
      for (const [y, r] of [[-0.207, 0.077], [0.007, 0.088], [0.251, 0.11]] as const) {
        s.torus(scope, brass, [0, y, 0], r, 0.019, horizontal, 'trim')
      }
      s.disc(scope, 0x89eddf, [0, 0.27, 0], [0.082, 0.082, 0.017], undefined, 'glow')
      const wave = webHand(s, body, 1, [0.278, 0.121, 0.006], [0.15, -0.126, -0.023], [0.278, 0.072, 0.122], hide, mint)
      s.torus(wave, rope, [0, -0.02, -0.039], 0.086, 0.021, [0.29, 0, -0.4])
      s.tube(body, rope, [[0.22, 0.276, -0.16], [0.209, 0.291, 0.133], [-0.072, -0.041, 0.342],
        [-0.245, -0.27, 0.181], [-0.256, -0.27, -0.158]], 0.031)
      s.ellipsoid(body, 0xc2855f, [-0.282, -0.234, -0.128], [0.167, 0.17, 0.117], [0.25, 0.29, -0.21])
      s.ellipsoid(body, bone, [-0.344, -0.204, -0.213], [0.095, 0.07, 0.077], [0.51, 0, 0.42])
    },
  },
  BGS_030: { // King Bagurgle
    height: 2.19, span: 1.94, motion: 'stride',
    build(s) {
      const hide = 0x528c7c
      const belly = 0xc1bc77
      const burgundy = 0x7f315a
      const velvet = 0xb54875
      webFoot(s, -1, [-0.269, 0.651, 0], [-0.236, -0.252, 0.058], [-0.219, -0.571, -0.033], hide, belly, 0.163)
      webFoot(s, 1, [0.277, 0.647, -0.034], [0.216, -0.247, 0.093], [0.178, -0.565, 0.122], hide, belly, 0.16)
      const body = s.group(s.root, [0, 0.956, 0], [0.01, 0.107, 0.024])
      s.ellipsoid(body, hide, [0, -0.076, -0.042], [0.459, 0.552, 0.359])
      s.ellipsoid(body, belly, [0, -0.099, 0.186], [0.414, 0.435, 0.26])
      scutes(s, body, [0, -0.076, -0.042], [0.459, 0.552, 0.359], [0x649986, 0x83ad8a])
      s.relief(body, burgundy, [[-0.341, 0.259], [0.341, 0.259], [0.453, -0.256], [0.571, -0.72], [0.282, -0.826],
        [-0.158, -0.859], [-0.513, -0.68], [-0.416, -0.235]], 0.085, [0, 0.09, -0.288], [0.27, 0, 0.04])
      s.tube(body, velvet, [[-0.333, 0.328, -0.211], [-0.44, -0.088, -0.347], [-0.474, -0.422, -0.433],
        [-0.285, -0.644, -0.51], [0.278, -0.656, -0.51], [0.506, -0.592, -0.48], [0.422, -0.105, -0.362],
        [0.323, 0.322, -0.216]], [0.039, 0.043, 0.044, 0.043, 0.044, 0.044, 0.042, 0.039])
      s.ellipsoid(body, burgundy, [0, 0.257, -0.031], [0.491, 0.156, 0.364])
      s.torus(body, gold, [0, 0.318, -0.009], 0.309, 0.043, [1.43, -0.06, 0], 'trim')
      for (let i = -2; i <= 2; i++) {
        s.facet(body, i === 0 ? 0x83f4d7 : gold, [i * 0.141, 0.211 + i * i * 0.014, 0.386 - i * i * 0.022],
          [0.059, i === 0 ? 0.118 : 0.061, 0.049], [0, i * 0.17, i * -0.11], i === 0 ? 'glow' : 'trim')
      }
      const head = s.joint(body, 'head', [0, 0.441, 0.073], 0, [0.005, -0.01, -0.061])
      fishSkull(s, head, hide, [0, 0.017, 0], [0.399, 0.29, 0.314])
      mouth(s, head, [0, -0.127, 0.185], 0.301, 0.192, 0x7bc395, 0xc6d09b, 0.064, 4)
      for (const side of sides) {
        fishEye(s, head, [side * 0.304, 0.086, 0.173], 0.114, 0x6fac90, 0xffaf70, side * 0.65,
          { lid: hide, squint: 0.59 })
        fin(s, head, [side * 0.3, -0.052, -0.107], [-0.68, side * 0.61, 0], [[0, -0.087], [side * 0.15, 0.132],
          [side * 0.377, 0.215], [side * 0.314, 0.06], [side * 0.389, -0.037], [side * 0.259, -0.123]],
        [[side * 0.377, 0.215], [side * 0.389, -0.037], [side * 0.259, -0.123]], 0xa9608c, 0xe9979e)
        s.torus(head, gold, [side * 0.343, -0.148, 0.001], 0.064, 0.02, [0.33, side * 0.76, 0], 'trim')
      }
      const crown = s.group(head, [0, 0.245, -0.058], [0.03, 0.17, -0.088])
      s.lathe(crown, gold, [0, 0, 0], [[0.25, -0.069], [0.291, -0.061], [0.32, 0.052], [0.353, 0.184],
        [0.321, 0.208], [0.28, 0.079], [0.25, -0.044]], undefined, 'trim')
      s.torus(crown, 0xffee9c, [0, -0.029, 0], 0.294, 0.024, horizontal, 'trim')
      s.ellipsoid(crown, burgundy, [0, 0.07, 0], [0.285, 0.156, 0.277])
      for (let i = 0; i < 7; i++) {
        const angle = (i * 2 * Math.PI) / 7
        const panel = s.group(crown, [Math.sin(angle) * 0.313, 0.123, Math.cos(angle) * 0.313], [0.22, angle, 0])
        s.relief(panel, gold, [[-0.107, -0.056], [-0.113, 0.049], [-0.071, 0.128], [0, 0.231], [0.071, 0.128],
          [0.113, 0.049], [0.107, -0.056]], 0.04, [0, 0, 0], undefined, 'trim')
        s.facet(panel, i % 2 ? 0xe55b7b : 0x9ff5d6, [0, 0.077, 0.044], [0.04, 0.071, 0.031], undefined, 'glow')
      }
      const claw = webHand(s, body, -1, [-0.384, 0.178, -0.029], [-0.138, -0.178, 0.013], [-0.102, -0.154, 0.323], hide, belly, 0.12)
      s.relief(claw, brass, [[-0.171, -0.022], [-0.132, 0.105], [0, 0.138], [0.126, 0.086], [0.179, -0.022],
        [0.037, -0.098], [-0.086, -0.09]], 0.059, [0, 0.061, 0.147], [0.19, 0.22, 0], 'trim')
      s.ellipsoid(claw, 0xffe6b8, [0, 0.194, 0.165], [0.092, 0.09, 0.084], undefined, 'metal')
      const grip = webHand(s, body, 1, [0.378, 0.174, 0], [0.18, -0.125, 0.06], [0.213, 0.06, 0.206], hide, belly, 0.107)
      const trident = s.group(grip, [0.043, 0.029, 0.079], [0.16, 0.13, -0.074])
      haft(s, trident, -0.93, 0.616, 0x6d4660, 0.047)
      s.disc(trident, gold, [0, 0.55, 0], [0.074, 0.05, 0.164], undefined, 'trim')
      for (const side of sides) {
        s.tube(trident, gold, [[0, 0.575, 0], [side * 0.166, 0.676, 0], [side * 0.221, 0.833, -0.033],
          [side * 0.211, 0.968, -0.06]], [0.045, 0.049, 0.037, 0.008], 'trim')
      }
      s.facet(trident, 0x87e6b6, [0, 0.835, -0.004], [0.079, 0.224, 0.055], undefined, 'glow')
    },
  },
  BGS_068: { // Holy Mackerel
    height: 2.15, lift: 0.08, motion: 'hover',
    build(s) {
      const pearl = 0xb3dbda
      const blue = 0x437a9c
      const cloth = 0xf0e0b7
      webFoot(s, -1, [-0.196, 0.716, -0.038], [-0.103, -0.252, 0.052], [-0.142, -0.564, -0.045], blue, cloth, 0.114)
      webFoot(s, 1, [0.194, 0.703, 0.004], [0.102, -0.231, -0.026], [0.116, -0.495, 0.08], blue, cloth, 0.111)
      const body = s.group(s.root, [0, 1.078, 0], [-0.108, -0.123, 0.045])
      s.ellipsoid(body, blue, [0, 0, -0.034], [0.324, 0.48, 0.271])
      s.ellipsoid(body, pearl, [0, 0.021, 0.15], [0.281, 0.435, 0.203])
      s.lathe(body, 0x43558b, [0, -0.21, -0.008], [[0.34, -0.515], [0.376, -0.406], [0.303, -0.253],
        [0.28, -0.052], [0.329, 0.061]])
      s.torus(body, gold, [0, -0.638, -0.008], 0.36, 0.032, horizontal, 'trim')
      s.relief(body, cloth, [[-0.112, 0.118], [-0.206, 0.034], [-0.185, -0.422], [-0.123, -0.742], [0, -0.642],
        [0.123, -0.742], [0.185, -0.422], [0.206, 0.034], [0.112, 0.118]], 0.06, [0, 0.01, 0.276])
      s.facet(body, gold, [0, -0.234, 0.324], [0.104, 0.188, 0.036], undefined, 'trim')
      s.facet(body, 0xfff4be, [0, -0.234, 0.363], [0.054, 0.099, 0.033], undefined, 'glow')
      const head = s.joint(body, 'head', [0, 0.416, 0.041], 0, [0.039, -0.15, 0.048])
      fishSkull(s, head, blue, [0, 0.041, -0.043], [0.296, 0.305, 0.288])
      s.ellipsoid(head, pearl, [0, -0.012, 0.101], [0.252, 0.238, 0.228], undefined, 'hide')
      mouth(s, head, [0, -0.105, 0.224], 0.172, 0.153, pearl, cloth, 0.043, 0)
      for (const side of sides) {
        fishEye(s, head, [side * 0.234, 0.097, 0.149], 0.088, pearl, 0xeac766, side * 0.68,
          { lid: 0x8eb7bc, squint: 0.31 })
        gills(s, head, [side * 0.266, -0.067, 0.087], side, 0.154, 0x497384, 0xadd6d3)
        const mantle = s.joint(body, 'wing', [side * 0.196, 0.215, -0.154], side, [0.47, side * 0.33, 0])
        fin(s, mantle, [0, 0, 0], [0, 0, 0], [[0, -0.121], [side * 0.156, 0.218], [side * 0.267, 0.368],
          [side * 0.519, 0.44], [side * 0.477, 0.252], [side * 0.616, 0.239], [side * 0.488, 0.096],
          [side * 0.55, 0.053], [side * 0.388, -0.091], [side * 0.194, -0.09]],
        [[side * 0.519, 0.44], [side * 0.616, 0.239], [side * 0.55, 0.053], [side * 0.388, -0.091]], cloth, gold)
      }
      const nimbus = s.joint(head, 'crest', [0, 0.24, -0.11])
      s.torus(nimbus, gold, [0, 0.147, 0], 0.263, 0.029, [0.44, 0, 0], 'trim')
      s.torus(nimbus, 0xffeaa3, [0, 0.147, 0.031], 0.238, 0.017, [0.44, 0, 0], 'glow')
      s.facet(nimbus, 0xfff2a6, [0, 0.414, 0.1], [0.05, 0.105, 0.04], undefined, 'glow')
      const blessing = webHand(s, body, -1, [-0.276, 0.116, 0], [-0.127, -0.129, 0.04], [-0.264, 0.003, 0.238], blue, pearl)
      s.torus(blessing, 0xffe7a1, [0.005, 0.085, 0.147], 0.093, 0.018, [0.51, 0, 0.18], 'glow')
      const grip = webHand(s, body, 1, [0.274, 0.142, 0], [0.128, -0.18, 0.062], [0.223, -0.078, 0.241], blue, pearl)
      const scepter = s.group(grip, [0.048, 0.028, 0.071], [0.14, 0.1, -0.17])
      haft(s, scepter, -0.73, 0.658, 0x5b4976, 0.045)
      const fish = s.group(scepter, [0, 0.67, 0.007], [0.105, -0.19, -0.235])
      s.ellipsoid(fish, gold, [0, 0, 0], [0.109, 0.209, 0.092], undefined, 'trim')
      s.ellipsoid(fish, 0xdcfbdb, [0, 0.015, 0.053], [0.077, 0.155, 0.051], undefined, 'glow')
      s.relief(fish, gold, [[0, -0.092], [-0.163, -0.221], [-0.099, -0.035], [-0.038, 0.028], [0.039, 0.028],
        [0.105, -0.036], [0.168, -0.218]], 0.051, [0, -0.128, 0], undefined, 'trim')
      s.relief(fish, gold, [[-0.082, 0.103], [-0.153, 0.118], [-0.119, 0.039], [-0.057, 0.018]],
        0.038, [0, 0.011, 0.01], undefined, 'trim')
      s.ellipsoid(fish, iron, [0, 0.103, 0.093], [0.028, 0.024, 0.016])
      s.tube(fish, brass, [[-0.052, 0.057, 0.105], [0, 0.018, 0.113], [0.051, 0.056, 0.096]], 0.012, 'trim')
    },
  },
  BT_010: { // Felfin Navigator
    height: 2.04, motion: 'stride',
    build(s) {
      const hide = 0x5b9576
      const jade = 0x9bc67d
      const coat = 0x254a55
      const pigment = 0x4b7273
      webFoot(s, -1, [-0.203, 0.733, 0], [-0.15, -0.31, -0.046], [-0.206, -0.659, -0.21], hide, jade, 0.126)
      webFoot(s, 1, [0.194, 0.749, 0.027], [0.106, -0.289, 0.186], [0.13, -0.672, 0.251], hide, jade, 0.128)
      const body = s.group(s.root, [0, 1.033, 0], [0.021, 0.241, -0.067])
      s.ellipsoid(body, coat, [0, -0.009, -0.024], [0.33, 0.464, 0.283])
      s.ellipsoid(body, jade, [0.009, 0.092, 0.129], [0.207, 0.348, 0.166])
      for (const side of sides) {
        s.relief(body, pigment, [[0, 0.177], [side * 0.139, 0.3], [side * 0.246, 0.193], [side * 0.199, 0.039],
          [side * 0.123, 0.093], [side * 0.058, -0.266]], 0.052, [side * 0.051, -0.023, 0.199], [0, side * 0.38, 0])
        s.relief(body, 0x28525a, [[-0.12, 0.123], [0.113, 0.112], [0.172, -0.352], [0.085, -0.449],
          [-0.083, -0.402]], 0.058, [side * 0.233, -0.189, -0.147], [0.32, side * -0.56, side * 0.22])
        for (const y of [-0.177, -0.081, 0.016]) s.disc(body, brass, [side * 0.112, y, 0.277], [0.032, 0.032, 0.026],
          [1.52, 0, side * 0.26], 'trim')
      }
      s.torus(body, 0x704e46, [0, -0.227, 0.005], 0.284, 0.036, [1.52, 0.06, -0.08])
      s.bevel(body, gold, [0.047, -0.203, 0.295], [0.142, 0.108, 0.057], [0, 0.15, -0.04], 'trim')
      const head = s.joint(body, 'head', [0.012, 0.382, 0.035], 0, [-0.074, -0.262, 0.036])
      fishSkull(s, head, hide, [0, 0.026, -0.024], [0.317, 0.265, 0.251])
      mouth(s, head, [0, -0.102, 0.19], 0.221, 0.187, 0x84b88a, jade, 0.052, 3)
      for (const side of sides) {
        fishEye(s, head, [side * 0.247, 0.093, 0.136], 0.098, 0x6ea884, 0xcaf388, side * 0.75,
          { lid: hide, squint: 0.47, gaze: -0.065, gleaming: true })
        fin(s, head, [side * 0.24, -0.024, -0.082], [0.353, side * -0.748, 0], [[0, -0.075], [side * 0.139, 0.083],
          [side * 0.373, 0.131], [side * 0.28, 0.002], [side * 0.335, -0.074], [side * 0.197, -0.147]],
        [[side * 0.373, 0.131], [side * 0.335, -0.074], [side * 0.197, -0.147]], 0x4b8d78, 0xa3b578)
      }
      const hat = s.group(head, [0.025, 0.151, -0.023], [0.203, 0.125, -0.13])
      s.ellipsoid(hat, coat, [0, 0.078, 0], [0.218, 0.18, 0.183])
      const brim = [[-0.404, 0.08], [-0.31, 0.154], [-0.16, 0.089], [0, 0.153], [0.167, 0.089], [0.315, 0.141],
        [0.391, 0.052], [0.281, -0.041], [0.041, -0.065], [-0.244, -0.043]] as const
      s.relief(hat, brass, brim, 0.06, [0, 0, 0.081], [-0.47, 0, 0], 'trim')
      s.relief(hat, coat, brim.map(([x, y]) => [x * 0.938, y * 0.81] as const), 0.043, [0, 0, 0.108], [-0.47, 0, 0])
      s.facet(hat, 0xc3f27f, [0, 0.081, 0.141], [0.045, 0.066, 0.028], [0.19, 0, -0.034], 'glow')
      const chartHand = webHand(s, body, -1, [-0.279, 0.111, 0], [-0.143, -0.196, 0.041], [-0.109, -0.079, 0.255], hide, jade)
      const chart = s.group(chartHand, [-0.029, 0.09, 0.072], [-0.92, 0.16, -0.194])
      s.relief(chart, 0xe5ca91, [[-0.19, 0.118], [0.163, 0.119], [0.186, -0.062], [0.139, -0.13], [-0.184, -0.111]],
        0.039, [0, 0, 0])
      s.tube(chart, 0x567b7c, [[-0.139, -0.067, 0.03], [-0.07, 0.042, 0.031], [0.042, 0.06, 0.033], [0.143, 0.004, 0.031]],
        [0.012, 0.013, 0.014, 0.009])
      for (const side of sides) s.tube(chart, rope, [[-0.18, side * 0.109, 0], [0.001, side * 0.116, -0.017],
        [0.186, side * 0.116, 0]], [0.032, 0.034, 0.029])
      const guide = webHand(s, body, 1, [0.28, 0.129, 0.019], [0.164, -0.074, 0.109], [0.252, 0.17, 0.194], hide, jade, 0.099)
      const sextant = s.group(guide, [0.067, 0.057, 0.11], [0.312, 0.157, -0.24])
      s.tube(sextant, brass, [[-0.153, 0.176, 0], [-0.182, 0.006, 0], [-0.062, -0.134, 0], [0.115, -0.154, 0],
        [0.246, -0.059, 0]], [0.027, 0.048, 0.053, 0.049, 0.027], 'trim')
      s.tube(sextant, iron, [[-0.15, 0.177, 0], [-0.011, 0.13, 0], [0.246, -0.056, 0]], 0.033, 'metal')
      s.tube(sextant, brass, [[-0.061, -0.126, 0.034], [-0.014, 0.046, 0.041], [0.124, 0.189, 0.029]], 0.025, 'metal')
      s.disc(sextant, gold, [-0.015, 0.123, 0.029], [0.053, 0.053, 0.067], horizontal, 'trim')
      s.ellipsoid(sextant, 0x8ad8bc, [0.122, 0.195, 0.037], [0.041, 0.042, 0.04], undefined, 'glow')
    },
  },
  DAL_077: { // Toxfin
    height: 1.95, span: 1.96, motion: 'slither',
    build(s) {
      const hide = 0x517445
      const ochre = 0xb5b856
      const wine = 0x834c68
      const acid = 0xbcf761
      s.tube(s.root, hide, [[-0.507, 0.112, -0.327], [-0.24, 0.228, -0.205], [0.185, 0.27, -0.277],
        [0.393, 0.512, -0.109], [0.309, 0.836, 0.111], [0.115, 1.191, 0.119]],
      [0.098, 0.19, 0.228, 0.257, 0.265, 0.208])
      s.tube(s.root, ochre, [[-0.46, 0.139, -0.221], [-0.184, 0.221, -0.043], [0.228, 0.276, -0.068],
        [0.473, 0.474, 0.095], [0.405, 0.822, 0.347], [0.133, 1.135, 0.306]], [0.019, 0.074, 0.087, 0.101, 0.116, 0.064])
      for (const [x, y, z, turn] of [[-0.167, 0.261, -0.012, -0.22], [0.01, 0.272, -0.022, -0.09],
        [0.208, 0.289, -0.027, 0.34], [0.385, 0.375, 0.091, 0.56], [0.464, 0.5, 0.163, 0.53], [0.457, 0.647, 0.26, 0.41]] as const) {
        s.relief(s.root, 0x939650, [[-0.055, 0.053], [0.054, 0.063], [0.067, -0.031], [0.016, -0.089],
          [-0.037, -0.078]], 0.033, [x, y, z], [0.28, turn, -turn * 1.4])
      }
      const tail = s.joint(s.root, 'tail', [-0.408, 0.165, -0.29], -1)
      s.tube(tail, hide, [[0, 0, 0], [-0.246, 0.02, 0.01], [-0.407, 0.111, 0.144], [-0.404, 0.229, 0.349]],
        [0.125, 0.104, 0.075, 0.012])
      fin(s, tail, [-0.289, 0.071, 0.1], [0.67, 0.51, -0.25], [[0, -0.039], [-0.246, 0.126], [-0.292, 0.311],
        [-0.167, 0.264], [-0.107, 0.345], [-0.014, 0.206], [0.064, 0.085]], [[-0.292, 0.311], [-0.107, 0.345]], wine, 0xc0737b)
      const mane = s.joint(s.root, 'crest', [0.192, 0.649, -0.217], 0, [0.19, 0.04, -0.16])
      fin(s, mane, [0, 0, 0], [0, Math.PI / 2, 0], [[-0.21, -0.23], [-0.259, 0.146], [-0.218, 0.315],
        [-0.249, 0.558], [-0.102, 0.739], [0.063, 0.823], [0.035, 0.514], [0.159, 0.569], [0.1, 0.336],
        [0.203, 0.35], [0.17, 0.126], [0.07, -0.27]], [[0.063, 0.823], [0.159, 0.569], [0.203, 0.35]], wine, 0xc57783)
      const head = s.joint(s.root, 'head', [0.138, 1.274, 0.179], 0, [0.076, -0.27, 0.22])
      fishSkull(s, s.group(head, [0, 0.055, 0], [0.25, 0, 0]), hide, [0, 0, 0], [0.234, 0.255, 0.32])
      s.ellipsoid(head, 0x668e4d, [0.006, 0.002, 0.223], [0.182, 0.131, 0.227], [0.15, 0, 0], 'hide')
      mouth(s, head, [0.004, -0.106, 0.281], 0.176, 0.232, 0x7c9d58, ochre, 0.071, 5)
      for (const side of sides) {
        fishEye(s, head, [side * 0.186, 0.089, 0.142], 0.076, 0x73944f, acid, side * 0.85,
          { lid: 0x486548, squint: 0.82, gleaming: true })
        gills(s, head, [side * 0.228, 0.026, 0.01], side, 0.153, 0x354936, 0x7d9852)
        s.tube(head, 0xc3a876, [[side * 0.097, -0.047, 0.41], [side * 0.211, -0.101, 0.519],
          [side * 0.3, -0.196, 0.51]], [0.026, 0.019, 0.005])
        const spike = s.joint(s.root, 'arm', [0.196 + side * 0.19, 0.981, 0.122], side)
        fin(s, spike, [0, 0, 0], [0.6, side * -0.5, -side * 0.04], [[0, -0.08], [side * 0.111, 0.076],
          [side * 0.355, 0.25], [side * 0.309, 0.083], [side * 0.341, -0.052], [side * 0.201, -0.136]],
        [[side * 0.355, 0.25], [side * 0.341, -0.052], [side * 0.201, -0.136]], wine, 0xce9d78)
      }
      const harness = s.group(s.root, [0.302, 0.779, 0.201], [-0.16, 0.198, 0.429])
      s.torus(harness, 0x63503e, [0, 0, 0], 0.225, 0.043, [1.4, 0.2, 0])
      for (const [x, h] of [[-0.121, 0.181], [0.005, 0.234], [0.139, 0.165]] as const) {
        const vial = s.group(harness, [x, -0.053, 0.216], [0.082, x * 1.2, x * -2.4 + 0.064])
        s.lathe(vial, 0x4c595d, [0, 0, 0], [[0, -h * 0.52], [0.054, -h * 0.4], [0.055, 0.051], [0.025, h * 0.59]])
        s.ellipsoid(vial, acid, [0, -0.018, 0.031], [0.044, h * 0.44, 0.035], undefined, 'glow')
        s.disc(vial, brass, [0, h * 0.5, 0], [0.032, 0.034, 0.05], undefined, 'trim')
      }
    },
  },
  EX1_062: { // Old Murk-Eye
    height: 1.96, span: 1.94, motion: 'prowl',
    build(s) {
      const hide = 0x7f7852
      const silt = 0xb3a073
      const rust = 0xac5e4d
      const kelp = 0x5a6a4c
      webFoot(s, -1, [-0.238, 0.641, -0.019], [-0.209, -0.22, -0.052], [-0.253, -0.561, -0.226], hide, silt, 0.151)
      webFoot(s, 1, [0.229, 0.655, 0.023], [0.188, -0.193, 0.188], [0.202, -0.571, 0.225], hide, silt, 0.154)
      const body = s.group(s.root, [0, 0.919, -0.033], [0.326, 0.12, 0.091])
      s.ellipsoid(body, hide, [0, -0.009, -0.052], [0.424, 0.49, 0.352])
      s.ellipsoid(body, silt, [0.027, -0.094, 0.156], [0.36, 0.335, 0.236])
      scutes(s, body, [0, -0.009, -0.052], [0.424, 0.49, 0.352], [0xaa895d, 0x9a9867])
      const tail = s.joint(body, 'tail', [0, -0.21, -0.283])
      s.tube(tail, hide, [[0, 0, 0], [-0.107, -0.027, -0.261], [-0.253, 0.17, -0.376], [-0.37, 0.246, -0.397]],
        [0.172, 0.144, 0.081, 0.022])
      for (const [x, y, z, r] of [[-0.29, 0.169, -0.292, 0.085], [-0.191, 0.248, -0.354, 0.117], [-0.057, 0.286, -0.363, 0.075],
        [0.019, 0.211, -0.397, 0.077], [0.128, 0.249, -0.359, 0.113]] as const) {
        s.disc(body, 0x93735a, [x, y, z], [r, r * 0.78, r * 0.82], [-0.91, x * -2.1, 0.21])
        s.torus(body, bone, [x, y + r * 0.35, z - r * 0.32], r * 0.69, r * 0.16, [0.581, x * -2.1, 0.21])
      }
      const head = s.joint(body, 'head', [0.037, 0.4, 0.172], 0, [-0.308, -0.211, -0.083])
      fishSkull(s, head, hide, [0, 0.036, -0.028], [0.416, 0.284, 0.339])
      mouth(s, head, [0.019, -0.099, 0.191], 0.31, 0.197, 0xa69064, silt, 0.063, 2)
      fishEye(s, head, [0.309, 0.112, 0.139], 0.118, 0xb39764, 0xf0a14d, 0.7, { lid: kelp, squint: 0.74 })
      s.ellipsoid(head, 0xa09373, [-0.304, 0.102, 0.148], [0.13, 0.123, 0.11], [0, -0.57, -0.26])
      s.ellipsoid(head, 0xb7cebf, [-0.345, 0.096, 0.218], [0.089, 0.084, 0.053], [0, -0.62, 0])
      s.ellipsoid(head, 0x819f9b, [-0.377, 0.084, 0.249], [0.043, 0.055, 0.022], [0, -0.62, -0.20])
      s.tube(head, silt, [[-0.401, 0.129, 0.195], [-0.362, 0.154, 0.239], [-0.302, 0.138, 0.255]],
        [0.012, 0.025, 0.014])
      s.tube(head, 0x72574c, [[-0.385, 0.205, 0.197], [-0.363, 0.131, 0.254], [-0.304, 0.024, 0.244]],
        [0.015, 0.021, 0.012])
      for (const side of sides) {
        gills(s, head, [side * 0.385, -0.04, 0.047], side, 0.183, 0x534b3e, 0xa69965)
        s.tube(head, kelp, [[side * 0.254, -0.135, 0.256], [side * 0.277, -0.226, 0.268],
          [side * 0.198, -0.363, 0.307], [side * 0.271, -0.464, 0.276]], [0.062, 0.059, 0.036, 0.009])
      }
      const crest = s.joint(head, 'crest', [0, 0.175, -0.12], 0, [0.21, 0.12, -0.18])
      fin(s, crest, [0, 0, 0], [0, -1.57, 0], [[-0.226, -0.084], [-0.257, 0.154], [-0.122, 0.276],
        [0.007, 0.199], [0.034, 0.312], [0.11, 0.217], [0.193, 0.302], [0.249, 0.141], [0.32, 0.106],
        [0.282, -0.176], [0.086, -0.142]], [[-0.122, 0.276], [0.034, 0.312], [0.193, 0.302], [0.32, 0.106]], rust, 0xd58c6c)
      const empty = webHand(s, body, -1, [-0.339, 0.082, 0.052], [-0.158, -0.241, 0.12], [-0.169, -0.24, 0.342], hide, silt, 0.114)
      s.torus(empty, brass, [0, 0, -0.074], 0.113, 0.029, [0.59, -0.1, -0.25], 'metal')
      const grip = webHand(s, body, 1, [0.354, 0.115, 0.015], [0.145, -0.175, 0.147], [0.162, -0.105, 0.345], hide, silt, 0.118)
      const cane = s.group(grip, [0.052, 0.024, 0.101], [0.185, 0.26, -0.146])
      s.tube(cane, 0x815a49, [[0.096, -0.777, 0.052], [0.032, -0.464, -0.024], [0.018, -0.103, 0.004],
        [-0.07, 0.254, 0.089], [-0.21, 0.324, 0.081], [-0.258, 0.225, 0.064]], [0.062, 0.061, 0.056, 0.081, 0.075, 0.039])
      s.tube(cane, 0xca8864, [[-0.095, 0.135, 0.07], [-0.128, 0.234, 0.096], [-0.054, 0.356, 0.134],
        [-0.083, 0.424, 0.187]], [0.037, 0.041, 0.029, 0.018])
      s.torus(cane, rope, [0.031, -0.109, 0.013], 0.066, 0.02, [1.43, 0.15, 0.34])
    },
  },
  EX1_103: { // Coldlight Seer
    height: 2.14, lift: 0.052, motion: 'hover',
    build(s) {
      const hide = 0x3f5388
      const belly = 0x85aeb9
      const silk = 0x487884
      const glow = 0x8bf6f5
      webFoot(s, -1, [-0.188, 0.672, 0.029], [-0.088, -0.254, 0.011], [-0.137, -0.52, 0.077], hide, belly, 0.114)
      webFoot(s, 1, [0.193, 0.686, -0.035], [0.081, -0.231, -0.071], [0.125, -0.533, -0.123], hide, belly, 0.114)
      const body = s.group(s.root, [0, 1.018, -0.044], [-0.07, 0.185, -0.047])
      s.ellipsoid(body, hide, [0, -0.064, 0], [0.307, 0.493, 0.284])
      s.ellipsoid(body, belly, [0.003, 0.008, 0.163], [0.235, 0.338, 0.165])
      s.torus(body, 0x2a3c60, [0, -0.211, 0.018], 0.272, 0.038, horizontal)
      for (const side of sides) {
        s.relief(body, silk, [[0, 0.267], [side * 0.21, 0.317], [side * 0.257, 0.188], [side * 0.188, -0.184],
          [side * 0.127, -0.56], [side * 0.037, -0.444]], 0.05, [side * 0.052, -0.06, 0.179], [0, side * 0.31, 0])
        s.tube(body, 0x9ce5d4, [[side * 0.227, 0.232, 0.275], [side * 0.189, -0.013, 0.323],
          [side * 0.172, -0.392, 0.267]], [0.02, 0.024, 0.009])
        for (const y of [-0.103, 0.027, 0.152]) {
          s.ellipsoid(body, glow, [side * 0.136, y, 0.328], [0.035, 0.035, 0.023], undefined, 'glow')
        }
      }
      const head = s.joint(body, 'head', [0, 0.393, 0.085], 0, [-0.145, 0.274, 0.082])
      fishSkull(s, head, hide, [0, 0.064, -0.027], [0.31, 0.247, 0.281])
      mouth(s, head, [0, -0.091, 0.175], 0.217, 0.202, 0x627da1, belly, 0.061, 6)
      for (const side of sides) {
        fishEye(s, head, [side * 0.228, 0.118, 0.125], 0.106, 0x608aa5, glow, side * 0.68,
          { lid: 0x50658f, squint: 0.37, gaze: 0.08, gleaming: true })
        gills(s, head, [side * 0.281, -0.019, 0.023], side, 0.126, 0x303f68, 0x628b9f)
        const filaments = s.joint(head, 'wing', [side * 0.243, -0.02, -0.11], side, [0.6, side * 0.39, 0])
        fin(s, filaments, [0, 0, 0], [0, 0, 0], [[0, -0.083], [side * 0.129, 0.179], [side * 0.348, 0.329],
          [side * 0.25, 0.191], [side * 0.46, 0.224], [side * 0.334, 0.117], [side * 0.472, 0.086],
          [side * 0.277, -0.101], [side * 0.125, -0.138]],
        [[side * 0.348, 0.329], [side * 0.46, 0.224], [side * 0.472, 0.086], [side * 0.277, -0.101]], 0x45688e, 0x7fcbd0)
      }
      const lure = s.joint(head, 'crest', [0, 0.211, -0.05])
      s.tube(lure, 0x5e90a6, [[0, 0, 0], [-0.037, 0.259, -0.023], [-0.03, 0.426, 0.188], [0.045, 0.306, 0.352]],
        [0.058, 0.037, 0.025, 0.016])
      s.ellipsoid(lure, glow, [0.045, 0.287, 0.365], [0.071, 0.086, 0.068], undefined, 'glow')
      s.torus(lure, 0xc4fff4, [0.045, 0.283, 0.365], 0.092, 0.013, [0.44, 0.29, -0.66], 'glow')
      const light = webHand(s, body, -1, [-0.254, 0.138, 0], [-0.19, -0.128, 0.055], [-0.288, 0.023, 0.254], hide, belly, 0.085)
      for (const [x, y, z, r] of [[-0.112, 0.164, 0.112, 0.047], [0.071, 0.217, 0.215, 0.066],
        [-0.044, 0.306, 0.13, 0.045]] as const) {
        const mote = s.joint(light, 'orbit', [x, y, z])
        s.torus(mote, glow, [0, 0, 0], r, 0.012, [0.3, -0.19, 0.13], 'glow')
        s.facet(mote, 0xb3faff, [0, 0, 0], [r * 0.48, r * 0.68, r * 0.42], undefined, 'glow')
      }
      const grip = webHand(s, body, 1, [0.249, 0.143, -0.021], [0.134, -0.11, 0.019], [0.217, -0.056, 0.203], hide, belly)
      const staff = s.group(grip, [0.035, 0.035, 0.076], [0.13, -0.27, -0.31])
      haft(s, staff, -0.768, 0.653, 0x645572)
      s.tube(staff, 0x829fc9, [[0.02, 0.514, 0], [-0.17, 0.635, 0.012], [-0.161, 0.835, 0.047],
        [0.032, 0.955, 0.019], [0.163, 0.818, -0.019], [0.104, 0.698, -0.05]], [0.044, 0.053, 0.051, 0.035, 0.028, 0.008], 'metal')
      s.facet(staff, glow, [-0.023, 0.776, 0.032], [0.086, 0.129, 0.082], [0.18, 0, 0.29], 'glow')
      s.torus(staff, brass, [-0.025, 0.778, 0.022], 0.133, 0.015, [0.96, 0.04, -0.52], 'trim')
    },
  },
  EX1_506: { // Murloc Tidehunter
    height: 1.99, span: 1.99, motion: 'stalk',
    build(s) {
      const hide = 0x2b8599
      const scales = 0x43a8a0
      const belly = 0xc8bb7d
      const sail = 0xd36d46
      webFoot(s, -1, [-0.192, 0.687, 0.02], [-0.189, -0.241, 0.173], [-0.255, -0.608, 0.242], hide, belly, 0.128)
      webFoot(s, 1, [0.203, 0.722, -0.05], [0.205, -0.259, -0.101], [0.278, -0.644, -0.261], hide, belly, 0.131)
      const body = s.group(s.root, [0, 0.984, 0.041], [0.305, 0.31, -0.158])
      s.ellipsoid(body, hide, [0, 0.031, -0.028], [0.326, 0.471, 0.303])
      s.ellipsoid(body, belly, [0, -0.079, 0.167], [0.235, 0.345, 0.167])
      scutes(s, body, [0, 0.031, -0.028], [0.326, 0.471, 0.303], [scales, 0x6abda4])
      const tail = s.joint(body, 'tail', [-0.027, -0.281, -0.19], -1)
      s.tube(tail, hide, [[0, 0, 0], [-0.081, 0.045, -0.28], [-0.163, 0.155, -0.476], [-0.313, 0.265, -0.538]],
        [0.163, 0.137, 0.082, 0.013])
      fin(s, tail, [-0.187, 0.143, -0.437], [0.12, 0.84, 0.08], [[0, -0.13], [-0.14, 0.063], [-0.313, 0.229],
        [-0.289, 0.09], [-0.337, -0.013], [-0.262, -0.079]], [[-0.313, 0.229], [-0.337, -0.013]], sail, 0xe6a553)
      const head = s.joint(body, 'head', [0, 0.348, 0.17], 0, [-0.267, -0.38, 0.12])
      fishSkull(s, head, hide, [0, 0.048, -0.018], [0.3, 0.225, 0.266])
      mouth(s, head, [0, -0.096, 0.193], 0.248, 0.205, scales, belly, 0.055, 5)
      for (const side of sides) {
        fishEye(s, head, [side * 0.227, 0.118, 0.134], 0.095, scales, 0xfbc05f, side * 0.72,
          { lid: hide, squint: 0.51, gaze: -0.04 })
        gills(s, head, [side * 0.268, -0.035, 0.007], side, 0.139, 0x274b67, scales)
      }
      const dorsal = s.joint(head, 'crest', [0, 0.151, -0.071], 0, [0.06, 0.14, 0.167])
      for (const [x, y, z, h] of [[-0.078, 0.048, 0.104, 0.27], [0.068, 0.018, -0.102, 0.399]] as const) {
        fin(s, dorsal, [x, y, z], [-0.26, -1.37, x * 1.87], [[-0.112, -0.1], [-0.064, h * 0.46], [0.103, h],
          [0.264, h * 0.93], [0.191, h * 0.61], [0.208, -0.122]], [[0.103, h], [0.264, h * 0.93]], sail, 0xf4b16c)
      }
      const cast = webHand(s, body, -1, [-0.286, 0.141, 0.02], [-0.181, -0.116, 0.187], [-0.196, -0.038, 0.294], hide, belly)
      const net = s.group(cast, [-0.105, -0.022, 0.106], [-0.4, -0.07, -0.69])
      s.tube(net, rope, [[-0.084, 0.147, 0.036], [-0.192, 0.009, 0.083], [-0.183, -0.3, 0.014],
        [0.086, -0.382, -0.063], [0.204, -0.208, -0.064], [0.083, 0.151, 0.034]], [0.021, 0.026, 0.025, 0.026, 0.025, 0.018], 'hide')
      for (const offset of [-0.12, -0.045, 0.035, 0.113]) {
        s.tube(net, rope, [[offset * 0.63, 0.131, 0.045], [offset - 0.012, -0.096, 0.072], [offset * 1.25, -0.265, 0.021],
          [offset * 0.82 + 0.032, -0.351, -0.045]], 0.011, 'hide')
      }
      for (const y of [-0.026, -0.126, -0.221, -0.293]) {
        s.tube(net, rope, [[-0.166 - y * 0.067, y, 0.056], [-0.014, y - 0.045, 0.052], [0.153 + y * 0.04, y - 0.075, -0.046]], 0.012, 'hide')
      }
      for (const [x, y, z] of [[-0.175, -0.279, 0.016], [-0.085, -0.34, -0.017], [0.058, -0.381, -0.061],
        [0.176, -0.248, -0.063]] as const) s.ellipsoid(net, iron, [x, y, z], [0.037, 0.038, 0.037], undefined, 'metal')
      const grip = webHand(s, body, 1, [0.274, 0.124, -0.014], [0.168, -0.173, -0.052], [0.239, -0.048, 0.214], hide, belly)
      const spear = s.group(grip, [0.049, 0.041, 0.077], [1.1, 0.1, -0.37])
      haft(s, spear, -0.72, 0.67, 0x714b42, 0.041)
      s.relief(spear, 0x455c6b, [[-0.048, 0], [-0.079, 0.118], [-0.172, 0.181], [-0.097, 0.185],
        [-0.057, 0.278], [0.046, 0.422], [0.093, 0.281], [0.096, 0.14], [0.057, 0]],
      0.064, [0, 0.625, 0], undefined, 'metal')
      s.tube(spear, 0x82b6a8, [[0.003, 0.714, 0.036], [0.027, 0.856, 0.054], [0.042, 1.008, 0.036]],
        [0.022, 0.028, 0.008], 'metal')
    },
  },
  EX1_507: { // Murloc Warleader
    height: 2.15, span: 2.03, motion: 'stride',
    build(s) {
      const hide = 0x477987
      const belly = 0xc99a72
      const carapace = 0x753f55
      const coral = 0xd07161
      webFoot(s, -1, [-0.276, 0.669, 0.021], [-0.184, -0.27, 0.103], [-0.223, -0.594, 0.113], hide, belly, 0.162)
      webFoot(s, 1, [0.266, 0.667, -0.062], [0.196, -0.264, -0.07], [0.231, -0.589, -0.181], hide, belly, 0.158)
      const body = s.group(s.root, [0, 0.96, -0.016], [0.083, -0.23, 0.073])
      s.ellipsoid(body, hide, [0, 0.002, -0.038], [0.438, 0.507, 0.368])
      s.ellipsoid(body, belly, [0, -0.122, 0.146], [0.376, 0.334, 0.25])
      s.ellipsoid(body, carapace, [0, 0.179, 0.067], [0.431, 0.274, 0.36])
      scutes(s, body, [0, 0.002, -0.038], [0.438, 0.507, 0.368], [0x58878c, 0x749e97])
      s.relief(body, coral, [[-0.281, 0.196], [-0.113, 0.086], [0, 0.258], [0.108, 0.084], [0.277, 0.189],
        [0.176, -0.009], [0, -0.132], [-0.184, -0.019]], 0.063, [0, 0.098, 0.395])
      for (const side of sides) {
        s.tube(body, brass, [[side * 0.233, 0.137, 0.374], [side * 0.397, 0.224, 0.262],
          [side * 0.384, 0.313, -0.069]], [0.026, 0.042, 0.032], 'trim')
      }
      s.torus(body, 0x503c43, [0, -0.224, -0.013], 0.347, 0.049, horizontal)
      s.ellipsoid(body, brass, [0, -0.193, 0.411], [0.118, 0.091, 0.043], undefined, 'trim')
      s.facet(body, 0x82ccb8, [0, -0.193, 0.456], [0.063, 0.058, 0.027], undefined, 'metal')
      const head = s.joint(body, 'head', [0, 0.404, 0.076], 0, [-0.128, 0.065, 0.007])
      fishSkull(s, head, hide, [0, 0.027, 0], [0.367, 0.285, 0.301])
      mouth(s, head, [0, -0.102, 0.182], 0.274, 0.237, 0x629591, belly, 0.061, 4)
      const circlet = [[-0.302, 0.084], [-0.265, 0.254], [-0.113, 0.221], [0, 0.306], [0.104, 0.219],
        [0.27, 0.248], [0.304, 0.089], [0.13, 0.139], [0, 0.068], [-0.131, 0.141]] as const
      s.relief(head, carapace, circlet, 0.067, [0, 0.018, 0.227], [-0.03, 0, 0])
      s.facet(head, brass, [0, 0.203, 0.284], [0.059, 0.092, 0.036], undefined, 'trim')
      for (const side of sides) {
        fishEye(s, head, [side * 0.28, 0.09, 0.161], 0.108, 0x689390, 0xff7f53, side * 0.66,
          { lid: hide, squint: 0.78 })
        gills(s, head, [side * 0.324, -0.043, 0.027], side, 0.135, 0x374958, 0x70a39e)
        s.tube(head, bone, [[side * 0.274, 0.164, 0.005], [side * 0.4, 0.278, -0.014],
          [side * 0.499, 0.419, -0.079], [side * 0.482, 0.528, -0.142]], [0.085, 0.074, 0.045, 0.008])
        s.tube(head, bone, [[side * 0.18, 0.203, -0.155], [side * 0.258, 0.361, -0.239],
          [side * 0.364, 0.404, -0.325]], [0.067, 0.053, 0.01])
        fin(s, head, [side * 0.201, 0.163, -0.19], [0.38, side * 0.26, 0], [[0, -0.122], [side * 0.125, 0.184],
          [side * 0.311, 0.402], [side * 0.291, 0.22], [side * 0.365, 0.209], [side * 0.276, 0.092],
          [side * 0.311, -0.007], [side * 0.13, -0.1]], [[side * 0.311, 0.402], [side * 0.365, 0.209], [side * 0.311, -0.007]],
        carapace, coral)
        s.ellipsoid(body, carapace, [side * 0.37, 0.237, -0.036], [0.216, 0.137, 0.247], [0.14, side * 0.18, side * -0.39], 'metal')
        s.tube(body, coral, [[side * 0.403, 0.293, -0.076], [side * 0.508, 0.319, -0.09],
          [side * 0.572, 0.396, -0.165]], [0.061, 0.053, 0.01])
      }
      const raised = webHand(s, body, -1, [-0.369, 0.112, 0.01], [-0.166, -0.202, 0.048], [-0.229, -0.089, 0.298], hide, belly, 0.116)
      const buckler = s.group(raised, [-0.033, 0.059, 0.122], [0.08, -0.46, -0.31])
      s.ellipsoid(buckler, bone, [0, 0, 0], [0.223, 0.248, 0.088])
      s.ellipsoid(buckler, coral, [0, 0.009, 0.033], [0.195, 0.218, 0.083])
      for (const x of [-0.144, -0.071, 0.005, 0.082, 0.156]) {
        const rows = [[0.13, -0.166, 0.085, 0.008], [0.55, -0.035, 0.116, 0.019],
          [0.85, 0.084, 0.117, 0.016], [1, 0.196 - Math.abs(x) * 0.45, 0.086, 0.003]]
          .map(([factor, y, z, width]) => threeDigits.map((column): Point => [x * factor + column * width, y,
            z - x * x + (column === 0 ? 0.015 : 0)]))
        s.ribbon(buckler, 0xe99f78, rows, 'matte', 0.015)
      }
      const grip = webHand(s, body, 1, [0.381, 0.145, -0.008], [0.113, -0.101, 0.04], [0.24, 0.15, 0.186], hide, belly, 0.116)
      const axe = s.group(grip, [0.029, 0.03, 0.098], [0.22, 0.108, -0.362])
      haft(s, axe, -0.789, 0.45, 0x6a4d49, 0.05)
      s.relief(axe, bone, [[-0.067, 0.121], [0.126, 0.224], [0.352, 0.301], [0.368, 0.146], [0.291, -0.053],
        [0.174, -0.165], [0.085, -0.059], [-0.058, -0.102]], 0.081, [0, 0.419, 0], undefined, 'trim')
      s.relief(axe, carapace, [[-0.067, 0.121], [0.122, 0.185], [0.286, 0.224], [0.272, 0.094], [0.186, -0.064],
        [0.081, -0.051], [-0.058, -0.102]], 0.062, [0, 0.419, 0.043], undefined, 'metal')
      s.facet(axe, coral, [0.072, 0.473, 0.092], [0.073, 0.089, 0.041], [0, 0.1, -0.24])
    },
  },
  EX1_509: { // Murloc Tidecaller
    height: 2.04, motion: 'bound',
    build(s) {
      const hide = 0x709a48
      const goldgreen = 0xbcc652
      const pale = 0xd6c770
      const orange = 0xca6e3d
      webFoot(s, -1, [-0.163, 0.689, 0.032], [-0.178, -0.233, 0.083], [-0.215, -0.61, 0.1], hide, pale, 0.118)
      webFoot(s, 1, [0.167, 0.684, -0.038], [0.109, -0.191, -0.074], [0.22, -0.492, -0.241], hide, pale, 0.111)
      const body = s.group(s.root, [0, 0.983, -0.015], [-0.161, 0.169, 0.195])
      s.ellipsoid(body, hide, [0, 0.029, -0.026], [0.302, 0.435, 0.276])
      s.ellipsoid(body, pale, [0, -0.045, 0.172], [0.244, 0.345, 0.182], [0.09, 0, 0])
      scutes(s, body, [0, 0.029, -0.026], [0.302, 0.435, 0.276], [0x81a851, 0x9eb660])
      for (const y of [-0.236, -0.133, -0.024]) {
        s.tube(body, 0xa9a04d, [[-0.146, y + 0.048, 0.274], [0, y, 0.355], [0.153, y + 0.046, 0.285]], 0.018)
      }
      const tail = s.joint(body, 'tail', [0.026, -0.279, -0.204], 1)
      s.tube(tail, hide, [[0, 0, 0], [0.141, -0.081, -0.23], [0.286, 0.041, -0.396], [0.321, 0.253, -0.477]],
        [0.141, 0.117, 0.076, 0.014])
      fin(s, tail, [0.281, 0.087, -0.374], [0.29, -0.63, -0.21], [[0, 0], [-0.207, 0.151], [-0.183, 0.279],
        [-0.025, 0.279], [0.102, 0.336], [0.215, 0.237], [0.178, 0.143], [0.084, -0.021]],
      [[-0.183, 0.279], [-0.025, 0.279], [0.102, 0.336], [0.215, 0.237]], 0xe4964f, 0xffbd65)
      const head = s.joint(body, 'head', [0.014, 0.393, 0.103], 0, [-0.2, -0.224, -0.166])
      fishSkull(s, head, hide, [0, 0.022, -0.039], [0.331, 0.257, 0.274])
      mouth(s, head, [0, -0.095, 0.153], 0.228, 0.161, goldgreen, pale, 0.075, 4)
      for (const side of sides) {
        fishEye(s, head, [side * 0.255, 0.102, 0.11], 0.105, goldgreen, 0xffae64, side * 0.7,
          { lid: hide, squint: 0.10, gaze: -0.14 })
        fin(s, head, [side * 0.281, -0.047, -0.094], [0.54, side * 0.49, 0], [[0, -0.086], [side * 0.09, 0.14],
          [side * 0.289, 0.232], [side * 0.353, 0.119], [side * 0.351, 0.013], [side * 0.188, -0.103]],
        [[side * 0.289, 0.232], [side * 0.353, 0.119], [side * 0.351, 0.013]], orange, 0xf4c35e)
      }
      const crownFin = s.joint(head, 'crest', [0, 0.166, -0.079])
      for (const [x, z, tilt, h] of [[-0.123, -0.045, 0.65, 0.327], [0, -0.136, -0.02, 0.429],
        [0.098, -0.079, -0.5, 0.363]] as const) {
        fin(s, crownFin, [x, 0.012, z], [-0.43, x * -3.5, tilt], [[-0.082, -0.064], [-0.102, h * 0.26],
          [-0.076, h * 0.71], [0.023, h], [0.084, h * 0.69], [0.116, h * 0.39], [0.066, -0.056]],
        [[-0.076, h * 0.71], [0.023, h], [0.084, h * 0.69]], orange, 0xf2ad58)
      }
      const call = webHand(s, body, -1, [-0.253, 0.133, 0.012], [-0.134, 0.006, 0.139], [-0.158, 0.28, 0.295], hide, pale)
      const conch = s.group(call, [-0.073, 0.099, 0.104], [0.32, 0.23, 1.032])
      s.lathe(conch, 0xeebc88, [0, 0, 0], [[0, -0.288], [0.047, -0.233], [0.072, -0.145], [0.139, -0.066],
        [0.191, 0.063], [0.215, 0.181], [0.185, 0.228], [0.148, 0.18], [0.125, 0.094]], undefined, 'hide')
      s.torus(conch, bone, [0, 0.18, 0], 0.181, 0.035, [1.46, 0.13, -0.07], 'hide')
      s.disc(conch, 0x915651, [0, 0.145, 0], [0.149, 0.122, 0.025], undefined, 'hide')
      for (let i = 0; i < 6; i++) {
        const a = i * Math.PI / 3
        s.tube(conch, 0xce855e, [[Math.sin(a) * 0.055, -0.173, Math.cos(a) * 0.055],
          [Math.sin(a + 0.48) * 0.155, -0.024, Math.cos(a + 0.48) * 0.155],
          [Math.sin(a + 0.83) * 0.213, 0.132, Math.cos(a + 0.83) * 0.213]], [0.01, 0.027, 0.018], 'hide')
      }
      const wave = webHand(s, body, 1, [0.261, 0.131, -0.003], [0.182, -0.091, 0.08], [0.277, 0.117, 0.246], hide, pale, 0.091)
      const surf = s.joint(wave, 'crest', [0, 0.046, 0.135], 1)
      s.ribbon(surf, 0x61c7c0, [
        [[0.044, 0.279, 0.081], [0.054, 0.297, 0.079], [0.064, 0.319, 0.067]],
        [[0.123, 0.231, 0.102], [0.172, 0.276, 0.086], [0.209, 0.321, 0.049]],
        [[0.143, 0.105, 0.077], [0.227, 0.153, 0.083], [0.276, 0.189, 0.027]],
        [[0.074, -0.035, 0.044], [0.133, 0, 0.068], [0.203, 0.032, 0.045]],
        [[-0.092, -0.089, 0], [-0.067, -0.060, 0.032], [-0.041, -0.044, 0.044]],
      ], 'glow', 0.025)
      s.ribbon(surf, 0xd1f9dd, [
        [[0.022, 0.272, 0.084], [0.063, 0.307, 0.095]],
        [[0.094, 0.293, 0.103], [0.121, 0.328, 0.088]],
        [[0.166, 0.264, 0.102], [0.201, 0.311, 0.079]],
        [[0.206, 0.174, 0.095], [0.247, 0.207, 0.076]],
        [[0.201, 0.107, 0.080], [0.217, 0.114, 0.077]],
      ], 'glow', 0.015)
      for (const [x, y, z] of [[0.046, 0.195, 0.14], [-0.014, 0.26, 0.195], [0.185, 0.33, 0.049]] as const) {
        s.ellipsoid(surf, 0xbdf0da, [x, y, z], [0.028, 0.035, 0.025], undefined, 'glow')
      }
    },
  },
  UNG_073: { // Rockpool Hunter
    height: 1.9, span: 1.97, motion: 'prowl',
    build(s) {
      const hide = 0x6579a2
      const slate = 0x45587d
      const belly = 0xa9a9ae
      const coral = 0xcf7863
      webFoot(s, -1, [-0.229, 0.596, -0.016], [-0.192, -0.221, -0.031], [-0.206, -0.518, -0.194], hide, belly, 0.148)
      webFoot(s, 1, [0.238, 0.597, 0.022], [0.201, -0.176, 0.177], [0.264, -0.516, 0.242], hide, belly, 0.15)
      const body = s.group(s.root, [0, 0.886, -0.027], [0.286, -0.305, 0.043])
      s.ellipsoid(body, hide, [0, -0.041, -0.063], [0.419, 0.432, 0.391])
      s.ellipsoid(body, belly, [0.008, -0.106, 0.197], [0.323, 0.308, 0.22])
      scutes(s, body, [0, -0.041, -0.063], [0.419, 0.432, 0.391], [0x9298ad, 0x596d93])
      const tail = s.joint(body, 'tail', [0.003, -0.252, -0.293])
      s.tube(tail, hide, [[0, 0, 0], [0.06, -0.017, -0.272], [0.235, 0.017, -0.459], [0.316, 0.102, -0.502]],
        [0.178, 0.137, 0.094, 0.017])
      s.relief(tail, slate, [[-0.138, 0], [-0.135, 0.117], [0.038, 0.264], [0.142, 0.089], [0.111, -0.065]],
        0.058, [0.227, 0.036, -0.405], [0.31, -0.78, -0.3])
      const head = s.joint(body, 'head', [0.072, 0.332, 0.247], 0, [-0.24, 0.354, -0.113])
      fishSkull(s, head, hide, [0, 0.025, 0], [0.375, 0.243, 0.333])
      mouth(s, head, [0.012, -0.097, 0.213], 0.282, 0.195, 0x7b8f9f, belly, 0.047, 3)
      for (const side of sides) {
        fishEye(s, head, [side * 0.302, 0.085, 0.161], 0.093, 0x8f96a4, 0xf4bf73, side * 0.66)
        gills(s, head, [side * 0.359, -0.026, 0.019], side, 0.127, 0x3d4663, 0x8e98ae)
        s.tube(head, slate, [[side * 0.172, 0.153, 0.171], [side * 0.239, 0.191, 0.157], [side * 0.333, 0.178, 0.127]],
          [0.027, 0.046, 0.012])
      }
      const crown = s.joint(head, 'crest', [0, 0.151, -0.098])
      for (const [x, y, z, r] of [[-0.136, 0.083, 0.144, 0.096], [0.039, 0.151, 0.066, 0.132],
        [-0.047, 0.22, -0.101, 0.153], [0.159, 0.151, -0.196, 0.126], [-0.169, 0.069, -0.198, 0.108]] as const) {
        s.tube(crown, slate, [[x, 0, z], [x * 1.04, y, z - 0.039], [x * 1.1, y + r * 0.9, z - 0.063]],
          [r * 0.75, r * 0.53, 0.013])
        s.ellipsoid(crown, coral, [x, y * 0.78, z + r * 0.28], [r * 0.44, r * 0.64, r * 0.31], [0.34, x, -0.19])
      }
      const carry = webHand(s, body, -1, [-0.343, 0.096, 0.039], [-0.16, -0.243, 0.133], [-0.195, -0.163, 0.286], hide, belly, 0.108)
      const pool = s.group(carry, [-0.058, 0.045, 0.176], [-0.323, -0.42, -0.34])
      s.relief(pool, slate, [[-0.211, -0.12], [-0.242, 0.122], [-0.133, 0.252], [0.033, 0.288], [0.194, 0.182],
        [0.228, 0.002], [0.143, -0.198], [-0.031, -0.24]], 0.149, [0, 0, 0])
      s.ellipsoid(pool, 0x579092, [0, 0.033, 0.081], [0.152, 0.162, 0.041])
      s.torus(pool, 0x89b9ae, [-0.031, 0.066, 0.123], 0.071, 0.011, undefined, 'glow')
      for (const [x, y, z, r] of [[-0.169, 0.106, 0.105, 0.075], [-0.119, -0.113, 0.105, 0.062],
        [0.146, 0.174, 0.09, 0.063], [0.162, 0.048, 0.099, 0.05]] as const) {
        s.disc(pool, coral, [x, y, z], [r, r * 0.69, r], [1.3, 0, x * 2.1])
        s.torus(pool, bone, [x, y, z + r * 0.44], r * 0.67, 0.012, [0.28, x * -1.4, 0])
      }
      const grip = webHand(s, body, 1, [0.344, 0.105, -0.009], [0.164, -0.227, 0.039], [0.208, -0.094, 0.246], hide, belly, 0.103)
      const gaff = s.group(grip, [0.058, 0.047, 0.092], [0.76, 0.22, -0.52])
      haft(s, gaff, -0.497, 0.476, 0x795d58, 0.048)
      s.tube(gaff, bone, [[0.015, 0.406, -0.019], [0.118, 0.54, -0.003], [0.144, 0.697, 0.08],
        [0.059, 0.781, 0.108], [-0.033, 0.708, 0.115]], [0.061, 0.056, 0.041, 0.037, 0.008])
      s.facet(gaff, iron, [0.126, 0.541, -0.017], [0.054, 0.077, 0.031], [0, 0.13, -0.23], 'metal')
      s.torus(gaff, brass, [0.04, 0.371, -0.012], 0.057, 0.016, horizontal, 'trim')
    },
  },
  EX1_506a: { // Murloc Scout
    height: 1.82, span: 1.58, motion: 'bound',
    build(s) {
      const hide = 0x55a2aa
      const belly = 0xf2c883
      const finning = 0xe7a658
      const pink = 0xd77469
      webFoot(s, -1, [-0.15, 0.59, 0.01], [-0.108, -0.211, 0.111], [-0.142, -0.515, 0.171], hide, belly, 0.109)
      webFoot(s, 1, [0.158, 0.598, -0.026], [0.137, -0.19, -0.095], [0.187, -0.422, -0.183], hide, belly, 0.101)
      const body = s.group(s.root, [0, 0.827, 0.01], [0.089, -0.324, -0.175])
      s.ellipsoid(body, hide, [0, -0.007, -0.038], [0.277, 0.36, 0.264])
      s.ellipsoid(body, belly, [0, -0.072, 0.171], [0.213, 0.251, 0.151])
      scutes(s, body, [0, -0.007, -0.038], [0.277, 0.36, 0.264], [0x67adad, 0x84beb3])
      const tail = s.joint(body, 'tail', [0.029, -0.174, -0.199], 1)
      s.tube(tail, hide, [[0, 0, 0], [0.109, -0.041, -0.194], [0.247, 0.045, -0.375], [0.268, 0.195, -0.475]],
        [0.13, 0.108, 0.061, 0.011])
      fin(s, tail, [0.215, 0.019, -0.342], [0.36, -0.76, -0.024], [[0, 0], [-0.069, 0.081], [-0.079, 0.223],
        [0.051, 0.265], [0.138, 0.194], [0.155, 0.089], [0.093, -0.035]],
      [[-0.079, 0.223], [0.051, 0.265], [0.155, 0.089]], pink, 0xfab777)
      const head = s.joint(body, 'head', [0, 0.32, 0.092], 0, [-0.168, 0.165, 0.142])
      fishSkull(s, head, hide, [0, 0.07, -0.021], [0.321, 0.282, 0.267])
      mouth(s, head, [0, -0.082, 0.166], 0.199, 0.165, 0x83b7ac, belly, 0.042, 2)
      for (const side of sides) {
        fishEye(s, head, [side * 0.242, 0.121, 0.154], 0.119, 0x86c3b5, 0xffd27f, side * 0.61,
          { lid: 0x65aab0, squint: 0, gaze: 0.13 })
        s.ellipsoid(head, pink, [side * 0.24, -0.041, 0.215], [0.054, 0.035, 0.029], [0, side * 0.46, 0])
        fin(s, head, [side * 0.249, -0.022, -0.095], [0.39, side * 0.43, 0], [[0, -0.07], [side * 0.096, 0.098],
          [side * 0.205, 0.185], [side * 0.259, 0.1], [side * 0.243, -0.024], [side * 0.143, -0.091]],
        [[side * 0.205, 0.185], [side * 0.259, 0.1]], pink, finning)
      }
      const crest = s.joint(head, 'crest', [0, 0.222, -0.065])
      for (const [x, y, z, r] of [[-0.122, 0.197, -0.021, 0.071], [0.009, 0.3, -0.068, 0.113],
        [0.139, 0.194, -0.112, 0.085]] as const) {
        s.tube(crest, pink, [[x * 0.74, -0.045, z + 0.059], [x, y * 0.44, z], [x * 1.22, y, z - 0.051]],
          [r, r * 0.76, 0.011])
        s.tube(crest, finning, [[x * 0.8, 0.008, z + 0.096], [x * 1.07, y * 0.5, z + 0.034],
          [x * 1.22, y * 0.94, z - 0.042]], [0.016, 0.021, 0.006])
      }
      const hold = webHand(s, body, -1, [-0.224, 0.094, 0.012], [-0.105, -0.092, 0.104], [-0.193, 0.098, 0.187], hide, belly, 0.077)
      const flag = s.group(hold, [-0.035, 0.029, 0.071], [0.142, -0.26, 0.23])
      s.tube(flag, 0x826449, [[-0.021, -0.46, 0.023], [0, 0, 0], [0.022, 0.601, -0.03]], [0.029, 0.034, 0.02])
      s.ellipsoid(flag, bone, [0.025, 0.613, -0.031], [0.051, 0.059, 0.046])
      s.ribbon(flag, 0xe2a94c, [
        [[-0.283, 0.511, -0.067], [-0.153, 0.512, -0.026], [0.016, 0.560, -0.019]],
        [[-0.237, 0.426, -0.079], [-0.148, 0.445, 0.026], [0.013, 0.466, -0.003]],
        [[-0.296, 0.344, -0.057], [-0.138, 0.319, -0.016], [0.007, 0.379, -0.016]],
      ], 'matte', 0.024)
      s.facet(flag, pink, [-0.136, 0.439, 0.038], [0.077, 0.046, 0.018], [0, -0.18, 0.12])
      for (const y of [0.414, 0.517]) s.torus(flag, rope, [0.017, y, -0.025], 0.03, 0.011, horizontal)
      const reach = webHand(s, body, 1, [0.221, 0.096, 0.04], [0.132, -0.1, 0.083], [0.189, -0.01, 0.278], hide, belly, 0.076)
      s.torus(reach, rope, [0, 0.002, -0.034], 0.07, 0.018, [0.28, -0.3, 0.26])
      s.ellipsoid(body, 0x8d6850, [0.145, -0.198, -0.215], [0.109, 0.13, 0.107], [-0.1, 0.12, -0.28])
      s.ellipsoid(body, bone, [0.19, -0.156, -0.304], [0.049, 0.08, 0.048], [0.21, 0, -0.43])
    },
  },
}
