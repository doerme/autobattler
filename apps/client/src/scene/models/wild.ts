import { CatmullRomCurve3, Vector3 } from 'three'
import type { Group } from 'three'
import type { Blueprint, Finish, Point, Sculpt } from '../sculpt.ts'

const sides = [-1, 1] as const
const brass = 0xdaaa59
const bone = 0xf2dbab
const ink = 0x28202d
const floorRing: Point = [-Math.PI / 2, 0, 0]

function eye(s: Sculpt, head: Group, at: Point, size: number, iris: number, yaw: number, slit = false): void {
  const socket = s.group(head, at, [-0.14, yaw, 0])
  s.ellipsoid(socket, ink, [0, 0, 0], [size * 1.13, size, size * 0.55])
  s.ellipsoid(socket, iris, [0, 0, size * 0.39], [size * 0.84, size * 0.82, size * 0.38])
  s.ellipsoid(socket, ink, [0, -size * 0.037, size * 0.70], [size * (slit ? 0.23 : 0.48), size * 0.64, size * 0.18])
  s.ellipsoid(socket, 0xfff6db, [-size * 0.24, size * 0.35, size * 0.75], [size * 0.19, size * 0.18, size * 0.10])
}

function tag(s: Sculpt, parent: Group, at: Point, radius: number, stone: number, yaw = 0): void {
  const setting = s.group(parent, at, [0, yaw, 0])
  s.disc(setting, brass, [0, 0, 0], [radius, radius * 0.91, radius * 0.37], [Math.PI / 2, 0, 0], 'trim')
  s.facet(setting, stone, [0, 0, radius * 0.22], [radius * 0.65, radius * 0.74, radius * 0.29])
}

function paw(s: Sculpt, limb: Group, at: Point, size: number, color: number, claw = bone): void {
  const [x, y, z] = at
  s.ellipsoid(limb, color, at, [size, size * 0.62, size * 1.28], undefined, 'hide')
  for (const toe of [-1, 0, 1]) {
    const front = z + size * (1.1 - Math.abs(toe) * 0.18)
    const toeX = x + toe * size * 0.56
    s.ellipsoid(limb, color, [toeX, y - size * 0.13, front], [size * 0.38, size * 0.34, size * 0.55], undefined, 'hide')
    s.tube(limb, claw, [[toeX, y, front + size * 0.36], [toeX, y - size * 0.21, front + size * 0.77]], [size * 0.15, 0.004])
  }
}

function limb(s: Sculpt, side: number, hip: Point, knee: Point, foot: Point, size: number, color: number,
  end: 'paw' | 'hoof' | 'web' = 'paw'): Group {
  const leg = s.joint(s.root, 'leg', hip, side)
  s.ellipsoid(leg, color, [knee[0] * 0.38, knee[1] * 0.3, knee[2] * 0.38], [size, size * 1.24, size * 1.19], undefined, 'hide')
  s.tube(leg, color, [[0, 0, 0], knee, foot], [size * 0.86, size * 0.68, size * 0.47], 'hide')
  const [x, y, z] = foot
  switch (end) {
    case 'hoof':
      for (const toe of sides) {
        s.bevel(leg, ink, [x + toe * size * 0.3, y, z + size * 0.23], [size * 0.55, size * 0.62, size * 1.34], [0, toe * 0.09, 0])
      }
      break
    case 'web':
      s.ellipsoid(leg, color, [x, y, z + size * 0.44], [size * 0.85, size * 0.33, size * 1.10], undefined, 'hide')
      for (const toe of [-1, 0, 1]) {
        s.tube(leg, color, [foot, [x + toe * size * 0.63, y + 0.023, z + size],
          [x + toe * size * 0.92, y, z + size * (1.74 - Math.abs(toe) * 0.33)]], [size * 0.31, size * 0.25, size * 0.18], 'hide')
      }
      break
    case 'paw':
      paw(s, leg, foot, size * 0.79, color)
      break
  }
  return leg
}

function leaf(s: Sculpt, parent: Group, color: number, at: Point, size: Point, tilt: Point, finish: Finish = 'hide'): void {
  const blade = s.group(parent, at, tilt)
  const [width, length, arch] = size
  s.ribbon(blade, color, [[0, 0.48, 0], [0.25, 1, 0.7], [0.59, 0.74, 1], [0.85, 0.36, 0.73], [1, 0.035, 0.32]]
    .map(([y, span, ridge]) => [-1, -0.52, 0, 0.52, 1].map((x): Point => [x * width * span, y * length,
      arch * (ridge * (1 - x * x * 0.7) - Math.abs(x) * 0.2)])), finish, width * 0.29)
}

function ear(s: Sculpt, head: Group, at: Point, size: Point, angle: number, coat: number, inner: number): void {
  const pinna = s.group(head, at, [-0.12, angle * 0.6, angle])
  const [w, h, d] = size
  s.ellipsoid(pinna, coat, [0, 0, 0], size, undefined, 'hide')
  s.ellipsoid(pinna, inner, [0, h * 0.035, d * 0.80], [w * 0.74, h * 0.71, d * 0.37], undefined, 'hide')
  s.tube(pinna, coat, [[-w * 0.61, -h * 0.68, d * 0.64], [0, -h * 0.46, d * 1.05], [w * 0.53, -h * 0.64, d * 0.71]], d * 0.23, 'hide')
}

function frogFace(s: Sculpt, height: number, width: number, yaws: Point, skin: number, throat: number, iris: number): Group {
  const head = s.joint(s.root, 'head', [0, height, 0.29], 0, yaws)
  s.ellipsoid(head, skin, [0, 0.03, 0.075], [width, 0.242, 0.291], undefined, 'hide')
  s.ellipsoid(head, throat, [0, -0.134, 0.159], [width * 0.86, 0.122, 0.249], undefined, 'hide')
  s.tube(head, 0x404a39, [[-width * 0.81, -0.033, 0.29], [-width * 0.50, -0.075, 0.361],
    [0, -0.085, 0.403], [width * 0.55, -0.055, 0.361], [width * 0.83, -0.014, 0.284]], [0.009, 0.017, 0.019, 0.015, 0.007])
  for (const side of sides) {
    s.ellipsoid(head, skin, [side * width * 0.67, 0.158, 0.097], [width * 0.39, 0.164, 0.153], undefined, 'hide')
    eye(s, head, [side * width * 0.74, 0.151, 0.213], width * 0.31, iris, side * 0.48)
    s.ellipsoid(head, ink, [side * width * 0.25, 0.006, 0.369], [0.022, 0.011, 0.011])
  }
  return head
}

interface Parrot {
  body: number
  breast: number
  flight: number
  coverts: number
  mask: number
  beak: number
  spread: number
  reach: number
  tuck: number
  height: number
  bill: number
  tail: number
}

function parrot(s: Sculpt, bird: Parrot): Group {
  const { root } = s
  s.ellipsoid(root, bird.body, [0, 0.84, -0.14], [0.313, 0.394, 0.309], [0.33, 0, 0], 'hide')
  s.ellipsoid(root, bird.breast, [0, 0.91, 0.106], [0.252, 0.318, 0.21], [0.20, 0, 0], 'hide')
  const tail = s.joint(root, 'tail', [0, 0.82, -0.33], 0, [-2.27, 0, 0.10])
  for (const fan of [-1, -0.5, 0, 0.5, 1]) {
    leaf(s, tail, fan === 0 ? bird.breast : bird.flight, [fan * 0.057, 0, Math.abs(fan) * -0.035],
      [0.087, bird.tail * (1 - Math.abs(fan) * 0.21), 0.041], [0, 0, -fan * 0.22])
  }
  for (const side of sides) {
    const wing = s.joint(root, 'wing', [side * 0.20, 1.031, -0.091], side, [0.15, side * 0.42, side * bird.spread])
    s.ellipsoid(wing, bird.body, [side * 0.108, -0.09, -0.105], [0.193, 0.246, 0.198], [0.28, 0, side * 0.40], 'hide')
    for (const [i, feather] of [0.53, 0.62, 0.64, 0.57, 0.48].entries()) {
      const length = feather * bird.reach
      const x = side * (0.295 - i * 0.075)
      leaf(s, wing, bird.flight, [x, -0.16 + i * 0.026, -0.15 + i * 0.029], [0.085, length, 0.049], [0.33 - i * 0.075, 0, -side * (2.76 - i * 0.12)])
      leaf(s, wing, bird.coverts, [x * 0.82, -0.07 + i * 0.018, -0.004 + i * 0.021], [0.075, length * 0.57, 0.056], [0.23, 0, -side * (2.68 - i * 0.10)])
    }
    limb(s, side, [side * 0.146, 0.58, 0.01], [side * 0.062, -0.24 + bird.tuck * 0.39, 0.086],
      [side * 0.051, -0.52 + bird.tuck, 0.19 + bird.tuck * (0.20 + side * 0.33)], 0.105, 0x8d756b)
  }
  const head = s.joint(root, 'head', [0, bird.height, 0.06], 0, [-0.12, -0.22, -0.095])
  s.ellipsoid(head, bird.body, [0, 0.064, 0.053], [0.285, 0.287, 0.258], undefined, 'hide')
  const jaw = s.joint(head, 'jaw', [0, -0.095, 0.225])
  s.ellipsoid(jaw, 0x66505a, [0, -0.034, 0.109], [0.134, 0.074, 0.15])
  s.ellipsoid(head, bird.beak, [0, 0.035, 0.315], [bird.bill, 0.146, 0.164], [0.38, 0, 0])
  s.tube(head, bird.beak, [[0, 0.051, 0.388], [0, -0.006, 0.473], [0, -0.107, 0.478], [0, -0.177, 0.416]], [bird.bill * 0.77, 0.106, 0.059, 0.008])
  for (const side of sides) {
    s.ellipsoid(head, bird.mask, [side * 0.183, 0.048, 0.205], [0.12, 0.132, 0.067], [0, side * 0.62, 0], 'hide')
    eye(s, head, [side * 0.192, 0.081, 0.25], 0.072, 0xffdb75, side * 0.79)
    s.ellipsoid(head, ink, [side * 0.081, 0.105, 0.409], [0.022, 0.015, 0.011], [0, side * 0.5, 0])
  }
  s.socket(head, 'impact', [0, -0.06, 0.45])
  return head
}

function snakeBody(s: Sculpt, skin: number, stripe: number, path: readonly Point[], radii: readonly number[]): void {
  s.tube(s.root, skin, path, radii, 'hide')
  for (const [i, [x, y, z]] of path.entries()) {
    if (i < 2 || i === path.length - 1) continue
    const r = radii[i]
    const direction = new Vector3(...path[i + 1]).sub(new Vector3(...path[i - 1]))
    s.facet(s.root, stripe, [x, y + r * 0.94, z], [r * 0.72, 0.026, r * 0.99], [0, Math.atan2(direction.x, direction.z), 0], 'hide')
  }
}

function snakeHead(s: Sculpt, at: Point, skin: number, belly: number, iris: number, width: number, pitch: number): Group {
  const head = s.joint(s.root, 'head', at, 0, [pitch, -0.16, 0])
  s.ellipsoid(head, skin, [0, 0.016, 0.052], [width, width * 0.72, 0.237], [-0.20, 0, 0], 'hide')
  s.ellipsoid(head, skin, [0, -0.005, 0.235], [width * 0.78, width * 0.48, 0.159], [-0.16, 0, 0], 'hide')
  const jaw = s.joint(head, 'jaw', [0, -0.049, 0.025], 0, [0.16, 0, 0])
  s.ellipsoid(jaw, ink, [0, -0.02, 0.172], [width * 0.78, width * 0.30, 0.185])
  s.ellipsoid(jaw, belly, [0, -0.052, 0.167], [width * 0.79, width * 0.27, 0.194], undefined, 'hide')
  s.tube(jaw, 0xe26184, [[0, -0.01, 0.28], [0, -0.009, 0.402], [0, 0.017, 0.50]], [0.024, 0.018, 0.011], 'hide')
  for (const side of sides) {
    eye(s, head, [side * width * 0.80, width * 0.27, 0.176], width * 0.34, iris, side * 0.68, true)
    s.tube(head, bone, [[side * width * 0.63, -0.059, 0.277], [side * width * 0.62, -0.136, 0.272]], [width * 0.17, 0.004])
    s.tube(jaw, 0xe26184, [[0, 0.017, 0.484], [side * 0.048, 0.038, 0.571]], [0.012, 0.003], 'hide')
  }
  s.socket(head, 'impact', [0, -0.06, 0.36])
  return head
}

function sucker(s: Sculpt, parent: Group, at: Point, normal: Vector3, size: number, lip: number): void {
  const cup = s.group(parent, at)
  cup.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), normal)
  s.lathe(cup, lip, [0, 0, 0], [[0.62, -0.22], [0.84, 0], [1, 0.22], [0.92, 0.40], [0.67, 0.38], [0.51, 0.16], [0, 0.15]]
    .map(([r, y]) => [r * size, y * size]), undefined, 'hide')
  s.disc(cup, 0x55354e, [0, size * 0.16, 0], [size * 0.55, size * 0.55, size * 0.11], undefined, 'hide')
}

function tentacle(height: number, span: number, girth: number, path: readonly Point[], ridges: number): Blueprint {
  return {
    height, span, motion: 'slither',
    build(s) {
      const arm = s.joint(s.root, 'tail', [0, 0.075, 0])
      const radii = path.map((_, i) => girth * ((1 - i / (path.length - 1)) ** 0.76 * 0.97 + 0.03))
      s.tube(arm, 0x455c69, path, radii, 'hide')
      const curve = new CatmullRomCurve3(path.map(point => new Vector3(...point)))
      const count = 7 + ridges
      for (let i = 0; i < count; i++) {
        const t = 0.13 + i * 0.74 / count
        const center = curve.getPoint(t)
        const tangent = curve.getTangent(t)
        const front = new Vector3(0.16, 0, 1)
        front.addScaledVector(tangent, -tangent.dot(front)).normalize()
        const across = tangent.clone().cross(front)
        const r = girth * ((1 - t) ** 0.76 * 0.97 + 0.03)
        for (const side of sides) {
          const direction = front.clone().multiplyScalar(0.85).addScaledVector(across, side * 0.53).normalize()
          const position = center.clone().addScaledVector(direction, r * 0.94)
          sucker(s, arm, position.toArray(), direction, r * 0.46, side === 1 ? 0xcc83ae : 0xa5679b)
        }
        if (i >= 4 && i < 4 + ridges) {
          const edge = across.clone().multiplyScalar(-0.94).addScaledVector(front, -0.34).normalize()
          const base = center.clone().addScaledVector(edge, r * 0.80)
          const knuckle = base.clone().addScaledVector(edge, r * 0.52).addScaledVector(tangent, r * 0.16)
          const tip = base.clone().addScaledVector(edge, r * (0.68 + ridges * 0.14)).addScaledVector(tangent, -r * 0.32)
          s.tube(arm, 0x69aaa2, [base.toArray(), knuckle.toArray(), tip.toArray()], [r * 0.50, r * 0.33, 0.008], 'hide')
        }
      }
      s.ellipsoid(s.root, 0x346472, [0, 0.074, 0], [0.23 + girth, 0.085, 0.17 + girth], undefined, 'hide')
      s.torus(s.root, 0x69aaa9, [0, 0.063, 0.012], 0.18 + girth, 0.019, floorRing, 'hide')
      tag(s, s.root, [0.04, 0.108, 0.15 + girth], 0.064 + girth * 0.16, 0x5e9b9f, 0.35)
      s.socket(arm, 'impact', path[path.length - 2])
    },
  }
}

export const wild: Record<string, Blueprint> = {
  // Sewer Rat
  BG19_010: {
    height: 1.1, span: 1.66, motion: 'prowl',
    build(s) {
      const { root } = s
      const coat = 0x77676b
      s.ellipsoid(root, coat, [0, 0.49, -0.14], [0.301, 0.33, 0.46], [-0.22, 0, 0], 'hide')
      s.ellipsoid(root, 0xb29388, [0, 0.38, 0.178], [0.25, 0.215, 0.258], undefined, 'hide')
      const tail = s.joint(root, 'tail', [0.067, 0.44, -0.52], 1)
      s.tube(tail, 0xb27883, [[0, 0, 0], [0.16, -0.30, -0.24], [0.49, -0.26, -0.35], [0.64, -0.09, -0.14], [0.54, 0.08, 0.05]], [0.085, 0.075, 0.055, 0.029, 0.009], 'hide')
      for (const side of sides) {
        limb(s, side, [side * 0.19, 0.39, -0.34], [side * 0.12, -0.12, 0.01], [side * 0.08, -0.31, 0.11], 0.15, coat)
        limb(s, side, [side * 0.17, 0.38, 0.20], [side * 0.075, -0.12, 0.07], [side * 0.07, -0.32, side === 1 ? 0.21 : 0.043], 0.104, 0xa38982)
      }
      const head = s.joint(root, 'head', [0, 0.62, 0.25], 0, [0.12, 0.13, -0.11])
      s.ellipsoid(head, coat, [0, 0.023, 0.032], [0.235, 0.205, 0.254], undefined, 'hide')
      s.ellipsoid(head, 0xb8a093, [0, -0.046, 0.239], [0.152, 0.12, 0.224], [0.18, 0, 0], 'hide')
      s.ellipsoid(head, 0xdb9298, [0, -0.013, 0.432], [0.077, 0.059, 0.046], undefined, 'hide')
      for (const side of sides) {
        ear(s, head, [side * 0.185, 0.198, -0.069], [0.145, 0.203, 0.066], -side * 0.32, coat, 0xc98b92)
        eye(s, head, [side * 0.157, 0.068, 0.211], 0.067, 0xfab763, side * 0.58)
        s.bevel(head, bone, [side * 0.037, -0.143, 0.375], [0.065, 0.090, 0.047], [0.17, 0, -side * 0.09])
        for (const spread of [-1, 1]) {
          s.tube(head, 0xc9bcb0, [[side * 0.091, -0.086, 0.361], [side * 0.249, -0.066, 0.389], [side * 0.347, -0.067 + spread * 0.053, 0.376]], [0.013, 0.009, 0.003])
        }
      }
      tag(s, root, [0.142, 0.37, 0.367], 0.096, 0x426b54, 0.43)
    },
  },

  // Agamaggan, the Great Boar
  BG20_205: {
    height: 1.66, span: 2.18, motion: 'prowl',
    build(s) {
      const { root } = s
      const hide = 0x613d46
      s.ellipsoid(root, hide, [0, 0.86, -0.27], [0.435, 0.48, 0.61], [-0.31, 0, 0], 'hide')
      s.ellipsoid(root, 0x4a333b, [0, 0.99, 0.14], [0.495, 0.54, 0.45], [0.31, 0, 0], 'hide')
      const crest = s.joint(root, 'crest', [0, 1.40, 0.26])
      for (const [i, z] of [0.12, -0.07, -0.28, -0.47, -0.66, -0.83].entries()) {
        for (const side of [-1, 0, 1]) {
          leaf(s, crest, i < 3 ? 0x9a4c48 : 0x593037, [side * 0.115, -0.04 - i * 0.043, z],
            [0.115, 0.43 - i * 0.038, 0.071], [-0.73, side * 0.18, -side * 0.44])
        }
      }
      for (const side of sides) {
        limb(s, side, [side * 0.32, 0.61, 0.31], [side * 0.08, -0.29, 0.08], [side * 0.095, -0.54, side * -0.13 + 0.15], 0.22, hide, 'hoof')
        limb(s, side, [side * 0.31, 0.63, -0.59], [side * 0.045, -0.22, -0.11], [side * 0.048, -0.56, 0.03], 0.205, hide, 'hoof')
        s.tube(root, brass, [[side * 0.11, 1.43, -0.17], [side * 0.41, 1.26, -0.13], [side * 0.51, 0.96, -0.05], [side * 0.40, 0.68, 0.13]], 0.044, 'trim')
        tag(s, root, [side * 0.47, 1.13, -0.064], 0.131, 0xde494d, side * 0.84)
      }
      const head = s.joint(root, 'head', [0, 0.94, 0.39], 0, [0.14, -0.13, 0])
      s.ellipsoid(head, hide, [0, -0.043, 0.113], [0.364, 0.303, 0.383], [0.15, 0, 0], 'hide')
      s.ellipsoid(head, 0xa26666, [0, -0.107, 0.444], [0.242, 0.142, 0.165], [0.24, 0, 0], 'hide')
      const jaw = s.joint(head, 'jaw', [0, -0.155, 0.105])
      s.ellipsoid(jaw, 0x4d3036, [0, -0.076, 0.22], [0.29, 0.114, 0.289], undefined, 'hide')
      for (const side of sides) {
        eye(s, head, [side * 0.236, 0.073, 0.286], 0.079, 0xffa568, side * 0.53, true)
        leaf(s, head, hide, [side * 0.214, 0.173, -0.075], [0.114, 0.313, 0.085], [-0.38, 0, -side * 0.53])
        s.ellipsoid(head, ink, [side * 0.101, -0.087, 0.587], [0.058, 0.044, 0.022], [0, side * 0.24, 0])
        s.tube(jaw, bone, [[side * 0.206, -0.056, 0.28], [side * 0.356, -0.009, 0.404], [side * 0.436, 0.13, 0.449],
          [side * 0.407, 0.306, 0.39]], [0.102, 0.091, 0.059, 0.006], 'hide')
      }
      tag(s, head, [0, 0.159, 0.294], 0.124, 0xed536c)
    },
  },

  // Leapfrogger
  BG21_000: {
    height: 1.27, span: 1.56, motion: 'bound',
    build(s) {
      const green = 0x71ab3f
      s.ellipsoid(s.root, green, [0, 0.56, -0.13], [0.346, 0.291, 0.373], [0.39, 0, 0], 'hide')
      s.ellipsoid(s.root, 0xcacd66, [0, 0.49, 0.13], [0.28, 0.223, 0.241], undefined, 'hide')
      for (const side of sides) {
        limb(s, side, [side * 0.256, 0.51, -0.24], [side * 0.205, 0.068, 0.10], [side * 0.239, -0.445, -0.105], 0.197, green, 'web')
        limb(s, side, [side * 0.226, 0.62, 0.16], [side * 0.135, -0.17, 0.17], [side * 0.098, -0.32 - side * 0.104, 0.37], 0.106, green, 'web')
        s.ellipsoid(s.root, 0x3c7839, [side * 0.253, 0.741, -0.232], [0.075, 0.025, 0.107], [0.21, 0, -side * 0.59], 'hide')
      }
      const head = frogFace(s, 0.81, 0.38, [-0.23, 0.15, 0.07], green, 0xeadd86, 0xffb74a)
      s.tube(head, 0xc44940, [[-0.30, -0.13, -0.13], [-0.28, -0.234, 0.019], [0.035, -0.237, 0.131], [0.32, -0.176, 0.06]], 0.066, 'cloth')
      leaf(s, head, 0xe05d43, [0.30, -0.16, -0.045], [0.079, 0.477, 0.041], [-1.06, -0.25, -0.56], 'cloth')
      tag(s, head, [0.254, -0.195, 0.176], 0.071, 0xe66d45, 0.36)
    },
  },

  // Reanimating Rattler
  BG21_003: {
    height: 1.47, span: 1.78, motion: 'slither',
    build(s) {
      const skin = 0x695953
      const path: Point[] = [[-0.49, 0.24, -0.49], [-0.71, 0.18, -0.33], [-0.52, 0.181, 0.20], [-0.04, 0.19, 0.438],
        [0.52, 0.21, 0.221], [0.58, 0.27, -0.28], [0.14, 0.44, -0.44], [-0.22, 0.72, -0.2], [-0.135, 1.19, 0.09]]
      snakeBody(s, skin, 0x372b3c, path, [0.055, 0.091, 0.132, 0.152, 0.176, 0.183, 0.167, 0.139, 0.127])
      const rattle = s.joint(s.root, 'tail', path[0], -1)
      s.tube(rattle, skin, [[0, 0, 0], [0.19, 0.12, 0.026], [0.24, 0.33, 0.10]], [0.062, 0.064, 0.058], 'hide')
      for (const [i, y] of [0.26, 0.363, 0.46, 0.548].entries()) {
        const r = 0.094 - i * 0.015
        s.ellipsoid(rattle, i === 0 ? brass : bone, [0.239 - i * 0.017, y, 0.095], [r, 0.065, r], [0.11, 0, 0.2], i === 0 ? 'trim' : 'hide')
      }
      for (const [i, [x, y, z, w]] of [[0.005, 0.55, -0.19, 0.121], [-0.115, 0.69, -0.073, 0.113],
        [-0.169, 0.82, 0.072, 0.105], [-0.164, 0.96, 0.143, 0.096], [-0.146, 1.08, 0.18, 0.087]].entries()) {
        s.ellipsoid(s.root, i % 2 ? 0x96ae78 : 0xb3c68c, [x, y, z], [w, 0.048, 0.044], [-0.24, 0, 0], undefined)
      }
      const head = snakeHead(s, path[path.length - 1], skin, 0xb3c68c, 0xdbfd94, 0.235, 0.23)
      s.facet(head, 0xbdff92, [0, 0.154, 0.173], [0.057, 0.043, 0.093], [-0.16, 0, 0], 'glow')
    },
  },

  // Sly Raptor
  BG25_806: {
    height: 1.56, span: 2.04, motion: 'stalk',
    build(s) {
      const { root } = s
      const teal = 0x3f8a81
      const plum = 0x6e437d
      s.ellipsoid(root, teal, [0, 0.875, -0.214], [0.31, 0.325, 0.478], [-0.32, 0, 0], 'hide')
      s.tube(root, teal, [[0, 0.88, 0.081], [0, 1.11, 0.209], [0.038, 1.36, 0.41]], [0.253, 0.183, 0.138], 'hide')
      const tail = s.joint(root, 'tail', [0, 0.91, -0.54])
      s.tube(tail, teal, [[0, 0, 0], [-0.087, -0.078, -0.35], [-0.27, 0.03, -0.65], [-0.56, 0.24, -0.84]], [0.194, 0.126, 0.065, 0.009], 'hide')
      for (const [i, z] of [-0.14, -0.31, -0.48, -0.66].entries()) {
        leaf(s, tail, plum, [-0.04 - i * 0.09, 0.071, z], [0.078, 0.27 - i * 0.033, 0.057], [-0.83, 0, 0.28])
      }
      for (const side of sides) {
        const leg = limb(s, side, [side * 0.219, 0.86, -0.26], [side * 0.12, -0.32, 0.165],
          [side * 0.12, -0.77 + (side < 0 ? 0.068 : 0), 0.24 + side * 0.18], 0.199, teal)
        s.tube(leg, bone, [[side * 0.019, -0.67, 0.385 + side * 0.18], [side * 0.010, -0.61, 0.49 + side * 0.18],
          [side * 0.029, -0.71, 0.579 + side * 0.18]], [0.061, 0.048, 0.006])
        const arm = s.joint(root, 'arm', [side * 0.156, 1.02, 0.219], side)
        s.tube(arm, teal, [[0, 0, 0], [side * 0.131, -0.145, 0.10], [side * 0.089, -0.17, 0.254]], [0.091, 0.071, 0.046], 'hide')
        for (const finger of sides) s.tube(arm, bone, [[side * 0.089 + finger * 0.026, -0.172, 0.237],
          [side * 0.087 + finger * 0.034, -0.218, 0.343]], [0.024, 0.004])
      }
      const head = s.joint(root, 'head', [0.039, 1.34, 0.351], 0, [0.051, 0.26, -0.075])
      s.ellipsoid(head, teal, [0, 0.038, 0.061], [0.237, 0.186, 0.251], undefined, 'hide')
      s.ellipsoid(head, 0x7bb28e, [0, 0.012, 0.279], [0.171, 0.106, 0.254], [0.12, 0, 0], 'hide')
      const jaw = s.joint(head, 'jaw', [0, -0.041, 0.055], 0, [0.18, 0, 0])
      s.ellipsoid(jaw, 0xaab88b, [0, -0.084, 0.195], [0.164, 0.071, 0.272], undefined, 'hide')
      for (const side of sides) {
        eye(s, head, [side * 0.183, 0.072, 0.207], 0.082, 0xffbc58, side * 0.72, true)
        for (const z of [0.221, 0.302, 0.371]) {
          s.tube(head, bone, [[side * 0.134, -0.048, z], [side * 0.126, -0.115, z + 0.012]], [0.027, 0.005])
        }
        leaf(s, head, plum, [side * 0.13, 0.12, 0.025], [0.084, 0.356, 0.065], [-0.88, 0, -side * 0.37])
      }
      tag(s, head, [0, 0.131, 0.287], 0.077, 0x9e63a1)
    },
  },

  // Monstrous Macaw
  BGS_078: {
    height: 1.67, span: 2.12, motion: 'fly', lift: 0.20,
    build(s) {
      const head = parrot(s, { body: 0xce4038, breast: 0xef6b3f, flight: 0x3f70b0, coverts: 0xe8b949, mask: 0xefd7b2,
        beak: 0xf6cc91, spread: 1.67, reach: 1.42, tuck: 0.27, height: 1.28, bill: 0.159, tail: 0.68 })
      for (const side of sides) leaf(s, head, 0xe85d3b, [side * 0.086, 0.257, -0.04], [0.081, 0.274, 0.052], [-0.88, 0, -side * 0.24])
      s.torus(s.root, brass, [0.197, 0.432, 0.303], 0.075, 0.022, floorRing, 'trim')
    },
  },

  // Icesnarl the Mighty
  BG20_HERO_100_Buddy: {
    height: 1.59, span: 2.04, motion: 'prowl',
    build(s) {
      const { root } = s
      const grey = 0x637989
      const ruff = 0xbac8c9
      s.ellipsoid(root, grey, [0, 0.81, -0.29], [0.324, 0.31, 0.552], [-0.25, 0, 0], 'hide')
      s.ellipsoid(root, ruff, [0, 0.979, 0.182], [0.357, 0.382, 0.376], [0.26, 0, 0], 'hide')
      const tail = s.joint(root, 'tail', [0, 0.855, -0.67], -1)
      s.tube(tail, grey, [[0, 0, 0], [0.133, -0.187, -0.27], [0.365, -0.244, -0.422], [0.584, -0.13, -0.446]], [0.138, 0.129, 0.086, 0.008], 'hide')
      const head = s.joint(root, 'head', [0, 1.095, 0.413], 0, [-0.14, 0.18, 0.05])
      s.ellipsoid(head, grey, [0, 0.042, 0.01], [0.284, 0.25, 0.266], undefined, 'hide')
      s.ellipsoid(head, ruff, [0, -0.038, 0.237], [0.179, 0.113, 0.231], [0.17, 0, 0], 'hide')
      s.ellipsoid(head, 0x293747, [0, -0.016, 0.439], [0.118, 0.064, 0.055])
      const jaw = s.joint(head, 'jaw', [0, -0.108, 0.08], 0, [0.17, 0, 0])
      s.ellipsoid(jaw, ruff, [0, -0.045, 0.158], [0.148, 0.065, 0.189], undefined, 'hide')
      for (const side of sides) {
        limb(s, side, [side * 0.242, 0.704, 0.226], [side * 0.057, -0.296, -0.022], [side * 0.098, -0.625, 0.2 + side * 0.16], 0.154, ruff)
        limb(s, side, [side * 0.212, 0.648, -0.545], [side * 0.066, -0.284, -0.162], [side * 0.093, -0.57, -0.074 + side * 0.072], 0.156, grey)
        leaf(s, head, grey, [side * 0.17, 0.166, -0.075], [0.101, 0.28, 0.061], [-0.24, 0, -side * 0.36])
        leaf(s, head, 0x494d57, [side * 0.19, 0.20, -0.031], [0.050, 0.170, 0.025], [-0.24, 0, -side * 0.35])
        for (const [i, z] of [0.14, 0, -0.17].entries()) {
          leaf(s, root, i === 1 ? 0xdde3d6 : ruff, [side * 0.271, 1.161, z], [0.102, 0.352, 0.088], [0.88, side * 0.47, side * (2.52 + i * 0.14)])
        }
        eye(s, head, [side * 0.175, 0.073, 0.215], 0.064, 0x9aeaff, side * 0.49, true)
        s.tube(head, bone, [[side * 0.135, -0.09, 0.324], [side * 0.139, -0.178, 0.319]], [0.027, 0.004])
      }
      s.tube(root, 0x54485e, [[-0.30, 1.11, 0.317], [-0.20, 0.938, 0.477], [0.018, 0.874, 0.49], [0.31, 1.07, 0.29]], 0.046, 'cloth')
      tag(s, root, [0.076, 0.875, 0.51], 0.104, 0x85cfe4)
    },
  },

  // Baby Elekk
  BG20_HERO_101_Buddy: {
    height: 1.43, span: 1.75, motion: 'stride',
    build(s) {
      const { root } = s
      const violet = 0x82729d
      const lilac = 0xb492b4
      s.ellipsoid(root, violet, [0, 0.73, -0.24], [0.446, 0.45, 0.52], [0.16, 0, 0], 'hide')
      s.ellipsoid(root, lilac, [0, 0.62, 0.066], [0.375, 0.34, 0.32], undefined, 'hide')
      const tail = s.joint(root, 'tail', [0, 0.72, -0.726])
      s.tube(tail, violet, [[0, 0, 0], [0.073, -0.194, -0.112], [0.21, -0.207, -0.14]], [0.063, 0.042, 0.025], 'hide')
      s.ellipsoid(tail, 0x4b455d, [0.22, -0.212, -0.148], [0.068, 0.044, 0.045], [0, 0, 0.8], 'hide')
      const head = s.joint(root, 'head', [0, 0.986, 0.236], 0, [-0.055, -0.12, -0.09])
      s.ellipsoid(head, violet, [0, 0.06, 0.115], [0.365, 0.32, 0.333], [-0.12, 0, 0], 'hide')
      s.tube(head, violet, [[0, -0.048, 0.292], [0.014, -0.26, 0.429], [0.08, -0.37, 0.593], [0.202, -0.248, 0.7],
        [0.205, -0.075, 0.719]], [0.165, 0.135, 0.10, 0.081, 0.064], 'hide')
      s.ellipsoid(head, 0x583f68, [0.205, -0.073, 0.721], [0.049, 0.027, 0.052], [-0.4, 0, 0], 'hide')
      for (const side of sides) {
        for (const z of [-0.52, 0.12]) {
          const leg = limb(s, side, [side * 0.268, 0.57, z], [side * 0.069, -0.30, 0.012],
            [side * 0.071, -0.492 + (side * z > 0.1 ? 0.076 : 0), side * 0.072 + 0.06], 0.157, violet)
          s.torus(leg, lilac, [side * 0.071, -0.375, 0.019], 0.10, 0.021, floorRing, 'hide')
        }
        const flap = s.joint(head, 'crest', [side * 0.245, 0.073, -0.059], side)
        ear(s, flap, [side * 0.202, -0.069, 0.012], [0.253, 0.324, 0.079], side * 0.43, 0x76678d, lilac)
        eye(s, head, [side * 0.251, 0.089, 0.324], 0.077, 0xffbe79, side * 0.75)
        s.tube(head, bone, [[side * 0.211, -0.13, 0.329], [side * 0.223, -0.216, 0.468], [side * 0.254, -0.12, 0.542]], [0.069, 0.048, 0.009], 'hide')
      }
      s.tube(head, 0x496980, [[-0.303, 0.14, 0.197], [-0.231, 0.267, 0.271], [0.019, 0.294, 0.345], [0.28, 0.198, 0.25]], 0.047, 'cloth')
      tag(s, head, [0.02, 0.255, 0.361], 0.104, 0x59c4c1)
    },
  },

  // Baby Kodo
  BG20_HERO_242_Buddy: {
    height: 1.24, span: 1.67, motion: 'bound',
    build(s) {
      const { root } = s
      const hide = 0x979668
      s.ellipsoid(root, hide, [0, 0.58, -0.17], [0.343, 0.339, 0.461], undefined, 'hide')
      s.ellipsoid(root, 0x6b886a, [0, 0.64, -0.33], [0.353, 0.328, 0.411], [-0.21, 0, 0], 'hide')
      const tail = s.joint(root, 'tail', [0, 0.60, -0.65], 1)
      s.tube(tail, 0x6b886a, [[0, 0, 0], [0.103, -0.073, -0.17], [0.236, -0.05, -0.265]], [0.091, 0.051, 0.009], 'hide')
      for (const [i, z] of [0.11, -0.036, -0.19, -0.35, -0.49].entries()) {
        s.tube(root, 0xb6ad7d, [[0, 0.842 + Math.sin(i * 0.76) * 0.09, z], [0.01, 1.012 + Math.sin(i * 0.43) * 0.08, z - 0.052]], [0.069, 0.009], 'hide')
      }
      const head = s.joint(root, 'head', [0, 0.702, 0.27], 0, [-0.27, -0.09, 0.07])
      s.ellipsoid(head, hide, [0, 0.026, 0.12], [0.278, 0.245, 0.297], undefined, 'hide')
      s.ellipsoid(head, 0xc3ae7a, [0, -0.111, 0.32], [0.227, 0.125, 0.203], [0.11, 0, 0], 'hide')
      s.tube(head, bone, [[0, 0.051, 0.36], [0, 0.194, 0.445], [0.021, 0.338, 0.42]], [0.098, 0.069, 0.005], 'hide')
      s.tube(head, 0xb7b37a, [[0, 0.17, 0.19], [0, 0.285, 0.164]], [0.057, 0.005], 'hide')
      for (const side of sides) {
        limb(s, side, [side * 0.182, 0.50, 0.121], [side * 0.077, -0.17, 0.023], [side * 0.09, -0.43, 0.157 + side * 0.092], 0.125, hide, 'hoof')
        limb(s, side, [side * 0.24, 0.51, -0.39], [side * 0.063, -0.134, -0.067], [side * 0.05, -0.45 + (side > 0 ? 0.17 : 0), -0.078], 0.136, 0x748d70, 'hoof')
        ear(s, head, [side * 0.24, 0.143, -0.037], [0.095, 0.143, 0.048], -side * 0.98, 0x718254, 0xc49a70)
        eye(s, head, [side * 0.201, 0.074, 0.275], 0.064, 0xffca6d, side * 0.73)
        s.ellipsoid(head, ink, [side * 0.117, -0.073, 0.48], [0.044, 0.026, 0.026], [0.12, side * 0.60, 0])
      }
      s.tube(root, 0x6e5841, [[-0.31, 0.56, 0.103], [-0.313, 0.825, 0.04], [0, 0.954, -0.029], [0.312, 0.779, 0.039],
        [0.322, 0.53, 0.108]], 0.04, 'cloth')
      tag(s, root, [0.338, 0.657, 0.12], 0.078, 0x6baa71, 1.04)
    },
  },

  // Crabby
  BG22_HERO_000_Buddy: {
    height: 1.17, span: 1.99, motion: 'stalk',
    build(s) {
      const { root } = s
      const red = 0xb3433b
      const orange = 0xe2814d
      s.ellipsoid(root, 0x8d423d, [0, 0.45, -0.006], [0.442, 0.227, 0.342], undefined, 'hide')
      s.ellipsoid(root, orange, [0, 0.57, -0.08], [0.488, 0.213, 0.351], [0.17, 0, 0], 'hide')
      for (const side of sides) {
        for (const [i, z] of [-0.25, -0.097, 0.047, 0.169].entries()) {
          const leg = s.joint(root, 'leg', [side * 0.347, 0.483, z], side)
          const reach = 0.31 + (i === 1 || i === 2 ? 0.12 : 0)
          s.tube(leg, orange, [[0, 0, 0], [side * reach * 0.47, 0.06, z * 0.38],
            [side * reach * 0.84, -0.146, z * 0.72], [side * reach, -0.414, z * 1.23]], [0.081, 0.072, 0.052, 0.015], 'hide')
          s.ellipsoid(leg, red, [side * reach * 0.49, 0.053, z * 0.4], [0.093, 0.087, 0.074], undefined, 'hide')
        }
        const arm = s.joint(root, 'arm', [side * 0.322, 0.52, 0.202], side, [side * 0.15, side * 0.30, -side * 0.15])
        const size = side === 1 ? 1.40 : 0.77
        s.tube(arm, red, [[0, 0, 0], [side * 0.172, -0.06, 0.177], [side * 0.21, 0.012, 0.37]], [0.108, 0.086, 0.101], 'hide')
        s.ellipsoid(arm, orange, [side * 0.206, 0.054, 0.438], [size * 0.184, size * 0.15, size * 0.209], [0.21, 0, side * 0.24], 'hide')
        const pincer = s.group(arm, [side * 0.205, 0.07, 0.52], [-0.28, 0, 0])
        for (const finger of sides) {
          const curl = finger * size
          s.tube(pincer, finger > 0 ? orange : red, [[curl * 0.064, 0.009, 0], [curl * 0.166, 0.055, 0.136],
            [curl * 0.155, 0.105, 0.285], [curl * 0.043, 0.127, 0.369]], [0.106 * size, 0.096 * size, 0.054 * size, 0.008], 'hide')
          for (const z of [0.12, 0.205]) s.facet(pincer, bone, [curl * 0.079, 0.088, z], [size * 0.068, 0.04, 0.045], [0, 0, finger * 0.6])
        }
      }
      const head = s.joint(root, 'head', [0, 0.52, 0.217])
      for (const side of sides) {
        s.tube(head, red, [[side * 0.105, 0, 0], [side * 0.163, 0.181, 0.088]], [0.046, 0.037], 'hide')
        eye(s, head, [side * 0.16, 0.187, 0.103], 0.085, 0xffd470, side * 0.20)
        s.tube(head, red, [[side * 0.065, -0.035, 0.072], [side * 0.136, 0.006, 0.186], [side * 0.099, 0.029, 0.241]], [0.049, 0.038, 0.008], 'hide')
      }
      tag(s, root, [0.17, 0.671, 0.189], 0.084, 0x4f9eaa, 0.35)
    },
  },

  // Tamuzo
  BG23_HERO_201_Buddy: {
    height: 1.31, span: 1.86, motion: 'slither',
    build(s) {
      const { root } = s
      const violet = 0x694777
      const coral = 0xdc7d80
      const head = s.joint(root, 'head', [0, 0.65, 0.053], 0, [0.12, -0.21, -0.13])
      s.ellipsoid(head, violet, [0, 0.231, -0.062], [0.391, 0.465, 0.351], [-0.23, 0, 0], 'hide')
      s.ellipsoid(head, 0xa35d90, [0, 0.08, 0.11], [0.331, 0.288, 0.257], [-0.23, 0, 0], 'hide')
      for (const [i, angle] of [-2.54, -1.74, -0.95, -0.25, 0.55, 1.31, 2.07, 2.87].entries()) {
        const side = Math.sign(angle)
        const arm = s.joint(root, 'tail', [Math.sin(angle) * 0.277, 0.57, Math.cos(angle) * 0.201], side, [0, angle, 0])
        const curl = i === 1 || i === 5 ? 0.61 : 0.31
        s.tube(arm, violet, [[0, 0, 0], [0.026, -0.29, 0.242], [-side * 0.084, -0.49, 0.474],
          [-side * 0.22, -0.42, 0.644], [-side * 0.195, curl - 0.55, 0.62]], [0.151, 0.124, 0.088, 0.053, 0.011], 'hide')
        for (const [x, y, z, radius] of [[0.016, -0.22, 0.331, 0.067], [-side * 0.053, -0.39, 0.495, 0.056], [-side * 0.143, -0.378, 0.603, 0.04]]) {
          sucker(s, arm, [x, y, z], new Vector3(0, 0.53, 0.848).normalize(), radius, coral)
        }
      }
      for (const side of sides) {
        s.ellipsoid(head, coral, [side * 0.23, 0.109, 0.236], [0.134, 0.149, 0.106], [0.1, side * 0.51, 0], 'hide')
        eye(s, head, [side * 0.232, 0.104, 0.312], 0.092, 0xf8ca67, side * 0.45, true)
        leaf(s, head, 0xd4819d, [side * 0.211, 0.437, -0.07], [0.105, 0.259, 0.071], [-0.53, 0, -side * 0.96])
      }
      s.ellipsoid(head, ink, [0, -0.066, 0.349], [0.112, 0.064, 0.038])
      for (const x of [-0.052, 0.052]) s.facet(head, bone, [x, -0.043, 0.374], [0.029, 0.049, 0.018])
      tag(s, head, [0, 0.336, 0.27], 0.10, 0x54a1ad)
    },
  },

  // Watfin
  BG23_HERO_303_Buddy: {
    height: 1.34, span: 1.48, motion: 'stride',
    build(s) {
      const { root } = s
      const green = 0x688d5f
      const plaid = 0x885746
      s.ellipsoid(root, green, [0, 0.658, -0.017], [0.298, 0.365, 0.258], undefined, 'hide')
      s.ellipsoid(root, 0xd4cc80, [0, 0.646, 0.173], [0.236, 0.306, 0.174], undefined, 'hide')
      const head = frogFace(s, 0.99, 0.307, [0.03, -0.09, -0.115], green, 0xd1ca84, 0xffbc60)
      const hat = s.group(head, [0, 0.249, 0.071], [-0.11, 0.17, 0.14])
      s.ellipsoid(hat, plaid, [0, 0.083, 0], [0.295, 0.178, 0.253], undefined, 'cloth')
      s.ellipsoid(hat, 0x96684e, [0, 0.021, 0.159], [0.267, 0.037, 0.246], [-0.16, 0, 0], 'cloth')
      s.ellipsoid(hat, plaid, [0, 0.021, -0.179], [0.229, 0.042, 0.178], [0.25, 0, 0], 'cloth')
      for (const x of [-0.117, 0.07]) {
        s.tube(hat, 0xb38a62, [[x, 0.038, 0.384], [x, 0.038, 0.243], [x, 0.195, 0.141], [x, 0.229, -0.089]], 0.016, 'cloth')
      }
      for (const side of sides) {
        limb(s, side, [side * 0.186, 0.476, -0.067], [side * 0.122, -0.124, 0.046], [side * 0.096, -0.42, 0.12 + side * 0.125], 0.135, green, 'web')
        const arm = s.joint(root, 'arm', [side * 0.232, 0.833, 0.034], side)
        const hand: Point = [side * 0.201, -0.12 + side * 0.158, 0.316]
        s.tube(arm, plaid, [[0, 0, 0], [side * 0.20, -0.168, 0.124], hand], [0.122, 0.101, 0.071], 'cloth')
        s.ellipsoid(arm, green, hand, [0.087, 0.065, 0.097], undefined, 'hide')
        leaf(s, root, plaid, [side * 0.166, 0.848, -0.127], [0.184, 0.556, 0.088], [0.39, side * 0.65, side * 2.92], 'cloth')
        if (side === 1) {
          const lens = s.group(arm, hand, [-0.21, -0.16, -0.26])
          s.tube(lens, 0x563f32, [[0, -0.07, 0], [0, 0.141, 0.042]], 0.038)
          s.torus(lens, brass, [0, 0.269, 0.059], 0.151, 0.035, undefined, 'trim')
          s.tube(lens, 0xb7ead6, [[-0.096, 0.281, 0.066], [-0.061, 0.333, 0.064], [-0.024, 0.348, 0.064]], 0.014)
        }
      }
      tag(s, root, [0.015, 0.846, 0.299], 0.068, 0x769072)
    },
  },

  // Arfus
  TB_BaconShop_HERO_22_Buddy: {
    height: 1.28, span: 1.52, motion: 'bound', lift: 0.12,
    build(s) {
      const { root } = s
      const coat = 0x78bdd0
      const mist = 0xa9e6de
      s.ellipsoid(root, coat, [0, 0.566, -0.173], [0.252, 0.294, 0.412], [0.33, 0, 0], 'hide')
      s.ellipsoid(root, mist, [0, 0.555, 0.115], [0.226, 0.25, 0.252], [-0.36, 0, 0], 'hide')
      const tail = s.joint(root, 'tail', [0, 0.60, -0.45], -1)
      s.tube(tail, 0x8ecee2, [[0, 0, 0], [-0.096, 0.087, -0.194], [-0.135, 0.269, -0.244], [-0.104, 0.408, -0.197]], [0.12, 0.091, 0.052, 0.008], 'hide')
      for (const side of sides) {
        limb(s, side, [side * 0.158, 0.454, -0.314], [side * 0.086, -0.169, 0.123], [side * 0.067, -0.326, -0.015 + side * 0.095], 0.117, coat)
        limb(s, side, [side * 0.167, 0.451, 0.203], [side * 0.074, -0.145, 0.131], [side * 0.066, -0.288 + side * 0.09, 0.181], 0.112, mist)
        leaf(s, root, 0x7be4eb, [side * 0.164, 0.503, -0.381], [0.087, 0.388, 0.056], [-1.52, -side * 0.26, -side * 0.46], 'glow')
      }
      const head = s.joint(root, 'head', [0, 0.799, 0.219], 0, [-0.11, -0.19, 0.16])
      s.ellipsoid(head, coat, [0, 0.026, 0.105], [0.289, 0.26, 0.262], undefined, 'hide')
      s.ellipsoid(head, mist, [0, -0.09, 0.29], [0.183, 0.113, 0.173], undefined, 'hide')
      s.ellipsoid(head, 0x3f687c, [0, -0.039, 0.424], [0.089, 0.055, 0.042])
      for (const side of sides) {
        const flap = s.joint(head, 'crest', [side * 0.207, 0.181, 0.012], side, [-0.33, side * 0.26, -side * 1.46])
        leaf(s, flap, 0x578ba9, [0, 0, 0], [0.113, 0.317 + side * 0.05, 0.080], [0.36, 0, -side * 0.58])
        eye(s, head, [side * 0.157, 0.062, 0.292], 0.076, 0xd6fffe, side * 0.5)
      }
      s.torus(root, 0x546683, [0, 0.692, 0.221], 0.218, 0.038, [-1.18, 0, 0], 'cloth')
      tag(s, root, [0.031, 0.603, 0.439], 0.102, 0x92fff9)
    },
  },

  // Crazy Monkey
  TB_BaconShop_HERO_38_Buddy: {
    height: 1.4, span: 1.72, motion: 'bound',
    build(s) {
      const { root } = s
      const brown = 0x875b40
      const tan = 0xcb9a71
      s.ellipsoid(root, brown, [0, 0.743, -0.059], [0.268, 0.396, 0.222], [0.27, 0, 0.13], 'hide')
      s.ellipsoid(root, tan, [0, 0.736, 0.137], [0.201, 0.291, 0.142], [0.19, 0, 0.11], 'hide')
      const tail = s.joint(root, 'tail', [0, 0.585, -0.222])
      s.tube(tail, brown, [[0, 0, 0], [0.258, -0.121, -0.17], [0.505, -0.022, -0.237], [0.636, 0.206, -0.193],
        [0.543, 0.404, -0.109], [0.381, 0.364, -0.111]], [0.089, 0.074, 0.055, 0.043, 0.036, 0.016], 'hide')
      const head = s.joint(root, 'head', [0.024, 1.068, 0.121], 0, [-0.108, 0.16, 0.18])
      s.ellipsoid(head, brown, [0, 0.073, 0.041], [0.235, 0.243, 0.224], undefined, 'hide')
      s.ellipsoid(head, tan, [0, -0.065, 0.213], [0.17, 0.102, 0.112], undefined, 'hide')
      const jaw = s.joint(head, 'jaw', [0, -0.071, 0.139], 0, [0.17, 0, 0])
      s.ellipsoid(jaw, ink, [0, -0.028, 0.106], [0.137, 0.047, 0.056])
      s.bevel(jaw, bone, [0, -0.021, 0.151], [0.21, 0.043, 0.023])
      s.ellipsoid(jaw, tan, [0, -0.070, 0.096], [0.133, 0.044, 0.072], undefined, 'hide')
      for (const side of sides) {
        ear(s, head, [side * 0.211, 0.037, -0.012], [0.108, 0.131, 0.056], -side * 0.46, brown, tan)
        eye(s, head, [side * 0.112, 0.085, 0.228], 0.077, 0xffc971, side * 0.19)
        s.ellipsoid(head, 0x50342f, [side * 0.047, -0.011, 0.311], [0.031, 0.023, 0.020])
        limb(s, side, [side * 0.141, 0.513, 0.013], [side * 0.177, -0.193, 0.095], [side * 0.152, -0.46 + (side === 1 ? 0.125 : 0), 0.141], 0.123, brown)
        const arm = s.joint(root, 'arm', [side * 0.221, 0.927, -0.013], side)
        const hand: Point = [side * 0.41, side === 1 ? 0.218 : -0.481, side === 1 ? 0.329 : 0.084]
        s.tube(arm, brown, [[0, 0, 0], [side * 0.317, -0.15, 0.09], hand], [0.115, 0.094, 0.056], 'hide')
        s.ellipsoid(arm, tan, hand, [0.089, 0.10, 0.074], undefined, 'hide')
        if (side === 1) {
          const fruit = s.group(arm, [0.404, 0.203, 0.391], [0.09, -0.18, -0.23])
          for (const [i, z] of [-0.09, 0, 0.09].entries()) {
            s.tube(fruit, i === 1 ? 0xe7bb3e : 0xf8d964, [[0, 0.16, 0.02], [-0.05, -0.017, z],
              [0.047, -0.142, z * 1.25], [0.184 + i * 0.031, -0.10 + i * 0.034, z]], [0.029, 0.055, 0.053, 0.016], 'hide')
          }
          s.tube(fruit, 0x76904a, [[0, 0.118, 0.02], [0.012, 0.23, 0.011]], 0.029, 'hide')
        }
      }
      for (const x of [-0.07, 0.054]) leaf(s, head, brown, [x, 0.242, 0.023], [0.064, 0.201, 0.039], [-0.24, 0, -0.36])
      tag(s, head, [-0.29, -0.008, 0.038], 0.055, 0xc88442, -0.63)
    },
  },

  // Maxwell, Mighty Steed
  TB_BaconShop_HERO_40_Buddy: {
    height: 1.69, span: 2.04, motion: 'stride',
    build(s) {
      const { root } = s
      const chestnut = 0xa3644b
      const mane = 0x513438
      const teal = 0x427d86
      s.ellipsoid(root, chestnut, [0, 0.98, -0.13], [0.305, 0.338, 0.585], [0.08, 0, 0], 'hide')
      s.ellipsoid(root, chestnut, [0, 1.14, 0.331], [0.232, 0.499, 0.251], [0.48, 0, 0], 'hide')
      s.ellipsoid(root, teal, [0, 1.166, -0.17], [0.329, 0.23, 0.427], [0.17, 0, 0], 'cloth')
      s.ellipsoid(root, 0x664234, [0, 1.323, -0.17], [0.244, 0.108, 0.307], undefined, 'matte')
      const tail = s.joint(root, 'tail', [0, 1.116, -0.644])
      s.tube(tail, mane, [[0, 0, 0], [0.081, -0.089, -0.247], [0.144, -0.338, -0.347], [0.332, -0.484, -0.322]], [0.095, 0.115, 0.086, 0.011], 'hide')
      for (const [i, y] of [1.529, 1.416, 1.30, 1.174].entries()) {
        leaf(s, root, mane, [0.023, y, 0.36 - i * 0.096], [0.118, 0.342, 0.069], [1.30, 0.2, 2.5])
      }
      for (const side of sides) {
        limb(s, side, [side * 0.217, 0.87, 0.263], [side * 0.043, -0.396, side > 0 ? 0.24 : -0.05],
          [side * 0.048, side > 0 ? -0.58 : -0.79, side > 0 ? 0.37 : 0.07], 0.125, chestnut, 'hoof')
        limb(s, side, [side * 0.22, 0.875, -0.48], [side * 0.057, -0.37, -0.165],
          [side * 0.058, -0.799, -0.038 + side * 0.112], 0.17, chestnut, 'hoof')
        leaf(s, root, teal, [side * 0.271, 1.232, -0.11], [0.217, 0.495, 0.075], [0.10, side * -0.83, side * 2.83], 'cloth')
        tag(s, root, [side * 0.353, 1.065, -0.021], 0.101, 0x73b9b5, side * 1.04)
      }
      const head = s.joint(root, 'head', [0, 1.48, 0.51], 0, [0.22, -0.16, -0.045])
      s.ellipsoid(head, chestnut, [0, 0.104, 0.116], [0.217, 0.248, 0.266], [0.52, 0, 0], 'hide')
      s.ellipsoid(head, 0xbd8161, [0, -0.086, 0.321], [0.147, 0.145, 0.179], [0.54, 0, 0], 'hide')
      s.ellipsoid(head, 0xefddac, [0, 0.09, 0.347], [0.057, 0.232, 0.036], [0.52, 0, 0], 'hide')
      for (const side of sides) {
        leaf(s, head, chestnut, [side * 0.116, 0.285, 0.016], [0.071, 0.217, 0.059], [-0.29, 0, -side * 0.34])
        eye(s, head, [side * 0.161, 0.152, 0.239], 0.059, 0xeaa461, side * 0.76)
        s.ellipsoid(head, mane, [side * 0.074, -0.084, 0.468], [0.031, 0.036, 0.014], [0.43, side * 0.57, 0])
        s.tube(head, mane, [[side * 0.163, 0.22, 0.007], [side * 0.18, 0.07, 0.17], [side * 0.162, -0.123, 0.387]], 0.024)
        s.torus(head, brass, [side * 0.158, -0.108, 0.383], 0.046, 0.015, [0, side * 1.11, 0], 'trim')
      }
    },
  },

  // Sharkbait
  TB_BaconShop_HERO_68_Buddy: {
    height: 1.62, span: 1.8, motion: 'fly', lift: 0.15,
    build(s) {
      const head = parrot(s, { body: 0x428e6c, breast: 0x76b065, flight: 0x2c6c72, coverts: 0xc76747, mask: 0xe4bd89,
        beak: 0xd19150, spread: 0.40, reach: 0.95, tuck: 0.04, height: 1.55, bill: 0.132, tail: 0.85 })
      const cap = s.group(head, [0.033, 0.278, 0.018], [-0.15, 0.18, -0.20])
      s.ellipsoid(cap, 0x453047, [0, 0.06, 0], [0.268, 0.123, 0.215], undefined, 'cloth')
      s.relief(cap, 0x453047, [[-0.395, 0.174], [-0.294, 0.114], [-0.172, 0.153], [0, 0.251], [0.177, 0.158],
        [0.315, 0.124], [0.41, 0.181], [0.304, -0.025], [0.008, -0.073], [-0.308, -0.034]], 0.07, [0, 0.044, 0.143], [-0.18, 0, 0], 'cloth')
      s.tube(cap, brass, [[-0.372, 0.202, 0.163], [-0.192, 0.206, 0.183], [0, 0.285, 0.185], [0.23, 0.197, 0.179],
        [0.385, 0.214, 0.158]], 0.019, 'trim')
      s.ellipsoid(cap, bone, [0, 0.161, 0.199], [0.064, 0.067, 0.027])
      for (const side of sides) {
        s.ellipsoid(cap, ink, [side * 0.021, 0.163, 0.222], [0.015, 0.017, 0.007])
        s.tube(cap, bone, [[side * 0.068, 0.049, 0.211], [-side * 0.072, 0.109, 0.211]], 0.014)
      }
      s.torus(head, brass, [0.269, -0.049, 0.174], 0.082, 0.021, [0.15, 0.64, -0.31], 'trim')
    },
  },

  // Half-Shell
  BG19_010t: {
    height: 1.07, span: 1.75, motion: 'stalk',
    build(s) {
      const { root } = s
      const skin = 0x679572
      const shell = 0x548b62
      s.ellipsoid(root, 0x899461, [0, 0.43, -0.091], [0.486, 0.265, 0.571], undefined, 'hide')
      s.ellipsoid(root, 0x455b47, [0, 0.605, -0.14], [0.52, 0.371, 0.582], undefined, 'hide')
      for (const [x, y, z, yaw] of [[0, 0.967, -0.18, 0], [-0.325, 0.848, -0.24, -0.49], [0.328, 0.827, -0.24, 0.56],
        [0, 0.85, 0.194, 0], [-0.208, 0.786, 0.184, -0.55], [0.209, 0.81, 0.176, 0.52], [0, 0.832, -0.493, 0]]) {
        const plate = s.group(root, [x, y, z], [-1.37 + z * 1.19, 0, -yaw])
        s.relief(plate, shell, [[-0.148, 0.091], [-0.125, -0.112], [0, -0.18], [0.135, -0.103],
          [0.155, 0.08], [0.015, 0.173]], 0.064, [0, 0, 0], undefined, 'hide')
        s.facet(plate, 0x7aab72, [0, 0, 0.043], [0.104, 0.117, 0.036], undefined, 'hide')
      }
      for (const side of sides) {
        s.tube(root, 0xa2a16b, [[0, 0.595, 0.451], [side * 0.37, 0.59, 0.255], [side * 0.52, 0.573, -0.159],
          [side * 0.357, 0.522, -0.541], [0, 0.51, -0.705]], 0.045, 'hide')
        limb(s, side, [side * 0.333, 0.398, -0.426], [side * 0.139, -0.149, -0.054], [side * 0.103, -0.296, -0.001], 0.145, skin)
        limb(s, side, [side * 0.324, 0.404, 0.227], [side * 0.142, -0.143, 0.046], [side * 0.12, -0.316, 0.18 + side * 0.08], 0.142, skin)
      }
      const head = s.joint(root, 'head', [0, 0.518, 0.42], 0, [-0.17, 0.19, 0.054])
      s.tube(head, skin, [[0, -0.059, -0.083], [0, -0.042, 0.137], [0, 0.042, 0.315]], [0.157, 0.139, 0.113], 'hide')
      s.ellipsoid(head, skin, [0, 0.073, 0.33], [0.196, 0.162, 0.22], undefined, 'hide')
      s.ellipsoid(head, 0xb1af76, [0, -0.009, 0.405], [0.168, 0.097, 0.17], undefined, 'hide')
      s.tube(head, ink, [[-0.133, -0.019, 0.45], [0, -0.055, 0.568], [0.137, -0.025, 0.458]], 0.011)
      for (const side of sides) eye(s, head, [side * 0.145, 0.097, 0.424], 0.064, 0xffc77a, side * 0.63)
      const tail = s.joint(root, 'tail', [0, 0.39, -0.611])
      s.tube(tail, skin, [[0, 0, 0], [-0.053, -0.052, -0.135], [-0.128, -0.033, -0.246]], [0.089, 0.067, 0.008], 'hide')
      tag(s, root, [0.351, 0.659, 0.315], 0.078, 0x8fab72, 0.72)
    },
  },

  // Ozumat's Tentacles grow from a short hook into a broad, high curl.
  BG23_HERO_201pt: tentacle(0.84, 1.10, 0.147, [[0, 0, 0], [-0.12, 0.17, -0.047], [-0.13, 0.40, -0.13],
    [0.018, 0.63, -0.11], [0.20, 0.665, -0.042], [0.31, 0.53, 0.019]], 0),
  BG23_HERO_201pt2: tentacle(1.01, 1.22, 0.169, [[0, 0, 0], [-0.14, 0.183, -0.062], [-0.158, 0.455, -0.12],
    [0.019, 0.74, -0.098], [0.257, 0.795, -0.018], [0.391, 0.59, 0.076], [0.287, 0.49, 0.162]], 1),
  BG23_HERO_201pt3: tentacle(1.16, 1.34, 0.19, [[0, 0, 0], [-0.168, 0.21, -0.094], [-0.195, 0.53, -0.156],
    [-0.008, 0.874, -0.126], [0.275, 0.965, -0.060], [0.426, 0.718, 0.063], [0.319, 0.578, 0.177]], 2),
  BG23_HERO_201pt4: tentacle(1.32, 1.48, 0.211, [[0, 0, 0], [-0.178, 0.24, -0.108], [-0.236, 0.61, -0.178],
    [-0.039, 0.984, -0.147], [0.295, 1.08, -0.073], [0.487, 0.839, 0.071], [0.397, 0.666, 0.194], [0.214, 0.685, 0.246]], 3),
  BG23_HERO_201pt5: tentacle(1.49, 1.64, 0.234, [[0, 0, 0], [-0.205, 0.26, -0.113], [-0.276, 0.696, -0.20],
    [-0.074, 1.105, -0.177], [0.277, 1.255, -0.109], [0.529, 1.017, 0.045], [0.485, 0.812, 0.202], [0.269, 0.754, 0.279], [0.208, 0.873, 0.32]], 4),
  BG23_HERO_201pt6: tentacle(1.67, 1.83, 0.258, [[0, 0, 0], [-0.223, 0.297, -0.13], [-0.306, 0.763, -0.23],
    [-0.137, 1.251, -0.211], [0.237, 1.447, -0.15], [0.576, 1.208, 0.008], [0.594, 0.941, 0.185], [0.383, 0.822, 0.301],
    [0.219, 0.908, 0.374], [0.279, 1.058, 0.414]], 5),

  // Emperor Cobra
  BG_EX1_170: {
    height: 1.58, span: 1.72, motion: 'slither',
    build(s) {
      const skin = 0x487968
      const path: Point[] = [[0.645, 0.297, 0.03], [0.562, 0.138, -0.372], [0.115, 0.15, -0.54], [-0.429, 0.163, -0.354],
        [-0.52, 0.186, 0.144], [-0.107, 0.27, 0.337], [0.184, 0.453, 0.082], [0.126, 0.82, -0.061], [0.015, 1.351, 0.084]]
      snakeBody(s, skin, 0x286365, path, [0.033, 0.071, 0.12, 0.164, 0.18, 0.188, 0.164, 0.147, 0.159])
      const head = snakeHead(s, path[path.length - 1], skin, 0xdbc480, 0xffd76e, 0.203, 0.08)
      const hood = s.joint(s.root, 'crest', [0.055, 1.126, 0.018], 0, [-0.08, 0, 0])
      for (const side of sides) {
        const ribs = [[0.031, 0.31, 0.026, 0.03], [0.18, 0.265, 0.034, 0.20], [0.36, 0.164, -0.01, 0.292],
          [0.43, -0.025, -0.086, 0.297], [0.346, -0.214, -0.103, 0.234], [0.17, -0.445, -0.068, 0.116], [0.049, -0.518, 0.008, 0.04]]
        s.ribbon(hood, 0xd5a15a, ribs.map(([reach, y, z, width]) => [0, 0.35, 0.72, 1].map((v): Point => [side * (reach - (1 - v) * width), y - Math.sin(v * Math.PI) * 0.028, z + Math.sin(v * Math.PI) * 0.063])), 'hide', 0.07)
        s.tube(hood, 0x485e50, ribs.map(([x, y, z]): Point => [side * x, y, z + 0.021]), [0.018, 0.036, 0.052, 0.06, 0.049, 0.027, 0.01], 'hide')
        s.ellipsoid(hood, 0x885441, [side * 0.269, 0.064, 0.044], [0.093, 0.128, 0.029], [-0.08, side * -0.30, -side * 0.24], 'hide')
        s.ellipsoid(hood, 0xf0bc65, [side * 0.274, 0.067, 0.062], [0.042, 0.071, 0.027], [-0.08, side * -0.30, -side * 0.24], 'hide')
      }
      tag(s, head, [0, 0.16, 0.12], 0.072, 0x6dab72)
    },
  },

  // Snake
  BG_EX1_554t: {
    height: 0.88, span: 1.37, motion: 'slither',
    build(s) {
      const skin = 0x76994d
      const path: Point[] = [[-0.56, 0.092, -0.47], [-0.31, 0.102, -0.59], [0.118, 0.111, -0.54], [0.4, 0.117, -0.331],
        [0.24, 0.125, -0.116], [-0.171, 0.133, -0.016], [-0.294, 0.176, 0.135], [-0.072, 0.279, 0.24], [0.174, 0.507, 0.283]]
      snakeBody(s, skin, 0x374f38, path, [0.015, 0.044, 0.064, 0.085, 0.098, 0.108, 0.122, 0.129, 0.107])
      const head = snakeHead(s, path[path.length - 1], skin, 0xe1cf85, 0xffab5d, 0.157, -0.028)
      const tail = s.joint(s.root, 'tail', path[0])
      s.tube(tail, skin, [[0, 0, 0], [-0.104, 0.05, 0.097], [-0.164, 0.148, 0.13]], [0.019, 0.012, 0.004], 'hide')
      s.torus(s.root, brass, [0.011, 0.334, 0.258], 0.124, 0.019, [-0.24, -0.17, 0], 'trim')
      s.facet(head, 0x3b5742, [0, 0.119, 0.134], [0.066, 0.017, 0.083], undefined, 'hide')
    },
  },

  // Fish of N'Zoth
  TB_BaconShop_HP_105t: {
    height: 1.20, span: 1.81, motion: 'hover', lift: 0.27,
    build(s) {
      const { root } = s
      const skin = 0x467579
      const violet = 0x765585
      const head = s.joint(root, 'head', [0, 0.74, 0.155], 0, [0.066, -0.19, 0.08])
      s.ellipsoid(root, skin, [0, 0.69, -0.18], [0.321, 0.428, 0.506], undefined, 'hide')
      s.ellipsoid(head, skin, [0, 0.007, 0.04], [0.359, 0.349, 0.323], undefined, 'hide')
      s.ellipsoid(head, 0xa1b49d, [0, -0.185, 0.126], [0.271, 0.163, 0.213], undefined, 'hide')
      s.ellipsoid(head, ink, [0, -0.057, 0.334], [0.22, 0.124, 0.082])
      const jaw = s.joint(head, 'jaw', [0, -0.113, 0.17], 0, [0.23, 0, 0])
      s.ellipsoid(jaw, 0x648c88, [0, -0.079, 0.18], [0.225, 0.075, 0.127], undefined, 'hide')
      const tail = s.joint(root, 'tail', [0, 0.69, -0.57], 0, [0, -0.39, 0])
      s.tube(tail, skin, [[0, 0, 0], [0.082, 0.018, -0.207], [0.126, 0.018, -0.293]], [0.17, 0.116, 0.072], 'hide')
      s.relief(tail, violet, [[-0.126, 0], [-0.28, 0.34], [-0.624, 0.48], [-0.50, 0.135], [-0.313, 0.039],
        [-0.52, -0.127], [-0.548, -0.384], [-0.24, -0.291], [-0.113, -0.094]], 0.059, [0.121, 0.019, -0.222], [0, Math.PI / 2, 0], 'hide')
      for (const side of sides) {
        const fin = s.joint(root, 'wing', [side * 0.221, 0.693, -0.15], side)
        leaf(s, fin, violet, [0, 0, 0], [0.127, 0.503, 0.062], [0.40, side * 0.68, -side * 2.04])
        s.tube(head, 0x2b574f, [[side * 0.288, 0.151, 0.089], [side * 0.345, 0.022, 0.145], [side * 0.283, -0.167, 0.181]], 0.023, 'hide')
        eye(s, head, [side * 0.233, 0.075, 0.269], 0.131, 0xf1bb5b, side * 0.74, true)
        for (const [i, x] of [0.09, 0.148, 0.194].entries()) {
          s.tube(head, bone, [[side * x, 0.012 + i * 0.016, 0.367 - i * 0.012], [side * x * 0.94, -0.09 + i * 0.019, 0.399 - i * 0.02]], [0.029, 0.004])
        }
      }
      s.tube(head, 0x745d88, [[0, 0.26, 0.009], [-0.036, 0.433, 0.148], [-0.07, 0.491, 0.355], [-0.061, 0.424, 0.47]], [0.057, 0.044, 0.028, 0.024], 'hide')
      s.ellipsoid(head, 0x9decd1, [-0.061, 0.413, 0.473], [0.073, 0.074, 0.065], undefined, 'glow')
      s.torus(head, brass, [-0.062, 0.411, 0.476], 0.071, 0.015, [0.18, -0.16, 0], 'trim')
      s.socket(head, 'cast', [-0.061, 0.413, 0.483])
    },
  },
}
