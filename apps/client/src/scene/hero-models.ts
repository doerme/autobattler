import type { Group } from 'three'
import { heroArchetype } from './hero-archetypes.ts'
import { sculptHeroHead } from './hero-heads.ts'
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
type Palette = readonly [cloth: number, plate: number, trim: number, skin: number, hair: number]
type Look = readonly [coat: HeroStyle['coat'], width: number, height: number, headTurn: number, palette: Palette, gearColor: number, attack: HeroAttack]

function attack(mark: AttackMark, ink: string, light: string, arc: number, lift: number, cross: number, twist: number): HeroAttack {
  return { mark, ink, light, arc, lift, cross, twist }
}

const looks = {
  forgeForeman: ['plate', 0.56, 2.65, 1.12, [0x623127, 0x3d393d, 0xcf8450, 0xb57558, 0x51312a], 0xff733b, attack('crack', '#fa5025', '#ffd28b', 0.06, 0.86, -0.52, 0.22)],
  mossTracker: ['cloak', 0.36, 2.75, 0.72, [0x335f37, 0x424d31, 0x9eaf57, 0xb5896b, 0x6c4427], 0xc6f877, attack('arrow', '#7fc64b', '#eaff9a', 0.22, 0.32, 0.48, -0.27)],
  shoalDispatcher: ['tunic', 0.40, 2.55, 1.14, [0x137f83, 0x315c6d, 0xd4b76a, 0x72b494, 0x205c6d], 0x72f3ec, attack('tide', '#179cde', '#b4fdfb', 0.37, 0.49, 0.23, 0.30)],
  ashBinder: ['robe', 0.40, 2.70, 0.86, [0x542e56, 0x362535, 0xc48a75, 0x9c606e, 0x311e31], 0xf77e96, attack('chain', '#d14679', '#ffbea7', 0.18, 0.18, 0.86, 0.41)],
  starSmith: ['robe', 0.42, 2.73, 0.86, [0x3a427d, 0x445772, 0xdcab58, 0x9c6a4d, 0x5b493a], 0x9fedff, attack('star', '#70a7ff', '#fff6c2', 0.62, 0.78, 0.17, -0.18)],
  towerGuard: ['plate', 0.51, 2.55, 1.03, [0x3d5277, 0xc1bdac, 0xbc9b68, 0xa56e50, 0x4e3e33], 0xb3dcff, attack('shield', '#659ad9', '#ebfaff', 0.02, -0.06, 0.24, -0.28)],
  shieldWeaver: ['cloak', 0.36, 2.66, 0.74, [0x695587, 0x344b6b, 0x9aaede, 0xcea184, 0x54495f], 0xb1caff, attack('weave', '#a082ed', '#e9e7ff', 0.42, 0.57, -0.41, -0.37)],
  warehouseBroker: ['tunic', 0.46, 2.49, 1.04, [0x965943, 0x5d493b, 0xd5a65a, 0x9c6650, 0x4c3126], 0xf4ba69, attack('crate', '#ce8744', '#ffe1a4', 0.48, 0.15, 0.16, 0.21)],
  fogGuide: ['cloak', 0.34, 2.73, 0.79, [0x41465b, 0x355057, 0x91ada2, 0x9c8c81, 0x465153], 0xcdf5dc, attack('raven', '#7b9cb2', '#ddfee5', 0.60, 0.30, -0.82, 0.35)],
  copperAppraiser: ['tunic', 0.53, 2.58, 1.11, [0x345967, 0x765544, 0xd59757, 0x98644c, 0x513731], 0xffbb74, attack('weight', '#ca8251', '#ffe0a4', 0.54, 0.22, 0.99, -0.54)],
  alleyKeeper: ['robe', 0.47, 2.54, 1.17, [0x713e47, 0x3c435e, 0xcd9d64, 0xad7459, 0x4d292c], 0xf5ba92, attack('gate', '#bd6468', '#ffe0b8', 0.12, 0.22, -0.38, 0.16)],
  wellProspector: ['plate', 0.43, 2.58, 1.02, [0x574638, 0x4c6067, 0xac8564, 0xa37658, 0x624837], 0x71e5ff, attack('crystal', '#28bddc', '#c8fcff', 0.78, 0.72, -0.67, 0.43)],
  stoneMayor: ['plate', 0.64, 2.73, 1.29, [0x57534f, 0x6a716d, 0xbaa875, 0x998e76, 0x5d625c], 0xecce8b, attack('rock', '#a98c6c', '#ffe4ac', 0.29, 0.92, 0.33, -0.44)],
  emberAccountant: ['robe', 0.35, 2.62, 0.74, [0x6b3638, 0x482e34, 0xbb704c, 0xd09672, 0x63373a], 0xffa254, attack('spear', '#fb6d28', '#ffe093', 0.20, 0.51, 0.72, 0.19)],
  bellOverseer: ['tunic', 0.53, 2.68, 1.00, [0x47585e, 0x6b4d3c, 0xd09b59, 0xbca080, 0x77533a], 0xebd790, attack('bell', '#d5aa52', '#fff2b3', 0.04, 0.24, -0.57, -0.32)],
  greenApprentice: ['tunic', 0.34, 2.42, 0.81, [0x4b6662, 0x4f4939, 0xc2996d, 0xc78c6e, 0x7f412a], 0x9bf784, attack('crucible', '#55db65', '#dcff9b', 0.70, 0.87, 0.52, 0.34)],
  granaryClerk: ['tunic', 0.42, 2.51, 0.88, [0x807343, 0x464d35, 0xd5ab57, 0xb98a61, 0x664131], 0xf4df87, attack('sickle', '#edac39', '#fff1a2', 0.45, 0.31, -0.92, 0.53)],
  frostPainter: ['cloak', 0.34, 2.74, 0.77, [0x577599, 0x8aa4bd, 0xb9dee6, 0xc6b5c0, 0xe0e6ee], 0xaaffff, attack('frost', '#68c9f4', '#e6fcff', 0.38, 0.35, 0.95, -0.24)],
  rampartWarden: ['plate', 0.59, 2.57, 1.02, [0x65464b, 0x565364, 0xb79a79, 0xa77f66, 0x58413c], 0xe9c18a, attack('pillar', '#b79a92', '#ffe9c6', 0.00, 0.96, -0.21, 0.12)],
  dragonScribe: ['robe', 0.38, 2.73, 0.85, [0x4b4568, 0x41404a, 0xb49878, 0x8e7d75, 0x493641], 0xcba8ff, attack('dragon', '#9b63df', '#e9d1ff', 0.83, 0.52, -0.47, -0.43)],
  duskTamer: ['cloak', 0.45, 2.68, 0.84, [0x51456f, 0x44535e, 0xb3b39c, 0xa97d70, 0x51577d], 0xbefcef, attack('spirit', '#64cbbf', '#e8fff5', 0.54, 0.64, 0.38, 0.32)],
  sparkSalvager: ['tunic', 0.47, 2.50, 1.18, [0x53424c, 0x433537, 0xbe744e, 0x876456, 0x574141], 0xff9257, attack('coal', '#fa612e', '#ffdf9c', 0.61, 0.59, -0.86, -0.45)],
  twinRingSmith: ['plate', 0.56, 2.56, 0.99, [0x474365, 0x59727b, 0xd2a774, 0x9f775f, 0x3b313a], 0xc2efff, attack('rings', '#68c5cc', '#ffe2a9', 0.28, 0.38, 0.83, 0.46)],
  rainMerchant: ['cloak', 0.37, 2.60, 0.78, [0x406474, 0x314968, 0x9fafb1, 0xbf907f, 0x543c46], 0x92e9ff, attack('rain', '#43add6', '#d8f9ff', 0.49, 0.99, 0.55, -0.22)],
} satisfies Record<string, Look>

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

function sculpture(s: Sculpt, id: HeroModelId, look: Look) {
  const [coat, width, , headTurn, [cloth, plate, trim, skin, hair], light] = look
  const style: HeroStyle = { coat, width, cloth, plate, trim, skin, hair, light }
  const hip = s.group(s.root, [0, 0.81, 0])
  const torso = s.group(hip, [0, 0.31, 0])
  const waist = width * 0.66
  dressTorso(s, torso, id, style)

  for (const side of sides) {
    const leg = s.joint(hip, 'leg', [side * waist * 0.59, -0.03, 0], side, [0, 0, side * 0.11])
    dressLeg(s, leg, id, style, side)

    const arm = s.joint(torso, 'arm', [side * width * 0.86, 0.15, 0], side, [0, 0, side * 0.12])
    const hand = s.group(arm, [side * 0.133, -0.367, 0.267])
    dressArm(s, arm, hand, id, style, side)
    if (side === 1) {
      const gear = s.group(hand, [0.013, -0.017, 0.042], toolRotation[id] ?? [-0.15, 0.17, -0.16])
      if (id === 'wellProspector') gear.scale.y = 0.94
      s.socket(gear, 'cast', equipment(s, gear, id, style))
    }

    const hanging = coat === 'robe' || coat === 'cloak'
    const flap = s.joint(hip, 'crest', [side * waist * 0.62, 0.058, hanging ? -0.185 : 0.195], side)
    dressHem(s, flap, id, style, side)
  }
  if (id === 'warehouseBroker') crate(s, s.group(torso, [0, 0.03, -0.301], [0, Math.PI, 0.14]), trim, light)
  const head = s.joint(torso, 'head', [0, 0.475, 0.026], 0, [0, (headTurn - 1) * 0.30, 0])
  sculptHeroHead(s, head, id, style)
  s.socket(torso, 'impact', [0, 0.142, id === 'rampartWarden' ? 0.39 : 0.288])
}

const modelIds = Object.keys(looks) as HeroModelId[]
export const heroBlueprints = new Map<HeroModelId, Blueprint & { attack: HeroAttack }>(modelIds.map(id => {
  const look = looks[id]
  return [id, { height: look[2], span: 2.34, motion: 'stride', build: sculpt => sculpture(sculpt, id, look), attack: look[6] }]
}))

export function heroBlueprint(id: string) {
  const model = heroArchetype(id)
  return model && heroBlueprints.get(model)
}

export function heroAttack(id: string): HeroAttack {
  return heroBlueprint(id)?.attack ?? looks.towerGuard[6]
}
