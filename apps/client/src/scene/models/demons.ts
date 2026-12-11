import { Color, Vector3 } from 'three'
import type { Group } from 'three'
import type { Blueprint, Finish, Point, Sculpt } from '../sculpt'

const sides = [-1, 1] as const
const bone = 0xe8cba6
const shadow = 0x211725
const quarterTurn = Math.PI / 2

type Flesh = { skin: number; ridge: number; eye: number }
type FaceShape = { width: number; muzzle: number; scowl: number; tusks?: boolean; jawWidth?: number }

function fiendEye(s: Sculpt, head: Group, flesh: Flesh, width: number, side: number, scowl: number): void {
  const eye = s.group(head, [side * width * 0.54, 0.052, 0.159], [-0.12, side * 0.37, side * scowl])
  const profile = [
    [-1, -0.013, -0.019, 0.011], [-0.51, 0.003, -0.021, 0.029], [0, 0.014, -0.018, 0.036],
    [0.53, 0.015, -0.009, 0.027], [1, 0.008, 0.003, 0.006],
  ]
  const point = (x: number, y: number, z: number): Point => [side * x * width * 0.32, y, z]
  s.ellipsoid(eye, shadow, [0, 0.001, 0.003], [width * 0.34, 0.03, 0.028])
  s.ribbon(eye, flesh.eye, [
    profile.map(([x, upper, , z]) => point(x, upper, z)),
    profile.map(([x, upper, lower, z]) => point(x, (upper + lower) * 0.5, z + 0.007 * (1 - Math.abs(x)))),
    profile.map(([x, , lower, z]) => point(x, lower, z)),
  ], 'glow', 0.005)
  s.ellipsoid(eye, shadow, point(-0.09, -0.003, 0.043), [width * 0.037, 0.015, 0.008], [0, 0, -side * scowl])
  s.ribbon(eye, flesh.ridge, [
    profile.map(([x, upper, , z]) => point(x * 1.24, upper + 0.053, z - 0.034)),
    profile.map(([x, upper, , z]) => point(x * 1.13, upper + 0.022, z + 0.019)),
    profile.map(([x, upper, , z]) => point(x, upper + 0.001, z + 0.009)),
  ], 'hide', 0.019)
  s.ribbon(eye, flesh.skin, [
    profile.map(([x, , lower, z]) => point(x, lower - 0.002, z + 0.005)),
    profile.map(([x, , lower, z]) => point(x * 1.09, lower - 0.012, z + 0.013)),
    profile.map(([x, , lower, z]) => point(x * 1.24, lower - 0.033, z - 0.015)),
  ], 'hide', 0.019)
}

function fiendHead(s: Sculpt, parent: Group, position: Point, flesh: Flesh, shape: FaceShape) {
  const { width, muzzle, scowl, tusks = false, jawWidth = tusks ? 1 : 0.89 } = shape
  const head = s.joint(parent, 'head', position)
  const jaw = s.joint(head, 'jaw', [0, -0.112, 0.01])
  s.ellipsoid(head, flesh.skin, [0, 0.035, -0.019], [width, 0.213, 0.181], undefined, 'hide')
  // The orbital plane stays close to the skull as the muzzle projects forward below it.
  const face = [
    [0.178, 0.67, [0.151, 0.142, 0.124, 0.083, -0.03], 0],
    [0.107, 0.88, [0.178, 0.174, 0.158, 0.135, -0.04], 0],
    [0.052, 0.95, [0.195, 0.183, 0.154, 0.124, -0.05], 0.13],
    [-0.012, 0.96, [0.227, 0.217, 0.184, 0.156, -0.03], 0.38],
    [-0.054, 0.89, [0.259, 0.253, 0.218, 0.160, -0.02], 0.72],
    [-0.088, 0.70, [0.267, 0.259, 0.225, 0.159, -0.02], 1],
    [-0.103, 0.61, [0.244, 0.239, 0.208, 0.156, -0.015], 0.82],
  ] as const
  const crossSection = [-1, -0.80, -0.54, -0.26, 0, 0.26, 0.54, 0.80, 1]
  s.ribbon(head, flesh.skin, face.map(([y, spread, depth, projection]) => crossSection.map((x, column): Point => [
    x * width * spread, y, depth[Math.abs(column - 4)] + (muzzle - 0.257) * projection * (1 - Math.abs(x)),
  ])), 'hide', 0.028)
  const nasalBridge = [
    [0.115, 0.15, -0.096, -0.077], [0.065, 0.16, -0.089, -0.051], [0.013, 0.225, -0.055, 0.005],
    [-0.028, 0.246, -0.024, 0.023], [-0.055, 0.163, -0.015, -0.005],
  ]
  s.ribbon(head, flesh.ridge, nasalBridge.map(([y, spread, edge, peak]) => [-1, -0.52, 0, 0.52, 1].map((x): Point => [
    x * width * spread, y, muzzle + edge + (peak - edge) * (1 - x * x),
  ])), 'hide', 0.023)
  s.ellipsoid(head, shadow, [0, -0.103, muzzle * 0.63], [width * 0.59, 0.032, muzzle * 0.38])
  const mandible = [
    [0.016, 0.67, [0.972, 0.972, 0.864, 0.59, -0.07]],
    [-0.012, 0.80, [1.04, 1.03, 0.96, 0.72, -0.07]],
    [-0.067, 0.75, [1.04, 1.02, 0.92, 0.67, -0.04]],
    [-0.118, 0.58, [0.91, 0.90, 0.82, 0.61, 0.02]],
    [-0.131, 0.36, [0.66, 0.64, 0.59, 0.49, 0.08]],
    [-0.123, 0.28, [0.24, 0.23, 0.22, 0.21, 0.10]],
  ] as const
  s.ellipsoid(jaw, flesh.ridge, [0, -0.054, muzzle * 0.32], [width * jawWidth * 0.73, 0.079, muzzle * 0.53], undefined, 'hide')
  s.ribbon(jaw, flesh.ridge, mandible.map(([y, spread, depth]) => crossSection.map((x, column): Point => [
    x * width * spread * jawWidth, y, muzzle * depth[Math.abs(column - 4)],
  ])), 'hide', 0.026)
  const lip = new Color(flesh.ridge).lerp(new Color(shadow), 0.30).getHex()
  s.ribbon(jaw, lip, [
    [[-1, 0.017, 0.72], [-0.52, 0.021, 0.95], [0, 0.016, 1.012], [0.52, 0.021, 0.95], [1, 0.017, 0.72]],
    [[-1, 0.002, 0.75], [-0.52, 0.004, 0.98], [0, 0.001, 1.043], [0.52, 0.004, 0.98], [1, 0.002, 0.75]],
    [[-1, -0.014, 0.748], [-0.52, -0.013, 0.98], [0, -0.017, 1.035], [0.52, -0.013, 0.98], [1, -0.014, 0.748]],
  ].map(row => row.map(([x, y, z]): Point => [x * width * jawWidth * 0.61, y, z * muzzle])), 'hide', 0.013)
  s.ellipsoid(jaw, shadow, [0, 0.018, muzzle * 0.59], [width * jawWidth * 0.62, 0.019, muzzle * 0.39])
  for (const side of sides) {
    fiendEye(s, head, flesh, width, side, scowl)
    s.ellipsoid(head, shadow, [side * width * 0.136, -0.043, muzzle + 0.007], [width * 0.067, 0.009, 0.012],
      [0.32, side * 0.46, side * 0.29])
    const x = side * width * jawWidth * 0.53
    s.tube(jaw, bone, [[x, -0.044, muzzle * 0.90], [x + side * 0.009, 0.004, muzzle * 0.98],
      [x + side * 0.013, tusks ? 0.054 : 0.025, muzzle * 1.025],
      [x + side * 0.004, tusks ? 0.106 : 0.044, muzzle * 1.045]],
    tusks ? [0.034, 0.029, 0.017, 0.003] : [0.021, 0.019, 0.013, 0.003])
  }
  return { head, jaw }
}

function impEars(s: Sculpt, head: Group, skin: number, inside: number, rootX: number, length: number) {
  for (const side of sides) {
    const ear = s.group(head, [side * rootX, 0.019, -0.012], [0, side * 0.42, side * 0.13])
    const fold = [[0, 0.105, -0.111, 0.029], [0.32, 0.091, -0.079, 0.028], [0.62, 0.102, -0.051, 0.035], [0.83, 0.118, 0.010, 0.019], [1, 0.125, 0.12, -0.012]]
    s.ribbon(ear, skin, fold.map(([reach, top, bottom, rim]) => [0, 0.5, 1].map((across): Point => [
      side * length * reach, top + (bottom - top) * across, rim - Math.sin(Math.PI * across) * 0.032 * (1 - reach),
    ])), 'hide', 0.052)
    s.ribbon(ear, inside, fold.slice(0, -1).map(([reach, top, bottom, rim]) => [0.23, 0.48, 0.79].map((across): Point => [
      side * length * (reach * 0.96 + 0.034), top + (bottom - top) * across, rim + 0.028 - Math.sin(Math.PI * across) * 0.031 * (1 - reach),
    ])), 'hide', 0.015)
  }
}

function horn(s: Sculpt, head: Group, color: number, path: readonly Point[], radii: readonly number[], finish?: Finish): void {
  s.tube(head, color, path, radii, finish)
  const root = new Vector3(...path[0])
  const delta = new Vector3(...path[1]).sub(root)
  const outward = new Vector3(0, -delta.z, delta.y).normalize()
  const across = delta.clone().cross(outward).normalize()
  const ridge = new Color(color).lerp(new Color(0x332538), 0.29).getHex()
  for (const along of [0.27, 0.54]) {
    const radius = radii[0] + (radii[1] - radii[0]) * along
    const rows = [along - 0.075, along + 0.075].map((t, row) => [-1.38, -0.75, 0, 0.75, 1.38].map((angle): Point => {
      const profile = radius * (row === 0 ? 1.00 : 0.94)
      const point = root.clone().addScaledVector(delta, t)
        .addScaledVector(outward, Math.cos(angle) * profile)
        .addScaledVector(across, Math.sin(angle) * profile)
      return [point.x, point.y, point.z]
    }))
    s.ribbon(head, ridge, rows, finish, radius * 0.38)
  }
}

function bentArm(s: Sculpt, side: number, shoulder: Point, elbow: Point, wrist: Point, skin: number, bulk: number) {
  const arm = s.joint(s.root, 'arm', shoulder, side)
  const forearm: Point = [elbow[0] * 0.57 + wrist[0] * 0.43, elbow[1] * 0.57 + wrist[1] * 0.43,
    elbow[2] * 0.57 + wrist[2] * 0.43]
  s.tube(arm, skin, [[0, 0, 0], elbow, forearm, wrist], [bulk, bulk * 0.72, bulk * 0.78, bulk * 0.55])
  const highlight = new Color(skin).lerp(new Color(0xb78b88), 0.13).getHex()
  const shoulderProfile = [[0.03, 0.54, 0.43], [0.27, 0.99, 0.92], [0.55, 0.78, 0.91], [0.85, 0.44, 0.77], [1, 0.14, 0.62]]
  const rows = shoulderProfile.map(([along, width, raise]) => [-1, -0.48, 0, 0.52, 1].map((x): Point => [
    elbow[0] * along + side * bulk * 0.13 + x * width * bulk,
    elbow[1] * along + side * x * bulk * 0.19,
    elbow[2] * along + bulk * (raise - Math.abs(x) * 0.49),
  ]))
  s.ribbon(arm, highlight, rows, 'matte', bulk * 0.27)
  return arm
}

function clawHand(s: Sculpt, parent: Group, skin: number, center: Point, scale: number, claws = bone) {
  const [x, y, z] = center
  s.ellipsoid(parent, skin, center, [scale * 0.9, scale * 0.77, scale * 0.98], [0.24, 0, 0])
  for (const digit of [-1, 0, 1]) {
    const end = x + digit * scale * 0.73
    const length = scale * (digit === 0 ? 1.62 : 1.38)
    const joint = z + length * 0.7
    s.tube(parent, skin, [[x + digit * scale * 0.46, y, z + scale * 0.49], [end, y - scale * 0.2, joint], [end, y - scale * 0.51, z + length]], [scale * 0.29, scale * 0.24, scale * 0.16])
    const points = [[-0.46, 1, 0.18], [-0.79, 1.06, 0.14], [-1.06, 1.01, 0.084], [-1.20, 0.94, 0.022]]
    s.ribbon(parent, claws, points.map(([drop, reach, width], row) => [-1, 0, 1].map((across): Point => [
      end + scale * (across * width - digit * row * 0.023), y + scale * drop, z + length * reach + (1 - Math.abs(across)) * width * scale * 0.5,
    ])), 'matte', scale * 0.115)
  }
}

function hoofLeg(s: Sculpt, side: number, position: Point, ankle: Point, skin: number, hoof: number, bulk: number) {
  const leg = s.joint(s.root, 'leg', position, side)
  const [x, y, z] = ankle
  const hock: Point = [x * 0.79, y * 0.56, z * 0.54 - 0.15]
  s.tube(leg, skin, [[0, 0, 0], hock, ankle], [bulk, bulk * 0.8, bulk * 0.56])
  s.ellipsoid(leg, skin, [hock[0] * 0.4, hock[1] * 0.52, hock[2] * 0.49], [bulk * 1.07, -y * 0.33, bulk * 1.13], [0.19, 0, side * 0.19])
  const coronet = new Color(hoof).lerp(new Color(skin), 0.37).getHex()
  for (const half of sides) {
    const toe = x + half * bulk * 0.42
    s.bevel(leg, hoof, [toe, y - 0.021, z + 0.056], [bulk * 0.76, 0.123, bulk * 1.57], [-0.14, half * 0.1, 0])
    const edge = z + 0.051 + bulk * 0.71
    s.ribbon(leg, coronet, [
      [[toe - bulk * 0.28, y + 0.036, edge - bulk * 0.14], [toe, y + 0.052, edge - bulk * 0.09], [toe + bulk * 0.28, y + 0.036, edge - bulk * 0.14]],
      [[toe - bulk * 0.31, y + 0.009, edge - bulk * 0.038], [toe, y + 0.023, edge + bulk * 0.09], [toe + bulk * 0.31, y + 0.009, edge - bulk * 0.038]],
    ], 'matte', 0.013)
  }
  return leg
}

function impFoot(s: Sculpt, side: number, position: Point, ankle: Point, skin: number, bulk: number) {
  const leg = s.joint(s.root, 'leg', position, side)
  const [x, y, z] = ankle
  s.tube(leg, skin, [[0, 0, 0], [x * 0.47, y * 0.57, z * 0.37 - 0.1], ankle], [bulk, bulk * 0.73, bulk * 0.5])
  s.ellipsoid(leg, skin, [x, y, z + 0.067], [bulk * 1.04, 0.073, bulk * 1.27])
  for (const digit of [-1, 0, 1]) {
    const toe = x + digit * bulk * 0.65
    const tip = z + bulk * (digit === 0 ? 1.43 : 1.28)
    s.tube(leg, skin, [[toe, y, z + 0.047], [toe, y - 0.019, tip]], [bulk * 0.36, bulk * 0.22])
    s.tube(leg, bone, [[toe, y - 0.016, tip], [toe, y - 0.039, tip + 0.053]], [bulk * 0.23, 0.004])
  }
  return leg
}

function spadeTail(s: Sculpt, position: Point, skin: number, tip: number, path: readonly Point[], radii: readonly number[], angle: Point) {
  const tail = s.joint(s.root, 'tail', position)
  s.tube(tail, skin, path, radii)
  const spade = s.group(tail, path[path.length - 1], angle)
  s.ribbon(spade, tip, [
    [[-0.071, -0.113, -0.005], [0, -0.070, 0.011], [0.071, -0.113, -0.005]],
    [[-0.109, -0.027, -0.006], [0, -0.027, 0.041], [0.109, -0.027, -0.006]],
    [[-0.065, 0.046, -0.001], [0, 0.061, 0.029], [0.065, 0.046, -0.001]],
    [[-0.005, 0.139, 0.004], [0, 0.142, 0.006], [0.005, 0.139, 0.004]],
  ], 'matte', 0.032)
}

function chain(s: Sculpt, parent: Group, color: number, centers: readonly Point[], radius: number, roll = 0) {
  for (let i = 0; i < centers.length; i++) {
    s.torus(parent, color, centers[i], radius, radius * 0.25, [0, i % 2 === 0 ? 0.22 : 1.38, roll], 'metal')
  }
}

function dreadlordWing(s: Sculpt, side: number, chitin: number): void {
  const wing = s.joint(s.root, 'wing', [side * 0.24, 1.33, -0.143], side, [0.69, side * 0.28, -side * 0.03])
  const wrist: Point = [side * 0.473, 0.512, 0.038]
  const fingers: readonly Point[] = [[side * 0.888, 0.466, -0.018], [side * 0.761, -0.325, -0.018], [side * 0.425, -0.47, -0.018], [side * 0.087, -0.502, -0.018]]
  const edges: readonly Point[] = [...fingers, [side * 0.018, -0.232, -0.026], [0, 0, -0.006]]
  const knuckles: readonly Point[] = [
    [side * 0.715, 0.521, 0.033], [side * 0.61, 0.075, 0.055], [side * 0.417, -0.021, 0.035],
    [side * 0.245, -0.038, 0.025], [side * 0.226, 0.068, 0.002], [side * 0.201, 0.273, 0.066],
  ]
  const ray = (index: number, t: number): Point => {
    const tip = edges[index]
    const knuckle = knuckles[index]
    const curve = 4 * t * (1 - t)
    return [
      wrist[0] + (tip[0] - wrist[0]) * t + (knuckle[0] - (wrist[0] + tip[0]) * 0.5) * curve,
      wrist[1] + (tip[1] - wrist[1]) * t + (knuckle[1] - (wrist[1] + tip[1]) * 0.5) * curve,
      wrist[2] + (tip[2] - wrist[2]) * t + (knuckle[2] - (wrist[2] + tip[2]) * 0.5) * curve,
    ]
  }
  const webColors = [0x8f5268, 0x9a596b, 0x78445f, 0x8d4f68, 0x68415c]
  for (const [panel, color] of webColors.entries()) {
    const scallop = [0.45, 0.20, 0.24, 0.085, 0.02][panel]
    const surface = (along: number, across: number, lift = 0): Point => {
      const arc = Math.sin(Math.PI * across)
      // Shorten the reach between the fingers while leaving both rib edges seated.
      const t = along - arc * scallop * along ** 2
      const a = ray(panel, t)
      const b = ray(panel + 1, t)
      return [a[0] + (b[0] - a[0]) * across, a[1] + (b[1] - a[1]) * across,
        a[2] + (b[2] - a[2]) * across - Math.sin(Math.PI * along * 0.85) * arc * 0.072 + lift]
    }
    const rows = [0.026, 0.21, 0.40, 0.60, 0.80, 1].map(along => [0, 0.26, 0.5, 0.74, 1].map(across => surface(along, across)))
    s.ribbon(wing, color, rows, 'hide', 0.026)
    if (panel < 3) {
      for (const [reach, arc, width] of [[0.81, 0.57, 0.043], [0.64, 0.74, 0.022]]) {
        const points = [[0.21, 0.06, width], [0.43, arc * 0.55, width * 0.79], [reach - 0.12, arc * 0.87, width * 0.54], [reach, arc, 0.008]]
        s.ribbon(wing, panel === 1 ? 0x75435b : 0xae7181, points.map(([along, across, spread]) => [
          surface(along, across - spread, 0.029), surface(along, across + spread, 0.029),
        ]), 'hide', 0.008)
      }
    }
  }
  s.tube(wing, chitin, [[0, 0, 0], knuckles[5], wrist], [0.115, 0.089, 0.056], 'hide')
  for (const [i, tip] of fingers.entries()) {
    s.tube(wing, chitin, [wrist, knuckles[i], tip], [0.047, 0.031, 0.005], 'hide')
  }
  s.tube(wing, bone, [wrist, [side * 0.472, 0.591, 0.043], [side * 0.556, 0.654, 0.026]], [0.056, 0.033, 0.004], 'hide')
}

export const demons: Record<string, Blueprint> = {
  // Nathrezim Overseer
  BGS_001: {
    height: 1.82, span: 1.9, motion: 'stride',
    build(s) {
      const { root } = s
      const flesh = { skin: 0x815b82, ridge: 0x554466, eye: 0xb4fa69 }
      const robe = 0x482539
      const clasp = 0xc99262
      const robeProfile = [
        [0.296, 0.285, 0.028], [0.313, 0.355, 0.042], [0.274, 0.553, 0.035], [0.236, 0.719, 0.027],
        [0.203, 0.913, 0.011], [0.246, 1.153, 0.018], [0.29, 1.354, 0.016], [0.212, 1.479, 0.005],
      ]
      const angles = Array.from({ length: 25 }, (_, index) => 2 * Math.PI * index / 24)
      const folds = robeProfile.map(([radius, y, gather]) => angles.map((angle): Point => {
        const fold = Math.cos(angle * 5 + y * 3) * 0.70 + Math.sin(angle * 8 - y * 4) * 0.30
        const spread = radius + fold * gather
        return [Math.sin(angle) * spread, y + gather * Math.cos(angle * 3 + 0.5) * 0.55,
          -0.017 + Math.cos(angle) * spread * 0.9]
      }))
      s.ribbon(root, robe, folds, 'cloth', 0.035)
      s.ribbon(root, 0x823d57, [
        [[-0.206, 1.237, 0.179], [-0.12, 1.18, 0.231], [-0.014, 1.102, 0.264], [0.121, 1.208, 0.222], [0.222, 1.252, 0.168]],
        [[-0.155, 1.041, 0.177], [-0.078, 1.023, 0.236], [0.012, 1.016, 0.259], [0.096, 1.046, 0.226], [0.171, 1.046, 0.159]],
        [[-0.126, 0.9, 0.178], [-0.064, 0.901, 0.227], [0.02, 0.904, 0.238], [0.09, 0.894, 0.214], [0.156, 0.899, 0.172]],
        [[-0.156, 0.686, 0.182], [-0.086, 0.651, 0.244], [0.013, 0.652, 0.276], [0.083, 0.668, 0.245], [0.142, 0.697, 0.185]],
        [[-0.055, 0.554, 0.215], [-0.033, 0.614, 0.266], [0.015, 0.582, 0.295], [0.067, 0.578, 0.251], [0.111, 0.629, 0.194]],
      ], 'cloth', 0.029)
      s.ellipsoid(root, flesh.skin, [0, 1.435, 0.007], [0.173, 0.236, 0.168])
      const belt = s.group(root, [0, 0.9, -0.004], [0.07, 0.02, -0.05])
      belt.scale.z = 0.88
      s.lathe(belt, 0x241e2d, [0, 0, 0], [[0.218, -0.059], [0.237, -0.046], [0.24, 0.043], [0.22, 0.052]])
      s.ribbon(belt, 0x241e2d, [
        [[-0.178, 0.054, 0.165], [-0.1, 0.067, 0.248], [0, 0.064, 0.293], [0.1, 0.052, 0.248], [0.178, 0.037, 0.165]],
        [[-0.18, -0.05, 0.166], [-0.1, -0.066, 0.248], [0, -0.051, 0.294], [0.1, -0.048, 0.247], [0.179, -0.05, 0.166]],
      ], 'matte', 0.026)
      s.relief(root, clasp, [[-0.077, 0.024], [-0.02, 0.073], [0.082, 0.017], [0.052, -0.046], [-0.012, -0.064]],
        0.041, [0, 0.901, 0.263], [0.03, 0.02, 0.09], 'trim')
      s.facet(root, 0x483046, [0.005, 0.907, 0.297], [0.04, 0.032, 0.012], [0, 0, 0.23], 'metal')
      const { head } = fiendHead(s, root, [0, 1.598, 0.086], flesh, { width: 0.213, muzzle: 0.257, scowl: 0.27, jawWidth: 0.79 })
      s.facet(head, 0xcdaa82, [0, 0.153, 0.168], [0.042, 0.105, 0.048], [-0.26, 0, 0], 'trim')
      for (const side of sides) {
        hoofLeg(s, side, [side * 0.154, 0.587, -0.009], [side * 0.074, -0.497, 0.09 + side * 0.103], flesh.skin, 0x362532, 0.114)
        horn(s, head, 0x433244, [[side * 0.124, 0.123, -0.063], [side * 0.258, 0.207, -0.14], [side * 0.286, 0.365, -0.127], [side * 0.236, 0.481, -0.028]], [0.08, 0.067, 0.034, 0.004])
        s.ribbon(root, 0x3b2939, [
          [[0.151, 1.373, -0.10], [0.248, 1.434, -0.154], [0.387, 1.532, -0.186]],
          [[0.164, 1.278, 0.108], [0.302, 1.423, 0.103], [0.452, 1.611, -0.15]],
          [[0.174, 1.176, 0.063], [0.286, 1.317, 0.18], [0.362, 1.403, 0.098]],
        ].map(row => row.map(([x, y, z]): Point => [side * x, y, z])), 'metal', 0.066)
        s.ribbon(root, 0x6f3d52, [
          [[0.178, 1.33, 0.11], [0.302, 1.468, 0.057], [0.432, 1.592, -0.135]],
          [[0.196, 1.268, 0.144], [0.291, 1.381, 0.158], [0.379, 1.497, 0.005]],
          [[0.201, 1.217, 0.114], [0.283, 1.32, 0.183], [0.351, 1.415, 0.108]],
        ].map(row => row.map(([x, y, z]): Point => [side * x, y, z])), 'metal', 0.038)
        s.tube(root, clasp, [[side * 0.174, 1.194, 0.064], [side * 0.283, 1.323, 0.197],
          [side * 0.367, 1.459, 0.09], [side * 0.455, 1.61, -0.156]], [0.017, 0.018, 0.013, 0.004], 'trim')
        s.disc(root, clasp, [side * 0.273, 1.366, 0.189], [0.019, 0.025, 0.023], [1.34, 0, side * 0.23], 'trim')
      }
      const lashHand = bentArm(s, 1, [0.286, 1.306, -0.013], [0.183, -0.204, 0.03], [0.283, -0.173, 0.23], flesh.skin, 0.13)
      s.ellipsoid(lashHand, robe, [0.22, -0.192, 0.149], [0.104, 0.108, 0.126], [0.51, 0, 0])
      s.ellipsoid(lashHand, flesh.ridge, [0.285, -0.171, 0.256], [0.09, 0.086, 0.083], [0.12, -0.19, 0.42])
      const handle = s.group(lashHand, [0.294, -0.173, 0.267], [-0.26, 0, -0.68])
      s.lathe(handle, 0x392336, [0, 0, 0], [[0.029, -0.127], [0.044, -0.099], [0.039, -0.063],
        [0.033, 0.055], [0.042, 0.108], [0.029, 0.128]])
      for (const y of [-0.111, 0.103]) s.disc(handle, clasp, [0, y, 0], [0.047, 0.045, 0.044], undefined, 'trim')
      for (const [x, y, z] of [[0.271, -0.199, 0.319], [0.292, -0.173, 0.323], [0.316, -0.146, 0.311]]) {
        s.tube(lashHand, flesh.ridge, [[x - 0.035, y + 0.025, z - 0.038], [x - 0.013, y + 0.018, z + 0.007],
          [x + 0.024, y - 0.013, z + 0.004]], [0.025, 0.024, 0.018])
      }
      s.tube(lashHand, 0xa85563, [[0.365, -0.082, 0.244], [0.586, -0.16, 0.114], [0.647, -0.411, -0.066],
        [0.543, -0.66, -0.238], [0.353, -0.669, -0.395], [0.321, -0.518, -0.492]], [0.041, 0.036, 0.03, 0.023, 0.015, 0.006])
      s.tube(lashHand, 0xcc786d, [[0.389, -0.073, 0.259], [0.589, -0.131, 0.134], [0.666, -0.391, -0.059],
        [0.569, -0.639, -0.234], [0.374, -0.655, -0.402]], [0.011, 0.012, 0.01, 0.007, 0.003])
      s.facet(lashHand, 0xbae86c, [0.324, -0.506, -0.504], [0.046, 0.08, 0.047], [-0.41, 0, 0], 'glow')
      const sealHand = bentArm(s, -1, [-0.286, 1.306, -0.013], [-0.159, -0.258, 0.088], [-0.239, -0.027, 0.266], flesh.skin, 0.129)
      clawHand(s, sealHand, flesh.ridge, [-0.246, 0.011, 0.285], 0.084)
      const seal = s.joint(sealHand, 'orbit', [-0.25, 0.21, 0.376], -1, [-0.63, 0, 0.4])
      s.torus(seal, 0xb4fa69, [0, 0, 0], 0.121, 0.016, undefined, 'glow')
      s.facet(seal, 0xd5ff82, [0, 0, 0.02], [0.052, 0.093, 0.051], undefined, 'glow')
    },
  },

  // Annihilan Battlemaster
  BGS_010: {
    height: 1.99, span: 2.22, motion: 'stride',
    build(s) {
      const { root } = s
      const flesh = { skin: 0x8f4844, ridge: 0xb6684c, eye: 0xffcc75 }
      const iron = 0x48414a
      const brass = 0xcc9252
      s.ellipsoid(root, flesh.skin, [0, 0.672, -0.312], [0.428, 0.393, 0.608], [0.1, 0, 0])
      s.ellipsoid(root, flesh.ridge, [0, 0.612, -0.186], [0.316, 0.296, 0.541])
      s.ellipsoid(root, flesh.skin, [0, 1.089, 0.269], [0.414, 0.483, 0.31], [0.27, 0, 0])
      s.ellipsoid(root, flesh.ridge, [0, 1.427, 0.295], [0.22, 0.24, 0.192])
      s.relief(root, iron, [[-0.351, 0.224], [0, 0.126], [0.351, 0.224], [0.26, -0.063], [0, -0.255], [-0.26, -0.063]], 0.134, [0, 1.163, 0.51], [-0.18, 0, 0], 'metal')
      s.tube(root, brass, [[-0.285, 1.395, 0.557], [-0.181, 1.284, 0.615], [0, 1.246, 0.62], [0.181, 1.284, 0.615], [0.285, 1.395, 0.557]], 0.035, 'trim')
      s.facet(root, 0xe18559, [0, 1.158, 0.614], [0.09, 0.108, 0.04], undefined, 'glow')
      const { head } = fiendHead(s, root, [0, 1.547, 0.333], flesh, { width: 0.275, muzzle: 0.29, scowl: 0.29, tusks: true })
      s.bevel(head, iron, [0, 0.154, -0.015], [0.45, 0.154, 0.302], [-0.18, 0, 0], 'metal')
      const plume = s.joint(head, 'crest', [0, 0.194, -0.043])
      s.relief(plume, 0xd15b43, [[-0.31, -0.081], [-0.36, 0.162], [-0.245, 0.268], [-0.09, 0.289], [0.043, 0.132], [0.045, 0]], 0.098, [0, 0, 0], [0, -quarterTurn, 0])
      for (const side of sides) {
        const fore = hoofLeg(s, side, [side * 0.301, 0.665, 0.224], [side * 0.097, -0.575, 0.186], flesh.skin, shadow, 0.157)
        s.bevel(fore, iron, [side * 0.06, -0.307, 0.092], [0.185, 0.231, 0.135], [-0.38, 0, 0], 'metal')
        hoofLeg(s, side, [side * 0.309, 0.641, -0.587], [side * 0.091, -0.551, -0.144], flesh.skin, shadow, 0.184)
        horn(s, head, bone, [[side * 0.194, 0.078, -0.066], [side * 0.375, 0.147, -0.104], [side * 0.447, 0.269, -0.143], [side * 0.425, 0.404, -0.127]], [0.104, 0.081, 0.049, 0.006])
        s.bevel(root, iron, [side * 0.394, 1.36, 0.222], [0.344, 0.208, 0.426], [0.1, 0, -side * 0.26], 'metal')
        s.facet(root, brass, [side * 0.45, 1.478, 0.224], [0.146, 0.114, 0.203], [-0.12, 0, -side * 0.37], 'trim')
        for (const z of [-0.155, -0.418, -0.656]) {
          s.relief(root, iron, [[-0.11, 0.103], [0.122, 0.07], [0.116, -0.108], [-0.088, -0.169]], 0.071, [side * 0.282, 0.914, z], [-0.91, 0, side * 0.52], 'metal')
        }
      }
      const left = bentArm(s, -1, [-0.393, 1.273, 0.234], [-0.192, -0.244, 0.066], [-0.206, -0.306, 0.323], flesh.skin, 0.145)
      clawHand(s, left, flesh.ridge, [-0.204, -0.281, 0.38], 0.143)
      s.bevel(left, iron, [-0.211, -0.283, 0.201], [0.239, 0.183, 0.235], [0.15, 0, 0.22], 'metal')
      const right = bentArm(s, 1, [0.389, 1.27, 0.235], [0.159, -0.282, 0.019], [0.232, -0.2, 0.218], flesh.skin, 0.151)
      s.ellipsoid(right, flesh.ridge, [0.242, -0.193, 0.247], [0.107, 0.12, 0.092])
      const glaive = s.group(right, [0.254, -0.194, 0.276], [-0.34, -0.24, -0.22])
      s.tube(glaive, 0x3b2939, [[0, -0.709, 0], [0, 0.008, 0], [0, 0.619, 0]], [0.038, 0.045, 0.043])
      s.lathe(glaive, brass, [0, 0.562, 0], [[0.045, -0.114], [0.071, -0.089], [0.063, -0.062],
        [0.055, 0.018], [0.079, 0.07], [0.063, 0.094], [0.043, 0.102]], undefined, 'trim')
      const bladeProfile = [
        [[-0.053, 0.519, 0.041], [0.016, 0.505, 0.08], [0.095, 0.479, 0.006]],
        [[-0.012, 0.62, 0.043], [0.068, 0.608, 0.076], [0.181, 0.58, 0.006]],
        [[0.033, 0.743, 0.047], [0.168, 0.718, 0.07], [0.294, 0.723, 0.006]],
        [[0.186, 0.873, 0.028], [0.255, 0.862, 0.051], [0.352, 0.859, 0.005]],
        [[0.362, 0.932, 0.006], [0.387, 0.94, 0.013], [0.398, 0.948, 0.002]],
      ]
      // Join the two bevels along the thick spine and let them meet at the cutting edge.
      s.ribbon(glaive, iron, bladeProfile.map(row => [
        ...row.toReversed().map(([x, y, z]): Point => [x, y, -z]),
        ...row.map(([x, y, z]): Point => [x, y, z]),
      ]), 'metal', 0.019)
      for (const side of sides) {
        s.ribbon(glaive, brass, bladeProfile.map(([, [x, y, z], [edgeX, edgeY, edgeZ]]): Point[] => [
          [x * 0.26 + edgeX * 0.74, y * 0.26 + edgeY * 0.74, (z * 0.26 + edgeZ * 0.74 + 0.005) * side],
          [edgeX, edgeY, (edgeZ + 0.003) * side],
        ]), 'trim', 0.013)
      }
      spadeTail(s, [0, 0.598, -0.774], flesh.skin, iron, [[0, 0, 0], [-0.165, -0.145, -0.164], [-0.367, -0.082, -0.227], [-0.489, 0.096, -0.166]], [0.162, 0.105, 0.06, 0.022], [0.35, 0.24, 0.44])
    },
  },

  // Imprisoner
  BGS_014: {
    height: 1.51, span: 1.39, motion: 'bound',
    build(s) {
      const { root } = s
      const flesh = { skin: 0xa74138, ridge: 0xd9654c, eye: 0xffd46e }
      const iron = 0x4f4a51
      const brass = 0xbd8c54
      s.ellipsoid(root, flesh.skin, [0, 0.799, -0.039], [0.244, 0.339, 0.217], [-0.13, 0, 0])
      s.ellipsoid(root, flesh.ridge, [0, 0.74, 0.102], [0.217, 0.231, 0.151])
      const { head } = fiendHead(s, root, [0.038, 1.203, 0.107], flesh, { width: 0.219, muzzle: 0.255, scowl: 0.13 })
      impEars(s, head, flesh.skin, 0xed8d68, 0.185, 0.195)
      for (const side of sides) {
        horn(s, head, bone, [[side * 0.116, 0.137, -0.023], [side * 0.171, 0.267, -0.073], [side * 0.149, 0.352, -0.127]], [0.069, 0.042, 0.004])
        impFoot(s, side, [side * 0.146, 0.561, -0.034], [side * 0.164, -0.465, 0.201 + side * 0.053], flesh.skin, 0.093)
        const arm = bentArm(s, side, [side * 0.217, 0.948, -0.019], [side * 0.178, -0.129, 0.081], [side * 0.166, 0.035, 0.306], flesh.skin, 0.102)
        s.torus(arm, brass, [side * 0.164, 0.005, 0.278], 0.077, 0.025, [-0.26, 0, 0], 'trim')
        clawHand(s, arm, flesh.ridge, [side * 0.16, 0.05, 0.329], 0.086)
        chain(s, arm, iron, [[side * 0.217, -0.024, 0.299], [side * 0.245, -0.118, 0.273], [side * 0.284, -0.217, 0.241]], 0.051)
      }
      s.torus(root, iron, [0, 0.296, -0.034], 0.45, 0.062, [quarterTurn, 0, 0], 'metal')
      s.torus(root, brass, [0, 0.357, -0.034], 0.454, 0.023, [quarterTurn, 0, 0], 'trim')
      s.torus(root, iron, [0, 1.494, -0.034], 0.434, 0.035, [quarterTurn, 0, 0], 'metal')
      s.disc(root, brass, [0, 1.746, -0.034], [0.089, 0.139, 0.076], undefined, 'trim')
      s.torus(root, iron, [0, 1.833, -0.034], 0.083, 0.023, [0, 0.26, 0], 'metal')
      // The wide opening stays visible between the two front ribs.
      for (const angle of [0.65, 1.36, 2.09, 2.78, 3.52, 4.25, 4.98, 5.62]) {
        const x = Math.sin(angle)
        const z = Math.cos(angle)
        s.tube(root, iron, [[x * 0.45, 0.296, z * 0.45 - 0.034], [x * 0.502, 0.838, z * 0.502 - 0.034], [x * 0.432, 1.491, z * 0.432 - 0.034], [x * 0.25, 1.657, z * 0.25 - 0.034], [x * 0.075, 1.738, z * 0.075 - 0.034]], [0.035, 0.038, 0.034, 0.028, 0.022], 'metal')
        s.facet(root, brass, [x * 0.47, 0.358, z * 0.47 - 0.034], [0.047, 0.042, 0.049], undefined, 'trim')
      }
      const lock = s.group(root, [0.371, 0.79, 0.35], [-0.23, 0.29, -0.18])
      s.torus(lock, iron, [0, 0.113, -0.023], 0.082, 0.024, undefined, 'metal')
      s.bevel(lock, brass, [0, -0.006, 0], [0.227, 0.203, 0.122], undefined, 'trim')
      s.ellipsoid(lock, shadow, [0, 0.023, 0.069], [0.038, 0.036, 0.01])
      s.bevel(lock, shadow, [0, -0.022, 0.069], [0.035, 0.062, 0.025])
      chain(s, root, iron, [[-0.349, 0.412, -0.299], [-0.438, 0.321, -0.317], [-0.485, 0.219, -0.342], [-0.542, 0.159, -0.374]], 0.063)
    },
  },

  // Imp Mama
  BGS_044: {
    height: 1.98, span: 2.01, lift: 0.15, motion: 'hover',
    build(s) {
      const { root } = s
      const flesh = { skin: 0x974257, ridge: 0xc07273, eye: 0xffc875 }
      const cloth = 0x542a50
      const brass = 0xd4916b
      const flame = 0xff9a54
      s.lathe(root, cloth, [0, 0, -0.129], [[0.17, 0.08], [0.398, 0.198], [0.574, 0.364], [0.594, 0.565],
        [0.512, 0.799], [0.448, 1.037], [0.419, 1.243], [0.349, 1.433], [0.235, 1.55]], undefined, 'cloth')
      s.ellipsoid(root, flesh.skin, [0, 1.13, 0.087], [0.437, 0.421, 0.334], [0.08, 0, 0])
      s.relief(root, 0x844265, [[-0.38, 0.195], [0, 0.018], [0.38, 0.195], [0.273, -0.291], [0.144, -0.614],
        [0, -0.433], [-0.207, -0.616], [-0.302, -0.238]], 0.109, [0, 0.856, 0.39], [0.18, 0, 0], 'cloth')
      s.ellipsoid(root, 0x392137, [0, 0.966, 0.4], [0.394, 0.302, 0.179], [-0.3, 0, 0])
      s.tube(root, brass, [[-0.385, 1.087, 0.415], [-0.309, 0.846, 0.491], [0, 0.741, 0.557], [0.309, 0.846, 0.491], [0.385, 1.087, 0.415]], [0.02, 0.047, 0.06, 0.047, 0.02], 'trim')
      const { head } = fiendHead(s, root, [0, 1.598, 0.132], flesh, { width: 0.242, muzzle: 0.243, scowl: 0.23 })
      s.facet(head, flame, [0, 0.184, 0.183], [0.041, 0.089, 0.043], [-0.22, 0, 0], 'glow')
      for (const side of sides) {
        horn(s, head, bone, [[side * 0.141, 0.103, -0.068], [side * 0.291, 0.245, -0.134], [side * 0.413, 0.408, -0.195], [side * 0.395, 0.561, -0.15]], [0.115, 0.084, 0.043, 0.005])
        s.torus(head, brass, [side * 0.242, -0.073, 0.068], 0.061, 0.018, [-0.15, side * 0.53, 0], 'trim')
        s.relief(root, 0x804264, [[0, -0.196], [side * 0.293, -0.093], [side * 0.384, 0.216], [side * 0.21, 0.162], [side * 0.067, 0.042]], 0.09, [side * 0.323, 1.314, 0.037], [0.25, side * 0.28, side * 0.08])
        const arm = bentArm(s, side, [side * 0.357, 1.289, 0.05], [side * 0.261, -0.289, 0.059], [side * 0.264, -0.427, 0.329], flesh.skin, 0.147)
        s.torus(arm, brass, [side * 0.271, -0.404, 0.278], 0.103, 0.032, [-0.3, side * 0.18, 0], 'trim')
        clawHand(s, arm, flesh.ridge, [side * 0.244, -0.42, 0.376], 0.149)
        const skirt = s.joint(root, 'tail', [side * 0.431, 0.618, -0.206], side)
        s.tube(skirt, cloth, [[0, 0, 0], [side * 0.136, -0.16, -0.112], [side * 0.19, -0.27, -0.273], [side * 0.138, -0.329, -0.4]], [0.14, 0.113, 0.066, 0.009])
        s.tube(skirt, 0xa84653, [[side * 0.089, -0.105, -0.065], [side * 0.178, -0.228, -0.183], [side * 0.172, -0.32, -0.335]], [0.049, 0.039, 0.004])
      }
      // Three imps peek over the cradle rim.
      for (const [x, y, z, tilt] of [[-0.224, 0.962, 0.514, 0.24], [0.009, 1.096, 0.526, -0.13], [0.23, 0.942, 0.49, -0.25]]) {
        const imp = s.group(root, [x, y, z], [-0.18, 0, tilt])
        s.ellipsoid(imp, 0xb45155, [0, 0, 0], [0.098, 0.116, 0.089])
        for (const side of sides) {
          s.tube(imp, bone, [[side * 0.051, 0.061, -0.015], [side * 0.092, 0.128, -0.017], [side * 0.08, 0.155, -0.03]], [0.034, 0.017, 0.004])
          s.ellipsoid(imp, flame, [side * 0.04, 0.015, 0.078], [0.026, 0.022, 0.017], [0, side * 0.26, side * 0.21], 'glow')
        }
      }
    },
  },

  // Imp Gang Boss
  BRM_006: {
    height: 1.67, span: 1.85, motion: 'prowl',
    build(s) {
      const { root } = s
      const flesh = { skin: 0x9e4b35, ridge: 0xc66b45, eye: 0xffda6c }
      const leather = 0x5a3942
      const plate = 0x59626a
      s.ellipsoid(root, flesh.skin, [0, 0.923, -0.048], [0.336, 0.375, 0.267], [0.22, 0, -0.12])
      s.ellipsoid(root, flesh.ridge, [0, 0.793, 0.136], [0.283, 0.272, 0.203])
      s.tube(root, leather, [[-0.228, 1.161, 0.052], [-0.099, 0.983, 0.24], [0.087, 0.804, 0.296], [0.27, 0.729, 0.126]], [0.071, 0.059, 0.062, 0.068])
      s.bevel(root, plate, [0.079, 0.814, 0.315], [0.162, 0.154, 0.08], [0, 0, 0.35], 'trim')
      const { head } = fiendHead(s, root, [0.025, 1.307, 0.159], flesh, { width: 0.287, muzzle: 0.29, scowl: 0.36, tusks: true })
      impEars(s, head, flesh.skin, 0xa65355, 0.23, 0.221)
      for (const side of sides) {
        impFoot(s, side, [side * 0.176, 0.649, -0.052], [side * 0.137, -0.544, 0.142 + side * 0.12], flesh.skin, 0.147)
        horn(s, head, bone, [[side * 0.189, 0.124, -0.033], [side * 0.342, 0.266, -0.066], [side * 0.344, 0.414, -0.033], [side * 0.267, 0.488, 0.024]], [0.119, 0.083, 0.049, 0.005])
      }
      const fist = bentArm(s, -1, [-0.284, 1.088, 0.012], [-0.214, -0.288, 0.079], [-0.246, -0.415, 0.396], flesh.skin, 0.155)
      s.bevel(fist, plate, [-0.067, -0.03, 0.026], [0.338, 0.227, 0.316], [0.191, 0, 0.27], 'metal')
      s.bevel(fist, leather, [-0.227, -0.352, 0.247], [0.274, 0.24, 0.246], [0.56, 0, 0.09])
      s.ellipsoid(fist, flesh.ridge, [-0.243, -0.419, 0.408], [0.165, 0.104, 0.152])
      for (const x of [-0.356, -0.248, -0.138]) {
        s.facet(fist, plate, [x, -0.353, 0.498], [0.045, 0.066, 0.054], [0.27, 0, 0], 'metal')
      }
      const standard = bentArm(s, 1, [0.297, 1.071, 0.021], [0.149, -0.286, 0.046], [0.222, -0.106, 0.26], flesh.skin, 0.125)
      s.ellipsoid(standard, flesh.ridge, [0.222, -0.086, 0.276], [0.104, 0.099, 0.096])
      const flag = s.group(standard, [0.236, -0.114, 0.323], [-0.08, -0.26, -0.19])
      s.tube(flag, 0x5c4036, [[0, -0.494, 0], [0, 0.513, 0.016], [0, 0.9, 0.015]], 0.033)
      s.facet(flag, plate, [0, 0.941, 0.011], [0.065, 0.116, 0.042], undefined, 'metal')
      s.relief(flag, 0x847f45, [[0, 0.146], [0.314, 0.081], [0.272, -0.036], [0.361, -0.173], [0.184, -0.114],
        [0, -0.199]], 0.039, [0, 0.624, 0.036], [-0.31, 0, 0], 'cloth')
      s.tube(flag, bone, [[0.115, 0.55, 0.057], [0.154, 0.629, 0.079], [0.223, 0.676, 0.095]], 0.018)
      s.tube(flag, bone, [[0.122, 0.645, 0.078], [0.207, 0.578, 0.069]], 0.015)
      spadeTail(s, [0, 0.647, -0.263], flesh.skin, flesh.ridge, [[0, 0, 0], [-0.172, -0.119, -0.23], [-0.369, -0.047, -0.414], [-0.416, 0.164, -0.423]], [0.124, 0.092, 0.051, 0.019], [0.03, 0.28, 0.3])
    },
  },

  // Siegebreaker
  EX1_185: {
    height: 1.87, span: 2.05, motion: 'stalk',
    build(s) {
      const { root } = s
      const flesh = { skin: 0x53614c, ridge: 0x7b8b55, eye: 0xcdf96a }
      const iron = 0x353c46
      const copper = 0xbb7955
      s.ellipsoid(root, flesh.skin, [0, 0.73, -0.101], [0.393, 0.339, 0.318])
      s.ellipsoid(root, flesh.skin, [0, 1.118, -0.047], [0.52, 0.477, 0.38], [0.26, 0, 0])
      s.bevel(root, iron, [0, 1.227, 0.225], [0.829, 0.404, 0.33], [-0.37, 0, 0], 'metal')
      s.relief(root, copper, [[-0.329, 0.112], [0, 0.004], [0.329, 0.112], [0.234, -0.107], [0, -0.167], [-0.234, -0.107]], 0.09, [0, 1.208, 0.404], [-0.34, 0, 0], 'trim')
      s.bevel(root, iron, [0, 0.765, 0.214], [0.552, 0.152, 0.246], undefined, 'metal')
      const { head } = fiendHead(s, root, [0, 1.48, 0.238], flesh, { width: 0.296, muzzle: 0.328, scowl: 0.43, tusks: true })
      s.relief(head, iron, [[-0.233, 0.023], [-0.224, 0.15], [-0.117, 0.23], [0.119, 0.23], [0.233, 0.15], [0.233, 0.029], [0, 0.086]], 0.139, [0, 0.073, 0.111], [-0.5, 0, 0], 'metal')
      for (const side of sides) {
        const leg = hoofLeg(s, side, [side * 0.265, 0.715, -0.105], [side * 0.127, -0.624, 0.175 + side * 0.085], flesh.skin, shadow, 0.21)
        s.bevel(leg, iron, [side * 0.088, -0.346, 0.065], [0.263, 0.288, 0.197], [-0.27, 0, side * 0.1], 'metal')
        horn(s, head, 0xab9171, [[side * 0.198, 0.123, -0.081], [side * 0.385, 0.252, -0.084], [side * 0.49, 0.294, 0.025], [side * 0.493, 0.232, 0.183], [side * 0.362, 0.164, 0.246]], [0.135, 0.111, 0.079, 0.052, 0.005])
        const arm = bentArm(s, side, [side * 0.435, 1.188, 0.046], [side * 0.169, -0.288, 0.026], [side * 0.208, -0.419, 0.383], flesh.skin, 0.196)
        s.bevel(arm, iron, [side * 0.055, 0.084, -0.034], [0.395, 0.242, 0.371], [0.18, 0, -side * 0.22], 'metal')
        s.facet(arm, copper, [side * 0.158, 0.216, -0.051], [0.12, 0.132, 0.125], [0.24, 0, -side * 0.44], 'trim')
        s.ellipsoid(arm, flesh.ridge, [side * 0.212, -0.434, 0.449], [0.153, 0.117, 0.148])
        const ram = s.group(arm, [side * 0.235, -0.281, 0.327], [-0.59, side * 0.24, side * 0.2])
        s.relief(ram, iron, [[-0.216, 0.188], [0.216, 0.188], [0.26, 0.011], [0.159, -0.214], [-0.159, -0.214], [-0.26, 0.011]], 0.174, [0, 0, 0], undefined, 'metal')
        s.bevel(ram, copper, [0, -0.087, 0.097], [0.42, 0.124, 0.136], undefined, 'trim')
        for (const x of [-0.126, 0, 0.126]) {
          s.facet(ram, 0xc2ada0, [x, 0.071, 0.125], [0.048, 0.076, 0.064], undefined, 'metal')
        }
      }
      for (const z of [-0.174, -0.382]) {
        s.facet(root, iron, [0, 1.471, z], [0.2, 0.171, 0.177], [-0.45, 0, 0], 'metal')
      }
      spadeTail(s, [0, 0.641, -0.318], flesh.skin, iron, [[0, 0, 0], [0.1, -0.071, -0.234], [0.33, -0.084, -0.432], [0.48, 0.088, -0.485]], [0.178, 0.131, 0.079, 0.035], [0.36, -0.48, -0.47])
    },
  },

  // Mal'Ganis
  GVG_021: {
    height: 2.06, span: 2.27, motion: 'stride',
    build(s) {
      const { root } = s
      const flesh = { skin: 0x625578, ridge: 0x877294, eye: 0xc2fc7b }
      const chitin = 0x302638
      const fel = 0x92df72
      s.ellipsoid(root, flesh.skin, [0, 0.819, -0.029], [0.292, 0.275, 0.218])
      s.ellipsoid(root, flesh.skin, [0, 1.251, 0.057], [0.362, 0.444, 0.253], [-0.12, 0, 0])
      s.ellipsoid(root, flesh.ridge, [0, 1.53, 0.095], [0.178, 0.253, 0.152])
      s.relief(root, chitin, [[-0.324, 0.24], [-0.045, 0.077], [0.046, 0.077], [0.324, 0.24], [0.239, -0.121], [0, -0.303], [-0.239, -0.121]], 0.093, [0, 1.28, 0.272], [-0.11, 0, 0])
      s.facet(root, fel, [0, 1.283, 0.32], [0.074, 0.121, 0.047], undefined, 'glow')
      const { head } = fiendHead(s, root, [0, 1.687, 0.164], flesh, { width: 0.229, muzzle: 0.248, scowl: 0.32, tusks: true })
      s.bevel(head, chitin, [0, 0.19, -0.004], [0.364, 0.143, 0.218], [-0.36, 0, 0])
      for (const side of sides) {
        hoofLeg(s, side, [side * 0.179, 0.749, -0.034], [side * 0.106, -0.658, 0.174 + side * 0.061], flesh.skin, chitin, 0.151)
        horn(s, head, 0x44334c, [[side * 0.14, 0.121, -0.061], [side * 0.293, 0.241, -0.118], [side * 0.337, 0.394, -0.132], [side * 0.277, 0.499, -0.091]], [0.104, 0.079, 0.044, 0.004])
        s.tube(head, 0xaf8b7c, [[side * 0.201, 0.15, -0.106], [side * 0.284, 0.235, -0.136], [side * 0.314, 0.321, -0.145]], [0.035, 0.023, 0.004], 'trim')
        s.tube(root, fel, [[side * 0.11, 1.09, 0.292], [side * 0.188, 1.21, 0.308], [side * 0.211, 1.36, 0.298]], [0.01, 0.02, 0.006], 'glow')
        const arm = bentArm(s, side, [side * 0.306, 1.373, 0.074], [side * 0.181, -0.271, 0.02], [side * (side === 1 ? 0.307 : 0.233), side === 1 ? -0.15 : -0.383, 0.313], flesh.skin, 0.137)
        const height = side === 1 ? -0.15 : -0.383
        const out = side === 1 ? 0.307 : 0.233
        s.relief(arm, chitin, [[-0.109, 0.127], [0.103, 0.118], [0.137, -0.112], [0, -0.163], [-0.137, -0.104]], 0.1, [side * (out - 0.034), height - 0.024, 0.224], [-0.82, side * 0.41, side * 0.47])
        clawHand(s, arm, flesh.ridge, [side * out, height, 0.364], 0.144, 0xdac694)
        dreadlordWing(s, side, chitin)
      }
      s.relief(root, 0x533046, [[-0.203, 0.133], [0.203, 0.133], [0.161, -0.233], [0, -0.391], [-0.161, -0.233]], 0.081, [0, 0.785, 0.203], [0.17, 0, 0])
    },
  },

  // Floating Watcher
  GVG_100: {
    height: 1.67, span: 1.88, lift: 0.34, motion: 'hover',
    build(s) {
      const { root } = s
      const skin = 0x64537c
      const shell = 0x382c51
      const sinew = 0xad6584
      const optic = s.joint(root, 'head', [0, 1.127, 0.105], 0, [-0.38, 0, 0])
      s.ellipsoid(optic, skin, [0, 0, -0.159], [0.515, 0.536, 0.438])
      s.ellipsoid(optic, shadow, [0, 0.002, 0.126], [0.438, 0.404, 0.239])
      s.ellipsoid(optic, 0xf4c46a, [0, 0.03, 0.23], [0.359, 0.313, 0.237], undefined, 'glow')
      s.ellipsoid(optic, 0xe36547, [0, 0.035, 0.429], [0.179, 0.219, 0.076])
      for (const [start, end, color] of [[-0.36, 1.39, 0xffa850], [1.76, 4.33, 0xffba5a], [4.53, 5.78, 0xff9952]]) {
        const rows = Array.from({ length: 9 }, (_, i) => {
          const angle = start + (end - start) * i / 8
          const flare = 0.012 + 0.013 * Math.sin(i * Math.PI / 8)
          return [1 - flare * 6, 1 + flare * 5].map((scale): Point => [
            Math.cos(angle) * 0.147 * scale, 0.035 + Math.sin(angle) * 0.181 * scale, 0.444 + (1 - scale) * 0.12,
          ])
        })
        s.ribbon(optic, color, rows, 'glow', 0.014)
      }
      s.ellipsoid(optic, shadow, [0, 0.037, 0.49], [0.062, 0.177, 0.031], [0, 0, -0.11])
      s.ellipsoid(optic, 0xfff3bd, [-0.068, 0.145, 0.487], [0.038, 0.035, 0.019], undefined, 'glow')
      s.tube(optic, shell, [[-0.435, -0.021, 0.17], [-0.317, 0.252, 0.243], [-0.012, 0.353, 0.269], [0.3, 0.27, 0.237], [0.435, -0.021, 0.17]], [0.08, 0.091, 0.084, 0.091, 0.08])
      s.tube(optic, sinew, [[-0.432, -0.031, 0.178], [-0.274, -0.229, 0.292], [0, -0.289, 0.331], [0.274, -0.229, 0.292], [0.432, -0.031, 0.178]], [0.043, 0.066, 0.051, 0.066, 0.043])
      for (const side of sides) {
        horn(s, optic, shell, [[side * 0.318, 0.226, -0.182], [side * 0.455, 0.434, -0.236], [side * 0.382, 0.624, -0.226], [side * 0.27, 0.656, -0.17]], [0.153, 0.113, 0.063, 0.005])
        s.facet(optic, sinew, [side * 0.393, 0.364, -0.056], [0.084, 0.112, 0.069], [-0.31, 0, -side * 0.46], 'trim')
        const stalk = s.joint(root, 'arm', [side * 0.436, 1.119, -0.174], side)
        s.tube(stalk, skin, [[0, 0, 0], [side * 0.201, 0.017, -0.172], [side * 0.317, -0.163, -0.149], [side * 0.394, -0.226, 0.025], [side * 0.393, -0.138, 0.176]], [0.116, 0.095, 0.073, 0.059, 0.044])
        s.facet(stalk, sinew, [side * 0.314, -0.127, -0.148], [0.098, 0.09, 0.087], [0.26, 0, -side * 0.54])
        s.ellipsoid(stalk, shell, [side * 0.393, -0.125, 0.175], [0.091, 0.092, 0.082], [-0.39, 0, 0])
        s.ellipsoid(stalk, 0xf9a64b, [side * 0.403, -0.101, 0.222], [0.053, 0.05, 0.041], [-0.34, side * 0.13, 0], 'glow')
        const tendril = s.joint(root, 'tail', [side * 0.184, 0.813, -0.095], side)
        s.tube(tendril, skin, [[0, 0, 0], [side * 0.061, -0.237, -0.062], [side * 0.174, -0.463, 0.037], [side * 0.249, -0.565, 0.223], [side * 0.18, -0.537, 0.346]], [0.131, 0.104, 0.075, 0.047, 0.008])
        s.tube(tendril, sinew, [[side * 0.044, -0.166, 0.042], [side * 0.143, -0.378, 0.103], [side * 0.216, -0.498, 0.206]], [0.029, 0.021, 0.005])
      }
      const spine = s.joint(root, 'tail', [0, 0.845, -0.294])
      s.tube(spine, shell, [[0, 0, 0], [0, -0.23, -0.142], [-0.079, -0.45, -0.262], [-0.155, -0.65, -0.209], [-0.13, -0.715, -0.083]], [0.178, 0.148, 0.11, 0.062, 0.006])
      for (const point of [[0, -0.216, -0.239], [-0.083, -0.416, -0.34], [-0.14, -0.584, -0.289]] as const) {
        s.facet(spine, sinew, point, [0.076, 0.099, 0.072], [-0.53, 0, 0.19])
      }
    },
  },

  // Vulgar Homunculus
  LOOT_013: {
    height: 1.39, span: 1.64, motion: 'stalk',
    build(s) {
      const { root } = s
      const flesh = { skin: 0x856051, ridge: 0xab7c60, eye: 0xefd47c }
      const leather = 0x514443
      const iron = 0x687079
      s.ellipsoid(root, flesh.skin, [0, 0.793, -0.139], [0.371, 0.386, 0.333], [0.43, 0, 0.08])
      s.ellipsoid(root, flesh.ridge, [0.024, 0.706, 0.091], [0.325, 0.271, 0.228])
      s.relief(root, leather, [[-0.287, 0.148], [0.274, 0.124], [0.186, -0.111], [0.074, -0.21], [-0.152, -0.176]], 0.087, [0, 0.596, 0.224], [0.11, 0, -0.11])
      const { head, jaw } = fiendHead(s, root, [0.041, 1.212, 0.232], flesh, { width: 0.326, muzzle: 0.36, scowl: 0.19, tusks: true })
      s.ellipsoid(jaw, flesh.ridge, [0.042, -0.076, 0.282], [0.259, 0.139, 0.166], [0.18, 0, -0.14])
      s.torus(head, 0xb28a66, [0.031, -0.066, 0.36], 0.069, 0.019, [0.25, 0, 0.12], 'trim')
      horn(s, head, bone, [[-0.196, 0.124, -0.086], [-0.242, 0.253, -0.095], [-0.217, 0.35, -0.042]], [0.097, 0.062, 0.006])
      horn(s, head, 0xbc9973, [[0.166, 0.136, -0.071], [0.244, 0.227, -0.075], [0.258, 0.266, -0.067]], [0.091, 0.057, 0.024])
      impEars(s, head, flesh.skin, 0x89595b, 0.27, 0.157)
      for (const x of [0.142, 0.189, 0.233]) {
        s.tube(head, 0xe2b87d, [[x, -0.041, 0.226], [x + 0.022, -0.1, 0.211]], 0.013)
      }
      for (const side of sides) {
        const foot = impFoot(s, side, [side * 0.203, 0.522, -0.153], [side * 0.09, -0.426, -0.017 + side * 0.091], flesh.skin, 0.146)
        s.torus(foot, leather, [side * 0.074, -0.321, -0.05], 0.107, 0.024, [1.3, 0, side * 0.15])
        const arm = bentArm(s, side, [side * 0.284, 0.965, 0.029], [side * 0.19, -0.325, -0.029], [side * 0.251, side === 1 ? -0.685 : -0.775, 0.275 + side * 0.055], flesh.skin, 0.173)
        const handY = side === 1 ? -0.685 : -0.765
        const handZ = 0.296 + side * 0.055
        s.ellipsoid(arm, flesh.ridge, [side * 0.253, handY, handZ], [0.164, 0.132, 0.156])
        for (const dx of [-0.087, 0, 0.087]) {
          s.ellipsoid(arm, flesh.skin, [side * 0.253 + dx, handY - 0.023, handZ + 0.102], [0.051, 0.076, 0.072])
        }
        if (side === -1) {
          s.torus(arm, iron, [-0.24, -0.639, 0.158], 0.123, 0.036, [0.91, 0, 0.14], 'metal')
          chain(s, arm, iron, [[-0.353, -0.663, 0.151], [-0.414, -0.732, 0.141], [-0.437, -0.809, 0.105]], 0.051)
        }
      }
      for (const z of [-0.191, -0.319, -0.424]) {
        s.facet(root, 0xb18561, [-0.065, 1.083, z], [0.079, 0.1, 0.077], [-0.37, 0, 0.24])
      }
    },
  },

  // Voidlord
  LOOT_368: {
    height: 1.98, span: 2.06, lift: 0.19, motion: 'hover',
    build(s) {
      const { root } = s
      const voidBlue = 0x293753
      const obsidian = 0x242338
      const steel = 0x66618d
      const light = 0x91abff
      s.lathe(root, voidBlue, [0, 0, -0.124], [[0.064, 0.195], [0.21, 0.264], [0.332, 0.45], [0.426, 0.636], [0.482, 0.86], [0.45, 1.045], [0.391, 1.258], [0.307, 1.456], [0.205, 1.52]])
      s.ellipsoid(root, obsidian, [0, 1.207, 0.018], [0.509, 0.423, 0.326], [0.17, 0, 0], 'metal')
      const eclipse = s.group(root, [0, 1.096, 0.357], [-0.36, 0, 0])
      s.ellipsoid(eclipse, 0x171a38, [0, 0, 0], [0.219, 0.245, 0.089])
      s.torus(eclipse, steel, [0, 0, 0.057], 0.213, 0.035, undefined, 'trim')
      s.torus(eclipse, light, [0, 0, 0.072], 0.161, 0.018, undefined, 'glow')
      s.facet(eclipse, light, [0, 0, 0.101], [0.065, 0.108, 0.046], undefined, 'glow')
      const helm = s.joint(root, 'head', [0, 1.598, 0.12])
      s.ellipsoid(helm, obsidian, [0, 0.041, -0.062], [0.282, 0.272, 0.225], undefined, 'metal')
      s.relief(helm, 0x4b496e, [[-0.264, 0.109], [-0.153, 0.239], [0, 0.268], [0.153, 0.239], [0.264, 0.109], [0.141, -0.149], [0, -0.21], [-0.141, -0.149]], 0.126, [0, 0.056, 0.118], [-0.27, 0, 0], 'metal')
      for (const side of sides) {
        s.ribbon(helm, 0x13172e, [
          [[side * 0.017, 0.076, 0.190], [side * 0.034, 0.048, 0.188]],
          [[side * 0.092, 0.117, 0.210], [side * 0.112, 0.081, 0.205]],
          [[side * 0.148, 0.170, 0.204], [side * 0.169, 0.131, 0.198]],
          [[side * 0.200, 0.201, 0.180], [side * 0.207, 0.179, 0.173]],
        ], 'metal', 0.016)
        s.ribbon(helm, light, [
          [[side * 0.034, 0.073, 0.201], [side * 0.044, 0.066, 0.202]],
          [[side * 0.104, 0.111, 0.224], [side * 0.112, 0.088, 0.222]],
          [[side * 0.154, 0.156, 0.219], [side * 0.163, 0.138, 0.214]],
          [[side * 0.194, 0.190, 0.192], [side * 0.197, 0.184, 0.190]],
        ], 'glow', 0.009)
        s.tube(helm, obsidian, [[side * 0.163, 0.134, -0.119], [side * 0.261, 0.308, -0.145], [side * 0.228, 0.463, -0.17]], [0.104, 0.064, 0.004], 'metal')
        const shoulder = s.group(root, [side * 0.433, 1.333, -0.031], [-0.42, side * 0.24, -side * 0.39])
        s.relief(shoulder, obsidian, [[-side * 0.156, -0.17], [side * 0.088, -0.223], [side * 0.289, -0.036], [side * 0.324, 0.253], [side * 0.127, 0.153], [-side * 0.133, 0.095]], 0.238, [0, 0, 0], undefined, 'metal')
        s.tube(shoulder, steel, [[-side * 0.124, -0.119, 0.134], [side * 0.057, -0.106, 0.151], [side * 0.193, 0.021, 0.145], [side * 0.294, 0.207, 0.119]], [0.032, 0.042, 0.035, 0.006], 'trim')
        s.facet(shoulder, light, [side * 0.101, 0.026, 0.157], [0.041, 0.088, 0.035], [0, 0, -side * 0.39], 'glow')
        const arm = bentArm(s, side, [side * 0.464, 1.169, -0.005], [side * 0.179, -0.328, 0.008], [side * 0.231, -0.538, 0.313], voidBlue, 0.169)
        s.bevel(arm, obsidian, [side * 0.211, -0.471, 0.18], [0.315, 0.263, 0.336], [0.45, 0, side * 0.14], 'metal')
        s.torus(arm, steel, [side * 0.223, -0.51, 0.317], 0.135, 0.036, [-0.37, 0, 0], 'trim')
        clawHand(s, arm, voidBlue, [side * 0.234, -0.526, 0.365], 0.148, steel)
        const stream = s.joint(root, 'tail', [side * 0.252, 0.608, -0.242], side)
        s.tube(stream, 0x443c6b, [[0, 0, 0], [side * 0.076, -0.137, -0.266], [side * 0.21, -0.333, -0.414], [side * 0.307, -0.445, -0.329]], [0.183, 0.135, 0.082, 0.006])
      }
      const wake = s.joint(root, 'tail', [0, 0.459, -0.196])
      s.tube(wake, voidBlue, [[0, 0, 0], [0.042, -0.131, -0.193], [-0.091, -0.25, -0.378], [-0.229, -0.32, -0.473]], [0.254, 0.211, 0.123, 0.013])
    },
  },

  // Fiendish Servant
  YOD_026: {
    height: 1.57, span: 1.61, motion: 'stalk',
    build(s) {
      const { root } = s
      const flesh = { skin: 0x6a4c68, ridge: 0x996275, eye: 0x83f5ae }
      const wraps = 0x858275
      const cage = 0x806f78
      const soul = 0x81f8ac
      s.ellipsoid(root, flesh.skin, [0, 0.859, -0.08], [0.225, 0.349, 0.231], [0.52, 0, 0.11])
      s.ellipsoid(root, flesh.ridge, [-0.015, 1.114, 0.06], [0.256, 0.269, 0.223], [0.48, 0, 0])
      s.tube(root, wraps, [[-0.196, 0.907, 0.091], [0, 0.841, 0.208], [0.218, 0.797, 0.084]], 0.047)
      s.relief(root, 0x3c3c52, [[-0.183, 0.084], [0.153, 0.093], [0.115, -0.287], [0.025, -0.316], [-0.142, -0.204]], 0.041, [0, 0.775, 0.179], [0.17, 0, 0])
      const { head } = fiendHead(s, root, [-0.03, 1.368, 0.225], flesh, { width: 0.188, muzzle: 0.253, scowl: 0.3 })
      for (const side of sides) {
        hoofLeg(s, side, [side * 0.133, 0.714, -0.119], [side * 0.111, -0.627, side * 0.174 + 0.118], flesh.skin, shadow, 0.106)
        horn(s, head, 0xb19b94, [[side * 0.107, 0.113, -0.071], [side * 0.177, 0.22, -0.115], [side * 0.13, 0.393, -0.214], [side * 0.116, 0.535, -0.349]], [0.079, 0.056, 0.035, 0.004])
        s.tube(root, wraps, [[side * 0.189, 1.258, 0.101], [side * 0.109, 1.145, 0.254], [side * 0.038, 1.045, 0.237]], [0.025, 0.033, 0.014])
      }
      const left = bentArm(s, -1, [-0.2, 1.099, 0.042], [-0.133, -0.259, 0.07], [-0.183, -0.399, 0.276], flesh.skin, 0.096)
      clawHand(s, left, flesh.ridge, [-0.181, -0.393, 0.31], 0.096)
      const bearer = bentArm(s, 1, [0.196, 1.134, 0.058], [0.132, -0.259, 0.133], [0.227, -0.08, 0.332], flesh.skin, 0.1)
      s.ellipsoid(bearer, flesh.ridge, [0.229, -0.07, 0.363], [0.094, 0.09, 0.095])
      const lantern = s.group(bearer, [0.23, -0.357, 0.41], [-0.1, 0.12, 0.14])
      s.torus(lantern, cage, [0, 0.221, 0], 0.063, 0.024, undefined, 'trim')
      s.disc(lantern, cage, [0, 0.155, 0], [0.088, 0.124, 0.064], undefined, 'trim')
      s.disc(lantern, cage, [0, -0.143, 0], [0.114, 0.077, 0.057], undefined, 'trim')
      s.tube(lantern, soul, [[0, -0.104, 0], [-0.024, -0.025, 0.012], [0.029, 0.062, 0.015], [0.012, 0.134, 0.022]], [0.047, 0.068, 0.047, 0.005], 'glow')
      for (const angle of [0.48, 2.57, 4.66]) {
        const x = Math.sin(angle)
        const z = Math.cos(angle)
        s.tube(lantern, cage, [[x * 0.086, 0.143, z * 0.086], [x * 0.133, -0.019, z * 0.133], [x * 0.092, -0.133, z * 0.092]], 0.018, 'metal')
      }
      const tail = s.joint(root, 'tail', [-0.024, 0.662, -0.254])
      s.tube(tail, flesh.skin, [[0, 0, 0], [0.07, -0.191, -0.22], [0.262, -0.148, -0.38], [0.444, 0.043, -0.405], [0.441, 0.225, -0.327], [0.32, 0.288, -0.234]], [0.131, 0.101, 0.069, 0.049, 0.034, 0.008])
      s.facet(tail, soul, [0.33, 0.285, -0.226], [0.047, 0.071, 0.044], [-0.34, 0, 0.55], 'glow')
    },
  },

  // Imp token
  BRM_006t: {
    height: 1.14, span: 1.33, motion: 'bound',
    build(s) {
      const { root } = s
      const flesh = { skin: 0xce5d42, ridge: 0xee8a5e, eye: 0xffe28d }
      s.ellipsoid(root, flesh.skin, [0, 0.84, -0.09], [0.23, 0.319, 0.207], [0.24, 0, -0.09])
      s.ellipsoid(root, flesh.ridge, [0, 0.788, 0.047], [0.189, 0.225, 0.154], [0.17, 0, 0])
      const { head } = fiendHead(s, root, [0.02, 1.208, 0.11], flesh, { width: 0.246, muzzle: 0.25, scowl: 0.08 })
      impEars(s, head, flesh.skin, 0xf0969b, 0.188, 0.321)
      for (const side of sides) {
        horn(s, head, bone, [[side * 0.108, 0.135, -0.045], [side * 0.154, 0.253, -0.086], [side * 0.13, 0.336, -0.139]], [0.066, 0.042, 0.004], 'trim')
        s.ellipsoid(head, 0xe47d62, [side * 0.188, -0.042, 0.138], [0.058, 0.048, 0.056])
        impFoot(s, side, [side * 0.127, 0.618, -0.086], [side * 0.118, -0.523, side * 0.147 + 0.128], flesh.skin, 0.103)
        const handY = side === 1 ? -0.131 : -0.345
        const arm = bentArm(s, side, [side * 0.189, 0.983, -0.029], [side * 0.155, -0.239, 0.056], [side * 0.218, handY, 0.246], flesh.skin, 0.091)
        clawHand(s, arm, flesh.ridge, [side * 0.222, handY, 0.285], 0.086)
      }
      const flick = s.joint(root, 'tail', [0, 0.632, -0.205])
      s.tube(flick, flesh.skin, [[0, 0, 0], [0.129, -0.111, -0.153], [0.318, 0.02, -0.236], [0.402, 0.225, -0.246], [0.326, 0.47, -0.192]], [0.109, 0.083, 0.064, 0.041, 0.018])
      s.tube(flick, 0xf59353, [[0.344, 0.416, -0.177], [0.331, 0.539, -0.187], [0.384, 0.654, -0.242]], [0.069, 0.058, 0.006])
      s.facet(flick, 0xffba5c, [0.362, 0.548, -0.147], [0.043, 0.081, 0.047], [-0.47, 0, -0.49], 'glow')
    },
  },

  // Voidwalker token
  CS2_065: {
    height: 1.41, span: 1.57, lift: 0.21, motion: 'hover',
    build(s) {
      const { root } = s
      const mist = 0x3d5b95
      const mantle = 0x5578ab
      const gold = 0xc79e67
      const light = 0x84e5ff
      s.tube(root, mist, [[0.25, 0.204, -0.501], [0.115, 0.367, -0.355], [-0.083, 0.589, -0.199], [-0.102, 0.882, -0.079], [0.006, 1.186, -0.003]], [0.042, 0.158, 0.251, 0.31, 0.296])
      s.ellipsoid(root, mantle, [0, 1.031, 0.012], [0.372, 0.301, 0.267], [0.2, 0, 0])
      const head = s.joint(root, 'head', [0, 1.332, 0.112])
      s.ellipsoid(head, mantle, [0, 0.002, -0.054], [0.243, 0.241, 0.211], [0.23, 0, 0])
      s.ellipsoid(head, 0x25324f, [0, 0.015, 0.092], [0.185, 0.166, 0.12], [-0.21, 0, 0])
      s.tube(head, mist, [[-0.194, -0.076, 0.081], [-0.178, 0.14, 0.102], [0, 0.202, 0.162], [0.178, 0.14, 0.102], [0.194, -0.076, 0.081]], [0.053, 0.048, 0.052, 0.048, 0.053])
      for (const side of sides) {
        s.ellipsoid(head, light, [side * 0.081, 0.043, 0.206], [0.051, 0.031, 0.019], [-0.38, side * 0.26, side * 0.19], 'glow')
        const arm = bentArm(s, side, [side * 0.29, 1.058, -0.027], [side * 0.203, -0.203, 0.014], [side * 0.239, -0.271, 0.251], mist, 0.15)
        s.ellipsoid(arm, mantle, [side * 0.128, -0.122, 0.008], [0.133, 0.152, 0.129], [0.27, 0, -side * 0.61])
        s.disc(arm, 0x444963, [side * 0.23, -0.256, 0.188], [0.131, 0.136, 0.169], [1.33, 0, 0], 'metal')
        for (const z of [0.126, 0.248]) {
          s.torus(arm, gold, [side * 0.23, -0.256, z], 0.127, 0.026, [-0.24, 0, 0], 'trim')
        }
        s.facet(arm, light, [side * 0.232, -0.12, 0.193], [0.05, 0.048, 0.056], [-0.37, 0, 0], 'glow')
        s.ellipsoid(arm, mantle, [side * 0.24, -0.26, 0.332], [0.139, 0.127, 0.144])
        for (const offset of [-0.073, 0, 0.073]) {
          s.ellipsoid(arm, mist, [side * 0.24 + offset, -0.266, 0.424], [0.047, 0.067, 0.062])
        }
      }
      const trailing = s.joint(root, 'tail', [0.01, 0.443, -0.291])
      s.tube(trailing, 0x6482bb, [[0, 0, 0], [0.217, -0.238, -0.177], [0.43, -0.368, -0.234], [0.518, -0.305, -0.366]], [0.127, 0.114, 0.07, 0.006])
      s.torus(root, 0x5076b4, [-0.036, 0.574, -0.205], 0.252, 0.026, [1.36, 0.12, 0.12])
    },
  },
}
