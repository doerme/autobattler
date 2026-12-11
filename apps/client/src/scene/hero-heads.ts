import type { HeroId } from '@autobattler/content'
import { Color } from 'three'
import type { Group } from 'three'
import type { Finish, Point, Sculpt } from './sculpt.ts'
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
  cover?: 'eye-mask' | 'cloth-mask' | 'respirator'
}

const features = {
  mossTracker:     { width: 0.91, length: 1.03, jaw: 0.78, nose: 0.83, brow: 0.30, smile: 0.22, eye: 0.77, iris: 0x5f753f },
  shoalDispatcher: { width: 1.09, length: 0.88, jaw: 1.17, nose: 0.67, brow: 0.12, smile: 0.12, eye: 1.12, iris: 0x365c4d },
  ashBinder:       { width: 0.91, length: 1.06, jaw: 0.84, nose: 1.00, brow: 0.42, smile: -0.21, eye: 0.85, iris: 0x9b5c65, cover: 'eye-mask' },
  starSmith:       { width: 0.95, length: 1.04, jaw: 0.94, nose: 1.04, brow: 0.09, smile: 0.23, eye: 0.90, iris: 0x745235 },
  shieldWeaver:    { width: 0.91, length: 0.95, jaw: 0.78, nose: 0.77, brow: 0.19, smile: 0.29, eye: 0.94, iris: 0x4e446d },
  warehouseBroker: { width: 1.09, length: 0.92, jaw: 1.15, nose: 1.11, brow: -0.04, smile: 0.60, eye: 0.74, iris: 0x59402e },
  fogGuide:        { width: 0.90, length: 1.05, jaw: 0.81, nose: 1.00, brow: 0.30, smile: -0.30, eye: 0.87, iris: 0x4a7771, cover: 'cloth-mask' },
  copperAppraiser: { width: 1.05, length: 0.94, jaw: 1.15, nose: 1.31, brow: 0.26, smile: -0.12, eye: 0.63, iris: 0x604027 },
  alleyKeeper:     { width: 1.04, length: 0.99, jaw: 1.21, nose: 1.02, brow: 0.04, smile: 0.39, eye: 0.81, iris: 0x48362c },
  wellProspector:  { width: 1.00, length: 1.02, jaw: 1.09, nose: 1.15, brow: 0.41, smile: -0.23, eye: 0.74, iris: 0x422e2b },
  stoneMayor:      { width: 1.18, length: 1.00, jaw: 1.23, nose: 1.23, brow: 0.38, smile: -0.12, eye: 0.76, iris: 0x7c6a43, cover: 'eye-mask' },
  emberAccountant: { width: 0.87, length: 1.07, jaw: 0.74, nose: 1.04, brow: 0.06, smile: -0.19, eye: 0.78, iris: 0x6f4230 },
  bellOverseer:    { width: 1.06, length: 1.00, jaw: 1.11, nose: 1.06, brow: 0.23, smile: 0.02, eye: 0.79, iris: 0x664a38 },
  greenApprentice: { width: 0.98, length: 0.96, jaw: 0.87, nose: 0.70, brow: -0.08, smile: 0.44, eye: 1.18, iris: 0x3e6941 },
  granaryClerk:    { width: 0.91, length: 1.08, jaw: 0.91, nose: 0.85, brow: 0.04, smile: 0.19, eye: 0.92, iris: 0x735937 },
  frostPainter:    { width: 0.88, length: 1.13, jaw: 0.75, nose: 0.86, brow: 0.20, smile: -0.03, eye: 0.90, iris: 0x466e91 },
  dragonScribe:    { width: 0.96, length: 1.10, jaw: 0.84, nose: 1.00, brow: 0.47, smile: -0.08, eye: 0.76, iris: 0x725584 },
  duskTamer:       { width: 0.96, length: 1.00, jaw: 0.85, nose: 0.82, brow: 0.21, smile: 0.08, eye: 1.04, iris: 0x427e82, cover: 'cloth-mask' },
  sparkSalvager:   { width: 1.04, length: 0.93, jaw: 1.14, nose: 1.07, brow: 0.34, smile: -0.13, eye: 0.71, iris: 0x634333, cover: 'respirator' },
  rainMerchant:    { width: 0.90, length: 1.02, jaw: 0.80, nose: 0.87, brow: 0.19, smile: 0.15, eye: 0.85, iris: 0x577993, cover: 'cloth-mask' },
} satisfies Partial<Record<HeroId, Features>>

const sides = [-1, 1] as const
const bone = 0xe4c8a1
const iron = 0x343740
const horizontal: Point = [Math.PI / 2, 0, 0]

function tint(base: number, mix: number, amount: number) {
  return new Color(base).lerp(new Color(mix), amount).getHex()
}

function portraitEyes(s: Sculpt, head: Group, style: HeroStyle, f: Features) {
  const lid = tint(style.skin, 0x694957, 0.24)
  const lash = tint(style.skin, style.hair, 0.58)
  const irisRim = tint(f.iris, 0x272435, 0.30)
  const columns = [-1, -0.80, -0.51, -0.25, 0, 0.25, 0.51, 0.80, 1]
  const irisRadius = 0.014 + f.eye * 0.0055

  for (const side of sides) {
    const eye = (u: number, height: number, raise = 0): Point => {
      const arch = Math.max(0.035, Math.cos(u * Math.PI / 2) ** 0.86)
      return [side * (0.094 + 0.049 * u), 0.047 + u * (0.004 + f.brow * 0.010) + height * arch,
        0.179 - 0.016 * u - 0.014 * u * u + raise * arch]
    }
    const upper = columns.map(u => eye(side * u, 0.016 + f.eye * 0.011))
    const middle = columns.map(u => eye(side * u, 0, 0.010))
    const lower = columns.map(u => eye(side * u, -0.012 - f.eye * 0.006))
    s.ribbon(head, 0xf2e8da, [upper, middle, lower], 'matte', 0.005)
    s.tube(head, lid, upper, [0.002, 0.0055, 0.0065, 0.005, 0.002])
    s.tube(head, lash, columns.map(u => eye(side * u, 0.013 + f.eye * 0.011, 0.004)),
      [0.001, 0.0025, 0.0029, 0.0025, 0.001])
    s.tube(head, lid, lower, [0.002, 0.0035, 0.0045, 0.0035, 0.002])

    const x = side * 0.094
    s.ellipsoid(head, irisRim, [x, 0.0495, 0.188], [irisRadius, irisRadius * 0.96, 0.006])
    s.ellipsoid(head, f.iris, [x, 0.0495, 0.192], [irisRadius * 0.84, irisRadius * 0.82, 0.004])
    s.ellipsoid(head, 0x211e28, [x, 0.0505, 0.195], [irisRadius * 0.46, irisRadius * 0.55, 0.0035])
    s.ellipsoid(head, 0xfff8e9, [x - 0.005, 0.057, 0.198], [0.0043, 0.0049, 0.002])
    if (f.cover !== 'eye-mask') {
      s.tube(head, tint(style.hair, style.skin, 0.10), [[side * 0.047, 0.091 - f.brow * 0.013, 0.168],
        [side * 0.074, 0.105, 0.171], [side * 0.111, 0.110 + f.brow * 0.009, 0.156],
        [side * 0.151, 0.093 + f.brow * 0.018, 0.129]], [0.0045, 0.009, 0.0095, 0.0022])
    }
  }
}

function portrait(s: Sculpt, head: Group, style: HeroStyle, f: Features) {
  const { skin } = style
  const mouthVisible = f.cover !== 'cloth-mask' && f.cover !== 'respirator'
  s.ellipsoid(head, skin, [0, 0.007, -0.037], [0.211, 0.245, 0.168], [0.07, 0, 0])
  // Blend the bridge, nose tip and cheeks into the same surface so they shade together.
  const faceRows = [
    [0.256, 0.064, -0.002, 0.052, 0], [0.229, 0.143, 0.042, 0.071, 0], [0.168, 0.207, 0.053, 0.116, 0],
    [0.112, 0.211, 0.060, 0.107, 0.004], [0.079, 0.204, 0.064, 0.105, 0.012],
    [0.048, 0.199, 0.067, 0.103, 0.020], [0.021, 0.197, 0.076, 0.103, 0.034],
    [-0.010, 0.196, 0.085, 0.109, 0.047], [-0.032, 0.193, 0.086, 0.113, 0.044],
    [-0.053, 0.182, 0.086, 0.115, 0.029], [-0.075, 0.176, 0.083, 0.127, 0.009],
    [-0.113, 0.160 * f.jaw, 0.076, 0.132, 0], [-0.151, 0.142 * f.jaw, 0.067, 0.139, 0],
    [-0.182, 0.119 * f.jaw, 0.059, 0.134, 0], [-0.212, 0.082 * f.jaw, 0.048, 0.104, 0],
    [-0.228, 0.039 * f.jaw, 0.036, 0.057, 0],
  ] as const
  const columns = [-1, -0.85, -0.68, -0.50, -0.34, -0.23, -0.15, -0.075, 0, 0.075, 0.15, 0.23, 0.34, 0.50, 0.68, 0.85, 1]
  const noseScale = f.nose * (mouthVisible ? 1 : 0.18)
  s.ribbon(head, skin, faceRows.map(([y, width, edge, curve, bridge]) => columns.map((u): Point => {
    const x = u * width
    const nose = bridge * noseScale * Math.exp(-((x / (0.035 * f.nose)) ** 2))
    const cheeks = 0.010 * Math.exp(-(((y + 0.051) / 0.057) ** 2) - (((Math.abs(u) - 0.53) / 0.25) ** 2))
    return [x, y, edge + curve * (1 - u * u) + nose + cheeks]
  })), 'matte', 0.013)

  const innerEar = tint(skin, 0x704651, 0.31)
  for (const side of sides) {
    s.ellipsoid(head, skin, [side * 0.205, -0.016, -0.009], [0.042, 0.070, 0.037], [0.08, 0, -side * 0.32])
    s.ellipsoid(head, innerEar, [side * 0.224, -0.018, 0.016], [0.016, 0.034, 0.013], [0, side * 0.26, -side * 0.32])
  }
  if (f.cover !== 'respirator') portraitEyes(s, head, style, f)
  if (!mouthVisible) return

  const lip = tint(skin, 0x854a56, 0.38)
  const mouth = 0.062 * f.jaw
  const corner = -0.115 + f.smile * 0.022
  s.ellipsoid(head, lip, [0, -0.130, 0.208], [mouth * 0.69, 0.009, 0.009])
  s.tube(head, tint(lip, 0x4e343a, 0.38), [[-mouth, corner, 0.196], [-mouth * 0.47, -0.117, 0.212],
    [0, -0.119, 0.216], [mouth * 0.44, -0.117, 0.212], [mouth, corner + 0.002, 0.196]],
    [0.002, 0.0038, 0.004, 0.0037, 0.0017])
}

function hairline(s: Sculpt, g: Group, hair: number, tall = 0, sweep = 0) {
  s.ellipsoid(g, hair, [0, 0.076 + tall * 0.48, -0.078], [0.218, 0.199 + tall * 0.51, 0.159])
  s.ribbon(g, hair, [
    [[-0.195, 0.184, -0.046], [-0.162, 0.225, 0.013], [-0.097, 0.254 + tall, 0.078], [0.010, 0.271 + tall, 0.103],
      [0.112, 0.255 + tall, 0.081], [0.170, 0.213, 0.023], [0.199, 0.176, -0.040]],
    [[-0.217, 0.091, 0.041], [-0.181, 0.151 + sweep * 0.36, 0.116], [-0.113, 0.197 + sweep * 0.52, 0.155],
      [0.005, 0.214 + sweep * 0.25, 0.170], [0.102, 0.197 - sweep * 0.55, 0.164],
      [0.181, 0.151 - sweep * 0.31, 0.121], [0.217, 0.092, 0.042]],
    [[-0.205, -0.069, 0.059], [-0.179, 0.085 + sweep * 0.43, 0.120], [-0.114, 0.136 + sweep * 0.71, 0.155],
      [-0.024, 0.160 + sweep * 0.56, 0.181], [0.079, 0.147 - sweep * 0.30, 0.177],
      [0.155, 0.119 - sweep * 0.53, 0.142], [0.204, -0.050, 0.059]],
  ], 'matte', 0.017)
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

function eyeMask(s: Sculpt, head: Group, mask: number, edge: number, finish: Finish) {
  const aperture: readonly Point[] = [
    [0.039, 0.049, 0.188], [0.060, 0.071, 0.185], [0.095, 0.079, 0.188],
    [0.131, 0.074, 0.172], [0.153, 0.052, 0.151], [0.131, 0.032, 0.176],
    [0.094, 0.022, 0.188], [0.060, 0.030, 0.191], [0.039, 0.049, 0.188],
  ]
  const outline: readonly Point[] = [
    [0.009, 0.057, 0.201], [0.037, 0.112, 0.183], [0.094, 0.133, 0.175],
    [0.164, 0.121, 0.140], [0.218, 0.055, 0.077], [0.184, -0.040, 0.124],
    [0.132, -0.061, 0.161], [0.064, -0.029, 0.202], [0.009, 0.057, 0.201],
  ]
  for (const side of sides) {
    const opening = aperture.map(([x, y, z]): Point => [side * x, y, z])
    const boundary = outline.map(([x, y, z]): Point => [side * x, y, z])
    const bevel = boundary.map(([x, y, z], i): Point => [
      x * 0.72 + opening[i][0] * 0.28, y * 0.72 + opening[i][1] * 0.28, z * 0.68 + opening[i][2] * 0.32 + 0.011,
    ])
    s.ribbon(head, mask, [boundary, bevel, opening], finish, 0.018)
    s.tube(head, edge, boundary.slice(1, 8), [0.0025, 0.005, 0.006, 0.0045, 0.0045, 0.003, 0.002], finish)
    s.tube(head, edge, [[side * 0.218, 0.055, 0.080], [side * 0.226, 0.034, 0.036],
      [side * 0.217, 0.029, -0.024]], [0.008, 0.009, 0.008], finish)
  }
  s.ribbon(head, mask, [
    [[-0.045, 0.108, 0.180], [0, 0.123, 0.188], [0.045, 0.108, 0.180]],
    [[-0.034, 0.068, 0.194], [0, 0.077, 0.207], [0.034, 0.068, 0.194]],
    [[-0.025, 0.047, 0.195], [0, 0.030, 0.229], [0.025, 0.047, 0.195]],
  ], finish, 0.019)
}

function clothMask(s: Sculpt, head: Group, fabric: number, binding: number, diagonal: number, drop: number) {
  const columns = [-1, -0.79, -0.52, -0.26, 0, 0.26, 0.52, 0.79, 1]
  const rows = [
    [-0.034, 0.206, 0.066, 0.222, 0.056], [-0.060, 0.204, 0.080, 0.248, 0.024],
    [-0.095, 0.192, 0.081, 0.242, 0.011], [-0.126, 0.174, 0.077, 0.227, 0.006],
    [-0.150, 0.161, 0.071, 0.224, 0.005], [-0.183, 0.134, 0.071, 0.199, 0.004],
    [-0.208, 0.092, 0.070, 0.168, 0.004],
  ] as const
  const cloth = rows.map(([y, width, edge, center, peak], row) => columns.map((u): Point => {
    const curve = (1 - u * u) ** 0.65
    return [u * width, y + peak * curve + diagonal * u - drop * row / (rows.length - 1), edge + (center - edge) * curve]
  }))
  s.ribbon(head, fabric, cloth, 'matte', 0.017)
  s.tube(head, binding, cloth[0].map(([x, y, z]): Point => [x, y, z + 0.006]), [0.005, 0.007, 0.006, 0.007, 0.005])
  s.tube(head, binding, cloth[5].map(([x, y, z]): Point => [x, y, z + 0.012]), [0.002, 0.004, 0.0045, 0.004, 0.002])
  s.tube(head, tint(fabric, binding, 0.31), cloth[3].map(([x, y, z]): Point => [x, y, z + 0.011]),
    [0.0025, 0.004, 0.0048, 0.004, 0.0025])
  for (const side of sides) {
    const edge = side < 0 ? 0 : columns.length - 1
    s.tube(head, fabric, [cloth[1][edge], [side * 0.224, -0.056 + diagonal * side, 0.034],
      [side * 0.216, -0.035, -0.042]], [0.014, 0.016, 0.012])
  }
}

function forgeHelmet(s: Sculpt, g: Group, { plate, cloth, trim, light }: HeroStyle) {
  s.bevel(g, plate, [0, 0.045, -0.028], [0.45, 0.406, 0.357], undefined, 'metal')
  s.ellipsoid(g, plate, [0, 0.154, -0.002], [0.253, 0.115, 0.193], undefined, 'metal')
  s.relief(g, iron, [[-0.215, 0.097], [-0.16, 0.177], [0.16, 0.177], [0.215, 0.093], [0.185, -0.143],
    [0.105, -0.193], [-0.105, -0.193], [-0.185, -0.143]], 0.065, [0, 0, 0.172], undefined, 'metal')
  s.bevel(g, trim, [0, 0.109, 0.213], [0.386, 0.080, 0.071], undefined, 'trim')
  s.bevel(g, tint(trim, 0xffe1a2, 0.37), [0, 0.133, 0.248], [0.342, 0.015, 0.015], undefined, 'trim')
  s.bevel(g, iron, [0, 0.051, 0.239], [0.365, 0.098, 0.060], undefined, 'metal')
  s.bevel(g, cloth, [0, 0.055, 0.269], [0.318, 0.055, 0.018], undefined, 'metal')
  s.bevel(g, light, [0, 0.054, 0.280], [0.276, 0.021, 0.014], undefined, 'glow')
  s.bevel(g, tint(light, 0xffd499, 0.58), [0, 0.061, 0.288], [0.252, 0.005, 0.005], undefined, 'glow')
  for (const side of sides) {
    s.bevel(g, trim, [side * 0.190, 0.052, 0.231], [0.026, 0.095, 0.050], [0, side * 0.37, -side * 0.12], 'trim')
    s.disc(g, trim, [side * 0.161, -0.080, 0.220], [0.040, 0.046, 0.049], horizontal, 'trim')
    s.disc(g, iron, [side * 0.161, -0.080, 0.249], [0.027, 0.027, 0.019], horizontal, 'metal')
    s.disc(g, plate, [side * 0.161, -0.080, 0.262], [0.014, 0.022, 0.012], horizontal, 'metal')
    s.bevel(g, trim, [side * 0.171, 0.171, -0.069], [0.079, 0.154, 0.102], [0.12, 0, -side * 0.22], 'trim')
  }
  s.bevel(g, trim, [0, -0.098, 0.241], [0.211, 0.112, 0.067], undefined, 'trim')
  s.bevel(g, iron, [0, -0.098, 0.274], [0.176, 0.078, 0.024], undefined, 'metal')
  for (const x of [-0.060, -0.030, 0, 0.030, 0.060]) {
    s.bevel(g, 0x222129, [x, -0.097, 0.288], [0.014, 0.054 - Math.abs(x) * 0.23, 0.008], [0, 0, -0.16], 'metal')
    s.bevel(g, plate, [x + 0.009, -0.097, 0.286], [0.007, 0.052 - Math.abs(x) * 0.23, 0.009], [0, 0, -0.16], 'metal')
  }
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
      eyeMask(s, g, tint(plate, 0x7a445c, 0.51), trim, 'metal')
      for (const side of sides) {
        s.tube(g, plate, [[side * 0.147, 0.159, -0.041], [side * 0.226, 0.264, -0.055], [side * 0.221, 0.358, -0.012],
          [side * 0.174, 0.424 + side * 0.022, 0.056], [side * 0.166, 0.437 + side * 0.022, 0.114]], [0.082, 0.066, 0.042, 0.018, 0.005], 'metal')
        for (const y of [0.21, 0.263]) s.torus(g, trim, [side * (0.181 + (y - 0.2) * 0.6), y, -0.049], 0.062 - (y - 0.21) * 0.18,
          0.009, [1.49, 0, side * 0.4], 'trim')
        s.tube(g, tint(skin, 0x7d3b56, 0.51), [[side * 0.137, -0.044, 0.155], [side * 0.116, -0.085, 0.147],
          [side * 0.092, -0.124, 0.152]], [0.008, 0.007, 0.002])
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
      clothMask(s, g, 0x4d6e66, 0x91ac92, -0.019, 0.026)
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
      s.ellipsoid(g, plate, [0, 0.094, -0.073], [0.224, 0.175, 0.156])
      s.relief(g, plate, [[-0.212, 0.080], [-0.130, 0.129], [0.060, 0.134], [0.211, 0.072], [0.182, -0.032],
        [0.074, -0.010], [-0.023, -0.035], [-0.118, -0.021], [-0.190, -0.041]], 0.088, [0, 0.164, 0.079])
      eyeMask(s, g, tint(plate, skin, 0.48), 0xb2a48a, 'matte')
      for (const side of sides) {
        s.tube(g, 0x595954, [[side * 0.186, -0.010, 0.131], [side * 0.167, -0.020, 0.153],
          [side * 0.164, -0.033, 0.154], [side * 0.144, -0.039, 0.171]], [0.002, 0.004, 0.004, 0.0015])
      }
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
      clothMask(s, g, 0x464364, 0x6e8599, 0.008, 0)
      s.tube(g, 0x9bb0ba, [[-0.023, -0.105, 0.243], [0, -0.116, 0.249], [0.023, -0.105, 0.244]],
        [0.002, 0.004, 0.002])
      break
    }
    case 'sparkSalvager': {
      hairline(s, g, hair, 0.019, -0.034)
      s.tube(g, cloth, [[-0.215, 0.038, -0.076], [-0.191, 0.053, 0.097], [0, 0.039, 0.173],
        [0.192, 0.047, 0.102], [0.215, 0.022, -0.081]], [0.023, 0.029, 0.019, 0.026, 0.023])
      s.bevel(g, trim, [0, 0.049, 0.187], [0.080, 0.026, 0.037], undefined, 'metal')
      for (const side of sides) {
        const r = side > 0 ? 0.073 : 0.09
        const lens = s.group(g, [side * 0.101, 0.049, 0.172], [0, side * 0.24, 0])
        s.disc(lens, plate, [0, 0, 0], [r, r * 1.04, 0.058], horizontal, 'metal')
        s.torus(lens, trim, [0, 0, 0.032], r * 0.88, 0.010, undefined, 'trim')
        s.ellipsoid(lens, side > 0 ? 0x664857 : 0xbc6734, [0, 0, 0.031], [r * 0.78, r * 0.78, 0.018], undefined, 'metal')
        s.tube(lens, tint(trim, light, 0.56), [[-r * 0.42, r * 0.25, 0.048], [-r * 0.25, r * 0.46, 0.048],
          [-r * 0.03, r * 0.53, 0.047]], [0.002, 0.004, 0.002], 'trim')
      }
      s.ribbon(g, plate, [
        [[-0.195, -0.058, 0.070], [-0.109, -0.048, 0.165], [0, -0.010, 0.212], [0.109, -0.048, 0.165], [0.195, -0.058, 0.070]],
        [[-0.177, -0.123, 0.088], [-0.112, -0.137, 0.213], [0, -0.121, 0.252], [0.112, -0.137, 0.213], [0.177, -0.123, 0.088]],
        [[-0.105, -0.186, 0.088], [-0.064, -0.205, 0.153], [0, -0.211, 0.186], [0.064, -0.205, 0.153], [0.105, -0.186, 0.088]],
      ], 'metal', 0.034)
      s.disc(g, trim, [0.044, -0.123, 0.244], [0.051, 0.056, 0.041], horizontal, 'trim')
      for (const y of [-0.139, -0.123, -0.107]) s.bevel(g, iron, [0.044, y, 0.269], [0.073, 0.009, 0.008], undefined, 'metal')
      for (const y of [-0.122, -0.100]) {
        s.bevel(g, iron, [-0.072, y, 0.238], [0.064, 0.012, 0.010], [0, -0.23, -0.13], 'metal')
      }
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
      clothMask(s, g, 0x2d445e, 0x648498, 0.016, 0.011)
      break
    }
  }
}
