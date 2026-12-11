import { Color } from 'three'
import type { Group } from 'three'
import type { Blueprint, Finish, Point, Sculpt } from '../sculpt'

const sides = [-1, 1] as const
const horizontal: Point = [Math.PI / 2, 0, 0]
const gold = 0xe7b955
const ivory = 0xffe5ac
const leather = 0x493028
const steel = 0x506278

function torso(s: Sculpt, at: Point, width: number, color: number, tilt: Point = [0, 0, 0], finish?: Finish): Group {
  const body = s.group(s.root, at, tilt)
  s.ellipsoid(body, color, [0, 0.04, 0], [width, 0.34, width * 0.65], undefined, finish)
  s.ellipsoid(body, color, [0, -0.24, 0.02], [width * 0.76, 0.21, width * 0.58], undefined, finish)
  return body
}

function boot(s: Sculpt, side: number, hip: Point, knee: Point, foot: Point,
  trousers: number, hide: number, width = 0.13): Group {
  const leg = s.joint(s.root, 'leg', hip, side)
  s.tube(leg, trousers, [[0, 0, 0], knee, foot], [width * 1.14, width, width * 0.79])
  const shoe = s.group(leg, foot)
  const profile = [[0.97, -0.042], [1.02, 0.009], [0.87, 0.061], [0.94, 0.112], [1.08, 0.151],
    [1.10, 0.181], [0.98, 0.197], [0.81, 0.183]] as const
  s.lathe(shoe, hide, [0, 0, 0], profile.map(([r, y]) => [r * width, y]), [-0.124, 0, 0])
  const sole = [[-0.76, -1.19], [0.73, -1.19], [1.03, -0.63], [1.05, 0.92], [0.74, 1.42],
    [-0.73, 1.42], [-1.06, 1.03], [-1.03, -0.56]] as const
  s.relief(shoe, 0x252127, sole.map(([x, z]) => [x * width, z * width]), 0.030, [0, -0.108, 0.066], horizontal)
  s.relief(shoe, hide, sole.map(([x, z]) => [x * width * 0.95, z * width * 0.96]), 0.116,
    [0, -0.041, 0.062], horizontal)
  s.ribbon(shoe, trousers, [
    [[-width * 0.86, 0.017, 0.063], [0, 0.052, 0.088], [width * 0.86, 0.017, 0.063]],
    [[-width * 0.91, 0.018, 0.105], [0, 0.047, 0.132], [width * 0.91, 0.018, 0.105]],
    [[-width * 0.79, 0.015, 0.128], [0, 0.031, 0.149], [width * 0.79, 0.015, 0.128]],
  ], 'matte', 0.019)
  return leg
}

function reach(s: Sculpt, body: Group, side: number, shoulder: Point, elbow: Point, palm: Point,
  sleeve: number, hand: number, width = 0.105): Group {
  const arm = s.joint(body, 'arm', shoulder, side)
  s.ellipsoid(arm, sleeve, [0, 0, 0], [width * 1.22, width * 1.38, width * 1.25])
  s.tube(arm, sleeve, [[0, 0, 0], elbow, palm], [width, width * 0.94, width * 0.73])
  const cuff: Point = [
    elbow[0] * 0.25 + palm[0] * 0.75,
    elbow[1] * 0.25 + palm[1] * 0.75,
    elbow[2] * 0.25 + palm[2] * 0.75,
  ]
  s.ellipsoid(arm, hand, cuff, [width * 0.92, width * 0.93, width * 0.96])
  s.ellipsoid(arm, hand, palm, [width * 0.96, width, width * 0.79])
  s.ellipsoid(arm, hand, [palm[0] - side * width * 0.66, palm[1] + width * 0.32, palm[2] + width * 0.35],
    [width * 0.43, width * 0.71, width * 0.45], [0, 0, side * 0.39])
  return s.group(arm, palm)
}

function portraitEye(s: Sculpt, head: Group, radii: Point, side: number, skin: number, eyes: number, crease: number): void {
  const [w, h, d] = radii
  const eye = s.group(head, [side * w * 0.45, h * 0.154, d * 0.85], [0, side * 0.36, side * 0.07])
  const profile = [
    [-1, -0.06, -0.19, 0.021], [-0.54, 0.66, -0.51, 0.078], [0, 0.81, -0.67, 0.09],
    [0.54, 0.52, -0.51, 0.064], [1, 0.06, -0.08, 0.022],
  ]
  const point = (x: number, y: number, z: number): Point => [side * w * 0.235 * x, h * 0.10 * y, d * z]
  s.ellipsoid(eye, crease, [0, 0, d * 0.022], [w * 0.255, h * 0.114, d * 0.059])
  s.ribbon(eye, eyes, [
    profile.map(([x, upper, , z]) => point(x, upper, z)),
    profile.map(([x, upper, lower, z]) => point(x, (upper + lower) * 0.5, z + 0.027 * (1 - Math.abs(x)))),
    profile.map(([x, , lower, z]) => point(x, lower, z)),
  ], 'matte', d * 0.025)
  s.ellipsoid(eye, 0x302630, point(-0.08, 0.04, 0.112), [w * 0.077, h * 0.068, d * 0.03])
  s.ribbon(eye, skin, [
    profile.map(([x, upper, , z]) => point(x * 1.19, upper + 1.4, z - 0.097)),
    profile.map(([x, upper, , z]) => point(x * 1.06, upper + 0.56, z + 0.022)),
    profile.map(([x, upper, , z]) => point(x, upper - 0.03, z + 0.008)),
  ], 'hide', d * 0.066)
  s.ribbon(eye, skin, [
    profile.map(([x, , lower, z]) => point(x, lower + 0.04, z + 0.006)),
    profile.map(([x, , lower, z]) => point(x * 1.08, lower - 0.4, z + 0.014)),
    profile.map(([x, , lower, z]) => point(x * 1.21, lower - 1.07, z - 0.034)),
  ], 'hide', d * 0.06)
}

function portrait(s: Sculpt, body: Group, at: Point, skin: number, radii: Point,
  turn: Point = [0, 0, 0], eyes = 0xffedc8): Group {
  const head = s.joint(body, 'head', at, 0, turn)
  const [w, h, d] = radii
  const crease = new Color(skin).lerp(new Color(0x42252e), 0.71).getHex()
  const lip = new Color(skin).lerp(new Color(0x995251), 0.35).getHex()
  s.ellipsoid(head, skin, [0, h * 0.08, -d * 0.09], [w, h * 0.92, d * 0.91], undefined, 'hide')
  s.ellipsoid(head, skin, [0, -h * 0.40, d * 0.08], [w * 0.84, h * 0.56, d * 0.74], undefined, 'hide')
  // Cross-sections from the forehead down, with the orbital recess above the cheekbone.
  const face = [
    [0.78, 0.58, [0.65, 0.62, 0.50, 0.32, -0.09]],
    [0.51, 0.79, [0.85, 0.84, 0.77, 0.61, -0.08]],
    [0.27, 0.94, [0.96, 0.91, 0.79, 0.65, -0.08]],
    [0.12, 0.94, [0.97, 0.90, 0.79, 0.64, -0.08]],
    [-0.12, 0.94, [0.98, 0.96, 0.99, 0.84, -0.06]],
    [-0.36, 0.86, [1.01, 0.99, 0.90, 0.73, -0.04]],
    [-0.58, 0.79, [0.99, 0.97, 0.85, 0.63, 0.03]],
    [-0.79, 0.66, [0.94, 0.92, 0.80, 0.58, 0.12]],
    [-0.91, 0.41, [0.74, 0.72, 0.65, 0.51, 0.23]],
    [-0.91, 0.29, [0.26, 0.25, 0.24, 0.21, 0.15]],
  ] as const
  s.ribbon(head, skin, face.map(([y, width, depth]) => [-1, -0.82, -0.54, -0.27, 0, 0.27, 0.54, 0.82, 1]
    .map((x, column): Point => [w * width * x, h * y, d * depth[Math.abs(column - 4)]])), 'hide', d * 0.08)
  const nose = [
    [0.38, 0.127, 0.87, 0.99], [0.17, 0.142, 0.90, 1.11], [-0.025, 0.192, 0.97, 1.31],
    [-0.116, 0.246, 0.96, 1.26], [-0.205, 0.154, 0.95, 1.02],
  ]
  s.ribbon(head, skin, nose.map(([y, width, edge, bridge]) => [-1, -0.5, 0, 0.5, 1].map((x): Point => [
    w * width * x, h * y, d * (edge + (bridge - edge) * (1 - x * x)),
  ])), 'hide', d * 0.12)
  const mouth = [[-0.43, -0.472, 0.938], [-0.21, -0.495, 1.013], [0, -0.484, 1.032],
    [0.21, -0.495, 1.013], [0.43, -0.46, 0.944]]
  s.ribbon(head, lip, [
    mouth.map(([x, y, z]): Point => [w * x, h * (y + 0.051), d * (z - 0.025)]),
    mouth.map(([x, y, z]): Point => [w * x, h * (y - 0.028), d * (z + 0.016)]),
    mouth.map(([x, y, z]): Point => [w * x * 0.89, h * (y - 0.11), d * (z - 0.027)]),
  ], 'hide', d * 0.058)
  s.ribbon(head, crease, [0.014, -0.019].map(edge => mouth.map(([x, y, z]): Point => [
    w * x, h * (y + edge * (1 - Math.abs(x))), d * (z + 0.025),
  ])), 'matte', d * 0.021)
  for (const side of sides) {
    s.ellipsoid(head, skin, [side * w * 0.94, -h * 0.045, -d * 0.05], [w * 0.22, h * 0.29, d * 0.25],
      [0.19, side * 0.32, -side * 0.17], 'hide')
    s.ellipsoid(head, lip, [side * w * 1.025, -h * 0.034, d * 0.114], [w * 0.096, h * 0.152, d * 0.085],
      [0.19, side * 0.42, -side * 0.17], 'hide')
    s.ellipsoid(head, crease, [side * w * 0.126, -h * 0.146, d * 1.196], [w * 0.052, h * 0.026, d * 0.027],
      [0.36, side * 0.25, side * 0.19])
    portraitEye(s, head, radii, side, skin, eyes, crease)
  }
  return head
}

function pointedEars(s: Sculpt, head: Group, skin: number, x: number, y: number, length: number): void {
  for (const side of sides) {
    s.tube(head, skin, [[side * x * 0.82, y, 0], [side * (x + length * 0.58), y + length * 0.4, -0.045],
      [side * (x + length), y + length * 0.89, -0.077]], [0.086, 0.059, 0.007], 'hide')
    s.ellipsoid(head, 0x9f6665, [side * (x + length * 0.36), y + length * 0.31, 0.019],
      [0.105, 0.035, 0.029], [0, 0, side * 0.59], 'hide')
  }
}

function moustache(s: Sculpt, head: Group, hair: number, y: number, z: number, width: number): void {
  for (const side of sides) {
    s.tube(head, hair, [[0, y, z], [side * width * 0.58, y - 0.026, z + 0.02],
      [side * width, y + 0.006, z - 0.035]], [0.034, 0.047, 0.008])
  }
}

function belt(s: Sculpt, body: Group, width: number, hide: number, metal: number): void {
  const strap = s.group(body, [0, -0.21, 0.014])
  strap.scale.z = 0.66
  s.lathe(strap, hide, [0, 0, 0], [[0.85, -0.067], [0.953, -0.055], [1, -0.032], [1.01, 0.037],
    [0.95, 0.059], [0.84, 0.058]].map(([r, y]) => [r * width, y]))
  s.bevel(body, metal, [0, -0.204, width * 0.65 + 0.024], [0.153, 0.127, 0.055], undefined, 'trim')
  s.bevel(body, hide, [0, -0.204, width * 0.65 + 0.055], [0.099, 0.071, 0.023])
  s.bevel(body, metal, [-0.025, -0.205, width * 0.65 + 0.069], [0.074, 0.021, 0.013], undefined, 'trim')
}

function gorget(s: Sculpt, body: Group, color: number, border: number, width: number): void {
  const collar = s.group(body, [0, 0.269, 0.025], [0.11, 0, 0])
  collar.scale.z = 0.82
  s.lathe(collar, color, [0, 0, 0], [[0.57, -0.083], [0.92, -0.070], [1.02, -0.033], [0.97, 0.015],
    [0.77, 0.084], [0.64, 0.088], [0.55, 0.037]].map(([r, y]) => [r * width, y]), undefined, 'metal')
  s.lathe(collar, border, [0, 0, 0], [[0.92, -0.019], [0.97, 0.004], [0.94, 0.033], [0.77, 0.085],
    [0.68, 0.085]].map(([r, y]) => [r * width, y]), undefined, 'trim')
}

function tabard(s: Sculpt, body: Group, at: Point, width: number, length: number, cloth: number, edging: number): void {
  const panel = s.group(body, at)
  const rows = [[0, 1, 0, 0.002, 0.014], [0.28, 0.96, 0.025, 0.008, 0.027], [0.57, 0.87, -0.025, 0.016, 0.041],
    [0.81, 0.93, -0.05, 0.03, 0.048]] as const
  const crossSection = [[-1, 0.09, 0], [-0.66, 0.54, 0.07], [-0.31, 0.29, 0.134],
    [0.04, 1, 0.19], [0.39, 0.76, 0.112], [0.71, 0.31, 0.052], [1, 0.08, 0.012]]
  const shape = rows.map(([y, spread, drift, z, fold], index) => crossSection.map(([x, rise, hem]): Point => [
    (x * spread + drift) * width, -length * (y + (index === rows.length - 1 ? hem : 0)), z + fold * rise,
  ]))
  s.ribbon(panel, edging, shape, 'cloth', 0.024)
  s.ribbon(panel, cloth, shape.map((row, index) => row.map(([x, y, z]): Point => [x * 0.82,
    y * (index === rows.length - 1 ? 0.96 : 1), z + 0.013])), 'cloth', 0.016)
}

function pauldron(s: Sculpt, body: Group, at: Point, size: Point, side: number, plate: number, border: number,
  shellFinish: 'metal' | 'trim' = 'metal'): void {
  const guard = s.group(body, at, [0.08, side * 0.23, -side * 0.22])
  const [width, height, depth] = size
  const contour = (rows: number[][][]): Point[][] => rows.map(row => row.map(([x, y, z]): Point =>
    [side * x * width, y * height, z * depth]))
  s.ellipsoid(guard, shellFinish === 'trim' ? 0x886144 : steel, [0, -height * 0.23, -depth * 0.06],
    [width * 0.85, height * 0.76, depth * 0.75], undefined, shellFinish)
  s.ribbon(guard, plate, contour([
    [[-0.65, 0.37, -0.63], [-0.33, 0.67, -0.74], [0.18, 0.75, -0.74], [0.62, 0.63, -0.63], [0.79, 0.29, -0.47]],
    [[-0.80, 0.62, -0.11], [-0.39, 0.92, -0.19], [0.10, 1.02, -0.20], [0.57, 0.82, -0.13], [0.93, 0.41, 0.01]],
    [[-0.83, 0.45, 0.40], [-0.40, 0.80, 0.53], [0.10, 0.91, 0.58], [0.58, 0.60, 0.52], [0.96, 0.23, 0.38]],
    [[-0.78, -0.09, 0.70], [-0.40, 0.18, 0.89], [0.10, 0.34, 0.98], [0.57, 0.09, 0.86], [0.91, -0.25, 0.65]],
  ]), shellFinish, 0.047)
  s.ribbon(guard, plate, contour([
    [[-0.76, -0.05, 0.65], [-0.40, 0.16, 0.83], [0.10, 0.30, 0.88], [0.54, 0.09, 0.82], [0.87, -0.20, 0.58]],
    [[-0.65, -0.47, 0.61], [-0.36, -0.33, 0.79], [0.10, -0.20, 0.86], [0.49, -0.43, 0.76], [0.74, -0.58, 0.54]],
  ]), shellFinish, 0.039)
  s.ribbon(guard, border, contour([
    [[-0.79, 0.08, 0.70], [-0.40, 0.32, 0.88], [0.10, 0.50, 0.95], [0.58, 0.25, 0.85], [0.94, -0.11, 0.65]],
    [[-0.78, -0.13, 0.72], [-0.40, 0.12, 0.91], [0.10, 0.29, 1.00], [0.57, 0.04, 0.88], [0.91, -0.30, 0.66]],
  ]), 'trim', 0.024)
  for (const [x, y, z] of [[-0.43, 0.47, 0.84], [0.60, 0.40, 0.82]]) {
    s.disc(guard, border, [side * x * width, y * height, z * depth], [0.019, 0.026, 0.024],
      [Math.PI / 2 - 0.38, side * 0.16, 0], 'trim')
  }
}

function shield(s: Sculpt, hand: Group, outline: readonly (readonly [number, number])[], at: Point,
  tilt: Point, rim: number, face: number): Group {
  const board = s.group(hand, at, tilt)
  s.relief(board, steel, outline.map(([x, y]) => [x * 0.965, y * 0.965]), 0.079, [0, 0, -0.009], undefined, 'metal')
  const perimeter = [...outline, outline[0]]
  const rimProfile = [[0.98, 0.004], [1.01, 0.036], [0.97, 0.065], [0.87, 0.078], [0.81, 0.056]]
  s.ribbon(board, rim, perimeter.map(([x, y]) => rimProfile.map(([r, z]): Point => [x * r, y * r, z])), 'trim', 0.024)
  const faceProfile = [[0.83, 0.058], [0.64, 0.084], [0.30, 0.101], [0.075, 0.106]]
  s.ribbon(board, face, perimeter.map(([x, y]) => faceProfile.map(([r, z]): Point => [x * r, y * r, z])), 'metal', 0.018)
  s.bevel(board, face, [0, 0, 0.092], [0.057, 0.072, 0.043], undefined, 'metal')
  s.tube(board, leather, [[-0.119, -0.032, -0.058], [-0.042, -0.047, -0.095],
    [0.046, -0.031, -0.097], [0.119, 0.012, -0.058]], [0.028, 0.025, 0.025, 0.028])
  for (const [x, y] of outline) {
    s.disc(board, rim, [x * 0.895, y * 0.895, 0.087], [0.012, 0.019, 0.016], horizontal, 'trim')
  }
  return board
}

function pole(s: Sculpt, holder: Group, wood: number, lower: number, upper: number, width = 0.045): void {
  s.tube(holder, wood, [[0, lower, 0], [0, 0, 0], [0.013, upper, 0]], [width * 0.86, width, width * 0.91])
  const gripProfile = [[1.03, -0.106], [1.17, -0.083], [1.13, 0.075], [1.18, 0.084], [1.06, 0.107]]
  s.lathe(holder, leather, [0, 0, 0], gripProfile.map(([r, y]) => [width * r, y]))
  const ferruleProfile = [[0.89, -0.032], [1.16, -0.026], [1.33, -0.013], [1.29, 0.014], [1.11, 0.025], [0.89, 0.032]]
  for (const [x, y] of [[0, lower + 0.028], [0, -0.105], [0.003, 0.105], [0.011, upper - 0.024]]) {
    s.lathe(holder, gold, [x, y, 0], ferruleProfile.map(([r, rise]) => [width * r, rise]), undefined, 'trim')
  }
}

function leaf(s: Sculpt, parent: Group, at: Point, tilt: Point, width: number, length: number,
  green: number, vein: number): void {
  s.relief(parent, green, [[0, 0], [-width * 0.82, length * 0.28], [-width, length * 0.54],
    [-width * 0.51, length * 0.8], [0, length], [width * 0.63, length * 0.76], [width, length * 0.44],
    [width * 0.53, length * 0.19]], 0.034, at, tilt)
  const rib = s.group(parent, at, tilt)
  s.tube(rib, vein, [[0, 0.014, 0.022], [0, length * 0.39, 0.027], [0.017, length * 0.87, 0.022]],
    [0.019, 0.015, 0.006])
}

export const people: Record<string, Blueprint> = {
  AT_121: { // Crowd Favorite
    height: 2.04, motion: 'stride',
    build(s) {
      const hide = 0x692c3c
      const skin = 0xc87f55
      boot(s, -1, [-0.22, 0.83, 0], [-0.09, -0.34, 0.19], [0.015, -0.69, 0.23], hide, leather, 0.161)
      boot(s, 1, [0.22, 0.82, 0], [0.13, -0.33, -0.055], [0.16, -0.68, -0.22], hide, leather, 0.165)
      const body = torso(s, [0, 1.15, 0], 0.475, skin, [-0.085, -0.19, -0.045])
      s.relief(body, hide, [[-0.43, 0.28], [-0.24, 0.38], [0.37, -0.19], [0.15, -0.28]], 0.074, [0, 0, 0.26])
      s.tube(body, 0xd69b60, [[-0.38, 0.27, 0.318], [-0.08, 0.064, 0.33], [0.31, -0.17, 0.315]], 0.022)
      belt(s, body, 0.397, hide, gold)
      tabard(s, body, [0.016, -0.27, 0.286], 0.147, 0.37, 0xc2484e, 0xe8ac68)
      const head = portrait(s, body, [0.027, 0.476, 0.06], skin, [0.21, 0.232, 0.182], [0.02, 0.18, -0.04])
      s.lathe(head, 0x635057, [0, 0, -0.032], [[0.205, -0.055], [0.235, 0.08], [0.214, 0.21], [0.1, 0.267], [0, 0.27]],
        undefined, 'metal')
      s.tube(head, gold, [[-0.205, 0.068, 0.065], [-0.119, 0.126, 0.176], [0, 0.103, 0.193],
        [0.119, 0.126, 0.176], [0.205, 0.068, 0.065]], 0.028, 'trim')
      const plume = s.joint(head, 'crest', [0, 0.215, 0])
      s.tube(plume, 0x952335, [[0, 0, 0.132], [-0.015, 0.144, 0.076], [0.015, 0.19, -0.07], [0.055, 0.085, -0.26]],
        [0.051, 0.077, 0.078, 0.018])
      for (const z of [0.09, 0.028, -0.033, -0.094]) {
        s.tube(plume, 0xd64942, [[-0.055, 0.089, z], [-0.007, 0.146, z - 0.034], [0.052, 0.1, z - 0.059]], 0.016)
      }
      const fist = reach(s, body, -1, [-0.405, 0.19, 0], [-0.16, 0.07, 0.15], [-0.215, 0.31, 0.28], skin, hide, 0.146)
      s.ellipsoid(fist, hide, [0, 0.036, 0.035], [0.178, 0.164, 0.133])
      for (const z of [-0.055, 0.02, 0.095]) s.ellipsoid(fist, gold, [-0.131, 0.091, z], [0.05, 0.045, 0.04], undefined, 'trim')
      const guard = reach(s, body, 1, [0.405, 0.17, 0], [0.105, -0.22, 0.015], [0.05, -0.29, 0.26], skin, hide, 0.157)
      s.bevel(guard, steel, [0.035, 0.11, -0.039], [0.24, 0.26, 0.3], [0.46, 0.14, 0], 'metal')
      pauldron(s, body, [0.37, 0.23, 0.015], [0.218, 0.116, 0.201], 1, 0xb28753, gold, 'trim')
    },
  },
  BGS_002: { // Soul Juggler
    height: 2.02, motion: 'hover', lift: 0.09,
    build(s) {
      const violet = 0x4d275f
      const navy = 0x292347
      const pink = 0xc181c4
      const body = torso(s, [0, 1.06, 0], 0.303, violet, [0.13, -0.11, 0.13])
      s.lathe(body, navy, [0, -0.22, 0], [[0.08, -0.66], [0.262, -0.54], [0.32, -0.29], [0.232, 0], [0.26, 0.08]])
      for (const side of sides) {
        s.relief(body, side < 0 ? 0x7f4f9e : 0x256a83,
          [[-0.24, 0.27], [0.19, 0.16], [0.13, -0.14], [0.06, -0.32], [-0.06, -0.22], [-0.16, -0.37]],
          0.045, [side * 0.107, -0.55, 0.173], [0.14, side * 0.39, side * 0.18])
        s.facet(body, pink, [side * 0.228, 0.02, 0.192], [0.076, 0.118, 0.035], [0, side * 0.6, 0])
      }
      const head = portrait(s, body, [0, 0.472, 0.04], 0x9e88ba, [0.165, 0.219, 0.154], [-0.19, 0.19, -0.17], 0x8cf8fe)
      s.ellipsoid(head, navy, [0, 0.056, -0.053], [0.193, 0.228, 0.16])
      s.torus(head, pink, [0, -0.166, 0.021], 0.176, 0.023, horizontal, 'trim')
      s.tube(head, violet, [[-0.106, 0.157, -0.009], [-0.215, 0.321, -0.03], [-0.301, 0.315, 0.045], [-0.358, 0.252, 0.071]],
        [0.115, 0.084, 0.045, 0.01])
      s.tube(head, 0x247e95, [[0.09, 0.168, -0.018], [0.198, 0.312, -0.031], [0.293, 0.317, 0.004], [0.347, 0.232, 0.044]],
        [0.118, 0.081, 0.041, 0.01])
      for (const side of sides) {
        s.ellipsoid(head, gold, [side * 0.352, 0.234, 0.059], [0.049, 0.049, 0.049], undefined, 'trim')
        const palm = reach(s, body, side, [side * 0.246, 0.165, 0], [side * 0.162, -0.145, 0.049],
          [side * 0.33, side < 0 ? 0.098 : 0.216, 0.21], side < 0 ? 0x247e95 : violet, pink)
        s.torus(palm, gold, [0, -0.021, -0.045], 0.083, 0.018, [0.85, 0, side * 0.57], 'trim')
      }
      for (const [x, y, z] of [[-0.666, 1.61, 0.29], [0.59, 1.86, 0.21], [0.218, 0.99, 0.56]] as const) {
        const soul = s.joint(s.root, 'orbit', [x, y, z])
        s.tube(soul, 0x3db4ba, [[-0.093, -0.017, -0.098], [-0.146, -0.035, -0.206], [-0.021, -0.105, -0.27]],
          [0.096, 0.057, 0.006])
        s.ellipsoid(soul, 0x4ee7db, [0, 0, 0], [0.113, 0.135, 0.097], undefined, 'glow')
        for (const side of sides) s.ellipsoid(soul, navy, [side * 0.045, 0.015, 0.087], [0.024, 0.044, 0.015],
          [0, 0, side * -0.41])
      }
    },
  },
  BGS_004: { // Wrath Weaver
    height: 1.91, motion: 'stalk',
    build(s) {
      const skin = 0x8d4654
      const cloth = 0x34283d
      boot(s, -1, [-0.187, 0.73, 0.049], [-0.103, -0.29, 0.19], [-0.12, -0.592, 0.05], cloth, 0x36212b, 0.14)
      boot(s, 1, [0.18, 0.73, -0.057], [0.13, -0.24, -0.09], [0.106, -0.592, -0.25], cloth, 0x36212b, 0.134)
      const body = torso(s, [0, 1.02, 0.123], 0.333, skin, [0.28, -0.22, -0.065])
      s.ellipsoid(body, cloth, [0, 0.17, -0.13], [0.34, 0.4, 0.198])
      s.tube(body, 0x581f31, [[-0.235, 0.192, 0.14], [-0.11, 0.084, 0.223], [0.238, -0.212, 0.155]], [0.081, 0.059, 0.044])
      s.tube(body, 0xec6954, [[0.24, 0.166, 0.157], [0.05, 0.082, 0.24], [-0.124, -0.141, 0.206]], [0.042, 0.047, 0.013])
      const head = portrait(s, body, [0, 0.435, 0.106], 0xa75962, [0.19, 0.208, 0.161], [-0.12, 0.09, 0], 0xff8b6d)
      s.facet(head, 0xec463d, [0, 0.132, 0.147], [0.048, 0.09, 0.037], undefined, 'glow')
      for (const side of sides) {
        s.tube(head, 0x3c2739, [[side * 0.135, 0.112, -0.015], [side * 0.259, 0.207, -0.018],
          [side * 0.318, 0.35, -0.069], [side * 0.25, 0.431, -0.139]], [0.087, 0.064, 0.037, 0.006])
        s.tube(head, ivory, [[side * 0.107, -0.145, 0.119], [side * 0.098, -0.106, 0.166],
          [side * 0.087, -0.064, 0.156]], [0.034, 0.023, 0.006])
      }
      const spindleHand = reach(s, body, -1, [-0.288, 0.13, 0.023], [-0.18, -0.22, 0.115], [-0.282, -0.039, 0.36],
        skin, 0x683748, 0.128)
      const spindle = s.group(spindleHand, [0, 0.044, 0.085], [-0.1, -0.17, -0.41])
      s.disc(spindle, 0x4d2935, [0, 0, 0], [0.098, 0.105, 0.53], undefined, 'metal')
      for (const y of [-0.21, 0.18]) s.disc(spindle, gold, [0, y, 0], [0.147, 0.147, 0.069], undefined, 'trim')
      for (const y of [-0.124, -0.063, 0, 0.062, 0.118]) {
        s.torus(spindle, 0xff5f53, [0, y, 0], 0.11, 0.019, [1.53, 0, y + 0.25], 'glow')
      }
      const claw = reach(s, body, 1, [0.295, 0.137, 0], [0.131, -0.203, 0.092], [0.18, -0.111, 0.39], skin, skin, 0.134)
      for (const x of [-0.08, 0, 0.08]) {
        s.tube(claw, 0x4e273a, [[x, 0.025, 0.043], [x * 1.4, 0.018, 0.162], [x * 1.2, -0.069, 0.211]],
          [0.037, 0.027, 0.006])
      }
      s.tube(body, 0xf06954, [[-0.48, 0.079, 0.4], [-0.189, -0.124, 0.535], [0.132, -0.117, 0.571], [0.439, 0.058, 0.403]],
        [0.015, 0.022, 0.025, 0.014], 'glow')
    },
  },
  BGS_009: { // Lightfang Enforcer
    height: 2.08, motion: 'stride',
    build(s) {
      const coat = 0x2e5272
      const plate = 0x9ab3c9
      const fur = 0xccc8be
      boot(s, -1, [-0.194, 0.864, 0.017], [-0.088, -0.32, 0.067], [-0.075, -0.727, 0.088], coat, steel)
      boot(s, 1, [0.198, 0.864, 0], [0.084, -0.327, 0.014], [0.08, -0.727, -0.124], coat, steel)
      const body = torso(s, [0, 1.18, 0], 0.395, coat, [0.025, 0.11, -0.029], 'cloth')
      s.relief(body, plate, [[-0.339, 0.22], [-0.16, 0.31], [0.17, 0.31], [0.344, 0.22], [0.237, -0.16],
        [0.01, -0.26], [-0.245, -0.142]], 0.091, [0, 0, 0.226], undefined, 'metal')
      s.relief(body, coat, [[-0.334, 0.231], [0.34, 0.22], [0.415, -0.53], [0.28, -0.692], [-0.37, -0.64]],
        0.064, [0, -0.14, -0.211], [0.32, 0, -0.07], 'cloth')
      gorget(s, body, plate, gold, 0.246)
      tabard(s, body, [0, 0.05, 0.3], 0.131, 0.66, coat, gold)
      s.facet(body, 0xffed91, [0, 0.027, 0.352], [0.085, 0.119, 0.034], undefined, 'trim')
      const head = s.joint(body, 'head', [0, 0.462, 0.03], 0, [0.041, -0.16, 0])
      s.ellipsoid(head, fur, [0, 0.016, 0], [0.218, 0.232, 0.183], undefined, 'hide')
      s.ellipsoid(head, 0x857c83, [0, -0.087, 0.158], [0.162, 0.116, 0.206], [0.19, 0, 0], 'hide')
      s.ellipsoid(head, 0x292530, [0, -0.027, 0.32], [0.084, 0.055, 0.058])
      for (const side of sides) {
        s.tube(head, fur, [[side * 0.119, 0.135, -0.026], [side * 0.187, 0.245, -0.032], [side * 0.229, 0.342, -0.067]],
          [0.084, 0.054, 0.013], 'hide')
        s.tube(head, 0x9a797b, [[side * 0.138, 0.172, 0.028], [side * 0.186, 0.237, 0.013], [side * 0.214, 0.29, -0.03]],
          [0.039, 0.031, 0.006])
        s.ellipsoid(head, 0x52434d, [side * 0.111, 0.064, 0.143], [0.069, 0.043, 0.052], [0.02, side * 0.28, side * 0.28])
        s.ellipsoid(head, 0xffdf8e, [side * 0.115, 0.059, 0.187], [0.035, 0.018, 0.021], undefined, 'glow')
        pauldron(s, body, [side * 0.386, 0.234, -0.005], [0.227, 0.154, 0.235], side, plate, gold)
      }
      reach(s, body, -1, [-0.354, 0.135, 0], [-0.145, -0.224, 0.066], [-0.043, -0.284, 0.216], plate, steel, 0.12)
      const grip = reach(s, body, 1, [0.352, 0.141, 0], [0.139, -0.185, -0.041], [0.182, -0.18, 0.252], plate, steel)
      const halberd = s.group(grip, [0.002, 0.035, 0.065], [0.08, 0.15, -0.105])
      pole(s, halberd, 0x46556b, -0.83, 0.71)
      s.facet(halberd, 0xffe590, [0.012, 0.802, 0], [0.111, 0.201, 0.073], undefined, 'trim')
      s.relief(halberd, plate, [[0.019, 0.24], [-0.18, 0.185], [-0.274, 0.115], [-0.263, -0.035],
        [-0.134, -0.115], [-0.163, -0.039], [0.013, 0.027]], 0.057, [0, 0.594, 0], undefined, 'metal')
      s.facet(halberd, 0xffed99, [0.015, 0.668, 0.069], [0.053, 0.073, 0.025], undefined, 'glow')
    },
  },
  BGS_012: { // Kangor's Apprentice
    height: 1.86, motion: 'stride',
    build(s) {
      const overalls = 0x2a6b6b
      const brass = 0xc78d52
      const cap = 0x744439
      boot(s, -1, [-0.188, 0.68, 0], [-0.08, -0.28, 0.14], [-0.134, -0.54, 0.154], overalls, cap, 0.15)
      boot(s, 1, [0.188, 0.68, 0], [0.128, -0.27, 0.01], [0.122, -0.54, -0.136], overalls, cap, 0.15)
      const body = torso(s, [0.02, 0.988, 0.02], 0.359, overalls, [0.06, 0.11, 0.08])
      s.bevel(body, cap, [0, -0.115, 0.217], [0.439, 0.383, 0.093])
      s.relief(body, 0x978266, [[-0.088, 0.079], [0.093, 0.083], [0.086, -0.049], [0.046, -0.086], [-0.078, -0.071]],
        0.038, [-0.089, -0.119, 0.272], [0, 0, 0.08])
      s.relief(body, 0x675444, [[-0.087, 0.027], [0.087, 0.034], [0.070, -0.017], [-0.059, -0.028]],
        0.019, [-0.089, -0.064, 0.290], [0, 0, 0.08])
      for (const x of [0.075, 0.131, 0.175]) {
        s.bevel(body, x > 0.1 ? steel : brass, [x, -0.101, 0.273], [0.030, 0.146, 0.032],
          [-0.15, 0.17, (x - 0.14) * 4], 'metal')
      }
      s.bevel(body, cap, [0.13, -0.145, 0.29], [0.167, 0.047, 0.03], [0, 0, 0.04])
      for (const side of sides) {
        s.tube(body, cap, [[side * 0.219, 0.277, -0.104], [side * 0.181, 0.3, 0.064],
          [side * 0.175, 0.171, 0.184], [side * 0.154, 0.039, 0.25]], 0.041)
        s.bevel(body, brass, [side * 0.16, 0.043, 0.274], [0.071, 0.072, 0.042], undefined, 'trim')
      }
      s.bevel(body, 0x35434b, [0, 0.036, -0.251], [0.59, 0.58, 0.279], undefined, 'metal')
      for (const side of sides) {
        s.disc(body, brass, [side * 0.167, 0.078, -0.417], [0.086, 0.102, 0.49], undefined, 'metal')
        for (const y of [-0.072, 0.022, 0.117, 0.207]) {
          s.torus(body, 0x53dacc, [side * 0.167, y, -0.417], 0.099, 0.019, horizontal, 'glow')
        }
        s.tube(body, steel, [[side * 0.167, 0.317, -0.417], [side * 0.221, 0.416, -0.337],
          [side * 0.266, 0.243, -0.173]], 0.036, 'metal')
      }
      const head = portrait(s, body, [0, 0.487, 0.049], 0xe2a280, [0.202, 0.227, 0.174], [-0.09, -0.19, 0.04])
      s.ellipsoid(head, cap, [0, 0.107, -0.048], [0.231, 0.195, 0.208])
      s.bevel(head, brass, [0, 0.169, 0.052], [0.427, 0.095, 0.357], [-0.21, 0, 0], 'metal')
      for (const side of sides) {
        s.disc(head, brass, [side * 0.108, 0.04, 0.164], [0.099, 0.099, 0.091], horizontal, 'metal')
        s.lathe(head, side < 0 ? 0x74d9ca : 0xc8eba9, [side * 0.108, 0.04, 0.210],
          [[0.078, 0], [0.075, 0.012], [0.049, 0.026], [0, 0.030]], horizontal, 'glow')
        s.facet(head, 0xf4ffdb, [side * 0.108 - 0.015, 0.065, 0.236], [0.027, 0.008, 0.006], [0, 0, 0.46], 'glow')
      }
      moustache(s, head, 0xb85c36, -0.113, 0.176, 0.165)
      reach(s, body, -1, [-0.302, 0.155, 0], [-0.135, -0.185, 0.07], [-0.09, -0.113, 0.295], overalls, cap)
      const grip = reach(s, body, 1, [0.318, 0.165, -0.017], [0.097, -0.073, 0.031], [0.238, 0.084, 0.25], overalls, cap, 0.117)
      const wrench = s.group(grip, [0.018, 0.041, 0.079], [0.18, -0.25, -0.21])
      s.bevel(wrench, steel, [0, 0.03, 0], [0.117, 0.61, 0.088], undefined, 'metal')
      s.torus(wrench, brass, [0.012, -0.291, 0], 0.067, 0.025, undefined, 'trim')
      s.relief(wrench, brass, [[-0.063, 0.04], [-0.185, 0.133], [-0.163, 0.33], [-0.08, 0.37], [-0.056, 0.212],
        [0.073, 0.218], [0.095, 0.367], [0.183, 0.318], [0.18, 0.133], [0.055, 0.04]], 0.091, [0, 0.235, 0],
      undefined, 'trim')
    },
  },
  BGS_017: { // Pack Leader
    height: 2.06, motion: 'prowl',
    build(s) {
      const skin = 0x83965f
      const pelt = 0x736154
      boot(s, -1, [-0.22, 0.81, 0.02], [-0.145, -0.26, 0.047], [-0.215, -0.673, -0.107], pelt, leather, 0.162)
      boot(s, 1, [0.198, 0.805, 0.04], [0.077, -0.31, 0.228], [0.046, -0.665, 0.251], pelt, leather, 0.164)
      const body = torso(s, [0, 1.126, 0.073], 0.415, skin, [0.18, 0.19, 0.09])
      s.ellipsoid(body, pelt, [-0.146, 0.11, -0.144], [0.424, 0.404, 0.243], [-0.26, 0, -0.24])
      for (let i = 0; i < 5; i++) {
        const x = -0.479 + i * 0.131
        s.tube(body, i % 2 ? 0xa3937e : 0x8f785f, [[x, 0.245, -0.208], [x - 0.027, 0.045, -0.338],
          [x + 0.026, -0.261 + Math.abs(x) * 0.24, -0.313]], [0.073, 0.065, 0.009])
      }
      const wolf = s.group(body, [-0.364, 0.29, 0.014], [-0.096, -0.56, 0.31])
      s.ellipsoid(wolf, 0x9d866e, [0, 0.024, 0], [0.18, 0.153, 0.16])
      s.ellipsoid(wolf, 0xbbab8b, [0, -0.041, 0.126], [0.106, 0.078, 0.159])
      s.ellipsoid(wolf, 0x392e2a, [0, -0.003, 0.272], [0.056, 0.041, 0.038])
      for (const side of sides) {
        s.tube(wolf, pelt, [[side * 0.112, 0.064, -0.045], [side * 0.124, 0.187, -0.081], [side * 0.111, 0.239, -0.133]],
          [0.064, 0.049, 0.01])
        s.ellipsoid(wolf, 0x50392e, [side * 0.087, 0.043, 0.136], [0.043, 0.031, 0.027], [0, 0, side * 0.29])
        s.tube(wolf, ivory, [[side * 0.063, -0.077, 0.198], [side * 0.059, -0.138, 0.187]], [0.028, 0.005])
      }
      belt(s, body, 0.351, leather, gold)
      const head = portrait(s, body, [0.081, 0.444, 0.077], skin, [0.204, 0.212, 0.172], [-0.04, -0.24, -0.065])
      s.ellipsoid(head, 0x32282b, [0, 0.13, -0.05], [0.191, 0.139, 0.149])
      s.tube(head, 0x3a2d2d, [[0.042, 0.163, -0.089], [0.104, 0.194, -0.258], [0.156, 0.117, -0.355]], [0.103, 0.066, 0.014])
      for (const side of sides) {
        s.tube(head, ivory, [[side * 0.105, -0.146, 0.121], [side * 0.118, -0.087, 0.202], [side * 0.13, -0.023, 0.187]],
          [0.037, 0.026, 0.008])
        s.tube(head, 0x5d7048, [[side * 0.047, 0.067, 0.172], [side * 0.144, 0.079, 0.148]], [0.032, 0.023])
      }
      const call = reach(s, body, -1, [-0.353, 0.129, -0.048], [-0.133, -0.163, 0.117], [-0.086, 0.05, 0.327], skin, leather, 0.133)
      s.tube(call, ivory, [[-0.015, 0.026, 0.029], [-0.161, 0.044, 0.131], [-0.262, 0.17, 0.153], [-0.282, 0.284, 0.137]],
        [0.048, 0.082, 0.097, 0.113])
      s.torus(call, gold, [-0.28, 0.283, 0.137], 0.107, 0.019, horizontal, 'trim')
      s.disc(call, 0x463123, [-0.28, 0.285, 0.137], [0.084, 0.084, 0.019])
      const grip = reach(s, body, 1, [0.377, 0.16, 0], [0.157, -0.192, -0.018], [0.205, -0.153, 0.215], skin, leather, 0.136)
      const crook = s.group(grip, [0.025, 0.019, 0.046], [0.15, -0.42, -0.21])
      pole(s, crook, 0x654232, -0.69, 0.685)
      s.tube(crook, 0xe2c7a1, [[0.008, 0.509, 0], [0.123, 0.627, 0.02], [0.143, 0.8, 0.055],
        [0.051, 0.889, 0.069], [-0.062, 0.835, 0.075]], [0.037, 0.054, 0.048, 0.033, 0.008])
      for (const x of [-0.044, 0.027, 0.101]) {
        s.tube(crook, gold, [[x, 0.579, 0.026], [x - 0.02, 0.519, 0.065], [x - 0.022, 0.452, 0.066]], 0.014, 'trim')
        s.facet(crook, 0x569992, [x - 0.022, 0.439, 0.066], [0.027, 0.045, 0.022])
      }
    },
  },
  BGS_022: { // Zapp Slywick
    height: 2.01, span: 1.96, motion: 'stalk',
    build(s) {
      const jacket = 0x83514a
      const copper = 0xd48948
      const coil = 0x50d7ff
      boot(s, -1, [-0.151, 0.728, 0.016], [-0.173, -0.242, 0.19], [-0.245, -0.59, 0.255], 0x34445a, 0x433740, 0.131)
      boot(s, 1, [0.173, 0.752, -0.04], [0.16, -0.276, -0.184], [0.277, -0.614, -0.35], 0x34445a, 0x433740, 0.131)
      const body = torso(s, [0, 1.075, 0.038], 0.294, jacket, [0.21, 0.34, 0.17])
      belt(s, body, 0.272, leather, copper)
      s.torus(body, 0xdd5239, [0, 0.313, 0.026], 0.187, 0.064, horizontal)
      s.relief(body, 0xcd4936, [[0.08, 0.18], [-0.08, 0.128], [-0.293, 0.167], [-0.429, 0.075], [-0.7, 0.133],
        [-0.618, 0.013], [-0.709, -0.037], [-0.436, -0.072], [-0.213, 0.022], [-0.023, -0.005]], 0.047,
      [0.035, 0.233, -0.156], [0.45, -0.47, -0.22])
      const head = portrait(s, body, [0.016, 0.47, 0.055], 0xc99475, [0.182, 0.225, 0.156], [-0.17, -0.32, 0.038])
      s.ellipsoid(head, 0xbac6c8, [-0.031, 0.093, -0.078], [0.196, 0.2, 0.139])
      for (let i = 0; i < 4; i++) {
        const x = -0.119 + i * 0.073
        s.tube(head, i % 2 ? 0xd6ddcf : 0xf0e5ce, [[x, 0.116, 0.11], [x - 0.027, 0.248, 0.063],
          [x - 0.081, 0.317 - i * 0.015, -0.065], [x - 0.118, 0.263, -0.169]], [0.066, 0.07, 0.053, 0.012])
      }
      s.bevel(head, leather, [0, 0.057, 0.137], [0.366, 0.091, 0.092], undefined, 'metal')
      for (const side of sides) {
        s.torus(head, copper, [side * 0.085, 0.055, 0.168], 0.079, 0.022, [0, side * 0.42, 0], 'trim')
        s.ellipsoid(head, coil, [side * 0.089, 0.056, 0.174], [0.064, 0.053, 0.039], [0, side * 0.42, 0], 'glow')
        const palm = reach(s, body, side, [side * 0.243, 0.141, 0.003], [side * 0.195, -0.171, -side * 0.07],
          [side * 0.306, -0.065, side * 0.203], jacket, leather)
        const blade = s.group(palm, [0, 0.036, 0.034], [side < 0 ? 1.08 : 0.32, side * -0.19, side * -0.55])
        s.bevel(blade, leather, [0, -0.12, 0], [0.088, 0.32, 0.083])
        s.bevel(blade, copper, [0, 0.025, 0], [0.223, 0.068, 0.112], undefined, 'trim')
        s.relief(blade, 0x8cb9d0, [[-0.061, 0], [-0.078, 0.189], [-0.17, 0.33], [-0.086, 0.289],
          [-0.037, 0.421], [0.12, 0.551], [0.103, 0.347], [0.07, 0.029]], 0.044, [0, 0.075, 0], undefined, 'metal')
        s.tube(blade, coil, [[-0.021, 0.153, 0.034], [0.043, 0.275, 0.04], [0.015, 0.303, 0.04], [0.08, 0.443, 0.034]],
          [0.016, 0.023, 0.015, 0.008], 'glow')
      }
    },
  },
  BGS_029: { // Shifter Zerus
    height: 1.91, motion: 'slither',
    build(s) {
      const jelly = 0x396fb0
      const violet = 0x6b51b6
      const aqua = 0x58e0cc
      s.lathe(s.root, 0x354785, [0, 0, -0.021], [[0, 0.032], [0.43, 0.032], [0.625, 0.091], [0.632, 0.167],
        [0.548, 0.259], [0.349, 0.333], [0.137, 0.343], [0, 0.35]])
      s.tube(s.root, jelly, [[-0.34, 0.18, -0.11], [-0.177, 0.618, -0.031], [0.145, 0.946, 0.03], [0.142, 1.274, 0.119]],
        [0.44, 0.423, 0.383, 0.235])
      s.ellipsoid(s.root, violet, [0.037, 0.61, 0.11], [0.451, 0.531, 0.415], [0.02, -0.18, -0.29])
      s.tube(s.root, aqua, [[-0.514, 0.19, 0.217], [-0.253, 0.337, 0.529], [0.125, 0.524, 0.483],
        [0.352, 0.744, 0.402], [0.377, 0.95, 0.25]], [0.016, 0.055, 0.078, 0.056, 0.012])
      const morph = s.joint(s.root, 'head', [0.162, 1.302, 0.097], 0, [-0.07, -0.18, -0.24])
      s.ellipsoid(morph, jelly, [0, -0.04, 0], [0.297, 0.331, 0.281])
      s.ellipsoid(morph, 0x262850, [0.038, 0.041, 0.238], [0.191, 0.159, 0.091])
      s.ellipsoid(morph, 0x9dfad8, [0.037, 0.047, 0.296], [0.152, 0.117, 0.056], undefined, 'glow')
      s.ellipsoid(morph, 0x302e5f, [0.056, 0.045, 0.341], [0.043, 0.099, 0.025])
      s.ellipsoid(morph, 0xf1ffec, [0.013, 0.098, 0.345], [0.032, 0.026, 0.017], undefined, 'glow')
      const crest = s.joint(morph, 'crest', [0, 0.17, -0.012])
      for (const [x, y, z, size] of [[-0.205, 0.14, -0.014, 0.12], [-0.057, 0.253, -0.056, 0.174],
        [0.112, 0.204, -0.086, 0.13], [0.247, 0.091, -0.052, 0.097]] as const) {
        s.tube(crest, violet, [[x * 0.62, -0.062, 0.017], [x, y * 0.47, z], [x + 0.036, y, z - 0.053]],
          [size * 0.65, size * 0.46, 0.012])
        s.facet(crest, aqua, [x + 0.036, y, z - 0.053], [size * 0.35, size * 0.55, size * 0.36], [0.1, 0.28, -0.37], 'glow')
      }
      const arm = s.joint(s.root, 'arm', [-0.326, 0.523, 0.125], -1)
      s.tube(arm, jelly, [[0, 0, 0], [-0.165, 0.072, 0.09], [-0.277, 0.344, 0.155], [-0.296, 0.459, 0.239]],
        [0.147, 0.138, 0.092, 0.075])
      for (const offset of [-0.077, 0, 0.081]) {
        s.tube(arm, 0x7a71ce, [[-0.287 + offset * 0.47, 0.416, 0.245], [-0.326 + offset, 0.548, 0.315],
          [-0.318 + offset, 0.588 - Math.abs(offset), 0.371]], [0.046, 0.035, 0.009])
      }
      const tail = s.joint(s.root, 'tail', [0.26, 0.247, -0.23], 1)
      s.tube(tail, violet, [[0, 0, 0], [0.282, 0.024, -0.064], [0.495, 0.234, -0.1], [0.461, 0.391, -0.021]],
        [0.176, 0.134, 0.097, 0.016])
      for (const [x, y, z, r] of [[-0.29, 0.708, 0.356, 0.067], [-0.186, 0.812, 0.365, 0.042],
        [0.364, 0.353, 0.369, 0.062], [0.514, 0.158, 0.207, 0.073], [-0.399, 0.125, 0.426, 0.067],
        [0.176, 0.163, -0.514, 0.084], [-0.488, 0.175, -0.304, 0.127]] as const) {
        s.ellipsoid(s.root, aqua, [x, y, z], [r, r * 0.81, r * 0.73])
        s.ellipsoid(s.root, 0xb4f5db, [x - r * 0.15, y + r * 0.4, z + r * 0.44], [r * 0.35, r * 0.24, r * 0.23], undefined, 'glow')
      }
    },
  },
  BGS_035: { // Waxrider Togwaggle
    height: 2.07, motion: 'stride',
    build(s) {
      const hide = 0x6b4241
      const skin = 0xbb8065
      const wax = 0xffcb6f
      boot(s, -1, [-0.178, 0.63, 0], [-0.057, -0.197, 0.133], [-0.092, -0.49, 0.14], hide, leather, 0.148)
      boot(s, 1, [0.175, 0.63, -0.007], [0.121, -0.218, -0.022], [0.104, -0.49, -0.127], hide, leather, 0.143)
      const body = torso(s, [0, 0.934, 0.038], 0.334, hide, [0.084, 0.11, -0.095])
      s.relief(body, 0xa76748, [[-0.256, 0.207], [-0.098, 0.286], [0.219, 0.229], [0.267, 0.095], [0.096, -0.211],
        [-0.151, -0.209]], 0.076, [0, 0, 0.182], undefined, 'metal')
      for (const y of [-0.132, -0.047, 0.038, 0.126]) {
        s.tube(body, 0xde9b56, [[-0.173, y + 0.021, 0.229], [0, y, 0.259], [0.166, y + 0.049, 0.232]], 0.021, 'trim')
      }
      belt(s, body, 0.29, leather, gold)
      const head = portrait(s, body, [0, 0.397, 0.074], skin, [0.216, 0.212, 0.167], [-0.02, -0.2, 0.07], 0xffde8b)
      pointedEars(s, head, skin, 0.191, -0.023, 0.16)
      s.ellipsoid(head, skin, [0.003, -0.091, 0.177], [0.11, 0.08, 0.127])
      moustache(s, head, 0xf2d9be, -0.112, 0.218, 0.157)
      for (const x of [-0.056, 0.055]) s.bevel(head, ivory, [x, -0.178, 0.165], [0.046, 0.074, 0.041])
      s.lathe(head, 0x593844, [0, 0, -0.025], [[0.231, 0.071], [0.259, 0.098], [0.24, 0.142], [0.183, 0.248],
        [0.08, 0.274], [0, 0.275]], undefined, 'metal')
      const candle = s.joint(head, 'crest', [0.014, 0.221, 0.007], 0, [0.13, 0, -0.122])
      s.lathe(candle, wax, [0, 0, 0], [[0.124, 0], [0.12, 0.082], [0.084, 0.174], [0.097, 0.251], [0.064, 0.268], [0, 0.245]])
      for (const [x, y, z] of [[-0.084, -0.042, 0.068], [0.075, 0.01, 0.084], [0.091, 0.056, -0.069]] as const) {
        s.tube(candle, wax, [[x * 0.84, 0.2, z * 0.82], [x, 0.103, z], [x * 1.28, y, z * 1.16]], [0.026, 0.033, 0.012])
      }
      s.tube(candle, 0x4c3028, [[0, 0.229, 0], [0.007, 0.29, -0.012]], 0.02)
      s.tube(candle, 0xff7533, [[0.009, 0.272, -0.012], [0.027, 0.343, -0.018], [-0.01, 0.434, -0.019]],
        [0.044, 0.068, 0.006], 'glow')
      s.ellipsoid(candle, 0xfff0a2, [0.017, 0.312, 0.001], [0.043, 0.057, 0.04], undefined, 'glow')
      const mining = reach(s, body, 1, [0.28, 0.121, 0], [0.143, -0.129, -0.07], [0.234, 0.015, 0.231], hide, leather, 0.119)
      const pick = s.group(mining, [0, 0.018, 0.059], [0.17, 0.39, -0.36])
      pole(s, pick, 0x714733, -0.6, 0.49)
      s.relief(pick, 0x95525c, [[-0.404, -0.042], [-0.29, 0.096], [-0.128, 0.143], [0.059, 0.133], [0.257, 0.005],
        [0.349, -0.148], [0.192, -0.085], [0.06, -0.04], [-0.127, -0.002], [-0.278, -0.009]], 0.079, [0, 0.468, 0],
      undefined, 'metal')
      s.facet(pick, 0xffae47, [0, 0.497, 0.054], [0.069, 0.069, 0.036], undefined, 'glow')
      const guard = reach(s, body, -1, [-0.28, 0.13, 0.02], [-0.113, -0.213, 0.094], [-0.136, -0.154, 0.266], hide, leather)
      const buckler = shield(s, guard, [[-0.19, 0.17], [0.055, 0.243], [0.226, 0.092], [0.152, -0.178], [-0.103, -0.23],
        [-0.237, -0.033]], [0, 0, 0.096], [-0.17, -0.27, 0.15], gold, 0x843b42)
      s.relief(buckler, 0xe9ad5a, [[-0.139, -0.112], [-0.039, 0.001], [-0.092, 0.092], [0.061, 0.053],
        [0.033, 0.134], [0.155, 0.055], [0.097, -0.022], [0.033, -0.04], [0.057, -0.099]], 0.041, [0, 0, 0.102],
      undefined, 'trim')
    },
  },
  BGS_040: { // Nadina the Red
    height: 2.16, span: 1.94, lift: 0.05, motion: 'hover',
    build(s) {
      const red = 0xae3945
      const velvet = 0x602238
      const plate = 0xcf7657
      const skin = 0xe7ad8b
      const body = torso(s, [0, 1.116, 0], 0.286, red, [-0.096, -0.11, 0.051])
      s.lathe(body, velvet, [0, -0.194, 0], [[0.254, -0.853], [0.388, -0.746], [0.37, -0.596], [0.278, -0.357],
        [0.227, -0.095], [0.25, 0.04]])
      s.torus(body, plate, [0, -0.863, 0], 0.369, 0.029, horizontal, 'trim')
      tabard(s, body, [0, 0.058, 0.202], 0.148, 0.943, red, gold)
      gorget(s, body, plate, gold, 0.219)
      const head = portrait(s, body, [0, 0.467, 0.036], skin, [0.172, 0.223, 0.154], [0.042, 0.049, 0.034], 0xffd990)
      s.ellipsoid(head, 0x731f31, [0, 0.051, -0.075], [0.194, 0.249, 0.159])
      pointedEars(s, head, skin, 0.155, 0.011, 0.082)
      for (const side of sides) {
        s.tube(head, 0xaa3243, [[side * 0.071, 0.152, 0.095], [side * 0.143, 0.113, 0.097],
          [side * 0.177, -0.123, -0.042], [side * 0.12, -0.333, -0.101]], [0.079, 0.069, 0.057, 0.012])
        s.tube(head, gold, [[side * 0.137, 0.139, -0.03], [side * 0.218, 0.264, -0.076],
          [side * 0.259, 0.365, -0.151]], [0.064, 0.04, 0.009], 'trim')
        const mantle = s.joint(body, 'wing', [side * 0.175, 0.211, -0.106], side, [0.24, side * 0.41, 0])
        s.relief(mantle, velvet, [[0, -0.11], [side * 0.09, 0.23], [side * 0.28, 0.404], [side * 0.487, 0.372],
          [side * 0.64, 0.443], [side * 0.53, 0.073], [side * 0.339, 0.153], [side * 0.252, -0.079],
          [side * 0.12, -0.04]], 0.053, [0, 0, 0])
        for (const [x, y] of [[0.28, 0.404], [0.64, 0.443], [0.53, 0.073], [0.252, -0.079]] as const) {
          s.tube(mantle, plate, [[0, -0.09, 0.026], [side * x * 0.61, y * 0.61, 0.048], [side * x, y, 0.02]],
            [0.038, 0.027, 0.007], 'trim')
        }
      }
      s.facet(head, 0xff694c, [0, 0.135, 0.141], [0.039, 0.083, 0.035], undefined, 'glow')
      const blessing = reach(s, body, -1, [-0.241, 0.151, 0.016], [-0.179, -0.159, 0.055], [-0.264, 0.016, 0.203], red, skin, 0.11)
      s.torus(blessing, 0xffd581, [0, 0.126, 0.12], 0.119, 0.019, [0.4, -0.29, 0.4], 'glow')
      s.facet(blessing, 0xffaa57, [0, 0.126, 0.13], [0.06, 0.097, 0.044], [0.14, -0.29, 0.19], 'glow')
      const grip = reach(s, body, 1, [0.241, 0.15, 0.018], [0.133, -0.203, 0.013], [0.178, -0.067, 0.232], red, plate)
      const drake = s.group(grip, [0.014, 0.017, 0.043], [0.16, 0.16, -0.18])
      pole(s, drake, velvet, -0.78, 0.66)
      s.tube(drake, plate, [[-0.028, 0.445, 0.04], [-0.169, 0.563, 0.084], [-0.172, 0.706, 0.034],
        [-0.076, 0.8, 0.015], [0.057, 0.8, 0.057]], [0.038, 0.05, 0.06, 0.072, 0.037], 'trim')
      s.tube(drake, gold, [[-0.119, 0.801, 0.015], [-0.148, 0.9, -0.013], [-0.12, 0.974, -0.032]], [0.034, 0.025, 0.008], 'trim')
      s.facet(drake, 0xffae55, [0.03, 0.648, 0.105], [0.086, 0.117, 0.059], undefined, 'glow')
    },
  },
  CFM_610: { // Crystalweaver
    height: 2.02, motion: 'stride',
    build(s) {
      const robe = 0x702b63
      const wrap = 0x3d254c
      const skin = 0xb3869e
      const crystal = 0xe762e0
      boot(s, -1, [-0.167, 0.744, 0], [-0.061, -0.31, 0.121], [-0.115, -0.607, 0.123], wrap, 0x523251)
      boot(s, 1, [0.176, 0.744, 0], [0.096, -0.309, -0.022], [0.13, -0.607, -0.106], wrap, 0x523251)
      const body = torso(s, [0, 1.087, 0.051], 0.347, robe, [0.03, -0.28, 0.105])
      s.lathe(body, robe, [0, -0.237, 0], [[0.295, -0.477], [0.314, -0.309], [0.284, -0.124], [0.248, 0.03]])
      tabard(s, body, [0.01, 0.095, 0.226], 0.119, 0.715, wrap, 0xbd719d)
      s.facet(body, crystal, [0.017, 0.041, 0.284], [0.085, 0.128, 0.044], [0, 0, 0.08], 'glow')
      const head = portrait(s, body, [0, 0.469, 0.012], skin, [0.174, 0.223, 0.157], [0.083, -0.25, -0.12], 0xffaaf0)
      s.ellipsoid(head, wrap, [0, 0.072, -0.071], [0.217, 0.264, 0.175])
      s.tube(head, robe, [[-0.174, -0.13, 0.052], [-0.18, 0.133, 0.089], [0, 0.291, 0.067],
        [0.157, 0.165, 0.092], [0.177, -0.113, 0.059]], [0.052, 0.047, 0.051, 0.048, 0.052])
      s.ellipsoid(head, 0x4e3659, [0, -0.131, 0.123], [0.164, 0.088, 0.088])
      s.facet(head, 0xee91cb, [0, 0.215, 0.143], [0.065, 0.087, 0.043], undefined, 'trim')
      const basket = reach(s, body, -1, [-0.282, 0.127, 0], [-0.124, -0.201, 0.066], [-0.172, -0.108, 0.338], robe, skin, 0.113)
      s.lathe(basket, 0x704469, [0, 0.07, 0.035], [[0.064, -0.026], [0.142, 0.009], [0.212, 0.128], [0.182, 0.141],
        [0.087, 0.048], [0, 0.044]], undefined, 'metal')
      s.torus(basket, gold, [0, 0.202, 0.035], 0.195, 0.024, horizontal, 'trim')
      for (const [x, y, z, h] of [[-0.071, 0.32, 0.067, 0.168], [0.058, 0.283, 0.041, 0.12],
        [0.007, 0.374, -0.05, 0.218], [0.114, 0.254, 0.102, 0.093]] as const) {
        s.facet(basket, crystal, [x, y, z], [0.067, h, 0.065], [z * 3, x * 4, x * -5], 'glow')
      }
      const draw = reach(s, body, 1, [0.295, 0.146, 0], [0.177, -0.025, 0.084], [0.216, 0.192, 0.216], robe, skin, 0.115)
      const needle = s.group(draw, [0, 0.053, 0.066], [0.2, -0.65, 0.68])
      s.tube(needle, gold, [[0.006, -0.343, 0], [0, 0.061, 0], [-0.009, 0.311, 0.042]], [0.016, 0.034, 0.008], 'trim')
      s.torus(needle, gold, [0, -0.332, 0], 0.057, 0.017, undefined, 'trim')
      s.facet(needle, 0xff9adc, [0, 0.308, 0.046], [0.038, 0.114, 0.035], undefined, 'glow')
      s.tube(body, 0xffa6ec, [[-0.373, 0.262, 0.362], [-0.109, 0.405, 0.44], [0.16, 0.371, 0.393],
        [0.37, 0.47, 0.349]], [0.011, 0.017, 0.018, 0.009], 'glow')
    },
  },
  CFM_816: { // Virmen Sensei
    height: 2.17, motion: 'bound',
    build(s) {
      const fur = 0xb89471
      const cuff = 0xe0c2a0
      const cloth = 0x497457
      boot(s, -1, [-0.191, 0.654, -0.023], [-0.12, -0.263, 0.159], [-0.149, -0.516, 0.211], cloth, cuff, 0.146)
      boot(s, 1, [0.159, 0.661, 0.022], [0.214, -0.207, -0.114], [0.307, -0.487, -0.247], cloth, cuff, 0.143)
      const body = torso(s, [0, 0.957, 0.039], 0.332, cloth, [0.113, -0.37, -0.112])
      s.ellipsoid(body, cuff, [0, -0.021, 0.162], [0.217, 0.285, 0.137])
      s.tube(body, 0xe2ad6d, [[-0.25, 0.219, 0.11], [-0.152, 0.091, 0.231], [0.019, -0.087, 0.295], [0.235, -0.229, 0.166]],
        [0.054, 0.058, 0.063, 0.05])
      s.torus(body, 0x9e5a42, [0, -0.235, 0.022], 0.251, 0.054, horizontal)
      s.tube(body, 0xa95e4b, [[0.107, -0.219, 0.237], [0.231, -0.377, 0.285], [0.179, -0.511, 0.306]], [0.051, 0.048, 0.022])
      s.ellipsoid(body, 0xe5d0b8, [0, -0.301, -0.257], [0.137, 0.139, 0.13])
      const head = portrait(s, body, [0, 0.399, 0.059], fur, [0.221, 0.207, 0.171], [-0.078, 0.21, -0.012])
      for (const side of sides) {
        const bend = side < 0 ? 0.488 : 0.39
        s.tube(head, fur, [[side * 0.106, 0.118, -0.04], [side * 0.167, 0.322, -0.053],
          [side * 0.221, bend + 0.107, -0.078], [side * 0.283, bend + 0.164, -0.122]], [0.093, 0.089, 0.074, 0.024])
        s.tube(head, 0xe0a092, [[side * 0.142, 0.234, 0.022], [side * 0.174, 0.363, 0.021],
          [side * 0.224, bend + 0.072, -0.012], [side * 0.263, bend + 0.13, -0.085]], [0.043, 0.049, 0.044, 0.009])
        s.ellipsoid(head, cuff, [side * 0.084, -0.11, 0.155], [0.111, 0.074, 0.105])
        s.bevel(head, ivory, [side * 0.038, -0.17, 0.219], [0.059, 0.088, 0.041], [0.08, 0, side * 0.09])
        s.tube(head, ivory, [[side * 0.121, -0.073, 0.199], [side * 0.276, -0.103, 0.233],
          [side * 0.362, -0.141, 0.223]], [0.014, 0.011, 0.005])
      }
      s.ellipsoid(head, 0x704444, [0, -0.057, 0.238], [0.062, 0.046, 0.041])
      s.torus(head, 0x846735, [0, 0.147, 0.018], 0.215, 0.033, [1.43, 0.08, 0])
      const palm = reach(s, body, -1, [-0.264, 0.118, 0.015], [-0.25, -0.063, 0.032], [-0.285, 0.154, 0.211], cloth, fur)
      for (const x of [-0.063, 0, 0.064]) {
        s.tube(palm, fur, [[x, 0.047, 0.032], [x * 1.2, 0.148 - Math.abs(x) * 0.31, 0.056],
          [x * 1.27, 0.176 - Math.abs(x) * 0.31, 0.034]], [0.033, 0.025, 0.015])
      }
      const grip = reach(s, body, 1, [0.264, 0.119, 0.04], [0.12, -0.203, 0.03], [0.218, -0.124, 0.237], cloth, fur)
      const reed = s.group(grip, [0.025, 0.028, 0.063], [0.48, -0.51, -0.52])
      s.tube(reed, 0x9c7a41, [[-0.037, -0.537, 0], [0, 0, 0], [0.023, 0.519, 0.047], [0.001, 0.756, 0.135]],
        [0.046, 0.044, 0.034, 0.012])
      for (const y of [-0.44, -0.282, -0.128, 0.089, 0.26, 0.462]) {
        s.torus(reed, 0xe1b778, [0.014, y, 0.012], 0.044, 0.015, horizontal)
      }
      leaf(s, reed, [0.019, 0.487, 0.041], [0.14, 0.3, -0.64], 0.07, 0.28, 0x779c58, 0xc6ca78)
    },
  },
  DAL_575: { // Khadgar
    height: 2.11, motion: 'stride',
    build(s) {
      const blue = 0x294e8d
      const midnight = 0x292e54
      const silver = 0xd7d9d3
      const skin = 0xd5a080
      boot(s, -1, [-0.158, 0.766, 0.009], [-0.066, -0.307, 0.211], [-0.091, -0.629, 0.172], midnight, leather)
      boot(s, 1, [0.171, 0.766, 0.014], [0.073, -0.318, 0.019], [0.094, -0.63, -0.137], midnight, leather)
      const body = torso(s, [0, 1.133, 0], 0.346, blue, [0.032, -0.12, -0.045])
      const cape = [
        [[-0.265, 0.239, -0.133], [-0.139, 0.264, -0.220], [0, 0.241, -0.257],
          [0.139, 0.257, -0.221], [0.261, 0.223, -0.136]],
        [[-0.291, -0.061, -0.238], [-0.151, -0.035, -0.318], [0, -0.027, -0.294],
          [0.155, -0.045, -0.332], [0.294, -0.079, -0.236]],
        [[-0.359, -0.40, -0.325], [-0.182, -0.407, -0.399], [0.006, -0.421, -0.342],
          [0.193, -0.420, -0.435], [0.338, -0.414, -0.352]],
        [[-0.383, -0.689, -0.372], [-0.205, -0.747, -0.450], [0, -0.793, -0.383],
          [0.206, -0.811, -0.451], [0.366, -0.733, -0.412]],
      ] as const
      s.ribbon(body, midnight, cape, 'matte', 0.048)
      for (const [outer, inner] of [[0, 1], [4, 3]] as const) {
        s.ribbon(body, gold, cape.map(row => {
          const [x, y, z] = row[outer]
          const [ix, iy, iz] = row[inner]
          return [[x, y, z - 0.026], [x + (ix - x) * 0.16, y + (iy - y) * 0.16, z + (iz - z) * 0.16 - 0.026]]
        }), 'trim', 0.018)
      }
      gorget(s, body, blue, gold, 0.268)
      belt(s, body, 0.302, midnight, gold)
      tabard(s, body, [0, -0.222, 0.232], 0.144, 0.681, blue, gold)
      s.torus(body, gold, [0, 0.118, 0.249], 0.117, 0.018, undefined, 'trim')
      s.facet(body, 0x83c7fd, [0, 0.118, 0.264], [0.063, 0.101, 0.037], undefined, 'glow')
      const head = portrait(s, body, [0, 0.45, 0.028], skin, [0.182, 0.221, 0.154], [0.068, 0.14, 0.014])
      s.ellipsoid(head, silver, [0, 0.116, -0.047], [0.191, 0.157, 0.162])
      for (const side of sides) {
        s.tube(head, silver, [[side * 0.054, 0.192, 0.108], [side * 0.144, 0.178, 0.079],
          [side * 0.183, 0.012, -0.019], [side * 0.129, -0.18, -0.119]], [0.06, 0.059, 0.06, 0.02])
        s.tube(head, 0xfcf2d9, [[side * 0.053, 0.08, 0.15], [side * 0.121, 0.102, 0.139]], [0.024, 0.013])
      }
      s.tube(head, silver, [[0, -0.124, 0.143], [0.011, -0.241, 0.169], [0.059, -0.373, 0.173]], [0.146, 0.112, 0.019])
      moustache(s, head, 0xf2e3ca, -0.079, 0.169, 0.149)
      const cast = reach(s, body, -1, [-0.278, 0.126, 0], [-0.142, -0.093, 0.087], [-0.268, 0.045, 0.253], blue, skin, 0.118)
      for (const side of sides) {
        const seal = s.joint(cast, 'orbit', [0.005 + side * 0.123, 0.19 + side * 0.041, 0.068], side)
        s.torus(seal, 0x70c7ff, [0, 0, 0], 0.073, 0.017, [0.65, 0, side * 0.31], 'glow')
        s.facet(seal, 0xbfcfff, [0, 0, 0], [0.036, 0.064, 0.026], undefined, 'glow')
      }
      const grip = reach(s, body, 1, [0.285, 0.136, 0.003], [0.163, -0.214, 0.023], [0.208, -0.095, 0.202], blue, midnight, 0.121)
      const staff = s.group(grip, [0.02, 0.031, 0.064], [0.11, 0.26, -0.171])
      pole(s, staff, 0x634139, -0.827, 0.694, 0.047)
      s.ellipsoid(staff, midnight, [0, 0.75, 0], [0.108, 0.17, 0.103], [-0.23, 0, -0.21])
      s.ellipsoid(staff, steel, [0.02, 0.855, 0.068], [0.087, 0.089, 0.101])
      s.tube(staff, gold, [[0.02, 0.85, 0.105], [0.047, 0.846, 0.177], [0.05, 0.79, 0.208]], [0.054, 0.039, 0.009], 'trim')
      for (const side of sides) {
        s.tube(staff, midnight, [[side * 0.049, 0.741, -0.003], [side * 0.148, 0.884, -0.06],
          [side * 0.251, 0.976, -0.153]], [0.062, 0.059, 0.008])
        s.tube(staff, steel, [[side * 0.071, 0.664, -0.03], [side * 0.159, 0.771, -0.093],
          [side * 0.256, 0.839, -0.172]], [0.048, 0.049, 0.007])
        s.ellipsoid(staff, 0x93d5fd, [side * 0.037 + 0.02, 0.853, 0.147], [0.02, 0.02, 0.016], undefined, 'glow')
      }
    },
  },
  DS1_070: { // Houndmaster
    height: 1.95, motion: 'stride',
    build(s) {
      const red = 0x903938
      const hide = 0x4c3230
      boot(s, -1, [-0.183, 0.804, 0], [-0.118, -0.307, 0.169], [-0.193, -0.662, 0.197], 0x71504a, hide, 0.139)
      boot(s, 1, [0.189, 0.804, -0.022], [0.105, -0.273, -0.087], [0.124, -0.663, -0.221], 0x71504a, hide, 0.141)
      const body = torso(s, [0, 1.099, 0.016], 0.373, red, [0.062, 0.27, 0.063])
      for (const side of sides) {
        s.relief(body, hide, [[0.066, 0.155], [side * 0.26, 0.159], [side * 0.348, -0.347], [side * 0.228, -0.498],
          [side * 0.078, -0.427]], 0.075, [0, -0.205, -0.206], [0.23, 0, side * -0.07])
        s.tube(body, 0xbe855c, [[side * 0.074, 0.031, 0.237], [side * 0.217, 0.208, 0.192],
          [side * 0.183, 0.306, 0.015]], [0.036, 0.07, 0.053])
        for (const y of [-0.113, -0.016, 0.058]) {
          s.ellipsoid(body, gold, [side * 0.144, y, 0.23], [0.028, 0.027, 0.024], undefined, 'trim')
        }
      }
      belt(s, body, 0.33, hide, gold)
      const head = portrait(s, body, [0, 0.438, 0.041], 0xcd956c, [0.181, 0.224, 0.159], [-0.055, 0.211, -0.047])
      s.ellipsoid(head, 0x513535, [0, 0.017, -0.089], [0.189, 0.216, 0.111])
      moustache(s, head, 0x513535, -0.091, 0.176, 0.154)
      s.ellipsoid(head, 0x513535, [0, -0.168, 0.107], [0.126, 0.096, 0.083])
      s.lathe(head, hide, [0, 0, -0.033], [[0.314, 0.044], [0.352, 0.064], [0.35, 0.098], [0.201, 0.122],
        [0.166, 0.269], [0.09, 0.287], [0, 0.289]], [0.025, 0, -0.057])
      s.tube(head, gold, [[-0.351, 0.098, -0.121], [-0.191, 0.147, 0.178], [0, 0.176, 0.132],
        [0.193, 0.147, 0.183], [0.34, 0.104, -0.115]], 0.026, 'trim')
      leaf(s, head, [-0.218, 0.115, 0.014], [0.03, -0.52, 0.46], 0.067, 0.33, 0xb4473a, 0xe18054)
      const pull = reach(s, body, -1, [-0.313, 0.132, 0.012], [-0.138, -0.177, 0.08], [-0.185, -0.062, 0.244], red, hide, 0.12)
      s.torus(pull, 0xc18756, [0.015, 0.025, 0.055], 0.103, 0.028, [0.08, -0.22, -0.6])
      for (let i = 0; i < 8; i++) {
        const t = i / 7
        s.torus(pull, i % 2 ? steel : 0x929da0, [-0.025 - 0.194 * t, -0.015 - 0.48 * t, 0.127 + 0.281 * t],
          0.047, 0.014, [i % 2 ? 0.13 : 1.23, 0.21, -0.38], 'metal')
      }
      s.torus(pull, 0xc28756, [-0.211, -0.534, 0.447], 0.111, 0.032, [0.77, -0.19, 0.64])
      s.bevel(pull, gold, [-0.139, -0.51, 0.508], [0.061, 0.087, 0.048], [0.4, 0.12, -0.44], 'trim')
      const grip = reach(s, body, 1, [0.31, 0.139, -0.014], [0.115, -0.164, -0.093], [0.115, -0.185, 0.199], red, hide, 0.116)
      const horn = s.group(grip, [0.041, 0, 0.093], [0.25, -0.11, -0.49])
      s.tube(horn, 0xc19a78, [[0, 0.146, 0], [0.063, 0.009, 0.022], [0.091, -0.171, 0.045],
        [0.19, -0.231, 0.067]], [0.037, 0.056, 0.086, 0.123])
      s.torus(horn, gold, [0.192, -0.23, 0.066], 0.104, 0.021, [0.403, 1.27, 0], 'trim')
      s.disc(horn, hide, [0.195, -0.23, 0.063], [0.083, 0.083, 0.021], [0.22, 0.48, 1.16])
    },
  },
  EX1_093: { // Defender of Argus
    height: 2.14, span: 1.94, motion: 'stride',
    build(s) {
      const violet = 0x635781
      const plate = 0x6f90ab
      const lumen = 0xa9a8ff
      for (const side of sides) {
        const leg = s.joint(s.root, 'leg', [side * 0.22, 0.87, 0], side)
        s.tube(leg, violet, [[0, 0, 0], [side * 0.108, -0.311, 0.105],
          [side * 0.16, -0.515, -0.041], [side * 0.174, -0.711, 0.013]], [0.157, 0.13, 0.125, 0.123])
        s.ellipsoid(leg, plate, [side * 0.114, -0.313, 0.136], [0.142, 0.167, 0.111], undefined, 'metal')
        for (const x of [-0.062, 0.062]) {
          s.bevel(leg, steel, [side * 0.173 + x, -0.768, 0.064], [0.118, 0.177, 0.261], [0, side * 0.17, 0], 'metal')
        }
      }
      const body = torso(s, [0, 1.189, -0.006], 0.427, violet, [0.056, 0, 0])
      s.relief(body, plate, [[-0.36, 0.183], [0, 0.266], [0.36, 0.183], [0.301, -0.078], [0.09, -0.239],
        [-0.09, -0.239], [-0.301, -0.078]], 0.091, [0, 0, 0.25], undefined, 'metal')
      s.facet(body, lumen, [0, 0.072, 0.321], [0.114, 0.119, 0.048], undefined, 'glow')
      gorget(s, body, plate, 0xb6b6c7, 0.254)
      tabard(s, body, [0, -0.199, 0.309], 0.15, 0.53, violet, 0xb0a0d4)
      const head = portrait(s, body, [0, 0.468, 0.027], 0xac9bc1, [0.18, 0.223, 0.15], [-0.046, 0, 0], 0xcdfaff)
      s.relief(head, steel, [[-0.168, 0.071], [-0.107, 0.225], [0, 0.277], [0.11, 0.229], [0.17, 0.072],
        [0.04, 0.109], [0, 0.041], [-0.046, 0.107]], 0.066, [0, 0, 0.106], undefined, 'metal')
      for (const side of sides) {
        s.tube(head, 0x847284, [[side * 0.111, -0.14, 0.085], [side * 0.133, -0.258, 0.108],
          [side * 0.178, -0.341, 0.151]], [0.039, 0.033, 0.007])
        s.tube(head, 0xb6a8ba, [[side * 0.136, 0.138, -0.013], [side * 0.195, 0.246, -0.06],
          [side * 0.168, 0.338, -0.113]], [0.079, 0.059, 0.013])
        const guard = reach(s, body, side, [side * 0.358, 0.152, 0], [side * 0.134, -0.204, 0.033],
          [side * 0.267, -0.165, 0.264], violet, steel, 0.136)
        pauldron(s, body, [side * 0.379, 0.225, -0.023], [0.227, 0.165, 0.232], side, plate, 0xb6b6c7)
        const barricade = shield(s, guard, [[-0.238, 0.136], [-0.118, 0.321], [0.11, 0.321], [0.214, 0.204],
          [0.179, -0.164], [0, -0.307], [-0.177, -0.191]], [side * 0.008, -0.006, 0.101], [-0.04, side * 0.48, side * -0.23],
        0xbec4de, steel)
        s.facet(barricade, lumen, [0, 0.03, 0.106], [0.123, 0.213, 0.06], [0, 0, side * -0.1], 'glow')
        for (const y of [-0.08, 0.179]) {
          s.facet(barricade, plate, [side * 0.133, y, 0.105], [0.06, 0.069, 0.028], undefined, 'metal')
        }
      }
    },
  },
  FP1_024: { // Unstable Ghoul
    height: 1.87, span: 1.92, motion: 'prowl',
    build(s) {
      const flesh = 0x6d8263
      const pale = 0xa0ae73
      const rag = 0x5a483f
      const iron = 0x393641
      for (const side of sides) {
        const leg = s.joint(s.root, 'leg', [side * 0.202, 0.657, -0.18], side)
        const foot: Point = [side * 0.148, -0.539, side < 0 ? 0.317 : -0.149]
        s.tube(leg, rag, [[0, 0, 0], [side * 0.079, -0.244, 0.119], foot], [0.163, 0.132, 0.083])
        s.ellipsoid(leg, flesh, foot, [0.122, 0.108, 0.168])
        for (const toe of [-1, 0, 1]) {
          s.tube(leg, 0x9ca373, [[foot[0] + toe * 0.053, foot[1] - 0.021, foot[2] + 0.093],
            [foot[0] + toe * 0.083, foot[1] - 0.046, foot[2] + 0.209 - Math.abs(toe) * 0.039]], [0.039, 0.021])
        }
      }
      const body = torso(s, [0, 1.017, -0.037], 0.458, flesh, [0.52, -0.17, -0.109])
      s.ellipsoid(body, 0x64595c, [0, 0.139, -0.167], [0.409, 0.397, 0.27])
      s.relief(body, 0x4a3b3d, [[-0.355, -0.094], [-0.145, 0.047], [0.254, -0.006], [0.332, -0.362],
        [0.102, -0.214], [0.04, -0.425], [-0.092, -0.257], [-0.265, -0.327]], 0.064, [0, -0.168, 0.229])
      for (const side of sides) {
        for (const y of [-0.035, 0.079, 0.184]) {
          s.tube(body, 0xbbba90, [[side * 0.044, y, 0.304], [side * 0.175, y + 0.027, 0.274],
            [side * 0.258, y + 0.098, 0.228]], [0.034, 0.032, 0.01])
        }
        const claw = reach(s, body, side, [side * 0.388, 0.134, 0.033], [side * 0.188, -0.337, 0.136],
          [side * 0.237, -0.46 - side * 0.046, 0.38], flesh, flesh, 0.145)
        s.torus(claw, iron, [0, 0.085, -0.079], 0.133, 0.043, [1.03, 0.12, side * 0.31], 'metal')
        for (const x of [-0.092, 0, 0.092]) {
          s.tube(claw, pale, [[x, 0.014, 0.071], [x * 1.22, -0.074, 0.177], [x * 1.13, -0.156, 0.196]],
            [0.041, 0.034, 0.008])
        }
        for (let i = 0; i < 3; i++) {
          s.torus(claw, steel, [side * (0.117 + i * 0.012), 0.087 - i * 0.078, -0.105], 0.051, 0.018,
            [i % 2 ? 0.25 : 1.4, 0.21, -0.36], 'metal')
        }
      }
      for (const [x, y, z, r] of [[-0.245, 0.292, -0.298, 0.134], [-0.066, 0.421, -0.307, 0.157],
        [0.118, 0.413, -0.225, 0.121], [0.272, 0.267, -0.358, 0.089], [0.043, 0.202, -0.428, 0.137]] as const) {
        s.ellipsoid(body, 0x566b4e, [x, y, z], [r * 1.18, r, r])
        s.ellipsoid(body, 0xadb94f, [x - r * 0.11, y + r * 0.45, z - r * 0.48], [r * 0.67, r * 0.76, r * 0.64])
        s.ellipsoid(body, 0xdcf46b, [x, y + r * 0.86, z - r * 0.58], [r * 0.30, r * 0.39, r * 0.37], undefined, 'glow')
      }
      const head = s.joint(body, 'head', [0.048, 0.366, 0.225], 0, [-0.57, 0.09, 0.071])
      s.ellipsoid(head, pale, [0, 0.015, 0], [0.24, 0.21, 0.191])
      for (const side of sides) {
        s.ellipsoid(head, 0x3d4030, [side * 0.108, 0.027, 0.159], [0.08, 0.058, 0.056], [0, side * 0.23, side * 0.32])
        s.ellipsoid(head, 0xe6ff7b, [side * 0.104, 0.025, 0.207], [0.036, 0.024, 0.016], undefined, 'glow')
      }
      s.ellipsoid(head, 0x38322e, [0, -0.102, 0.167], [0.151, 0.084, 0.076])
      s.facet(head, flesh, [0.01, -0.043, 0.195], [0.057, 0.051, 0.038])
      const jaw = s.joint(head, 'jaw', [0, -0.127, 0.061])
      s.ellipsoid(jaw, flesh, [-0.02, -0.028, 0.092], [0.157, 0.061, 0.13])
      for (const x of [-0.099, -0.034, 0.036, 0.099]) {
        s.tube(jaw, ivory, [[x, -0.021, 0.18], [x * 1.046, 0.036 + Math.abs(x) * 0.11, 0.182]], [0.028, 0.009])
      }
    },
  },
  FP1_031: { // Baron Rivendare
    height: 2.19, span: 1.95, lift: 0.035, motion: 'prowl',
    build(s) {
      const bone = 0xb0c0be
      const mail = 0x383b59
      const grave = 0x454267
      const light = 0x6ef2ce
      for (const side of sides) {
        for (const fore of sides) {
          const leg = s.joint(s.root, 'leg', [side * (fore > 0 ? 0.198 : 0.243), 0.57, fore * 0.32 - 0.066], side)
          const hoof: Point = [side * 0.049, -0.49, fore * 0.134 + side * 0.123]
          const hock: Point = [side * 0.071, -0.272, fore * -0.124 + side * 0.087]
          s.tube(leg, bone, [[0, 0, 0], hock, hoof], [0.092, 0.068, 0.058])
          s.ellipsoid(leg, grave, hock, [0.087, 0.08, 0.079], undefined, 'metal')
          s.bevel(leg, mail, [hoof[0], hoof[1] - 0.016, hoof[2] + 0.014], [0.141, 0.126, 0.17], [0, side * 0.096, 0], 'metal')
        }
      }
      s.ellipsoid(s.root, mail, [0, 0.661, -0.112], [0.307, 0.224, 0.604])
      s.tube(s.root, bone, [[0, 0.739, -0.62], [0, 0.801, -0.161], [0, 0.827, 0.348], [0, 1.106, 0.477]],
        [0.103, 0.118, 0.145, 0.095])
      for (const side of sides) {
        for (const z of [-0.406, -0.254, -0.098, 0.064, 0.224]) {
          s.tube(s.root, bone, [[side * 0.118, 0.801, z], [side * 0.317, 0.675, z + 0.037],
            [side * 0.234, 0.484, z + 0.077]], [0.043, 0.052, 0.025])
        }
        s.ellipsoid(s.root, grave, [side * 0.225, 0.782, -0.21], [0.169, 0.115, 0.243], [0.06, 0, side * -0.19], 'metal')
      }
      const mane = s.joint(s.root, 'crest', [0, 0.862, 0.328])
      s.relief(mane, 0x456381, [[0.011, -0.264], [0.199, -0.169], [0.275, -0.259], [0.235, 0.113], [0.106, 0.293],
        [0.016, 0.267], [-0.025, 0.081]], 0.06, [0, 0, 0], [0, 1.54, 0.23])
      const steed = s.joint(s.root, 'head', [0, 1.082, 0.494], 0, [0.33, -0.16, 0])
      s.ellipsoid(steed, bone, [0, 0.037, 0.021], [0.157, 0.168, 0.19])
      s.ellipsoid(steed, bone, [0, -0.109, 0.169], [0.112, 0.097, 0.187], [0.38, 0, 0])
      for (const side of sides) {
        s.tube(steed, bone, [[side * 0.075, 0.127, -0.057], [side * 0.106, 0.237, -0.12],
          [side * 0.099, 0.283, -0.154]], [0.057, 0.044, 0.008])
        s.ellipsoid(steed, grave, [side * 0.126, 0.04, 0.113], [0.051, 0.047, 0.058], [0, side * 0.48, 0])
        s.ellipsoid(steed, light, [side * 0.151, 0.043, 0.14], [0.035, 0.025, 0.03], undefined, 'glow')
      }
      const tail = s.joint(s.root, 'tail', [0, 0.705, -0.594])
      s.tube(tail, 0x506481, [[0, 0, 0], [0.026, 0.063, -0.197], [0.187, -0.055, -0.301], [0.252, -0.2, -0.291]],
        [0.074, 0.083, 0.059, 0.009])
      const rider = torso(s, [0, 1.267, -0.17], 0.342, mail, [0.109, -0.103, -0.052])
      for (const side of sides) {
        s.tube(rider, mail, [[side * 0.152, -0.239, 0.039], [side * 0.366, -0.345, 0.102],
          [side * 0.348, -0.639, 0.067]], [0.118, 0.122, 0.085], 'metal')
        pauldron(s, rider, [side * 0.297, 0.244, -0.006], [0.218, 0.138, 0.176], side, grave, 0x79c9c1)
      }
      s.relief(rider, grave, [[-0.316, 0.212], [0.284, 0.242], [0.395, -0.206], [0.283, -0.508], [0.199, -0.374],
        [0.076, -0.529], [-0.011, -0.422], [-0.155, -0.569], [-0.244, -0.411], [-0.37, -0.452]],
      0.061, [0, -0.037, -0.204], [0.59, 0.011, -0.156])
      gorget(s, rider, steel, 0x8d9baa, 0.203)
      s.relief(rider, steel, [[-0.224, 0.166], [0, 0.225], [0.224, 0.166], [0.164, -0.113], [0, -0.214],
        [-0.164, -0.113]], 0.067, [0, -0.015, 0.207], undefined, 'metal')
      s.relief(rider, 0x84a7ac, [[-0.136, 0.081], [-0.035, 0.072], [0, 0.131], [0.035, 0.072], [0.136, 0.081],
        [0.094, 0.003], [0.058, -0.019], [0, -0.113], [-0.058, -0.019], [-0.094, 0.003]],
        0.019, [0, -0.008, 0.245], undefined, 'metal')
      const head = s.joint(rider, 'head', [0, 0.443, 0.048], 0, [-0.07, 0.163, -0.035])
      s.ellipsoid(head, bone, [0, 0.016, 0.024], [0.149, 0.177, 0.133])
      s.ellipsoid(head, 0x475d6c, [0, -0.094, 0.13], [0.105, 0.071, 0.042])
      s.bevel(head, bone, [0, -0.144, 0.106], [0.172, 0.068, 0.112])
      for (const side of sides) {
        s.ellipsoid(head, mail, [side * 0.066, 0.037, 0.131], [0.06, 0.043, 0.032], [0, 0, side * 0.29])
        s.ellipsoid(head, light, [side * 0.067, 0.035, 0.158], [0.032, 0.022, 0.012], undefined, 'glow')
        s.tube(head, 0xc4c8d2, [[side * 0.071, 0.147, 0.042], [side * 0.163, 0.128, -0.051],
          [side * 0.167, -0.001, -0.149], [side * 0.228, -0.167, -0.199]], [0.074, 0.073, 0.054, 0.007])
      }
      s.relief(head, steel, [[-0.149, 0.084], [-0.126, 0.219], [-0.066, 0.159], [0, 0.243], [0.08, 0.165],
        [0.138, 0.21], [0.155, 0.081], [0, 0.116]], 0.036, [0, 0, 0.126], undefined, 'trim')
      const reins = reach(s, rider, -1, [-0.269, 0.161, 0.005], [-0.087, -0.152, 0.122], [-0.003, -0.197, 0.355], mail, steel, 0.102)
      s.torus(reins, 0x66768e, [0.007, -0.016, 0.068], 0.075, 0.021, [0.31, -0.23, 0], 'metal')
      for (const side of sides) {
        s.tube(s.root, 0x5d8694, [[side * 0.119, 1.275, 0.228], [side * 0.161, 1.144, 0.433],
          [side * 0.112, 0.954, 0.689]], 0.023)
      }
      const grip = reach(s, rider, 1, [0.273, 0.154, 0.004], [0.113, -0.059, 0.019], [0.215, 0.102, 0.235], mail, steel, 0.113)
      const blade = s.group(grip, [0.006, 0.039, 0.051], [0.74, 0.12, -0.55])
      s.bevel(blade, steel, [0, -0.113, 0], [0.102, 0.29, 0.085], undefined, 'metal')
      s.relief(blade, grave, [[-0.225, 0.174], [-0.1, 0], [0.103, 0], [0.226, 0.174], [0.128, 0.134],
        [0.058, 0.094], [-0.058, 0.094], [-0.125, 0.132]], 0.07, [0, 0.011, 0], undefined, 'metal')
      s.relief(blade, 0x91b5bf, [[-0.075, 0], [-0.126, 0.218], [-0.081, 0.431], [-0.056, 0.509], [0, 0.691],
        [0.066, 0.504], [0.096, 0.421], [0.116, 0.233], [0.071, 0]], 0.062, [0, 0.119, 0], undefined, 'metal')
      for (const y of [0.252, 0.359, 0.462, 0.566]) s.facet(blade, light, [0, y, 0.042], [0.03, 0.038, 0.017], undefined, 'glow')
    },
  },
  ICC_038: { // Righteous Protector
    height: 1.94, motion: 'stride',
    build(s) {
      const blue = 0x3c6094
      const plate = 0xadb8c5
      const skin = 0xe1a585
      for (const [side, hip, knee, foot, width] of [
        [-1, [-0.169, 0.785, 0], [-0.069, -0.296, 0.225], [-0.102, -0.65, 0.284], 0.136],
        [1, [0.171, 0.784, -0.028], [0.117, -0.285, -0.106], [0.144, -0.647, -0.222], 0.133],
      ] as const) {
        const leg = boot(s, side, hip, knee, foot, blue, steel, width)
        const [x, y, z] = knee
        s.ribbon(leg, plate, [
          [[x - 0.071, y + 0.063, z + 0.091], [x, y + 0.095, z + 0.118], [x + 0.077, y + 0.056, z + 0.089]],
          [[x - 0.111, y - 0.015, z + 0.066], [x, y - 0.012, z + 0.154], [x + 0.111, y - 0.029, z + 0.061]],
          [[x - 0.088, y - 0.095, z + 0.066], [x, y - 0.117, z + 0.147], [x + 0.083, y - 0.109, z + 0.061]],
        ], 'metal', 0.035)
        const [ankleX, ankleY, ankleZ] = foot
        s.ribbon(leg, steel, [
          [[x - 0.095, y - 0.073, z + 0.063], [x, y - 0.087, z + 0.13], [x + 0.091, y - 0.081, z + 0.062]],
          [[ankleX - 0.079, ankleY + 0.168, ankleZ + 0.057], [ankleX, ankleY + 0.179, ankleZ + 0.136],
            [ankleX + 0.076, ankleY + 0.159, ankleZ + 0.058]],
          [[ankleX - 0.073, ankleY + 0.069, ankleZ + 0.081], [ankleX, ankleY + 0.063, ankleZ + 0.143],
            [ankleX + 0.069, ankleY + 0.061, ankleZ + 0.077]],
        ], 'metal', 0.031)
      }
      const body = torso(s, [0, 1.083, 0.029], 0.359, blue, [0.131, -0.236, 0.112], 'cloth')
      s.ellipsoid(body, blue, [0, 0.07, -0.073], [0.368, 0.354, 0.18], undefined, 'cloth')
      for (const side of sides) {
        s.ribbon(body, plate, [
          [[0.092, 0.218, 0.18], [0.221, 0.269, 0.158], [0.309, 0.204, 0.106]],
          [[0.087, 0.133, 0.219], [0.22, 0.159, 0.224], [0.356, 0.09, 0.115]],
          [[0.09, -0.045, 0.22], [0.211, -0.03, 0.222], [0.318, -0.092, 0.106]],
          [[0.083, -0.164, 0.198], [0.175, -0.157, 0.184], [0.247, -0.182, 0.112]],
        ].map(row => row.map(([x, y, z]): Point => [side * x, y, z])), 'metal', 0.059)
        s.ribbon(body, steel, [
          [[0.106, -0.148, 0.212], [0.202, -0.136, 0.169], [0.286, -0.136, 0.091]],
          [[0.101, -0.222, 0.219], [0.198, -0.216, 0.179], [0.264, -0.215, 0.101]],
          [[0.095, -0.295, 0.226], [0.186, -0.282, 0.191], [0.252, -0.26, 0.109]],
        ].map(row => row.map(([x, y, z]): Point => [side * x, y, z])), 'metal', 0.043)
        s.disc(body, gold, [side * 0.202, 0.171, 0.251], [0.015, 0.021, 0.019],
          [Math.PI / 2 - 0.23, side * 0.18, 0], 'trim')
      }
      gorget(s, body, plate, gold, 0.229)
      belt(s, body, 0.315, blue, gold)
      tabard(s, body, [0, 0.14, 0.24], 0.158, 0.764, 0xe2e3cd, 0xcba65a)
      s.relief(body, blue, [[-0.044, 0.118], [0.044, 0.118], [0.044, 0.044], [0.113, 0.044], [0.113, -0.013],
        [0.044, -0.013], [0.044, -0.152], [-0.044, -0.152], [-0.044, -0.013], [-0.113, -0.013], [-0.113, 0.044],
        [-0.044, 0.044]], 0.020, [0, -0.017, 0.28], [-0.14, 0, 0], 'cloth')
      const head = portrait(s, body, [0.005, 0.461, 0.05], skin, [0.188, 0.212, 0.161], [-0.08, -0.14, -0.053])
      s.ellipsoid(head, 0x994932, [0, 0.073, -0.047], [0.207, 0.196, 0.154])
      s.tube(head, 0xba693a, [[0.07, 0.181, 0.1], [-0.037, 0.171, 0.157], [-0.15, 0.08, 0.123],
        [-0.181, -0.141, 0.01]], [0.063, 0.057, 0.056, 0.009])
      s.tube(head, 0x9d4c35, [[0.078, 0.162, -0.128], [0.184, 0.037, -0.166], [0.172, -0.202, -0.192]], [0.069, 0.061, 0.012])
      s.ribbon(head, gold, [
        [[-0.189, 0.147, 0.053], [-0.14, 0.121, 0.127], [-0.081, 0.131, 0.167], [0, 0.181, 0.164],
          [0.086, 0.132, 0.145], [0.148, 0.145, 0.119], [0.183, 0.163, 0.051]],
        [[-0.171, 0.058, 0.091], [-0.133, 0.065, 0.155], [-0.072, 0.086, 0.177], [0, 0.083, 0.173],
          [0.087, 0.076, 0.155], [0.142, 0.063, 0.119], [0.172, 0.069, 0.061]],
      ], 'trim', 0.025)
      s.facet(head, 0x83c5f3, [0, 0.123, 0.176], [0.039, 0.044, 0.021], undefined, 'glow')
      const braced = reach(s, body, -1, [-0.305, 0.148, 0], [-0.1, -0.163, 0.197], [0.067, -0.096, 0.363], plate, steel, 0.12)
      const kite = shield(s, braced, [[-0.274, 0.255], [-0.19, 0.352], [0.196, 0.352], [0.271, 0.247],
        [0.232, -0.078], [0.124, -0.311], [0, -0.436], [-0.117, -0.321], [-0.226, -0.082]],
      [-0.034, 0.013, 0.094], [-0.21, -0.29, 0.13], gold, blue)
      s.disc(kite, steel, [0, 0.072, 0.105], [0.111, 0.143, 0.051], horizontal, 'metal')
      s.torus(kite, gold, [0, 0.072, 0.129], 0.122, 0.018, undefined, 'trim')
      s.facet(kite, 0xffe1a0, [0, 0.068, 0.145], [0.089, 0.169, 0.047], undefined, 'glow')
      for (const x of [-0.162, 0.162]) {
        s.facet(kite, ivory, [x, 0.213, 0.105], [0.044, 0.061, 0.028], undefined, 'trim')
      }
      const grip = reach(s, body, 1, [0.298, 0.163, -0.029], [0.158, -0.182, -0.104], [0.219, -0.177, 0.091], blue, steel, 0.126)
      s.ribbon(grip, plate, [
        [[-0.137, 0.052, -0.192], [-0.059, 0.129, -0.205], [0.044, 0.063, -0.181]],
        [[-0.108, 0.064, -0.107], [-0.031, 0.129, -0.106], [0.069, 0.058, -0.118]],
        [[-0.092, 0.046, -0.039], [-0.014, 0.101, -0.023], [0.078, 0.033, -0.046]],
      ], 'metal', 0.041)
      pauldron(s, body, [0.333, 0.252, -0.031], [0.185, 0.137, 0.192], 1, plate, gold)
      const mace = s.group(grip, [0.014, 0.035, 0.081], [0.34, -0.16, -0.42])
      pole(s, mace, steel, -0.311, 0.253, 0.045)
      s.lathe(mace, steel, [0, 0, 0], [[0.046, 0.208], [0.069, 0.242], [0.081, 0.302], [0.083, 0.412],
        [0.064, 0.465], [0.05, 0.485], [0, 0.492]], undefined, 'metal')
      for (const angle of [0.29, 1.86, 3.43, 5]) {
        s.relief(mace, plate, [[0.047, -0.111], [0.091, -0.097], [0.128, -0.053], [0.116, 0.047],
          [0.084, 0.107], [0.051, 0.116]], 0.031, [0, 0.359, 0], [0, angle, 0], 'metal')
      }
      for (const [y, radius] of [[0.245, 0.072], [0.463, 0.066]]) {
        s.disc(mace, gold, [0, y, 0], [radius * 0.91, radius, 0.033], undefined, 'trim')
      }
    },
  },
  ICC_807: { // Strongshell Scavenger
    height: 1.94, span: 1.97, motion: 'prowl',
    build(s) {
      const olive = 0x738752
      const carapace = 0x465c46
      const wood = 0x725441
      const belly = 0xafaa72
      for (const side of sides) {
        const leg = s.joint(s.root, 'leg', [side * 0.235, 0.584, 0.026], side)
        const foot: Point = [side * 0.177, -0.463, side < 0 ? 0.152 : -0.123]
        s.tube(leg, olive, [[0, 0, 0], [side * 0.163, -0.226, 0.08], foot], [0.153, 0.139, 0.103])
        s.ellipsoid(leg, belly, foot, [0.158, 0.12, 0.187])
        for (const x of [-0.088, 0, 0.088]) {
          s.tube(leg, ivory, [[foot[0] + x, foot[1] - 0.046, foot[2] + 0.143],
            [foot[0] + x * 1.16, foot[1] - 0.079, foot[2] + 0.204]], [0.037, 0.008])
        }
      }
      const body = torso(s, [0, 0.902, 0.065], 0.422, olive, [0.27, 0.22, 0.1])
      s.ellipsoid(body, belly, [0, -0.022, 0.16], [0.356, 0.438, 0.259])
      for (const y of [-0.273, -0.123, 0.027, 0.177]) {
        const half = 0.295 - y * y * 1.22
        s.tube(body, 0x7c704c, [[-half, y + 0.042, 0.281], [0, y, 0.41 - 0.7 * y * y], [half, y + 0.042, 0.281]],
          [0.022, 0.024, 0.021])
      }
      const shell = s.group(body, [0.013, 0.049, -0.262], [0.19, 0.045, 0.13])
      s.ellipsoid(shell, carapace, [0, 0, -0.083], [0.553, 0.626, 0.393])
      s.torus(shell, 0xa2925b, [0, 0, -0.014], 0.515, 0.06, [0, 0, -0.14])
      for (const [x, y, z, roll] of [[0, 0, -0.46, 0], [-0.284, 0.016, -0.388, 0.39], [0.284, 0.014, -0.39, -0.39],
        [-0.132, 0.35, -0.385, 0.12], [0.135, 0.355, -0.386, -0.12], [-0.133, -0.34, -0.375, 0.21],
        [0.133, -0.34, -0.375, -0.21]] as const) {
        s.relief(shell, 0x687956, [[-0.161, -0.09], [-0.155, 0.091], [0, 0.181], [0.155, 0.091], [0.161, -0.09],
          [0, -0.181]], 0.065, [x, y, z], [y * 1.6, roll, 0.04])
        s.facet(shell, 0x89925d, [x, y, z - 0.041], [0.079, 0.101, 0.03], [y * 1.6, roll, 0.04])
      }
      s.tube(shell, 0x9c8057, [[-0.323, -0.295, -0.275], [-0.431, 0.115, -0.35], [-0.299, 0.421, -0.294],
        [-0.185, 0.52, -0.127]], 0.043)
      s.ellipsoid(shell, 0x6d4c3c, [0.342, 0.176, -0.276], [0.162, 0.215, 0.13], [0.41, -0.28, -0.26])
      s.tube(shell, ivory, [[0.359, 0.267, -0.377], [0.384, 0.428, -0.344], [0.413, 0.551, -0.315]], [0.055, 0.05, 0.051])
      s.ellipsoid(shell, ivory, [0.414, 0.551, -0.315], [0.092, 0.054, 0.067], [0.23, 0.18, -0.274])
      const head = s.joint(body, 'head', [-0.004, 0.426, 0.228], 0, [-0.39, -0.19, -0.09])
      s.ellipsoid(head, olive, [0, 0.019, 0], [0.246, 0.212, 0.217])
      s.ellipsoid(head, belly, [0, -0.076, 0.147], [0.204, 0.106, 0.166])
      s.tube(head, 0x544d3b, [[-0.181, -0.047, 0.194], [-0.041, -0.073, 0.293], [0.101, -0.074, 0.269],
        [0.176, -0.039, 0.201]], 0.019)
      for (const side of sides) {
        s.ellipsoid(head, 0x544733, [side * 0.123, 0.056, 0.171], [0.072, 0.049, 0.052], [0, 0, side * 0.31])
        s.ellipsoid(head, 0xf1bc60, [side * 0.124, 0.056, 0.219], [0.046, 0.032, 0.022])
        s.ellipsoid(head, 0x302c2b, [side * 0.116, 0.052, 0.239], [0.013, 0.025, 0.012])
      }
      s.lathe(head, 0x69493f, [0, 0.06, -0.044], [[0.244, 0], [0.273, 0.03], [0.208, 0.073], [0.176, 0.173],
        [0.09, 0.209], [0, 0.21]], [0.13, 0.05, 0.16])
      const palm = reach(s, body, -1, [-0.345, 0.114, 0.026], [-0.185, -0.263, 0.058], [-0.131, -0.222, 0.24], olive, belly, 0.135)
      s.ellipsoid(palm, 0x8b8771, [-0.02, 0.055, 0.129], [0.107, 0.126, 0.099], [0.42, -0.11, 0.37])
      s.ellipsoid(palm, 0x5c6866, [-0.075, 0.088, 0.207], [0.08, 0.065, 0.036], [0.39, 0, 0.33])
      const grip = reach(s, body, 1, [0.346, 0.14, 0.01], [0.178, -0.101, 0.021], [0.214, 0.031, 0.243], olive, belly, 0.135)
      const spade = s.group(grip, [0.017, 0.039, 0.067], [0.12, 0.15, -0.163])
      pole(s, spade, wood, -0.857, 0.57, 0.047)
      s.torus(spade, wood, [0, 0.606, 0], 0.091, 0.035, undefined)
      s.relief(spade, 0x7c8281, [[-0.049, 0.133], [-0.157, 0.082], [-0.154, -0.091], [-0.092, -0.24], [0.012, -0.312],
        [0.123, -0.211], [0.174, -0.058], [0.171, 0.082], [0.052, 0.133]], 0.052, [0, -0.605, 0.018], undefined, 'metal')
      s.tube(spade, 0xb8ab8b, [[0, -0.47, 0.05], [0.001, -0.654, 0.079], [0.014, -0.809, 0.064]], [0.029, 0.034, 0.009], 'metal')
    },
  },
  ICC_858: { // Bolvar, Fireblood
    height: 2.19, span: 2.02, motion: 'stride',
    build(s) {
      const plate = 0x434957
      const edge = 0xa97d5b
      const soot = 0x332933
      const ember = 0xff8045
      const fire = 0xffc764
      boot(s, -1, [-0.237, 0.883, 0.03], [-0.119, -0.372, 0.184], [-0.191, -0.746, 0.199], soot, plate, 0.183)
      boot(s, 1, [0.244, 0.863, -0.024], [0.142, -0.346, -0.094], [0.196, -0.728, -0.218], soot, plate, 0.183)
      const body = torso(s, [0, 1.204, 0], 0.478, soot, [0.107, 0.089, 0.025])
      s.relief(body, plate, [[-0.445, 0.188], [-0.254, 0.325], [0, 0.259], [0.248, 0.322], [0.442, 0.187],
        [0.313, -0.178], [0.111, -0.256], [-0.113, -0.257], [-0.32, -0.175]], 0.095, [0, 0, 0.279], undefined, 'metal')
      for (const side of sides) {
        s.relief(body, 0x5d626a, [[0.089, 0.171], [0.245, 0.277], [0.401, 0.162], [0.335, 0.042], [0.206, 0.116]]
          .map(([x, y]) => [side * x, y]), 0.031, [0, 0, 0.331], undefined, 'metal')
        s.facet(body, edge, [side * 0.306, 0.139, 0.351], [0.039, 0.036, 0.023], [0, 0, side * 0.42], 'trim')
      }
      s.tube(body, ember, [[-0.287, 0.185, 0.337], [-0.117, 0.102, 0.354], [-0.156, 0.034, 0.357], [0.073, -0.081, 0.353],
        [0.047, -0.154, 0.352], [0.192, -0.199, 0.34]], [0.017, 0.022, 0.015, 0.027, 0.015, 0.011], 'glow')
      gorget(s, body, plate, edge, 0.264)
      tabard(s, body, [0, -0.203, 0.278], 0.174, 0.544, 0x622d39, edge)
      const head = portrait(s, body, [0, 0.473, 0.033], 0x865147, [0.196, 0.222, 0.172], [-0.104, -0.078, -0.016], fire)
      s.ellipsoid(head, soot, [0, 0.087, -0.053], [0.196, 0.164, 0.153])
      s.tube(head, ember, [[0.095, 0.139, 0.14], [0.057, 0.054, 0.177], [0.093, -0.034, 0.181],
        [0.073, -0.12, 0.164]], [0.012, 0.014, 0.022, 0.01], 'glow')
      const cinders = s.joint(head, 'crest', [0, 0.138, -0.07])
      for (const [x, y, z] of [[-0.136, 0.254, -0.122], [0.015, 0.397, -0.098], [0.137, 0.285, -0.188]] as const) {
        s.tube(cinders, ember, [[x * 0.61, -0.013, 0.032], [x, y * 0.45, z * 0.24], [x + 0.045, y * 0.76, z * 0.72], [x, y, z]],
          [0.075, 0.066, 0.041, 0.006], 'glow')
        s.ellipsoid(cinders, fire, [x, y * 0.22, 0.054], [0.037, 0.086, 0.039], [0.31, 0, -x], 'glow')
      }
      for (const side of sides) {
        pauldron(s, body, [side * 0.42, 0.261, -0.047], [0.225, 0.206, 0.254], side, plate, edge)
        s.facet(body, ember, [side * 0.481, 0.370, 0.129], [0.066, 0.038, 0.026], [0.10, side * 0.24, -side * 0.38], 'glow')
        const hand = reach(s, body, side, [side * 0.408, 0.143, 0], [side * 0.133, -0.218, 0.029],
          [side * 0.262, side < 0 ? -0.13 : -0.05, side < 0 ? 0.28 : 0.228], soot, plate, 0.135)
        const ward = shield(s, hand, [[-0.197, 0.199], [-0.091, 0.288], [0.122, 0.336], [0.242, 0.197],
          [0.201, -0.166], [0.063, -0.338], [-0.122, -0.231], [-0.241, -0.014]],
        [side * 0.019, 0.009, 0.106], [-0.24, side * 0.38, side * -0.19], edge, 0x662f39)
        s.facet(ward, fire, [0.008, 0.012, 0.132], [0.105, 0.162, 0.054], [0.09, 0, -0.17], 'glow')
        for (const x of [-0.121, 0.007, 0.132]) {
          s.tube(ward, ember, [[x, -0.137 + Math.abs(x) * 0.44, 0.121], [x * 1.2, 0.049, 0.141],
            [x * 0.61 + 0.09, 0.222, 0.116], [x * 0.64 + 0.031, 0.389 - Math.abs(x) * 0.38, 0.082]],
          [0.016, 0.041, 0.047, 0.006], 'glow')
        }
      }
    },
  },
  KAR_702: { // Menagerie Magician
    height: 2.15, span: 1.94, motion: 'stride',
    build(s) {
      const purple = 0x5a3779
      const teal = 0x296574
      const lining = 0x8d4b82
      const skin = 0xca9587
      boot(s, -1, [-0.145, 0.775, 0.034], [-0.104, -0.301, 0.069], [-0.14, -0.638, -0.015], purple, 0x2f293f, 0.109)
      boot(s, 1, [0.147, 0.769, 0.01], [0.084, -0.31, 0.164], [0.139, -0.632, 0.188], purple, 0x2f293f, 0.11)
      const body = torso(s, [0, 1.118, -0.003], 0.297, teal, [0.059, -0.116, -0.123])
      const coatTail = [[-0.14, 0.166], [0.124, 0.175], [0.159, -0.202], [0.223, -0.582], [0.09, -0.712],
        [-0.075, -0.593], [-0.189, -0.241]] as const
      for (const side of sides) {
        s.relief(body, purple, coatTail, 0.072, [side * 0.17, 0.021, -0.192], [0.34, side * 0.34, side * 0.23])
        s.relief(body, lining, [[side * 0.209, 0.254], [side * 0.116, 0.285], [side * 0.042, -0.166],
          [side * 0.159, -0.083], [side * 0.134, 0.027], [side * 0.221, 0.099]], 0.057, [0, 0, 0.188])
      }
      s.torus(body, gold, [0, -0.181, 0.04], 0.224, 0.029, horizontal, 'trim')
      for (const y of [-0.124, -0.046, 0.041]) {
        s.ellipsoid(body, gold, [0, y, 0.226], [0.03, 0.031, 0.027], undefined, 'trim')
      }
      s.tube(body, 0xe4b3b9, [[-0.149, 0.29, 0.087], [-0.08, 0.313, 0.174], [0, 0.263, 0.203],
        [0.08, 0.313, 0.174], [0.149, 0.29, 0.087]], 0.043)
      const head = portrait(s, body, [0, 0.461, 0.025], skin, [0.176, 0.217, 0.153], [0.07, 0.22, -0.054])
      moustache(s, head, 0x452b44, -0.086, 0.172, 0.171)
      s.torus(head, gold, [0.087, 0.047, 0.164], 0.064, 0.013, [0, 0.23, -0.02], 'trim')
      s.tube(head, gold, [[0.137, 0.028, 0.148], [0.169, -0.089, 0.132], [0.218, -0.161, 0.043]], 0.009, 'trim')
      const topper = s.group(head, [0.042, 0.105, -0.038], [0.089, 0.048, -0.202])
      s.lathe(topper, purple, [0, 0, 0], [[0.286, 0], [0.296, 0.03], [0.2, 0.077], [0.16, 0.133], [0.192, 0.371],
        [0.159, 0.398], [0, 0.404]])
      s.lathe(topper, teal, [0, 0, 0], [[0.19, 0.075], [0.181, 0.104], [0.173, 0.158]])
      s.facet(topper, 0xf1b3ff, [0.007, 0.129, 0.178], [0.048, 0.064, 0.036], undefined, 'glow')
      const stage = reach(s, body, -1, [-0.246, 0.16, 0.038], [-0.163, -0.112, 0.075], [-0.22, 0.003, 0.298], teal, 0xe9cbbd)
      const tray = s.group(stage, [0.021, 0.09, 0.072], [0.12, -0.07, -0.07])
      s.disc(tray, gold, [0, 0, 0], [0.271, 0.238, 0.059], undefined, 'trim')
      s.disc(tray, purple, [0, 0.031, 0], [0.232, 0.232, 0.019])
      // Three little animal silhouettes act as the magician's display pieces.
      const beast = s.group(tray, [-0.109, 0.091, 0.063], [0, -0.42, 0])
      s.ellipsoid(beast, 0xefad5f, [0, 0, 0], [0.069, 0.064, 0.075])
      s.ellipsoid(beast, 0xffd182, [0, 0.067, 0.04], [0.054, 0.061, 0.052])
      for (const side of sides) s.facet(beast, 0xf9cb76, [side * 0.038, 0.113, 0.027], [0.027, 0.042, 0.02])
      const fish = s.group(tray, [0.115, 0.118, 0.064], [0, 0.33, 0])
      s.ellipsoid(fish, 0x9dea8d, [0, 0, 0], [0.059, 0.087, 0.056])
      s.ellipsoid(fish, 0xbdfb96, [0, 0.025, 0.043], [0.067, 0.041, 0.049])
      for (const side of sides) s.ellipsoid(fish, 0xffe9af, [side * 0.052, 0.063, 0.036], [0.026, 0.027, 0.025], undefined, 'glow')
      const drake = s.group(tray, [0, 0.16, -0.099], [-0.18, 0.1, -0.1])
      s.tube(drake, 0xb67fed, [[0.024, -0.104, -0.041], [0, -0.012, 0.017], [0.012, 0.107, 0.001]], [0.052, 0.061, 0.039])
      for (const side of sides) {
        s.relief(drake, 0xcfa4fd, [[0, 0], [side * 0.053, 0.073], [side * 0.126, 0.132], [side * 0.111, 0.025],
          [side * 0.066, 0.04], [side * 0.031, -0.027]], 0.024, [0, -0.01, -0.015], [0, side * 0.31, 0], 'glow')
      }
      const wand = reach(s, body, 1, [0.252, 0.155, 0], [0.18, -0.081, 0.099], [0.268, 0.064, 0.238], teal, 0xe9cbbd)
      const baton = s.group(wand, [0.039, 0.043, 0.063], [0.4, 0.23, -0.81])
      s.tube(baton, 0x513349, [[0, -0.296, 0], [0, 0, 0], [0.003, 0.404, 0.023]], [0.042, 0.034, 0.014])
      s.facet(baton, 0xb4b3ff, [0.003, 0.408, 0.023], [0.069, 0.093, 0.065], undefined, 'glow')
      s.torus(baton, gold, [0, 0.365, 0.016], 0.058, 0.014, horizontal, 'trim')
    },
  },
  LOE_077: { // Brann Bronzebeard
    height: 1.98, motion: 'stride',
    build(s) {
      const coat = 0x846246
      const hair = 0xb65d30
      const skin = 0xe0a07a
      boot(s, -1, [-0.216, 0.694, 0.01], [-0.106, -0.248, 0.128], [-0.184, -0.556, 0.167], 0x66594d, leather, 0.158)
      boot(s, 1, [0.217, 0.691, -0.023], [0.127, -0.252, -0.085], [0.163, -0.553, -0.167], 0x66594d, leather, 0.155)
      const body = torso(s, [0, 1.002, -0.021], 0.417, coat, [0.096, 0.151, 0.048])
      s.bevel(body, 0x50583f, [0.007, 0.042, -0.298], [0.656, 0.625, 0.335], [0.12, 0.034, -0.024])
      s.ellipsoid(body, 0x9b8256, [0.028, 0.282, -0.432], [0.381, 0.118, 0.165], [-0.05, 0.06, 0.06])
      s.bevel(body, 0x74553b, [-0.035, -0.102, -0.468], [0.369, 0.261, 0.071], [0.09, 0.019, 0.2])
      for (const side of sides) {
        s.tube(body, leather, [[side * 0.25, -0.127, -0.441], [side * 0.229, 0.289, -0.464],
          [side * 0.222, 0.336, -0.012], [side * 0.232, 0.126, 0.258], [side * 0.128, -0.203, 0.27]], 0.039)
        s.bevel(body, gold, [side * 0.225, 0.087, 0.266], [0.091, 0.089, 0.049], [0, side * 0.38, side * 0.23], 'trim')
      }
      belt(s, body, 0.361, leather, gold)
      const head = portrait(s, body, [0, 0.46, 0.075], skin, [0.215, 0.229, 0.176], [-0.08, -0.11, -0.055])
      s.ellipsoid(head, hair, [0, -0.172, 0.134], [0.206, 0.148, 0.139])
      moustache(s, head, 0xe69949, -0.092, 0.205, 0.188)
      for (const side of sides) {
        s.tube(head, hair, [[side * 0.099, -0.138, 0.161], [side * 0.102, -0.269, 0.205],
          [side * 0.124, -0.392, 0.227], [side * 0.16, -0.42, 0.202]], [0.091, 0.076, 0.043, 0.012])
        s.tube(head, 0xcc7033, [[side * 0.159, -0.138, 0.185], [side * 0.11, -0.236, 0.276],
          [side * 0.139, -0.376, 0.257]], [0.04, 0.043, 0.013])
        s.torus(head, gold, [side * 0.124, -0.371, 0.225], 0.051, 0.015, [1.33, 0, side * 0.31], 'trim')
      }
      const hat = s.group(head, [0, 0.108, -0.033], [0.13, -0.17, 0.057])
      s.lathe(hat, 0xa38154, [0, 0, 0], [[0.272, -0.028], [0.334, 0.009], [0.326, 0.04], [0.231, 0.075],
        [0.209, 0.147], [0.16, 0.227], [0.084, 0.242], [0, 0.23]])
      s.torus(hat, 0x5c423b, [0, 0.103, 0], 0.216, 0.037, horizontal)
      s.facet(hat, gold, [0.035, 0.108, 0.22], [0.054, 0.058, 0.028], [0.09, 0.17, -0.034], 'trim')
      const notes = reach(s, body, -1, [-0.345, 0.124, 0.029], [-0.135, -0.199, 0.093], [-0.107, -0.092, 0.332], coat, skin, 0.127)
      const journal = s.group(notes, [-0.017, 0.098, 0.093], [-0.9, 0.26, -0.23])
      for (const side of sides) {
        s.bevel(journal, leather, [side * 0.112, 0, 0], [0.224, 0.312, 0.054], [0, side * -0.21, 0])
        s.bevel(journal, 0xe2c78e, [side * 0.107, 0, 0.039], [0.189, 0.279, 0.033], [0, side * -0.21, 0])
        for (const y of [-0.073, -0.02, 0.032, 0.083]) {
          s.bevel(journal, 0x9b7358, [side * 0.112, y, 0.067], [0.115, 0.011, 0.009], [0, side * -0.21, 0])
        }
      }
      s.tube(journal, 0xaf5841, [[0.012, 0.073, 0.059], [0.014, -0.141, 0.056], [-0.014, -0.214, 0.029]], [0.014, 0.015, 0.007])
      const grip = reach(s, body, 1, [0.342, 0.143, 0.005], [0.157, -0.163, 0.013], [0.24, -0.141, 0.219], coat, skin, 0.123)
      const brush = s.group(grip, [0.027, 0.031, 0.078], [0.49, 0.21, -0.43])
      s.tube(brush, 0x804c3b, [[0, -0.245, 0], [0, 0, 0], [0, 0.312, 0]], [0.034, 0.047, 0.034])
      s.disc(brush, gold, [0, 0.285, 0], [0.086, 0.062, 0.087], undefined, 'trim')
      for (const x of [-0.06, 0, 0.06]) {
        s.tube(brush, 0xd2a165, [[x * 0.66, 0.291, 0], [x, 0.379, 0.026], [x - 0.017, 0.452 - Math.abs(x), 0.045]],
          [0.04, 0.046, 0.015])
      }
    },
  },
  OG_221: { // Selfless Hero
    height: 2.01, span: 1.91, lift: 0.064, motion: 'fly',
    build(s) {
      const cloth = 0xf0d6aa
      const blue = 0x577ea7
      const skin = 0xe29d7a
      boot(s, -1, [-0.139, 0.703, -0.018], [-0.072, -0.231, 0.102], [-0.088, -0.439, -0.067], blue, 0x86716c, 0.104)
      boot(s, 1, [0.149, 0.705, 0.023], [0.083, -0.216, -0.013], [0.097, -0.494, -0.135], blue, 0x86716c, 0.108)
      const body = torso(s, [0, 1.019, 0.041], 0.267, cloth, [-0.121, 0.099, -0.094])
      gorget(s, body, 0xb4b5b8, gold, 0.193)
      belt(s, body, 0.228, blue, gold)
      tabard(s, body, [0, 0.126, 0.173], 0.117, 0.621, blue, ivory)
      s.facet(body, 0xffec9e, [0, -0.048, 0.232], [0.081, 0.099, 0.041], undefined, 'glow')
      const head = portrait(s, body, [0, 0.432, 0.084], skin, [0.176, 0.219, 0.159], [-0.12, 0.12, -0.085])
      s.ellipsoid(head, 0xbe6b33, [0.003, 0.077, -0.058], [0.206, 0.219, 0.157])
      s.ellipsoid(head, 0xe6b455, [0.064, 0.22, -0.135], [0.114, 0.104, 0.104], [0.14, -0.31, -0.33])
      s.tube(head, 0xe6af51, [[0.118, 0.172, 0.057], [0.039, 0.163, 0.136], [-0.127, 0.094, 0.126],
        [-0.167, -0.029, 0.09]], [0.055, 0.062, 0.058, 0.013])
      s.torus(head, 0xffe89b, [0, 0.31, -0.059], 0.184, 0.021, [1.032, 0.16, -0.19], 'glow')
      for (const side of sides) {
        const wing = s.joint(body, 'wing', [side * 0.153, 0.171, -0.147], side, [0.55, side * -0.25, 0])
        s.tube(wing, 0xdcae62, [[0, 0, 0], [side * 0.204, 0.183, -0.036], [side * 0.404, 0.355, -0.078]],
          [0.075, 0.064, 0.014], 'trim')
        for (const [x, y, feather] of [[0.214, 0.151, 0.48], [0.183, 0.088, 0.442], [0.132, 0.024, 0.404],
          [0.093, -0.04, 0.355], [0.053, -0.082, 0.267]] as const) {
          leaf(s, wing, [side * x, y, -0.025], [-0.14, side * 0.4, -side * (1.11 + x * 2.01)], 0.068, feather,
            x > 0.15 ? 0xffefcc : 0xeac4a6, 0xdc9d58)
        }
      }
      const open = reach(s, body, -1, [-0.215, 0.158, 0], [-0.193, -0.04, 0.125], [-0.281, 0.107, 0.239], cloth, skin, 0.093)
      s.torus(open, gold, [0, -0.014, -0.05], 0.079, 0.023, [0.5, 0.15, -0.54], 'trim')
      const palm = reach(s, body, 1, [0.216, 0.158, 0], [0.101, -0.088, 0.122], [0.111, 0.11, 0.253], cloth, skin, 0.093)
      const lantern = s.group(palm, [0.018, 0.127, 0.083], [-0.08, -0.13, 0.1])
      s.facet(lantern, 0xffeb9b, [0, 0.08, 0], [0.095, 0.131, 0.082], undefined, 'glow')
      s.disc(lantern, gold, [0, -0.033, 0], [0.096, 0.075, 0.052], undefined, 'trim')
      s.disc(lantern, gold, [0, 0.201, 0], [0.061, 0.103, 0.042], undefined, 'trim')
      for (const [x, z] of [[-0.076, 0], [0.076, 0], [0, -0.068], [0, 0.068]] as const) {
        s.tube(lantern, gold, [[x, -0.023, z], [x * 1.27, 0.083, z * 1.29], [x, 0.203, z]], [0.018, 0.014, 0.013], 'trim')
      }
      s.torus(lantern, gold, [0, 0.245, 0], 0.04, 0.014, undefined, 'trim')
    },
  },
  OG_256: { // Spawn of N'Zoth
    height: 1.87, span: 1.97, motion: 'slither',
    build(s) {
      const plum = 0x663757
      const flesh = 0x895077
      const pink = 0xc17286
      const jade = 0x70e9c8
      s.ellipsoid(s.root, plum, [0, 0.351, -0.102], [0.49, 0.318, 0.438])
      s.ellipsoid(s.root, flesh, [0.007, 0.757, -0.107], [0.462, 0.568, 0.372], [0.21, -0.12, 0.06])
      for (const [x, z, angle, curl] of [[-0.285, 0.122, -1.12, 0.41], [0.275, 0.17, 0.94, 0.48],
        [-0.282, -0.214, -2.1, 0.25], [0.249, -0.298, 2.09, 0.32], [0.034, 0.248, -0.22, 0.29]] as const) {
        const tentacle = s.joint(s.root, 'tail', [x, 0.27, z], Math.sign(x), [0, angle, 0])
        s.tube(tentacle, flesh, [[0, 0, 0], [0.09, -0.105, 0.249], [0.247, -0.056, 0.439],
          [0.161, curl * 0.66, 0.545], [0.012, curl, 0.494]], [0.145, 0.139, 0.101, 0.073, 0.014])
        for (const [dx, y, dz, r] of [[0.082, -0.034, 0.191, 0.057], [0.16, -0.019, 0.293, 0.056],
          [0.215, 0.038, 0.411, 0.049], [0.189, 0.128, 0.481, 0.035]] as const) {
          s.torus(tentacle, pink, [dx, y, dz], r, 0.016, [1.09, -0.15, -0.44])
        }
      }
      const head = s.joint(s.root, 'head', [0.016, 1.112, 0.062], 0, [-0.185, -0.13, -0.082])
      s.ellipsoid(head, plum, [0, 0.047, -0.055], [0.37, 0.313, 0.306])
      s.ellipsoid(head, flesh, [0, -0.041, 0.116], [0.316, 0.237, 0.267])
      for (const [x, y, z, r] of [[0, 0.03, 0.326, 0.108], [-0.191, 0.11, 0.272, 0.081], [0.194, 0.108, 0.272, 0.078],
        [-0.101, 0.164, 0.267, 0.049], [0.108, 0.169, 0.262, 0.047]] as const) {
        s.ellipsoid(head, 0x4c324d, [x, y, z], [r * 1.26, r * 1.12, r * 0.57], [0, x * 1.6, 0])
        s.ellipsoid(head, jade, [x, y, z + r * 0.38], [r * 0.87, r * 0.74, r * 0.39], [0, x * 1.6, 0], 'glow')
        s.ellipsoid(head, 0x372b43, [x + r * 0.058, y, z + r * 0.76], [r * 0.2, r * 0.58, r * 0.14])
      }
      const jaw = s.joint(head, 'jaw', [-0.016, -0.154, 0.173])
      s.tube(jaw, pink, [[-0.155, -0.016, 0.06], [0, -0.067, 0.151], [0.159, -0.012, 0.059]], [0.035, 0.045, 0.034])
      for (const side of sides) {
        s.tube(head, 0xab8cab, [[side * 0.223, 0.111, -0.049], [side * 0.261, 0.26, -0.116],
          [side * 0.219, 0.4, -0.186], [side * 0.112, 0.485, -0.209]], [0.105, 0.085, 0.053, 0.008])
        s.tube(jaw, ivory, [[side * 0.106, -0.048, 0.107], [side * 0.096, 0.008, 0.127],
          [side * 0.08, 0.03, 0.117]], [0.031, 0.022, 0.007])
      }
      s.torus(s.root, 0xa88d71, [0, 0.758, -0.435], 0.269, 0.041, [0.12, -0.19, 0.05], 'trim')
      const reliquary = s.group(s.root, [0.033, 0.758, -0.494], [0.11, -0.06, 0.19])
      s.relief(reliquary, 0x536081, [[0, 0.33], [0.151, 0.13], [0.136, -0.16], [0, -0.301],
        [-0.136, -0.16], [-0.151, 0.13]], 0.097, [0, 0, 0], undefined, 'metal')
      s.facet(reliquary, jade, [0, 0, -0.061], [0.093, 0.206, 0.062], undefined, 'glow')
    },
  },
}
