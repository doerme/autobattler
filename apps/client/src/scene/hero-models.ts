import type { HeroId } from '@autobattler/content'
import type { Group } from 'three'
import { CharacterLibrary } from './characters.ts'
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
type Headpiece = 'mask' | 'antlers' | 'fin' | 'horns' | 'crown' | 'visor' | 'hood' | 'hat'
type Coat = 'plate' | 'robe' | 'tunic' | 'cloak'
type Palette = readonly [cloth: number, plate: number, trim: number, skin: number, hair: number]
type Look = readonly [head: Headpiece, coat: Coat, shoulder: number, height: number, jaw: number, palette: Palette, gearColor: number, attack: HeroAttack]

function attack(mark: AttackMark, ink: string, light: string, arc: number, lift: number, cross: number, twist: number): HeroAttack {
  return { mark, ink, light, arc, lift, cross, twist }
}

const looks = {
  forgeForeman: ['mask', 'plate', 0.56, 2.65, 1.12, [0x623127, 0x3d393d, 0xcf8450, 0xb57558, 0x51312a], 0xff733b, attack('crack', '#fa5025', '#ffd28b', 0.06, 0.86, -0.52, 0.22)],
  mossTracker: ['antlers', 'cloak', 0.36, 2.75, 0.72, [0x335f37, 0x424d31, 0x9eaf57, 0xb5896b, 0x6c4427], 0xc6f877, attack('arrow', '#7fc64b', '#eaff9a', 0.22, 0.32, 0.48, -0.27)],
  shoalDispatcher: ['fin', 'tunic', 0.40, 2.55, 1.14, [0x137f83, 0x315c6d, 0xd4b76a, 0x72b494, 0x205c6d], 0x72f3ec, attack('tide', '#179cde', '#b4fdfb', 0.37, 0.49, 0.23, 0.30)],
  ashBinder: ['horns', 'robe', 0.40, 2.70, 0.86, [0x542e56, 0x362535, 0xc48a75, 0x9c606e, 0x311e31], 0xf77e96, attack('chain', '#d14679', '#ffbea7', 0.18, 0.18, 0.86, 0.41)],
  starSmith: ['crown', 'robe', 0.42, 2.73, 0.86, [0x3a427d, 0x445772, 0xdcab58, 0x9c6a4d, 0x5b493a], 0x9fedff, attack('star', '#70a7ff', '#fff6c2', 0.62, 0.78, 0.17, -0.18)],
  towerGuard: ['visor', 'plate', 0.51, 2.55, 1.03, [0x415780, 0xe1e0cb, 0xc9a36d, 0xa56e50, 0x4e3e33], 0xb3dcff, attack('shield', '#659ad9', '#ebfaff', 0.02, -0.06, 0.24, -0.28)],
  shieldWeaver: ['hood', 'cloak', 0.36, 2.66, 0.74, [0x695587, 0x344b6b, 0x9aaede, 0xcea184, 0x54495f], 0xb1caff, attack('weave', '#a082ed', '#e9e7ff', 0.42, 0.57, -0.41, -0.37)],
  warehouseBroker: ['hat', 'tunic', 0.46, 2.49, 1.04, [0x965943, 0x5d493b, 0xd5a65a, 0x9c6650, 0x4c3126], 0xf4ba69, attack('crate', '#ce8744', '#ffe1a4', 0.48, 0.15, 0.16, 0.21)],
  fogGuide: ['hood', 'cloak', 0.34, 2.73, 0.79, [0x41465b, 0x355057, 0x91ada2, 0x9c8c81, 0x465153], 0xcdf5dc, attack('raven', '#7b9cb2', '#ddfee5', 0.60, 0.30, -0.82, 0.35)],
  copperAppraiser: ['hat', 'tunic', 0.53, 2.58, 1.11, [0x345967, 0x765544, 0xd59757, 0x98644c, 0x513731], 0xffbb74, attack('weight', '#ca8251', '#ffe0a4', 0.54, 0.22, 0.99, -0.54)],
  alleyKeeper: ['crown', 'robe', 0.47, 2.54, 1.17, [0x713e47, 0x3c435e, 0xcd9d64, 0xad7459, 0x4d292c], 0xf5ba92, attack('gate', '#bd6468', '#ffe0b8', 0.12, 0.22, -0.38, 0.16)],
  wellProspector: ['hat', 'plate', 0.43, 2.58, 1.02, [0x574638, 0x4c6067, 0xac8564, 0xa37658, 0x624837], 0x71e5ff, attack('crystal', '#28bddc', '#c8fcff', 0.78, 0.72, -0.67, 0.43)],
  stoneMayor: ['visor', 'plate', 0.64, 2.73, 1.29, [0x57534f, 0x6a716d, 0xbaa875, 0x998e76, 0x5d625c], 0xecce8b, attack('rock', '#a98c6c', '#ffe4ac', 0.29, 0.92, 0.33, -0.44)],
  emberAccountant: ['hood', 'robe', 0.35, 2.62, 0.74, [0x6b3638, 0x482e34, 0xbb704c, 0xd09672, 0x63373a], 0xffa254, attack('spear', '#fb6d28', '#ffe093', 0.20, 0.51, 0.72, 0.19)],
  bellOverseer: ['crown', 'tunic', 0.53, 2.68, 1.00, [0x47585e, 0x6b4d3c, 0xd09b59, 0xbca080, 0x77533a], 0xebd790, attack('bell', '#d5aa52', '#fff2b3', 0.04, 0.24, -0.57, -0.32)],
  greenApprentice: ['hat', 'tunic', 0.34, 2.42, 0.81, [0x4b6662, 0x4f4939, 0xc2996d, 0xc78c6e, 0x7f412a], 0x9bf784, attack('crucible', '#55db65', '#dcff9b', 0.70, 0.87, 0.52, 0.34)],
  granaryClerk: ['crown', 'tunic', 0.42, 2.51, 0.88, [0x807343, 0x464d35, 0xd5ab57, 0xb98a61, 0x664131], 0xf4df87, attack('sickle', '#edac39', '#fff1a2', 0.45, 0.31, -0.92, 0.53)],
  frostPainter: ['fin', 'cloak', 0.34, 2.74, 0.77, [0x577599, 0x8aa4bd, 0xb9dee6, 0xc6b5c0, 0xe0e6ee], 0xaaffff, attack('frost', '#68c9f4', '#e6fcff', 0.38, 0.35, 0.95, -0.24)],
  rampartWarden: ['visor', 'plate', 0.59, 2.57, 1.02, [0x65464b, 0x565364, 0xb79a79, 0xa77f66, 0x58413c], 0xe9c18a, attack('pillar', '#b79a92', '#ffe9c6', 0.00, 0.96, -0.21, 0.12)],
  dragonScribe: ['horns', 'robe', 0.38, 2.73, 0.85, [0x4b4568, 0x41404a, 0xb49878, 0x8e7d75, 0x493641], 0xcba8ff, attack('dragon', '#9b63df', '#e9d1ff', 0.83, 0.52, -0.47, -0.43)],
  duskTamer: ['antlers', 'cloak', 0.45, 2.68, 0.84, [0x51456f, 0x44535e, 0xb3b39c, 0xa97d70, 0x51577d], 0xbefcef, attack('spirit', '#64cbbf', '#e8fff5', 0.54, 0.64, 0.38, 0.32)],
  sparkSalvager: ['mask', 'tunic', 0.47, 2.50, 1.18, [0x53424c, 0x433537, 0xbe744e, 0x876456, 0x574141], 0xff9257, attack('coal', '#fa612e', '#ffdf9c', 0.61, 0.59, -0.86, -0.45)],
  twinRingSmith: ['visor', 'plate', 0.56, 2.56, 0.99, [0x474365, 0x59727b, 0xd2a774, 0x9f775f, 0x3b313a], 0xc2efff, attack('rings', '#68c5cc', '#ffe2a9', 0.28, 0.38, 0.83, 0.46)],
  rainMerchant: ['hat', 'cloak', 0.37, 2.60, 0.78, [0x406474, 0x314968, 0x9fafb1, 0xbf907f, 0x543c46], 0x92e9ff, attack('rain', '#43add6', '#d8f9ff', 0.49, 0.99, 0.55, -0.22)],
} satisfies Record<HeroId, Look>

const sides = [-1, 1] as const
const floor: Point = [Math.PI / 2, 0, 0]
const hide = 0x493637
const teeth = 0xe9d4ad
const diamond = [[0, 0.12], [0.07, 0], [0, -0.1], [-0.07, 0]] as const

function face(s: Sculpt, head: Group, look: Look) {
  const [helm, , , , jaw, [, plate, trim, skin, hair], glow] = look
  s.ellipsoid(head, skin, [0, 0, 0], [0.225, 0.26, 0.179])
  s.ellipsoid(head, skin, [0, -0.097, 0.059], [0.163 * jaw, 0.145, 0.16])
  s.ellipsoid(head, skin, [0, -0.015, 0.173], [0.064 * jaw, 0.066, 0.075], [0.13, 0, 0])
  s.ellipsoid(head, hair, [0, -0.105, 0.205], [0.105 * jaw, 0.031, 0.025])
  for (const side of sides) {
    const x = side * 0.099
    s.ellipsoid(head, skin, [side * 0.21, 0, 0.007], [0.048, 0.076 + (1 - jaw) * 0.11, 0.046], [0, 0, -side * 0.27])
    s.ellipsoid(head, skin, [x * 1.26, -0.069, 0.124], [0.077, 0.075, 0.068])
    s.ellipsoid(head, hair, [x, 0.072, 0.15], [0.075, 0.029, 0.027], [0, 0, -side * (0.12 + jaw * 0.10)])
    s.ellipsoid(head, 0x2d242a, [x, 0.035, 0.162], [0.057, 0.028, 0.038])
    s.ellipsoid(head, teeth, [x, 0.037, 0.188], [0.044, 0.018, 0.015])
    s.ellipsoid(head, 0x272632, [x - side * 0.007, 0.037, 0.2], [0.016, 0.018, 0.009])
    s.tube(head, hair, [[side * 0.15, 0.13, 0.07], [side * 0.188, 0.041, 0.092], [side * 0.151, -0.105, 0.109]],
      [0.065, 0.051, 0.018])
    if (jaw > 1) s.tube(head, hair, [[x * 0.31, -0.11, 0.203], [x * 1.05, -0.127, 0.204], [x * 1.45, -0.17, 0.137]], [0.027, 0.035, 0.011])
  }
  const cap = s.group(head, [0, 0.132, -0.022])
  s.ellipsoid(cap, plate, [0, 0.017, 0], [0.243, 0.131, 0.197], undefined, 'metal')
  s.ellipsoid(cap, trim, [0, -0.048, 0.01], [0.245, 0.028, 0.20], undefined, 'trim')
  switch (helm) {
    case 'antlers':
    case 'horns':
      for (const side of sides) {
        const root: Point = [side * 0.17, 0.07, 0]
        const branch: Point = [side * 0.31, 0.21, -0.055]
        s.tube(cap, teeth, [root, branch, [side * 0.31, 0.34, -0.12]], [0.08, 0.046, 0.011], 'trim')
        if (helm === 'antlers') s.tube(cap, trim, [branch, [side * 0.38, 0.32, -0.016], [side * 0.43, 0.36, 0.014]], [0.038, 0.026, 0.009])
        else s.ellipsoid(cap, plate, root, [0.096, 0.062, 0.085], undefined, 'metal')
      }
      break
    case 'fin':
      for (let index = -2; index <= 2; index += 1) {
        const part = s.group(cap, [index * 0.082, 0.08, -0.035], [0.3, 0, -index * 0.18])
        s.relief(part, trim, [[-0.054, 0], [0.04, 0], [0.065, 0.19 - Math.abs(index) * 0.031], [-0.018, 0.145]], 0.028, [0, 0, 0], undefined, 'trim')
        s.facet(part, glow, [0.01, 0.08, 0.019], [0.026, 0.07, 0.019], undefined, 'glow')
      }
      break
    case 'crown':
      for (let index = -2; index <= 2; index += 1) {
        s.facet(cap, trim, [index * 0.08, 0.077, 0.14 - Math.abs(index) * 0.018], [0.049, 0.135 - Math.abs(index) * 0.027, 0.036], undefined, 'trim')
      }
      s.facet(cap, glow, [0, 0.066, 0.187], [0.034, 0.043, 0.022], undefined, 'glow')
      break
    case 'mask':
    case 'visor':
      s.relief(head, plate, [[-0.182, 0.04], [0.182, 0.04], [0.16, -0.131], [0, -0.18], [-0.16, -0.131]], 0.052, [0, 0, 0.202], undefined, 'metal')
      for (const side of sides) {
        s.bevel(head, trim, [side * 0.155, -0.052, 0.232], [0.045, 0.145, 0.026], [0, 0, side * 0.23], 'trim')
        s.bevel(head, glow, [side * 0.068, -0.045, 0.235], [0.098, helm === 'mask' ? 0.027 : 0.012, 0.02], [0, 0, side * 0.11], 'glow')
      }
      if (helm === 'mask') s.bevel(head, trim, [0, -0.117, 0.232], [0.111, 0.042, 0.025], undefined, 'trim')
      break
    case 'hood':
      s.ellipsoid(head, plate, [0, 0.016, -0.066], [0.252, 0.278, 0.175])
      for (const side of sides) s.tube(head, trim, [[0, 0.22, 0.13], [side * 0.179, 0.145, 0.156], [side * 0.203, -0.04, 0.141], [side * 0.115, -0.221, 0.064]], [0.023, 0.042, 0.042, 0.027], 'trim')
      break
    case 'hat':
      s.ellipsoid(cap, plate, [0, -0.014, 0.059], [0.327, 0.044, 0.272], [0.08, 0, jaw - 1], 'metal')
      s.facet(cap, trim, [0, 0.026, 0.187], [0.061, 0.046, 0.029], undefined, 'trim')
      break
  }
}

function shaft(s: Sculpt, g: Group, trim: number, bottom = -0.38, top = 0.61, width = 0.043) {
  s.tube(g, hide, [[0, bottom, 0], [0, 0.06, 0], [0, top, 0]], [width, width * 1.1, width])
  for (const y of [bottom + 0.065, -0.06, 0.125, top - 0.058]) {
    s.disc(g, trim, [0, y, 0], [width * 1.29, width * 1.29, 0.057], undefined, 'trim')
  }
}

function book(s: Sculpt, g: Group, plate: number, trim: number, glow: number) {
  s.bevel(g, hide, [0, 0.265, 0], [0.33, 0.39, 0.14], [0, 0, 0.15])
  s.bevel(g, teeth, [0.03, 0.265, 0.012], [0.275, 0.325, 0.142], [0, 0, 0.15])
  s.bevel(g, plate, [0.01, 0.275, 0.094], [0.33, 0.38, 0.043], [0, 0, 0.15], 'metal')
  s.relief(g, trim, diamond, 0.017, [0.018, 0.278, 0.123], [0, 0, 0.15], 'trim')
  s.facet(g, glow, [0.018, 0.276, 0.141], [0.039, 0.064, 0.034], undefined, 'glow')
}

function lantern(s: Sculpt, g: Group, plate: number, trim: number, glow: number) {
  s.torus(g, trim, [0, 0.13, 0], 0.084, 0.023, undefined, 'trim')
  s.facet(g, glow, [0, 0.36, 0], [0.137, 0.179, 0.137], undefined, 'glow')
  for (const side of sides) {
    for (const depth of sides) s.tube(g, plate, [[side * 0.092, 0.197, depth * 0.092], [side * 0.128, 0.342, depth * 0.126], [side * 0.082, 0.51, depth * 0.082]], [0.019, 0.018, 0.021], 'metal')
  }
  for (const y of [0.197, 0.518]) s.disc(g, trim, [0, y, 0], [0.142, 0.127, 0.062], undefined, 'trim')
}

function crate(s: Sculpt, g: Group, trim: number, glow: number) {
  s.bevel(g, 0x805434, [0, 0, 0], [0.34, 0.32, 0.24])
  for (const y of [-0.104, 0, 0.104]) s.bevel(g, 0xa77346, [0, y, 0.121], [0.328, 0.085, 0.022])
  for (const side of sides) {
    s.bevel(g, trim, [side * 0.132, 0, 0.136], [0.045, 0.313, 0.031], undefined, 'metal')
    s.facet(g, glow, [side * 0.134, 0.109, 0.154], [0.017, 0.018, 0.012], undefined, 'trim')
  }
  s.relief(g, glow, diamond, 0.017, [0, -0.008, 0.14])
}

function equipment(s: Sculpt, g: Group, id: HeroId, look: Look): Point {
  const [, , , , , [, plate, trim], glow] = look
  switch (id) {
    case 'forgeForeman':
    case 'stoneMayor':
    case 'rampartWarden': {
      shaft(s, g, trim, -0.34, 0.53, 0.049)
      const stone = id === 'stoneMayor'
      const width = stone ? 0.55 : 0.46
      s.bevel(g, plate, [0, 0.53, 0], [width, stone ? 0.29 : 0.23, 0.25], undefined, 'metal')
      for (const side of sides) {
        s.bevel(g, trim, [side * width * 0.39, 0.53, 0], [0.074, 0.26, 0.268], undefined, 'trim')
        s.facet(g, glow, [side * 0.112, 0.535, 0.142], [0.078, 0.034, 0.024], [0, 0, side * 0.33], stone ? 'trim' : 'glow')
      }
      if (id === 'rampartWarden') {
        s.bevel(g, trim, [0, 0.70, 0], [0.08, 0.38, 0.069])
        s.relief(g, 0x93445b, [[-0.03, 0.19], [0.29, 0.16], [0.22, -0.035], [0, -0.09]], 0.022, [0, 0.72, 0.015])
      }
      return [0.16, 0.53, 0.11]
    }
    case 'mossTracker':
      s.tube(g, trim, [[0.112, -0.51, 0.03], [-0.08, -0.33, 0.018], [-0.135, 0.07, 0], [-0.07, 0.46, 0.022], [0.13, 0.65, 0.049]], [0.029, 0.064, 0.071, 0.052, 0.022])
      s.tube(g, teeth, [[0.112, -0.51, 0.03], [0.17, 0.03, 0.01], [0.13, 0.65, 0.049]], 0.009)
      for (const y of [-0.27, 0.25, 0.43]) s.facet(g, glow, [-0.125, y, 0.042], [0.091, 0.047, 0.032], [0, 0, 0.5], 'glow')
      return [0.04, 0.15, 0.165]
    case 'shoalDispatcher':
      shaft(s, g, trim, -0.53, 0.66)
      for (const side of [-1, 0, 1]) {
        s.tube(g, trim, [[0, 0.54, 0], [side * 0.15, 0.66, 0], [side * 0.18, 0.89 - Math.abs(side) * 0.10, 0.01]], [0.041, 0.037, 0.014], 'metal')
        s.facet(g, glow, [side * 0.18, 0.88 - Math.abs(side) * 0.10, 0.015], [0.041, 0.071, 0.036], undefined, 'glow')
      }
      return [0, 0.86, 0.013]
    case 'ashBinder':
    case 'fogGuide':
      lantern(s, g, plate, trim, glow)
      if (id === 'ashBinder') for (let i = 0; i < 5; i += 1) s.torus(g, trim, [i * 0.036, -i * 0.085, 0], 0.052, 0.012, [i % 2 * 1.4, 0, -0.38], 'metal')
      return [0, 0.39, 0.111]
    case 'starSmith':
      shaft(s, g, trim, -0.38, 0.43)
      for (const tilt of [-0.73, 0, 0.73]) s.torus(g, trim, [0, 0.55, 0], 0.181, 0.024, [tilt * 1.42, tilt, tilt], 'trim')
      s.facet(g, glow, [0, 0.55, 0], [0.089, 0.101, 0.09], undefined, 'glow')
      return [0, 0.55, 0.04]
    case 'towerGuard':
      s.relief(g, trim, [[-0.25, 0.43], [0.25, 0.43], [0.22, -0.18], [0, -0.32], [-0.22, -0.18]], 0.09, [0, 0, 0.066], undefined, 'trim')
      s.relief(g, plate, [[-0.196, 0.374], [0.196, 0.374], [0.163, -0.143], [0, -0.249], [-0.163, -0.143]], 0.048, [0, 0, 0.122], undefined, 'metal')
      for (const x of [-0.083, 0, 0.083]) s.bevel(g, glow, [x, 0.075 + (x === 0 ? 0.048 : 0), 0.158], [0.042, 0.17, 0.02], undefined, 'trim')
      return [0, 0.11, 0.174]
    case 'shieldWeaver':
    case 'twinRingSmith':
      for (const side of sides) {
        s.torus(g, trim, [side * 0.096, 0.34, 0], 0.15, 0.034, [0.35, side * 0.46, side * 0.20], 'trim')
        s.torus(g, glow, [side * 0.096, 0.34, 0.011], 0.127, 0.011, [0.35, side * 0.46, side * 0.20], 'glow')
      }
      s.bevel(g, plate, [0, 0.076, 0], [0.158, 0.32, 0.142], [0, 0, -0.24], 'metal')
      if (id === 'shieldWeaver') for (const z of [-0.058, 0, 0.058]) s.tube(g, glow, [[-0.12, 0.32, z], [0, 0.26, z * 0.3], [0.12, 0.36, z]], 0.008, 'glow')
      return [0, 0.35, 0.087]
    case 'warehouseBroker':
      s.bevel(g, trim, [0, 0.17, 0.06], [0.18, 0.22, 0.28], undefined, 'metal')
      s.disc(g, plate, [0, 0.18, 0.23], [0.105, 0.085, 0.27], floor, 'metal')
      s.torus(g, glow, [0, 0.18, 0.37], 0.078, 0.022, undefined, 'glow')
      crate(s, s.group(g, [0, 0.371, 0.012], [0, 0.09, 0.06]), trim, glow)
      return [0, 0.179, 0.375]
    case 'copperAppraiser':
    case 'granaryClerk':
      shaft(s, g, trim, -0.28, 0.48)
      s.tube(g, trim, [[-0.28, 0.43, 0], [0, 0.51, 0], [0.28, 0.43, 0]], [0.037, 0.052, 0.037], 'trim')
      for (const side of sides) {
        s.tube(g, teeth, [[side * 0.27, 0.44, 0], [side * 0.31, 0.255, 0.03]], 0.013)
        s.disc(g, glow, [side * 0.31, 0.237, 0.03], [0.102, 0.061, 0.038], undefined, 'metal')
      }
      if (id === 'granaryClerk') for (let i = 0; i < 5; i += 1) s.facet(g, glow, [0.31 + Math.cos(i * 2.4) * 0.05, 0.29, Math.sin(i * 2.4) * 0.06 + 0.03], [0.025, 0.064, 0.019], [0, 0, i * 0.25], 'trim')
      else s.bevel(g, plate, [0.31, 0.296, 0.03], [0.10, 0.117, 0.103], undefined, 'metal')
      return [0.31, 0.29, 0.06]
    case 'alleyKeeper':
      s.torus(g, trim, [0, 0.28, 0], 0.132, 0.027, undefined, 'trim')
      for (const side of [-1, 0, 1]) {
        const key = s.group(g, [side * 0.079, 0.213, side * 0.034], [0, side * 0.42, side * 0.30])
        s.torus(key, trim, [0, 0.005, 0], 0.045, 0.013, undefined, 'metal')
        s.bevel(key, trim, [0, -0.155, 0], [0.044, 0.234, 0.032], undefined, 'trim')
        s.bevel(key, glow, [0.034, -0.24, 0], [0.071, 0.041, 0.029], undefined, 'trim')
      }
      return [0, 0.18, 0.109]
    case 'wellProspector':
      shaft(s, g, trim, -0.38, 0.63)
      s.relief(g, plate, [[-0.275, 0.033], [-0.074, 0.138], [0.15, 0.098], [0.255, -0.072], [0.088, -0.013], [-0.107, -0.021]], 0.064, [0, 0.61, 0], undefined, 'metal')
      for (const side of sides) s.facet(g, glow, [side * 0.117, 0.671, 0.046], [0.063, 0.084, 0.063], [0, 0, side * 0.3], 'glow')
      return [0.155, 0.671, 0.076]
    case 'emberAccountant':
      book(s, g, plate, trim, glow)
      for (const x of [-0.09, 0, 0.09]) s.facet(g, glow, [x, 0.49 + 0.06 * (1 - Math.abs(x) * 10), 0.105], [0.035, 0.09, 0.03], [0, 0, x * 3], 'glow')
      return [0, 0.46, 0.124]
    case 'bellOverseer':
      shaft(s, g, trim, -0.35, 0.59, 0.059)
      s.bevel(g, plate, [0, 0.49, 0], [0.266, 0.116, 0.158], [0, 0, -0.27], 'metal')
      s.facet(g, glow, [0.134, 0.47, 0], [0.092, 0.086, 0.078], undefined, 'trim')
      return [0.148, 0.466, 0.06]
    case 'greenApprentice':
      for (const side of sides) s.tube(g, trim, [[side * 0.072, -0.16, 0], [side * 0.148, 0.17, 0], [side * 0.105, 0.405, 0]], [0.035, 0.042, 0.032], 'metal')
      s.lathe(g, plate, [0, 0.28, 0], [[0.056, -0.11], [0.115, -0.081], [0.151, 0.048], [0.143, 0.105]], undefined, 'metal')
      s.facet(g, glow, [0, 0.396, 0], [0.106, 0.139, 0.104], [0, 0, 0.26], 'glow')
      return [0, 0.43, 0.055]
    case 'frostPainter':
      shaft(s, g, trim, -0.43, 0.47, 0.033)
      for (const side of [-1, 0, 1]) s.facet(g, glow, [side * 0.066, 0.58 - Math.abs(side) * 0.055, 0], [0.053, 0.168 - Math.abs(side) * 0.069, 0.048], [0, 0, -side * 0.25], 'glow')
      return [0, 0.70, 0.025]
    case 'dragonScribe':
      shaft(s, g, teeth, -0.41, 0.43, 0.028)
      s.relief(g, trim, [[-0.05, 0.07], [0.19, 0.28], [0.13, 0.02], [0.24, 0.025], [0.04, -0.15]], 0.028, [0, 0.39, 0.031], undefined, 'trim')
      for (const x of [-0.12, 0.13]) s.disc(g, trim, [x, 0.13, 0.08], [0.036, 0.036, 0.274], [0, 0, 1.57], 'trim')
      s.bevel(g, teeth, [0.01, 0.13, 0.084], [0.316, 0.226, 0.025])
      s.facet(g, glow, [0.053, 0.477, 0.049], [0.036, 0.1, 0.026], [0, 0, -0.3], 'glow')
      return [0.08, 0.513, 0.061]
    case 'duskTamer':
      for (const side of sides) {
        const bell = s.group(g, [side * 0.123, 0.25 + side * 0.073, 0], [0, 0, side * 0.34])
        s.lathe(bell, trim, [0, 0, 0], [[0.106, -0.10], [0.086, -0.064], [0.069, 0.053], [0.029, 0.13]], undefined, 'metal')
        s.disc(bell, glow, [0, -0.09, 0], [0.085, 0.077, 0.027], undefined, 'glow')
        s.torus(bell, trim, [0, 0.154, 0], 0.05, 0.014, undefined, 'trim')
      }
      return [0.12, 0.30, 0.062]
    case 'sparkSalvager':
      shaft(s, g, trim, -0.41, 0.50, 0.039)
      s.tube(g, plate, [[0, 0.44, 0], [0.027, 0.655, 0], [0.188, 0.679, 0.03], [0.235, 0.55, 0.026], [0.16, 0.474, 0.021]], [0.042, 0.063, 0.054, 0.037, 0.013], 'metal')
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
        s.facet(g, glow, [x * 0.266, 0.473, z * 0.266], [0.015, 0.036, 0.015], undefined, 'glow')
      }
      return [0, 0.68, 0.053]
  }
}

function sculpture(s: Sculpt, id: HeroId, look: Look) {
  const [, coat, w, , jaw, [cloth, plate, trim, skin, hair], glow] = look
  const hip = s.group(s.root, [0, 0.81, 0])
  const torso = s.group(hip, [0, 0.31, 0])
  const waist = w * 0.66
  s.ellipsoid(torso, cloth, [0, 0, 0], [w * 0.86, 0.36, 0.246])
  s.ellipsoid(torso, plate, [0, 0.107, 0.091], [w * 0.81, 0.23, 0.203], undefined, coat === 'plate' ? 'metal' : 'matte')
  s.ellipsoid(torso, hide, [0, -0.245, 0], [waist * 1.13, 0.072, 0.263])
  s.bevel(torso, trim, [0, -0.246, 0.251], [0.148, 0.112, 0.048], undefined, 'trim')
  s.relief(torso, trim, [[-0.112, 0.079], [0.115, 0.079], [0.095, -0.086], [0, -0.152], [-0.093, -0.086]], 0.035, [0, 0.12, 0.294], undefined, 'trim')
  s.facet(torso, glow, [0, 0.105, 0.326], [0.059, 0.087, 0.027], [0, 0, (jaw - 1) * 0.9], 'glow')

  for (const side of sides) {
    const leg = s.joint(hip, 'leg', [side * waist * 0.59, -0.03, 0], side, [0, 0, side * 0.11])
    s.tube(leg, cloth, [[0, 0, 0], [side * 0.035, -0.31, 0.014], [side * 0.032, -0.63, 0.072]], [0.147, 0.134, 0.101])
    s.bevel(leg, plate, [0.036 * side, -0.547, 0.102], [0.224, 0.282, 0.181], [0, 0, 0.065 * side], 'metal')
    s.bevel(leg, hide, [0.042 * side, -0.696, 0.139], [0.26, 0.174, 0.366])
    s.bevel(leg, trim, [0.048 * side, -0.656, 0.256], [0.234, 0.082, 0.105], undefined, 'trim')
    s.facet(leg, trim, [side * 0.029, -0.317, 0.116], [0.102, 0.123, 0.06], undefined, 'metal')
    const arm = s.joint(torso, 'arm', [side * w * 0.86, 0.15, 0], side, [0, 0, side * 0.12])
    s.tube(arm, cloth, [[0, 0, 0], [side * 0.113, -0.233, 0.021], [side * 0.132, -0.359, 0.242]], [0.138, 0.113, 0.09])
    const pauldrons = coat === 'plate' ? 3 : coat === 'cloak' ? 2 : 1
    for (let i = 0; i < pauldrons; i += 1) {
      s.ellipsoid(arm, i === 1 ? trim : plate, [side * (0.052 + i * 0.041), 0.008 - i * 0.066, 0.02], [w * (0.36 - i * 0.036), 0.151 - i * 0.020, 0.174 - i * 0.012],
        [0, 0, -side * 0.28], i === 1 ? 'trim' : 'metal')
    }
    for (const z of [-0.085, 0.112]) s.facet(arm, trim, [side * 0.059, 0.09, z], [0.034, 0.036, 0.024], undefined, 'trim')
    s.tube(arm, plate, [[side * 0.117, -0.235, 0.09], [side * 0.13, -0.336, 0.213]], [0.122, 0.104], 'metal')
    s.tube(arm, trim, [[side * 0.13, -0.318, 0.192], [side * 0.132, -0.342, 0.224]], 0.108, 'trim')
    const hand = s.group(arm, [side * 0.133, -0.367, 0.267])
    s.ellipsoid(hand, skin, [0, 0, 0], [0.098, 0.103, 0.078])
    for (let i = 0; i < 4; i += 1) s.ellipsoid(hand, skin, [(i - 1.5) * 0.035, -0.03, 0.05], [0.023, 0.065 - Math.abs(i - 1.5) * 0.007, 0.045])
    if (side === 1) {
      const gear = s.group(hand, [0.013, -0.017, 0.042], [-0.15, 0.17, -0.16])
      s.socket(gear, 'cast', equipment(s, gear, id, look))
    } else {
      s.bevel(hand, hide, [-0.04, 0, 0], [0.093, 0.078, 0.084])
      if (coat !== 'plate') s.facet(hand, trim, [-0.058, 0.025, 0.04], [0.06, 0.089, 0.033], undefined, 'trim')
    }

    const hanging = coat === 'robe' || coat === 'cloak'
    const flap = s.joint(hip, 'crest', [side * waist * 0.62, 0.058, hanging ? -0.185 : 0.195], side)
    const hem = hanging ? -0.71 : coat === 'plate' ? -0.36 : -0.53
    s.relief(flap, cloth, [[-0.17, 0.074], [0.18, 0.074], [0.16 + (hanging ? 0.08 : 0), hem * 0.84], [-0.14, hem]], 0.045, [0, 0, 0], [0.09, side * 0.20, side * 0.07])
    s.tube(flap, trim, [[-0.132, 0.055, 0.033], [-0.126, hem * 0.86, 0.037], [0.119, hem * 0.79, 0.034]], 0.012, 'trim')
  }
  if (id === 'warehouseBroker') crate(s, s.group(torso, [0, 0.03, -0.269], [0, Math.PI, 0.14]), trim, glow)
  if (id === 'wellProspector') for (let i = 0; i < 4; i += 1) s.torus(torso, trim, [0.015, -0.075, -0.268 - i * 0.02], 0.147 + i * 0.012, 0.023, [0, 0, i * 0.6], 'trim')
  if (id === 'bellOverseer') {
    s.bevel(torso, plate, [0, 0.265, -0.29], [0.57, 0.099, 0.13], undefined, 'metal')
    for (const side of sides) s.lathe(torso, trim, [side * 0.218, 0.137, -0.302], [[0.136, -0.128], [0.115, -0.08], [0.081, 0.055], [0.043, 0.156]], undefined, 'trim')
  }
  if (id === 'duskTamer' || id === 'rampartWarden' || id === 'twinRingSmith') {
    for (const side of sides) {
      for (let i = 0; i < 4; i += 1) {
        const at: Point = [side * (w * 0.65 + i * 0.08), 0.31 - i * 0.037, -0.153]
        if (id === 'duskTamer') s.facet(torso, i % 2 ? glow : trim, at, [0.066, 0.174, 0.031], [0.4, 0, -side * (0.8 + i * 0.13)], 'trim')
        if (id === 'rampartWarden') s.bevel(torso, plate, at, [0.061, 0.147, 0.114], undefined, 'metal')
        if (id === 'twinRingSmith' && i <= 1) s.torus(torso, trim, at, 0.12, 0.029, [0.3, side * 0.52, 0], 'trim')
      }
    }
  }
  s.ellipsoid(torso, skin, [0, 0.28, 0.009], [0.108, 0.139, 0.116])
  s.disc(torso, trim, [0, 0.25, 0.022], [0.169, 0.206, 0.058], undefined, 'trim')
  const head = s.joint(torso, 'head', [0, 0.475, 0.026], 0, [0, (jaw - 1) * 0.30, 0])
  s.ellipsoid(head, hair, [0, 0.056, -0.054], [0.231, 0.237, 0.165])
  face(s, head, look)
  s.socket(torso, 'impact', [0, 0.142, 0.288])
}

const heroIds = Object.keys(looks) as HeroId[]
export const heroBlueprints = new Map<string, Blueprint>(heroIds.map(id => {
  const look = looks[id]
  return [id, { height: look[3], span: 2.34, motion: 'stride', build: sculpt => sculpture(sculpt, id, look) }]
}))

export const heroCharacters = new CharacterLibrary(heroBlueprints)

export function heroAttack(id: HeroId): HeroAttack {
  return looks[id][7]
}
