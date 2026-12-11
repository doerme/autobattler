import type { Group } from 'three'
import {
  buildAlexstrasza, buildDeathwing, buildGalakrond, buildMalygos, buildNozdormu, buildOnyxia, buildSindragosa, buildYsera,
} from './hero-dragons.ts'
import type { Blueprint, Finish, Point, Sculpt } from './sculpt.ts'

const sides = [-1, 1] as const
const horizontal: Point = [Math.PI / 2, 0, 0]
const ivory = 0xead6ac
const ink = 0x241c28
const brass = 0xc89553

type Eye = { yaw?: number; tilt?: number; open?: number; slit?: boolean; glow?: boolean }

function eye(s: Sculpt, parent: Group, at: Point, radius: number, iris: number, options: Eye = {}) {
  const { yaw = 0, tilt = 0, open = 0.83, slit = false, glow = false } = options
  const socket = s.group(parent, at, [0, yaw, tilt])
  const height = radius * open
  s.ellipsoid(socket, ink, [0, 0, 0], [radius, height, radius * 0.45])
  s.ellipsoid(socket, iris, [0, 0, radius * 0.30], [radius * 0.80, height * 0.77, radius * 0.31], undefined,
    glow ? 'glow' : 'matte')
  s.ellipsoid(socket, ink, [-radius * 0.095, -height * 0.037, radius * 0.57],
    [radius * (slit ? 0.16 : 0.36), height * (slit ? 0.63 : 0.47), radius * 0.095])
  s.ellipsoid(socket, 0xffeed0, [-radius * 0.24, height * 0.28, radius * 0.635],
    [radius * 0.12, height * 0.12, radius * 0.065], undefined, 'glow')
}

function plume(s: Sculpt, parent: Group, color: number, start: Point, end: Point, width: number, finish: Finish = 'matte') {
  const [x, y, z] = start
  const dx = end[0] - x
  const dy = end[1] - y
  const dz = end[2] - z
  const plane = Math.hypot(dx, dy)
  const nx = plane > 0 ? -dy / plane : 1
  const ny = plane > 0 ? dx / plane : 0
  const rows = [[0, 0.38], [0.21, 0.88], [0.45, 1], [0.71, 0.67], [1, 0.035]]
  s.ribbon(parent, color, rows.map(([t, w]) => [-1, -0.46, 0, 0.46, 1].map((u): Point => {
    const cross = width * w * u
    const bend = width * t * (1 - t) * 0.64
    return [x + dx * t + nx * (cross + bend), y + dy * t + ny * (cross + bend),
      z + dz * t + width * w * (0.41 - u * u * 0.44)]
  })), finish, width * 0.28)
}

function paw(s: Sculpt, parent: Group, color: number, [x, y, z]: Point, size: number, claws?: number) {
  s.ellipsoid(parent, color, [x, y, z], [size, size * 0.60, size * 1.09], undefined, 'hide')
  for (const digit of [-1, 0, 1]) {
    const toe = x + digit * size * 0.57
    const reach = z + size * (1.09 - Math.abs(digit) * 0.12)
    s.ellipsoid(parent, color, [toe, y - size * 0.13, reach], [size * 0.38, size * 0.38, size * 0.54],
      [0.12, digit * 0.12, 0], 'hide')
    if (claws !== undefined) s.tube(parent, claws, [[toe, y, reach + size * 0.28],
      [toe + digit * size * 0.08, y - size * 0.04, reach + size * 0.63],
      [toe + digit * size * 0.12, y - size * 0.35, reach + size * 0.80]], [size * 0.20, size * 0.14, 0.003])
  }
}

function buildGalewing(s: Sculpt): void {
  const { root } = s
  const tawny = 0x9c623a
  const feather = 0xd4af7e
  const white = 0xede1bc
  const flight = 0x593c35
  const leather = 0x694334
  s.ellipsoid(root, tawny, [0, 0.79, -0.24], [0.43, 0.37, 0.63], [0.09, 0, 0], 'hide')
  s.ellipsoid(root, feather, [0, 0.97, 0.24], [0.37, 0.49, 0.37], [-0.25, 0, 0])
  for (const side of sides) {
    const hind = s.joint(root, 'leg', [side * 0.31, 0.66, -0.57], side)
    s.tube(hind, tawny, [[0, 0.13, -0.06], [side * 0.12, -0.18, -0.12], [side * 0.12, -0.39, -0.03],
      [side * 0.086, -0.53, 0.095]], [0.174, 0.143, 0.104, 0.083], 'hide')
    paw(s, hind, tawny, [side * 0.091, -0.566, 0.13], 0.126, ivory)
    const fore = s.joint(root, 'leg', [side * 0.25, 0.83, 0.30], side)
    s.tube(fore, 0xb68144, [[0, 0.13, 0], [side * 0.095, -0.21, 0.07], [side * 0.125, -0.55, 0.17],
      [side * 0.125, -0.711, 0.30]], [0.139, 0.126, 0.086, 0.055], 'hide')
    paw(s, fore, 0xc19759, [side * 0.124, -0.757, 0.317], 0.115, flight)
    for (const [x, y, z] of [[0.215, 1.21, 0.38], [0.248, 1.053, 0.45], [0.15, 0.91, 0.55]]) {
      plume(s, root, white, [side * x, y + 0.095, z], [side * (x + 0.085), y - 0.15, z + 0.071], 0.117)
    }

    const wing = s.joint(root, 'wing', [side * 0.30, 1.06, -0.10], side)
    s.tube(wing, tawny, [[0, 0, 0], [side * 0.24, 0.30, -0.03], [side * 0.46, 0.62, -0.20],
      [side * 0.56, 0.89, -0.34]], [0.154, 0.119, 0.085, 0.033])
    for (const [x, y, z, tipX, tipY, tipZ] of [[0.50, 0.73, -0.26, 0.71, 1.20, -0.46], [0.50, 0.65, -0.31, 0.78, 0.94, -0.55],
      [0.43, 0.54, -0.35, 0.83, 0.66, -0.63], [0.36, 0.42, -0.36, 0.8, 0.37, -0.68],
      [0.26, 0.29, -0.34, 0.68, 0.075, -0.65], [0.17, 0.14, -0.25, 0.49, -0.14, -0.58]]) {
      plume(s, wing, flight, [side * x, y, z], [side * tipX, tipY, tipZ], 0.116)
      plume(s, wing, feather, [side * (x - 0.07), y + 0.046, z + 0.036],
        [side * (x + (tipX - x) * 0.44), y + (tipY - y) * 0.43, z + (tipZ - z) * 0.44 + 0.049], 0.086)
    }
  }
  const head = s.joint(root, 'head', [0, 1.46, 0.47], 0, [-0.07, -0.13, 0.04])
  s.socket(head, 'portrait', [0.015, 0.118, 0.202])
  s.ellipsoid(head, white, [0, 0.08, 0.025], [0.28, 0.289, 0.302])
  s.tube(head, 0xe3aa51, [[0, 0.04, 0.207], [0, 0.017, 0.36], [0, -0.022, 0.447], [0, -0.125, 0.453]],
    [0.153, 0.133, 0.079, 0.007])
  const jaw = s.joint(head, 'jaw', [0, -0.086, 0.224])
  s.tube(jaw, 0x9f642d, [[0, -0.007, 0], [0, -0.043, 0.12], [0, -0.032, 0.20]], [0.106, 0.091, 0.02])
  s.socket(jaw, 'cast', [0, -0.030, 0.25])
  for (const side of sides) {
    plume(s, head, feather, [side * 0.20, 0.218, -0.10], [side * 0.28, 0.456, -0.252], 0.084)
    plume(s, head, white, [side * 0.22, 0.149, -0.09], [side * 0.364, 0.284, -0.264], 0.093)
    plume(s, head, 0xc29f73, [side * 0.22, -0.011, 0.019], [side * 0.332, -0.232, -0.183], 0.088)
    eye(s, head, [side * 0.205, 0.093, 0.195], 0.092, 0xe4a244, { yaw: side * 0.65, tilt: side * 0.19, open: 0.73 })
    s.tube(head, 0xbc9364, [[side * 0.128, 0.144, 0.238], [side * 0.236, 0.178, 0.198],
      [side * 0.312, 0.183, 0.075]], [0.023, 0.038, 0.004])
    s.tube(root, leather, [[side * 0.27, 1.08, -0.54], [side * 0.36, 0.98, -0.36], [side * 0.39, 0.72, -0.20],
      [side * 0.27, 0.60, -0.12]], [0.045, 0.046, 0.041, 0.028])
  }
  s.bevel(root, leather, [0, 1.12, -0.48], [0.52, 0.17, 0.45], [0.06, 0, 0], 'hide')
  s.tube(root, leather, [[-0.29, 1.15, 0.24], [-0.23, 1.04, 0.49], [0, 0.98, 0.58], [0.23, 1.04, 0.49], [0.29, 1.15, 0.24]], 0.040)
  s.facet(root, brass, [0, 0.98, 0.61], [0.11, 0.12, 0.053], undefined, 'trim')
  s.facet(root, 0x65a7c9, [0, 0.984, 0.659], [0.064, 0.076, 0.028], undefined, 'glow')
  s.socket(root, 'impact', [0, 1.04, 0.64])
  const tail = s.joint(root, 'tail', [0, 0.80, -0.72])
  s.tube(tail, tawny, [[0, 0, 0], [0.17, -0.184, -0.18], [0.44, -0.16, -0.30], [0.62, 0.04, -0.24]], [0.106, 0.073, 0.045, 0.019], 'hide')
  plume(s, tail, flight, [0.59, 0.015, -0.25], [0.733, 0.218, -0.18], 0.105)
}

function buildOzumat(s: Sculpt): void {
  const { root } = s
  const skin = 0x4a5440
  const outer = 0x657250
  const lip = 0x41847f
  const sucker = 0x82afa0
  const gill = 0x2f3d32
  const head = s.joint(root, 'head', [0, 1.00, -0.16], 0, [0.09, -0.13, -0.06])
  s.socket(head, 'portrait', [0, 0.073, 0.43])
  s.lathe(head, skin, [0, 0.15, -0.11], [[0, -0.48], [0.28, -0.38], [0.52, -0.25], [0.63, -0.01],
    [0.62, 0.236], [0.50, 0.49], [0.32, 0.68], [0.17, 0.75], [0, 0.77]], [-0.43, 0, 0], 'hide')
  s.ellipsoid(head, outer, [0, 0.159, 0.195], [0.54, 0.48, 0.417], [0.19, 0, 0], 'hide')
  s.ellipsoid(head, gill, [0, -0.224, 0.443], [0.323, 0.209, 0.179], undefined, 'hide')
  s.lathe(head, 0x9a8a54, [0, -0.237, 0.596], [[0.26, -0.037], [0.251, 0.083], [0.149, 0.147], [0.065, 0.184]],
    [1.26, 0, 0], 'hide')
  for (const side of sides) {
    eye(s, head, [side * 0.346, 0.020, 0.501], 0.109, 0xe5ce64, { yaw: side * 0.63, tilt: side * 0.30, open: 0.65, slit: true, glow: true })
    s.tube(head, outer, [[side * 0.185, 0.051, 0.57], [side * 0.34, 0.179, 0.54],
      [side * 0.49, 0.169, 0.405]], [0.05, 0.07, 0.036], 'hide')
    for (const i of [0, 1, 2]) {
      s.tube(head, gill, [[side * (0.339 + i * 0.065), 0.29 + i * 0.02, 0.457 - i * 0.11],
        [side * (0.44 + i * 0.062), 0.241 + i * 0.017, 0.41 - i * 0.127],
        [side * (0.49 + i * 0.045), 0.11, 0.33 - i * 0.117]], [0.011, 0.026, 0.009], 'hide')
    }
  }
  const arms: readonly { at: Point; shape: readonly Point[]; widths: readonly number[]; front?: boolean }[] = [
    { at: [0.36, 0.66, 0.33], shape: [[0, 0, 0], [0.38, -0.29, 0.18], [0.62, -0.27, 0.28],
      [0.70, 0.12, 0.37], [0.58, 0.58, 0.40], [0.33, 0.72, 0.46]], widths: [0.185, 0.161, 0.136, 0.106, 0.072, 0.011], front: true },
    { at: [-0.36, 0.63, 0.33], shape: [[0, 0, 0], [-0.40, -0.34, 0.16], [-0.67, -0.35, 0.31],
      [-0.71, -0.05, 0.44], [-0.49, 0.14, 0.45], [-0.38, 0.015, 0.46]], widths: [0.186, 0.169, 0.119, 0.081, 0.05, 0.009] },
    { at: [0.17, 0.58, 0.42], shape: [[0, 0, 0], [0.11, -0.23, 0.28], [0.27, -0.39, 0.48],
      [0.21, -0.37, 0.63], [-0.02, -0.28, 0.61]], widths: [0.15, 0.135, 0.105, 0.069, 0.008] },
    { at: [-0.15, 0.58, 0.42], shape: [[0, 0, 0], [-0.04, -0.29, 0.20], [-0.10, -0.45, 0.38],
      [-0.35, -0.43, 0.48], [-0.53, -0.31, 0.42]], widths: [0.153, 0.129, 0.095, 0.057, 0.009] },
    { at: [0.41, 0.70, -0.10], shape: [[0, 0, 0], [0.38, -0.18, -0.14], [0.60, -0.11, -0.27],
      [0.64, 0.17, -0.26], [0.49, 0.34, -0.22]], widths: [0.19, 0.148, 0.101, 0.063, 0.008] },
    { at: [-0.44, 0.67, -0.11], shape: [[0, 0, 0], [-0.35, -0.19, -0.16], [-0.59, 0.01, -0.21],
      [-0.62, 0.31, -0.16], [-0.46, 0.49, -0.03]], widths: [0.179, 0.139, 0.094, 0.058, 0.009] },
    { at: [0.26, 0.60, -0.32], shape: [[0, 0, 0], [0.24, -0.26, -0.28], [0.50, -0.39, -0.48],
      [0.73, -0.33, -0.42], [0.83, -0.15, -0.30]], widths: [0.169, 0.126, 0.091, 0.047, 0.008] },
    { at: [-0.26, 0.59, -0.32], shape: [[0, 0, 0], [-0.18, -0.26, -0.31], [-0.36, -0.35, -0.55],
      [-0.60, -0.22, -0.58], [-0.68, -0.02, -0.46]], widths: [0.161, 0.118, 0.083, 0.043, 0.009] },
  ]
  for (const { at, shape, widths, front } of arms) {
    const side = Math.sign(at[0])
    const arm = s.joint(root, front ? 'arm' : 'tail', at, side)
    s.tube(arm, skin, shape, widths, 'hide')
    s.tube(arm, lip, shape.map(([x, y, z], i): Point => [x - side * widths[i] * 0.22, y + widths[i] * 0.18, z + widths[i] * 0.72]),
      widths.map(r => r * 0.53), 'hide')
    for (let i = 1; i < shape.length - 1; i += 1) {
      const [x, y, z] = shape[i]
      const [nx, ny, nz] = shape[i + 1]
      const radius = widths[i]
      for (const [t, across] of [[0.04, -0.32], [0.45, 0.25]]) {
        const cup = radius * (0.36 - t * 0.12)
        const point: Point = [x + (nx - x) * t + radius * across, y + (ny - y) * t, z + (nz - z) * t + radius * (1.14 - t * 0.42)]
        s.torus(arm, sucker, point, cup, cup * 0.27, [-0.26, -side * 0.28, 0], 'hide')
        s.ellipsoid(arm, gill, point, [cup * 0.81, cup * 0.77, cup * 0.21])
      }
    }
    if (front) s.socket(arm, 'cast', [0.35, 0.71, 0.49])
  }
  s.socket(head, 'impact', [0, 0.012, 0.60])
}

function buildEnhanceOMechano(s: Sculpt): void {
  const { root } = s
  const plate = 0x9d6936
  const dark = 0x413d36
  const edge = 0xd9aa58
  const lamp = 0x8df4ed
  s.lathe(root, dark, [0, 1.19, 0], [[0, -0.515], [0.41, -0.51], [0.58, -0.29], [0.62, 0.18],
    [0.51, 0.47], [0.29, 0.56], [0, 0.59]], undefined, 'metal')
  s.lathe(root, plate, [0, 1.19, 0], [[0.526, -0.35], [0.606, -0.25], [0.657, 0.05], [0.594, 0.36],
    [0.46, 0.48], [0.31, 0.51]], undefined, 'metal')
  s.torus(root, edge, [0, 1.06, 0], 0.618, 0.045, horizontal, 'trim')
  s.torus(root, edge, [0, 0.93, 0], 0.562, 0.043, horizontal, 'trim')
  const head = s.joint(root, 'head', [0, 1.71, 0.03], 0, [-0.05, -0.10, 0.03])
  s.socket(head, 'portrait', [0, 0.19, 0.31])
  s.lathe(head, plate, [0, -0.13, 0], [[0.22, -0.15], [0.38, -0.05], [0.40, 0.05], [0.34, 0.12]], undefined, 'metal')
  s.bevel(head, edge, [0, 0.153, 0.032], [0.64, 0.43, 0.48], [-0.13, 0, 0], 'metal')
  s.disc(head, dark, [0, 0.137, 0.286], [0.215, 0.22, 0.107], horizontal, 'metal')
  s.torus(head, edge, [0, 0.137, 0.338], 0.184, 0.039, undefined, 'trim')
  s.ellipsoid(head, 0x458d88, [0, 0.137, 0.356], [0.151, 0.147, 0.063], undefined, 'metal')
  s.ellipsoid(head, lamp, [0, 0.137, 0.412], [0.085, 0.083, 0.031], undefined, 'glow')
  s.disc(head, dark, [0, 0.136, 0.44], [0.036, 0.036, 0.021], horizontal, 'metal')
  s.tube(head, plate, [[-0.10, 0.34, -0.09], [-0.194, 0.53, -0.12], [-0.158, 0.64, -0.088]], [0.047, 0.027, 0.021], 'metal')
  s.facet(head, lamp, [-0.156, 0.65, -0.086], [0.055, 0.074, 0.049], undefined, 'glow')
  for (const side of sides) {
    const leg = s.joint(root, 'leg', [side * 0.41, 0.91, -0.17], side)
    s.bevel(leg, dark, [side * 0.14, -0.28, -0.031], [0.26, 0.51, 0.302], [-0.23, 0, side * 0.32], 'metal')
    s.disc(leg, plate, [side * 0.22, -0.48, 0.09], [0.142, 0.151, 0.102], horizontal, 'metal')
    s.bevel(leg, edge, [side * 0.186, -0.696, 0.04], [0.30, 0.26, 0.40], [0.10, side * 0.17, 0], 'metal')
    for (const x of [-0.079, 0.079]) s.bevel(leg, dark, [side * 0.186 + x, -0.765, 0.204], [0.138, 0.156, 0.193], [0, side * 0.17, 0], 'metal')
    const arm = s.joint(root, 'arm', [side * 0.54, 1.37, 0.026], side)
    s.disc(arm, edge, [side * 0.094, 0, 0], [0.197, 0.218, 0.18], [0, 0, Math.PI / 2], 'trim')
    s.tube(arm, plate, [[side * 0.05, 0.015, 0.05], [side * 0.245, -0.145, 0.08], [side * 0.287, -0.27, 0.28]],
      [0.122, 0.094, 0.103], 'metal')
    const tool = s.group(arm, [side * 0.28, -0.23, 0.29], [-0.12, side * 0.08, side * 0.28])
    s.bevel(tool, dark, [0, -0.07, 0.066], [0.286, 0.253, 0.298], undefined, 'metal')
    if (side > 0) {
      for (const sign of sides) s.relief(tool, edge, [[0.07 * sign, -0.03], [0.21 * sign, -0.06],
        [0.276 * sign, 0.086], [0.19 * sign, 0.275], [0.083 * sign, 0.301], [0.118 * sign, 0.184]],
        0.12, [0, -0.084, 0.218], undefined, 'metal')
      s.facet(tool, lamp, [0, -0.065, 0.298], [0.087, 0.09, 0.083], undefined, 'glow')
      s.socket(tool, 'cast', [0, -0.054, 0.42])
    } else {
      s.disc(tool, plate, [0, -0.05, 0.225], [0.13, 0.158, 0.223], horizontal, 'metal')
      s.torus(tool, edge, [0, -0.049, 0.347], 0.119, 0.035, undefined, 'trim')
      s.disc(tool, lamp, [0, -0.049, 0.339], [0.093, 0.093, 0.031], horizontal, 'glow')
    }
  }
  s.bevel(root, dark, [0, 1.29, 0.56], [0.57, 0.31, 0.24], [-0.14, 0, 0], 'metal')
  for (const x of [-0.16, 0, 0.16]) {
    s.bevel(root, edge, [x, 1.295, 0.669], [0.096, 0.191, 0.045], [-0.14, 0, 0], 'trim')
    s.bevel(root, lamp, [x, 1.30, 0.696], [0.040, 0.114, 0.027], [-0.14, 0, 0], 'glow')
  }
  s.socket(root, 'impact', [0, 1.30, 0.714])
}

function buildRatKing(s: Sculpt): void {
  const { root } = s
  const hide = 0x706977
  const face = 0xaaa2a0
  const velvet = 0x63366d
  const gold = 0xd6a24e
  s.ellipsoid(root, hide, [0, 0.72, -0.17], [0.46, 0.55, 0.50], [0.17, 0, 0], 'hide')
  s.ellipsoid(root, 0xb2a39b, [0, 0.77, 0.198], [0.347, 0.396, 0.235], [0.12, 0, 0], 'hide')
  s.ribbon(root, velvet, [
    [[-0.36, 1.16, 0.05], [-0.23, 1.24, -0.37], [0, 1.25, -0.51], [0.23, 1.24, -0.37], [0.36, 1.16, 0.033]],
    [[-0.51, 0.79, -0.17], [-0.40, 0.84, -0.53], [0, 0.87, -0.69], [0.36, 0.86, -0.55], [0.47, 0.79, -0.17]],
    [[-0.55, 0.36, -0.25], [-0.46, 0.39, -0.59], [0, 0.38, -0.72], [0.38, 0.47, -0.59], [0.47, 0.46, -0.25]],
    [[-0.51, 0.13, -0.20], [-0.42, 0.09, -0.52], [0, 0.08, -0.74], [0.34, 0.23, -0.64], [0.46, 0.29, -0.28]],
  ], 'cloth', 0.049)
  s.tube(root, 0xe2c9aa, [[-0.37, 1.13, 0.075], [-0.23, 1.087, 0.297], [0, 1.066, 0.398],
    [0.24, 1.123, 0.29], [0.37, 1.16, 0.053]], [0.082, 0.074, 0.069, 0.073, 0.081])
  s.facet(root, gold, [0, 1.038, 0.446], [0.101, 0.114, 0.050], undefined, 'trim')
  s.facet(root, 0xc55cc2, [0.004, 1.044, 0.49], [0.046, 0.061, 0.027], undefined, 'trim')
  s.socket(root, 'impact', [0, 1.04, 0.51])
  const tail = s.joint(root, 'tail', [0, 0.36, -0.50])
  s.tube(tail, 0xae7a7e, [[0, 0, 0], [0.20, -0.12, -0.26], [0.56, -0.18, -0.28], [0.81, -0.09, -0.08],
    [0.88, 0.08, 0.17], [0.76, 0.20, 0.35]], [0.111, 0.091, 0.065, 0.043, 0.028, 0.007], 'hide')
  for (const side of sides) {
    const foot = s.joint(root, 'leg', [side * 0.27, 0.46, -0.054], side)
    s.ellipsoid(foot, hide, [side * 0.059, -0.11, 0.044], [0.224, 0.28, 0.234], [0.23, 0, side * 0.18], 'hide')
    paw(s, foot, 0xa87d82, [side * 0.147, -0.357, 0.23], 0.119, ivory)
    const arm = s.joint(root, 'arm', [side * 0.30, 1.065, 0.13], side)
    const reach = side > 0 ? 0.31 : 0.13
    s.tube(arm, hide, [[0, 0, 0], [side * 0.14, -0.14, 0.055], [side * reach, -0.239, 0.23]], [0.133, 0.109, 0.086], 'hide')
    s.ellipsoid(arm, 0xa87d82, [side * reach, -0.239, 0.26], [0.112, 0.107, 0.097], undefined, 'hide')
    for (const x of [-0.057, 0, 0.057]) s.tube(arm, 0x956772, [[side * reach + x, -0.193, 0.285],
      [side * reach + x, -0.233, 0.355], [side * reach + x, -0.293, 0.32]], [0.027, 0.023, 0.009], 'hide')
    if (side < 0) continue
    const sceptre = s.group(arm, [0.30, -0.23, 0.30], [0.09, 0, -0.14])
    s.tube(sceptre, 0x69473c, [[0, -0.35, 0], [0, 0.08, 0], [0, 0.69, -0.01]], [0.039, 0.046, 0.042])
    s.lathe(sceptre, gold, [0, 0.54, 0], [[0.048, -0.092], [0.089, -0.06], [0.122, 0.018], [0.11, 0.056]], undefined, 'trim')
    s.ellipsoid(sceptre, velvet, [0, 0.635, 0], [0.11, 0.12, 0.101], undefined, 'trim')
    s.facet(sceptre, 0xfaafec, [0, 0.742, 0.006], [0.067, 0.112, 0.072], undefined, 'glow')
    for (const sign of sides) s.tube(sceptre, gold, [[sign * 0.056, 0.56, 0], [sign * 0.144, 0.632, 0.022],
      [sign * 0.095, 0.705, 0.045]], [0.029, 0.024, 0.006], 'trim')
    s.socket(sceptre, 'cast', [0, 0.76, 0.06])
  }
  const head = s.joint(root, 'head', [0, 1.42, 0.17], 0, [-0.13, 0.075, 0.04])
  s.socket(head, 'portrait', [0, 0.14, 0.25])
  s.ellipsoid(head, hide, [0, 0.01, 0.028], [0.302, 0.289, 0.302], undefined, 'hide')
  s.ellipsoid(head, face, [0, -0.101, 0.259], [0.23, 0.14, 0.247], [0.17, 0, 0], 'hide')
  s.ellipsoid(head, 0x835c6c, [0, -0.087, 0.481], [0.094, 0.063, 0.053], [0.12, 0, 0], 'hide')
  for (const side of sides) {
    s.ellipsoid(head, hide, [side * 0.277, 0.204, -0.136], [0.16, 0.218, 0.083], [0.09, side * 0.29, -side * 0.30], 'hide')
    s.ellipsoid(head, 0xc1859a, [side * 0.284, 0.22, -0.072], [0.111, 0.157, 0.051], [0.09, side * 0.29, -side * 0.30], 'hide')
    eye(s, head, [side * 0.18, 0.057, 0.247], 0.084, 0xc45883, { yaw: side * 0.51, tilt: side * 0.20, open: 0.7 })
    plume(s, head, face, [side * 0.18, -0.064, 0.202], [side * 0.351, -0.159, 0.108], 0.076)
    s.bevel(head, ivory, [side * 0.043, -0.194, 0.422], [0.068, 0.118, 0.069], [-0.23, 0, side * 0.04])
    for (const i of [0, 1, 2]) s.tube(head, 0x56424f, [[side * 0.123, -0.119 - i * 0.027, 0.405],
      [side * 0.256, -0.082 - i * 0.053, 0.367], [side * (0.379 + i * 0.011), -0.071 - i * 0.081, 0.292]], [0.010, 0.008, 0.002])
  }
  const crown = s.group(head, [0, 0.257, 0.008], [-0.14, -0.07, -0.16])
  s.lathe(crown, gold, [0, 0, 0], [[0.23, -0.030], [0.254, -0.008], [0.26, 0.075], [0.231, 0.093]], undefined, 'trim')
  s.ellipsoid(crown, velvet, [0, 0.058, 0], [0.225, 0.165, 0.218], undefined, 'cloth')
  for (let i = 0; i < 7; i += 1) {
    const spike = s.group(crown, [0, 0, 0], [0, i * Math.PI * 2 / 7, 0])
    s.relief(spike, gold, [[-0.10, 0.035], [-0.073, 0.195], [0, 0.31], [0.068, 0.192], [0.10, 0.035]], 0.044,
      [0, 0, 0.24], [0.24, 0, 0], 'trim')
    s.facet(spike, 0xd374c8, [0, 0.158, 0.29], [0.043, 0.073, 0.035], [0.24, 0, 0], 'trim')
  }
}

function buildPatches(s: Sculpt): void {
  const { root } = s
  const skin = 0x874d67
  const hot = 0xc85150
  const leather = 0x39292f
  const trim = 0x9e6751
  const head = s.joint(root, 'head', [0, 1.06, 0.14], 0, [0.025, -0.13, -0.055])
  s.socket(head, 'portrait', [0, 0.35, 0.32])
  s.ellipsoid(head, skin, [0, 0.035, -0.045], [0.51, 0.52, 0.424], [0.12, 0, 0], 'hide')
  eye(s, head, [0, 0.034, 0.302], 0.337, 0xf5a44a, { open: 0.84, slit: true, glow: true })
  s.tube(head, hot, [[-0.355, 0.028, 0.338], [-0.198, 0.283, 0.361], [0.043, 0.293, 0.39],
    [0.262, 0.196, 0.356], [0.356, 0.003, 0.326]], [0.047, 0.069, 0.082, 0.078, 0.048], 'hide')
  s.tube(head, skin, [[-0.315, -0.003, 0.37], [-0.19, -0.194, 0.379], [0.045, -0.235, 0.389],
    [0.253, -0.146, 0.366], [0.345, -0.009, 0.313]], [0.043, 0.062, 0.081, 0.064, 0.036], 'hide')
  s.socket(head, 'impact', [0, 0.025, 0.55])
  const hat = s.group(head, [0, 0.392, -0.033], [0.06, -0.05, -0.12])
  s.ellipsoid(hat, leather, [0, 0.036, -0.045], [0.43, 0.21, 0.35], [0.08, 0, 0], 'cloth')
  const brim = [[-0.60, 0.069], [-0.526, 0.26], [-0.32, 0.21], [-0.131, 0.33], [0, 0.493],
    [0.154, 0.34], [0.353, 0.219], [0.557, 0.278], [0.604, 0.093], [0.39, -0.08], [0.016, -0.115], [-0.406, -0.062]] as const
  s.relief(hat, leather, brim, 0.095, [0, 0.04, 0.235], [-0.22, 0, 0], 'cloth')
  s.tube(hat, trim, [[-0.56, 0.269, 0.227], [-0.34, 0.224, 0.266], [-0.132, 0.351, 0.231], [0, 0.515, 0.190],
    [0.155, 0.365, 0.232], [0.36, 0.233, 0.265], [0.55, 0.284, 0.229]], [0.023, 0.021, 0.022, 0.025, 0.022, 0.021, 0.016], 'trim')
  s.ellipsoid(hat, ivory, [0, 0.245, 0.296], [0.079, 0.08, 0.025])
  s.bevel(hat, ivory, [0, 0.177, 0.31], [0.10, 0.063, 0.034])
  for (const side of sides) {
    s.ellipsoid(hat, leather, [side * 0.031, 0.253, 0.321], [0.020, 0.019, 0.012])
    s.tube(hat, ivory, [[side * 0.125, 0.21, 0.305], [0, 0.162, 0.322], [-side * 0.10, 0.122, 0.325]], 0.016)
    const tentacle = s.joint(root, 'tail', [side * 0.255, 0.82, 0.10], side)
    s.tube(tentacle, skin, [[0, 0, 0], [side * 0.31, -0.25, 0.16], [side * 0.59, -0.27, 0.16],
      [side * 0.69, -0.07, 0.12], [side * 0.59, 0.13, 0.15]], [0.173, 0.137, 0.102, 0.067, 0.007], 'hide')
    for (const [x, y, z, r] of [[0.317, -0.232, 0.28, 0.064], [0.47, -0.274, 0.261, 0.059], [0.608, -0.209, 0.232, 0.042]]) {
      s.torus(tentacle, 0xbb7984, [side * x, y, z], r, r * 0.25, [-0.21, side * 0.46, 0], 'hide')
    }
    const lower = s.joint(root, 'leg', [side * 0.231, 0.703, 0.058], side)
    s.tube(lower, 0x784059, [[0, 0, 0], [side * 0.246, -0.31, -0.10], [side * 0.334, -0.548, -0.058],
      [side * 0.436, -0.57, 0.17], [side * 0.56, -0.463, 0.271]], [0.172, 0.135, 0.091, 0.060, 0.008], 'hide')
  }
  const gun = s.joint(root, 'arm', [0.39, 0.91, -0.082], 1, [0, -0.19, -0.13])
  s.tube(gun, hot, [[0, 0, 0], [0.22, -0.014, 0.173], [0.30, 0.04, 0.346], [0.27, 0.151, 0.406]],
    [0.135, 0.118, 0.084, 0.019], 'hide')
  s.lathe(gun, 0x655665, [0.29, 0.112, 0.44], [[0, -0.255], [0.093, -0.231], [0.125, -0.157], [0.111, 0.09],
    [0.154, 0.22], [0.116, 0.24], [0.083, 0.205], [0.074, 0.13]], horizontal, 'metal')
  for (const z of [0.29, 0.593, 0.673]) s.torus(gun, trim, [0.29, 0.112, z], z < 0.6 ? 0.122 : 0.134, 0.022, undefined, 'trim')
  s.disc(gun, ink, [0.29, 0.112, 0.565], [0.077, 0.077, 0.025], horizontal)
  s.socket(gun, 'cast', [0.29, 0.112, 0.704])
}

function buildShudderwock(s: Sculpt): void {
  const { root } = s
  const skin = 0x455468
  const ridge = 0x776383
  const throat = 0xb77a87
  const tooth = 0xd8d4b0
  s.ellipsoid(root, skin, [0, 0.71, -0.29], [0.427, 0.44, 0.58], [0.26, 0, 0], 'hide')
  s.tube(root, skin, [[0, 0.75, 0.11], [0, 1.10, 0.04], [-0.075, 1.40, 0.14], [-0.09, 1.48, 0.40]],
    [0.318, 0.263, 0.225, 0.215], 'hide')
  s.tube(root, throat, [[0, 0.68, 0.342], [-0.026, 1.020, 0.294], [-0.067, 1.30, 0.329], [-0.081, 1.42, 0.459]],
    [0.225, 0.164, 0.148, 0.13], 'hide')
  s.socket(root, 'impact', [-0.026, 1.04, 0.478])
  for (const side of sides) {
    const hip = s.joint(root, 'leg', [side * 0.29, 0.68, -0.46], side)
    s.tube(hip, skin, [[0, 0.13, 0], [side * 0.23, -0.22, 0.11], [side * 0.14, -0.43, -0.07], [side * 0.15, -0.57, 0.16]],
      [0.187, 0.183, 0.097, 0.07], 'hide')
    paw(s, hip, ridge, [side * 0.16, -0.598, 0.171], 0.133, tooth)
    const fore = s.joint(root, 'arm', [side * 0.22, 0.99, 0.12], side)
    s.tube(fore, skin, [[0, 0, 0], [side * 0.26, -0.28, 0.01], [side * 0.33, -0.66, 0.22], [side * 0.37, -0.89, 0.36]],
      [0.135, 0.139, 0.074, 0.058], 'hide')
    paw(s, fore, ridge, [side * 0.37, -0.905, 0.39], 0.106, tooth)
    for (const [x, y, z, size] of [[0.34, 0.93, -0.51, 0.067], [0.36, 0.86, -0.30, 0.073], [0.39, 0.77, -0.11, 0.091],
      [0.31, 1.048, -0.12, 0.065], [0.422, 0.65, -0.37, 0.053]]) {
      s.ellipsoid(root, ridge, [side * x, y, z], [size * 0.55, size, size * 0.89], [0.15, 0, side * 0.31], 'hide')
    }
  }
  const tail = s.joint(root, 'tail', [0, 0.67, -0.65])
  s.tube(tail, skin, [[0, 0, 0], [0.19, -0.18, -0.24], [0.45, -0.19, -0.40], [0.69, -0.04, -0.37],
    [0.77, 0.22, -0.22], [0.67, 0.40, 0]], [0.173, 0.136, 0.115, 0.075, 0.044, 0.006], 'hide')
  for (const [x, y, z, width] of [[0.16, -0.08, -0.25, 0.090], [0.39, -0.082, -0.39, 0.075], [0.62, 0.013, -0.41, 0.06]]) {
    plume(s, tail, ridge, [x, y, z], [x + 0.081, y + 0.147, z - 0.07], width, 'hide')
  }
  const head = s.joint(root, 'head', [-0.09, 1.50, 0.40], 0, [0.17, 0.13, -0.08])
  s.socket(head, 'portrait', [0, 0.07, 0.28])
  s.ellipsoid(head, skin, [0, 0.066, 0.04], [0.303, 0.266, 0.29], [0.18, 0, 0], 'hide')
  s.tube(head, ridge, [[0, -0.025, 0.143], [0, -0.026, 0.327], [0, -0.027, 0.446]], [0.246, 0.216, 0.154], 'hide')
  s.ellipsoid(head, ink, [0, -0.145, 0.30], [0.23, 0.121, 0.235])
  const jaw = s.joint(head, 'jaw', [0, -0.16, 0.052], 0, [0.12, 0, 0])
  s.ellipsoid(jaw, throat, [0, -0.145, 0.279], [0.23, 0.096, 0.247], [-0.1, 0, 0], 'hide')
  s.ellipsoid(jaw, 0xaa4962, [0, -0.067, 0.319], [0.15, 0.038, 0.167], undefined, 'hide')
  s.socket(jaw, 'cast', [0, -0.05, 0.53])
  for (const side of sides) {
    eye(s, head, [side * 0.207, 0.115, 0.243], 0.109, 0xefd380, { yaw: side * 0.48, tilt: side * 0.32, glow: true })
    s.ellipsoid(head, ink, [side * 0.099, 0.035, 0.551], [0.039, 0.018, 0.015], [0.25, side * 0.27, 0])
    const feeler = s.joint(head, 'crest', [side * 0.207, 0.20, -0.088], side)
    s.tube(feeler, ridge, [[0, 0, 0], [side * 0.161, 0.232, -0.08], [side * 0.24, 0.422, -0.171],
      [side * 0.17, 0.513, -0.19], [side * 0.07, 0.488, -0.16]], [0.081, 0.053, 0.037, 0.025, 0.010], 'hide')
    s.ellipsoid(feeler, 0xc984a7, [side * 0.06, 0.478, -0.16], [0.049, 0.058, 0.045], undefined, 'hide')
    plume(s, head, ridge, [side * 0.245, -0.04, -0.058], [side * 0.55, 0.146, -0.30], 0.119, 'hide')
    for (const [z, x, length] of [[0.22, 0.183, 0.164], [0.33, 0.185, 0.115], [0.436, 0.146, 0.21]]) {
      s.tube(head, tooth, [[side * x, -0.097, z], [side * (x + 0.021), -0.092 - length * 0.59, z + 0.023],
        [side * (x - 0.014), -0.102 - length, z - 0.023]], [0.049, 0.028, 0.004])
      s.tube(jaw, tooth, [[side * x * 1.07, -0.13, z - 0.03], [side * (x + 0.034), -0.057, z - 0.03],
        [side * (x + 0.007), 0.03 - length * 0.24, z + 0.005]], [0.031, 0.024, 0.004])
    }
  }
}

function buildCurator(s: Sculpt): void {
  const { root } = s
  const stone = 0x484853
  const sage = 0x737d76
  const trim = 0xb8a277
  const rune = 0x86dfd9
  s.relief(root, stone, [[-0.37, -0.37], [-0.54, -0.035], [-0.54, 0.28], [-0.37, 0.455], [0.37, 0.455],
    [0.54, 0.28], [0.54, -0.035], [0.37, -0.37]], 0.70, [0, 1.31, -0.09], [0.10, 0, 0], 'metal')
  s.relief(root, sage, [[-0.39, -0.16], [-0.375, 0.23], [-0.24, 0.32], [0.24, 0.32], [0.375, 0.23],
    [0.39, -0.16], [0.24, -0.34], [-0.24, -0.34]], 0.12, [0, 1.37, 0.25], [0.10, 0, 0], 'metal')
  s.torus(root, trim, [0, 1.36, 0.356], 0.195, 0.046, undefined, 'trim')
  s.disc(root, stone, [0, 1.36, 0.359], [0.166, 0.171, 0.045], horizontal, 'metal')
  s.facet(root, rune, [0, 1.36, 0.409], [0.132, 0.161, 0.063], [0, 0, Math.PI / 4], 'glow')
  s.socket(root, 'impact', [0, 1.36, 0.48])
  for (const y of [0.84, 0.94, 1.025]) s.disc(root, trim, [0, y, -0.073], [0.186, 0.205, 0.057], undefined, 'trim')
  s.bevel(root, sage, [0, 0.76, -0.082], [0.69, 0.22, 0.48], [0.07, 0, 0], 'metal')
  const head = s.joint(root, 'head', [0, 1.76, 0.006], 0, [0.08, -0.075, 0])
  s.socket(head, 'portrait', [0, 0.205, 0.21])
  s.relief(head, trim, [[-0.29, 0.10], [-0.226, 0.342], [-0.103, 0.442], [0.102, 0.442], [0.226, 0.342],
    [0.29, 0.10], [0.218, -0.096], [0, -0.177], [-0.218, -0.096]], 0.43, [0, 0.10, -0.048], [0.17, 0, 0], 'trim')
  s.relief(head, stone, [[-0.225, 0.18], [-0.154, 0.344], [0, 0.30], [0.154, 0.344], [0.225, 0.18], [0.155, -0.006],
    [0, -0.095], [-0.155, -0.006]], 0.067, [0, 0.125, 0.193], [0.16, 0, 0], 'metal')
  s.bevel(head, rune, [0, 0.23, 0.249], [0.285, 0.064, 0.031], [0.15, 0, 0], 'glow')
  s.facet(head, trim, [0, 0.16, 0.263], [0.063, 0.11, 0.043], [0.19, 0, 0], 'trim')
  for (const side of sides) {
    const leg = s.joint(root, 'leg', [side * 0.25, 0.75, -0.07], side)
    s.bevel(leg, stone, [side * 0.102, -0.22, 0.01], [0.395, 0.46, 0.407], [-0.18, 0, side * 0.19], 'metal')
    s.relief(leg, sage, [[-0.213, -0.17], [-0.21, 0.075], [-0.092, 0.195], [0.10, 0.195], [0.215, 0.06], [0.215, -0.17]],
      0.436, [side * 0.164, -0.554, 0.105], [-0.06, side * 0.12, 0], 'metal')
    s.bevel(leg, trim, [side * 0.17, -0.616, 0.293], [0.379, 0.088, 0.136], [-0.08, side * 0.12, 0], 'trim')
    const arm = s.joint(root, 'arm', [side * 0.48, 1.53, -0.07], side)
    s.disc(arm, trim, [side * 0.13, 0.05, 0], [0.257, 0.274, 0.199], [0, 0, Math.PI / 2], 'trim')
    s.relief(arm, sage, [[-0.22, -0.11], [-0.237, 0.08], [-0.121, 0.237], [0.108, 0.236], [0.24, 0.09], [0.211, -0.125]],
      0.39, [side * 0.26, 0.057, 0], [-0.12, 0, side * -0.43], 'metal')
    s.tube(arm, stone, [[side * 0.23, -0.03, 0], [side * 0.34, -0.35, 0.06], [side * 0.38, -0.58, 0.14]],
      [0.167, 0.151, 0.118], 'metal')
    const gauntlet = s.group(arm, [side * 0.38, -0.51, 0.178], [-0.22, side * 0.10, -side * 0.085])
    s.bevel(gauntlet, sage, [0, -0.058, 0], [0.42, 0.48, 0.46], undefined, 'metal')
    s.bevel(gauntlet, trim, [0, 0.11, 0.08], [0.44, 0.094, 0.36], undefined, 'trim')
    s.tube(gauntlet, rune, [[-0.118, -0.09, 0.24], [-0.05, 0.008, 0.244], [0.052, -0.147, 0.24], [0.125, -0.057, 0.237]],
      [0.018, 0.016, 0.016, 0.016], 'glow')
    for (const x of [-0.124, 0, 0.124]) s.bevel(gauntlet, stone, [x, -0.235, 0.092], [0.109, 0.17, 0.28], undefined, 'metal')
    if (side > 0) s.socket(gauntlet, 'cast', [0, -0.19, 0.248])
  }
}

function buildPatchwerk(s: Sculpt): void {
  const { root } = s
  const skin = 0xa8747e
  const otherSkin = 0x898191
  const belly = 0xc18b90
  const meat = 0x714454
  const leather = 0x553944
  const metal = 0x817e80
  s.ellipsoid(root, skin, [0, 1.09, -0.055], [0.606, 0.68, 0.482], [0.20, 0, -0.07], 'hide')
  s.ellipsoid(root, otherSkin, [0.29, 1.39, -0.10], [0.391, 0.366, 0.391], [-0.12, 0, 0.25], 'hide')
  s.ellipsoid(root, belly, [-0.065, 0.97, 0.255], [0.526, 0.485, 0.33], [-0.12, 0, 0.10], 'hide')
  s.ellipsoid(root, meat, [0.063, 1.0, 0.54], [0.25, 0.28, 0.08], [0, -0.12, -0.37], 'hide')
  s.ellipsoid(root, 0x9a6171, [0.067, 0.983, 0.576], [0.164, 0.199, 0.055], [0, -0.12, -0.33], 'hide')
  for (const [x, y, z, turn] of [[-0.071, 1.17, 0.594, 0.57], [0.007, 1.094, 0.635, 0.44],
    [0.086, 0.998, 0.651, 0.39], [0.143, 0.901, 0.632, 0.23], [0.172, 0.805, 0.565, 0.02]]) {
    s.torus(root, metal, [x, y, z], 0.055, 0.014, [0.73, 0.36, turn], 'metal')
  }
  s.tube(root, leather, [[-0.55, 0.68, 0.084], [-0.344, 0.629, 0.392], [0, 0.628, 0.465],
    [0.371, 0.661, 0.36], [0.543, 0.719, 0.085]], [0.072, 0.067, 0.068, 0.075, 0.055])
  s.bevel(root, brass, [0.016, 0.63, 0.52], [0.21, 0.169, 0.068], [0, 0, -0.1], 'metal')
  s.socket(root, 'impact', [0.11, 1.02, 0.653])
  const head = s.joint(root, 'head', [-0.09, 1.72, 0.204], 0, [0.14, 0.11, 0.16])
  s.socket(head, 'portrait', [0, 0.065, 0.24])
  s.ellipsoid(head, skin, [0, 0.07, 0.045], [0.278, 0.254, 0.231], undefined, 'hide')
  s.ellipsoid(head, otherSkin, [0.12, 0.147, 0.105], [0.18, 0.181, 0.222], [0, 0.16, -0.21], 'hide')
  s.ellipsoid(head, meat, [0, -0.083, 0.191], [0.197, 0.094, 0.105], undefined, 'hide')
  s.ellipsoid(head, belly, [0, 0.03, 0.255], [0.099, 0.069, 0.075], [0, 0, -0.22], 'hide')
  const jaw = s.joint(head, 'jaw', [0, -0.118, 0.128])
  s.ellipsoid(jaw, skin, [0, -0.024, 0.072], [0.204, 0.118, 0.122], [0.11, 0, 0.10], 'hide')
  for (const [x, y, z] of [[-0.127, 0.103, 0.224], [0.127, 0.135, 0.267]]) {
    eye(s, head, [x, y, z], x > 0 ? 0.083 : 0.046, 0xd7ee7d, { yaw: x * 2.7, tilt: x * 2.7, open: 0.76, glow: true })
    s.torus(head, metal, [x * 1.9, 0.025, z - 0.09], 0.061, 0.015, [0.28, x * 5, 0], 'metal')
    s.tube(jaw, ivory, [[x * 0.97, -0.016, 0.154], [x * 1.09, 0.04, 0.154], [x * 1.01, 0.072, 0.132]],
      [0.044, 0.026, 0.005])
  }
  for (const side of sides) {
    const leg = s.joint(root, 'leg', [side * 0.31, 0.65, -0.08], side)
    s.tube(leg, side > 0 ? otherSkin : skin, [[0, 0.095, 0], [side * 0.18, -0.22, 0.062], [side * 0.207, -0.47, 0.15]],
      [0.231, 0.208, 0.152], 'hide')
    paw(s, leg, skin, [side * 0.207, -0.51, 0.213], 0.162)
    s.bevel(leg, leather, [side * 0.172, -0.387, 0.145], [0.321, 0.115, 0.313], [-0.13, 0, side * 0.22])
    const arm = s.joint(root, 'arm', [side * 0.515, 1.44, -0.028], side)
    s.tube(arm, side > 0 ? skin : otherSkin, [[0, 0.12, 0], [side * 0.25, -0.24, 0.055], [side * 0.28, -0.55, 0.269]],
      [0.247, 0.24, 0.156], 'hide')
    s.ellipsoid(arm, otherSkin, [side * 0.29, -0.559, 0.318], [0.176, 0.168, 0.18], [0.22, 0, side * 0.32], 'hide')
    for (const y of [-0.32, -0.39, -0.46]) s.tube(arm, metal, [[side * 0.36, y, 0.23], [side * 0.30, y - 0.024, 0.273],
      [side * 0.234, y - 0.043, 0.266]], [0.015, 0.02, 0.014], 'metal')
    if (side > 0) {
      const cleaver = s.group(arm, [0.30, -0.55, 0.33], [0.20, 0.12, -0.22])
      s.tube(cleaver, leather, [[0, -0.22, 0], [0, 0.126, 0], [0, 0.24, 0.01]], [0.051, 0.055, 0.052])
      s.relief(cleaver, metal, [[-0.081, 0.17], [0.267, 0.15], [0.327, 0.285], [0.32, 0.674], [0.227, 0.716],
        [0.17, 0.678], [-0.078, 0.694], [-0.134, 0.60], [-0.123, 0.30]], 0.085, [0, 0, 0], undefined, 'metal')
      s.tube(cleaver, 0xc3b9aa, [[0.273, 0.206, 0.043], [0.303, 0.36, 0.046], [0.289, 0.609, 0.042]], [0.018, 0.020, 0.012], 'metal')
      s.torus(cleaver, 0x553c3e, [0.225, 0.61, 0.047], 0.034, 0.011, undefined, 'metal')
      s.socket(cleaver, 'cast', [0.284, 0.49, 0.055])
    } else {
      s.torus(arm, metal, [-0.271, -0.68, 0.363], 0.104, 0.031, [0.28, -0.31, 0], 'metal')
      s.tube(arm, metal, [[-0.27, -0.751, 0.37], [-0.425, -0.826, 0.4], [-0.51, -0.76, 0.48],
        [-0.506, -0.608, 0.49], [-0.396, -0.56, 0.47]], [0.052, 0.076, 0.064, 0.044, 0.005], 'metal')
    }
  }
  const spare = s.joint(root, 'arm', [-0.25, 1.44, -0.37], -1)
  s.tube(spare, 0x7d697c, [[0, -0.15, 0.04], [-0.30, 0.037, -0.145], [-0.408, 0.35, -0.095],
    [-0.30, 0.54, 0.015]], [0.155, 0.145, 0.099, 0.085], 'hide')
  s.tube(spare, metal, [[-0.30, 0.53, 0.013], [-0.243, 0.76, 0.022], [-0.386, 0.898, 0.068],
    [-0.51, 0.856, 0.098], [-0.532, 0.717, 0.098]], [0.069, 0.062, 0.047, 0.033, 0.005], 'metal')
}

function buildMukla(s: Sculpt): void {
  const { root } = s
  const coat = 0x504754
  const silver = 0x867f86
  const skin = 0x615458
  const muzzle = 0x8a716c
  s.ellipsoid(root, coat, [0, 0.79, -0.31], [0.441, 0.487, 0.535], [0.28, 0, 0], 'hide')
  s.ellipsoid(root, silver, [0, 1.19, -0.065], [0.632, 0.496, 0.511], [0.36, 0, 0.04], 'hide')
  for (const side of sides) {
    s.ellipsoid(root, skin, [side * 0.24, 1.16, 0.335], [0.273, 0.249, 0.206], [0.22, side * 0.30, side * 0.05], 'hide')
    const leg = s.joint(root, 'leg', [side * 0.29, 0.75, -0.49], side)
    s.tube(leg, coat, [[0, 0.16, -0.02], [side * 0.185, -0.26, -0.087], [side * 0.20, -0.57, 0.135]],
      [0.225, 0.193, 0.117], 'hide')
    paw(s, leg, skin, [side * 0.191, -0.603, 0.23], 0.152)
    const arm = s.joint(root, 'arm', [side * 0.50, 1.20, 0.108], side)
    const lift = side > 0 ? 0.36 : 0
    s.tube(arm, coat, [[0, 0.12, -0.04], [side * 0.25, -0.35 + lift * 0.35, 0.02], [side * 0.26, -0.73 + lift, 0.22 + lift],
      [side * 0.22, -0.99 + lift, 0.31 + lift]], [0.266, 0.246, 0.178, 0.127], 'hide')
    for (const [x, y, z, reach] of [[0.08, 0.206, 0.04, 0.24], [0.188, 0.12, 0.10, 0.324], [0.23, -0.051, 0.124, 0.342]]) {
      plume(s, arm, silver, [side * x, y, z], [side * reach, y - 0.24, z + 0.094], 0.105)
    }
    const knuckles = s.group(arm, [side * 0.222, -1.008 + lift, 0.34 + lift], [lift * 1.5, side * 0.14, side * -0.11])
    s.ellipsoid(knuckles, skin, [0, -0.005, 0], [0.201, 0.147, 0.183], undefined, 'hide')
    for (const [x, y] of [[-0.126, 0.03], [-0.046, -0.008], [0.047, -0.018], [0.134, 0.009]]) {
      s.ellipsoid(knuckles, muzzle, [x, y - 0.049, 0.101], [0.051, 0.093, 0.114], [0.24, x * 0.94, 0], 'hide')
    }
    if (side > 0) {
      const bunch = s.group(knuckles, [0.02, 0.148, 0.055], [-0.19, -0.12, 0.27])
      for (const [index, x] of [-0.104, 0, 0.101].entries()) {
        s.tube(bunch, index === 1 ? 0xe9bc52 : 0xcfa640, [[x * 0.26, 0.23, -0.045], [x * 0.89, 0.11, 0.034],
          [x * 1.3, -0.025, 0.074], [x * 1.15, -0.145, 0.032], [x * 0.83, -0.195, -0.052]],
        [0.022, 0.050, 0.058, 0.043, 0.013])
      }
      s.tube(bunch, 0x6c5535, [[-0.017, 0.195, -0.05], [0, 0.265, -0.073], [0.024, 0.28, -0.093]], [0.048, 0.032, 0.023])
      s.socket(knuckles, 'cast', [0, 0.039, 0.249])
    }
  }
  const head = s.joint(root, 'head', [0, 1.52, 0.279], 0, [0.16, -0.092, 0.07])
  s.socket(head, 'portrait', [0, 0.13, 0.33])
  s.ellipsoid(head, coat, [0, 0.094, 0.012], [0.351, 0.361, 0.335], [-0.13, 0, 0], 'hide')
  s.ellipsoid(head, skin, [0, 0.057, 0.252], [0.283, 0.214, 0.181], undefined, 'hide')
  s.ellipsoid(head, muzzle, [0, -0.087, 0.34], [0.256, 0.166, 0.178], [0.18, 0, 0], 'hide')
  s.ellipsoid(head, ink, [0, 0.021, 0.475], [0.117, 0.061, 0.053], [0.05, 0, 0], 'hide')
  s.ellipsoid(head, ink, [0, -0.17, 0.39], [0.199, 0.08, 0.111])
  const jaw = s.joint(head, 'jaw', [0, -0.15, 0.232])
  s.ellipsoid(jaw, skin, [0, -0.059, 0.111], [0.238, 0.102, 0.164], undefined, 'hide')
  for (const side of sides) {
    s.ellipsoid(head, skin, [side * 0.32, 0.062, -0.029], [0.091, 0.123, 0.078], undefined, 'hide')
    eye(s, head, [side * 0.141, 0.10, 0.379], 0.079, 0xbe8d57, { yaw: side * 0.29, tilt: side * 0.25, open: 0.66 })
    s.tube(head, silver, [[side * 0.02, 0.121, 0.391], [side * 0.119, 0.191, 0.405], [side * 0.25, 0.16, 0.328]],
      [0.064, 0.075, 0.032], 'hide')
    s.tube(jaw, ivory, [[side * 0.139, -0.036, 0.209], [side * 0.153, 0.025, 0.207], [side * 0.142, 0.077, 0.181]],
      [0.037, 0.028, 0.005])
  }
  s.socket(root, 'impact', [0, 1.19, 0.515])
}

function buildBigglesworth(s: Sculpt): void {
  const { root } = s
  const coat = 0xe7d8c4
  const points = 0x826a79
  const inner = 0xba878d
  const violet = 0x69467d
  const cushion = s.group(root, [0, 0.119, -0.086], [0, -0.12, 0])
  s.bevel(cushion, violet, [0, 0.01, 0], [1.17, 0.20, 1.21], undefined, 'cloth')
  for (const side of sides) {
    s.tube(cushion, 0xc2a273, [[side * 0.50, -0.006, -0.537], [side * 0.573, 0.018, -0.26],
      [side * 0.57, 0.032, 0.31], [side * 0.519, 0.005, 0.544], [0, -0.014, 0.58]], 0.021, 'cloth')
    s.tube(cushion, brass, [[side * 0.504, 0.054, 0.548], [side * 0.574, -0.001, 0.576],
      [side * 0.582, -0.055, 0.592]], [0.02, 0.017, 0.025], 'trim')
  }
  s.ellipsoid(root, coat, [0, 0.593, -0.196], [0.377, 0.390, 0.369], [0.21, 0, -0.056], 'hide')
  s.ellipsoid(root, coat, [0, 0.811, 0.075], [0.264, 0.462, 0.284], [-0.29, 0, 0.026], 'hide')
  for (const side of sides) {
    s.ellipsoid(root, coat, [side * 0.233, 0.474, -0.143], [0.199, 0.238, 0.256], [-0.22, side * 0.18, 0], 'hide')
    const leg = s.joint(root, 'leg', [side * 0.135, 0.722, 0.176], side)
    s.tube(leg, coat, [[0, 0.15, 0], [side * 0.018, -0.22, 0.049], [side * 0.038, -0.408, 0.145]], [0.104, 0.084, 0.065], 'hide')
    paw(s, leg, points, [side * 0.046, -0.431, 0.161], 0.085)
  }
  const tail = s.joint(root, 'tail', [0.15, 0.46, -0.431], 1)
  s.tube(tail, points, [[0, 0, 0], [0.28, -0.149, -0.018], [0.43, -0.18, 0.205], [0.44, -0.092, 0.44],
    [0.37, 0.092, 0.572], [0.235, 0.236, 0.551], [0.198, 0.251, 0.428]], [0.094, 0.083, 0.079, 0.067, 0.055, 0.043, 0.012], 'hide')
  s.torus(root, violet, [0, 1.108, 0.16], 0.214, 0.037, [1.29, 0, -0.04], 'cloth')
  s.torus(root, brass, [0, 1.019, 0.392], 0.064, 0.016, undefined, 'trim')
  s.facet(root, 0xa799df, [0, 0.958, 0.411], [0.066, 0.077, 0.039], [0.13, 0, 0.09], 'glow')
  s.socket(root, 'impact', [0, 0.97, 0.467])
  const head = s.joint(root, 'head', [0, 1.239, 0.189], 0, [-0.045, -0.09, -0.065])
  s.socket(head, 'portrait', [0, 0.18, 0.244])
  s.ellipsoid(head, coat, [0, 0.097, 0.045], [0.286, 0.238, 0.248], undefined, 'hide')
  s.ellipsoid(head, points, [0, 0.055, 0.215], [0.222, 0.152, 0.132], undefined, 'hide')
  for (const side of sides) {
    const ear = s.joint(head, 'crest', [side * 0.185, 0.252, 0.015], side, [0.03, side * 0.16, side * -0.28])
    s.ribbon(ear, points, [
      [[-0.114, -0.063, 0.018], [0, -0.066, 0.064], [0.124, -0.062, -0.009]],
      [[-0.073, 0.061, 0.052], [0.018, 0.071, -0.022], [0.097, 0.079, 0.008]],
      [[-0.011, 0.174, 0.016], [0.032, 0.177, -0.032], [0.064, 0.174, -0.012]],
      [[0.024, 0.258, -0.029], [0.028, 0.267, -0.034], [0.034, 0.26, -0.035]],
    ], 'hide', 0.047)
    s.relief(ear, inner, [[-0.055, 0.001], [-0.017, 0.104], [0.027, 0.205], [0.049, 0.109], [0.061, 0.018]],
      0.027, [0.009, 0, 0.020], [-0.22, 0, 0], 'hide')
    eye(s, head, [side * 0.147, 0.096, 0.286], 0.092, 0x9cd8fc, { yaw: side * 0.35, tilt: side * 0.22, slit: true })
    s.ellipsoid(head, 0xbca7a9, [side * 0.077, -0.037, 0.299], [0.102, 0.070, 0.083], [0, side * 0.26, 0], 'hide')
    for (const i of [-1, 0, 1]) s.tube(head, 0xdccabf, [[side * 0.103, -0.035 + i * 0.019, 0.356],
      [side * 0.23, -0.038 + i * 0.038, 0.359], [side * (0.355 + 0.021 * i), -0.04 + i * 0.064, 0.312]], [0.008, 0.006, 0.002])
  }
  s.relief(head, 0x956779, [[-0.06, 0.026], [0.058, 0.025], [0.022, -0.038], [-0.021, -0.039]], 0.028, [0, 0.007, 0.378])
  const jaw = s.joint(head, 'jaw', [0, -0.086, 0.179])
  s.ellipsoid(jaw, coat, [0, -0.017, 0.087], [0.121, 0.061, 0.094], undefined, 'hide')
  s.socket(jaw, 'cast', [0, 0.018, 0.215])
}

function buildRagnaros(s: Sculpt): void {
  const { root } = s
  const basalt = 0x49343b
  const ember = 0x9d3827
  const lava = 0xdb5725
  const light = 0xffad32
  const hot = 0xffdd75
  const belt = 0x9d6737
  s.lathe(root, basalt, [0, 0.13, 0], [[0, -0.05], [0.44, -0.044], [0.67, 0.031], [0.63, 0.16], [0.41, 0.27], [0, 0.291]],
    undefined, 'matte')
  s.tube(root, ember, [[-0.12, 0.16, 0.11], [-0.34, 0.40, 0.02], [-0.15, 0.60, -0.09], [0.12, 0.82, -0.01],
    [0.04, 1.11, 0.015]], [0.38, 0.362, 0.29, 0.347, 0.39], 'hide')
  for (const [x, y, z, turn] of [[-0.46, 0.202, -0.123, -0.41], [-0.23, 0.194, 0.40, 0.51], [0.19, 0.16, 0.45, -0.29],
    [0.49, 0.18, 0.22, 0.54], [0.47, 0.22, -0.33, 0.72], [-0.10, 0.24, -0.43, -0.1]]) {
    s.facet(root, basalt, [x, y, z], [0.234, 0.19, 0.225], [0.37, turn, turn * 0.65])
    s.facet(root, ember, [x * 1.04, y * 0.74, z * 1.07], [0.24, 0.074, 0.212], [0.37, turn, turn * 0.65], 'hide')
  }
  for (const [start, end, w] of [
    [[-0.52, 0.18, 0.38], [-0.47, 0.85, 0.28], 0.173], [[-0.18, 0.21, 0.455], [0.24, 0.84, 0.33], 0.162],
    [[0.22, 0.16, 0.37], [0.41, 0.69, 0.255], 0.156], [[-0.46, 0.21, -0.32], [-0.45, 0.90, -0.29], 0.157],
    [[0.28, 0.23, -0.36], [0.54, 1.04, -0.22], 0.145],
  ] as const) {
    plume(s, root, lava, start, end, w, 'hide')
    const mid: Point = [start[0] * 0.63 + end[0] * 0.37, start[1] * 0.64 + end[1] * 0.36, start[2] + 0.031]
    plume(s, root, light, start, mid, w * 0.50, 'glow')
  }
  s.ellipsoid(root, lava, [0, 1.30, -0.04], [0.553, 0.47, 0.406], [0.18, 0, -0.04], 'hide')
  s.lathe(root, belt, [0, 0.95, 0], [[0.34, -0.072], [0.409, -0.024], [0.404, 0.07], [0.384, 0.102]], undefined, 'metal')
  s.torus(root, basalt, [0, 0.985, 0.389], 0.128, 0.05, undefined, 'metal')
  s.facet(root, hot, [0, 0.985, 0.445], [0.097, 0.095, 0.057], [0, 0, Math.PI / 4], 'glow')
  s.socket(root, 'impact', [0, 1.37, 0.485])
  const head = s.joint(root, 'head', [0, 1.63, 0.13], 0, [-0.05, -0.083, 0.03])
  s.socket(head, 'portrait', [0, 0.27, 0.29])
  s.ellipsoid(head, ember, [0, 0.113, 0.034], [0.334, 0.328, 0.291], undefined, 'hide')
  s.relief(head, basalt, [[-0.295, 0.236], [-0.192, 0.295], [0, 0.205], [0.197, 0.296], [0.295, 0.236],
    [0.235, 0.008], [0.118, -0.097], [0, -0.133], [-0.117, -0.097], [-0.236, 0.008]], 0.09, [0, 0, 0.266], undefined, 'metal')
  s.tube(head, hot, [[-0.126, -0.027, 0.323], [0, -0.063, 0.332], [0.124, -0.027, 0.327]], [0.013, 0.024, 0.013], 'glow')
  for (const side of sides) {
    s.relief(head, hot, [[0.038 * side, 0.076], [0.21 * side, 0.148], [0.183 * side, 0.091], [0.103 * side, 0.07]],
      0.022, [0, 0.045, 0.323], undefined, 'glow')
    s.tube(head, basalt, [[side * 0.245, 0.14, 0], [side * 0.399, 0.34, -0.018], [side * 0.36, 0.50, -0.075],
      [side * 0.29, 0.66, -0.144]], [0.119, 0.095, 0.057, 0.006], 'metal')
    plume(s, head, lava, [side * 0.20, 0.23, -0.02], [side * 0.238, 0.75, -0.145], 0.135, 'hide')
    const arm = s.joint(root, 'arm', [side * 0.415, 1.43, 0.017], side)
    const punch = side > 0 ? 0.126 : 0.0
    s.tube(arm, lava, [[0, 0.02, -0.02], [side * 0.25, -0.17, 0.04], [side * 0.33, -0.36 + punch, 0.25]],
      [0.213, 0.19, 0.138], 'hide')
    s.facet(arm, basalt, [side * 0.14, 0.07, 0.027], [0.247, 0.22, 0.256], [-0.36, 0, -side * 0.15], 'metal')
    s.facet(arm, belt, [side * 0.22, 0.02, 0.162], [0.126, 0.131, 0.076], [0.23, 0, side * 0.37], 'trim')
    s.bevel(arm, basalt, [side * 0.29, -0.25 + punch, 0.176], [0.28, 0.16, 0.315], [-0.51, 0, side * -0.24], 'metal')
    s.ellipsoid(arm, ember, [side * 0.33, -0.37 + punch, 0.29], [0.188, 0.17, 0.164], undefined, 'hide')
    for (const x of [-0.088, 0, 0.088]) s.ellipsoid(arm, light, [side * 0.33 + x, -0.34 + punch, 0.409], [0.052, 0.063, 0.058],
      [0.17, 0, 0], 'hide')
    if (side < 0) continue
    const hammer = s.group(arm, [0.33, -0.38 + punch, 0.30], [0.06, -0.10, 0.24])
    s.tube(hammer, basalt, [[0, -0.39, -0.02], [0, 0.042, 0], [0, 0.72, 0.015]], [0.049, 0.059, 0.062], 'metal')
    s.bevel(hammer, ember, [0, 0.68, 0.028], [0.55, 0.31, 0.34], [0, 0.06, 0], 'metal')
    s.bevel(hammer, belt, [0, 0.702, 0.038], [0.29, 0.38, 0.375], [0, 0.06, 0], 'metal')
    for (const sign of sides) {
      s.disc(hammer, belt, [sign * 0.266, 0.688, 0.032], [0.209, 0.169, 0.127], [0, 0, sign * Math.PI / 2], 'trim')
      s.facet(hammer, lava, [sign * 0.325, 0.691, 0.035], [0.122, 0.118, 0.116], [0, 0, 0.19], 'glow')
      for (const z of [-0.115, 0.15]) s.facet(hammer, basalt, [sign * 0.21, 0.839, z], [0.063, 0.125, 0.065],
        [0.21, 0, sign * -0.26], 'metal')
    }
    s.torus(hammer, brass, [0, 0.686, 0.223], 0.102, 0.024, undefined, 'trim')
    s.facet(hammer, hot, [0, 0.686, 0.251], [0.072, 0.092, 0.043], [0, 0, 0.21], 'glow')
    s.socket(hammer, 'cast', [0.085, 0.70, 0.30])
  }
  const flame = s.joint(head, 'crest', [0, 0.24, 0.014])
  plume(s, flame, lava, [0, 0, 0], [-0.17, 0.61, -0.16], 0.176, 'hide')
  plume(s, flame, hot, [0.005, 0.036, 0.056], [-0.09, 0.40, -0.006], 0.083, 'glow')
}

function buildPyramad(s: Sculpt): void {
  const { root } = s
  const sandstone = 0xa67946
  const edge = 0xdcaa60
  const mortar = 0x674939
  const faience = 0x438388
  const cloth = 0xcdb981
  const pyramid = s.joint(root, 'head', [0, 0.53, -0.08], 0, [-0.03, -0.11, 0.02])
  s.socket(pyramid, 'portrait', [0, 0.82, 0.54])
  for (const [i, [y, bottom, top]] of [[0.02, 0.80, 0.69], [0.34, 0.65, 0.536], [0.65, 0.50, 0.384],
    [0.95, 0.35, 0.236], [1.25, 0.204, 0.083]].entries()) {
    for (let face = 0; face < 4; face += 1) {
      const group = s.group(pyramid, [0, y, 0], [0, face * Math.PI / 2, 0])
      s.ribbon(group, sandstone, [
        [[-bottom, 0, bottom], [0, 0, bottom], [bottom, 0, bottom]],
        [[-top, 0.27, top], [0, 0.273, top + 0.009], [top, 0.27, top]],
      ], 'matte', 0.053)
      s.tube(group, edge, [[-top, 0.27, top], [0, 0.273, top + 0.009], [top, 0.27, top]], [0.023, 0.029, 0.022])
      for (const x of (i < 2 ? [-0.49, 0, 0.49] : [-0.32, 0.36])) {
        s.tube(group, mortar, [[x * bottom, 0.016, bottom + 0.026], [x * (top + bottom) * 0.5, 0.13, (top + bottom) * 0.5 + 0.031],
          [x * top, 0.237, top + 0.048]], [0.008, 0.012, 0.008])
      }
      s.bevel(group, mortar, [0, -0.025, (bottom + top) * 0.5], [bottom * 1.91, 0.06, bottom - top + 0.07])
    }
  }
  s.facet(pyramid, brass, [0, 1.553, 0], [0.16, 0.233, 0.16], [0, Math.PI / 4, 0], 'trim')
  s.facet(pyramid, 0x74d3c4, [0, 1.541, 0.135], [0.045, 0.073, 0.026], undefined, 'glow')
  s.relief(pyramid, edge, [[-0.467, 0.11], [-0.31, 0.317], [0.30, 0.318], [0.462, 0.117], [0.35, -0.111],
    [0.247, -0.07], [0.22, 0.085], [-0.22, 0.085], [-0.249, -0.071], [-0.35, -0.111]],
    0.107, [0, 0.71, 0.502], [-0.35, 0, 0], 'trim')
  for (const side of sides) {
    eye(s, pyramid, [side * 0.188, 0.77, 0.581], 0.102, 0xf4df8a, { yaw: side * 0.18, tilt: side * 0.12, glow: true })
    for (const [y, x, z] of [[0.887, 0.273, 0.532], [0.817, 0.337, 0.553], [0.749, 0.382, 0.58], [0.673, 0.395, 0.603]]) {
      s.bevel(pyramid, faience, [side * x, y, z], [0.099, 0.037, 0.034], [-0.35, 0, side * -0.23], 'trim')
    }
    const foot = s.joint(root, 'leg', [side * 0.43, 0.51, 0.25], side)
    s.bevel(foot, cloth, [side * 0.113, -0.171, 0.092], [0.33, 0.32, 0.31], [-0.19, 0, side * 0.16])
    s.bevel(foot, sandstone, [side * 0.139, -0.35, 0.23], [0.405, 0.223, 0.39], [0, side * 0.15, 0])
    s.bevel(foot, faience, [side * 0.14, -0.329, 0.32], [0.40, 0.091, 0.19], [0, side * 0.15, 0], 'trim')
    const arm = s.joint(root, 'arm', [side * 0.56, 0.98, 0.11], side)
    const raise = side > 0 ? 0.14 : -0.21
    s.tube(arm, cloth, [[0, 0, 0], [side * 0.26, -0.135, 0.077], [side * 0.37, raise, 0.265]], [0.115, 0.124, 0.087], 'cloth')
    for (const [x, y, z] of [[0.17, -0.094, 0.046], [0.25, -0.12, 0.118], [0.31, (raise - 0.135) * 0.5, 0.18]]) {
      s.disc(arm, sandstone, [side * x, y, z], [0.124, 0.116, 0.033], [0.6, 0, side * -0.85], 'cloth')
    }
    s.ellipsoid(arm, sandstone, [side * 0.374, raise, 0.29], [0.133, 0.124, 0.13])
    if (side < 0) continue
    const ankh = s.group(arm, [0.375, raise, 0.311], [-0.07, 0, 0.32])
    s.bevel(ankh, brass, [0, 0.091, 0], [0.073, 0.68, 0.073], undefined, 'trim')
    s.bevel(ankh, edge, [0, 0.29, 0.026], [0.304, 0.058, 0.083], undefined, 'trim')
    s.tube(ankh, edge, [[0, 0.287, 0.026], [-0.121, 0.448, 0.026], [-0.093, 0.562, 0.026], [0, 0.599, 0.026],
      [0.098, 0.556, 0.026], [0.121, 0.448, 0.026], [0, 0.287, 0.026]], 0.038, 'trim')
    s.facet(ankh, 0x91edda, [0, 0.447, 0.055], [0.055, 0.097, 0.027], undefined, 'glow')
    s.socket(ankh, 'cast', [0, 0.446, 0.106])
  }
  s.tube(pyramid, mortar, [[-0.20, 0.563, 0.601], [-0.105, 0.527, 0.642], [0.105, 0.529, 0.641], [0.18, 0.568, 0.604]],
    [0.019, 0.030, 0.029, 0.014])
  s.socket(pyramid, 'impact', [0, 0.56, 0.648])
}

function buildAlAkir(s: Sculpt): void {
  const { root } = s
  const dusk = 0x62698d
  const cloud = 0x9baed0
  const silver = 0xbacce0
  const armor = 0x6b5782
  const gold = 0xc4a273
  const lightning = 0xcbe9ff
  s.lathe(root, dusk, [0, 0.82, 0.02], [[0, -0.79], [0.106, -0.718], [0.236, -0.56], [0.28, -0.29], [0.422, -0.02],
    [0.48, 0.22], [0.448, 0.43], [0.333, 0.59], [0, 0.66]], [-0.14, 0, -0.14], 'hide')
  const gale = s.joint(root, 'orbit', [0, 0.62, 0])
  for (const [start, low, high, wind, color] of [[0.35, -0.57, 0.77, 5.1, cloud], [2.46, -0.37, 0.78, 4.9, silver],
    [4.72, -0.30, 0.62, 5.45, 0x8596bd]]) {
    const path: Point[] = []
    const sizes: number[] = []
    for (let i = 0; i <= 10; i += 1) {
      const t = i / 10
      const angle = start + t * wind
      const radius = 0.123 + (low + 0.57) * 0.28 + t * 0.458
      path.push([Math.cos(angle) * radius + t * 0.054, low + (high - low) * t, Math.sin(angle) * radius])
      sizes.push(0.019 + Math.sin(Math.PI * t) * 0.084)
    }
    s.tube(gale, color, path, sizes, 'hide')
  }
  s.relief(root, armor, [[-0.42, 0.17], [-0.255, 0.295], [0, 0.23], [0.261, 0.295], [0.426, 0.165],
    [0.306, -0.13], [0, -0.254], [-0.306, -0.13]], 0.33, [0, 1.36, 0.11], [0.12, 0, 0], 'metal')
  s.relief(root, gold, [[-0.26, 0.082], [0, 0.146], [0.256, 0.082], [0.146, -0.078], [0, -0.155], [-0.146, -0.077]],
    0.049, [0, 1.355, 0.312], [0.14, 0, 0], 'trim')
  s.facet(root, lightning, [0, 1.349, 0.362], [0.101, 0.111, 0.054], [0.18, 0, 0], 'glow')
  s.socket(root, 'impact', [0, 1.36, 0.417])
  const head = s.joint(root, 'head', [0, 1.74, 0.119], 0, [-0.07, -0.13, 0.01])
  s.socket(head, 'portrait', [0, 0.20, 0.21])
  s.ellipsoid(head, dusk, [0, 0.132, -0.014], [0.298, 0.279, 0.258], undefined, 'hide')
  s.relief(head, armor, [[-0.21, 0.233], [-0.115, 0.207], [0, 0.318], [0.115, 0.207], [0.21, 0.233],
    [0.19, 0.024], [0, -0.134], [-0.19, 0.024]], 0.074, [0, 0.061, 0.219], [-0.045, 0, 0], 'metal')
  s.facet(head, gold, [0, 0.315, 0.195], [0.088, 0.137, 0.083], [-0.13, 0, 0], 'trim')
  for (const side of sides) {
    s.tube(head, gold, [[side * 0.171, 0.159, 0.205], [side * 0.318, 0.241, 0.163], [side * 0.368, 0.440, 0.112],
      [side * 0.31, 0.552, 0.065]], [0.071, 0.068, 0.039, 0.007], 'trim')
    s.relief(head, lightning, [[0.038 * side, 0.034], [0.164 * side, 0.097], [0.145 * side, 0.044], [0.064 * side, 0.01]],
      0.019, [0, 0.124, 0.267], [-0.05, 0, 0], 'glow')
    const arm = s.joint(root, 'arm', [side * 0.364, 1.58, 0.033], side)
    s.ellipsoid(arm, armor, [side * 0.19, 0.069, 0.014], [0.253, 0.219, 0.27], [-0.17, 0.12, side * -0.46], 'metal')
    s.tube(arm, gold, [[side * 0.04, -0.048, 0.243], [side * 0.22, 0.143, 0.25], [side * 0.35, 0.235, 0.147],
      [side * 0.398, 0.205, -0.045]], [0.038, 0.048, 0.053, 0.022], 'trim')
    s.tube(arm, cloud, [[side * 0.18, -0.06, 0.025], [side * 0.35, -0.26, 0.028], [side * 0.46, -0.366, 0.23]],
      [0.133, 0.17, 0.126], 'hide')
    s.bevel(arm, armor, [side * 0.417, -0.36, 0.254], [0.317, 0.235, 0.313], [-0.24, 0.13, side * -0.38], 'metal')
    for (const x of [-0.072, 0.05, 0.14]) {
      const digit = side * (0.41 + x)
      s.tube(arm, silver, [[digit, -0.393, 0.337], [digit + side * 0.028, -0.336, 0.443],
        [digit - side * 0.022, -0.255, 0.471]], [0.047, 0.032, 0.006], 'hide')
    }
    if (side < 0) continue
    const bolt = s.group(arm, [0.432, -0.25, 0.442], [0.14, -0.06, -0.14])
    s.relief(bolt, 0x94b8fd, [[-0.07, -0.034], [0.09, 0.17], [-0.014, 0.15], [0.03, 0.32], [0.16, 0.39],
      [0.136, 0.255], [0.239, 0.269], [0.101, 0.073], [0.125, 0.096]], 0.034, [0, 0, 0], undefined, 'glow')
    s.tube(bolt, lightning, [[0, 0, 0.019], [0.155, 0.132, 0.024], [0.079, 0.191, 0.047], [0.153, 0.363, 0.019]],
      [0.013, 0.019, 0.014, 0.004], 'glow')
    s.socket(bolt, 'cast', [0.12, 0.28, 0.075])
  }
}

function buildChenvaala(s: Sculpt): void {
  const { root } = s
  const deep = 0x23558a
  const blue = 0x418cb8
  const ice = 0x81cadf
  const frost = 0xbbeced
  s.lathe(root, deep, [0, 0.55, 0], [[0, -0.50], [0.21, -0.43], [0.40, -0.316], [0.492, -0.10], [0.464, 0.21],
    [0.36, 0.427], [0.245, 0.555], [0, 0.61]], [-0.19, 0, -0.17], 'hide')
  for (const [x, y, z, w, h, tilt] of [[-0.38, 0.36, 0.25, 0.24, 0.31, 0.57], [-0.104, 0.44, 0.35, 0.201, 0.43, -0.10],
    [0.236, 0.33, 0.353, 0.29, 0.297, -0.41], [0.41, 0.62, -0.091, 0.264, 0.53, -0.48], [-0.33, 0.69, -0.26, 0.22, 0.44, 0.51],
    [0.135, 0.67, -0.33, 0.233, 0.475, -0.28]]) {
    s.facet(root, blue, [x, y, z], [w, h, w * 0.88], [-0.31, 0.31 + x, tilt])
    s.facet(root, ice, [x + w * 0.17, y + 0.10, z + w * 0.38], [w * 0.58, h * 0.83, w * 0.47], [-0.38, 0.33 + x, tilt + 0.065])
  }
  s.facet(root, blue, [0, 1.14, 0.065], [0.525, 0.61, 0.42], [-0.16, 0.18, 0.06])
  s.facet(root, ice, [0, 1.19, 0.31], [0.349, 0.372, 0.234], [-0.15, 0.14, 0.06])
  s.tube(root, frost, [[-0.27, 1.30, 0.429], [-0.08, 1.38, 0.476], [0.031, 1.24, 0.54], [0.20, 1.20, 0.498]],
    [0.008, 0.011, 0.018, 0.006], 'glow')
  s.socket(root, 'impact', [0.02, 1.26, 0.56])
  const head = s.joint(root, 'head', [0, 1.56, 0.14], 0, [0.022, -0.11, 0.11])
  s.socket(head, 'portrait', [0, 0.235, 0.21])
  s.relief(head, deep, [[-0.273, 0.199], [-0.174, 0.388], [0.014, 0.444], [0.208, 0.301], [0.298, 0.135], [0.174, -0.122],
    [-0.021, -0.225], [-0.183, -0.097]], 0.44, [0, 0.023, 0], [0.07, 0, 0])
  s.relief(head, blue, [[-0.238, 0.19], [-0.134, 0.29], [-0.012, 0.217], [0.172, 0.291], [0.257, 0.137], [0.139, -0.06],
    [0.024, -0.135], [-0.131, -0.035]], 0.064, [0, 0.015, 0.23], [0.04, 0, 0], 'hide')
  s.facet(head, frost, [0.031, 0.191, 0.281], [0.085, 0.198, 0.066], [-0.12, 0.14, 0.03])
  for (const side of sides) {
    s.relief(head, 0xdbfcff, [[0.061 * side, 0.093], [0.204 * side, 0.163], [0.183 * side, 0.100], [0.104 * side, 0.064]],
      0.027, [0, 0, 0.275], undefined, 'glow')
    s.facet(head, ice, [side * 0.21, 0.377, -0.055], [0.119, side > 0 ? 0.37 : 0.284, 0.105], [-0.22, side * 0.30, side * -0.43])
    s.facet(head, blue, [side * 0.29, 0.126, 0.011], [0.124, 0.224, 0.109], [0.12, side * 0.24, side * -0.86])
    const arm = s.joint(root, 'arm', [side * 0.343, 1.37, 0.02], side)
    s.tube(arm, deep, [[0, 0, 0], [side * 0.232, -0.23, -0.025], [side * 0.413, side > 0 ? -0.28 : -0.53, 0.176]],
      [0.151, 0.156, 0.132], 'hide')
    s.facet(arm, ice, [side * 0.187, 0.006, -0.027], [0.194, 0.388, 0.185], [-0.16, 0, side * -0.50])
    s.facet(arm, blue, [side * 0.337, -0.214, 0.078], [0.155, 0.26, 0.145], [0.32, 0, side * 0.42])
    const fist = s.group(arm, [side * 0.429, side > 0 ? -0.28 : -0.54, 0.21], [-0.31, side * 0.21, side * -0.23])
    s.facet(fist, blue, [0, -0.028, 0], [0.213, 0.239, 0.204], [0.13, 0.31, 0])
    for (const [x, y, z, tilt] of [[-0.112, 0.071, 0.15, 0.25], [0.012, 0.10, 0.177, -0.14], [0.132, 0.034, 0.155, -0.39]]) {
      s.facet(fist, ice, [x, y, z], [0.092, 0.222, 0.095], [0.28, 0.26, tilt])
    }
    if (side > 0) {
      s.facet(fist, frost, [0.012, 0.128, 0.239], [0.062, 0.148, 0.077], [0.23, 0.10, -0.14], 'glow')
      s.socket(fist, 'cast', [0.02, 0.15, 0.318])
    }
  }
}

function buildZephrys(s: Sculpt): void {
  const { root } = s
  const skin = 0x585f9a
  const shade = 0x393967
  const silk = 0x51417c
  const gold = 0xdbac51
  const light = 0xffe085
  const lamp = s.group(root, [0, 0.21, -0.035], [0, -0.25, -0.05])
  s.lathe(lamp, gold, [0, 0, 0], [[0, -0.161], [0.21, -0.145], [0.224, -0.102], [0.106, -0.06], [0.25, 0.0], [0.321, 0.112],
    [0.233, 0.205], [0.113, 0.245], [0.096, 0.271], [0, 0.282]], undefined, 'trim')
  s.torus(lamp, 0xa8703c, [0, 0.122, 0], 0.308, 0.027, horizontal, 'metal')
  s.torus(lamp, gold, [-0.326, 0.139, 0.002], 0.168, 0.04, [0, -0.16, 0.18], 'trim')
  s.tube(lamp, gold, [[0.227, 0.091, 0.078], [0.424, 0.111, 0.11], [0.563, 0.227, 0.134],
    [0.608, 0.293, 0.137]], [0.116, 0.089, 0.058, 0.049], 'trim')
  s.ellipsoid(lamp, shade, [0.60, 0.311, 0.138], [0.058, 0.027, 0.051])
  s.tube(root, silk, [[0.519, 0.486, 0.246], [0.482, 0.609, 0.274], [0.264, 0.716, 0.16], [-0.047, 0.748, 0.067],
    [-0.223, 0.928, -0.016], [-0.103, 1.151, 0.03], [0.006, 1.332, 0.038]], [0.035, 0.081, 0.14, 0.169, 0.228, 0.291, 0.298], 'cloth')
  s.tube(root, 0x8b70b1, [[0.546, 0.496, 0.263], [0.527, 0.606, 0.296], [0.298, 0.717, 0.284], [0, 0.781, 0.216],
    [-0.143, 0.91, 0.187]], [0.013, 0.026, 0.048, 0.063, 0.017], 'cloth')
  s.ellipsoid(root, skin, [0, 1.42, 0.051], [0.409, 0.383, 0.309], [0.20, 0, 0.08], 'hide')
  s.tube(root, gold, [[-0.307, 1.577, 0.199], [-0.22, 1.438, 0.325], [-0.067, 1.319, 0.355], [0.119, 1.293, 0.325]],
    [0.032, 0.047, 0.061, 0.047], 'trim')
  s.tube(root, gold, [[0.317, 1.578, 0.192], [0.21, 1.423, 0.323], [0.074, 1.306, 0.356]], [0.041, 0.049, 0.05], 'trim')
  s.facet(root, 0xaf507d, [0.026, 1.31, 0.399], [0.092, 0.116, 0.049], [0.13, 0, 0.07], 'trim')
  s.socket(root, 'impact', [0, 1.41, 0.387])
  const head = s.joint(root, 'head', [0, 1.78, 0.106], 0, [0.03, -0.09, -0.08])
  s.socket(head, 'portrait', [0.015, 0.243, 0.22])
  s.ellipsoid(head, skin, [0, 0.145, 0.041], [0.269, 0.272, 0.243], undefined, 'hide')
  s.ellipsoid(head, skin, [0, 0.053, 0.19], [0.168, 0.111, 0.137], [0.12, 0, 0], 'hide')
  s.tube(head, shade, [[-0.10, -0.035, 0.246], [0, -0.133, 0.29], [0.025, -0.217, 0.23], [0.069, -0.242, 0.192]],
    [0.092, 0.091, 0.056, 0.005], 'hide')
  s.ellipsoid(head, 0x756eac, [0, 0.128, 0.272], [0.079, 0.066, 0.08], [0.23, 0, 0], 'hide')
  s.ellipsoid(head, silk, [0, 0.349, -0.017], [0.308, 0.234, 0.279], [0.23, 0, -0.07], 'cloth')
  for (const side of sides) {
    eye(s, head, [side * 0.126, 0.195, 0.245], 0.078, light, { yaw: side * 0.31, tilt: side * -0.17, glow: true })
    s.tube(head, skin, [[side * 0.2, 0.114, 0.047], [side * 0.327, 0.148, 0.039], [side * 0.392, 0.244, 0.024]],
      [0.091, 0.061, 0.006], 'hide')
    s.torus(head, gold, [side * 0.278, 0.092, 0.111], 0.063, 0.017, [0.26, side * 0.30, 0], 'trim')
    s.tube(head, shade, [[0, 0.048, 0.304], [side * 0.101, 0.039, 0.297], [side * 0.18, 0.073, 0.258]], [0.038, 0.037, 0.008], 'hide')
    s.tube(head, 0x9d72a6, [[side * 0.264, 0.287, 0.077], [side * 0.226, 0.346, 0.196],
      [side * 0.118, 0.42, 0.229], [0, 0.484, 0.20]], [0.055, 0.065, 0.064, 0.05], 'cloth')
    const arm = s.joint(root, 'arm', [side * 0.30, 1.52, 0.051], side)
    const lift = side > 0 ? 0.31 : 0.055
    s.tube(arm, skin, [[0, 0.038, 0], [side * 0.285, -0.254, 0.032], [side * 0.372, -0.222 + lift * 0.6, 0.239],
      [side * 0.295, -0.196 + lift, 0.359]], [0.143, 0.134, 0.091, 0.073], 'hide')
    s.torus(arm, gold, [side * 0.324, -0.203 + lift * 0.86, 0.303], 0.087, 0.028, [-0.22, side * 0.47, 0.05], 'trim')
    const hand = s.group(arm, [side * 0.276, -0.179 + lift, 0.397], [-0.2, 0, side * 0.18])
    s.ellipsoid(hand, skin, [0, 0, 0], [0.119, 0.056, 0.091], undefined, 'hide')
    for (const x of [-0.07, 0, 0.06]) s.tube(hand, skin, [[x, 0.0, 0.046], [x + 0.006, 0.027, 0.114],
      [x + 0.023, 0.061, 0.101]], [0.026, 0.025, 0.008], 'hide')
    if (side < 0) continue
    const wish = s.joint(hand, 'orbit', [0, 0.218, 0.043])
    s.relief(wish, light, [[0, 0.16], [0.041, 0.057], [0.149, 0.03], [0.062, -0.029], [0.07, -0.127],
      [0, -0.075], [-0.07, -0.127], [-0.062, -0.029], [-0.149, 0.03], [-0.041, 0.057]], 0.055, [0, 0, 0], [0.12, 0.11, 0.12], 'glow')
    s.facet(wish, 0xfff1bc, [0, 0, 0.041], [0.074, 0.085, 0.034], undefined, 'glow')
    s.facet(wish, light, [0.175, 0.097, -0.011], [0.028, 0.054, 0.027], [0.31, 0, -0.23], 'glow')
    s.socket(hand, 'cast', [0, 0.218, 0.118])
  }
  s.facet(head, gold, [0, 0.376, 0.269], [0.103, 0.114, 0.052], undefined, 'trim')
  s.facet(head, 0xe78696, [0, 0.378, 0.306], [0.052, 0.072, 0.033], undefined, 'glow')
  plume(s, head, light, [0.052, 0.404, 0.22], [0.22, 0.75, 0.059], 0.092)
}

function buildCThun(s: Sculpt): void {
  const { root } = s
  const skin = 0x403c75
  const plate = 0x6268a3
  const chitin = 0x30325a
  const lid = 0xae657e
  const gold = 0xeeb34f
  s.ellipsoid(root, chitin, [0, 0.47, -0.19], [0.55, 0.39, 0.57], [0.15, 0, 0], 'hide')
  s.tube(root, skin, [[0, 0.16, -0.14], [0.08, 0.51, -0.08], [0.12, 0.86, -0.18], [0.024, 1.22, -0.28]],
    [0.39, 0.43, 0.36, 0.31], 'hide')
  const stalks: readonly { at: Point; shape: readonly Point[]; widths: readonly number[] }[] = [
    { at: [0.25, 0.38, 0.23], shape: [[0, 0, 0], [0.38, -0.18, 0.27], [0.63, 0.01, 0.36], [0.65, 0.31, 0.35],
      [0.52, 0.44, 0.43]], widths: [0.176, 0.141, 0.102, 0.075, 0.012] },
    { at: [-0.24, 0.37, 0.25], shape: [[0, 0, 0], [-0.41, -0.16, 0.30], [-0.64, 0.09, 0.34], [-0.62, 0.34, 0.28],
      [-0.49, 0.52, 0.19]], widths: [0.174, 0.145, 0.109, 0.074, 0.014] },
    { at: [0.30, 0.54, -0.35], shape: [[0, 0, 0], [0.39, 0.13, -0.17], [0.51, 0.49, -0.23], [0.46, 0.77, -0.13],
      [0.29, 0.88, 0.005]], widths: [0.16, 0.143, 0.095, 0.057, 0.009] },
    { at: [-0.33, 0.59, -0.26], shape: [[0, 0, 0], [-0.30, 0.12, -0.192], [-0.51, 0.43, -0.215], [-0.55, 0.71, -0.12],
      [-0.40, 0.89, 0.032]], widths: [0.16, 0.137, 0.101, 0.061, 0.009] },
    { at: [0.03, 0.50, -0.52], shape: [[0, 0, 0], [0.13, 0.29, -0.34], [0.04, 0.58, -0.39], [-0.09, 0.99, -0.32],
      [-0.02, 1.27, -0.20]], widths: [0.19, 0.145, 0.127, 0.070, 0.011] },
  ]
  for (const { at, shape, widths } of stalks) {
    const stalk = s.joint(root, 'tail', at, Math.sign(at[0]))
    s.tube(stalk, skin, shape, widths, 'hide')
    for (let i = 1; i < shape.length - 1; i += 1) {
      const [x, y, z] = shape[i]
      const width = widths[i]
      s.facet(stalk, plate, [x, y + width * 0.54, z + width * 0.56], [width, width * 0.87, width * 0.65],
        [0.46, -x * 0.56, x * 0.74], 'hide')
      s.tube(stalk, lid, [[x - width * 0.52, y - 0.041, z + width * 0.45], [x, y - 0.062, z + width * 0.96],
        [x + width * 0.52, y - 0.016, z + width * 0.46]], [0.009, 0.021, 0.007], 'hide')
    }
  }
  s.socket(root, 'impact', [0, 0.57, 0.435])
  const head = s.joint(root, 'head', [0, 1.10, -0.19], 0, [-0.09, 0.10, -0.06])
  s.socket(head, 'portrait', [0.013, 0.33, 0.57])
  s.ellipsoid(head, plate, [0, 0.276, 0.058], [0.607, 0.588, 0.433], [-0.105, 0, 0], 'hide')
  s.ellipsoid(head, chitin, [0, 0.282, 0.365], [0.501, 0.441, 0.188], [-0.09, 0, 0], 'hide')
  s.ellipsoid(head, 0xe18b55, [0, 0.295, 0.449], [0.404, 0.345, 0.202], [-0.08, 0, 0], 'hide')
  s.ellipsoid(head, gold, [0, 0.294, 0.589], [0.31, 0.284, 0.126], undefined, 'glow')
  s.ellipsoid(head, 0xffd376, [0, 0.288, 0.649], [0.22, 0.20, 0.084], undefined, 'glow')
  s.ellipsoid(head, 0x372137, [0.013, 0.291, 0.716], [0.068, 0.235, 0.041], [0.04, 0, -0.10])
  s.ellipsoid(head, 0xffedbf, [-0.092, 0.379, 0.724], [0.052, 0.064, 0.015], undefined, 'glow')
  s.socket(head, 'cast', [0.013, 0.29, 0.78])
  for (let i = 0; i < 12; i += 1) {
    const angle = i * Math.PI / 6
    const x = Math.cos(angle)
    const y = Math.sin(angle)
    s.tube(head, i % 2 ? 0xa24c73 : 0xcb7769, [[x * 0.41, 0.291 + y * 0.357, 0.494],
      [x * 0.484, 0.291 + y * 0.421, 0.447], [x * 0.537, 0.291 + y * 0.497, 0.329]], [0.019, 0.036, 0.011], 'hide')
    if (y > -0.25) s.tube(head, chitin, [[x * 0.398, 0.29 + y * 0.42, 0.036], [x * 0.58, 0.29 + y * 0.59, -0.026],
      [x * 0.67, 0.34 + y * 0.69, -0.155]], [0.084, 0.059, 0.006], 'hide')
  }
  s.tube(head, lid, [[-0.465, 0.327, 0.418], [-0.302, 0.55, 0.55], [0, 0.643, 0.56],
    [0.313, 0.56, 0.525], [0.462, 0.31, 0.418]], [0.045, 0.068, 0.076, 0.07, 0.046], 'hide')
  s.tube(head, lid, [[-0.462, 0.301, 0.415], [-0.328, 0.072, 0.49], [0, -0.056, 0.575],
    [0.299, 0.053, 0.53], [0.46, 0.296, 0.422]], [0.038, 0.064, 0.081, 0.066, 0.04], 'hide')
}

function buildYogg(s: Sculpt): void {
  const { root } = s
  const skin = 0x2e4f68
  const indigo = 0x324865
  const ridge = 0x587789
  const gums = 0x72647a
  const tooth = 0xc9d09d
  const dark = 0x273049
  s.ellipsoid(root, skin, [0, 0.73, -0.15], [0.624, 0.65, 0.574], [0.18, 0, 0], 'hide')
  s.tube(root, indigo, [[0, 0.64, -0.13], [0, 1.19, -0.25], [-0.041, 1.70, -0.22], [0, 1.96, -0.14]],
    [0.48, 0.56, 0.49, 0.27], 'hide')
  s.socket(root, 'impact', [0, 0.78, 0.57])
  for (const side of sides) {
    const coil = s.joint(root, 'tail', [side * 0.40, 0.53, 0.003], side)
    s.tube(coil, skin, [[0, 0, 0], [side * 0.31, -0.17, 0.18], [side * 0.53, -0.247, 0.21],
      [side * 0.63, -0.12, 0.07], [side * 0.62, 0.11, -0.13], [side * 0.47, 0.23, -0.19]],
      [0.22, 0.192, 0.146, 0.092, 0.05, 0.007], 'hide')
    s.tube(coil, 0x47928a, [[0, -0.053, 0.178], [side * 0.31, -0.214, 0.323], [side * 0.53, -0.269, 0.331],
      [side * 0.607, -0.14, 0.154], [side * 0.573, 0.059, -0.047]], [0.102, 0.105, 0.087, 0.048, 0.003], 'hide')
    for (const [y, x, z, r] of [[0.61, 0.49, 0.340, 0.214], [0.96, 0.48, 0.266, 0.167]]) {
      const mouth = s.group(root, [side * x, y, z], [0.15, side * 0.58, side * -0.38])
      s.ellipsoid(mouth, dark, [0, 0, 0], [r, r * 0.49, r * 0.28], undefined, 'hide')
      s.tube(mouth, ridge, [[-r, 0, 0], [-r * 0.59, r * 0.50, r * 0.23], [0, r * 0.61, r * 0.31],
        [r * 0.60, r * 0.43, r * 0.22], [r, 0, 0]], [0.027, 0.043, 0.037, 0.04, 0.025], 'hide')
      s.tube(mouth, 0x54796f, [[-r, 0, 0], [-r * 0.53, -r * 0.53, r * 0.31], [0, -r * 0.58, r * 0.34],
        [r * 0.56, -r * 0.40, r * 0.20], [r, 0, 0]], [0.027, 0.04, 0.036, 0.041, 0.023], 'hide')
      for (const i of [-0.65, -0.31, 0, 0.34, 0.68]) {
        const y = 0.51 * r * (1 - Math.abs(i) * 0.46)
        s.tube(mouth, tooth, [[i * r, y, r * 0.29], [i * r, y * 0.44, r * 0.42], [i * r * 0.93, 0.005, r * 0.39]],
          [0.022, 0.017, 0.003])
      }
    }
  }
  const head = s.joint(root, 'head', [0, 1.46, 0.02], 0, [-0.08, -0.075, 0.06])
  s.socket(head, 'portrait', [0, 0.12, 0.425])
  s.ellipsoid(head, indigo, [0, 0.245, 0.031], [0.567, 0.492, 0.443], [-0.08, 0, 0], 'hide')
  s.ellipsoid(head, dark, [0, 0.007, 0.419], [0.432, 0.376, 0.123], undefined, 'hide')
  s.tube(head, gums, [[-0.473, -0.139, 0.356], [-0.377, 0.128, 0.431], [-0.185, 0.284, 0.459], [0, 0.313, 0.478],
    [0.204, 0.268, 0.473], [0.374, 0.122, 0.435], [0.467, -0.134, 0.35]], [0.068, 0.083, 0.074, 0.071, 0.080, 0.08, 0.062], 'hide')
  const jaw = s.joint(head, 'jaw', [0, -0.143, 0.238], 0, [0.075, 0, 0])
  s.ellipsoid(jaw, skin, [0, -0.145, 0.025], [0.434, 0.19, 0.308], [-0.2, 0, 0], 'hide')
  s.tube(jaw, gums, [[-0.452, 0.006, 0.106], [-0.356, -0.123, 0.221], [-0.183, -0.192, 0.266], [0, -0.225, 0.284],
    [0.187, -0.185, 0.264], [0.355, -0.118, 0.219], [0.452, 0.009, 0.112]], [0.057, 0.072, 0.080, 0.084, 0.082, 0.071, 0.052], 'hide')
  s.ellipsoid(jaw, 0x659979, [0, -0.112, 0.236], [0.153, 0.042, 0.131], [0.16, 0, 0], 'hide')
  s.socket(jaw, 'cast', [0, -0.041, 0.407])
  for (const [x, y, z, length] of [[-0.36, 0.098, 0.465, 0.129], [-0.28, 0.175, 0.484, 0.157], [-0.177, 0.235, 0.499, 0.170],
    [-0.078, 0.241, 0.514, 0.135], [0.026, 0.255, 0.522, 0.185], [0.136, 0.231, 0.505, 0.146],
    [0.24, 0.194, 0.493, 0.171], [0.334, 0.112, 0.464, 0.126], [0.394, 0.024, 0.424, 0.093]]) {
    s.tube(head, tooth, [[x, y, z], [x * 0.97, y - length * 0.57, z + 0.065], [x * 0.89, y - length, z + 0.016]],
      [0.038, 0.027, 0.004])
    s.tube(jaw, tooth, [[x, -y * 0.66 - 0.025, z * 0.53], [x * 0.97, -y * 0.62 + length * 0.37, z * 0.53 + 0.05],
      [x * 0.89, -y * 0.59 + length * 0.82, z * 0.53 + 0.029]], [0.036, 0.026, 0.004])
  }
  for (const side of sides) {
    for (const [x, y, z, h] of [[0.144, 0.49, 0.16, 0.32], [0.30, 0.45, 0.07, 0.3], [0.445, 0.36, -0.066, 0.277],
      [0.513, 0.19, -0.102, 0.19], [0.53, -0.01, -0.127, 0.124]]) {
      s.tube(head, ridge, [[side * (x - 0.07), y - 0.08, z + 0.193], [side * x, y, z],
        [side * (x + 0.098), y + h * 0.67, z - 0.156], [side * (x + 0.064), y + h, z - 0.234]],
        [0.084, 0.092, 0.047, 0.005], 'hide')
    }
    s.tube(head, ridge, [[side * 0.083, 0.468, 0.292], [side * 0.275, 0.353, 0.384], [side * 0.415, 0.18, 0.408],
      [side * 0.48, -0.024, 0.362]], [0.027, 0.071, 0.093, 0.043], 'hide')
  }
}

function buildYShaarj(s: Sculpt): void {
  const { root } = s
  const skin = 0x336455
  const black = 0x32363e
  const moss = 0x669273
  const brown = 0x776056
  const bone = 0xacb78b
  const jade = 0xaeed79
  s.tube(root, black, [[0, 0.29, -0.03], [0.088, 0.61, -0.04], [0.068, 0.95, -0.14], [-0.055, 1.37, -0.24]],
    [0.47, 0.53, 0.49, 0.346], 'hide')
  s.ellipsoid(root, skin, [0, 0.88, 0.119], [0.49, 0.47, 0.405], [0.20, 0, 0], 'hide')
  s.relief(root, black, [[-0.28, 0.153], [0, 0.269], [0.28, 0.154], [0.179, -0.135], [0, -0.217], [-0.18, -0.135]],
    0.111, [0, 0.86, 0.48], [0.10, 0, -0.04], 'hide')
  s.tube(root, jade, [[0, 1.028, 0.551], [-0.13, 0.90, 0.557], [0, 0.75, 0.547], [0.13, 0.89, 0.564], [0, 1.028, 0.551]],
    [0.01, 0.024, 0.012, 0.025, 0.012], 'glow')
  s.socket(root, 'impact', [0, 0.91, 0.585])
  for (const side of sides) {
    const coil = s.joint(root, 'tail', [side * 0.285, 0.48, -0.105], side)
    s.tube(coil, black, [[0, 0, 0], [side * 0.29, -0.30, -0.113], [side * 0.59, -0.362, -0.048],
      [side * 0.72, -0.229, 0.151], [side * 0.63, -0.068, 0.329]], [0.236, 0.167, 0.137, 0.092, 0.014], 'hide')
    s.tube(coil, moss, [[0, 0.143, 0.06], [side * 0.299, -0.168, 0.006], [side * 0.598, -0.251, 0.034],
      [side * 0.716, -0.158, 0.20], [side * 0.641, -0.077, 0.317]], [0.133, 0.094, 0.065, 0.044, 0.006], 'hide')
    for (const [x, y, z, tipX, tipY] of [[0.47, 0.98, -0.19, 0.89, 1.48], [0.33, 1.27, -0.36, 0.66, 2.07],
      [0.24, 1.57, -0.42, 0.44, 2.39], [0.15, 1.56, -0.47, 0.20, 2.35]]) {
      plume(s, root, black, [side * x, y, z], [side * tipX, tipY, z - 0.16], 0.147, 'hide')
    }
  }
  const heads: readonly { base: Point; face: Point; w: number; turn: number; pitch: number; main?: boolean }[] = [
    { base: [0, 1.18, -0.12], face: [0.01, 1.927, 0.35], w: 0.30, turn: -0.04, pitch: 0.13, main: true },
    { base: [-0.22, 1.15, -0.15], face: [-0.53, 1.75, 0.137], w: 0.175, turn: -0.30, pitch: 0.05 },
    { base: [0.185, 1.20, -0.18], face: [0.49, 1.78, 0.129], w: 0.171, turn: 0.30, pitch: 0.03 },
    { base: [-0.28, 1.02, -0.067], face: [-0.77, 1.30, 0.18], w: 0.166, turn: -0.42, pitch: 0.16 },
    { base: [0.29, 1.08, -0.03], face: [0.79, 1.39, 0.19], w: 0.17, turn: 0.40, pitch: 0.09 },
    { base: [-0.30, 0.72, 0.054], face: [-0.44, 0.954, 0.47], w: 0.143, turn: -0.46, pitch: 0.27 },
    { base: [0.30, 0.86, 0.079], face: [0.49, 1.07, 0.47], w: 0.143, turn: 0.45, pitch: 0.22 },
  ]
  for (const { base, face, w, turn, pitch, main } of heads) {
    const mid: Point = [(base[0] + face[0]) * 0.59, base[1] * 0.57 + face[1] * 0.43, base[2] * 0.68 + face[2] * 0.32 - 0.12]
    s.tube(root, skin, [base, mid, face], [w * 0.91, w * 0.84, w * 0.67], 'hide')
    const head = s.joint(root, 'head', face, Math.sign(face[0]), [pitch, turn, -turn * 0.46])
    s.ellipsoid(head, skin, [0, w * 0.16, w * 0.25], [w, w * 0.79, w * 0.92], undefined, 'hide')
    s.relief(head, moss, [[-0.93 * w, 0.33 * w], [-0.64 * w, 0.72 * w], [0, 0.95 * w], [0.62 * w, 0.73 * w],
      [0.92 * w, 0.31 * w], [0.58 * w, -0.45 * w], [0, -0.68 * w], [-0.57 * w, -0.45 * w]],
    w * 0.47, [0, w * 0.09, w * 0.785], [-0.12, 0, 0], 'hide')
    s.ellipsoid(head, ink, [0, -w * 0.45, w], [w * 0.65, w * 0.40, w * 0.30], undefined, 'hide')
    for (const side of sides) {
      s.ellipsoid(head, jade, [side * w * 0.48, w * 0.15, w * 1.02], [w * 0.24, w * 0.13, w * 0.10],
        [0.12, side * 0.41, side * 0.32], 'glow')
      s.tube(head, bone, [[side * w * 0.62, -w * 0.32, w * 0.84], [side * w * 0.81, -w * 0.65, w * 1.14],
        [side * w * 0.55, -w * 1.16, w * 1.30], [side * w * 0.27, -w * 1.04, w * 1.43]],
      [w * 0.28, w * 0.23, w * 0.14, 0.005])
      s.tube(head, brown, [[side * w * 0.53, w * 0.58, w * 0.02], [side * w, w * 1.23, -w * 0.38],
        [side * w * 0.8, w * 1.87, -w * 0.77]], [w * 0.28, w * 0.18, 0.005], 'hide')
    }
    if (main) {
      s.socket(head, 'portrait', [0, -0.04, w])
      const jaw = s.joint(head, 'jaw', [0, -w * 0.53, w * 0.63], 0, [0.16, 0, 0])
      s.ellipsoid(jaw, black, [0, -w * 0.32, w * 0.32], [w * 0.67, w * 0.26, w * 0.65], undefined, 'hide')
      s.facet(jaw, jade, [0, -w * 0.09, w * 0.80], [w * 0.29, w * 0.29, w * 0.23], [0, 0, 0.25], 'glow')
      s.socket(jaw, 'cast', [0, -w * 0.04, w * 1.04])
    }
  }
}

function buildNZoth(s: Sculpt): void {
  const { root } = s
  const hide = 0x644256
  const chitin = 0x8c4b5e
  const shell = 0xb66657
  const rim = 0xc78366
  const membrane = 0x7b5367
  s.ellipsoid(root, hide, [0, 0.75, -0.22], [0.528, 0.57, 0.61], [0.16, 0, 0], 'hide')
  s.tube(root, chitin, [[0, 0.67, 0.06], [0, 1.14, -0.045], [-0.04, 1.58, -0.20], [0.08, 1.88, -0.37]],
    [0.434, 0.46, 0.433, 0.249], 'hide')
  for (const side of sides) {
    const fan = s.joint(root, 'crest', [side * 0.32, 1.13, -0.14], side)
    for (const [x, y, z, last, rise, depth, w] of [[0.04, 0.37, -0.11, 0.38, 1.025, -0.37, 0.141],
      [0.12, 0.265, -0.052, 0.59, 0.85, -0.27, 0.15], [0.165, 0.14, 0.045, 0.68, 0.599, -0.235, 0.148],
      [0.164, 0.009, 0.14, 0.61, 0.282, -0.113, 0.151]]) {
      plume(s, fan, membrane, [side * x, y, z], [side * last, rise, depth], w, 'hide')
      s.tube(fan, shell, [[side * x, y, z], [side * (x * 0.39 + last * 0.61), (y + rise) * 0.53, (z + depth) * 0.52 + 0.087],
        [side * last, rise, depth]], [0.047, 0.054, 0.005], 'hide')
    }
    const coil = s.joint(root, 'tail', [side * 0.343, 0.60, -0.15], side)
    s.tube(coil, hide, [[0, 0, 0], [side * 0.28, -0.29, -0.29], [side * 0.60, -0.40, -0.31],
      [side * 0.72, -0.30, -0.13], [side * 0.68, -0.14, 0.014], [side * 0.50, -0.10, -0.01]],
    [0.191, 0.144, 0.115, 0.082, 0.046, 0.010], 'hide')
    const tendril = s.joint(root, 'arm', [side * 0.338, 0.98, 0.132], side)
    const lift = side > 0 ? 0.23 : 0.012
    s.tube(tendril, chitin, [[0, 0, 0], [side * 0.261, -0.378, 0.147], [side * 0.451, -0.438, 0.309],
      [side * 0.56, -0.162 + lift, 0.407], [side * 0.431, 0.165 + lift, 0.404], [side * 0.259, 0.241 + lift, 0.491]],
    [0.166, 0.153, 0.125, 0.103, 0.056, 0.010], 'hide')
    for (const [x, y, z, width] of [[0.253, -0.354, 0.253, 0.139], [0.386, -0.435, 0.364, 0.122],
      [0.513, -0.31 + lift * 0.48, 0.449, 0.110], [0.537, -0.13 + lift, 0.485, 0.088], [0.45, 0.10 + lift, 0.45, 0.068]]) {
      plume(s, tendril, shell, [side * (x - 0.026), y - 0.077, z], [side * (x + 0.097), y + 0.086, z - 0.013], width, 'hide')
    }
    if (side > 0) s.socket(tendril, 'cast', [0.259, 0.253 + lift, 0.528])
  }
  const head = s.joint(root, 'head', [-0.015, 1.50, 0.13], 0, [-0.074, -0.088, -0.06])
  s.socket(head, 'portrait', [0, 0.13, 0.30])
  s.ellipsoid(head, hide, [0, 0.101, 0.046], [0.466, 0.477, 0.346], [-0.162, 0, 0], 'hide')
  s.relief(head, shell, [[-0.25, 0.36], [-0.115, 0.55], [0.036, 0.475], [0.188, 0.55], [0.29, 0.36],
    [0.218, 0.224], [0, 0.178], [-0.207, 0.217]], 0.086, [0, 0.036, 0.284], [-0.30, 0, 0], 'hide')
  s.ellipsoid(head, ink, [0, -0.193, 0.338], [0.239, 0.074, 0.071], [-0.07, 0, 0])
  s.tube(head, rim, [[-0.27, -0.144, 0.305], [-0.13, -0.222, 0.389], [0, -0.237, 0.4], [0.13, -0.219, 0.383],
    [0.263, -0.136, 0.297]], [0.052, 0.05, 0.066, 0.053, 0.052], 'hide')
  for (const side of sides) {
    for (const [x, y, z, w] of [[0.208, 0.133, 0.35, 0.118], [0.299, 0.310, 0.244, 0.086], [0.344, -0.01, 0.244, 0.064]]) {
      eye(s, head, [side * x, y, z], w, 0xffb655, { yaw: side * (x * 1.75), tilt: side * 0.34, slit: true, glow: true })
      s.tube(head, rim, [[side * (x - w * 0.85), y + w * 0.22, z + 0.014], [side * x, y + w * 0.85, z + 0.032],
        [side * (x + w * 0.94), y + w * 0.44, z - 0.02]], [0.014, 0.029, 0.015], 'hide')
    }
    s.tube(head, shell, [[side * 0.34, -0.11, 0.124], [side * 0.467, -0.198, 0.172],
      [side * 0.395, -0.333, 0.235], [side * 0.269, -0.401, 0.35]], [0.092, 0.095, 0.065, 0.009], 'hide')
    s.tube(head, rim, [[side * 0.347, 0.205, 0.015], [side * 0.47, 0.342, -0.08], [side * 0.526, 0.508, -0.208]],
      [0.082, 0.063, 0.006], 'hide')
  }
  eye(s, head, [0, -0.017, 0.382], 0.105, 0xff9259, { open: 0.68, slit: true, glow: true })
  s.socket(head, 'impact', [0, -0.109, 0.48])
}

function buildOmu(s: Sculpt): void {
  const { root } = s
  const bark = 0x685c43
  const sapwood = 0xa08c5b
  const shade = 0x4b5942
  const leaf = 0x829745
  const lime = 0xc2c958
  const flower = 0xf3e3a0
  s.tube(root, bark, [[0.02, 0.24, -0.031], [0.09, 0.64, 0.03], [-0.08, 1.05, -0.034], [-0.04, 1.45, -0.111],
    [0.091, 1.70, -0.162]], [0.365, 0.335, 0.309, 0.280, 0.19], 'hide')
  s.tube(root, sapwood, [[0.14, 0.29, 0.26], [0.16, 0.60, 0.347], [-0.006, 0.91, 0.285], [-0.032, 1.24, 0.247]],
    [0.093, 0.119, 0.122, 0.071], 'hide')
  s.tube(root, shade, [[-0.23, 0.33, 0.195], [-0.185, 0.66, 0.278], [-0.221, 0.99, 0.207],
    [-0.23, 1.28, 0.081], [-0.211, 1.50, -0.16]], [0.055, 0.091, 0.072, 0.048, 0.02], 'hide')
  s.socket(root, 'impact', [0.071, 0.89, 0.406])
  for (const [x, z, y, side] of [[0.56, 0.42, 0.59, 1], [-0.53, 0.36, 0.45, -1], [0.43, -0.52, 0.51, 1], [-0.47, -0.42, 0.56, -1]]) {
    const foot = s.joint(root, 'leg', [x * 0.30, y, z * 0.36], side)
    s.tube(foot, bark, [[0, 0.09, 0], [x * 0.36, 0.14 - y, z * 0.35], [x * 0.81, 0.080 - y, z * 0.57],
      [x * 1.21, 0.057 - y, z * 0.92]], [0.173, 0.151, 0.108, 0.016], 'hide')
    s.tube(foot, sapwood, [[x * 0.04, 0.103, z * 0.18], [x * 0.43, 0.26 - y, z * 0.48], [x * 0.87, 0.156 - y, z * 0.70]],
      [0.048, 0.066, 0.012], 'hide')
    s.tube(foot, shade, [[x * 0.50, 0.15 - y, z * 0.44], [x * 0.81, 0.066 - y, z * 0.26], [x * 1.09, 0.058 - y, z * 0.20]],
      [0.083, 0.056, 0.01], 'hide')
  }
  const head = s.joint(root, 'head', [0.033, 1.50, 0.006], 0, [0.04, 0.11, -0.057])
  s.socket(head, 'portrait', [0, 0.20, 0.22])
  s.ellipsoid(head, bark, [0, 0.088, -0.033], [0.313, 0.312, 0.266], [-0.11, 0, 0], 'hide')
  s.relief(head, sapwood, [[-0.297, 0.136], [-0.205, 0.265], [-0.064, 0.227], [0, 0.288], [0.119, 0.24], [0.212, 0.274],
    [0.287, 0.138], [0.235, -0.083], [0.09, -0.178], [-0.063, -0.181], [-0.235, -0.085]],
  0.093, [0, 0.039, 0.178], [0.055, 0, 0], 'hide')
  s.tube(head, 0x494331, [[-0.147, 0.007, 0.234], [-0.079, -0.058, 0.241], [0.023, -0.076, 0.242],
    [0.133, -0.039, 0.235]], [0.012, 0.020, 0.029, 0.008], 'hide')
  s.facet(head, sapwood, [0.004, 0.094, 0.254], [0.061, 0.091, 0.063], [0.18, 0.07, 0.1], 'hide')
  for (const side of sides) {
    eye(s, head, [side * 0.139, 0.13, 0.242], 0.066, 0xebeb88, { yaw: side * 0.18, tilt: side * 0.12, open: 0.67, glow: true })
    s.tube(head, bark, [[side * 0.07, 0.175, 0.242], [side * 0.16, 0.204, 0.251],
      [side * 0.251, 0.16, 0.183]], [0.021, 0.038, 0.025], 'hide')
    plume(s, head, leaf, [side * 0.178, 0.014, 0.176], [side * 0.338, -0.203, 0.192], 0.092, 'hide')
    plume(s, head, lime, [side * 0.16, 0.019, 0.227], [side * 0.23, -0.237, 0.234], 0.073, 'hide')
    const bough = s.joint(root, 'arm', [side * 0.246, 1.18, 0.016], side)
    const reach = side > 0 ? 0.59 : 0.63
    const height = side > 0 ? 0.055 : 0.32
    s.tube(bough, bark, [[0, 0.058, -0.075], [side * 0.245, -0.103, 0], [side * 0.444, -0.069 + height * 0.36, 0.173],
      [side * reach, height, 0.288]], [0.15, 0.116, 0.09, 0.06], 'hide')
    s.tube(bough, sapwood, [[side * 0.138, -0.045, 0.109], [side * 0.346, -0.091 + height * 0.32, 0.179],
      [side * reach, height - 0.023, 0.341]], [0.024, 0.042, 0.017], 'hide')
    for (const [x, y, z] of [[0.07, 0.20, -0.04], [0.17, 0.12, 0.024], [0.09, 0.13, 0.17]]) {
      s.tube(bough, shade, [[side * reach, height - 0.017, 0.284], [side * (reach + x * 0.76), height + y * 0.27, 0.301 + z * 0.51],
        [side * (reach + x), height + y, 0.33 + z]], [0.041, 0.029, 0.006], 'hide')
    }
    plume(s, bough, leaf, [side * 0.42, height * 0.39, 0.177], [side * 0.565, height + 0.21, 0.111], 0.089, 'hide')
    if (side > 0) {
      const seed = s.joint(bough, 'orbit', [0.663, height + 0.236, 0.371])
      s.ellipsoid(seed, 0xb2c75d, [0, 0, 0], [0.098, 0.136, 0.083], [0.14, 0, 0.34], 'hide')
      s.facet(seed, flower, [0, 0.018, 0.055], [0.057, 0.084, 0.034], [0, 0, 0.34], 'glow')
      plume(s, seed, lime, [0.017, 0.063, 0.021], [0.131, 0.164, 0.054], 0.056, 'hide')
      s.socket(seed, 'cast', [0, 0.018, 0.109])
    }
  }
  const crown = s.joint(head, 'crest', [0, 0.238, -0.077])
  for (const [x, y, z, length, color] of [[-0.66, 0.56, 0.03, 0.27, lime], [-0.39, 0.72, -0.09, 0.26, leaf],
    [-0.11, 0.82, -0.10, 0.25, lime], [0.19, 0.73, 0.04, 0.23, leaf], [0.46, 0.66, -0.09, 0.25, lime],
    [0.65, 0.48, -0.105, 0.26, leaf], [0.34, 0.46, -0.38, 0.26, lime], [-0.35, 0.44, -0.41, 0.25, leaf]]) {
    s.tube(crown, bark, [[x * 0.18, -0.09, -0.081], [x * 0.41, y * 0.39, z * 0.49 - 0.073],
      [x * 0.76, y * 0.76, z], [x, y, z + 0.041]], [0.081, 0.073, 0.04, 0.006], 'hide')
    for (const side of sides) {
      plume(s, crown, color, [x * 0.68, y * 0.76, z + 0.035], [x + side * length * 0.64, y + length * 0.25, z + 0.101], length * 0.45, 'hide')
      plume(s, crown, leaf, [x * 0.60, y * 0.62, z - 0.02], [x + side * length * 0.69, y - length * 0.39, z + 0.035], length * 0.47, 'hide')
    }
    plume(s, crown, color, [x * 0.84, y * 0.81, z + 0.013], [x, y + length * 0.62, z + 0.064], length * 0.43, 'hide')
    s.ellipsoid(crown, flower, [x * 0.91, y * 0.91, z + 0.082], [0.049, 0.049, 0.039], undefined, 'hide')
  }
}

function buildGreybough(s: Sculpt): void {
  const { root } = s
  const bark = 0x514a61
  const ragged = 0x746575
  const split = 0x362c47
  const grain = 0x9c847c
  const fungus = 0xa76c87
  const light = 0xc9b6fb
  s.tube(root, bark, [[0.04, 0.24, 0.012], [-0.13, 0.62, -0.035], [-0.074, 1.11, -0.108], [0.17, 1.49, -0.092],
    [0.24, 1.81, -0.17], [0.14, 2.013, -0.21]], [0.42, 0.419, 0.382, 0.32, 0.235, 0.098], 'hide')
  for (const [side, x, y, z, dx, dy, dz] of [[-1, -0.33, 0.45, 0.10, -0.80, 0.077, 0.37], [1, 0.26, 0.44, 0.16, 0.71, 0.064, 0.45],
    [-1, -0.22, 0.49, -0.21, -0.59, 0.075, -0.57], [1, 0.28, 0.38, -0.19, 0.526, 0.064, -0.63]]) {
    const foot = s.joint(root, 'leg', [x, y, z], side)
    s.tube(foot, bark, [[-side * 0.10, 0.089, 0], [(dx - x) * 0.48, -y * 0.63, (dz - z) * 0.45],
      [dx - x, dy - y, dz - z]], [0.173, 0.141, 0.012], 'hide')
    s.tube(foot, ragged, [[-side * 0.124, 0.165, 0.091], [(dx - x) * 0.42, -y * 0.39, (dz - z) * 0.45 + 0.095],
      [dx - x + side * 0.009, dy - y + 0.053, dz - z - 0.021]], [0.072, 0.078, 0.007], 'hide')
    s.tube(foot, split, [[(dx - x) * 0.39, -y * 0.55, (dz - z) * 0.41], [(dx - x) * 0.58, -y * 0.85, (dz - z) * 0.64 - 0.144],
      [(dx - x) * 0.80, dy - y, dz - z - 0.224]], [0.068, 0.064, 0.008], 'hide')
  }
  const head = s.joint(root, 'head', [0.132, 1.35, 0.164], 0, [0.04, -0.15, -0.04])
  s.socket(head, 'portrait', [0, 0.188, 0.23])
  s.ellipsoid(head, split, [0.02, 0.09, 0.10], [0.322, 0.397, 0.176], [0.09, 0, -0.15], 'hide')
  s.relief(head, ragged, [[-0.32, 0.18], [-0.249, 0.345], [-0.151, 0.42], [-0.071, 0.34], [0.072, 0.388], [0.235, 0.44],
    [0.329, 0.245], [0.268, 0.026], [0.165, -0.172], [0.063, -0.298], [-0.034, -0.196], [-0.167, -0.21], [-0.28, -0.04]],
  0.103, [0, 0.06, 0.196], undefined, 'hide')
  s.tube(head, split, [[-0.218, 0.001, 0.231], [-0.121, -0.102, 0.259], [0, -0.11, 0.266],
    [0.104, -0.076, 0.262], [0.209, -0.091, 0.232]], [0.016, 0.026, 0.034, 0.023, 0.009], 'hide')
  for (const side of sides) {
    eye(s, head, [side * 0.144, 0.145 + side * 0.036, 0.255], 0.079, light,
      { yaw: side * 0.26, tilt: side * 0.31, open: 0.59, glow: true })
    s.tube(head, grain, [[side * 0.04, 0.172, 0.263], [side * 0.15, 0.251 + side * 0.038, 0.27],
      [side * 0.263, 0.337 + side * 0.038, 0.212]], [0.025, 0.055, 0.021], 'hide')
    s.tube(head, split, [[side * 0.18, 0.071, 0.249], [side * 0.243, -0.056, 0.251],
      [side * 0.183, -0.163, 0.242]], [0.012, 0.023, 0.015], 'hide')
  }
  s.facet(head, ragged, [0.009, 0.092, 0.278], [0.067, 0.137, 0.064], [0.23, 0.08, 0.12], 'hide')
  s.socket(head, 'impact', [0.022, 0.08, 0.353])
  const crown = s.joint(root, 'crest', [0.192, 1.72, -0.163], 0, [0.04, 0.18, -0.04])
  for (const [x, y, z, w] of [[-0.42, 0.58, -0.16, 0.121], [-0.76, 0.42, 0.009, 0.104], [-0.10, 0.71, -0.16, 0.109],
    [0.26, 0.74, -0.32, 0.11], [0.47, 0.55, -0.24, 0.109], [0.65, 0.42, -0.33, 0.081]]) {
    s.tube(crown, bark, [[x * 0.15, -0.14, 0.046], [x * 0.45, y * 0.38, z * 0.11], [x * 0.78, y * 0.72, z * 0.54],
      [x, y, z]], [w, w * 0.74, w * 0.48, 0.006], 'hide')
    s.tube(crown, grain, [[x * 0.49, y * 0.45, z * 0.16 + 0.032], [x * 0.68, y * 0.69, z * 0.36 + 0.037],
      [x * 0.76 + 0.08, y * 0.89, z * 0.40]], [0.044, 0.035, 0.005], 'hide')
    plume(s, crown, fungus, [x * 0.80, y * 0.67, z * 0.46], [x + 0.086, y * 0.81, z * 0.55 + 0.067], 0.064, 'hide')
  }
  for (const side of sides) {
    const arm = s.joint(root, 'arm', [side * 0.29, 1.17, -0.10], side, [0, side * -0.06, side * -0.09])
    const lift = side === 1 ? 0.09 : -0.15
    s.tube(arm, bark, [[0, -0.02, 0], [side * 0.306, -0.20, 0], [side * 0.50, -0.34 + lift, 0.15],
      [side * 0.589, -0.215 + lift, 0.383]], [0.19, 0.165, 0.132, 0.11], 'hide')
    s.tube(arm, grain, [[side * 0.092, 0.086, 0.102], [side * 0.31, -0.112, 0.097], [side * 0.484, -0.281 + lift, 0.237],
      [side * 0.581, -0.18 + lift, 0.403]], [0.038, 0.06, 0.045, 0.018], 'hide')
    s.tube(arm, bark, [[side * 0.194, -0.15, -0.041], [side * 0.42, 0.17, -0.079], [side * 0.51, 0.444, -0.23],
      [side * 0.41, 0.58, -0.26]], [0.096, 0.095, 0.048, 0.007], 'hide')
    for (const [x, y, z] of [[0.593, 0.069, 0.493], [0.74, 0.012, 0.522], [0.78, -0.108, 0.484]]) {
      s.tube(arm, ragged, [[side * 0.573, -0.248 + lift, 0.34], [side * (x - 0.019), y - 0.14 + lift, z + 0.035],
        [side * x, y + lift, z]], [0.071, 0.051, 0.006], 'hide')
    }
    if (side > 0) s.socket(arm, 'cast', [0.697, 0.032 + lift, 0.553])
  }
  for (const [x, y, z, width] of [[-0.371, 0.57, 0.231, 0.13], [-0.306, 0.745, 0.248, 0.112], [0.260, 0.70, 0.271, 0.096],
    [0.303, 0.95, 0.19, 0.108], [0.518, 1.024, 0.061, 0.091], [-0.308, 1.32, 0.032, 0.112]]) {
    s.ellipsoid(root, fungus, [x, y, z], [width, 0.048, width * 0.77], [0.22, 0.41, x * 0.54], 'hide')
    s.ellipsoid(root, grain, [x + 0.006, y - 0.024, z + 0.022], [width * 0.88, 0.026, width * 0.70], [0.21, 0.41, x * 0.54], 'hide')
  }
}

export const heroCreatures: Readonly<Record<string, Blueprint>> = {
  BG20_HERO_283: { height: 2.49, span: 2.31, motion: 'prowl', build: buildGalewing },
  BG22_HERO_305: { height: 2.65, span: 2.35, motion: 'prowl', build: buildOnyxia },
  BG23_HERO_201: { height: 2.38, span: 2.44, motion: 'slither', build: buildOzumat },
  BG24_HERO_204: { height: 2.61, span: 2.46, motion: 'stride', build: buildEnhanceOMechano },
  TB_BaconShop_HERO_02: { height: 2.71, span: 2.40, motion: 'prowl', build: buildGalakrond },
  TB_BaconShop_HERO_11: { height: 2.73, span: 2.5, motion: 'plant', build: buildRagnaros },
  TB_BaconShop_HERO_12: { height: 2.47, span: 2.34, motion: 'prowl', build: buildRatKing },
  TB_BaconShop_HERO_18: { height: 2.31, span: 2.34, motion: 'hover', lift: 0.14, build: buildPatches },
  TB_BaconShop_HERO_23: { height: 2.61, span: 2.34, motion: 'stalk', build: buildShudderwock },
  TB_BaconShop_HERO_27: { height: 2.57, span: 2.13, motion: 'fly', lift: 0.14, build: buildSindragosa },
  TB_BaconShop_HERO_29: { height: 2.66, span: 2.48, motion: 'slither', build: buildCThun },
  TB_BaconShop_HERO_33: { height: 2.69, span: 2.45, motion: 'stride', build: buildCurator },
  TB_BaconShop_HERO_34: { height: 2.71, span: 2.48, motion: 'stride', build: buildPatchwerk },
  TB_BaconShop_HERO_35: { height: 2.73, span: 2.49, motion: 'slither', build: buildYogg },
  TB_BaconShop_HERO_38: { height: 2.65, span: 2.46, motion: 'prowl', build: buildMukla },
  TB_BaconShop_HERO_39: { height: 2.51, span: 2.48, motion: 'bound', build: buildPyramad },
  TB_BaconShop_HERO_52: { height: 2.73, span: 2.37, motion: 'prowl', build: buildDeathwing },
  TB_BaconShop_HERO_53: { height: 2.67, span: 2.30, motion: 'prowl', build: buildYsera },
  TB_BaconShop_HERO_56: { height: 2.68, span: 2.32, motion: 'prowl', build: buildAlexstrasza },
  TB_BaconShop_HERO_57: { height: 2.67, span: 2.34, motion: 'prowl', build: buildNozdormu },
  TB_BaconShop_HERO_58: { height: 2.50, span: 2.10, motion: 'fly', lift: 0.17, build: buildMalygos },
  TB_BaconShop_HERO_70: { height: 2.26, span: 2.34, motion: 'prowl', build: buildBigglesworth },
  TB_BaconShop_HERO_74: { height: 2.68, span: 2.34, motion: 'plant', build: buildOmu },
  TB_BaconShop_HERO_76: { height: 2.53, span: 2.34, motion: 'hover', lift: 0.14, build: buildAlAkir },
  TB_BaconShop_HERO_78: { height: 2.56, span: 2.34, motion: 'slither', build: buildChenvaala },
  TB_BaconShop_HERO_91: { height: 2.65, span: 2.34, motion: 'hover', build: buildZephrys },
  TB_BaconShop_HERO_92: { height: 2.69, span: 2.48, motion: 'slither', build: buildYShaarj },
  TB_BaconShop_HERO_93: { height: 2.68, span: 2.49, motion: 'slither', build: buildNZoth },
  TB_BaconShop_HERO_95: { height: 2.73, span: 2.47, motion: 'plant', build: buildGreybough },
}
