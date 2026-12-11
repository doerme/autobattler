import type { HeroModelId } from './hero-models.ts'
import { Color } from 'three'
import type { Group } from 'three'
import type { Finish, Point, Sculpt } from './sculpt.ts'

export interface HeroStyle {
  coat: 'plate' | 'robe' | 'tunic' | 'cloak'
  width: number
  cloth: number
  plate: number
  trim: number
  skin: number
  hair: number
  light: number
}

interface Cut {
  chest: number
  waist: number
  hips: number
  depth: number
  sleeve: number
  calf: number
  boot: number
  hem: number
  flare: number
}

const cuts = {
  forgeForeman:     { chest: 1.02, waist: 0.81, hips: 0.77, depth: 0.295, sleeve: 1.18, calf: 1.15, boot: 0.28, hem: 0.52, flare: 0.04 },
  mossTracker:      { chest: 0.86, waist: 0.59, hips: 0.76, depth: 0.206, sleeve: 0.83, calf: 0.77, boot: 0.28, hem: 0.57, flare: 0.19 },
  shoalDispatcher:  { chest: 0.98, waist: 0.63, hips: 0.82, depth: 0.225, sleeve: 0.91, calf: 0.90, boot: 0.17, hem: 0.39, flare: 0.17 },
  ashBinder:        { chest: 0.84, waist: 0.55, hips: 0.82, depth: 0.225, sleeve: 0.85, calf: 0.80, boot: 0.20, hem: 0.76, flare: 0.26 },
  starSmith:        { chest: 0.90, waist: 0.64, hips: 0.79, depth: 0.228, sleeve: 0.91, calf: 0.78, boot: 0.27, hem: 0.72, flare: 0.14 },
  towerGuard:       { chest: 0.96, waist: 0.63, hips: 0.80, depth: 0.250, sleeve: 1.09, calf: 1.01, boot: 0.32, hem: 0.38, flare: 0.11 },
  shieldWeaver:     { chest: 0.84, waist: 0.53, hips: 0.90, depth: 0.210, sleeve: 0.80, calf: 0.74, boot: 0.23, hem: 0.67, flare: 0.24 },
  warehouseBroker:  { chest: 0.94, waist: 0.86, hips: 0.91, depth: 0.305, sleeve: 1.13, calf: 1.10, boot: 0.18, hem: 0.38, flare: 0.03 },
  fogGuide:         { chest: 0.93, waist: 0.69, hips: 0.79, depth: 0.214, sleeve: 0.78, calf: 0.85, boot: 0.30, hem: 0.73, flare: 0.22 },
  copperAppraiser:  { chest: 0.84, waist: 0.98, hips: 0.89, depth: 0.300, sleeve: 1.08, calf: 1.12, boot: 0.20, hem: 0.30, flare: 0.06 },
  alleyKeeper:      { chest: 0.86, waist: 0.77, hips: 0.98, depth: 0.266, sleeve: 1.07, calf: 0.99, boot: 0.18, hem: 0.59, flare: 0.22 },
  wellProspector:   { chest: 0.96, waist: 0.70, hips: 0.85, depth: 0.244, sleeve: 1.08, calf: 1.07, boot: 0.37, hem: 0.31, flare: 0.07 },
  stoneMayor:       { chest: 1.01, waist: 0.92, hips: 0.88, depth: 0.328, sleeve: 1.23, calf: 1.29, boot: 0.31, hem: 0.35, flare: 0.09 },
  emberAccountant:  { chest: 0.81, waist: 0.59, hips: 0.77, depth: 0.198, sleeve: 0.81, calf: 0.73, boot: 0.18, hem: 0.74, flare: 0.11 },
  bellOverseer:     { chest: 1.00, waist: 0.74, hips: 0.84, depth: 0.280, sleeve: 1.16, calf: 1.05, boot: 0.26, hem: 0.38, flare: 0.10 },
  greenApprentice:  { chest: 0.90, waist: 0.71, hips: 0.88, depth: 0.213, sleeve: 0.99, calf: 0.80, boot: 0.22, hem: 0.44, flare: 0.13 },
  granaryClerk:     { chest: 0.89, waist: 0.67, hips: 0.98, depth: 0.231, sleeve: 1.11, calf: 0.85, boot: 0.16, hem: 0.53, flare: 0.15 },
  frostPainter:     { chest: 0.83, waist: 0.51, hips: 0.77, depth: 0.193, sleeve: 0.79, calf: 0.73, boot: 0.30, hem: 0.77, flare: 0.18 },
  rampartWarden:    { chest: 1.01, waist: 0.73, hips: 0.88, depth: 0.275, sleeve: 1.24, calf: 1.16, boot: 0.30, hem: 0.38, flare: 0.08 },
  dragonScribe:     { chest: 0.90, waist: 0.60, hips: 0.76, depth: 0.224, sleeve: 0.84, calf: 0.81, boot: 0.25, hem: 0.65, flare: 0.16 },
  duskTamer:        { chest: 0.97, waist: 0.55, hips: 0.80, depth: 0.223, sleeve: 0.85, calf: 0.88, boot: 0.34, hem: 0.57, flare: 0.23 },
  sparkSalvager:    { chest: 0.96, waist: 0.76, hips: 0.90, depth: 0.273, sleeve: 1.12, calf: 1.17, boot: 0.24, hem: 0.38, flare: 0.08 },
  twinRingSmith:    { chest: 1.02, waist: 0.59, hips: 0.76, depth: 0.265, sleeve: 1.09, calf: 1.02, boot: 0.33, hem: 0.42, flare: 0.13 },
  rainMerchant:     { chest: 0.90, waist: 0.72, hips: 0.82, depth: 0.222, sleeve: 0.86, calf: 0.80, boot: 0.31, hem: 0.71, flare: 0.27 },
} satisfies Record<HeroModelId, Cut>

const sides = [-1, 1] as const
const vertical: Point = [0, 0, Math.PI / 2]
const horizontal: Point = [Math.PI / 2, 0, 0]
const leather = 0x403034
const iron = 0x343642
const linen = 0xd7bc8f

function shade(color: number, brightness: number): number {
  return new Color(color).multiplyScalar(brightness).getHex()
}

// Edge depth and center rise are independent so a garment can round over the body or hold a sharp crease.
type PanelRow = readonly [y: number, halfWidth: number, edgeZ: number, rise: number, centerX?: number]

function panel(s: Sculpt, parent: Group, color: number, rows: readonly PanelRow[], finish: Finish = 'matte', thickness = 0.025) {
  const columns = [-1, -0.53, 0, 0.53, 1]
  s.ribbon(parent, color, rows.map(([y, width, z, rise, x = 0]) => columns.map((u): Point =>
    [x + u * width, y, z + rise * (1 - u * u)])), finish, thickness)
}

const fabricColumns = [0, 0.10, 0.22, 0.34, 0.45, 0.56, 0.68, 0.78, 0.89, 1]

function pleat(u: number, sweep: number) {
  const ridge = Math.exp(-(((u - 0.26 - sweep) / 0.14) ** 2))
  const hollow = Math.exp(-(((u - 0.47 - sweep * 0.4) / 0.11) ** 2))
  const edge = Math.exp(-(((u - 0.78 + sweep * 0.5) / 0.13) ** 2))
  return ridge - hollow * 0.55 + edge * 0.69
}

function drape(s: Sculpt, parent: Group, color: number, rows: readonly PanelRow[], sweep = 0.08) {
  s.ribbon(parent, color, rows.map(([y, width, z, rise, x = 0], i) => {
    const t = i / (rows.length - 1)
    return fabricColumns.map((u): Point => {
      const across = u * 2 - 1
      const fold = pleat(u, (t - 0.4) * sweep)
      return [x + across * width, y + t * (fold * 0.018 + across * sweep * 0.17),
        z + rise * (1 - across * across) + fold * (0.011 + t * 0.026)]
    })
  }), 'cloth', 0.025)
}

function strap(s: Sculpt, parent: Group, color: number, path: readonly Point[], width: number, finish: Finish = 'matte') {
  s.ribbon(parent, color, path.map(([x, y, z]): Point[] =>
    [[x - width, y, z - 0.004], [x, y, z + 0.006], [x + width, y, z - 0.004]]), finish, 0.021)
}

export function dressTorso(s: Sculpt, torso: Group, id: HeroModelId, style: HeroStyle) {
  const { coat, width, cloth, plate, trim, skin } = style
  const cut = cuts[id]
  const armored = coat === 'plate'
  const chest = cut.depth * cut.chest + 0.012
  const waist = cut.depth * (cut.waist + 0.06) + 0.013
  const dark = shade(cloth, 0.55)

  const core = s.group(torso, [0, 0, 0.007])
  core.scale.z = cut.depth / width
  s.lathe(core, cloth, [0, 0, 0], [
    [0, -0.36], [width * cut.hips * 0.91, -0.346], [width * cut.hips, -0.28],
    [width * cut.waist, -0.19], [width * (cut.waist + 0.07), -0.062],
    [width * (cut.chest - 0.04), 0.075], [width * cut.chest, 0.174],
    [width * (cut.chest - 0.14), 0.23], [0.13, 0.307], [0, 0.327],
  ], undefined, 'cloth')

  if (armored) {
    cuirass(s, torso, style, cut, chest, waist)
  } else {
    const overlap = coat === 'robe' ? 0.085 : 0.062
    for (const side of sides) {
      // The outer lapel crosses the torso at a different depth from the lower layer.
      const lift = side > 0 ? 0.039 : 0
      drape(s, torso, side > 0 ? shade(cloth, 1.28) : plate, [
        [0.251, width * 0.26, chest * 0.58 + lift * 0.25, chest * 0.28, side * width * 0.36],
        [0.137, width * 0.39, chest * 0.69 + lift * 0.69, chest * 0.38, side * width * 0.39],
        [0.052, width * 0.46, chest * 0.66 + lift * 0.9, chest * 0.4, side * width * 0.31],
        [-0.02, width * 0.45, chest * 0.69 + lift, chest * 0.37, side * overlap],
        [-0.122, width * cut.waist * 0.59, waist * 0.69 + lift, waist * 0.35, side * overlap],
        [-0.191, width * cut.waist * 0.48, waist * 0.71 + lift, waist * 0.31, side * overlap * 0.75],
      ], side * 0.12)
    }
  }

  const belt = s.group(torso, [0, -0.217, 0.009])
  belt.scale.z = (waist + 0.045) / (width * cut.waist + 0.027)
  const beltWidth = width * cut.waist
  s.lathe(belt, armored ? dark : leather, [0, 0, 0], [
    [beltWidth + 0.02, -0.053], [beltWidth + 0.041, -0.037],
    [beltWidth + 0.028, 0.018], [beltWidth + 0.013, 0.031],
  ], undefined, 'hide')
  s.bevel(torso, trim, [0, -0.226, waist + 0.054], [armored ? 0.15 : 0.106, 0.085, 0.043], undefined, 'trim')
  s.bevel(torso, leather, [0, -0.226, waist + 0.077], [0.061, 0.041, 0.018])

  s.ellipsoid(torso, skin, [0, 0.32, 0.016], [0.11, 0.126, 0.106])
  const collar = coat === 'robe' ? 0.370 : coat === 'cloak' ? 0.335 : 0.29
  s.ribbon(torso, armored ? plate : dark, [
    [[-0.134, 0.249, 0.116], [-0.168, collar, -0.053], [0, collar + 0.025, -0.139], [0.168, collar, -0.053], [0.134, 0.249, 0.116]],
    [[-0.197, 0.184, 0.153], [-0.222, 0.215, -0.093], [0, 0.226, -0.216], [0.222, 0.215, -0.093], [0.197, 0.184, 0.153]],
  ], armored ? 'metal' : 'cloth', 0.036)
  s.tube(torso, trim, [[-0.134, 0.25, 0.116], [-0.168, collar, -0.053], [0, collar + 0.025, -0.139],
    [0.168, collar, -0.053], [0.134, 0.25, 0.116]], 0.012, 'trim')
  profession(s, torso, id, style, chest, waist)
}

function cuirass(s: Sculpt, torso: Group, { width, plate, trim }: HeroStyle, cut: Cut, chest: number, waist: number) {
  const columns = [-1, -0.86, -0.61, -0.28, 0, 0.28, 0.61, 0.86, 1]
  const rows = [
    [0.281, width * 0.47, chest * 0.41, chest * 0.45, 0.015],
    [0.219, width * cut.chest * 0.86, chest * 0.52, chest * 0.59, 0.041],
    [0.142, width * cut.chest * 0.91, chest * 0.55, chest * 0.63, 0.030],
    [0.052, width * cut.chest * 0.82, chest * 0.52, chest * 0.57, 0.012],
    [-0.033, width * cut.waist * 1.10, waist * 0.60, waist * 0.50, 0.026],
    [-0.104, width * cut.waist * 0.82, waist * 0.62, waist * 0.52, 0.041],
  ].map(([y, w, z, rise, rake]) => columns.map((u): Point => [w * u, y + rake * Math.abs(u),
    z + rise * (1 - Math.abs(u) ** 1.65) + 0.015 * (1 - Math.abs(u) * 2.5) ** 2 * (1 - Math.abs(u))]))
  s.ribbon(torso, plate, rows, 'metal', 0.062)
  for (const edge of [0, columns.length - 1]) {
    const seam = rows.map(row => row[edge]).map(([x, y, z]): Point => [x, y, z + 0.018])
    s.tube(torso, shade(plate, 0.68), seam, [0.011, 0.022, 0.023, 0.018, 0.014, 0.008], 'metal')
  }
  for (const row of [0, 1]) {
    const y = -0.079 - row * 0.069
    const w = width * cut.waist * (0.99 - row * 0.08)
    panel(s, torso, shade(plate, 0.84 - row * 0.1), [
      [y + 0.026, w, waist * 0.49, waist * 0.57],
      [y - 0.014, w * 0.98, waist * 0.61, waist * 0.62],
      [y - 0.047, w * 0.86, waist * 0.62, waist * 0.67],
    ], 'metal', 0.043)
  }
  s.tube(torso, trim, [[-width * 0.39, -0.103, waist * 0.77], [-width * 0.19, -0.133, waist * 1.14],
    [0, -0.146, waist * 1.29], [width * 0.19, -0.133, waist * 1.14], [width * 0.39, -0.103, waist * 0.77]],
    [0.008, 0.011, 0.013, 0.011, 0.008], 'trim')
}

function profession(s: Sculpt, g: Group, id: HeroModelId, style: HeroStyle, chest: number, waist: number) {
  const { width, cloth, plate, trim, light } = style
  const dark = shade(cloth, 0.54)
  const front = chest + 0.034
  const belt = waist + 0.065
  switch (id) {
    case 'forgeForeman': {
      panel(s, g, 0x40282a, [[0.18, 0.244, front - 0.052, 0.044], [0.077, 0.207, front - 0.02, 0.046],
        [-0.16, 0.198, belt - 0.057, 0.049], [-0.37, 0.256, belt - 0.022, 0.032]], 'matte', 0.039)
      for (const side of sides) {
        strap(s, g, trim, [[side * 0.249, 0.229, front - 0.042], [side * 0.188, 0.161, front], [side * 0.16, 0.067, front + 0.038]], 0.025, 'trim')
        s.bevel(g, iron, [side * 0.111, -0.093, front - 0.004], [0.118, 0.086, 0.045], undefined, 'metal')
        s.bevel(g, light, [side * 0.111, -0.092, front + 0.022], [0.078, 0.016, 0.014], undefined, 'glow')
      }
      break
    }
    case 'mossTracker': {
      strap(s, g, leather, [[-0.25, 0.261, front - 0.07], [-0.147, 0.169, front], [0.02, 0.044, front + 0.019], [0.173, -0.19, belt - 0.02]], 0.039)
      for (const side of sides) for (const i of [0, 1, 2]) {
        s.relief(g, i === 1 ? trim : shade(cloth, 1.63), [[0, 0.070], [0.062, 0.007], [0.039, -0.048], [0, -0.093], [-0.041, -0.03], [-0.043, 0.031]],
          0.021, [side * (0.167 + i * 0.05), 0.222 - i * 0.015, front - i * 0.046 - 0.002], [0.16, side * 0.53, -side * (0.53 + i * 0.34)])
      }
      const quiver = s.group(g, [-0.169, 0.075, -0.238], [-0.12, -0.3, -0.46])
      s.lathe(quiver, leather, [0, 0, 0], [[0, -0.305], [0.095, -0.29], [0.109, 0.14], [0.123, 0.172], [0.11, 0.197], [0.088, 0.183]])
      s.torus(quiver, trim, [0, 0.155, 0], 0.107, 0.016, [Math.PI / 2, 0, 0], 'trim')
      for (const x of [-0.062, 0, 0.057]) {
        s.disc(quiver, leather, [x, 0.188, x * 0.56], [0.01, 0.014, 0.34 + x * 0.45])
        s.facet(quiver, trim, [x, 0.313 + x * 0.23, x * 0.56], [0.038, 0.086, 0.026], [0, x * 12, 0])
      }
      break
    }
    case 'shoalDispatcher': {
      for (const side of sides) {
        const lapel = s.group(g, [side * 0.187, 0.105, front - 0.004], [0, side * 0.47, -side * 0.46])
        for (let i = 0; i < 4; i += 1) s.relief(lapel, i % 2 ? plate : shade(plate, 1.55),
          [[-0.058, 0.026], [0.06, 0.031], [0.055, -0.021], [0, -0.057], [-0.048, -0.023]],
          0.021, [0, 0.106 - i * 0.063, -i * 0.014], undefined, 'metal')
        s.tube(g, trim, [[side * 0.161, 0.258, front - 0.055], [side * 0.098, 0.11, front + 0.014], [side * 0.07, -0.13, belt]], 0.012, 'trim')
      }
      s.facet(g, light, [0, 0.123, front + 0.04], [0.047, 0.086, 0.021], undefined, 'trim')
      break
    }
    case 'ashBinder': {
      drape(s, g, 0x903e51, [[0.231, 0.13, front - 0.055, 0.033, -0.10], [0.108, 0.147, front, 0.032, -0.016],
        [-0.099, 0.104, front - 0.016, 0.03, 0.068], [-0.35, 0.11, belt - 0.007, 0.047, 0.157],
        [-0.51, 0.029, belt + 0.008, 0.016, 0.205]], 0.15)
      for (let i = 0; i < 6; i += 1) s.torus(g, trim, [-0.181 + i * 0.064, 0.14 - Math.sin(i * Math.PI / 5) * 0.112, front + 0.025],
        0.037, 0.009, [0, i % 2 ? 0.92 : 0, 0.36 - i * 0.17], 'trim')
      s.facet(g, light, [0.013, 0.012, front + 0.061], [0.04, 0.058, 0.026], undefined, 'glow')
      break
    }
    case 'starSmith': {
      for (const side of sides) {
        strap(s, g, trim, [[side * 0.174, 0.263, front - 0.053], [side * 0.118, 0.16, front + 0.007],
          [side * 0.08, -0.032, front + 0.018], [side * 0.206, -0.248, belt - 0.017]], 0.018, 'trim')
        s.facet(g, trim, [side * 0.2, -0.279, belt - 0.003], [0.049, 0.081, 0.03], undefined, 'trim')
      }
      s.torus(g, trim, [0, 0.084, front + 0.048], 0.083, 0.012, undefined, 'trim')
      s.torus(g, plate, [0, 0.084, front + 0.055], 0.104, 0.009, [0.51, 0.35, 0.64], 'metal')
      s.facet(g, light, [0, 0.086, front + 0.069], [0.041, 0.068, 0.033], undefined, 'glow')
      break
    }
    case 'towerGuard': {
      drape(s, g, cloth, [[0.24, 0.142, front - 0.035, 0.044, -0.009], [0.102, 0.158, front + 0.014, 0.026],
        [-0.085, 0.119, belt - 0.018, 0.054], [-0.219, 0.111, belt - 0.016, 0.033, -0.006],
        [-0.31, 0.146, belt + 0.019, 0.047, -0.018], [-0.46, 0.154, belt + 0.043, 0.044, -0.018],
        [-0.597, 0.132, belt + 0.072, 0.029, -0.034]], -0.13)
      s.relief(g, trim, [[-0.094, 0.077], [-0.065, 0.077], [-0.065, 0.054], [-0.038, 0.054], [-0.038, 0.081],
        [-0.013, 0.081], [-0.013, 0.054], [0.016, 0.054], [0.016, 0.081], [0.044, 0.081], [0.044, 0.054],
        [0.068, 0.054], [0.068, 0.077], [0.095, 0.077], [0.08, 0.019], [0.062, 0.009], [0.073, -0.074], [-0.073, -0.074],
        [-0.062, 0.009], [-0.08, 0.019]], 0.015, [0, 0.096, front + 0.06], undefined, 'trim')
      s.bevel(g, cloth, [0, 0.048, front + 0.074], [0.035, 0.069, 0.015])
      break
    }
    case 'shieldWeaver': {
      drape(s, g, shade(cloth, 1.55), [[0.275, 0.126, front - 0.087, 0.033, -0.16], [0.166, 0.163, front - 0.025, 0.058, -0.079],
        [0.051, 0.144, front + 0.013, 0.048, 0.064], [-0.118, 0.092, belt - 0.015, 0.033, 0.143],
        [-0.29, 0.105, belt - 0.005, 0.024, 0.18]], 0.12)
      for (const offset of [-0.038, 0, 0.038]) {
        s.tube(g, trim, [[-0.222 + offset, 0.246, front - 0.044], [-0.107 + offset, 0.175, front + 0.04],
          [0.043 + offset, 0.064, front + 0.076], [0.144 + offset, -0.121, belt + 0.02]], 0.008, 'trim')
      }
      s.torus(g, trim, [-0.105, 0.174, front + 0.058], 0.064, 0.013, [0.12, -0.45, 0], 'trim')
      break
    }
    case 'warehouseBroker': {
      for (const side of sides) {
        strap(s, g, leather, [[side * 0.226, 0.256, front - 0.04], [side * 0.20, 0.126, front + 0.002],
          [side * 0.199, -0.045, front - 0.034], [side * 0.167, -0.26, belt - 0.002]], 0.044)
        s.bevel(g, trim, [side * 0.202, 0.071, front + 0.014], [0.113, 0.091, 0.035], [0, side * 0.49, 0], 'trim')
      }
      s.bevel(g, 0x80513c, [-0.221, -0.234, belt - 0.045], [0.181, 0.221, 0.115], [0, -0.44, -0.16])
      s.bevel(g, linen, [0.057, 0.064, front + 0.023], [0.149, 0.195, 0.026], [0, 0.14, -0.17])
      for (const y of [0.008, 0.046, 0.084]) s.bevel(g, plate, [0.049, y, front + 0.04], [0.092, 0.009, 0.009], [0, 0.14, -0.16])
      break
    }
    case 'fogGuide': {
      drape(s, g, shade(plate, 1.24), [[0.294, 0.175, front - 0.15, 0.068], [0.232, 0.287, front - 0.105, 0.106],
        [0.168, 0.271, front - 0.105, 0.128, -0.018], [0.093, 0.27, front - 0.11, 0.121], [-0.087, 0.074, front + 0.016, 0.051, -0.104]])
      s.torus(g, trim, [0.101, 0.146, front + 0.048], 0.056, 0.013, undefined, 'trim')
      const raven = s.group(g, [-0.251, 0.294, -0.037], [0.09, -0.61, 0.08])
      s.ellipsoid(raven, 0x242d3a, [0, 0.082, -0.026], [0.082, 0.115, 0.101], [0.49, 0, 0])
      s.ellipsoid(raven, 0x293747, [0, 0.173, 0.054], [0.067, 0.071, 0.066])
      s.ribbon(raven, 0x423d3b, [
        [[-0.039, 0.177, 0.087], [0, 0.195, 0.101], [0.039, 0.177, 0.087]],
        [[-0.027, 0.147, 0.139], [0, 0.174, 0.151], [0.027, 0.147, 0.139]],
        [[-0.004, 0.145, 0.177], [0, 0.149, 0.18], [0.004, 0.145, 0.177]],
      ], 'matte', 0.022)
      for (const side of sides) {
        s.facet(raven, light, [side * 0.044, 0.184, 0.099], [0.013, 0.012, 0.010], undefined, 'glow')
        s.ellipsoid(raven, 0x354659, [side * 0.056, 0.073, -0.067], [0.034, 0.087, 0.084], [-0.71, 0, 0])
      }
      s.facet(raven, 0x283140, [0, 0.002, -0.139], [0.056, 0.038, 0.121], [-0.34, 0, 0])
      break
    }
    case 'copperAppraiser': {
      panel(s, g, 0x79503e, [[0.148, 0.156, front - 0.03, 0.025], [0.018, 0.248, front - 0.066, 0.062],
        [-0.148, 0.282, belt - 0.037, 0.029], [-0.285, 0.213, belt - 0.025, 0.046]], 'matte', 0.042)
      for (const side of sides) {
        s.tube(g, trim, [[side * 0.16, 0.144, front], [side * 0.246, 0.019, front - 0.038], [side * 0.271, -0.147, belt - 0.01]], 0.013, 'trim')
        s.disc(g, trim, [side * 0.106, -0.045, belt + 0.012], [0.028, 0.028, 0.025], [Math.PI / 2, 0, 0], 'trim')
      }
      s.bevel(g, dark, [-0.107, -0.131, belt + 0.021], [0.252, 0.118, 0.074], [0, -0.26, 0.04])
      for (let i = 0; i < 3; i += 1) s.disc(g, trim, [-0.175 + i * 0.058, -0.075 + i * 0.009, belt + 0.032], [0.037, 0.037, 0.015], [1.2, -0.25, i * 0.19], 'trim')
      break
    }
    case 'alleyKeeper': {
      for (const side of sides) {
        strap(s, g, trim, [[side * 0.173, 0.252, front - 0.042], [side * 0.117, 0.188, front], [side * 0.073, 0.099, front + 0.027],
          [side * 0.073, -0.109, belt - 0.007], [side * 0.138, -0.179, belt - 0.017]], 0.019, 'trim')
      }
      s.tube(g, leather, [[-0.168, 0.194, front - 0.005], [-0.073, 0.057, front + 0.048], [0.14, -0.126, belt + 0.007]], 0.021)
      for (let i = 0; i < 3; i += 1) {
        const x = -0.064 + i * 0.069
        s.torus(g, trim, [x, 0.046 - i * 0.062, front + 0.059 - i * 0.017], 0.027, 0.008, undefined, 'trim')
        s.bevel(g, trim, [x, -0.014 - i * 0.062, front + 0.059 - i * 0.017], [0.014, 0.084, 0.016], [0, 0, 0.19], 'trim')
      }
      break
    }
    case 'wellProspector': {
      for (const offset of [-0.025, 0.025]) s.tube(g, trim, [[-0.268 + offset, 0.244, front - 0.092],
        [-0.146 + offset, 0.153, front + 0.023], [0.022 + offset, 0.032, front + 0.055], [0.226 + offset, -0.211, belt - 0.04]], 0.022)
      for (let i = 0; i < 4; i += 1) s.torus(g, i % 2 ? trim : 0x8e6a4f, [0.048, -0.01, -0.272 - i * 0.032],
        0.157 + i * 0.009, 0.022, [0.11, 0.15, i * 0.6])
      s.bevel(g, plate, [-0.171, -0.119, belt + 0.015], [0.112, 0.226, 0.081], [0, -0.42, -0.19], 'metal')
      s.facet(g, light, [-0.161, -0.091, belt + 0.074], [0.04, 0.083, 0.032], [0, 0, -0.12], 'glow')
      break
    }
    case 'stoneMayor': {
      for (const side of sides) {
        s.relief(g, shade(plate, side < 0 ? 1.36 : 1.11), [[-0.154, 0.084], [-0.064, 0.133], [0.147, 0.088],
          [0.164, 0.013], [0.108, -0.096], [-0.098, -0.085]], 0.089,
          [side * 0.191, 0.11, front - 0.007], [0, side * 0.42, side * 0.14])
      }
      s.relief(g, trim, [[-0.102, 0.075], [0.066, 0.10], [0.104, 0.036], [0.084, -0.067], [-0.075, -0.08]],
        0.032, [-0.167, 0.111, front + 0.056], [0, -0.38, 0.12], 'trim')
      s.relief(g, cloth, [[-0.053, -0.028], [-0.053, 0.033], [0, 0.062], [0.053, 0.033], [0.053, -0.028]],
        0.012, [-0.167, 0.111, front + 0.078], [0, -0.38, 0.12])
      break
    }
    case 'emberAccountant': {
      drape(s, g, 0x904638, [[0.259, 0.087, front - 0.009, 0.023, -0.122], [0.087, 0.119, front + 0.016, 0.028, -0.083],
        [-0.167, 0.088, belt + 0.008, 0.03, -0.111], [-0.452, 0.083, belt + 0.047, 0.031, -0.116]])
      for (const x of [-0.152, -0.076]) s.tube(g, trim, [[x, 0.206, front + 0.024], [x + 0.02, 0.054, front + 0.053],
        [x - 0.019, -0.19, belt + 0.045], [x - 0.024, -0.426, belt + 0.074]], 0.01, 'trim')
      s.bevel(g, linen, [0.099, -0.072, front + 0.016], [0.142, 0.204, 0.028], [0, 0.24, 0.12])
      for (let i = 0; i < 4; i += 1) s.bevel(g, plate, [0.084, -0.012 - i * 0.034, front + 0.037], [0.081 - i * 0.008, 0.008, 0.008], [0, 0.24, 0.12])
      s.facet(g, light, [0.155, -0.161, front + 0.044], [0.046, 0.048, 0.022], undefined, 'trim')
      break
    }
    case 'bellOverseer': {
      for (const side of sides) {
        strap(s, g, leather, [[side * 0.26, 0.247, front - 0.056], [side * 0.193, 0.151, front + 0.014],
          [side * 0.17, -0.025, front + 0.01], [side * 0.148, -0.235, belt]], 0.042)
        s.bevel(g, trim, [side * 0.187, 0.085, front + 0.035], [0.112, 0.1, 0.037], [0, side * 0.38, 0], 'trim')
        const bell = s.group(g, [side * 0.236, 0.11 - side * 0.04, -0.314], [-0.18, 0, side * 0.15])
        s.lathe(bell, trim, [0, 0, 0], [[0.085, -0.134], [0.127, -0.142], [0.138, -0.12], [0.113, -0.078],
          [0.079, 0.054], [0.036, 0.112], [0, 0.127]], undefined, 'trim')
        s.torus(bell, plate, [0, -0.089, 0], 0.116, 0.012, [Math.PI / 2, 0, 0], 'metal')
        s.disc(bell, leather, [0, -0.109, 0], [0.089, 0.087, 0.029])
        s.ellipsoid(bell, trim, [0, -0.14, 0], [0.036, 0.04, 0.037], undefined, 'trim')
      }
      s.bevel(g, plate, [0, 0.252, -0.252], [0.617, 0.1, 0.139], [0, 0, -0.06], 'metal')
      break
    }
    case 'greenApprentice': {
      panel(s, g, 0x806043, [[0.18, 0.137, front - 0.03, 0.053], [0.014, 0.163, front - 0.012, 0.053],
        [-0.229, 0.192, belt - 0.033, 0.042], [-0.386, 0.187, belt + 0.007, 0.033]], 'matte', 0.028)
      s.bevel(g, 0x5e493c, [0.023, -0.162, belt + 0.028], [0.248, 0.138, 0.052], [0, 0, -0.13])
      for (const side of sides) {
        s.bevel(g, trim, [side * 0.119, 0.142, front + 0.028], [0.05, 0.047, 0.022], undefined, 'trim')
        const flask = s.group(g, [side * 0.208, -0.267, belt - 0.079], [0, 0, side * 0.31])
        s.lathe(flask, light, [0, 0, 0], [[0, -0.082], [0.047, -0.07], [0.064, -0.014], [0.053, 0.027], [0.026, 0.049], [0.018, 0.077]], undefined, 'trim')
        s.disc(flask, leather, [0, 0.08, 0], [0.026, 0.025, 0.032])
      }
      break
    }
    case 'granaryClerk': {
      strap(s, g, 0xb0925a, [[-0.25, 0.257, front - 0.078], [-0.131, 0.179, front + 0.003], [0.04, 0.022, front + 0.025],
        [0.169, -0.249, belt]], 0.069)
      drape(s, g, 0xad8850, [[-0.225, 0.116, belt - 0.014, 0.023, 0.091], [-0.351, 0.166, belt + 0.014, 0.038, 0.063],
        [-0.526, 0.179, belt + 0.028, 0.04, 0.043]])
      for (const x of [-0.17, -0.124, -0.079]) {
        s.tube(g, linen, [[x + 0.081, -0.02, front + 0.063], [x, 0.14, front + 0.056], [x - 0.037, 0.275, front + 0.001]], 0.01)
        for (const i of [0, 1, 2]) s.facet(g, trim, [x - 0.019 + i * 0.009, 0.237 - i * 0.038, front + i * 0.02 + 0.017],
          [0.027, 0.043, 0.013], [0.18, 0, -0.24 + i * 0.27], 'trim')
      }
      break
    }
    case 'frostPainter': {
      drape(s, g, shade(plate, 1.34), [[0.302, 0.158, front - 0.06, 0.042, 0.005], [0.219, 0.248, front - 0.067, 0.085, -0.054],
        [0.062, 0.128, front - 0.003, 0.061, -0.147], [-0.208, 0.093, belt + 0.003, 0.051, -0.152],
        [-0.476, 0.063, belt + 0.036, 0.026, -0.203]])
      for (let i = 0; i < 4; i += 1) s.facet(g, i === 0 ? light : trim,
        [-0.21 + i * 0.116, 0.176 + i * 0.02, front + 0.05 - i * 0.026], [0.045, 0.105 - i * 0.015, 0.026],
        [0.13, 0, -0.63 + i * 0.12], 'trim')
      s.disc(g, trim, [0.144, -0.269, belt + 0.021], [0.103, 0.093, 0.029], [1.13, 0.24, 0.14], 'trim')
      for (const x of [0.096, 0.137, 0.178]) s.facet(g, light, [x, -0.247, belt + 0.047], [0.019, 0.027, 0.013], undefined, 'metal')
      break
    }
    case 'rampartWarden': {
      drape(s, g, 0x884b54, [[0.237, 0.115, front - 0.046, 0.06], [0.088, 0.148, front + 0.004, 0.041],
        [-0.12, 0.134, belt - 0.008, 0.029], [-0.34, 0.116, belt - 0.003, 0.033]])
      for (const side of sides) for (const y of [0.023, 0.133]) {
        s.bevel(g, shade(plate, 1.34), [side * 0.249, y, front - 0.041], [0.218, 0.093, 0.052], [0, side * 0.45, -side * 0.05], 'metal')
      }
      s.relief(g, trim, [[-0.099, 0.061], [-0.043, 0.061], [-0.043, 0.093], [0.044, 0.093], [0.044, 0.061], [0.098, 0.061],
        [0.077, -0.045], [0, -0.081], [-0.077, -0.045]], 0.028, [0, 0.09, front + 0.071], undefined, 'trim')
      break
    }
    case 'dragonScribe': {
      strap(s, g, trim, [[0.248, 0.246, front - 0.075], [0.155, 0.178, front - 0.014], [0.02, 0.034, front + 0.03],
        [-0.179, -0.17, belt + 0.001]], 0.047, 'trim')
      for (const side of sides) for (let i = 0; i < 3; i += 1) s.relief(g, i % 2 ? plate : shade(cloth, 1.47),
        [[-0.074, 0.024], [0.073, 0.024], [0.067, -0.015], [0, -0.063], [-0.062, -0.017]], 0.016,
        [side * 0.172, 0.162 - 0.066 * i, front - 0.019 - i * 0.018], [0, side * 0.42, side * 0.31], 'metal')
      for (const x of [0.113, 0.209]) {
        s.disc(g, linen, [x, -0.278, belt - 0.02], [0.046, 0.044, 0.27], [0.12, 0, -0.24])
        s.disc(g, trim, [x - 0.007, -0.29, belt - 0.019], [0.055, 0.052, 0.062], [0.12, 0, -0.24], 'trim')
      }
      s.facet(g, light, [0.033, 0.04, front + 0.071], [0.039, 0.062, 0.03], undefined, 'glow')
      break
    }
    case 'duskTamer': {
      for (const side of sides) for (let i = 0; i < 4; i += 1) {
        const x = side * (width * 0.41 + i * 0.063)
        s.relief(g, i % 2 ? trim : shade(plate, 1.45), [[0, 0.074], [0.052, 0.037], [0.058, -0.022], [0, -0.13],
          [-0.044, -0.035], [-0.048, 0.039]], 0.023, [x, 0.182 + 0.028 * i, front - i * 0.065], [0.25, side * 0.52, side * 0.49])
      }
      s.tube(g, leather, [[-0.174, 0.192, front + 0.007], [0, 0.102, front + 0.06], [0.174, 0.192, front + 0.007]], 0.023)
      s.torus(g, trim, [0, 0.056, front + 0.069], 0.074, 0.015, undefined, 'trim')
      s.facet(g, light, [0, 0.043, front + 0.067], [0.035, 0.057, 0.025], undefined, 'glow')
      break
    }
    case 'sparkSalvager': {
      s.relief(g, plate, [[-0.16, 0.12], [0.066, 0.134], [0.151, 0.043], [0.069, -0.094], [-0.134, -0.075]],
        0.065, [-0.112, 0.067, front + 0.009], [0, -0.32, 0.13], 'metal')
      for (const y of [0.037, 0.092, 0.147]) s.bevel(g, trim, [-0.143, y, front + 0.052], [0.119, 0.021, 0.029], [0, -0.33, 0.13], 'trim')
      const tank = s.group(g, [0.014, 0.035, -0.285], [0, 0, -0.28])
      s.lathe(tank, iron, [0, 0, 0], [[0, -0.258], [0.119, -0.217], [0.137, -0.155], [0.131, 0.145], [0.097, 0.208], [0.051, 0.221]], undefined, 'metal')
      for (const y of [-0.168, 0.132]) s.disc(tank, trim, [0, y, 0], [0.138, 0.141, 0.05], undefined, 'trim')
      s.tube(g, trim, [[0.095, 0.221, -0.31], [0.276, 0.237, -0.233], [0.329, 0.092, -0.102], [0.216, -0.075, 0.215],
        [0.142, -0.115, front + 0.019]], [0.034, 0.029, 0.032, 0.023, 0.026], 'trim')
      s.facet(g, light, [0.139, -0.115, front + 0.044], [0.034, 0.031, 0.017], undefined, 'glow')
      break
    }
    case 'twinRingSmith': {
      for (const side of sides) {
        s.torus(g, shade(plate, 0.75), [side * 0.115, 0.112, front + 0.01], 0.117, 0.036, [0.08, side * 0.29, 0], 'metal')
        s.torus(g, trim, [side * 0.115, 0.112, front + 0.032], 0.104, 0.016, [0.08, side * 0.29, 0], 'trim')
        s.tube(g, trim, [[side * 0.234, 0.243, front - 0.05], [side * 0.314, 0.156, front - 0.013], [side * 0.287, -0.042, front - 0.065],
          [side * 0.148, -0.188, belt + 0.006]], 0.015, 'trim')
      }
      s.facet(g, light, [0, 0.109, front + 0.046], [0.029, 0.053, 0.019], undefined, 'trim')
      break
    }
    case 'rainMerchant': {
      drape(s, g, shade(plate, 1.3), [[0.311, 0.136, front - 0.082, 0.055], [0.212, 0.29, front - 0.136, 0.123],
        [0.069, 0.326, front - 0.137, 0.159], [-0.086, 0.213, front - 0.045, 0.074, -0.054],
        [-0.21, 0.087, belt + 0.006, 0.028, -0.111]], 0.14)
      s.tube(g, trim, [[-0.214, 0.2, front - 0.061], [-0.111, 0.106, front + 0.049], [0, 0.083, front + 0.073],
        [0.121, 0.119, front + 0.051], [0.244, 0.206, front - 0.061]], 0.019, 'trim')
      s.facet(g, light, [0, 0.081, front + 0.087], [0.032, 0.058, 0.031], undefined, 'trim')
      const roll = s.group(g, [-0.091, 0.072, -0.316], [0.11, 0, -0.36])
      s.disc(roll, cloth, [0, 0, 0], [0.105, 0.108, 0.455], vertical)
      for (const x of [-0.154, 0.15]) s.disc(roll, trim, [x, 0, 0], [0.117, 0.117, 0.033], vertical, 'trim')
      break
    }
  }
}

interface Shoulder {
  dominant: -1 | 1
  reach: number
  rise: number
  depth: number
  square: number
  sweep: number
}

const shoulders: Partial<Record<HeroModelId, Shoulder>> = {
  forgeForeman:    { dominant: -1, reach: 0.285, rise: 0.173, depth: 0.203, square: 2.9, sweep: 0.002 },
  shoalDispatcher: { dominant: -1, reach: 0.200, rise: 0.138, depth: 0.177, square: 1.6, sweep: -0.047 },
  towerGuard:      { dominant: 1, reach: 0.328, rise: 0.232, depth: 0.220, square: 2.2, sweep: 0.016 },
  alleyKeeper:     { dominant: -1, reach: 0.176, rise: 0.115, depth: 0.168, square: 2.6, sweep: 0.015 },
  wellProspector:  { dominant: -1, reach: 0.254, rise: 0.155, depth: 0.179, square: 2.6, sweep: 0.021 },
  stoneMayor:      { dominant: -1, reach: 0.332, rise: 0.161, depth: 0.238, square: 3.2, sweep: -0.020 },
  bellOverseer:    { dominant: -1, reach: 0.225, rise: 0.154, depth: 0.184, square: 1.7, sweep: 0.010 },
  rampartWarden:   { dominant: -1, reach: 0.322, rise: 0.191, depth: 0.226, square: 3.7, sweep: 0.027 },
  dragonScribe:    { dominant: -1, reach: 0.186, rise: 0.151, depth: 0.171, square: 1.6, sweep: -0.045 },
  duskTamer:       { dominant: -1, reach: 0.192, rise: 0.144, depth: 0.173, square: 1.7, sweep: -0.035 },
  sparkSalvager:   { dominant: -1, reach: 0.251, rise: 0.153, depth: 0.192, square: 3.0, sweep: 0.021 },
  twinRingSmith:   { dominant: 1, reach: 0.286, rise: 0.211, depth: 0.211, square: 1.8, sweep: -0.006 },
}

function dressShoulder(s: Sculpt, arm: Group, id: HeroModelId, style: HeroStyle, side: -1 | 1) {
  const { cloth, coat, plate, trim } = style
  const { sleeve } = cuts[id]
  const shape = shoulders[id]
  if (!shape) {
    const outer = side === -1 ? 1.15 : 0.87
    const cloak = coat === 'cloak' || coat === 'robe'
    drape(s, arm, cloak ? shade(cloth, 1.28) : shade(cloth, 0.75), [
      [0.153 * outer, 0.089, -0.026, 0.075, -side * 0.032],
      [0.069, 0.147 * sleeve * outer, 0.026, 0.103, side * 0.025],
      [-0.037, 0.146 * sleeve * outer, 0.056, 0.087, side * 0.052],
      [-0.113, 0.121 * sleeve * outer, 0.064, 0.074, side * 0.073],
      [-0.168 * outer, 0.093 * sleeve, 0.073, 0.061, side * 0.102],
    ], side * 0.15)
    return
  }

  const primary = side === shape.dominant
  const reach = shape.reach * (primary ? 1 : 0.77)
  const rise = shape.rise * (primary ? 1 : 0.70)
  const depth = Math.max(shape.depth * (primary ? 1 : 0.87), sleeve * 0.154)
  const finish = id === 'stoneMayor' ? 'matte' : 'metal'
  const columns = [-1, -0.82, -0.59, -0.29, 0, 0.28, 0.55, 0.79, 1]
  // Each row wraps over the arm from back to front, with the rolled edges dropping over the sleeve.
  const wrap = (rows: readonly (readonly [x: number, y: number, depth: number, drop: number])[]): Point[][] =>
    rows.map(([x, y, z, drop]) => columns.map((u): Point => {
      const roll = Math.abs(u) ** shape.square
      return [side * (x + shape.sweep * u - roll * drop * 0.15), y - drop * roll, 0.014 + z * u]
    }))
  const thickness = reach > 0.22 ? 0.052 : 0.036
  const lower = wrap([
    [reach * 0.32, rise * 0.59 - 0.035, depth * 0.80, 0.126],
    [reach * 0.67, rise * 0.39 - 0.048, depth * 0.91, 0.148],
    [reach * 0.89, rise * 0.11 - 0.074, depth * 0.84, 0.137],
    [reach * 0.88, -0.106, depth * 0.70, 0.109],
  ])
  s.ribbon(arm, shade(plate, 0.77), lower, finish, thickness)
  if (primary && reach > 0.22) s.ribbon(arm, shade(plate, 0.59), wrap([
    [reach * 0.48, -0.038, depth * 0.78, 0.114],
    [reach * 0.79, -0.094, depth * 0.81, 0.116],
    [reach * 0.78, -0.149, depth * 0.66, 0.102],
    [reach * 0.65, -0.179, depth * 0.48, 0.078],
  ]), finish, thickness * 0.79)

  const cap = wrap([
    [-0.094, 0.057, depth * 0.50, 0.062],
    [-0.051, rise * 0.83, depth * 0.78, 0.124],
    [reach * 0.23, rise, depth, 0.164],
    [reach * 0.58, rise * 0.86, depth * 1.06, 0.160],
    [reach * 0.78, rise * 0.58, depth * 0.94, 0.143],
  ])
  s.ribbon(arm, plate, cap, finish, thickness)
  const edge = cap[cap.length - 1]
  s.ribbon(arm, shade(trim, primary ? 0.87 : 0.72), [
    edge.map(([x, y, z]): Point => [x - side * 0.026, y + 0.037, z * 1.025]),
    edge.map(([x, y, z]): Point => [x + side * 0.014, y + 0.011, z * 1.047]),
    edge.map(([x, y, z]): Point => [x + side * 0.024, y - 0.020, z * 1.008]),
  ], 'trim', 0.022)

  const front = depth + 0.031
  if (id === 'towerGuard' && primary) {
    s.relief(arm, shade(trim, 0.83), [[-0.067, 0.049], [0.067, 0.049], [0.059, -0.024], [0, -0.063], [-0.059, -0.024]],
      0.026, [side * reach * 0.29, rise - 0.172, front], [-0.15, 0, -side * 0.15], 'trim')
    s.relief(arm, cloth, [[-0.038, 0.031], [0.038, 0.031], [0.033, -0.014], [0, -0.039], [-0.033, -0.014]],
      0.012, [side * reach * 0.29, rise - 0.171, front + 0.025], [-0.15, 0, -side * 0.15], 'metal')
  } else if (id === 'twinRingSmith') {
    s.torus(arm, trim, [side * reach * 0.34, rise - 0.165, front], primary ? 0.067 : 0.054, 0.015,
      [-0.26, 0, side * 0.28], 'trim')
  } else if (id === 'stoneMayor' || id === 'rampartWarden') {
    const x = side * reach * 0.38
    const y = rise - 0.151
    s.relief(arm, shade(trim, 0.69), [[-0.070, 0.029], [-0.070, 0.067], [-0.024, 0.067], [-0.024, 0.040],
      [0.022, 0.040], [0.022, 0.067], [0.066, 0.067], [0.066, -0.022], [0.034, -0.048], [-0.060, -0.038]],
    0.023, [x, y, front - 0.007], [-0.19, side * 0.11, -side * 0.19], 'trim')
    if (id === 'stoneMayor' && primary) s.tube(arm, shade(plate, 0.57), [[x, y + 0.134, front - 0.052],
      [x + side * 0.017, y + 0.096, front - 0.026], [x + side * 0.007, y + 0.079, front - 0.019],
      [x + side * 0.028, y + 0.068, front - 0.015]], [0.004, 0.007, 0.005, 0.002])
  } else {
    for (const x of [reach * 0.05, reach * 0.50]) s.disc(arm, shade(trim, 0.80),
      [side * x, rise - 0.150 - x * 0.15, front - 0.010], [0.020, 0.025, 0.022], horizontal, 'trim')
  }
}

export function dressArm(s: Sculpt, arm: Group, hand: Group, id: HeroModelId, style: HeroStyle, side: -1 | 1) {
  const { cloth, coat, plate, trim, skin } = style
  const { sleeve } = cuts[id]
  const armored = coat === 'plate'
  const heavy = armored || id === 'bellOverseer' || id === 'sparkSalvager'
  const wrist = heavy ? leather : skin
  const sleevePath: readonly Point[] = [[0, 0.042, 0], [side * 0.054, -0.068, -0.004],
    [side * 0.107, -0.202, 0.033], [side * 0.126, -0.288, 0.157], [side * 0.133, -0.351, 0.249]]
  if (!heavy && coat === 'tunic') {
    s.tube(arm, skin, sleevePath.slice(2), [0.095 * sleeve, 0.091 * sleeve, 0.069 * sleeve])
    s.tube(arm, cloth, sleevePath.slice(0, 3), [0.126 * sleeve, 0.142 * sleeve, 0.114 * sleeve], 'cloth')
  } else {
    s.tube(arm, cloth, sleevePath, [0.126 * sleeve, 0.138 * sleeve, 0.112 * sleeve, 0.10 * sleeve, 0.078 * sleeve], 'cloth')
  }

  dressShoulder(s, arm, id, style, side)

  const guard = s.group(arm, [side * 0.127, -0.285, 0.158], [-0.71, 0, -side * 0.10])
  s.tube(guard, heavy ? plate : shade(plate, 0.72), [[0, 0.069, 0], [0, -0.018, 0.018], [0, -0.115, 0.026]],
    [0.107 * sleeve, 0.108 * sleeve, 0.085 * sleeve], heavy ? 'metal' : 'matte')
  s.disc(guard, trim, [0, -0.081, 0.024], [0.091 * sleeve, 0.098 * sleeve, heavy ? 0.04 : 0.025], undefined, 'trim')
  if (heavy) panel(s, guard, shade(plate, 1.18), [
    [0.112, 0.046 * sleeve, 0.041, 0.033, side * 0.016],
    [0.065, 0.110 * sleeve, 0.065, 0.065, side * 0.010],
    [-0.011, 0.113 * sleeve, 0.075, 0.067], [-0.104, 0.072 * sleeve, 0.087, 0.039, -side * 0.010],
  ], 'metal', 0.042)
  armDetail(s, arm, guard, id, style, side)

  const knuckle = 0.077 * Math.min(sleeve, 1.12)
  const gripping = side > 0 || id === 'shieldWeaver'
  s.ellipsoid(hand, wrist, [0, -0.009, 0.008], [knuckle, 0.085, 0.067], [0.06, 0, -side * 0.10])
  for (let i = 0; i < 4; i += 1) s.ellipsoid(hand, wrist, [(i - 1.5) * knuckle * 0.50, -0.044 + i * 0.005, 0.044],
    [knuckle * 0.28, 0.041 - Math.abs(i - 1.5) * 0.006, 0.047], [gripping ? 0.52 : 0.23, 0, -0.08])
  // In the palm-up pose the thumb starts beside the wrist, outboard of the four fingers.
  const outer = side * knuckle
  const thumbTip: Point = [outer * (gripping ? 0.84 : 1.14), -0.027, gripping ? 0.071 : 0.050]
  s.tube(hand, wrist, [[outer * 0.63, 0.025, 0.015], [outer * 0.97, 0.004, 0.031], thumbTip],
    [knuckle * 0.39, knuckle * 0.35, knuckle * 0.25])
  s.ellipsoid(hand, wrist, thumbTip, [knuckle * 0.25, knuckle * 0.27, knuckle * 0.25])
  if (heavy) s.bevel(hand, plate, [0, 0.014, 0.058], [knuckle * 1.66, 0.062, 0.031], undefined, 'metal')
  if (side < 0 && id === 'shieldWeaver') {
    const spool = s.group(hand, [0.014, -0.044, 0.066], [0.44, 0.24, 1.19])
    s.disc(spool, style.light, [0, 0, 0], [0.06, 0.06, 0.13])
    for (const y of [-0.074, 0.074]) s.disc(spool, trim, [0, y, 0], [0.077, 0.077, 0.026], undefined, 'trim')
  }
}

function armDetail(s: Sculpt, arm: Group, guard: Group, id: HeroModelId, { plate, trim, light }: HeroStyle, side: -1 | 1) {
  switch (id) {
    case 'towerGuard': {
      s.tube(guard, trim, [[-0.075, 0.048, 0.10], [0, 0.015, 0.161], [0.075, 0.048, 0.10]], [0.010, 0.014, 0.010], 'trim')
      break
    }
    case 'mossTracker': {
      const leaf = s.group(arm, [side * 0.069, -0.033, 0.122], [0, side * 0.47, side * 0.42])
      s.relief(leaf, plate, [[-0.081, -0.006], [-0.026, 0.07], [0.036, 0.075], [0.102, 0.017],
        [0.056, -0.056], [-0.013, -0.07]], 0.035, [0, 0, 0], undefined, 'metal')
      s.tube(leaf, trim, [[-0.066, -0.008, 0.019], [0.016, 0.01, 0.03], [0.075, 0.027, 0.021]], 0.009, 'trim')
      break
    }
    case 'copperAppraiser':
      s.disc(guard, trim, [0, -0.024, 0.124], [0.049, 0.054, 0.026], horizontal, 'trim')
      s.facet(guard, plate, [0, -0.024, 0.145], [0.028, 0.035, 0.011], [0, 0, 0.44], 'metal')
      break
    case 'alleyKeeper':
      s.relief(guard, plate, [[-0.052, 0.07], [0.056, 0.07], [0.047, -0.032], [0, -0.065], [-0.046, -0.03]],
        0.031, [0, -0.021, 0.102], undefined, 'metal')
      for (const y of [-0.046, 0.011]) s.torus(guard, trim, [0, y, 0.128], 0.025, 0.009, undefined, 'trim')
      break
    case 'granaryClerk':
      s.disc(guard, trim, [0, -0.079, 0.031], [0.10, 0.093, 0.044], undefined, 'metal')
      for (const x of [-0.037, 0.037]) s.facet(guard, trim, [x, -0.021, 0.106], [0.023, 0.066, 0.014], [0, 0, x * 8], 'trim')
      break
    case 'frostPainter':
      s.facet(guard, light, [0, -0.023, 0.106], [0.046, 0.08, 0.027], [0, 0, side * 0.19], 'metal')
      break
  }
}

export function dressLeg(s: Sculpt, leg: Group, id: HeroModelId, style: HeroStyle, side: -1 | 1) {
  const { coat, cloth, plate, trim } = style
  const { boot, calf } = cuts[id]
  const armored = coat === 'plate'
  const top = -0.685 + boot
  const bootColor = armored ? shade(plate, 0.73) : shade(cloth, 0.49)
  const x = side * 0.038
  s.tube(leg, shade(cloth, 0.82), [[0, 0.015, -0.006], [side * 0.031, -0.224, 0.003], [side * 0.042, -0.374, 0.047],
    [side * 0.034, -0.565, 0.056], [x, -0.657, 0.104]],
    [0.143 * calf, 0.133 * calf, 0.120 * calf, 0.102 * calf, 0.096 * calf], 'cloth')
  s.tube(leg, bootColor, [[x, top, 0.051], [x, top - 0.036, 0.049], [x, -0.611, 0.07], [x, -0.681, 0.113]],
    [0.119 * calf, 0.114 * calf, 0.092 * calf, 0.105 * calf], armored ? 'metal' : 'hide')
  s.disc(leg, armored ? trim : leather, [x, top - 0.012, 0.052], [0.125 * calf, 0.117 * calf, 0.040], [0.04, 0, side * 0.07], armored ? 'trim' : 'hide')
  s.ellipsoid(leg, bootColor, [x, -0.693, 0.151], [0.116 * calf, 0.077, 0.155 + calf * 0.023], [0, side * 0.072, 0], armored ? 'metal' : 'hide')
  s.bevel(leg, leather, [x, -0.743, 0.149], [0.224 * calf, 0.047, 0.337 + calf * 0.025], [0, side * 0.072, 0], 'hide')
  if (armored) {
    panel(s, leg, plate, [[top + 0.088, 0.069 * calf, 0.120, 0.067, x], [top + 0.025, 0.131 * calf, 0.109, 0.115, x],
      [top - 0.048, 0.113 * calf, 0.114, 0.112, x], [-0.572, 0.098 * calf, 0.112, 0.092, x],
      [-0.657, 0.069 * calf, 0.135, 0.075, x]], 'metal', 0.046)
    panel(s, leg, shade(plate, 0.76), [[-0.604, 0.086 * calf, 0.15, 0.065, x],
      [-0.653, 0.112 * calf, 0.211, 0.089, x], [-0.688, 0.107 * calf, 0.29, 0.044, x],
      [-0.711, 0.088 * calf, 0.322, 0.016, x]], 'metal', 0.040)
    s.tube(leg, shade(trim, 0.8), [[x - 0.102 * calf, top - 0.042, 0.148], [x, top - 0.082, 0.247],
      [x + 0.102 * calf, top - 0.042, 0.148]], [0.010, 0.015, 0.010], 'trim')
  } else {
    const binding = id === 'shoalDispatcher' || id === 'rainMerchant' ? trim : leather
    s.tube(leg, binding, [[x - 0.079 * calf, top - 0.021, 0.095], [x, top - 0.067, 0.168],
      [x + 0.074 * calf, top - 0.11, 0.113]], 0.013, binding === trim ? 'trim' : 'hide')
    s.bevel(leg, trim, [x, top - 0.04, 0.171], [0.064, 0.055, 0.025], [0, 0, side * 0.17], 'trim')
  }
}

export function dressHem(s: Sculpt, hem: Group, id: HeroModelId, style: HeroStyle, side: -1 | 1) {
  const { coat, width, cloth, plate, trim } = style
  const cut = cuts[id]
  const cape = coat === 'robe' || coat === 'cloak'
  const armored = coat === 'plate' && id !== 'forgeForeman' && id !== 'wellProspector'
  const uneven = id === 'mossTracker' || id === 'ashBinder' || id === 'frostPainter' || id === 'duskTamer' || id === 'sparkSalvager'
  const end = -cut.hem + (side > 0 ? (uneven ? 0.14 : 0.042) : 0)
  const edge = width * 0.40
  if (armored) {
    const tasset = s.group(hem, [side * 0.058, 0.036, 0.018], [0.02, side * 0.34, side * 0.07])
    panel(s, tasset, shade(plate, 0.58), [[0.041, edge * 0.68, 0.011, 0.045],
      [-0.102, edge, 0.030, 0.048], [end * 0.78, edge * 0.93, 0.063, 0.036], [end, edge * 0.62, 0.087, 0.022]], 'metal', 0.041)
    for (const i of [0, 1, 2]) {
      const y = -0.034 + end * i * 0.27
      const z = 0.048 + i * 0.024
      const w = edge * (i === 1 ? 1.12 : 0.96)
      panel(s, tasset, shade(plate, 1.02 - i * 0.105), [[y + 0.054, w * 0.81, z - 0.026, 0.033],
        [y, w, z, 0.052], [y + end * 0.27, w * 0.83, z + 0.013, 0.049, side * 0.012]], 'metal', 0.047)
    }
    s.tube(tasset, trim, [[-edge * 0.58, end * 0.73, 0.124], [side * 0.012, end * 0.84, 0.171],
      [edge * 0.58, end * 0.73, 0.124]], [0.013, 0.014, 0.013], 'trim')
    return
  }

  const direction = cape ? -1 : 1
  const inner = cape ? -width * 0.47 : -width * 0.31
  const top = cape ? (coat === 'cloak' ? 0.398 : 0.253) : 0.084
  const fall = cape ? 0.091 : 0.066
  const rows = [
    [top, inner, edge, cape ? 0.026 : 0.018, 0.017, -0.047],
    [0.065, inner - 0.014, edge + cut.flare * 0.20, cape ? 0.127 : 0.064, fall * 0.43, 0.015],
    [end * 0.22, inner + 0.005, edge + cut.flare * 0.41, cape ? 0.161 : 0.091, fall * 0.67, 0.026],
    [end * 0.51, inner + 0.021, edge + cut.flare * 0.68, cape ? 0.188 : 0.099, fall, 0.018],
    [end * 0.78, inner + 0.064, edge + cut.flare * 0.91, cape ? 0.217 : 0.106, fall * 1.09, 0.042],
    [end, inner + 0.099, edge + cut.flare * (uneven ? 1.05 : 0.93), cape ? 0.249 : 0.126, fall * 0.91, uneven ? 0.104 : 0.053],
  ].map(([y, lo, hi, z, amplitude, slope], i) => {
    const t = i / 5
    return fabricColumns.map((u): Point => {
      const fold = pleat(u, t * (side < 0 ? 0.15 : -0.11))
      return [side * (lo + (hi - lo) * u), y + u * slope + t * fold * 0.037,
        direction * (z + fold * amplitude + 0.037 * Math.sin(Math.PI * u))]
    })
  })
  const shell = shade(cloth, side < 0 ? 0.87 : 1.04)
  s.ribbon(hem, shell, rows, 'cloth', 0.031)
  const facing = rows.map(([start, next]): Point[] => [
    [start[0], start[1], start[2] + direction * 0.017],
    [start[0] * 0.35 + next[0] * 0.65, start[1] * 0.35 + next[1] * 0.65, start[2] * 0.35 + next[2] * 0.65 + direction * 0.019],
  ])
  s.ribbon(hem, shade(trim, 0.53), facing, 'cloth', 0.014)
  const [penultimate, last] = rows.slice(-2)
  s.ribbon(hem, shade(shell, 0.63), [
    penultimate.map(([x, y, z], i): Point => [x * 0.24 + last[i][0] * 0.76,
      y * 0.24 + last[i][1] * 0.76, z * 0.24 + last[i][2] * 0.76 + direction * 0.018]),
    last.map(([x, y, z]): Point => [x, y, z + direction * 0.019]),
  ], 'cloth', 0.016)
}
