import type { HeroId } from '@autobattler/content'
import { Color } from 'three'
import type { Group } from 'three'
import type { Point, Sculpt } from './sculpt.ts'
import type { HeroStyle } from './hero-tailoring.ts'

interface Features {
  width: number
  length: number
  jaw: number
  nose: number
  brow: number
  smile: number
  eye: number
  iris: number
}

const features = {
  mossTracker:     { width: 0.91, length: 1.03, jaw: 0.78, nose: 0.83, brow: 0.30, smile: 0.22, eye: 0.77, iris: 0x5f753f },
  shoalDispatcher: { width: 1.09, length: 0.88, jaw: 1.17, nose: 0.67, brow: 0.12, smile: 0.12, eye: 1.12, iris: 0x365c4d },
  ashBinder:       { width: 0.91, length: 1.06, jaw: 0.84, nose: 1.00, brow: 0.55, smile: -0.33, eye: 0.76, iris: 0x94234b },
  starSmith:       { width: 0.95, length: 1.04, jaw: 0.94, nose: 1.06, brow: 0.09, smile: 0.05, eye: 0.90, iris: 0x624631 },
  shieldWeaver:    { width: 0.91, length: 0.95, jaw: 0.78, nose: 0.77, brow: 0.19, smile: 0.29, eye: 0.94, iris: 0x4e446d },
  warehouseBroker: { width: 1.09, length: 0.92, jaw: 1.15, nose: 1.11, brow: -0.04, smile: 0.60, eye: 0.74, iris: 0x59402e },
  fogGuide:        { width: 0.90, length: 1.05, jaw: 0.81, nose: 1.00, brow: 0.43, smile: -0.30, eye: 0.73, iris: 0x4a6260 },
  copperAppraiser: { width: 1.05, length: 0.94, jaw: 1.15, nose: 1.31, brow: 0.26, smile: -0.12, eye: 0.63, iris: 0x604027 },
  alleyKeeper:     { width: 1.04, length: 0.99, jaw: 1.21, nose: 1.02, brow: 0.04, smile: 0.39, eye: 0.81, iris: 0x48362c },
  wellProspector:  { width: 1.00, length: 1.02, jaw: 1.09, nose: 1.15, brow: 0.41, smile: -0.23, eye: 0.74, iris: 0x422e2b },
  stoneMayor:      { width: 1.18, length: 1.00, jaw: 1.23, nose: 1.31, brow: 0.47, smile: -0.20, eye: 0.63, iris: 0x665432 },
  emberAccountant: { width: 0.87, length: 1.07, jaw: 0.74, nose: 1.04, brow: 0.06, smile: -0.19, eye: 0.78, iris: 0x6f4230 },
  bellOverseer:    { width: 1.06, length: 1.00, jaw: 1.11, nose: 1.06, brow: 0.23, smile: 0.02, eye: 0.79, iris: 0x664a38 },
  greenApprentice: { width: 0.98, length: 0.96, jaw: 0.87, nose: 0.70, brow: -0.08, smile: 0.44, eye: 1.18, iris: 0x3e6941 },
  granaryClerk:    { width: 0.91, length: 1.08, jaw: 0.91, nose: 0.85, brow: 0.04, smile: 0.19, eye: 0.92, iris: 0x735937 },
  frostPainter:    { width: 0.88, length: 1.13, jaw: 0.75, nose: 0.86, brow: 0.20, smile: -0.03, eye: 0.90, iris: 0x466e91 },
  dragonScribe:    { width: 0.96, length: 1.10, jaw: 0.84, nose: 1.00, brow: 0.47, smile: -0.08, eye: 0.76, iris: 0x725584 },
  duskTamer:       { width: 0.96, length: 1.00, jaw: 0.85, nose: 0.82, brow: 0.21, smile: 0.08, eye: 1.04, iris: 0x326769 },
  sparkSalvager:   { width: 1.04, length: 0.93, jaw: 1.14, nose: 1.07, brow: 0.34, smile: -0.13, eye: 0.71, iris: 0x634333 },
  rainMerchant:    { width: 0.90, length: 1.02, jaw: 0.80, nose: 0.87, brow: 0.19, smile: 0.15, eye: 0.85, iris: 0x48617a },
} satisfies Partial<Record<HeroId, Features>>

const sides = [-1, 1] as const
const bone = 0xe4c8a1
const iron = 0x343740
const horizontal: Point = [Math.PI / 2, 0, 0]

function tint(base: number, mix: number, amount: number) {
  return new Color(base).lerp(new Color(mix), amount).getHex()
}

function portrait(s: Sculpt, head: Group, style: HeroStyle, f: Features) {
  const { skin, hair } = style
  const detail = tint(skin, 0x61313d, 0.63)
  const lid = tint(skin, 0x673a45, 0.37)
  s.ellipsoid(head, skin, [0, 0.007, -0.037], [0.211, 0.245, 0.168], [0.07, 0, 0])
  const faceRows = [
    [0.256, 0.064, -0.002, 0.052], [0.229, 0.143, 0.042, 0.071], [0.168, 0.207, 0.053, 0.116],
    [0.102, 0.211, 0.065, 0.109], [0.043, 0.197, 0.076, 0.098], [-0.013, 0.195, 0.102, 0.09],
    [-0.066, 0.181 * f.jaw, 0.089, 0.117], [-0.125, 0.156 * f.jaw, 0.076, 0.135],
    [-0.182, 0.123 * f.jaw, 0.060, 0.133], [-0.213, 0.082 * f.jaw, 0.048, 0.107],
    [-0.228, 0.039 * f.jaw, 0.036, 0.057],
  ] as const
  s.ribbon(head, skin, faceRows.map(([y, w, z, rise]) => [-1, -0.76, -0.47, -0.24, 0, 0.24, 0.47, 0.76, 1].map((u): Point => {
    const socket = y === 0.043 && Math.abs(u) === 0.47 ? 0.015 : 0
    return [u * w, y, z + rise * (1 - u * u) - socket]
  })), 'matte', 0.016)

  s.ribbon(head, skin, [
    [[-0.025, 0.099, 0.164], [0, 0.101, 0.181], [0.025, 0.099, 0.164]],
    [[-0.033 * f.nose, 0.014, 0.165], [0, 0.025, 0.222], [0.033 * f.nose, 0.014, 0.165]],
    [[-0.051 * f.nose, -0.026, 0.174], [0, -0.036, 0.211 + f.nose * 0.062], [0.051 * f.nose, -0.026, 0.174]],
    [[-0.035 * f.nose, -0.054, 0.182], [0, -0.064, 0.212], [0.035 * f.nose, -0.054, 0.182]],
  ], 'matte', 0.014)
  for (const side of sides) {
    s.ellipsoid(head, detail, [side * f.nose * 0.03, -0.049, 0.207], [0.012 * f.nose, 0.008, 0.014], [0.43, 0, 0])
    s.ellipsoid(head, skin, [side * 0.205, -0.016, -0.009], [0.042, 0.070, 0.037], [0.08, 0, -side * 0.32])
    s.ellipsoid(head, lid, [side * 0.223, -0.018, 0.012], [0.018, 0.039, 0.017], [0, 0.2, -side * 0.32])
    const x = side * 0.093
    const y = 0.045 + side * f.brow * 0.005
    const tilt = -side * (0.10 + f.brow * 0.19)
    s.ellipsoid(head, detail, [x, y, 0.151], [0.057, 0.026 * f.eye, 0.028], [0, side * 0.29, tilt])
    s.ellipsoid(head, 0xe8daca, [x, y, 0.168], [0.043, 0.016 * f.eye, 0.020], [0, side * 0.26, tilt])
    s.ellipsoid(head, f.iris, [x - side * 0.005, y + 0.001, 0.184], [0.017, 0.017 * f.eye, 0.01])
    s.ellipsoid(head, 0x26232b, [x - side * 0.004, y + 0.001, 0.193], [0.008, 0.013 * f.eye, 0.005])
    s.tube(head, lid, [[side * 0.048, y + 0.007, 0.168], [x, y + 0.017 * f.eye, 0.187], [side * 0.14, y + tilt * side * 0.027, 0.153]],
      [0.009, 0.010, 0.008])
    s.tube(head, hair, [[side * 0.047, 0.084 - f.brow * 0.023, 0.175], [x, 0.103, 0.181],
      [side * 0.154, 0.088 + f.brow * 0.015, 0.141]], [0.015, 0.017, 0.006])
  }
  const mouth = 0.061 * f.jaw
  const corner = -0.117 + f.smile * 0.025
  s.tube(head, detail, [[-mouth, corner, 0.197], [-mouth * 0.43, -0.118, 0.211], [0, -0.122, 0.218],
    [mouth * 0.46, -0.119, 0.209], [mouth, corner + 0.003, 0.197]], [0.006, 0.009, 0.008, 0.009, 0.005])
  s.ellipsoid(head, lid, [0, -0.135, 0.21], [mouth * 0.62, 0.013, 0.012])
}

function hairline(s: Sculpt, g: Group, hair: number, tall = 0, sweep = 0) {
  s.ellipsoid(g, hair, [0, 0.076 + tall * 0.48, -0.078], [0.218, 0.199 + tall * 0.51, 0.159])
  s.ribbon(g, hair, [
    [[-0.188, 0.19, -0.03], [-0.11, 0.252 + tall, 0.046], [0.012, 0.265 + tall, 0.068], [0.132, 0.241 + tall, 0.052], [0.19, 0.182, -0.028]],
    [[-0.214, 0.087, 0.054], [-0.145, 0.174 + sweep, 0.126], [-0.016, 0.182 + sweep, 0.157], [0.12, 0.178 - sweep, 0.137], [0.212, 0.094, 0.058]],
    [[-0.204, -0.079, 0.055], [-0.169, 0.097 + sweep, 0.122], [-0.027, 0.142 + sweep, 0.168], [0.123, 0.124 - sweep, 0.152], [0.202, -0.045, 0.057]],
  ], 'matte', 0.026)
}

function moustache(s: Sculpt, g: Group, hair: number, curl: number) {
  for (const side of sides) s.tube(g, hair, [[side * 0.015, -0.087, 0.216], [side * 0.069, -0.106, 0.219],
    [side * 0.12, -0.106 - curl * 0.51, 0.181], [side * 0.148, -0.105 + curl, 0.157]], [0.018, 0.027, 0.02, 0.004])
}

function hood(s: Sculpt, g: Group, outer: number, edge: number, point: number, flare: number) {
  const columns = [-1, -0.75, -0.43, 0, 0.43, 0.75, 1]
  const rows = [
    [0.31 + point, 0.023, 0.012, 0.074], [0.239, 0.204, 0.133, 0.283], [0.111, 0.258, 0.142, 0.387],
    [-0.036, 0.258, 0.126, 0.378], [-0.166, 0.206 + flare * 0.63, 0.109, 0.305], [-0.262, 0.179 + flare, 0.101, 0.254],
  ] as const
  const cloth = rows.map(([y, w, z, depth]) => columns.map((u): Point => [
    Math.sin(u * Math.PI / 2) * w - point * 0.34 * (y + 0.27), y - 0.053 * u * u, z - depth * Math.cos(u * Math.PI / 2),
  ]))
  s.ribbon(g, outer, cloth, 'matte', 0.041)
  s.tube(g, edge, [[-0.18 - flare, -0.277, 0.105], [-0.238, 0.066, 0.148], [-0.172, 0.222, 0.153],
    [-point * 0.35, 0.262 + point * 0.43, 0.163], [0.172, 0.218, 0.153], [0.237, 0.061, 0.142],
    [0.179 + flare, -0.28, 0.109]], [0.032, 0.026, 0.025, 0.023, 0.024, 0.026, 0.031])
}

function frame(s: Sculpt, g: Group, trim: number, halfWidth: number, radius: number, tilt = 0) {
  for (const side of sides) s.torus(g, trim, [side * halfWidth, 0.044 + side * tilt, 0.204], radius, 0.009,
    [0.02, side * 0.23, side * tilt], 'trim')
  s.tube(g, trim, [[-(halfWidth - radius), 0.058 - tilt, 0.209], [0, 0.067, 0.223], [halfWidth - radius, 0.058 + tilt, 0.209]], 0.008, 'trim')
}

function forgeHelmet(s: Sculpt, g: Group, { plate, cloth, trim, light }: HeroStyle) {
  s.bevel(g, plate, [0, 0.045, -0.028], [0.45, 0.406, 0.357], undefined, 'metal')
  s.ellipsoid(g, plate, [0, 0.154, -0.002], [0.253, 0.115, 0.193], undefined, 'metal')
  s.relief(g, iron, [[-0.215, 0.097], [-0.16, 0.177], [0.16, 0.177], [0.215, 0.093], [0.185, -0.143],
    [0.105, -0.193], [-0.105, -0.193], [-0.185, -0.143]], 0.065, [0, 0, 0.172], undefined, 'metal')
  s.bevel(g, trim, [0, 0.126, 0.211], [0.384, 0.078, 0.064], undefined, 'trim')
  s.bevel(g, cloth, [0, 0.046, 0.222], [0.363, 0.088, 0.035], undefined, 'metal')
  for (const side of sides) {
    s.bevel(g, light, [side * 0.087, 0.054, 0.243], [0.137, 0.030, 0.016], [0, 0, side * 0.11], 'glow')
    s.disc(g, trim, [side * 0.171, -0.091, 0.213], [0.05, 0.056, 0.049], horizontal, 'trim')
    s.disc(g, iron, [side * 0.171, -0.091, 0.241], [0.028, 0.03, 0.019], horizontal, 'metal')
    s.bevel(g, trim, [side * 0.171, 0.171, -0.069], [0.079, 0.154, 0.102], [0.12, 0, -side * 0.22], 'trim')
  }
  s.bevel(g, trim, [0, -0.094, 0.245], [0.194, 0.113, 0.072], undefined, 'trim')
  for (const x of [-0.058, -0.019, 0.019, 0.058]) s.bevel(g, iron, [x, -0.093, 0.284], [0.016, 0.064, 0.014], [0, 0, -0.15], 'metal')
}

function towerHelmet(s: Sculpt, g: Group, { plate, cloth, trim, light }: HeroStyle) {
  s.ellipsoid(g, plate, [0, 0.023, -0.032], [0.237, 0.252, 0.208], undefined, 'metal')
  s.ribbon(g, plate, [
    [[-0.194, 0.15, 0.103], [-0.103, 0.192, 0.159], [0, 0.229, 0.171], [0.103, 0.192, 0.159], [0.194, 0.15, 0.103]],
    [[-0.242, 0.051, 0.103], [-0.112, 0.077, 0.229], [0, 0.107, 0.266], [0.112, 0.077, 0.229], [0.242, 0.051, 0.103]],
    [[-0.213, -0.106, 0.096], [-0.107, -0.137, 0.202], [0, -0.139, 0.257], [0.107, -0.137, 0.202], [0.213, -0.106, 0.096]],
    [[-0.132, -0.177, 0.083], [-0.066, -0.196, 0.163], [0, -0.209, 0.203], [0.066, -0.196, 0.163], [0.132, -0.177, 0.083]],
  ], 'metal', 0.042)
  for (const side of sides) {
    s.tube(g, iron, [[side * 0.043, 0.047, 0.281], [side * 0.106, 0.039, 0.259], [side * 0.184, 0.027, 0.183]], [0.013, 0.012, 0.011], 'metal')
    s.tube(g, light, [[side * 0.056, 0.047, 0.285], [side * 0.111, 0.039, 0.259]], 0.005, 'glow')
    for (const x of [0.064, 0.105, 0.146]) s.facet(g, trim, [side * x, -0.087, 0.279 - x * 0.36], [0.011, 0.022, 0.012], undefined, 'trim')
  }
  s.relief(g, cloth, [[-0.087, 0.018], [-0.054, 0.15], [0.04, 0.178], [0.145, 0.144], [0.217, 0.065],
    [0.186, -0.031], [0.12, 0.039], [0.035, 0.074]], 0.065, [0, 0.215, -0.052], [0, Math.PI / 2, 0])
  s.tube(g, trim, [[0, 0.073, 0.29], [0, 0.165, 0.235], [0, 0.25, 0.147], [0, 0.276, -0.031]], [0.012, 0.019, 0.024, 0.02], 'trim')
}

function rampartHelmet(s: Sculpt, g: Group, { plate, cloth, trim, light }: HeroStyle) {
  s.bevel(g, plate, [0, 0.025, -0.031], [0.46, 0.425, 0.365], undefined, 'metal')
  s.relief(g, trim, [[-0.238, 0.168], [-0.166, 0.168], [-0.166, 0.129], [-0.074, 0.129], [-0.074, 0.186],
    [0.073, 0.186], [0.073, 0.129], [0.167, 0.129], [0.167, 0.168], [0.238, 0.168], [0.232, 0.068], [-0.232, 0.068]],
  0.073, [0, 0.073, 0.122], undefined, 'trim')
  for (const side of sides) {
    s.relief(g, plate, [[-0.119, 0.076], [0.114, 0.076], [0.099, -0.08], [0.053, -0.168], [-0.108, -0.121]],
      0.07, [side * 0.123, -0.013, 0.163], [0, side * 0.29, side * 0.12], 'metal')
    for (const y of [-0.087, -0.126]) s.bevel(g, trim, [side * 0.136, y, 0.195], [0.116, 0.018, 0.024], [0, side * 0.22, -side * 0.14], 'trim')
  }
  s.bevel(g, iron, [0, 0.067, 0.204], [0.42, 0.055, 0.039], undefined, 'metal')
  s.bevel(g, light, [0, 0.066, 0.228], [0.249, 0.014, 0.019], undefined, 'glow')
  s.bevel(g, cloth, [0, -0.055, 0.242], [0.052, 0.206, 0.041])
  s.facet(g, trim, [0, 0.163, 0.176], [0.042, 0.045, 0.035], undefined, 'trim')
}

function ringHelmet(s: Sculpt, g: Group, { plate, cloth, trim, light }: HeroStyle) {
  s.ellipsoid(g, plate, [0, 0.025, -0.027], [0.235, 0.247, 0.211], undefined, 'metal')
  s.ellipsoid(g, iron, [0, -0.016, 0.129], [0.212, 0.127, 0.109], undefined, 'metal')
  for (const side of sides) {
    const ear = s.group(g, [side * 0.178, 0.038, -0.027], [0, side * 0.92, -side * 0.26])
    s.torus(ear, trim, [0, 0, 0], 0.131, 0.025, undefined, 'trim')
    s.torus(ear, plate, [0, -0.001, 0.02], 0.086, 0.016, undefined, 'metal')
    s.facet(ear, light, [0, 0, 0.026], [0.043, 0.043, 0.018], undefined, 'glow')
    s.ribbon(g, plate, [
      [[0, 0.173, 0.174], [side * 0.125, 0.189, 0.152], [side * 0.224, 0.232, 0.025]],
      [[0, 0.067, 0.245], [side * 0.14, 0.105, 0.204], [side * 0.233, 0.155, 0.041]],
      [[0, 0.007, 0.253], [side * 0.125, 0.059, 0.206], [side * 0.217, 0.102, 0.053]],
    ], 'metal', 0.04)
    s.tube(g, light, [[side * 0.035, -0.014, 0.243], [side * 0.093, 0.006, 0.236], [side * 0.162, 0.038, 0.199]], 0.012, 'glow')
  }
  s.tube(g, trim, [[-0.177, -0.094, 0.15], [-0.101, -0.151, 0.199], [0, -0.179, 0.215],
    [0.101, -0.151, 0.199], [0.177, -0.094, 0.15]], [0.027, 0.035, 0.034, 0.035, 0.027], 'trim')
  s.ellipsoid(g, cloth, [0, -0.121, 0.143], [0.137, 0.057, 0.084])
}

export function sculptHeroHead(s: Sculpt, head: Group, id: HeroId, style: HeroStyle) {
  switch (id) {
    case 'forgeForeman': return forgeHelmet(s, head, style)
    case 'towerGuard': return towerHelmet(s, head, style)
    case 'rampartWarden': return rampartHelmet(s, head, style)
    case 'twinRingSmith': return ringHelmet(s, head, style)
  }
  const f = features[id]
  const face = s.group(head)
  face.scale.set(f.width, f.length, 1)
  portrait(s, face, style, f)
  headwear(s, face, id, style)
}

function headwear(s: Sculpt, g: Group, id: keyof typeof features, { cloth, plate, trim, skin, hair, light }: HeroStyle) {
  switch (id) {
    case 'mossTracker': {
      hairline(s, g, hair, 0.024, 0.047)
      s.tube(g, plate, [[-0.21, 0.114, 0.022], [-0.116, 0.199, 0.16], [0.021, 0.175, 0.184], [0.154, 0.167, 0.114], [0.207, 0.126, 0.016]],
        [0.023, 0.034, 0.027, 0.027, 0.029])
      for (const side of sides) {
        s.tube(g, bone, [[side * 0.147, 0.178, -0.071], [side * 0.247, 0.264, -0.108],
          [side * 0.31, 0.364, -0.144], [side * 0.309, 0.433 + side * 0.037, -0.128]], [0.056, 0.036, 0.022, 0.006])
        s.tube(g, bone, [[side * 0.24, 0.264, -0.107], [side * 0.333, 0.305, -0.047], [side * 0.394, 0.367, -0.025]], [0.029, 0.019, 0.005])
        s.tube(g, bone, [[side * 0.299, 0.347, -0.14], [side * 0.25, 0.397, -0.186], [side * 0.258, 0.445, -0.179]], [0.021, 0.014, 0.004])
        s.relief(g, trim, [[0, 0.11], [0.039, 0.015], [0.009, -0.064], [-0.038, -0.006]], 0.018,
          [side * 0.177, 0.175, 0.108], [0, side * 0.31, -side * 0.71])
      }
      s.tube(g, hair, [[-0.156, 0.112, 0.06], [-0.181, -0.061, 0.05], [-0.153, -0.222, 0.09], [-0.1, -0.332, 0.094]], [0.036, 0.042, 0.032, 0.012])
      s.facet(g, trim, [-0.135, -0.262, 0.101], [0.031, 0.039, 0.027], undefined, 'trim')
      break
    }
    case 'shoalDispatcher': {
      s.ellipsoid(g, plate, [0, 0.086, -0.096], [0.21, 0.198, 0.14], undefined, 'metal')
      for (const side of sides) {
        s.ribbon(g, 0x439998, [
          [[side * 0.169, 0.077, 0.011], [side * 0.29, 0.162, -0.039], [side * 0.369, 0.189, -0.079]],
          [[side * 0.19, -0.011, 0.041], [side * 0.305, 0.039, 0.045], [side * 0.33, 0.013, -0.017]],
          [[side * 0.169, -0.091, 0.024], [side * 0.267, -0.051, 0.001], [side * 0.278, -0.083, -0.05]],
        ], 'matte', 0.028)
        for (const y of [-0.053, 0.009, 0.071]) s.tube(g, plate, [[side * 0.195, y - 0.016, 0.084], [side * 0.243, y, 0.043],
          [side * (0.299 + y * 0.53), y * 1.38 + 0.018, -0.024]], [0.014, 0.011, 0.004], 'metal')
        s.disc(g, trim, [side * 0.21, -0.087, 0.057], [0.03, 0.034, 0.028], horizontal, 'trim')
      }
      s.ribbon(g, plate, [
        [[-0.014, 0.31, 0.09], [-0.026, 0.445, -0.084], [0.013, 0.348, -0.24]],
        [[-0.044, 0.233, 0.084], [0, 0.303, -0.037], [0.045, 0.195, -0.232]],
        [[-0.047, 0.163, 0.13], [0.012, 0.218, -0.046], [0.055, 0.135, -0.176]],
      ], 'metal', 0.034)
      s.tube(g, trim, [[0, 0.168, 0.159], [-0.016, 0.306, 0.098], [-0.026, 0.447, -0.084], [0.014, 0.35, -0.24]],
        [0.017, 0.018, 0.012, 0.009], 'trim')
      break
    }
    case 'ashBinder': {
      hairline(s, g, hair, 0.023, -0.017)
      for (const side of sides) {
        s.tube(g, plate, [[side * 0.147, 0.159, -0.041], [side * 0.226, 0.264, -0.055], [side * 0.221, 0.358, -0.012],
          [side * 0.174, 0.424 + side * 0.022, 0.056], [side * 0.166, 0.437 + side * 0.022, 0.114]], [0.082, 0.066, 0.042, 0.018, 0.005], 'metal')
        for (const y of [0.21, 0.263]) s.torus(g, trim, [side * (0.181 + (y - 0.2) * 0.6), y, -0.049], 0.062 - (y - 0.21) * 0.18,
          0.009, [1.49, 0, side * 0.4], 'trim')
        s.tube(g, 0x7d3b56, [[side * 0.149, 0.015, 0.137], [side * 0.128, -0.061, 0.177], [side * 0.10, -0.139, 0.169]], [0.013, 0.011, 0.004])
        s.torus(g, trim, [side * 0.213, -0.093, 0.027], 0.039, 0.01, [0.18, side * 0.43, 0], 'trim')
      }
      s.facet(g, light, [0, 0.141, 0.18], [0.026, 0.046, 0.018], undefined, 'glow')
      break
    }
    case 'starSmith': {
      hairline(s, g, hair, 0.014, 0.027)
      s.torus(g, trim, [0, 0.203, -0.03], 0.201, 0.018, [1.46, 0, 0], 'trim')
      for (const side of sides) {
        s.tube(g, trim, [[side * 0.197, 0.142, 0.059], [side * 0.172, 0.247, 0.128],
          [side * 0.133, 0.291, 0.085], [side * 0.097, 0.267, 0.034]], [0.019, 0.017, 0.013, 0.008], 'trim')
        s.tube(g, hair, [[side * 0.167, 0.143, -0.068], [side * 0.186, -0.024, -0.064], [side * 0.152, -0.18, -0.039]], [0.051, 0.044, 0.025])
        s.facet(g, trim, [side * 0.155, -0.147, -0.041], [0.032, 0.042, 0.033], undefined, 'trim')
      }
      s.torus(g, trim, [0, 0.247, 0.137], 0.083, 0.012, [-0.16, 0, -0.13], 'trim')
      s.facet(g, light, [0, 0.246, 0.154], [0.036, 0.088, 0.025], [0, 0, -0.18], 'glow')
      break
    }
    case 'shieldWeaver': {
      hairline(s, g, hair, -0.017, -0.024)
      hood(s, g, cloth, tint(cloth, trim, 0.23), -0.018, 0.058)
      for (const side of sides) {
        s.tube(g, trim, [[side * 0.179, 0.181, 0.143], [side * 0.229, 0.084, 0.143], [side * 0.225, -0.115, 0.15],
          [side * 0.217, -0.258, 0.114]], [0.01, 0.009, 0.009, 0.016], 'trim')
        s.facet(g, light, [side * 0.211, -0.229, 0.128], [0.019, 0.045, 0.019], [0, 0, side * 0.18], 'trim')
      }
      s.torus(g, trim, [0, 0.208, 0.169], 0.047, 0.011, [-0.2, 0, 0], 'trim')
      break
    }
    case 'warehouseBroker': {
      hairline(s, g, hair, 0.013)
      moustache(s, g, hair, 0.024)
      const cap = s.group(g, [0.01, 0.166, -0.007], [0.11, -0.08, -0.15])
      cap.scale.z = 0.78
      s.lathe(cap, cloth, [0, 0, 0], [[0, -0.044], [0.234, -0.054], [0.278, 0.032], [0.286, 0.09],
        [0.23, 0.153], [0.121, 0.174], [0, 0.165]])
      s.ellipsoid(cap, plate, [0, -0.045, 0.139], [0.252, 0.032, 0.168], [-0.14, 0, 0])
      s.tube(cap, trim, [[-0.219, -0.03, 0.116], [-0.112, -0.01, 0.214], [0.103, -0.007, 0.22], [0.228, -0.031, 0.125]], 0.012)
      s.bevel(cap, trim, [0.107, 0.051, 0.206], [0.111, 0.079, 0.036], [0, 0.22, -0.08], 'trim')
      break
    }
    case 'fogGuide': {
      hairline(s, g, hair, -0.025, 0.028)
      hood(s, g, cloth, plate, 0.106, 0.013)
      s.ribbon(g, plate, [
        [[-0.217, -0.028, 0.109], [-0.11, -0.058, 0.205], [0.024, -0.075, 0.241], [0.196, -0.088, 0.129]],
        [[-0.223, -0.127, 0.094], [-0.127, -0.134, 0.206], [0.026, -0.154, 0.24], [0.213, -0.162, 0.106]],
        [[-0.179, -0.234, 0.086], [-0.095, -0.242, 0.175], [0.054, -0.261, 0.183], [0.19, -0.244, 0.089]],
      ], 'matte', 0.027)
      s.tube(g, trim, [[-0.217, -0.106, 0.105], [-0.112, -0.119, 0.215], [0.026, -0.136, 0.25], [0.21, -0.148, 0.118]], 0.011)
      break
    }
    case 'copperAppraiser': {
      const grey = tint(hair, 0xdfc2a4, 0.53)
      hairline(s, g, grey, -0.022)
      moustache(s, g, grey, 0.058)
      s.ellipsoid(g, grey, [0, -0.18, 0.124], [0.148, 0.081, 0.086], [0.22, 0, 0])
      s.torus(g, trim, [0.096, 0.045, 0.208], 0.061, 0.012, [0.03, 0.22, 0], 'trim')
      s.tube(g, trim, [[0.148, 0.023, 0.204], [0.197, -0.083, 0.102], [0.189, -0.219, 0.058], [0.142, -0.275, 0.086]], 0.008, 'trim')
      const cap = s.group(g, [-0.01, 0.184, -0.016], [0.05, -0.03, 0.13])
      s.lathe(cap, plate, [0, 0, 0], [[0.177, -0.026], [0.27, -0.035], [0.286, -0.008], [0.261, 0.021],
        [0.218, 0.023], [0.211, 0.12], [0.187, 0.163], [0.139, 0.178], [0, 0.166]])
      s.disc(cap, trim, [0, 0.029, 0], [0.223, 0.223, 0.035], undefined, 'trim')
      s.bevel(cap, cloth, [-0.123, 0.07, 0.182], [0.093, 0.084, 0.034], [0, -0.36, 0.13])
      break
    }
    case 'alleyKeeper': {
      hairline(s, g, hair, 0.015, 0.022)
      moustache(s, g, hair, 0.048)
      const cap = s.group(g, [-0.021, 0.189, -0.038], [0.06, -0.18, 0.31])
      cap.scale.z = 0.8
      s.lathe(cap, cloth, [0, 0, 0], [[0, -0.036], [0.2, -0.051], [0.223, 0.021], [0.306, 0.069],
        [0.273, 0.143], [0.161, 0.174], [0, 0.159]])
      s.torus(cap, trim, [0, -0.024, 0], 0.207, 0.015, horizontal, 'trim')
      s.facet(cap, trim, [0.064, 0.022, 0.211], [0.057, 0.048, 0.024], undefined, 'trim')
      s.relief(cap, 0xb65a64, [[-0.029, -0.106], [0.007, 0.048], [0.066, 0.12], [0.075, 0.037], [0.052, -0.072]],
        0.024, [0.19, 0.165, -0.018], [0.08, -0.36, -0.37])
      break
    }
    case 'wellProspector': {
      hairline(s, g, hair, -0.025)
      const beard = tint(hair, 0xbcaa93, 0.29)
      s.tube(g, beard, [[-0.172, -0.044, 0.093], [-0.123, -0.159, 0.166], [0, -0.205, 0.199],
        [0.113, -0.164, 0.166], [0.169, -0.064, 0.102]], [0.026, 0.042, 0.054, 0.046, 0.022])
      const helm = s.group(g, [0, 0.163, -0.019], [0.07, -0.05, -0.06])
      s.lathe(helm, plate, [0, 0, 0], [[0.156, -0.049], [0.282, -0.052], [0.291, -0.018], [0.249, 0.012],
        [0.223, 0.044], [0.207, 0.125], [0.15, 0.17], [0, 0.198]], undefined, 'metal')
      s.tube(helm, trim, [[-0.167, 0.076, -0.088], [-0.102, 0.135, 0.117], [0, 0.106, 0.195],
        [0.107, 0.105, 0.163], [0.197, 0.071, -0.061]], 0.021, 'trim')
      s.disc(helm, trim, [0, 0.033, 0.224], [0.077, 0.085, 0.097], horizontal, 'trim')
      s.facet(helm, light, [0, 0.033, 0.284], [0.059, 0.055, 0.031], [0, 0, 0.10], 'glow')
      break
    }
    case 'stoneMayor': {
      s.relief(g, plate, [[-0.212, 0.083], [-0.128, 0.148], [0.063, 0.148], [0.21, 0.083], [0.195, -0.014],
        [0.074, 0.019], [0.006, -0.021], [-0.087, 0.021], [-0.189, -0.019]], 0.093, [0, 0.124, 0.069])
      for (const side of sides) {
        s.relief(g, tint(plate, skin, 0.47), [[-0.072, 0.096], [0.058, 0.069], [0.084, -0.024], [0.036, -0.141],
          [-0.063, -0.107]], 0.088, [side * 0.103, -0.154, 0.106], [0, side * 0.34, side * 0.19])
        s.tube(g, 0x57554f, [[side * 0.181, 0.019, 0.125], [side * 0.157, -0.037, 0.16], [side * 0.133, -0.079, 0.169]], [0.012, 0.009, 0.005])
      }
      s.relief(g, plate, [[-0.082, 0.06], [0.075, 0.06], [0.109, -0.036], [0.036, -0.162], [-0.037, -0.167],
        [-0.109, -0.03]], 0.103, [0, -0.171, 0.175])
      s.bevel(g, trim, [-0.152, 0.191, 0.144], [0.112, 0.078, 0.037], [0, -0.35, 0.18], 'trim')
      break
    }
    case 'emberAccountant': {
      hairline(s, g, hair, -0.028, -0.036)
      hood(s, g, cloth, tint(cloth, trim, 0.42), 0.021, -0.022)
      frame(s, g, trim, 0.086, 0.048, -0.011)
      s.tube(g, trim, [[0.235, -0.084, 0.099], [0.19, -0.17, 0.121], [0.183, -0.238, 0.111]], [0.007, 0.008, 0.009], 'trim')
      s.facet(g, light, [0.18, -0.257, 0.114], [0.027, 0.039, 0.016], undefined, 'glow')
      break
    }
    case 'bellOverseer': {
      hairline(s, g, hair, 0.025)
      const salt = tint(hair, 0xbda188, 0.57)
      moustache(s, g, salt, -0.027)
      s.tube(g, salt, [[-0.158, -0.08, 0.107], [-0.115, -0.181, 0.172], [0.006, -0.22, 0.179],
        [0.106, -0.181, 0.173], [0.158, -0.083, 0.109]], [0.02, 0.044, 0.06, 0.045, 0.022])
      const helm = s.group(g, [0, 0.156, -0.038], [0.12, 0, -0.042])
      s.lathe(helm, plate, [0, 0, 0], [[0.178, -0.068], [0.257, -0.05], [0.259, -0.018], [0.222, 0.001],
        [0.19, 0.097], [0.118, 0.153], [0, 0.159]], undefined, 'metal')
      s.torus(helm, trim, [0, -0.033, 0], 0.237, 0.023, horizontal, 'trim')
      s.tube(helm, trim, [[0, 0.007, 0.221], [0, 0.12, 0.15], [0, 0.17, 0.016], [0, 0.126, -0.146]], [0.037, 0.039, 0.036, 0.029], 'trim')
      break
    }
    case 'greenApprentice': {
      hairline(s, g, hair, 0.025, -0.042)
      for (const side of sides) for (const i of [0, 1]) s.ellipsoid(g, tint(hair, trim, i * 0.24),
        [side * (0.117 + i * 0.038), 0.183 - i * 0.046, 0.11 + side * 0.024], [0.079, 0.071, 0.059], [0, 0, side * 0.31])
      s.tube(g, plate, [[-0.218, 0.121, -0.01], [-0.117, 0.173, 0.167], [0, 0.165, 0.201], [0.123, 0.171, 0.165],
        [0.213, 0.116, -0.019]], [0.025, 0.036, 0.024, 0.036, 0.024])
      for (const side of sides) {
        s.torus(g, trim, [side * 0.107, 0.16, 0.193], 0.065, 0.016, [0.02, side * 0.33, 0], 'trim')
        s.ellipsoid(g, cloth, [side * 0.107, 0.159, 0.196], [0.053, 0.051, 0.028], [0, side * 0.28, 0], 'metal')
        s.facet(g, light, [side * 0.092, 0.176, 0.221], [0.022, 0.014, 0.006], [0, 0, 0.21], 'trim')
      }
      break
    }
    case 'granaryClerk': {
      hairline(s, g, hair, 0.034, 0.038)
      s.ellipsoid(g, hair, [0.073, 0.141, -0.188], [0.131, 0.133, 0.106], [0, 0, 0.26])
      s.tube(g, trim, [[-0.198, 0.097, 0.031], [-0.145, 0.168, 0.125], [-0.029, 0.183, 0.178], [0.136, 0.159, 0.134],
        [0.199, 0.107, 0.021]], [0.009, 0.013, 0.009, 0.015, 0.009], 'trim')
      for (const side of sides) {
        s.tube(g, bone, [[side * 0.123, 0.149, 0.134], [side * 0.179, 0.251, 0.085], [side * 0.217, 0.343 + side * 0.026, 0.038]],
          [0.014, 0.011, 0.004])
        for (const i of [0, 1, 2]) s.facet(g, trim, [side * (0.162 + i * 0.024), 0.212 + i * 0.041, 0.103 - i * 0.022],
          [0.032, 0.049, 0.018], [0.2, side * 0.15, -side * 0.6], 'trim')
        s.torus(g, trim, [side * 0.217, -0.076, 0.025], 0.03, 0.009, [0, side * 0.41, 0], 'trim')
      }
      break
    }
    case 'frostPainter': {
      hairline(s, g, hair, 0.033, 0.057)
      for (const side of sides) {
        s.tube(g, hair, [[side * 0.191, 0.165, -0.042], [side * 0.205, 0.012, -0.025],
          [side * 0.164, -0.149, 0.029], [side * 0.141, -0.291 + side * 0.057, 0.055]], [0.062, 0.053, 0.043, 0.01])
        for (const i of [0, 1]) s.facet(g, i ? trim : plate, [side * (0.187 - i * 0.051), 0.207 + i * 0.023, 0.086 + i * 0.03],
          [0.038, 0.084 + i * 0.026, 0.031], [-0.29, side * 0.25, -side * (0.79 - i * 0.25)], 'metal')
      }
      s.tube(g, trim, [[-0.172, 0.141, 0.11], [-0.077, 0.165, 0.178], [0, 0.116, 0.185], [0.083, 0.159, 0.167],
        [0.168, 0.139, 0.102]], 0.016, 'trim')
      s.facet(g, light, [0, 0.212, 0.157], [0.057, 0.146, 0.039], [-0.22, 0, 0.08], 'metal')
      break
    }
    case 'dragonScribe': {
      hairline(s, g, hair, 0.008, -0.034)
      for (const side of sides) {
        s.tube(g, trim, [[side * 0.138, 0.18, -0.039], [side * 0.245, 0.237, -0.081], [side * 0.31, 0.309, -0.15],
          [side * 0.326, 0.306, -0.23], [side * 0.283, 0.256, -0.271]], [0.065, 0.045, 0.031, 0.019, 0.005], 'trim')
        s.tube(g, hair, [[side * 0.043, -0.091, 0.211], [side * 0.104, -0.101, 0.194], [side * 0.17, -0.088, 0.142],
          [side * 0.224, -0.048, 0.101], [side * 0.241, -0.014, 0.086]], [0.023, 0.019, 0.013, 0.009, 0.004])
        for (const i of [0, 1]) s.facet(g, trim, [side * (0.176 - i * 0.045), 0.106 + i * 0.018, 0.111 + i * 0.047],
          [0.025, 0.035, 0.021], [0, side * 0.32, -side * 0.26], 'trim')
      }
      s.tube(g, hair, [[0, -0.175, 0.176], [0.022, -0.234, 0.151], [0.029, -0.3, 0.122]], [0.072, 0.047, 0.012])
      s.facet(g, light, [0, 0.154, 0.175], [0.038, 0.052, 0.023], [0, 0, 0.14], 'glow')
      break
    }
    case 'duskTamer': {
      hairline(s, g, hair, 0.019, 0.018)
      s.relief(g, plate, [[-0.126, 0.072], [-0.041, 0.093], [0.055, 0.097], [0.131, 0.063], [0, -0.062]],
        0.034, [0, 0.129, 0.156], undefined, 'metal')
      for (const side of sides) {
        s.tube(g, trim, [[side * 0.157, 0.141, -0.056], [side * 0.246, 0.165, -0.036], [side * 0.343, 0.228, -0.056],
          [side * 0.419, 0.31 + side * 0.021, -0.116]], [0.062, 0.05, 0.027, 0.006], 'trim')
        s.tube(g, plate, [[side * 0.251, 0.18, -0.048], [side * 0.283, 0.268, -0.097], [side * 0.291, 0.339, -0.143]],
          [0.029, 0.023, 0.005], 'metal')
        s.facet(g, light, [side * 0.169, -0.022, 0.119], [0.052, 0.018, 0.019], [0, side * 0.4, side * 0.28])
        s.torus(g, trim, [side * 0.216, -0.076, 0.041], 0.04, 0.010, [0, side * 0.41, 0], 'trim')
      }
      s.facet(g, light, [0, 0.15, 0.188], [0.027, 0.071, 0.022], undefined, 'glow')
      break
    }
    case 'sparkSalvager': {
      hairline(s, g, hair, 0.019, -0.034)
      s.tube(g, plate, [[-0.218, 0.036, -0.067], [-0.147, 0.071, 0.156], [0, 0.039, 0.201],
        [0.144, 0.027, 0.157], [0.218, 0.01, -0.061]], [0.03, 0.039, 0.017, 0.036, 0.029])
      for (const side of sides) {
        const r = side > 0 ? 0.073 : 0.09
        const lens = s.group(g, [side * 0.104, 0.045, 0.203], [0, side * 0.29, 0])
        s.disc(lens, plate, [0, 0, 0], [r, r, 0.054], horizontal, 'metal')
        s.torus(lens, trim, [0, 0, 0.031], r * 0.91, 0.014, undefined, 'trim')
        s.ellipsoid(lens, side > 0 ? 0x6b454b : light, [0, 0, 0.031], [r * 0.72, r * 0.72, 0.021], undefined, side > 0 ? 'metal' : 'glow')
      }
      s.relief(g, plate, [[-0.166, 0.037], [-0.083, 0.062], [0, 0.091], [0.082, 0.062], [0.165, 0.034],
        [0.103, -0.082], [0, -0.097], [-0.11, -0.082]], 0.062, [0, -0.125, 0.183], undefined, 'metal')
      s.disc(g, trim, [0.041, -0.139, 0.224], [0.048, 0.052, 0.056], horizontal, 'trim')
      for (const y of [-0.15, -0.128]) s.bevel(g, iron, [0.039, y, 0.255], [0.062, 0.01, 0.006], undefined, 'metal')
      break
    }
    case 'rainMerchant': {
      hairline(s, g, hair, -0.021, 0.031)
      const hat = s.group(g, [0, 0.165, -0.012], [0.12, 0.08, -0.088])
      hat.scale.z = 0.85
      s.lathe(hat, plate, [0, 0, 0], [[0.192, 0.002], [0.268, -0.039], [0.382, -0.052], [0.39, -0.021],
        [0.338, 0.021], [0.247, 0.081], [0.156, 0.142], [0.061, 0.192], [0, 0.204]], undefined, 'metal')
      s.torus(hat, trim, [0, -0.029, 0], 0.376, 0.015, horizontal, 'trim')
      for (const x of [-0.285, -0.18, 0, 0.18, 0.285]) s.tube(hat, trim, [[x * 0.19, 0.178, 0.054],
        [x * 0.73, 0.096, 0.193 - Math.abs(x) * 0.24], [x, -0.018, 0.368 - Math.abs(x) * 0.49]], [0.009, 0.009, 0.008], 'trim')
      for (const side of sides) s.tube(g, cloth, [[side * 0.227, 0.08, 0.027], [side * 0.2, -0.109, 0.101],
        [side * 0.082, -0.218, 0.159]], [0.019, 0.013, 0.008])
      break
    }
  }
}
