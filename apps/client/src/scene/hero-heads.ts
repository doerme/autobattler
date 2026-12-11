import type { HeroModelId } from './hero-models.ts'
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
} satisfies Partial<Record<HeroModelId, Features>>

const sides = [-1, 1] as const
const bone = 0xe4c8a1
const iron = 0x343740
const horizontal: Point = [Math.PI / 2, 0, 0]

function tint(base: number, mix: number, amount: number) {
  return new Color(base).lerp(new Color(mix), amount).getHex()
}

// Horizontal sections carry the jaw, cranium and nose bridge into one continuous shell.
const faceProfile = [
  [0.252, 0.033, -0.051, 0.065, 0.042, 0, 0], [0.238, 0.106, -0.043, 0.103, 0.092, 0, 0],
  [0.206, 0.159, -0.032, 0.149, 0.128, 0, 0], [0.164, 0.192, -0.024, 0.175, 0.149, 0, 0],
  [0.127, 0.204, -0.018, 0.189, 0.161, 0.007, 0], [0.104, 0.208, -0.015, 0.194, 0.168, 0.010, 0],
  [0.082, 0.209, -0.014, 0.196, 0.170, 0.018, 0], [0.062, 0.207, -0.014, 0.195, 0.170, 0.026, 0],
  [0.044, 0.204, -0.011, 0.194, 0.169, 0.031, 0], [0.025, 0.203, -0.008, 0.196, 0.167, 0.039, 0],
  [0.002, 0.202, -0.005, 0.199, 0.164, 0.045, 0], [-0.020, 0.197, -0.004, 0.200, 0.157, 0.059, 0.06],
  [-0.038, 0.192, -0.004, 0.201, 0.150, 0.065, 0.10], [-0.054, 0.186, -0.006, 0.205, 0.146, 0.042, 0.18],
  [-0.071, 0.180, -0.009, 0.208, 0.142, 0.013, 0.26], [-0.092, 0.175, -0.013, 0.215, 0.135, 0, 0.48],
  [-0.112, 0.167, -0.014, 0.220, 0.123, 0, 0.69], [-0.135, 0.155, -0.016, 0.225, 0.106, 0, 0.86],
  [-0.160, 0.142, -0.013, 0.222, 0.089, 0, 1], [-0.185, 0.125, -0.004, 0.216, 0.069, 0, 1],
  [-0.211, 0.098, 0.017, 0.186, 0.053, 0, 1], [-0.230, 0.062, 0.037, 0.136, 0.042, 0, 1],
  [-0.238, 0.023, 0.055, 0.064, 0.023, 0, 1],
] as const

const faceAngles = [0, 0.08, 0.16, 0.24, 0.34, 0.45, 0.56, 0.70, 0.87, 1.05, 1.28, Math.PI / 2, 1.95, 2.35, 2.75, Math.PI]
const faceColumns = [...faceAngles.slice(1).reverse().map(angle => -angle), ...faceAngles]
type DepthAt = (x: number, y: number) => number

function facialPlanes(x: number, y: number, bridge: number, f: Features, noseScale: number) {
  const outward = Math.abs(x)
  const mound = (dx: number, dy: number) => Math.exp(-dx * dx - dy * dy)
  const brow = (0.022 + f.brow * 0.030) * mound((outward - 0.087) / 0.082, (y - 0.091 - outward * 0.14) / 0.025)
  const orbit = 0.035 * mound((outward - 0.094) / 0.056, (y - 0.047 - outward * 0.035) / 0.031)
  const cheek = (0.028 + (1 - f.jaw) * 0.028) * mound((outward - 0.126) / 0.052, (y + 0.022 - outward * 0.11) / 0.036)
  const hollow = 0.021 * mound((outward - 0.117) / 0.052, (y + 0.087 + outward * 0.11) / 0.058)
  const nose = bridge * mound(x / (0.030 * f.nose), 0)
  const nostril = 0.022 * mound((outward - 0.031 * f.nose) / 0.022, (y + 0.046) / 0.017)
  const chin = 0.012 * mound(x / (0.048 * f.jaw), (y + 0.182) / 0.022)
  return brow - orbit + cheek - hollow + (nose + nostril) * noseScale + chin
}

function portraitEyes(s: Sculpt, head: Group, style: HeroStyle, f: Features, depthAt: DepthAt) {
  const lid = tint(style.skin, 0x775653, 0.24)
  const lash = tint(style.skin, style.hair, 0.62)
  const sclera = tint(0xe2d2b8, style.skin, 0.16)
  const columns = [-1, -0.79, -0.54, -0.27, 0, 0.27, 0.54, 0.79, 1]
  const irisRadius = 0.0105 + f.eye * 0.0045
  const upperRise = 0.013 + f.eye * 0.008
  const lowerRise = -0.008 - f.eye * 0.005

  for (const side of sides) {
    const tilt = 0.004 + f.brow * 0.014 + side * 0.0015
    const inner = depthAt(side * 0.047, 0.046 - tilt) + 0.009
    const outer = depthAt(side * 0.142, 0.046 + tilt) + 0.010
    const eyePoint = (u: number, contour: number, bulge = 0): Point => {
      const arch = Math.max(0.04, (1 - u * u) ** 0.72)
      return [side * (0.0945 + 0.0475 * u), 0.046 + tilt * u + contour * arch,
        inner * (1 - u) * 0.5 + outer * (1 + u) * 0.5 + (0.017 + bulge) * arch]
    }
    const upper = columns.map(u => eyePoint(side * u, upperRise))
    const lower = columns.map(u => eyePoint(side * u, lowerRise, 0.001))
    s.ribbon(head, sclera, [upper, columns.map(u => eyePoint(side * u, 0, 0.008)), lower], 'hide', 0.004)

    const fold = (edge: readonly Point[], lift: number) => edge.map(([x, y], i): Point => {
      const raised = y + lift * (0.12 + 0.88 * Math.cos(columns[i] * Math.PI / 2))
      return [x, raised, depthAt(x, raised) + 0.007]
    })
    s.ribbon(head, style.skin, [fold(upper, 0.022), upper], 'hide', 0.010)
    s.ribbon(head, lid, [lower, fold(lower, -0.021)], 'hide', 0.009)
    s.tube(head, lash, upper, [0.002, 0.004, 0.0048, 0.0037, 0.0014], 'hide')

    const [x, y, z] = eyePoint(0, 0.002, 0.010)
    const angle: Point = [0, side * Math.atan2(inner - outer, 0.095), 0]
    s.ellipsoid(head, tint(f.iris, 0x29252b, 0.18), [x, y, z], [irisRadius, irisRadius, 0.0046], angle, 'hide')
    s.ellipsoid(head, 0x282328, [x, y + 0.001, z + 0.0043], [irisRadius * 0.51, irisRadius * 0.57, 0.0022], angle, 'hide')
    s.ellipsoid(head, 0xead6bd, [x - 0.004, y + 0.005, z + 0.006], [0.0024, 0.003, 0.0015], angle, 'hide')
    if (f.cover !== 'eye-mask') {
      const brow = [[0.049, 0.090 - f.brow * 0.020], [0.078, 0.101 - f.brow * 0.010],
        [0.112, 0.105 + f.brow * 0.009], [0.146, 0.094 + f.brow * 0.021], [0.161, 0.086 + f.brow * 0.019]]
      s.tube(head, tint(style.hair, style.skin, 0.14), brow.map(([x, y]): Point => [side * x, y, depthAt(x, y) + 0.006]),
        [0.004, 0.0078, 0.0081, 0.005, 0.0017], 'hide')
    }
  }
}

function portrait(s: Sculpt, head: Group, style: HeroStyle, f: Features) {
  const { skin } = style
  const mouthVisible = f.cover !== 'cloth-mask' && f.cover !== 'respirator'
  const noseScale = f.nose * (mouthVisible ? 1 : 0.29)
  const sections = faceProfile.map(([y, width, seam, front, back, bridge, jaw]) =>
    [y, width * (1 + (f.jaw - 1) * jaw), seam, front, back, bridge] as const)
  const frontAt = (x: number, row: typeof sections[number]) => {
    const [y, width, seam, front, , bridge] = row
    return seam + front * Math.max(0, 1 - (x / width) ** 2) ** 0.63 + facialPlanes(x, y, bridge, f, noseScale)
  }
  const depthAt: DepthAt = (x, y) => {
    const at = sections.findIndex(([height]) => height <= y)
    const i = at < 0 ? sections.length - 1 : Math.max(at, 1)
    const above = sections[i - 1]
    const below = sections[i]
    const t = Math.min(1, Math.max(0, (above[0] - y) / (above[0] - below[0])))
    return frontAt(x, above) * (1 - t) + frontAt(x, below) * t
  }
  s.ribbon(head, skin, sections.map(section => faceColumns.map((angle): Point => {
    const [y, width, seam, , back] = section
    const x = width * Math.sin(angle)
    const arc = Math.cos(angle)
    const z = Math.abs(angle) <= Math.PI / 2 ? frontAt(x, section)
      : seam + back * arc + (frontAt(width, section) - seam) * (1 + arc)
    return [x, y, z]
  })), 'hide', 0.012)
  s.ellipsoid(head, skin, [0, 0.243, -0.039], [0.038, 0.016, 0.063], undefined, 'hide')
  s.ellipsoid(head, skin, [0, -0.228, 0.072], [0.032, 0.013, 0.050], undefined, 'hide')

  const innerEar = tint(skin, 0x704651, 0.37)
  for (const side of sides) {
    s.ellipsoid(head, skin, [side * 0.202, -0.011, -0.015], [0.043, 0.062, 0.035], [0.12, 0, -side * 0.34], 'hide')
    s.ellipsoid(head, innerEar, [side * 0.224, -0.018, 0.011], [0.016, 0.033, 0.013], [0, side * 0.26, -side * 0.34], 'hide')
    s.tube(head, skin, [[side * 0.205, 0.019, 0.020], [side * 0.224, 0.008, 0.023],
      [side * 0.223, -0.019, 0.025], [side * 0.208, -0.044, 0.016]], [0.007, 0.008, 0.006, 0.004], 'hide')
  }
  if (f.cover !== 'respirator') portraitEyes(s, head, style, f, depthAt)
  if (!mouthVisible) return

  const lip = tint(skin, 0x814c4c, 0.30)
  const lipPoint = (x: number, y: number, offset: number): Point => [x, y, depthAt(x, y) + offset]
  for (const side of sides) {
    const nostril = side * 0.033 * f.nose
    s.tube(head, tint(skin, 0x4d3433, 0.45), [lipPoint(nostril * 0.65, -0.054, 0.0065),
      lipPoint(nostril, -0.049, 0.007), lipPoint(nostril * 1.34, -0.055, 0.006)], [0.002, 0.0042, 0.0016], 'hide')
  }
  const mouth = 0.059 * f.jaw
  const columns = [-1, -0.74, -0.40, -0.17, 0, 0.17, 0.40, 0.74, 1]
  const seam = columns.map(u => lipPoint(u * mouth, -0.118 + u * u * f.smile * 0.024 + Math.abs(u) * 0.003, 0.009 - Math.abs(u) * 0.003))
  const lowerLip = seam.map(([x, y], i) => lipPoint(x, y - 0.015 * (1 - Math.abs(columns[i])) - 0.002, 0.007))
  s.ribbon(head, lip, [seam, lowerLip], 'hide', 0.006)
  s.tube(head, tint(lip, 0x4e343a, 0.47), seam, [0.0018, 0.0031, 0.0034, 0.0032, 0.0016], 'hide')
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
  const columns = [-1, -0.86, -0.67, -0.44, -0.23, 0, 0.23, 0.44, 0.67, 0.86, 1]
  const rows = [
    [0.326 + point, 0.031, 0.011, 0.112, -0.010], [0.272 + point * 0.31, 0.175, 0.135, 0.292, -0.014],
    [0.242, 0.225, 0.155, 0.342, -0.022], [0.153, 0.250, 0.154, 0.394, 0.009],
    [0.013, 0.252, 0.132, 0.382, -0.016], [-0.085, 0.224 + flare * 0.59, 0.139, 0.337, 0.016],
    [-0.166, 0.201 + flare * 0.75, 0.115, 0.294, -0.019], [-0.226, 0.177 + flare, 0.113, 0.264, 0.012],
  ] as const
  const cloth = rows.map(([y, w, z, depth, fold]) => columns.map((u): Point => [
    Math.sin(u * Math.PI / 2) * w - point * 0.34 * (y + 0.27), y - 0.053 * u * u + 0.019 * u * (0.28 - y),
    z - depth * Math.cos(u * Math.PI / 2) + fold * Math.cos(u * 2.6),
  ]))
  s.ribbon(g, outer, cloth, 'cloth', 0.044)
  const crown: Point = [-point * 0.35, 0.267 + point * 0.41, 0.163]
  const rim = [...cloth.slice(1).reverse().map(row => row[0]), crown, ...cloth.slice(1).map(row => row[row.length - 1])]
  s.tube(g, edge, rim, [0.031, 0.024, 0.020, 0.024, 0.032], 'cloth')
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
  s.ribbon(head, fabric, cloth, 'cloth', 0.017)
  s.tube(head, binding, cloth[0].map(([x, y, z]): Point => [x, y, z + 0.006]), [0.005, 0.007, 0.006, 0.007, 0.005], 'cloth')
  s.tube(head, binding, cloth[5].map(([x, y, z]): Point => [x, y, z + 0.012]), [0.002, 0.004, 0.0045, 0.004, 0.002], 'cloth')
  s.tube(head, tint(fabric, binding, 0.31), cloth[3].map(([x, y, z]): Point => [x, y, z + 0.011]),
    [0.0025, 0.004, 0.0048, 0.004, 0.0025], 'cloth')
  for (const side of sides) {
    const edge = side < 0 ? 0 : columns.length - 1
    s.tube(head, fabric, [cloth[1][edge], [side * 0.224, -0.056 + diagonal * side, 0.034],
      [side * 0.216, -0.035, -0.042]], [0.014, 0.016, 0.012], 'cloth')
  }
}

function helmetBowl(s: Sculpt, g: Group, color: number, width: number, height: number, square: number) {
  const profile = [
    [0.278, 0.047, -0.037, 0.046, 0.038], [0.262, 0.132, -0.043, 0.112, 0.087],
    [0.214, 0.185, -0.043, 0.172, 0.128], [0.142, 0.219, -0.039, 0.193, 0.163],
    [0.056, 0.232, -0.038, 0.182, 0.176], [-0.048, 0.229, -0.039, 0.151, 0.171],
    [-0.149, 0.201, -0.046, 0.133, 0.144], [-0.199, 0.165, -0.014, 0.112, 0.109],
  ]
  const angles = [0, 0.38, 0.76, 1.13, Math.PI / 2, 2.04, 2.58, Math.PI]
  const columns = [...angles.slice(1).reverse().map(angle => -angle), ...angles]
  s.ribbon(g, color, profile.map(([y, x, seam, front, back]) => columns.map((angle): Point => {
    const arc = Math.cos(angle)
    return [x * width * Math.sign(angle) * Math.abs(Math.sin(angle)) ** square, y * height,
      seam + (arc > 0 ? front : back) * Math.sign(arc) * Math.abs(arc) ** square]
  })), 'metal', 0.036)
  s.disc(g, color, [0, height * 0.274, -0.038], [0.040 * width, 0.053 * width, 0.018], undefined, 'metal')
}

function forgeHelmet(s: Sculpt, g: Group, { plate, cloth, trim, light }: HeroStyle) {
  helmetBowl(s, g, plate, 1.05, 0.96, 0.64)
  s.relief(g, iron, [[-0.215, 0.097], [-0.16, 0.177], [0.16, 0.177], [0.215, 0.093], [0.185, -0.143],
    [0.105, -0.193], [-0.105, -0.193], [-0.185, -0.143]], 0.043, [0, 0, 0.174], undefined, 'metal')
  s.ribbon(g, trim, [
    [[-0.248, 0.123, 0.105], [-0.146, 0.172, 0.194], [0, 0.180, 0.224], [0.146, 0.172, 0.194], [0.248, 0.123, 0.105]],
    [[-0.251, 0.090, 0.132], [-0.149, 0.110, 0.247], [0, 0.108, 0.290], [0.149, 0.110, 0.247], [0.251, 0.090, 0.132]],
    [[-0.229, 0.070, 0.148], [-0.146, 0.078, 0.256], [0, 0.076, 0.296], [0.146, 0.078, 0.256], [0.229, 0.070, 0.148]],
  ], 'trim', 0.043)
  s.ribbon(g, tint(iron, cloth, 0.17), [
    [[-0.192, 0.074, 0.205], [-0.116, 0.065, 0.252], [0, 0.069, 0.272], [0.116, 0.065, 0.252], [0.192, 0.074, 0.205]],
    [[-0.178, 0.015, 0.205], [-0.112, 0.022, 0.242], [0, 0.025, 0.270], [0.112, 0.022, 0.242], [0.178, 0.015, 0.205]],
  ], 'metal', 0.027)
  s.tube(g, tint(light, 0xb64d28, 0.38), [[-0.152, 0.050, 0.239], [-0.092, 0.043, 0.272], [0, 0.047, 0.29],
    [0.092, 0.043, 0.272], [0.152, 0.050, 0.239]], [0.004, 0.007, 0.008, 0.007, 0.004], 'glow')
  for (const side of sides) {
    s.ribbon(g, plate, [
      [[side * 0.104, 0.021, 0.266], [side * 0.172, 0.031, 0.247], [side * 0.233, 0.077, 0.131]],
      [[side * 0.114, -0.054, 0.282], [side * 0.190, -0.066, 0.232], [side * 0.246, -0.012, 0.106]],
      [[side * 0.098, -0.159, 0.254], [side * 0.168, -0.167, 0.202], [side * 0.219, -0.121, 0.100]],
      [[side * 0.061, -0.189, 0.204], [side * 0.131, -0.205, 0.178], [side * 0.173, -0.169, 0.083]],
    ], 'metal', 0.047)
    s.disc(g, trim, [side * 0.170, -0.065, 0.250], [0.032, 0.037, 0.046], [Math.PI / 2, side * 0.47, 0], 'trim')
    s.bevel(g, trim, [side * 0.177, 0.167, -0.065], [0.073, 0.155, 0.101], [0.12, 0, -side * 0.22], 'trim')
  }
  s.relief(g, trim, [[-0.109, 0.059], [0.109, 0.059], [0.095, -0.044], [0.056, -0.070], [-0.056, -0.070], [-0.095, -0.044]],
    0.039, [0, -0.101, 0.254], undefined, 'trim')
  s.bevel(g, iron, [0, -0.098, 0.283], [0.171, 0.075, 0.021], undefined, 'metal')
  for (const x of [-0.060, -0.030, 0, 0.030, 0.060]) {
    s.bevel(g, plate, [x, -0.097, 0.297], [0.010, 0.058 - Math.abs(x) * 0.23, 0.018], [0, 0, -0.13], 'metal')
  }
}

function towerHelmet(s: Sculpt, g: Group, { plate, cloth, trim, light }: HeroStyle) {
  helmetBowl(s, g, tint(plate, iron, 0.28), 0.99, 1.07, 0.77)
  s.ribbon(g, plate, [
    [[-0.205, 0.141, 0.096], [-0.104, 0.191, 0.176], [0, 0.228, 0.213], [0.104, 0.191, 0.176], [0.205, 0.141, 0.096]],
    [[-0.237, 0.076, 0.105], [-0.124, 0.098, 0.226], [0, 0.125, 0.280], [0.124, 0.098, 0.226], [0.237, 0.076, 0.105]],
    [[-0.231, 0.054, 0.125], [-0.105, 0.064, 0.243], [0, 0.079, 0.308], [0.105, 0.064, 0.243], [0.231, 0.054, 0.125]],
  ], 'metal', 0.043)
  s.ribbon(g, 0x222a34, [
    [[-0.211, 0.054, 0.127], [-0.106, 0.061, 0.228], [0, 0.066, 0.275], [0.106, 0.061, 0.228], [0.211, 0.054, 0.127]],
    [[-0.205, 0.032, 0.131], [-0.109, 0.029, 0.238], [0, 0.040, 0.280], [0.109, 0.029, 0.238], [0.205, 0.032, 0.131]],
    [[-0.195, 0.011, 0.124], [-0.107, -0.010, 0.234], [0, 0.006, 0.275], [0.107, -0.010, 0.234], [0.195, 0.011, 0.124]],
  ], 'metal', 0.023)
  for (const side of sides) {
    s.ribbon(g, tint(plate, iron, 0.12), [
      [[0, 0.036, 0.289], [side * 0.055, 0.006, 0.263], [side * 0.125, -0.004, 0.225], [side * 0.221, 0.016, 0.115]],
      [[0, -0.043, 0.315], [side * 0.070, -0.050, 0.260], [side * 0.145, -0.066, 0.218], [side * 0.239, -0.056, 0.090]],
      [[0, -0.128, 0.286], [side * 0.079, -0.137, 0.250], [side * 0.150, -0.145, 0.164], [side * 0.190, -0.130, 0.079]],
      [[0, -0.210, 0.213], [side * 0.068, -0.206, 0.185], [side * 0.121, -0.187, 0.120], [side * 0.148, -0.158, 0.074]],
    ], 'metal', 0.046)
    s.tube(g, tint(light, 0x527089, 0.53), [[side * 0.039, 0.042, 0.274], [side * 0.091, 0.032, 0.252],
      [side * 0.153, 0.033, 0.204]], [0.004, 0.006, 0.0034], 'glow')
    s.disc(g, tint(trim, iron, 0.25), [side * 0.228, 0.025, 0.073], [0.035, 0.045, 0.042], [0, 0, side * Math.PI / 2], 'trim')
    for (const x of [0.070, 0.109]) s.bevel(g, iron, [side * x, -0.104, 0.304 - x * 0.48], [0.012, 0.042, 0.012],
      [-0.28, side * 0.52, -side * 0.23], 'metal')
  }
  s.relief(g, tint(cloth, iron, 0.20), [[-0.103, 0.014], [-0.048, 0.119], [0.041, 0.164], [0.135, 0.140],
    [0.232, 0.063], [0.209, -0.016], [0.133, 0.043], [0.028, 0.058]], 0.047, [0, 0.235, -0.069], [0, Math.PI / 2, 0], 'cloth')
  s.tube(g, trim, [[0, 0.052, 0.322], [0, 0.135, 0.285], [0, 0.215, 0.232], [0, 0.274, 0.127],
    [0, 0.299, -0.057], [0, 0.256, -0.134]], [0.015, 0.019, 0.023, 0.025, 0.021, 0.014], 'trim')
}

function rampartHelmet(s: Sculpt, g: Group, { plate, cloth, trim, light }: HeroStyle) {
  helmetBowl(s, g, tint(plate, iron, 0.23), 1.02, 0.97, 0.56)
  s.relief(g, trim, [[-0.238, 0.168], [-0.166, 0.168], [-0.166, 0.129], [-0.074, 0.129], [-0.074, 0.186],
    [0.073, 0.186], [0.073, 0.129], [0.167, 0.129], [0.167, 0.168], [0.238, 0.168], [0.232, 0.068], [-0.232, 0.068]],
  0.068, [0, 0.081, 0.124], undefined, 'trim')
  for (const side of sides) {
    s.ribbon(g, plate, [
      [[0, 0.100, 0.240], [side * 0.142, 0.113, 0.206], [side * 0.228, 0.131, 0.102]],
      [[0, 0.016, 0.286], [side * 0.142, 0.034, 0.237], [side * 0.245, 0.057, 0.123]],
      [[0, -0.090, 0.272], [side * 0.141, -0.083, 0.223], [side * 0.226, -0.070, 0.129]],
      [[0, -0.154, 0.242], [side * 0.122, -0.178, 0.194], [side * 0.193, -0.145, 0.098]],
      [[0, -0.181, 0.190], [side * 0.097, -0.213, 0.164], [side * 0.151, -0.187, 0.079]],
    ], 'metal', 0.051)
    for (const y of [-0.087, -0.126]) s.bevel(g, trim, [side * 0.136, y, 0.195], [0.116, 0.018, 0.024], [0, side * 0.22, -side * 0.14], 'trim')
    s.tube(g, iron, [[side * 0.030, 0.068, 0.279], [side * 0.119, 0.075, 0.247], [side * 0.202, 0.087, 0.189]],
      [0.014, 0.016, 0.010], 'metal')
    s.tube(g, tint(light, trim, 0.39), [[side * 0.048, 0.067, 0.286], [side * 0.120, 0.074, 0.260],
      [side * 0.177, 0.082, 0.215]], [0.004, 0.006, 0.003], 'glow')
  }
  s.ribbon(g, tint(plate, trim, 0.51), [
    [[-0.045, 0.156, 0.205], [0, 0.176, 0.244], [0.045, 0.156, 0.205]],
    [[-0.035, 0.084, 0.254], [0, 0.097, 0.311], [0.035, 0.084, 0.254]],
    [[-0.026, -0.078, 0.259], [0, -0.057, 0.319], [0.026, -0.078, 0.259]],
    [[-0.032, -0.159, 0.220], [0, -0.174, 0.269], [0.032, -0.159, 0.220]],
  ], 'trim', 0.026)
  s.facet(g, cloth, [0, 0.174, 0.248], [0.034, 0.036, 0.019], undefined, 'metal')
}

function ringHelmet(s: Sculpt, g: Group, { plate, cloth, trim, light }: HeroStyle) {
  helmetBowl(s, g, tint(plate, iron, 0.23), 0.98, 1, 0.83)
  s.ellipsoid(g, iron, [0, -0.016, 0.129], [0.212, 0.127, 0.109], undefined, 'metal')
  for (const side of sides) {
    const ear = s.group(g, [side * 0.178, 0.038, -0.027], [0, side * 0.92, -side * 0.26])
    s.disc(ear, plate, [0, 0, -0.008], [0.138, 0.151, 0.080], horizontal, 'metal')
    s.torus(ear, trim, [0, 0, 0], 0.131, 0.025, undefined, 'trim')
    s.torus(ear, plate, [0, -0.001, 0.02], 0.086, 0.016, undefined, 'metal')
    s.facet(ear, light, [0, 0, 0.026], [0.043, 0.043, 0.018], undefined, 'glow')
    s.ribbon(g, plate, [
      [[0, 0.184, 0.181], [side * 0.126, 0.202, 0.160], [side * 0.224, 0.247, 0.025]],
      [[0, 0.103, 0.262], [side * 0.143, 0.129, 0.211], [side * 0.241, 0.168, 0.045]],
      [[0, 0.057, 0.285], [side * 0.137, 0.084, 0.235], [side * 0.241, 0.115, 0.076]],
      [[0, 0.007, 0.266], [side * 0.122, 0.050, 0.216], [side * 0.217, 0.091, 0.093]],
    ], 'metal', 0.047)
    s.tube(g, light, [[side * 0.035, -0.014, 0.252], [side * 0.093, 0.006, 0.241], [side * 0.162, 0.038, 0.199]],
      [0.006, 0.011, 0.005], 'glow')
    s.ribbon(g, tint(plate, iron, 0.32), [
      [[0, -0.037, 0.252], [side * 0.113, -0.036, 0.232], [side * 0.22, -0.015, 0.093]],
      [[0, -0.113, 0.266], [side * 0.114, -0.114, 0.221], [side * 0.209, -0.091, 0.095]],
      [[0, -0.187, 0.213], [side * 0.111, -0.166, 0.196], [side * 0.185, -0.141, 0.081]],
    ], 'metal', 0.036)
  }
  s.tube(g, trim, [[-0.177, -0.094, 0.15], [-0.101, -0.151, 0.199], [0, -0.179, 0.215],
    [0.101, -0.151, 0.199], [0.177, -0.094, 0.15]], [0.024, 0.029, 0.031, 0.029, 0.024], 'trim')
  s.relief(g, cloth, [[-0.058, 0.023], [0, 0.037], [0.058, 0.023], [0.037, -0.033], [-0.037, -0.033]],
    0.016, [0, -0.112, 0.265], undefined, 'metal')
}

export function sculptHeroHead(s: Sculpt, head: Group, id: HeroModelId, style: HeroStyle) {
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
