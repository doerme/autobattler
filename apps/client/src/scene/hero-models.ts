import type { Group } from 'three'
import { heroAttackProfile } from './hero-archetypes.ts'
import { heroCreatures } from './hero-creatures.ts'
import * as dragonSculpts from './hero-dragons.ts'
import { sculptGear, sculptInsignia } from './hero-gear.ts'
import { sculptIdentityHead } from './hero-heads.ts'
import { heroIdentities } from './hero-identities.ts'
import type { Body, Equipment, HeroIdentity } from './hero-identities.ts'
import { dressArm, dressHem, dressLeg, dressTorso } from './hero-tailoring.ts'
import type { HeroStyle } from './hero-tailoring.ts'
import type { Blueprint, Point, Sculpt } from './sculpt.ts'

export type AttackMark = 'crack' | 'arrow' | 'tide' | 'chain' | 'star' | 'shield' | 'weave' | 'crate'
  | 'raven' | 'weight' | 'gate' | 'crystal' | 'rock' | 'spear' | 'bell' | 'crucible' | 'sickle'
  | 'frost' | 'pillar' | 'dragon' | 'spirit' | 'coal' | 'rings' | 'rain'

export interface HeroAttack {
  mark: AttackMark
  ink: string
  light: string
  arc: number
  lift: number
  cross: number
  twist: number
}
type Tailoring = readonly [coat: HeroStyle['coat'], width: number, headTurn: number, attack: HeroAttack]

function attack(mark: AttackMark, ink: string, light: string, arc: number, lift: number, cross: number, twist: number): HeroAttack {
  return { mark, ink, light, arc, lift, cross, twist }
}

const looks = {
  forgeForeman: ['plate', 0.56, 1.12, attack('crack', '#fa5025', '#ffd28b', 0.06, 0.86, -0.52, 0.22)],
  mossTracker: ['cloak', 0.36, 0.72, attack('arrow', '#7fc64b', '#eaff9a', 0.22, 0.32, 0.48, -0.27)],
  shoalDispatcher: ['tunic', 0.40, 1.14, attack('tide', '#179cde', '#b4fdfb', 0.37, 0.49, 0.23, 0.30)],
  ashBinder: ['robe', 0.40, 0.86, attack('chain', '#d14679', '#ffbea7', 0.18, 0.18, 0.86, 0.41)],
  starSmith: ['robe', 0.42, 0.86, attack('star', '#70a7ff', '#fff6c2', 0.62, 0.78, 0.17, -0.18)],
  towerGuard: ['plate', 0.51, 1.03, attack('shield', '#659ad9', '#ebfaff', 0.02, -0.06, 0.24, -0.28)],
  shieldWeaver: ['cloak', 0.36, 0.74, attack('weave', '#a082ed', '#e9e7ff', 0.42, 0.57, -0.41, -0.37)],
  warehouseBroker: ['tunic', 0.46, 1.04, attack('crate', '#ce8744', '#ffe1a4', 0.48, 0.15, 0.16, 0.21)],
  fogGuide: ['cloak', 0.34, 0.79, attack('raven', '#7b9cb2', '#ddfee5', 0.60, 0.30, -0.82, 0.35)],
  copperAppraiser: ['tunic', 0.53, 1.11, attack('weight', '#ca8251', '#ffe0a4', 0.54, 0.22, 0.99, -0.54)],
  alleyKeeper: ['robe', 0.47, 1.17, attack('gate', '#bd6468', '#ffe0b8', 0.12, 0.22, -0.38, 0.16)],
  wellProspector: ['plate', 0.43, 1.02, attack('crystal', '#28bddc', '#c8fcff', 0.78, 0.72, -0.67, 0.43)],
  stoneMayor: ['plate', 0.64, 1.29, attack('rock', '#a98c6c', '#ffe4ac', 0.29, 0.92, 0.33, -0.44)],
  emberAccountant: ['robe', 0.35, 0.74, attack('spear', '#fb6d28', '#ffe093', 0.20, 0.51, 0.72, 0.19)],
  bellOverseer: ['tunic', 0.53, 1.00, attack('bell', '#d5aa52', '#fff2b3', 0.04, 0.24, -0.57, -0.32)],
  greenApprentice: ['tunic', 0.34, 0.81, attack('crucible', '#55db65', '#dcff9b', 0.70, 0.87, 0.52, 0.34)],
  granaryClerk: ['tunic', 0.42, 0.88, attack('sickle', '#edac39', '#fff1a2', 0.45, 0.31, -0.92, 0.53)],
  frostPainter: ['cloak', 0.34, 0.77, attack('frost', '#68c9f4', '#e6fcff', 0.38, 0.35, 0.95, -0.24)],
  rampartWarden: ['plate', 0.59, 1.02, attack('pillar', '#b79a92', '#ffe9c6', 0.00, 0.96, -0.21, 0.12)],
  dragonScribe: ['robe', 0.38, 0.85, attack('dragon', '#9b63df', '#e9d1ff', 0.83, 0.52, -0.47, -0.43)],
  duskTamer: ['cloak', 0.45, 0.84, attack('spirit', '#64cbbf', '#e8fff5', 0.54, 0.64, 0.38, 0.32)],
  sparkSalvager: ['tunic', 0.47, 1.18, attack('coal', '#fa612e', '#ffdf9c', 0.61, 0.59, -0.86, -0.45)],
  twinRingSmith: ['plate', 0.56, 0.99, attack('rings', '#68c5cc', '#ffe2a9', 0.28, 0.38, 0.83, 0.46)],
  rainMerchant: ['cloak', 0.37, 0.78, attack('rain', '#43add6', '#d8f9ff', 0.49, 0.99, 0.55, -0.22)],
} satisfies Record<string, Tailoring>

export type HeroModelId = keyof typeof looks

const sides = [-1, 1] as const
// Keep the heads of long-handled tools clear of hats and hair through the swing.
const toolRotation: Partial<Record<HeroModelId, Point>> = {
  frostPainter: [-0.15, 0.08, -0.34],
  rainMerchant: [-0.15, 0.32, -0.56],
  wellProspector: [-0.35, 0.27, -0.67],
}
const floor: Point = [Math.PI / 2, 0, 0]
const hide = 0x493637
const teeth = 0xe9d4ad
const diamond = [[0, 0.12], [0.07, 0], [0, -0.1], [-0.07, 0]] as const

function shaft(s: Sculpt, g: Group, trim: number, bottom = -0.38, top = 0.61, width = 0.043) {
  s.tube(g, hide, [[0, bottom, 0], [0, 0.06, 0], [0, top, 0]], [width, width * 1.1, width])
  for (const y of [bottom + 0.035, top - 0.033]) {
    s.lathe(g, trim, [0, y, 0], [[width * 1.12, -0.045], [width * 1.32, -0.022],
      [width * 1.32, 0.021], [width * 1.12, 0.041]], undefined, 'trim')
  }
  for (const y of [-0.105, -0.068, -0.031, 0.006, 0.043, 0.08, 0.117]) {
    s.disc(g, 0x765346, [0, y, 0], [width * 1.16, width * 1.12, 0.021], [0, 0, -0.12])
  }
}

function book(s: Sculpt, g: Group, plate: number, trim: number, glow: number) {
  s.bevel(g, hide, [0, 0.265, 0], [0.33, 0.39, 0.14], [0, 0, 0.15])
  s.bevel(g, teeth, [0.03, 0.265, 0.012], [0.275, 0.325, 0.142], [0, 0, 0.15])
  s.bevel(g, plate, [0.01, 0.275, 0.094], [0.33, 0.38, 0.043], [0, 0, 0.15], 'metal')
  s.relief(g, trim, diamond, 0.017, [0.018, 0.278, 0.123], [0, 0, 0.15], 'trim')
  s.facet(g, glow, [0.018, 0.276, 0.141], [0.039, 0.064, 0.034], undefined, 'glow')
  const cover = s.group(g, [0.01, 0.275, 0.119], [0, 0, 0.15])
  for (const x of sides) for (const y of sides) {
    s.relief(cover, trim, [[-0.054, -0.012], [-0.024, -0.026], [0.024, 0.022], [0.02, 0.064], [-0.018, 0.043]],
      0.015, [x * 0.125, y * 0.151, 0], [0, 0, (y < 0 ? 0 : Math.PI / 2) + (x < 0 ? -Math.PI / 2 : 0)], 'trim')
  }
  for (const y of [0.187, 0.22, 0.254, 0.288, 0.322, 0.359]) {
    s.bevel(g, 0xa98d6d, [0.058, y, 0.079], [0.23, 0.007, 0.01], [0, 0, 0.15])
  }
  s.tube(g, hide, [[0.02, 0.167, -0.066], [-0.01, 0.059, -0.079], [-0.019, -0.051, -0.029],
    [0.031, -0.061, 0.046], [0.087, 0.008, 0.083], [0.097, 0.141, 0.108]], [0.019, 0.025, 0.022, 0.024, 0.024, 0.021])
}

function censer(s: Sculpt, g: Group, plate: number, trim: number, glow: number) {
  s.torus(g, trim, [0, 0.063, 0], 0.082, 0.023, undefined, 'trim')
  s.facet(g, glow, [0, 0.351, 0], [0.104, 0.168, 0.104], [0, 0, -0.14], 'glow')
  s.lathe(g, plate, [0, 0, 0], [[0, 0.129], [0.104, 0.164], [0.144, 0.21], [0.14, 0.229]], undefined, 'metal')
  for (const [x, z] of [[0, 1], [-1, 0], [0, -1], [1, 0]]) s.tube(g, trim,
    [[x * 0.117, 0.21, z * 0.117], [x * 0.155, 0.301, z * 0.155], [x * 0.117, 0.419, z * 0.117],
      [x * 0.045, 0.517, z * 0.045], [0, 0.55, 0]], [0.023, 0.018, 0.017, 0.014, 0.015], 'metal')
  s.torus(g, trim, [0, 0.219, 0], 0.139, 0.017, floor, 'trim')
  s.facet(g, trim, [0, 0.523, 0], [0.062, 0.051, 0.062], undefined, 'trim')
  for (let i = 0; i < 5; i += 1) s.torus(g, trim, [0.024 + i * 0.036, 0.023 - i * 0.085, 0], 0.052, 0.012,
    [i % 2 * 1.4, 0, -0.38], 'metal')
}

function signalLantern(s: Sculpt, g: Group, plate: number, trim: number, glow: number) {
  s.torus(g, trim, [0, 0.069, -0.017], 0.087, 0.019, undefined, 'trim')
  s.lathe(g, plate, [0, 0, 0], [[0.045, 0.119], [0.136, 0.174], [0.154, 0.206], [0.141, 0.233]], undefined, 'metal')
  s.lathe(g, plate, [0, 0, 0], [[0.155, 0.422], [0.174, 0.453], [0.11, 0.49], [0.052, 0.542], [0, 0.552]], undefined, 'metal')
  for (const y of [0.223, 0.434]) s.disc(g, trim, [0, y, 0], [0.146, 0.142, 0.035], undefined, 'trim')
  for (const side of sides) for (const depth of sides) s.tube(g, trim,
    [[side * 0.094, 0.225, depth * 0.094], [side * 0.111, 0.33, depth * 0.111], [side * 0.094, 0.44, depth * 0.094]],
    [0.019, 0.014, 0.018], 'trim')
  s.ellipsoid(g, glow, [0, 0.33, 0.008], [0.102, 0.108, 0.097], undefined, 'glow')
  s.torus(g, trim, [0, 0.333, 0.074], 0.093, 0.012, undefined, 'trim')
  s.torus(g, trim, [0, 0.562, 0], 0.039, 0.012, undefined, 'trim')
}

function crate(s: Sculpt, g: Group, trim: number, glow: number) {
  s.bevel(g, 0x805434, [0, 0, 0], [0.34, 0.32, 0.24])
  for (const side of sides) {
    for (const y of [-0.104, 0, 0.104]) {
      s.bevel(g, 0xa77346, [0, y, side * 0.121], [0.328, 0.085, 0.022])
      s.bevel(g, 0x98613e, [side * 0.168, y, 0], [0.023, 0.084, 0.226])
    }
  }
  for (const side of sides) {
    s.bevel(g, trim, [side * 0.132, 0, 0.136], [0.045, 0.313, 0.031], undefined, 'metal')
    s.bevel(g, trim, [side * 0.132, -0.007, -0.133], [0.043, 0.313, 0.030], undefined, 'metal')
    for (const y of [-0.11, 0.109]) s.facet(g, glow, [side * 0.134, y, 0.154], [0.017, 0.018, 0.012], undefined, 'trim')
  }
  s.bevel(g, trim, [0, -0.01, 0.143], [0.119, 0.121, 0.026], undefined, 'trim')
  s.torus(g, hide, [0, -0.012, 0.161], 0.034, 0.008)
}

function towerShield(s: Sculpt, g: Group, { cloth, plate, trim }: HeroStyle): Point {
  const columns = [-1, -0.71, -0.36, 0, 0.36, 0.71, 1]
  const rows = [
    [0.425, 0.228, 0.034, 0.071, 0.011], [0.364, 0.258, 0.045, 0.091, 0.024],
    [0.205, 0.249, 0.040, 0.113, 0.006], [0.005, 0.232, 0.033, 0.128, 0],
    [-0.156, 0.194, 0.048, 0.098, -0.033], [-0.247, 0.123, 0.065, 0.059, -0.026],
    [-0.323, 0.024, 0.078, 0.025, -0.008],
  ].map(([y, w, z, rise, arch]) => columns.map((u): Point =>
    [w * u, y + arch * (1 - Math.abs(u)), z + rise * (1 - Math.abs(u) ** 1.35)]))
  s.ribbon(g, plate, rows, 'metal', 0.068)

  const rim = [...rows[0], ...rows.slice(1).map(row => row[row.length - 1]), ...rows[rows.length - 1].slice(0, -1).reverse(),
    ...rows.slice(1, -1).reverse().map(row => row[0]), rows[0][0]]
  s.ribbon(g, trim, [rim.map(([x, y, z]): Point => [x * 0.92, 0.044 + (y - 0.044) * 0.96, z + 0.041]),
    rim.map(([x, y, z]): Point => [x * 1.018, y, z + 0.026]), rim.map(([x, y, z]): Point => [x, y, z - 0.015])], 'trim', 0.022)

  s.ribbon(g, cloth, rows.slice(1, -1).map(row => row.map(([x, y, z]): Point =>
    [x * 0.73, 0.084 + (y - 0.084) * 0.79, z * 0.73 + 0.091])), 'metal', 0.018)
  s.relief(g, trim, [[-0.121, 0.129], [-0.082, 0.129], [-0.082, 0.083], [-0.025, 0.083], [-0.025, 0.15],
    [0.025, 0.15], [0.025, 0.083], [0.081, 0.083], [0.081, 0.129], [0.121, 0.129], [0.108, 0.041],
    [0.089, 0.031], [0.077, -0.12], [-0.077, -0.12], [-0.089, 0.031], [-0.108, 0.041]],
    0.024, [0, 0.074, 0.204], undefined, 'trim')
  s.bevel(g, cloth, [0, 0.014, 0.227], [0.043, 0.091, 0.012], undefined, 'metal')
  for (const side of sides) for (const [x, y, z] of [[0.217, 0.330, 0.118], [0.193, -0.099, 0.108]]) {
    s.disc(g, plate, [side * x, y, z], [0.020, 0.028, 0.033], [Math.PI / 2, side * 0.38, 0], 'metal')
  }
  s.tube(g, hide, [[0, 0.137, 0.017], [0, 0.033, -0.053], [0, -0.115, 0.017]], 0.026)
  return [0, 0.11, 0.174]
}

function equipment(s: Sculpt, g: Group, id: HeroModelId, style: HeroStyle): Point {
  const { cloth, plate, trim, light: glow } = style
  switch (id) {
    case 'forgeForeman': {
      shaft(s, g, trim, -0.34, 0.53, 0.049)
      s.bevel(g, plate, [0, 0.53, 0], [0.417, 0.216, 0.245], undefined, 'metal')
      for (const side of sides) {
        s.bevel(g, hide, [side * 0.188, 0.53, 0], [0.057, 0.244, 0.267], undefined, 'metal')
        s.bevel(g, trim, [side * 0.223, 0.53, 0], [0.058, 0.227, 0.246], undefined, 'trim')
        s.tube(g, glow, [[side * 0.044, 0.584, 0.124], [side * 0.089, 0.547, 0.133],
          [side * 0.132, 0.549, 0.121], [side * 0.165, 0.506, 0.121]], 0.009, 'glow')
      }
      return [0.16, 0.53, 0.11]
    }
    case 'stoneMayor': {
      shaft(s, g, trim, -0.34, 0.53, 0.057)
      s.relief(g, plate, [[-0.266, -0.104], [-0.255, 0.075], [-0.15, 0.134], [0.093, 0.129],
        [0.261, 0.082], [0.244, -0.114], [0.147, -0.149], [-0.196, -0.148]], 0.237, [0, 0.54, 0], [0.09, 0, -0.025])
      s.relief(g, 0x83847b, [[-0.103, -0.046], [-0.074, 0.061], [0.085, 0.073], [0.125, 0.011], [0.057, -0.057]],
        0.054, [-0.093, 0.558, 0.115], [0, -0.18, 0.14])
      s.tube(g, 0x4a4d47, [[0.047, 0.659, 0.107], [0.059, 0.573, 0.126], [0.094, 0.549, 0.139], [0.088, 0.469, 0.132]], 0.011)
      s.bevel(g, trim, [0.175, 0.529, 0.005], [0.072, 0.298, 0.257], [0.04, 0, 0.1], 'trim')
      return [0.16, 0.53, 0.11]
    }
    case 'rampartWarden': {
      shaft(s, g, trim, -0.34, 0.58, 0.051)
      s.bevel(g, plate, [0, 0.53, 0], [0.438, 0.229, 0.25], undefined, 'metal')
      for (const side of sides) {
        s.bevel(g, trim, [side * 0.169, 0.53, 0], [0.08, 0.244, 0.27], undefined, 'trim')
        s.facet(g, glow, [side * 0.142, 0.535, 0.143], [0.038, 0.047, 0.022], [0, 0, side * 0.33], 'trim')
      }
      s.bevel(g, trim, [0, 0.70, 0], [0.068, 0.374, 0.069], undefined, 'trim')
      s.ribbon(g, 0x93445b, [
        [[0.021, 0.855, 0.019], [0.15, 0.857, -0.014], [0.302, 0.839, -0.05]],
        [[0.021, 0.765, 0.013], [0.16, 0.757, 0.016], [0.296, 0.749, -0.037]],
        [[0.021, 0.667, 0.02], [0.159, 0.691, 0.042], [0.264, 0.664, -0.011]],
      ], 'cloth', 0.022)
      return [0.16, 0.53, 0.11]
    }
    case 'mossTracker': {
      s.tube(g, trim, [[0.112, -0.51, 0.03], [-0.08, -0.33, 0.018], [-0.135, 0.07, 0], [-0.07, 0.46, 0.022], [0.13, 0.65, 0.049]], [0.029, 0.064, 0.071, 0.052, 0.022])
      s.tube(g, teeth, [[0.112, -0.51, 0.03], [0.17, 0.03, 0.01], [0.13, 0.65, 0.049]], 0.009)
      s.tube(g, hide, [[-0.125, -0.084, 0], [-0.057, -0.032, 0.013], [0.019, -0.014, 0.017]], [0.043, 0.039, 0.026])
      s.tube(g, teeth, [[0.166, 0.03, 0.011], [0.091, 0.089, 0.097], [0.039, 0.147, 0.164]], 0.009)
      s.facet(g, glow, [0.039, 0.147, 0.165], [0.024, 0.054, 0.023], [0.86, 0, 0.51], 'glow')
      for (const y of [-0.27, 0.25, 0.43]) s.facet(g, glow, [-0.125, y, 0.042], [0.091, 0.047, 0.032], [0, 0, 0.5], 'glow')
      return [0.04, 0.15, 0.165]
    }
    case 'shoalDispatcher':
      shaft(s, g, trim, -0.53, 0.66)
      s.torus(g, plate, [0, 0.564, 0], 0.08, 0.02, [0, 0, 0.22], 'metal')
      for (const side of [-1, 0, 1]) {
        s.tube(g, trim, [[0, 0.54, 0], [side * 0.15, 0.66, 0], [side * 0.18, 0.89 - Math.abs(side) * 0.10, 0.01]], [0.041, 0.037, 0.014], 'metal')
        s.facet(g, glow, [side * 0.18, 0.88 - Math.abs(side) * 0.10, 0.015], [0.041, 0.071, 0.036], undefined, 'glow')
      }
      return [0, 0.86, 0.013]
    case 'ashBinder':
      censer(s, g, plate, trim, glow)
      return [0, 0.39, 0.111]
    case 'fogGuide':
      signalLantern(s, g, plate, trim, glow)
      return [0, 0.39, 0.111]
    case 'starSmith':
      shaft(s, g, trim, -0.38, 0.43)
      for (const tilt of [-0.73, 0, 0.73]) s.torus(g, trim, [0, 0.55, 0], 0.181, 0.024, [tilt * 1.42, tilt, tilt], 'trim')
      s.torus(g, plate, [0, 0.55, 0], 0.138, 0.012, [0.97, 0, 0.48], 'metal')
      for (const side of sides) s.facet(g, trim, [side * 0.187, 0.552, 0], [0.036, 0.038, 0.036], undefined, 'trim')
      s.facet(g, glow, [0, 0.55, 0], [0.089, 0.101, 0.09], undefined, 'glow')
      return [0, 0.55, 0.04]
    case 'towerGuard':
      return towerShield(s, g, style)
    case 'shieldWeaver':
    case 'twinRingSmith':
      for (const side of sides) {
        s.torus(g, trim, [side * 0.096, 0.34, 0], 0.15, 0.034, [0.35, side * 0.46, side * 0.20], 'trim')
        s.torus(g, glow, [side * 0.096, 0.34, 0.011], 0.127, 0.011, [0.35, side * 0.46, side * 0.20], 'glow')
      }
      s.bevel(g, plate, [0, 0.076, 0], [0.158, 0.32, 0.142], [0, 0, -0.24], 'metal')
      if (id === 'shieldWeaver') {
        for (const z of [-0.058, 0, 0.058]) s.tube(g, glow, [[-0.12, 0.32, z], [0, 0.26, z * 0.3], [0.12, 0.36, z]], 0.008, 'glow')
      } else {
        for (const side of sides) for (const y of [0.237, 0.44]) s.facet(g, plate, [side * 0.179, y, 0.046],
          [0.046, 0.051, 0.025], [0.25, side * 0.46, side * 0.2], 'metal')
        s.facet(g, trim, [0, 0.328, 0.104], [0.06, 0.093, 0.035], [0.29, 0, 0], 'trim')
      }
      return [0, 0.35, 0.087]
    case 'warehouseBroker':
      s.bevel(g, trim, [0, 0.17, 0.06], [0.18, 0.22, 0.28], undefined, 'metal')
      s.disc(g, plate, [0, 0.18, 0.23], [0.105, 0.085, 0.27], floor, 'metal')
      s.torus(g, trim, [0.002, 0.18, 0.26], 0.102, 0.019, undefined, 'trim')
      s.torus(g, glow, [0, 0.18, 0.37], 0.078, 0.022, undefined, 'glow')
      s.tube(g, hide, [[0, 0.16, 0.054], [0.01, -0.008, 0.042], [0.024, -0.105, 0.018]], [0.054, 0.049, 0.039])
      crate(s, s.group(g, [0, 0.371, 0.012], [0, 0.09, 0.06]), trim, glow)
      return [0, 0.179, 0.375]
    case 'copperAppraiser': {
      shaft(s, g, trim, -0.28, 0.48)
      s.tube(g, trim, [[-0.28, 0.43, 0], [0, 0.51, 0], [0.28, 0.43, 0]], [0.037, 0.052, 0.037], 'trim')
      for (const side of sides) {
        s.torus(g, trim, [side * 0.273, 0.417, 0], 0.037, 0.011, undefined, 'trim')
        for (const offset of [-0.069, 0.063]) s.tube(g, trim, [[side * 0.276, 0.398, 0], [side * 0.31 + offset, 0.24, offset * 0.29 + 0.03]],
          0.011, 'trim')
        s.lathe(g, trim, [side * 0.31, 0.229, 0.03], [[0, -0.029], [0.069, -0.025], [0.105, 0.012], [0.102, 0.023],
          [0.082, 0.014], [0.058, -0.008], [0, -0.008]], undefined, 'trim')
      }
      s.bevel(g, plate, [0.31, 0.296, 0.03], [0.1, 0.117, 0.103], undefined, 'metal')
      s.torus(g, trim, [0.31, 0.352, 0.03], 0.031, 0.009, undefined, 'trim')
      for (const offset of [-0.022, 0.012]) s.disc(g, glow, [-0.311 + offset, 0.25 + offset * 0.2, 0.03], [0.047, 0.049, 0.017], [0.23, 0, 0.18], 'trim')
      return [0.31, 0.29, 0.06]
    }
    case 'granaryClerk': {
      shaft(s, g, trim, -0.238, 0.329, 0.039)
      s.relief(g, plate, [[-0.045, -0.119], [-0.079, 0.062], [-0.03, 0.167], [0.095, 0.206], [0.235, 0.173],
        [0.323, 0.083], [0.334, -0.009], [0.263, 0.074], [0.169, 0.117], [0.064, 0.079], [0.029, -0.011], [0.038, -0.119]],
      0.046, [0, 0.269, 0.017], undefined, 'metal')
      s.tube(g, trim, [[0.032, 0.317, 0.045], [0.078, 0.373, 0.045], [0.168, 0.404, 0.042],
        [0.264, 0.357, 0.043], [0.317, 0.288, 0.061]], [0.013, 0.013, 0.012, 0.012, 0.006], 'trim')
      for (const i of [0, 1, 2]) s.facet(g, glow, [0.098 + i * 0.061, 0.422 - Math.abs(i - 1) * 0.012, 0.046],
        [0.03, 0.017, 0.012], [0, 0, 0.23 - i * 0.27], 'trim')
      return [0.31, 0.29, 0.06]
    }
    case 'alleyKeeper':
      s.torus(g, trim, [0, 0.28, 0], 0.132, 0.027, undefined, 'trim')
      s.tube(g, plate, [[0, -0.091, 0.006], [0, 0.031, 0.004], [0.009, 0.121, 0.021],
        [0.036, 0.176, 0.019]], [0.041, 0.041, 0.032, 0.021])
      s.torus(g, trim, [0.029, 0.162, 0.018], 0.044, 0.012, [0.13, 0.39, 0], 'trim')
      for (const side of [-1, 0, 1]) {
        const key = s.group(g, [side * 0.079, 0.213, 0.029 + side * 0.027], [0, side * 0.42, side * 0.30])
        s.torus(key, trim, [0, 0.005, 0], 0.045, 0.013, undefined, 'metal')
        s.bevel(key, trim, [0, -0.155, 0], [0.044, 0.234, 0.032], undefined, 'trim')
        s.bevel(key, glow, [0.034, -0.24, 0], [0.071, 0.041, 0.029], undefined, 'trim')
        s.bevel(key, trim, [0.051, -0.211, 0], [0.028, 0.059, 0.032], undefined, 'trim')
        s.torus(key, hide, [0, 0.005, 0.012], 0.029, 0.008)
      }
      return [0, 0.18, 0.109]
    case 'wellProspector':
      shaft(s, g, trim, -0.38, 0.63)
      s.relief(g, plate, [[-0.275, 0.033], [-0.074, 0.138], [0.15, 0.098], [0.255, -0.072], [0.088, -0.013], [-0.107, -0.021]], 0.064, [0, 0.61, 0], undefined, 'metal')
      s.bevel(g, trim, [0.003, 0.613, 0], [0.137, 0.128, 0.135], [0, 0, -0.12], 'trim')
      for (const side of sides) s.facet(g, glow, [side * 0.117, 0.671, 0.046], [0.063, 0.084, 0.063], [0, 0, side * 0.3], 'glow')
      return [0.155, 0.671, 0.076]
    case 'emberAccountant':
      book(s, g, plate, trim, glow)
      for (const x of [-0.09, 0, 0.09]) s.facet(g, glow, [x, 0.49 + 0.06 * (1 - Math.abs(x) * 10), 0.105], [0.035, 0.09, 0.03], [0, 0, x * 3], 'glow')
      return [0, 0.46, 0.124]
    case 'bellOverseer':
      shaft(s, g, trim, -0.35, 0.59, 0.059)
      s.bevel(g, plate, [0.054, 0.49, 0], [0.279, 0.116, 0.158], [0, 0, -0.27], 'metal')
      s.lathe(g, trim, [0.119, 0.471, 0], [[0, -0.148], [0.059, -0.12], [0.075, -0.072], [0.123, -0.042],
        [0.123, 0.033], [0.083, 0.068], [0.062, 0.147], [0.019, 0.115]], [0, 0, Math.PI / 2], 'trim')
      s.disc(g, glow, [0.159, 0.471, 0], [0.082, 0.071, 0.039], [0, 0, Math.PI / 2], 'trim')
      return [0.148, 0.466, 0.06]
    case 'greenApprentice':
      s.tube(g, hide, [[0, -0.178, 0.006], [0, -0.062, 0.009], [0, 0.075, 0]], [0.044, 0.048, 0.042])
      s.disc(g, trim, [0, 0.059, 0], [0.058, 0.049, 0.044], undefined, 'trim')
      for (const side of sides) s.tube(g, trim, [[0, 0.061, 0], [side * 0.104, 0.102, 0], [side * 0.148, 0.17, 0],
        [side * 0.105, 0.405, 0]], [0.029, 0.035, 0.042, 0.032], 'metal')
      s.lathe(g, plate, [0, 0.28, 0], [[0.056, -0.11], [0.115, -0.081], [0.151, 0.048], [0.143, 0.105]], undefined, 'metal')
      s.torus(g, trim, [0, 0.379, 0], 0.145, 0.017, floor, 'trim')
      s.ellipsoid(g, 0x60b258, [0, 0.373, 0], [0.126, 0.02, 0.126], undefined, 'trim')
      s.facet(g, glow, [0, 0.396, 0], [0.106, 0.139, 0.104], [0, 0, 0.26], 'glow')
      return [0, 0.43, 0.055]
    case 'frostPainter':
      shaft(s, g, trim, -0.43, 0.47, 0.033)
      s.lathe(g, plate, [0, 0.437, 0], [[0.049, -0.091], [0.048, -0.036], [0.067, 0.017], [0.091, 0.055],
        [0.094, 0.103], [0.076, 0.109]], undefined, 'metal')
      for (const side of [-1, 0, 1]) s.facet(g, glow, [side * 0.066, 0.58 - Math.abs(side) * 0.055, 0], [0.053, 0.168 - Math.abs(side) * 0.069, 0.048], [0, 0, -side * 0.25], 'glow')
      return [0, 0.70, 0.025]
    case 'dragonScribe': {
      shaft(s, g, teeth, -0.41, 0.43, 0.028)
      s.relief(g, trim, [[-0.05, 0.07], [0.19, 0.28], [0.13, 0.02], [0.24, 0.025], [0.04, -0.15]], 0.028, [0, 0.39, 0.031], undefined, 'trim')
      for (const x of [-0.12, 0.13]) s.disc(g, trim, [x, 0.13, 0.083], [0.036, 0.036, 0.274], undefined, 'trim')
      s.ribbon(g, teeth, [
        [[-0.134, 0.236, 0.096], [-0.073, 0.252, 0.119], [0.017, 0.239, 0.083], [0.092, 0.233, 0.125], [0.143, 0.207, 0.094]],
        [[-0.136, 0.134, 0.096], [-0.078, 0.137, 0.131], [0.015, 0.129, 0.107], [0.083, 0.137, 0.133], [0.144, 0.132, 0.096]],
        [[-0.127, 0.02, 0.094], [-0.062, 0.03, 0.119], [0.02, 0.015, 0.091], [0.095, 0.034, 0.117], [0.139, 0.017, 0.092]],
      ], 'matte', 0.018)
      for (const x of [-0.068, -0.027, 0.038, 0.082]) s.tube(g, plate, [[x, 0.206, 0.128], [x - 0.008, 0.136, 0.14],
        [x + 0.005, 0.065 + x * 0.18, 0.128]], 0.007)
      s.facet(g, glow, [0.053, 0.477, 0.049], [0.036, 0.1, 0.026], [0, 0, -0.3], 'glow')
      return [0.08, 0.513, 0.061]
    }
    case 'duskTamer':
      s.tube(g, hide, [[-0.01, -0.083, -0.008], [0.007, 0.024, -0.007], [0.027, 0.132, -0.032]], [0.039, 0.044, 0.032])
      for (const side of sides) {
        const bell = s.group(g, [side * 0.123, 0.25 + side * 0.073, 0], [0, 0, side * 0.34])
        s.lathe(bell, trim, [0, 0, 0], [[0.106, -0.10], [0.086, -0.064], [0.069, 0.053], [0.029, 0.13]], undefined, 'metal')
        s.disc(bell, glow, [0, -0.09, 0], [0.085, 0.077, 0.027], undefined, 'glow')
        s.torus(bell, trim, [0, 0.154, 0], 0.05, 0.014, undefined, 'trim')
        s.torus(bell, trim, [0, -0.066, 0], 0.091, 0.011, floor, 'trim')
        s.facet(bell, glow, [0, 0.004, 0.083], [0.034, 0.058, 0.012], undefined, 'trim')
        s.tube(g, hide, [[0.027, 0.124, -0.03], [side * 0.16, 0.232 + side * 0.073, -0.092],
          [side * 0.126, 0.38 + side * 0.073, -0.039], [side * 0.077, 0.403 + side * 0.073, 0.003]], [0.018, 0.014, 0.013, 0.012])
      }
      return [0.12, 0.30, 0.062]
    case 'sparkSalvager':
      shaft(s, g, trim, -0.41, 0.50, 0.039)
      s.tube(g, plate, [[0, 0.44, 0], [0.027, 0.655, 0], [0.188, 0.679, 0.03], [0.235, 0.55, 0.026], [0.16, 0.474, 0.021]], [0.042, 0.063, 0.054, 0.037, 0.013], 'metal')
      s.tube(g, trim, [[0.012, 0.438, 0.013], [-0.011, 0.538, 0.027], [0.039, 0.48, 0.044],
        [0.107, 0.453, 0.04], [0.169, 0.512, 0.037]], [0.035, 0.036, 0.029, 0.022, 0.009], 'metal')
      s.disc(g, trim, [0.012, 0.522, 0.055], [0.034, 0.034, 0.025], floor, 'trim')
      s.facet(g, glow, [0.148, 0.544, 0.036], [0.066, 0.059, 0.044], undefined, 'glow')
      return [0.15, 0.55, 0.07]
    case 'rainMerchant':
      shaft(s, g, trim, -0.44, 0.57, 0.031)
      s.lathe(g, plate, [0, 0.56, 0], [[0.265, -0.064], [0.213, 0.025], [0.111, 0.098], [0.018, 0.134]], undefined, 'metal')
      s.torus(g, trim, [0, 0.497, 0], 0.265, 0.016, floor, 'trim')
      for (let i = 0; i < 8; i += 1) {
        const angle = i * Math.PI / 4
        const x = Math.cos(angle)
        const z = Math.sin(angle)
        s.tube(g, trim, [[0, 0.698, 0], [x * 0.139, 0.642, z * 0.139], [x * 0.268, 0.50, z * 0.268]], 0.011, 'trim')
        s.tube(g, plate, [[0, 0.573, 0], [x * 0.131, 0.566, z * 0.131], [x * 0.256, 0.499, z * 0.256]], 0.009, 'metal')
        s.facet(g, glow, [x * 0.266, 0.473, z * 0.266], [0.015, 0.036, 0.015], undefined, 'glow')
      }
      return [0, 0.68, 0.053]
  }
}

export const heroAttackProfiles: ReadonlyMap<HeroModelId, HeroAttack> = new Map(
  (Object.keys(looks) as HeroModelId[]).map(id => [id, looks[id][3]]),
)

type Stature = readonly [height: number, width: number, legs: number, torsoScale: number, shoulder: number, headScale: number]
const statures: Record<Body, Stature> = {
  human: [2.55, 1.00, 1.00, 1.00, 1.00, 1.03], elf: [2.72, 0.87, 1.12, 1.04, 0.93, 1.02],
  draenei: [2.69, 1.03, 1.11, 1.02, 1.06, 1.08], dwarf: [2.17, 1.16, 0.71, 1.04, 1.02, 1.15],
  gnome: [1.95, 0.92, 0.66, 0.83, 0.94, 1.26], goblin: [2.06, 0.97, 0.72, 0.87, 0.96, 1.23],
  orc: [2.67, 1.09, 0.94, 1.09, 1.10, 1.07], troll: [2.65, 0.90, 1.09, 1.11, 1.05, 1.06],
  tauren: [2.72, 1.14, 0.93, 1.14, 1.12, 1.08], boar: [2.60, 1.18, 0.78, 1.04, 1.10, 1.08],
  panda: [2.42, 1.28, 0.73, 1.15, 1.03, 1.18], murloc: [2.09, 1.00, 0.64, 0.84, 1.03, 1.26],
  naga: [2.65, 0.93, 1.00, 1.04, 1.07, 1.08], kobold: [2.16, 1.04, 0.72, 0.92, 0.94, 1.12],
  fox: [2.20, 0.97, 0.81, 0.96, 0.97, 1.13], undead: [2.65, 1.00, 1.06, 1.01, 0.98, 1.03],
  demon: [2.73, 1.03, 1.08, 1.13, 1.08, 1.07], ethereal: [2.67, 1.05, 1.04, 1.00, 0.98, 1.05],
  flame: [2.12, 1.09, 0.86, 0.86, 1.00, 1.17],
}

function usesArchetypeEquipment(gear: Equipment): gear is HeroModelId {
  return Object.hasOwn(looks, gear)
}

function officialHero(s: Sculpt, identity: HeroIdentity): void {
  const [body, cut, headdress, primary, [cloth, plate, trim, skin, hair, light], offhand, insignia] = identity
  const [height, girth, legs, torsoScale, shoulder, headScale] = statures[body]
  const [coat, width, headTurn] = looks[cut]
  const style: HeroStyle = { coat, width: width * girth, cloth, plate, trim, skin, hair, light }
  const hipHeight = body === 'naga' ? 0.83 : 0.79 * legs
  const hip = s.group(s.root, [0, hipHeight, 0])
  const torso = s.group(hip, [0, 0.302 * torsoScale, 0], [body === 'troll' || body === 'boar' ? 0.12 : 0, 0, 0])
  torso.scale.y = torsoScale
  const waist = style.width * 0.67
  const floating = body === 'ethereal' || body === 'flame'
  dressTorso(s, torso, cut, style)

  if (body === 'naga') {
    const tail = s.joint(hip, 'tail', [0, 0.014, 0])
    const path: readonly Point[] = [[0, 0, 0], [-0.039, -0.298, -0.029], [-0.13, -0.53, -0.22],
      [0.022, -0.62, -0.49], [0.348, -0.623, -0.48], [0.525, -0.578, -0.262], [0.601, -0.448, -0.11]]
    s.tube(tail, skin, path, [0.24, 0.235, 0.211, 0.175, 0.126, 0.076, 0.012], 'hide')
    s.tube(tail, plate, [[0, -0.052, -0.163], [-0.099, -0.32, -0.207], [-0.13, -0.473, -0.379],
      [0.022, -0.556, -0.609], [0.348, -0.527, -0.534], [0.525, -0.504, -0.288]], [0.043, 0.044, 0.052, 0.044, 0.037, 0.01], 'metal')
    for (let i = 1; i <= 4; i += 1) {
      const [x, y, z] = path[i]
      s.facet(tail, trim, [x, y + 0.016, z + 0.19 - i * 0.021], [0.112 - i * 0.014, 0.055, 0.031], [0, i * 0.22, -0.08], 'trim')
    }
    s.relief(tail, plate, [[-0.139, -0.067], [0.057, -0.013], [0.215, 0.212], [0.147, 0.314], [0.012, 0.096]],
      0.046, path[path.length - 1], [-0.05, -0.59, 0.18], 'hide')
  } else if (floating) {
    const tail = s.joint(hip, 'tail', [0, 0.02, 0])
    s.tube(tail, body === 'flame' ? light : cloth, [[0, 0.01, 0], [0.017, -0.236, -0.019], [-0.088, -0.391, -0.144],
      [0.062, -0.526, -0.272]], [waist * 0.83, waist * 0.74, waist * 0.49, 0.022], body === 'flame' ? 'glow' : 'cloth')
  } else {
    for (const side of sides) {
      const foot = s.joint(hip, 'leg', [side * waist * 0.59, -0.023, side * (body === 'orc' ? 0.073 : 0.033)],
        side, [-side * 0.072, side * 0.13, side * 0.105])
      foot.scale.y = legs
      dressLeg(s, foot, cut, style, side)
      if (body === 'tauren' || body === 'draenei' || body === 'boar') {
        for (const toe of sides) s.bevel(foot, hair, [side * 0.033 + toe * 0.057, -0.716, 0.251],
          [0.106, 0.103, 0.177], [0.10, toe * 0.083, 0], 'hide')
      }
    }
  }
  if (body === 'fox' || body === 'murloc') {
    const tail = s.joint(hip, 'tail', [0, -0.071, -0.173])
    s.tube(tail, skin, [[0, 0, 0], [0.11, -0.074, -0.20], [0.291, 0.056, -0.414], [0.326, 0.151, -0.52]],
      body === 'fox' ? [0.074, 0.146, 0.125, 0.036] : [0.073, 0.052, 0.032, 0.008], 'hide')
    if (body === 'fox') s.ellipsoid(tail, hair, [0.316, 0.107, -0.467], [0.093, 0.102, 0.111], [-0.42, 0.16, 0], 'hide')
  }

  for (const side of sides) {
    const arm = s.joint(torso, 'arm', [side * style.width * 0.86, 0.154, side * -0.022], side,
      [side === 1 && offhand ? -0.14 : -0.034, -side * 0.091, side * (shoulder - 0.84)])
    arm.scale.set(shoulder, 0.92 + (torsoScale - 0.85) * 0.31, shoulder)
    const hand = s.group(arm, [side * 0.133, -0.367, 0.267])
    dressArm(s, arm, hand, cut, style, side)
    const item = side === 1 ? primary : offhand
    if (item) {
      const long = item === 'glaive' || item === 'runeSword' || item === 'rifle' || item === 'cannon'
      const shared = usesArchetypeEquipment(item)
      const rotation = (shared ? toolRotation[item] : undefined) ?? [long ? -0.34 : -0.08, side * 0.13, side * (long ? -0.42 : -0.21)]
      const held = s.group(hand, [side * 0.022, -0.013, 0.048], rotation)
      const size = (side === -1 ? 0.75 : 1) * (height < 2.20 ? 0.89 : 1)
      held.scale.setScalar(size)
      const cast = shared ? equipment(s, held, item, style) : sculptGear(s, held, item, style)
      if (side === 1) s.socket(held, 'cast', cast)
    }
    const flap = s.joint(hip, 'crest', [side * waist * 0.62, 0.046, coat === 'robe' || coat === 'cloak' ? -0.207 : 0.198], side)
    flap.scale.y = (body === 'naga' ? 0.6 : legs) * (floating ? 0.82 : 1)
    dressHem(s, flap, cut, style, side)
  }
  if (insignia) sculptInsignia(s, torso, insignia, style)
  const head = s.joint(torso, 'head', [0, 0.476, 0.028], 0, [0.018, (headTurn - 1) * 0.35, -0.03])
  head.scale.setScalar(headScale)
  sculptIdentityHead(s, head, body, headdress, style)
  s.socket(head, 'portrait', [0, 0.113, 0.063])
  s.socket(torso, 'impact', [0, 0.113, 0.318])
}

const figures = new Map<string, Blueprint>(Object.entries(heroCreatures))
for (const [id, identity] of Object.entries(heroIdentities)) {
  if (figures.has(id)) throw new Error(`Two hero models use ${id}`)
  const [body] = identity
  figures.set(id, { height: statures[body][0], span: 2.40,
    motion: body === 'naga' ? 'slither' : body === 'ethereal' || body === 'flame' ? 'hover' : 'stride',
    lift: body === 'ethereal' || body === 'flame' ? 0.11 : 0,
    build: sculpt => officialHero(sculpt, identity) })
}

export function heroBlueprint(id: string): Blueprint | undefined {
  return figures.get(id)
}

export function heroModelSource(id: string): string | undefined {
  if (Object.hasOwn(heroIdentities, id)) return 'hero-identities'
  const creature = Object.hasOwn(heroCreatures, id) ? heroCreatures[id] : undefined
  if (creature) return Object.values(dragonSculpts).includes(creature.build) ? 'hero-dragons' : 'hero-creatures'
  return undefined
}

export function heroAttack(id: string): HeroAttack {
  const profile = heroAttackProfile(id)
  return profile ? looks[profile][3] : looks.towerGuard[3]
}
