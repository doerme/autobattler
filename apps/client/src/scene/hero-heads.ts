import type { Body, Headdress } from './hero-identities.ts'
import { Color } from 'three'
import type { Group } from 'three'
import type { Point, Sculpt } from './sculpt.ts'
import type { HeroStyle } from './hero-tailoring.ts'

interface Features {
  jaw: number
  nose: number
  brow: number
  smile: number
  eye: number
  iris: number
}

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

function facialPlanes(x: number, y: number, bridge: number, f: Features) {
  const outward = Math.abs(x)
  const mound = (dx: number, dy: number) => Math.exp(-dx * dx - dy * dy)
  const brow = (0.022 + f.brow * 0.030) * mound((outward - 0.087) / 0.082, (y - 0.091 - outward * 0.14) / 0.025)
  const orbit = 0.035 * mound((outward - 0.094) / 0.056, (y - 0.047 - outward * 0.035) / 0.031)
  const cheek = (0.028 + (1 - f.jaw) * 0.028) * mound((outward - 0.126) / 0.052, (y + 0.022 - outward * 0.11) / 0.036)
  const hollow = 0.021 * mound((outward - 0.117) / 0.052, (y + 0.087 + outward * 0.11) / 0.058)
  const nose = bridge * mound(x / (0.030 * f.nose), 0)
  const nostril = 0.022 * mound((outward - 0.031 * f.nose) / 0.022, (y + 0.046) / 0.017)
  const chin = 0.012 * mound(x / (0.048 * f.jaw), (y + 0.182) / 0.022)
  return brow - orbit + cheek - hollow + (nose + nostril) * f.nose + chin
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
    const brow = [[0.049, 0.090 - f.brow * 0.020], [0.078, 0.101 - f.brow * 0.010],
      [0.112, 0.105 + f.brow * 0.009], [0.146, 0.094 + f.brow * 0.021], [0.161, 0.086 + f.brow * 0.019]]
    s.tube(head, tint(style.hair, style.skin, 0.14), brow.map(([x, y]): Point => [side * x, y, depthAt(x, y) + 0.006]),
      [0.004, 0.0078, 0.0081, 0.005, 0.0017], 'hide')
  }
}

function portrait(s: Sculpt, head: Group, style: HeroStyle, f: Features) {
  const { skin } = style
  const sections = faceProfile.map(([y, width, seam, front, back, bridge, jaw]) =>
    [y, width * (1 + (f.jaw - 1) * jaw), seam, front, back, bridge] as const)
  const frontAt = (x: number, row: typeof sections[number]) => {
    const [y, width, seam, front, , bridge] = row
    return seam + front * Math.max(0, 1 - (x / width) ** 2) ** 0.63 + facialPlanes(x, y, bridge, f)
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
  portraitEyes(s, head, style, f, depthAt)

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

const proportions: Record<Body, readonly [width: number, length: number, jaw: number, nose: number]> = {
  human: [1, 1, 0.91, 1], elf: [0.90, 1.15, 0.76, 0.89], draenei: [0.97, 1.13, 0.82, 0.90],
  dwarf: [1.17, 0.92, 1.18, 1.34], gnome: [1.13, 0.91, 0.97, 1.34], goblin: [1.14, 0.84, 0.91, 1.62],
  orc: [1.23, 0.94, 1.46, 1.16], troll: [0.98, 1.16, 1.05, 1.60], tauren: [1.13, 1.12, 1.15, 0.67],
  boar: [1.10, 0.94, 1.16, 0.67], panda: [1.21, 0.91, 1.08, 0.63], murloc: [1.20, 0.91, 1.21, 0.64],
  naga: [0.90, 1.15, 0.77, 0.81], kobold: [1.14, 0.88, 0.91, 1.23], fox: [1.01, 0.92, 0.82, 0.71],
  undead: [0.96, 1.11, 0.81, 0.80], demon: [1.02, 1.14, 0.90, 1.04], ethereal: [0.91, 1.11, 0.86, 0.69],
  flame: [0.96, 0.91, 0.86, 0.63],
}

const longEars = new Set<Body>(['elf', 'draenei', 'goblin', 'orc', 'troll', 'demon', 'fox', 'boar'])
const animalFaces = new Set<Body>(['tauren', 'boar', 'panda', 'murloc', 'fox', 'kobold'])

function animalFace(s: Sculpt, head: Group, body: Body, { skin, hair, light }: HeroStyle) {
  const fish = body === 'murloc'
  const pointed = body === 'fox' || body === 'kobold'
  const muzzle = body === 'panda' || body === 'fox' ? 0xe1ccb0 : tint(skin, hair, 0.34)
  const eye = fish ? light : 0xf7ddaa
  s.ellipsoid(head, skin, [0, 0.027, -0.032], [0.217, 0.213, 0.168], undefined, 'hide')
  s.ellipsoid(head, muzzle, [0, -0.093, 0.132], [fish ? 0.224 : 0.164, pointed ? 0.103 : 0.115, 0.151], undefined, 'hide')
  s.ellipsoid(head, fish ? skin : muzzle, [0, -0.170, 0.132], [fish ? 0.192 : 0.128, 0.054, 0.119], undefined, 'hide')
  if (!fish) s.ellipsoid(head, tint(hair, 0x2c2532, 0.68), [0, -0.077, 0.261],
    [pointed ? 0.053 : 0.102, body === 'boar' ? 0.057 : 0.039, 0.042], undefined, 'hide')
  s.tube(head, tint(hair, 0x2c2532, 0.66), [[-0.139, -0.12, 0.180], [-0.087, -0.148, 0.243], [0, -0.150, 0.262],
    [0.091, -0.144, 0.241], [0.146, -0.113, 0.174]], fish ? 0.014 : 0.008, 'hide')
  for (const side of sides) {
    if (body === 'boar' || body === 'tauren') s.ellipsoid(head, hair, [side * 0.050, -0.066, 0.291], [0.022, 0.014, 0.009])
    if (body === 'boar' || fish) s.tube(head, bone, [[side * 0.134, -0.134, 0.207], [side * 0.162, -0.093, 0.246],
      [side * 0.168, fish ? -0.064 : -0.021, 0.254]], [0.023, 0.017, 0.003])
    if (body === 'panda' || body === 'kobold') s.ellipsoid(head, hair, [side * 0.168, 0.186, -0.018],
      [body === 'panda' ? 0.080 : 0.044, 0.078, 0.051], [0, 0, -side * 0.34])
    const x = side * (fish ? 0.155 : 0.10)
    const z = fish ? 0.121 : 0.150
    s.ellipsoid(head, tint(skin, hair, body === 'panda' ? 0.95 : 0.36), [x, 0.066, z],
      [fish ? 0.094 : 0.073, fish ? 0.090 : 0.053, 0.050], [0, side * 0.26, side * 0.23])
    s.ellipsoid(head, eye, [x, 0.067, z + 0.042], [fish ? 0.055 : 0.037, fish ? 0.060 : 0.026, 0.022])
    s.ellipsoid(head, 0x302833, [x - side * 0.009, 0.069, z + 0.061], [fish ? 0.021 : 0.016, fish ? 0.039 : 0.020, 0.010])
    s.facet(head, 0xfff0cd, [x - 0.014, 0.082, z + 0.069], [0.008, 0.008, 0.004], undefined, 'glow')
  }
}

export function sculptIdentityHead(s: Sculpt, head: Group, body: Body, design: Headdress, style: HeroStyle) {
  const { skin, plate, hair, light } = style
  const [width, length, jaw, nose] = proportions[body]
  const face = s.group(head)
  face.scale.set(width, length, 1)
  if (design === 'iceCrown' || design === 'crescent') {
    if (design === 'iceCrown') rampartHelmet(s, face, style)
    else ringHelmet(s, face, style)
  } else if (animalFaces.has(body)) {
    animalFace(s, face, body, style)
  } else if (body === 'ethereal' || body === 'flame') {
    s.ellipsoid(face, body === 'flame' ? light : hair, [0, 0.035, 0], [0.159, 0.214, 0.153], undefined,
      body === 'flame' ? 'glow' : 'cloth')
    for (const side of sides) s.facet(face, body === 'flame' ? hair : light, [side * 0.074, 0.059, 0.151],
      [0.05, 0.026, 0.024], [0, side * 0.22, side * 0.28], 'glow')
  } else {
    portrait(s, face, style, { jaw, nose, brow: body === 'orc' || body === 'demon' ? 0.58 : 0.19,
      smile: body === 'undead' ? -0.35 : 0.13, eye: body === 'gnome' ? 1.24 : 0.94, iris: body === 'undead' ? light : 0x69525a })
  }

  for (const side of sides) {
    if (longEars.has(body)) {
      const rise = body === 'fox' || body === 'boar' ? 0.29 : body === 'elf' ? 0.15 : 0.055
      const span = body === 'fox' ? 0.282 : body === 'elf' || body === 'goblin' ? 0.404 : 0.32
      s.relief(face, skin, [[side * 0.188, 0.079], [side * span, rise], [side * (span - 0.064), -0.009],
        [side * 0.207, -0.085]], 0.046, [0, 0, -0.011], undefined, 'hide')
      s.relief(face, tint(skin, hair, 0.60), [[side * 0.216, 0.053], [side * (span - 0.032), rise * 0.80],
        [side * (span - 0.075), -0.006], [side * 0.227, -0.038]], 0.013, [0, 0, 0.023], undefined, 'hide')
    }
    if (body === 'orc' || body === 'troll') {
      const tall = body === 'troll'
      s.tube(face, bone, [[side * 0.076, -0.150, 0.202], [side * 0.120, -0.095, 0.259],
        [side * (tall ? 0.162 : 0.116), tall ? 0.012 : -0.043, 0.280]], [0.032, 0.024, 0.004])
    }
    if (body === 'tauren' && design !== 'antlers' || body === 'demon' || body === 'draenei') {
      const rising = body !== 'tauren'
      s.tube(face, body === 'draenei' ? tint(skin, light, 0.45) : bone, [[side * 0.145, 0.143, -0.056],
        [side * 0.255, rising ? 0.293 : 0.191, -0.076], [side * (rising ? 0.222 : 0.389), rising ? 0.420 : 0.254, -0.115],
        [side * (rising ? 0.184 : 0.446), rising ? 0.482 : 0.322, -0.150]], [0.073, 0.056, 0.029, 0.004], 'hide')
    }
    if (body === 'naga' || body === 'murloc' && design === 'crest') {
      s.ribbon(face, plate, [
        [[side * 0.155, 0.138, 0.05], [side * 0.28, 0.195, -0.03], [side * 0.42, 0.32, -0.14]],
        [[side * 0.177, 0.016, 0.05], [side * 0.30, 0.089, -0.003], [side * 0.40, 0.11, -0.13]],
        [[side * 0.150, -0.10, 0.035], [side * 0.280, -0.044, -0.028], [side * 0.35, -0.088, -0.13]],
      ], 'hide', 0.027)
      for (const y of [-0.09, 0.031, 0.125]) s.tube(face, skin, [[side * 0.159, y, 0.070],
        [side * 0.267, y + 0.071, 0.008], [side * 0.376, y * 1.43 + 0.089, -0.112]], [0.019, 0.015, 0.004])
    }
  }
  identityHeadwear(s, face, body, design, style)
}

function identityHeadwear(s: Sculpt, g: Group, body: Body, design: Headdress, style: HeroStyle) {
  const { cloth, plate, trim, hair, light } = style
  switch (design) {
    case 'antlers': return headwear(s, g, 'mossTracker', style)
    case 'halo': return headwear(s, g, 'starSmith', style)
    case 'rune': return headwear(s, g, 'frostPainter', style)
    case 'goggles': return headwear(s, g, 'greenApprentice', style)
    case 'pith': return headwear(s, g, 'wellProspector', style)
    case 'veil': return headwear(s, g, 'shieldWeaver', style)
    case 'hood': return hood(s, g, cloth, plate, body === 'orc' ? 0.044 : 0.125, 0.032)
    case 'cowl': return hood(s, g, plate, trim, 0.146, 0.094)
    case 'bandana': {
      hairline(s, g, hair, 0.012, 0.02)
      s.tube(g, cloth, [[-0.206, 0.087, 0.021], [-0.154, 0.124, 0.154], [0, 0.129, 0.194],
        [0.153, 0.113, 0.155], [0.208, 0.094, 0.014]], [0.031, 0.035, 0.043, 0.037, 0.029], 'cloth')
      for (const i of [0, 1]) s.relief(g, cloth, [[0, 0.03], [0.16, 0.009], [0.22, -0.04], [0.088, -0.052]],
        0.021, [-0.19, 0.105 - i * 0.032, -0.031 - i * 0.051], [0.26, -2.7, 0.33 + i * 0.33], 'cloth')
      return
    }
    case 'blindfold': {
      hairline(s, g, hair, 0.031, 0.055)
      s.tube(g, cloth, [[-0.217, 0.044, -0.045], [-0.159, 0.054, 0.159], [0, 0.050, 0.227],
        [0.164, 0.051, 0.157], [0.214, 0.031, -0.063]], [0.033, 0.038, 0.037, 0.037, 0.029], 'cloth')
      s.tube(g, hair, [[0.045, 0.173, -0.154], [0.117, 0.083, -0.224], [0.166, -0.128, -0.223],
        [0.209, -0.305, -0.153]], [0.062, 0.065, 0.044, 0.009])
      return
    }
    case 'topknot':
    case 'whitehair':
    case 'beard':
    case 'braids': {
      hairline(s, g, hair, design === 'whitehair' ? 0.060 : 0.018, design === 'whitehair' ? 0.112 : 0.027)
      if (design === 'topknot') {
        s.tube(g, hair, [[0, 0.22, -0.09], [0.027, 0.363, -0.118], [0.093, 0.331, -0.239],
          [0.129, 0.161, -0.313]], [0.075, 0.072, 0.054, 0.006])
        s.torus(g, trim, [0.026, 0.332, -0.102], 0.059, 0.014, horizontal, 'trim')
      } else {
        for (const side of sides) {
          const beard = design === 'beard' || body === 'orc'
          const start: Point = beard ? [side * 0.149, -0.088, 0.128] : [side * 0.166, 0.169, -0.073]
          const end: Point = beard ? [side * 0.040, -0.427 + 0.045 * side, 0.224] : [side * 0.247, -0.295 + 0.050 * side, 0.023]
          s.tube(g, hair, [start, [side * 0.193, -0.125, 0.039], [end[0] * 1.07, end[1] * 0.79, end[2]], end],
            [0.062, 0.061, 0.047, 0.009])
          s.ellipsoid(g, trim, [end[0] * 1.07, end[1] * 0.79, end[2]], [0.053, 0.025, 0.052], undefined, 'trim')
        }
        if (design === 'beard' || body === 'orc') moustache(s, g, hair, 0.033)
      }
      return
    }
    case 'crest': {
      for (const [z, y, rise] of [[0.144, 0.209, 0.42], [0.022, 0.232, 0.49], [-0.103, 0.207, 0.43], [-0.217, 0.126, 0.34]]) {
        s.tube(g, hair, [[0, y, z], [0.019, (rise + y) / 2, z - 0.048], [0.032, rise, z - 0.143]], [0.078, 0.048, 0.005])
      }
      return
    }
    case 'skull': {
      const mask = s.group(g, [0, 0.172, 0.074], [-0.22, 0, 0])
      s.ellipsoid(mask, bone, [0, 0.079, 0], [0.175, 0.131, 0.098], undefined, 'hide')
      s.relief(mask, bone, [[-0.124, 0.004], [-0.087, -0.095], [0.084, -0.095], [0.124, 0.008]], 0.068, [0, 0, 0.031])
      for (const side of sides) {
        s.ellipsoid(mask, plate, [side * 0.081, 0.048, 0.086], [0.054, 0.053, 0.026])
        s.facet(mask, light, [side * 0.082, 0.052, 0.110], [0.021, 0.025, 0.012], undefined, 'glow')
        s.tube(mask, bone, [[side * 0.134, 0.109, -0.026], [side * 0.215, 0.151, -0.040],
          [side * 0.266, 0.241, -0.086]], [0.039, 0.027, 0.004], 'hide')
      }
      return
    }
    case 'plume': {
      const helmet = body === 'dwarf' ? rampartHelmet : towerHelmet
      helmet(s, g, style)
      const plume = s.group(g, [0, 0.239, -0.106], [0.15, 0, 0.13])
      s.ribbon(plume, cloth, [
        [[0, 0.250, 0.04], [0, 0.303, -0.107], [0, 0.254, -0.270], [0, 0.176, -0.335]],
        [[0, 0.111, 0.088], [0, 0.178, -0.081], [0, 0.156, -0.224], [0, 0.061, -0.308]],
        [[0, 0.022, 0.064], [0, 0.057, -0.061], [0, 0.034, -0.188], [0, -0.061, -0.258]],
      ], 'cloth', 0.084)
      return
    }
    case 'iceCrown':
    case 'crescent':
    case 'crown': {
      if (design === 'crown' && !animalFaces.has(body)) hairline(s, g, hair, -0.018)
      const crown = s.group(g, [0, 0.213, -0.021], [-0.10, 0, 0])
      crown.scale.z = 0.80
      s.lathe(crown, design === 'iceCrown' ? plate : trim, [0, 0, 0], [[0.205, -0.050], [0.251, -0.039],
        [0.248, 0.030], [0.219, 0.038], [0.205, -0.050]], undefined, 'trim')
      for (const side of [-2, -1, 0, 1, 2]) {
        const angle = side * 0.68
        const tall = design === 'crescent' ? Math.abs(side) * 0.093 + 0.052 : 0.21 - Math.abs(side) * 0.045
        s.relief(crown, design === 'crown' ? trim : plate, [[-0.059, -0.034], [0.061, -0.034], [0.038, 0.034],
          [0.016 * side, tall], [-0.037, 0.041]], 0.044,
        [0.236 * Math.sin(angle), 0, 0.238 * Math.cos(angle)], [0, angle, 0], 'trim')
      }
      s.facet(crown, light, [0, 0.046, 0.261], [0.039, 0.056, 0.024], undefined, 'glow')
      return
    }
    case 'candles':
    case 'flames': {
      const points = [[-0.118, 0.278, -0.007], [0.02, 0.306, -0.061], [0.147, 0.265, -0.092]] as const
      for (const [x, y, z] of points) {
        if (design === 'candles') s.lathe(g, bone, [x, y, z], [[0.054, -0.079], [0.060, -0.042], [0.050, 0.050], [0, 0.047]])
        s.tube(g, design === 'flames' ? style.hair : light, [[x, y + 0.038, z], [x - 0.018, y + 0.095, z],
          [x + 0.036, y + 0.177 - Math.abs(x) * 0.33, z - 0.018]],
        design === 'flames' ? [0.084, 0.069, 0.003] : [0.023, 0.029, 0.002], 'glow')
      }
      return
    }
    case 'toque': {
      s.lathe(g, trim, [0, 0.195, 0], [[0.222, -0.03], [0.236, 0.002], [0.238, 0.073], [0.218, 0.078]], undefined, 'trim')
      s.ellipsoid(g, cloth, [0, 0.331, 0], [0.239, 0.147, 0.187], undefined, 'cloth')
      for (const i of [-1, 0, 1]) s.ellipsoid(g, bone, [i * 0.126, 0.388 - Math.abs(i) * 0.024, 0.051],
        [0.107, 0.090, 0.124], undefined, 'cloth')
      return
    }
    case 'tricorn': {
      const brim: readonly Point[] = [[-0.355, 0.246, 0.117], [-0.204, 0.231, 0.214], [0, 0.182, 0.307],
        [0.206, 0.227, 0.198], [0.341, 0.222, 0.093], [0.237, 0.187, -0.215], [-0.221, 0.194, -0.231], [-0.355, 0.246, 0.117]]
      s.ellipsoid(g, plate, [0, 0.236, -0.011], [0.249, 0.136, 0.184], undefined, 'cloth')
      s.ribbon(g, cloth, [brim, brim.map(([x, y, z]) => [x * 0.77, y + 0.102, z * 0.80]),
        brim.map(([x, y, z]) => [x * 0.50, y + 0.052, z * 0.49])], 'cloth', 0.036)
      s.tube(g, trim, brim, 0.015, 'trim')
      return
    }
    case 'straw':
    case 'stalker':
    case 'topHat':
    case 'mushroom': {
      const hat = s.group(g, [0, 0.211, -0.019], [0.058, 0.09, -0.15])
      const profile = design === 'topHat' ? [[0, -0.036], [0.325, -0.043], [0.326, -0.002], [0.207, 0.017],
        [0.190, 0.074], [0.219, 0.253], [0.196, 0.272], [0, 0.273]] as const : design === 'straw' ?
        [[0, -0.022], [0.356, -0.033], [0.438, -0.056], [0.390, -0.009], [0.143, 0.141], [0, 0.213]] as const :
        design === 'mushroom' ? [[0.133, 0], [0.316, 0.029], [0.362, 0.051], [0.313, 0.139], [0.195, 0.260], [0, 0.300]] as const :
          [[0.136, -0.053], [0.216, -0.036], [0.244, 0.040], [0.231, 0.11], [0.178, 0.168], [0, 0.204]] as const
      s.lathe(hat, design === 'straw' ? trim : cloth, [0, 0, 0], profile, undefined, 'cloth')
      s.torus(hat, trim, [0, 0.021, 0], design === 'straw' ? 0.313 : 0.218, 0.015, horizontal, 'trim')
      if (design === 'stalker') for (const side of sides) s.ellipsoid(hat, plate, [0, -0.018, side * 0.172],
        [0.177, 0.034, 0.141], [side * 0.18, 0, 0], 'cloth')
      if (design === 'mushroom') for (const [x, y, z] of [[-0.17, 0.178, 0.14], [0.12, 0.23, 0.091], [0.26, 0.102, 0.102]]) {
        s.ellipsoid(hat, light, [x, y, z], [0.044, 0.022, 0.048], [0.42, 0, -x * 2], 'trim')
      }
      return
    }
  }
}

function headwear(s: Sculpt, g: Group, id: 'mossTracker' | 'starSmith' | 'shieldWeaver' | 'wellProspector' | 'greenApprentice' | 'frostPainter', { cloth, plate, trim, hair, light }: HeroStyle) {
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
  }
}
