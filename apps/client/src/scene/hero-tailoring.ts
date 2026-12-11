import type { HeroId } from '@autobattler/content'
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
} satisfies Record<HeroId, Cut>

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

function strap(s: Sculpt, parent: Group, color: number, path: readonly Point[], width: number, finish: Finish = 'matte') {
  s.ribbon(parent, color, path.map(([x, y, z]): Point[] =>
    [[x - width, y, z - 0.004], [x, y, z + 0.006], [x + width, y, z - 0.004]]), finish, 0.021)
}

export function dressTorso(s: Sculpt, torso: Group, id: HeroId, style: HeroStyle) {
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
  ])

  if (armored) {
    panel(s, torso, plate, [
      [0.284, width * 0.43, chest * 0.43, chest * 0.40],
      [0.201, width * 0.84, chest * 0.64, chest * 0.44],
      [0.103, width * 0.79, chest * 0.62, chest * 0.53],
      [-0.04, width * cut.waist * 0.99, waist * 0.64, waist * 0.45],
      [-0.108, width * cut.waist * 0.76, waist * 0.69, waist * 0.42],
    ], 'metal', 0.039)
    for (const row of [0, 1]) {
      const y = -0.097 - row * 0.066
      panel(s, torso, shade(plate, 0.82 + row * 0.14), [
        [y, width * cut.waist * 0.9, waist * 0.66, waist * 0.43],
        [y - 0.061, width * cut.waist * 0.77, waist * 0.7, waist * 0.46],
      ], 'metal', 0.03)
    }
  } else {
    const overlap = coat === 'robe' ? 0.085 : 0.062
    for (const side of sides) {
      // The outer lapel crosses the torso at a different depth from the lower layer.
      const lift = side > 0 ? 0.039 : 0
      panel(s, torso, side > 0 ? shade(cloth, 1.4) : plate, [
        [0.251, width * 0.26, chest * 0.58 + lift * 0.25, chest * 0.28, side * width * 0.36],
        [0.137, width * 0.39, chest * 0.69 + lift * 0.69, chest * 0.38, side * width * 0.39],
        [-0.02, width * 0.45, chest * 0.69 + lift, chest * 0.37, side * overlap],
        [-0.191, width * cut.waist * 0.48, waist * 0.71 + lift, waist * 0.31, side * overlap * 0.75],
      ], 'matte', 0.028)
    }
  }

  const belt = s.group(torso, [0, -0.217, 0.009])
  belt.scale.z = (waist + 0.045) / (width * cut.waist + 0.027)
  const beltWidth = width * cut.waist
  s.lathe(belt, armored ? dark : leather, [0, 0, 0], [
    [beltWidth + 0.02, -0.053], [beltWidth + 0.041, -0.037],
    [beltWidth + 0.028, 0.018], [beltWidth + 0.013, 0.031],
  ])
  s.bevel(torso, trim, [0, -0.226, waist + 0.054], [armored ? 0.15 : 0.106, 0.085, 0.043], undefined, 'trim')
  s.bevel(torso, leather, [0, -0.226, waist + 0.077], [0.061, 0.041, 0.018])

  s.ellipsoid(torso, skin, [0, 0.32, 0.016], [0.11, 0.126, 0.106])
  const collar = coat === 'robe' ? 0.370 : coat === 'cloak' ? 0.335 : 0.29
  s.ribbon(torso, armored ? plate : dark, [
    [[-0.134, 0.249, 0.116], [-0.168, collar, -0.053], [0, collar + 0.025, -0.139], [0.168, collar, -0.053], [0.134, 0.249, 0.116]],
    [[-0.197, 0.184, 0.153], [-0.222, 0.215, -0.093], [0, 0.226, -0.216], [0.222, 0.215, -0.093], [0.197, 0.184, 0.153]],
  ], armored ? 'metal' : 'matte', 0.036)
  s.tube(torso, trim, [[-0.134, 0.25, 0.116], [-0.168, collar, -0.053], [0, collar + 0.025, -0.139],
    [0.168, collar, -0.053], [0.134, 0.25, 0.116]], 0.012, 'trim')
  profession(s, torso, id, style, chest, waist)
}

function profession(s: Sculpt, g: Group, id: HeroId, style: HeroStyle, chest: number, waist: number) {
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
      panel(s, g, 0x903e51, [[0.231, 0.13, front - 0.055, 0.033, -0.10], [0.108, 0.147, front, 0.032, -0.016],
        [-0.099, 0.104, front - 0.016, 0.03, 0.068], [-0.35, 0.11, belt - 0.007, 0.047, 0.157],
        [-0.51, 0.029, belt + 0.008, 0.016, 0.205]], 'matte', 0.024)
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
      panel(s, g, cloth, [[0.23, 0.127, front - 0.03, 0.036], [0.069, 0.145, front + 0.013, 0.024],
        [-0.127, 0.113, belt - 0.042, 0.046], [-0.28, 0.128, belt - 0.014, 0.023],
        [-0.47, 0.11, belt + 0.049, 0.025]], 'matte', 0.029)
      s.relief(g, trim, [[-0.094, 0.077], [-0.065, 0.077], [-0.065, 0.054], [-0.038, 0.054], [-0.038, 0.081],
        [-0.013, 0.081], [-0.013, 0.054], [0.016, 0.054], [0.016, 0.081], [0.044, 0.081], [0.044, 0.054],
        [0.068, 0.054], [0.068, 0.077], [0.095, 0.077], [0.08, 0.019], [0.062, 0.009], [0.073, -0.074], [-0.073, -0.074],
        [-0.062, 0.009], [-0.08, 0.019]], 0.015, [0, 0.096, front + 0.06], undefined, 'trim')
      s.bevel(g, cloth, [0, 0.048, front + 0.074], [0.035, 0.069, 0.015])
      break
    }
    case 'shieldWeaver': {
      panel(s, g, shade(cloth, 1.8), [[0.275, 0.126, front - 0.087, 0.033, -0.16], [0.166, 0.163, front - 0.025, 0.058, -0.079],
        [0.051, 0.144, front + 0.013, 0.048, 0.064], [-0.118, 0.092, belt - 0.015, 0.033, 0.143],
        [-0.29, 0.105, belt - 0.005, 0.024, 0.18]], 'matte', 0.031)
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
      panel(s, g, shade(plate, 1.39), [[0.294, 0.175, front - 0.15, 0.068], [0.232, 0.287, front - 0.105, 0.106],
        [0.093, 0.27, front - 0.11, 0.121], [-0.087, 0.074, front + 0.016, 0.051, -0.104]], 'matte', 0.039)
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
      panel(s, g, 0x904638, [[0.259, 0.087, front - 0.009, 0.023, -0.122], [0.087, 0.119, front + 0.016, 0.028, -0.083],
        [-0.167, 0.088, belt + 0.008, 0.03, -0.111], [-0.452, 0.083, belt + 0.047, 0.031, -0.116]], 'matte', 0.024)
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
      panel(s, g, 0xad8850, [[-0.225, 0.116, belt - 0.014, 0.023, 0.091], [-0.351, 0.166, belt + 0.014, 0.038, 0.063],
        [-0.526, 0.179, belt + 0.028, 0.04, 0.043]], 'matte', 0.029)
      for (const x of [-0.17, -0.124, -0.079]) {
        s.tube(g, linen, [[x + 0.081, -0.02, front + 0.063], [x, 0.14, front + 0.056], [x - 0.037, 0.275, front + 0.001]], 0.01)
        for (const i of [0, 1, 2]) s.facet(g, trim, [x - 0.019 + i * 0.009, 0.237 - i * 0.038, front + i * 0.02 + 0.017],
          [0.027, 0.043, 0.013], [0.18, 0, -0.24 + i * 0.27], 'trim')
      }
      break
    }
    case 'frostPainter': {
      panel(s, g, shade(plate, 1.45), [[0.302, 0.158, front - 0.06, 0.042, 0.005], [0.219, 0.248, front - 0.067, 0.085, -0.054],
        [0.062, 0.128, front - 0.003, 0.061, -0.147], [-0.208, 0.093, belt + 0.003, 0.051, -0.152],
        [-0.476, 0.063, belt + 0.036, 0.026, -0.203]], 'matte', 0.028)
      for (let i = 0; i < 4; i += 1) s.facet(g, i === 0 ? light : trim,
        [-0.21 + i * 0.116, 0.176 + i * 0.02, front + 0.05 - i * 0.026], [0.045, 0.105 - i * 0.015, 0.026],
        [0.13, 0, -0.63 + i * 0.12], 'trim')
      s.disc(g, trim, [0.144, -0.269, belt + 0.021], [0.103, 0.093, 0.029], [1.13, 0.24, 0.14], 'trim')
      for (const x of [0.096, 0.137, 0.178]) s.facet(g, light, [x, -0.247, belt + 0.047], [0.019, 0.027, 0.013], undefined, 'metal')
      break
    }
    case 'rampartWarden': {
      panel(s, g, 0x884b54, [[0.237, 0.115, front - 0.046, 0.06], [0.088, 0.148, front + 0.004, 0.041],
        [-0.12, 0.134, belt - 0.008, 0.029], [-0.34, 0.116, belt - 0.003, 0.033]], 'matte', 0.036)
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
      panel(s, g, shade(plate, 1.4), [[0.311, 0.136, front - 0.082, 0.055], [0.212, 0.29, front - 0.136, 0.123],
        [0.069, 0.326, front - 0.137, 0.159], [-0.086, 0.213, front - 0.045, 0.074, -0.054],
        [-0.21, 0.087, belt + 0.006, 0.028, -0.111]], 'matte', 0.034)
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

export function dressArm(s: Sculpt, arm: Group, hand: Group, id: HeroId, style: HeroStyle, side: -1 | 1) {
  const { cloth, coat, plate, trim, skin } = style
  const { sleeve } = cuts[id]
  const armored = coat === 'plate'
  const heavy = armored || id === 'bellOverseer' || id === 'sparkSalvager'
  const wrist = heavy ? leather : skin
  const sleevePath: readonly Point[] = [[0, 0.042, 0], [side * 0.054, -0.068, -0.004],
    [side * 0.107, -0.202, 0.033], [side * 0.126, -0.288, 0.157], [side * 0.133, -0.351, 0.249]]
  if (!heavy && coat === 'tunic') {
    s.tube(arm, skin, sleevePath.slice(2), [0.095 * sleeve, 0.091 * sleeve, 0.069 * sleeve])
    s.tube(arm, cloth, sleevePath.slice(0, 3), [0.126 * sleeve, 0.142 * sleeve, 0.114 * sleeve])
  } else {
    s.tube(arm, cloth, sleevePath, [0.126 * sleeve, 0.138 * sleeve, 0.112 * sleeve, 0.10 * sleeve, 0.078 * sleeve])
  }

  if (id === 'stoneMayor' || id === 'rampartWarden' || (id === 'forgeForeman' && side < 0)) {
    for (const row of [0, 1]) s.bevel(arm, row ? shade(plate, 0.73) : shade(plate, 1.21),
      [side * (0.048 + row * 0.073), 0.031 - row * 0.111, row * 0.019], [0.322 - row * 0.041, 0.176, 0.309 - row * 0.039],
      [0.1 - row * 0.16, -side * 0.09, -side * (0.13 + row * 0.25)], id === 'stoneMayor' ? 'matte' : 'metal')
    s.bevel(arm, trim, [side * 0.076, 0.046, 0.148], [0.199, 0.074, 0.035], [0, 0, -side * 0.15], 'trim')
  } else if (armored || (id === 'sparkSalvager' && side < 0) || id === 'bellOverseer') {
    const peaked = id === 'towerGuard' || id === 'twinRingSmith'
    const rise = peaked ? 0.164 : 0.104
    const pad = s.group(arm, [side * 0.062, 0.021, 0.018], [0, side * 0.13, -side * 0.37])
    panel(s, pad, plate, [[rise, 0.073, -0.026, 0.064], [0.076, 0.139 * sleeve, 0.055, 0.079],
      [-0.004, 0.157 * sleeve, 0.071, 0.088], [-0.107, 0.118 * sleeve, 0.046, 0.076]], 'metal', 0.047)
    s.ellipsoid(pad, plate, [0, 0.011, -0.053], [0.139 * sleeve, 0.106, 0.126], undefined, 'metal')
    s.tube(pad, trim, [[-0.134 * sleeve, -0.044, 0.084], [0, -0.073, 0.157], [0.134 * sleeve, -0.044, 0.084]], 0.013, 'trim')
    if (id === 'twinRingSmith') s.torus(pad, trim, [0, 0.035, 0.151], 0.079, 0.016, [0.34, 0, 0], 'trim')
  } else {
    panel(s, arm, coat === 'cloak' ? shade(cloth, 1.43) : plate, [[0.118, 0.075, -0.038, 0.081, -side * 0.024],
      [0.036, 0.132 * sleeve, 0.043, 0.089, side * 0.02], [-0.068, 0.133 * sleeve, 0.065, 0.076, side * 0.066],
      [-0.142, 0.078 * sleeve, 0.057, 0.072, side * 0.098]], 'matte', 0.029)
  }

  const guard = s.group(arm, [side * 0.127, -0.285, 0.158], [-0.71, 0, -side * 0.10])
  s.tube(guard, heavy ? plate : shade(plate, 0.72), [[0, 0.069, 0], [0, -0.018, 0.018], [0, -0.115, 0.026]],
    [0.107 * sleeve, 0.108 * sleeve, 0.085 * sleeve], heavy ? 'metal' : 'matte')
  s.disc(guard, trim, [0, -0.081, 0.024], [0.091 * sleeve, 0.098 * sleeve, heavy ? 0.04 : 0.025], undefined, 'trim')
  if (heavy) s.bevel(guard, shade(plate, 1.33), [0, 0.007, 0.111], [0.115 * sleeve, 0.146, 0.042], undefined, 'metal')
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

function armDetail(s: Sculpt, arm: Group, guard: Group, id: HeroId, { plate, trim, light }: HeroStyle, side: -1 | 1) {
  switch (id) {
    case 'towerGuard': {
      const lame = s.group(arm, [side * 0.112, -0.061, 0.018], [0.11, side * 0.22, -side * 0.22])
      panel(s, lame, shade(plate, 0.79), [[0.048, 0.114, 0.065, 0.056], [-0.025, 0.142, 0.071, 0.077],
        [-0.11, 0.083, 0.045, 0.063]], 'metal', 0.033)
      for (const x of [-0.078, 0.078]) s.disc(lame, trim, [x, -0.037, 0.133], [0.027, 0.027, 0.023], horizontal, 'trim')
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

export function dressLeg(s: Sculpt, leg: Group, id: HeroId, style: HeroStyle, side: -1 | 1) {
  const { coat, cloth, plate, trim } = style
  const { boot, calf } = cuts[id]
  const armored = coat === 'plate'
  const top = -0.685 + boot
  const bootColor = armored ? shade(plate, 0.73) : shade(cloth, 0.49)
  const x = side * 0.038
  s.tube(leg, shade(cloth, 0.82), [[0, 0.015, -0.006], [side * 0.031, -0.224, 0.003], [side * 0.042, -0.374, 0.047],
    [side * 0.034, -0.565, 0.056], [x, -0.657, 0.104]],
    [0.143 * calf, 0.133 * calf, 0.120 * calf, 0.102 * calf, 0.096 * calf])
  s.tube(leg, bootColor, [[x, top, 0.051], [x, top - 0.036, 0.049], [x, -0.611, 0.07], [x, -0.681, 0.113]],
    [0.119 * calf, 0.114 * calf, 0.092 * calf, 0.105 * calf], armored ? 'metal' : 'matte')
  s.disc(leg, armored ? trim : leather, [x, top - 0.012, 0.052], [0.125 * calf, 0.117 * calf, 0.040], [0.04, 0, side * 0.07], armored ? 'trim' : 'matte')
  s.ellipsoid(leg, bootColor, [x, -0.693, 0.151], [0.116 * calf, 0.077, 0.155 + calf * 0.023], [0, side * 0.072, 0], armored ? 'metal' : 'matte')
  s.bevel(leg, leather, [x, -0.743, 0.149], [0.224 * calf, 0.047, 0.337 + calf * 0.025], [0, side * 0.072, 0])
  if (armored) {
    panel(s, leg, plate, [[top + 0.079, 0.075 * calf, 0.132, 0.061, x], [top - 0.006, 0.117 * calf, 0.117, 0.089, x],
      [-0.58, 0.095 * calf, 0.12, 0.062, x], [-0.661, 0.067 * calf, 0.139, 0.063, x]], 'metal', 0.028)
    s.bevel(leg, trim, [x, -0.676, 0.259], [0.184 * calf, 0.065, 0.088], [0, side * 0.09, 0], 'trim')
  } else {
    const binding = id === 'shoalDispatcher' || id === 'rainMerchant' ? trim : leather
    s.tube(leg, binding, [[x - 0.079 * calf, top - 0.021, 0.095], [x, top - 0.067, 0.168],
      [x + 0.074 * calf, top - 0.11, 0.113]], 0.013)
    s.bevel(leg, trim, [x, top - 0.04, 0.171], [0.064, 0.055, 0.025], [0, 0, side * 0.17], 'trim')
  }
}

export function dressHem(s: Sculpt, hem: Group, id: HeroId, style: HeroStyle, side: -1 | 1) {
  const { coat, width, cloth, plate, trim } = style
  const cut = cuts[id]
  const cape = coat === 'robe' || coat === 'cloak'
  const armored = coat === 'plate' && id !== 'forgeForeman' && id !== 'wellProspector'
  const direction = cape ? -1 : 1
  const uneven = id === 'mossTracker' || id === 'ashBinder' || id === 'frostPainter' || id === 'duskTamer' || id === 'sparkSalvager'
  const end = -cut.hem + (uneven && side > 0 ? 0.14 : 0)
  const edge = width * 0.40
  const inner = cape ? -width * 0.45 : -width * 0.31
  const top = cape ? (coat === 'cloak' ? 0.398 : 0.239) : 0.084
  const columns = [0, 0.24, 0.49, 0.73, 1]
  const row = (y: number, lo: number, hi: number, z: number, wave: number, slope: number): Point[] => columns.map(u => [
    side * (lo + (hi - lo) * u), y + u * slope,
    direction * (z + wave * Math.sin(Math.PI * u) + 0.019 * Math.sin(u * Math.PI * 3)),
  ])
  const rows = [
    row(top, inner, edge * (cape ? 1.03 : 0.80), cape ? 0.023 : 0.019, 0.026, cape ? -0.059 : 0.034),
    row(0.01, inner - 0.012, edge + cut.flare * 0.24, cape ? 0.143 : 0.098, 0.059, 0.025),
    row(end * 0.49, inner + 0.046, edge + cut.flare * 0.62, cape ? 0.174 : 0.094, 0.065, 0.033),
    row(end * 0.81, inner + 0.075, edge + cut.flare, cape ? 0.206 : 0.096, 0.09, 0.051),
    row(end, inner + 0.111, edge + cut.flare * (uneven ? 1.1 : 0.87), cape ? 0.243 : 0.106, 0.073, uneven ? 0.109 : 0.045),
  ]
  const shell = armored ? plate : shade(cloth, side < 0 ? 0.87 : 1.07)
  s.ribbon(hem, shell, rows, armored ? 'metal' : 'matte', armored ? 0.035 : 0.029)

  const border = cape ? shade(trim, 0.66) : trim
  const band = rows.map(([a, b], i): Point[] => [
    [a[0], a[1], a[2] + direction * 0.015],
    [a[0] * 0.67 + b[0] * 0.33, a[1] * 0.67 + b[1] * 0.33, a[2] * 0.67 + b[2] * 0.33 + direction * (0.016 + i * 0.002)],
  ])
  s.ribbon(hem, border, band, armored ? 'trim' : 'matte', 0.016)

  if (armored) {
    for (const [y, z, scale] of [[-0.098, 0.162, 1], [end * 0.69, 0.188, 0.83]]) panel(s, hem, shade(plate, 1.38), [
      [y + 0.033, edge * scale, z - 0.042, 0.021, side * 0.041],
      [y - 0.046, edge * scale * 0.91, z - 0.031, 0.033, side * 0.059],
    ], 'metal', 0.031)
  } else {
    const penultimate = rows[3]
    const last = rows[4]
    s.ribbon(hem, shade(plate, 1.3), [penultimate.map(([x, y, z], i): Point =>
      [x * 0.27 + last[i][0] * 0.73, y * 0.27 + last[i][1] * 0.73, z * 0.27 + last[i][2] * 0.73 + direction * 0.017]),
    last.map(([x, y, z]): Point => [x, y, z + direction * 0.018])], 'matte', 0.015)
  }
}
