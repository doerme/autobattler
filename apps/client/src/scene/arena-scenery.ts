import { Color, MathUtils, Mesh, MeshStandardMaterial } from 'three'
import type { Group } from 'three'
import { Sculpt } from './sculpt.ts'

const MERIDIAN_REST_YAW = -0.11
const ARCANE_INTENSITY = 1.18
const LANTERN_INTENSITY = 1.02
const BASALT = { dark: 0x242930, face: 0x353d46, worn: 0x4a5258 }
const BRONZE = { dark: 0x5c4230, patina: 0x59634e, face: 0x8e643f, edge: 0xc29760 }

function roundLantern(sculpt: Sculpt): void {
  const lantern = sculpt.group(sculpt.root, [-7.94, 0, 3.14], [0, -0.20, 0])
  sculpt.bevel(lantern, BASALT.dark, [0.065, 0.055, -0.065], [0.73, 0.16, 0.58])
  sculpt.bevel(lantern, BRONZE.dark, [0.05, 0.140, -0.05], [0.67, 0.048, 0.52], undefined, 'metal')
  sculpt.bevel(lantern, BASALT.face, [0, 0.224, 0], [0.55, 0.16, 0.46])

  // A bronze shield on the front of the basalt foot.
  sculpt.relief(lantern, BRONZE.face, [
    [-0.10, 0.051], [0.10, 0.051], [0.079, -0.018], [0, -0.067], [-0.079, -0.018],
  ], 0.028, [0, 0.225, 0.225], undefined, 'metal')
  sculpt.bevel(lantern, BRONZE.edge, [0, 0.234, 0.251], [0.066, 0.066, 0.019], [0, 0, Math.PI / 4], 'metal')

  sculpt.lathe(lantern, BRONZE.face, [0, 0.337, 0], [
    [0, -0.033], [0.233, -0.033], [0.283, -0.005], [0.283, 0.026], [0.225, 0.055], [0, 0.055],
  ], undefined, 'metal')
  for (const x of [-1, 1]) {
    for (const z of [-1, 1]) {
      sculpt.bevel(lantern, BRONZE.face, [x * 0.137, 0.514, z * 0.137], [0.046, 0.352, 0.046],
        [-z * 0.12, 0, x * 0.12], 'metal')
    }
  }
  sculpt.facet(lantern, 0xffd397, [0, 0.533, 0], [0.124, 0.172, 0.119], [0, 0.24, 0], 'trim')

  sculpt.lathe(lantern, BRONZE.edge, [0, 0.671, 0], [
    [0, -0.017], [0.263, -0.017], [0.296, 0.006], [0.287, 0.033], [0, 0.033],
  ], undefined, 'metal')
  sculpt.lathe(lantern, BRONZE.patina, [0, 0.705, 0], [
    [0, -0.010], [0.270, -0.010], [0.228, 0.038], [0.164, 0.070], [0.096, 0.102], [0, 0.102],
  ], undefined, 'metal')
  sculpt.bevel(lantern, BRONZE.face, [0, 0.802, 0], [0.11, 0.036, 0.105], undefined, 'metal')
  sculpt.torus(lantern, BRONZE.edge, [0, 0.854, 0], 0.057, 0.014, undefined, 'metal')
}

function hippedLantern(sculpt: Sculpt): void {
  const lantern = sculpt.group(sculpt.root, [8.16, 0, 3.20], [0, 0.32, 0])
  // Step the foot inward from the overhanging eaves to follow the deck chamfer.
  sculpt.bevel(lantern, BASALT.dark, [-0.17, 0.053, -0.17], [0.65, 0.152, 0.55])
  sculpt.bevel(lantern, BRONZE.face, [-0.14, 0.141, -0.14], [0.58, 0.050, 0.51], undefined, 'metal')
  sculpt.bevel(lantern, BASALT.worn, [-0.09, 0.257, -0.09], [0.44, 0.196, 0.44])
  sculpt.bevel(lantern, BRONZE.dark, [-0.045, 0.374, -0.045], [0.47, 0.064, 0.46], undefined, 'metal')

  // The dark backplate frames the light between the two splayed front posts.
  sculpt.bevel(lantern, BASALT.face, [0, 0.559, -0.132], [0.316, 0.364, 0.124])
  for (const x of [-1, 1]) {
    sculpt.bevel(lantern, BRONZE.edge, [x * 0.145, 0.563, 0.143], [0.054, 0.365, 0.053],
      [-0.09, 0, x * 0.13], 'metal')
    sculpt.bevel(lantern, BRONZE.face, [x * 0.169 - 0.09, 0.264, 0.132], [0.062, 0.063, 0.024], undefined, 'metal')
  }
  sculpt.facet(lantern, 0xffcb83, [0, 0.562, 0.013], [0.139, 0.178, 0.127], [0, 0.38, -0.09], 'trim')

  const eave = 0.238
  const crown = 0.068
  const rise = 0.152
  const halfSlope = Math.hypot(rise, eave - crown) / 2
  const pitch = -Math.atan2(eave - crown, rise)
  const panel = [[-eave, -halfSlope], [eave, -halfSlope], [crown, halfSlope], [-crown, halfSlope]] as const
  sculpt.bevel(lantern, BRONZE.edge, [0, 0.733, 0.025], [0.494, 0.056, 0.494], undefined, 'metal')
  for (let side = 0; side < 4; side += 1) {
    const roofSide = sculpt.group(lantern, [0, 0.760, 0.025], [0, side * Math.PI / 2, 0])
    sculpt.relief(roofSide, BRONZE.face, panel, 0.018, [0, rise / 2, (eave + crown) / 2], [pitch, 0, 0], 'metal')
  }
  sculpt.bevel(lantern, BRONZE.face, [0, 0.911, 0.025], [0.151, 0.031, 0.151], undefined, 'metal')
  sculpt.facet(lantern, BRONZE.edge, [0, 0.948, 0.025], [0.061, 0.066, 0.061], undefined, 'metal')
}

function archStone(sculpt: Sculpt, gate: Group, start: number, end: number, tint: number): void {
  const middle = (start + end) / 2
  const outline = [
    ...[start, middle, end].map(angle => [0.474 * Math.cos(angle), 0.505 * Math.sin(angle)] as const),
    ...[end, middle, start].map(angle => [0.257 * Math.cos(angle), 0.332 * Math.sin(angle)] as const),
  ]
  sculpt.relief(gate, tint, outline, 0.239, [0, 0.650, -0.025])
}

function ruinedGate(sculpt: Sculpt): void {
  const gate = sculpt.group(sculpt.root, [-8.07, 0, -3.26], [0, -0.06, 0])
  sculpt.relief(gate, BASALT.dark, [
    [-0.380, 0.260], [-0.375, 0.193], [0.075, -0.270], [0.427, -0.246], [0.438, 0.235],
  ], 0.141, [0, 0.056, 0], [Math.PI / 2, 0, 0])
  sculpt.bevel(gate, BASALT.face, [-0.025, 0.143, -0.011], [0.90, 0.089, 0.45])

  for (const side of [-1, 1]) {
    const x = side * 0.356
    sculpt.bevel(gate, BASALT.worn, [x, 0.221, -0.025], [0.266, 0.080, 0.317])
    sculpt.bevel(gate, BASALT.face, [x, 0.408, -0.025], [0.224, 0.320, 0.265])
    sculpt.bevel(gate, BRONZE.dark, [x, 0.577, -0.025], [0.254, 0.052, 0.291], undefined, 'metal')
    sculpt.bevel(gate, BASALT.worn, [x, 0.627, -0.025], [0.273, 0.070, 0.308])
  }

  // The missing keystone and inner shoulder keep the taller stone toward the edge.
  archStone(sculpt, gate, 1.15, 1.59, BASALT.worn)
  archStone(sculpt, gate, 1.65, 2.09, 0x3e4850)
  archStone(sculpt, gate, 2.15, 2.60, BASALT.face)
  archStone(sculpt, gate, 2.66, 3.14, 0x414950)
  archStone(sculpt, gate, 0.01, 0.43, 0x3c454b)

  sculpt.relief(gate, BRONZE.face, [
    [-0.057, 0.069], [0.057, 0.069], [0.057, -0.019], [0, -0.075], [-0.057, -0.019],
  ], 0.024, [-0.356, 0.447, 0.110], undefined, 'metal')
  sculpt.relief(gate, 0xa3bdd0, [
    [0, 0.048], [0.025, 0], [0, -0.048], [-0.025, 0],
  ], 0.013, [-0.356, 0.446, 0.138], undefined, 'glow')
  sculpt.bevel(gate, 0x414951, [0.123, 0.233, 0.165], [0.206, 0.117, 0.144], [0.16, -0.47, 0.22])
  sculpt.bevel(gate, BASALT.worn, [-0.086, 0.172, 0.208], [0.126, 0.063, 0.097], [0.04, 0.39, -0.17])
}

function armillary(sculpt: Sculpt): Group {
  const pedestal = sculpt.group(sculpt.root, [8.02, 0, -3.17], [0, Math.PI / 8, 0])
  const centerY = 0.610
  sculpt.lathe(pedestal, BASALT.dark, [-0.12, 0, 0.049], [
    [0, -0.024], [0.344, -0.024], [0.391, 0.023], [0.391, 0.064], [0.331, 0.109], [0, 0.109],
  ])
  sculpt.lathe(pedestal, BASALT.face, [-0.063, 0, 0.027], [
    [0, 0.094], [0.315, 0.094], [0.335, 0.119], [0.290, 0.181], [0, 0.181],
  ])
  sculpt.lathe(pedestal, BRONZE.face, [0, 0, 0], [
    [0, 0.169], [0.255, 0.169], [0.287, 0.196], [0.251, 0.221], [0, 0.221],
  ], undefined, 'metal')
  sculpt.lathe(pedestal, BRONZE.patina, [0, 0, 0], [
    [0, 0.209], [0.157, 0.209], [0.166, 0.245], [0.098, 0.271],
    [0.078, 0.310], [0.166, 0.344], [0.181, 0.375], [0.137, 0.389], [0, 0.389],
  ], undefined, 'metal')
  for (let i = 0; i < 4; i += 1) {
    const bearing = i * Math.PI / 2
    sculpt.bevel(pedestal, BRONZE.edge, [Math.sin(bearing) * 0.222, 0.220, Math.cos(bearing) * 0.222],
      [0.054, 0.026, 0.085], [0, bearing, 0], 'metal')
  }
  sculpt.torus(pedestal, BRONZE.face, [0, centerY, 0], 0.329, 0.030, [-0.55, 0.09, 0.18], 'metal')

  const meridian = sculpt.joint(pedestal, 'orbit', [0, centerY, 0])
  meridian.name = 'Armillary meridian'
  sculpt.torus(meridian, BRONZE.edge, [0, 0, 0], 0.252, 0.022, [0.81, 0.72, -0.40], 'metal')
  sculpt.facet(meridian, 0xaad8ec, [0, 0, 0], [0.114, 0.176, 0.106], [0.17, 0.39, -0.22], 'glow')
  return meridian
}

export function createArenaScenery(): {
  group: Group
  setTheme(accent: number): void
  update(seconds: number, energy: number, reduced: boolean): void
} {
  const sculpt = new Sculpt()
  roundLantern(sculpt)
  hippedLantern(sculpt)
  ruinedGate(sculpt)
  const meridian = armillary(sculpt)

  const lantern = new MeshStandardMaterial({
    color: 0xc37438, vertexColors: true, flatShading: true, roughness: 0.46,
  })
  const arcane = new MeshStandardMaterial({
    vertexColors: true, flatShading: true, metalness: 0.18, roughness: 0.36,
  })
  const group = sculpt.bake({
    matte: new MeshStandardMaterial({ vertexColors: true, metalness: 0.08, roughness: 0.87 }),
    metal: new MeshStandardMaterial({ vertexColors: true, metalness: 0.55, roughness: 0.48 }),
    trim: lantern,
    glow: arcane,
  })
  group.name = 'Arena scenery'
  group.traverse(object => {
    if (object instanceof Mesh) object.raycast = () => {}
  })

  const amber = new Color(0xfa9a49)
  const theme = new Color()

  function setTheme(accent: number): void {
    theme.setHex(accent)
    arcane.color.setHex(0x35414b).lerp(theme, 0.62)
    arcane.emissive.copy(theme)
    lantern.emissive.copy(amber).lerp(theme, 0.16)
  }

  function update(seconds: number, energy: number, reduced: boolean): void {
    if (reduced) {
      meridian.rotation.y = MERIDIAN_REST_YAW
      arcane.emissiveIntensity = ARCANE_INTENSITY
      lantern.emissiveIntensity = LANTERN_INTENSITY
      return
    }
    const charge = MathUtils.clamp(energy, 0, 1)
    meridian.rotation.y = MERIDIAN_REST_YAW + Math.sin(seconds * 0.41) * 0.21
    arcane.emissiveIntensity = ARCANE_INTENSITY + 0.10 * Math.sin(seconds * 0.92) + charge * 0.28
    lantern.emissiveIntensity = LANTERN_INTENSITY + 0.06 * Math.sin(seconds * 1.21) + charge * 0.16
  }

  setTheme(0x66c0c8)
  update(0, 0, true)
  return { group, setTheme, update }
}
