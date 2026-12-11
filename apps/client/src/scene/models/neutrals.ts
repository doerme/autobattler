import type { Group } from 'three'
import type { Blueprint, Finish, Point, Sculpt } from '../sculpt.ts'
import { figure, haft, sword } from './pirates.ts'

const sides = [-1, 1] as const
const turn = Math.PI * 2
const flat: Point = [Math.PI / 2, 0, 0]
const zero: Point = [0, 0, 0]
const brass = 0xd6a35a
const leather = 0x573b32
const iron = 0x465362
const steel = 0x9aafbb
const black = 0x302839
const ivory = 0xf8dbae

type Prop = (s: Sculpt, grip: Group) => void
type Outline = readonly (readonly [number, number])[]

function placed(s: Sculpt, parent: Group, at: Point, rotation: Point, scale: number, build: Prop): Group {
  const part = s.group(parent, at, rotation)
  part.scale.setScalar(scale)
  build(s, part)
  return part
}

function band(s: Sculpt, parent: Group, color: number, radius: number, y: number, width: number, finish: Finish = 'trim'): void {
  s.lathe(parent, color, [0, y, 0], [[radius - 0.012, -width], [radius, -width * 0.62],
    [radius, width * 0.62], [radius - 0.012, width]], undefined, finish)
}

function badge(s: Sculpt, parent: Group, kind: 'sun' | 'cross' | 'diamond' | 'heart', at: Point, size: number, color: number): void {
  const shapes = {
    sun: Array.from({ length: 16 }, (_, i) => {
      const r = i % 2 ? 0.54 : 1
      return [Math.sin(i * turn / 16) * r, Math.cos(i * turn / 16) * r] as const
    }),
    cross: [[-0.24, 1], [0.24, 1], [0.26, 0.32], [0.80, 0.31], [0.80, -0.12], [0.28, -0.15],
      [0.24, -1], [-0.24, -1], [-0.26, -0.15], [-0.80, -0.12], [-0.80, 0.31], [-0.26, 0.32]],
    diamond: [[0, 1], [0.76, 0], [0, -1], [-0.76, 0]],
    heart: [[0, -0.86], [-0.81, -0.10], [-0.91, 0.35], [-0.65, 0.70], [-0.30, 0.71], [0, 0.40],
      [0.30, 0.71], [0.65, 0.70], [0.91, 0.35], [0.81, -0.10]],
  } satisfies Record<string, Outline>
  s.relief(parent, color, shapes[kind].map(([x, y]) => [x * size, y * size]), size * 0.15, at, undefined, 'trim')
}

function gem(s: Sculpt, parent: Group, at: Point, size: number, color: number, tilt: Point = zero): void {
  s.facet(parent, color, at, [size * 0.75, size, size * 0.65], tilt, 'glow')
  s.facet(parent, color, at, [size * 0.67, size * 0.91, size * 0.80], [tilt[0], tilt[1] + 0.51, tilt[2]], 'metal')
}

function orb(color: number, ring: number, radius: number, y = 0.24): Prop {
  return (s, parent) => {
    const g = s.joint(parent, 'orbit', [0, y, 0.041])
    s.ellipsoid(g, color, zero, [radius * 0.83, radius, radius * 0.81], [0.1, 0, -0.2], 'glow')
    s.torus(g, ring, zero, radius * 1.15, radius * 0.12, [0.24, 0.3, 0.32], 'trim')
    s.torus(g, ring, zero, radius * 1.27, radius * 0.075, [0.94, -0.4, -0.32], 'trim')
    for (const side of sides) gem(s, g, [side * radius * 1.37, side * radius * 0.5, 0.017], radius * 0.22, color)
  }
}

function scroll(paper: number, wax: number, length = 0.57): Prop {
  return (s, parent) => {
    const roll = s.group(parent, [0, 0.16, 0.086], [0.12, -0.17, -0.25])
    const width = 0.202
    const rows = [[-0.56, 0, 0.03], [-0.37, 0.01, 0.088], [-0.1, -0.007, 0.045], [0.17, 0.008, 0.058],
      [0.38, -0.026, 0.086], [0.51, -0.016, 0.022]].map(([y, shift, z]) => [-1, -0.48, 0, 0.48, 1].map((u): Point =>
      [(u + shift) * width, y * length + u * u * length * 0.04, z + u * u * 0.045]))
    s.ribbon(roll, paper, rows, 'matte', 0.025)
    for (const side of sides) {
      const spindle = s.group(roll, [0, side * length * 0.51, 0.039], [0, 0, -Math.PI / 2])
      s.lathe(spindle, paper, zero, [[0, -width], [0.064, -width], [0.076, -width * 0.75], [0.066, 0],
        [0.074, width * 0.69], [0.058, width], [0, width]])
      band(s, spindle, brass, 0.072, side * width * 0.92, 0.014)
    }
    for (const y of [-0.17, -0.095, -0.025, 0.052, 0.112]) {
      const row = y * length * 1.65
      s.ribbon(roll, 0x8e614d, [[[-0.135, row, 0.099], [-0.025, row + 0.008, 0.085], [0.119 - Math.abs(y) * 0.24, row, 0.103]],
        [[-0.135, row - 0.012, 0.099], [-0.027, row - 0.005, 0.086], [0.122 - Math.abs(y) * 0.24, row - 0.014, 0.102]]], 'matte', 0.009)
    }
    s.disc(roll, wax, [0.124, -length * 0.36, 0.12], [0.056, 0.072, 0.028], flat)
    badge(s, roll, 'diamond', [0.124, -length * 0.36, 0.139], 0.032, brass)
  }
}

function book(cover: number, inlay: number, opened = false): Prop {
  return (s, parent) => {
    const volume = s.group(parent, [0, 0.12, 0.07], [opened ? -0.86 : 0.14, -0.09, -0.12])
    for (const side of sides) {
      const page = s.group(volume, [side * 0.122, 0, 0], [0, opened ? side * 0.35 : -side * 0.02, 0])
      s.bevel(page, cover, [0, 0, -0.045], [0.262, 0.39, 0.063], undefined, 'hide')
      s.bevel(page, ivory, [0.004, -0.003, 0.007], [0.226, 0.346, 0.085])
      for (const y of [-0.11, -0.057, 0, 0.057, 0.114]) s.bevel(page, 0xa87a59,
        [side * 0.015, y, 0.054], [0.145 + y * 0.17, 0.011, 0.011], [0, 0, 0.015])
      for (const y of sides) s.bevel(page, inlay, [side * 0.101, y * 0.155, 0.046],
        [0.067, 0.063, 0.041], [0, 0, y * 0.19], 'trim')
    }
    if (!opened) {
      s.bevel(volume, cover, [0, 0, 0.085], [0.52, 0.389, 0.068], undefined, 'hide')
      badge(s, volume, 'sun', [0, 0, 0.129], 0.115, inlay)
    }
    s.tube(volume, inlay, [[0, 0.17, 0.049], [0.006, -0.12, 0.051], [0.065, -0.229, 0.049]], [0.017, 0.018, 0.01], 'cloth')
  }
}

function quill(plumage: number, ink: number, length = 0.67): Prop {
  return (s, hand) => {
    const plume = s.group(hand, [0, 0.013, 0.03], [0.13, 0.10, -0.20])
    const rows = [[0, 0.048, 0.013], [0.15, 0.135, 0.040], [0.33, 0.138, 0.046], [0.49, 0.105, 0.021], [0.58, 0.009, -0.02]]
      .map(([y, w, z]): Point[] => [[y * 0.19 - w, y * length / 0.58, z], [y * 0.17, y * length / 0.58 + 0.038, z + 0.047],
        [y * 0.21 + w * 0.73, y * length / 0.58 + 0.082, z + 0.019]])
    s.ribbon(plume, plumage, rows, 'cloth', 0.025)
    s.tube(plume, brass, [[-0.033, -0.20, 0.014], [0, -0.05, 0.025], ...rows.map((row): Point => row[1])],
      [0.005, 0.027, 0.025, 0.012, 0.007], 'trim')
    for (const [i, row] of rows.slice(1, -1).entries()) for (const k of [0, 2]) {
      s.tube(plume, ink, [[row[1][0], row[1][1] + 0.02, row[1][2] + 0.012], [row[k][0] * 0.71, row[k][1] + 0.033, row[k][2] + 0.026],
        [rows[i + 2][k][0], rows[i + 2][k][1] - 0.034, rows[i + 2][k][2] + 0.011]], [0.009, 0.008, 0.003], 'cloth')
    }
  }
}

const shieldShapes = {
  kite: [[-0.25, 0.32], [0.25, 0.32], [0.28, 0.16], [0.19, -0.12], [0, -0.36], [-0.19, -0.14], [-0.28, 0.16]],
  tower: [[-0.29, 0.43], [-0.13, 0.43], [-0.13, 0.35], [0.10, 0.35], [0.10, 0.43], [0.29, 0.43],
    [0.30, -0.29], [0.18, -0.43], [-0.18, -0.43], [-0.30, -0.29]],
  buckler: Array.from({ length: 9 }, (_, i): readonly [number, number] => [0.27 * Math.sin(i * turn / 9), 0.27 * Math.cos(i * turn / 9)]),
} satisfies Record<string, Outline>

function shield(shape: keyof typeof shieldShapes, color: number, heraldry: 'sun' | 'cross' | 'diamond' | 'heart', size = 1, rim = brass): Prop {
  return (s, parent) => {
    const face = s.group(parent, [0, -0.025, 0.14], [0.14, -0.24, 0.12])
    face.scale.setScalar(size)
    const contour: Outline = shieldShapes[shape]
    const y = 0.06
    const rows = [...contour, contour[0]].map(([x, v]): Point[] => [[x, v + y, 0],
      [x * 0.97, v * 0.97 + y, 0.05], [x * 0.80, v * 0.80 + y, 0.09], [x * 0.11, v * 0.11 + y, 0.115]])
    s.relief(face, iron, contour, 0.102, [0, y, 0], undefined, 'metal')
    s.ribbon(face, color, rows, 'metal', 0.042)
    s.tube(face, rim, rows.map((row): Point => row[1]), 0.027, 'trim')
    for (const [i, [x, v]] of contour.entries()) if (i % 2 === 0) s.disc(face, rim, [x * 0.87, y + v * 0.87, 0.069],
      [0.029, 0.033, 0.042], flat, 'trim')
    badge(s, face, heraldry, [0, 0.092, 0.149], 0.138, rim)
  }
}

function hammer(headColor: number, trim: number, size = 1): Prop {
  return (s, parent) => {
    const tool = s.group(parent)
    tool.scale.setScalar(size)
    haft(s, tool, leather, -0.34, 0.58, 0.055)
    s.bevel(tool, headColor, [0, 0.48, 0.015], [0.51, 0.27, 0.28], [0, 0, -0.035], 'metal')
    for (const side of sides) {
      s.bevel(tool, trim, [side * 0.227, 0.48, 0.011], [0.097, 0.32, 0.32], [0, 0, -0.035], 'trim')
      s.relief(tool, iron, [[-0.08, -0.087], [0.08, -0.087], [0.10, 0.071], [0, 0.10], [-0.10, 0.071]],
        0.034, [side * 0.283, 0.48, 0.011], [0, side * 1.57, 0], 'metal')
    }
    badge(s, tool, 'sun', [0, 0.48, 0.169], 0.095, trim)
  }
}

function mace(shaft: number, stone: number, light: number, reach = 0.65): Prop {
  return (s, g) => {
    haft(s, g, shaft, -0.28, reach, 0.053)
    s.lathe(g, stone, [0, reach, 0], [[0, -0.20], [0.084, -0.197], [0.15, -0.115], [0.17, 0.008],
      [0.14, 0.108], [0.079, 0.168], [0, 0.18]], undefined, 'metal')
    band(s, g, brass, 0.16, reach - 0.074, 0.036)
    for (let i = 0; i < 5; i++) {
      const angle = i * turn / 5
      s.facet(g, light, [Math.sin(angle) * 0.144, reach + 0.038, Math.cos(angle) * 0.144],
        [0.054, 0.14, 0.071], [0.14, angle, 0], 'metal')
    }
  }
}

function spear(wood: number, blade: number, tassel: number, size = 1): Prop {
  return (s, parent) => {
    const g = s.group(parent)
    g.scale.setScalar(size)
    haft(s, g, wood, -0.43, 0.64, 0.041)
    const shape = [[-0.05, -0.08], [-0.14, 0.065], [-0.10, 0.23], [0.016, 0.37], [0.124, 0.14], [0.106, 0.041], [0.04, -0.08]] as const
    s.relief(g, blade, shape, 0.058, [0, 0.57, 0.012], undefined, 'metal')
    s.relief(g, steel, [[-0.015, -0.044], [-0.04, 0.065], [0.018, 0.33], [0.05, 0.084]],
      0.029, [0, 0.57, 0.043], undefined, 'metal')
    band(s, g, brass, 0.065, 0.535, 0.038)
    s.ribbon(g, tassel, [[[-0.055, 0.54, 0.031], [0.019, 0.56, 0.039], [0.058, 0.53, 0.029]],
      [[0.023, 0.37, 0.041], [0.091, 0.42, 0.051], [0.155, 0.44, 0.026]],
      [[0.143, 0.32, 0.038], [0.174, 0.35, 0.041], [0.244, 0.36, 0.013]]], 'cloth', 0.025)
  }
}

function axe(head: number, trim: number, size = 1): Prop {
  return (s, parent) => {
    const g = s.group(parent)
    g.scale.setScalar(size)
    haft(s, g, 0x895943, -0.36, 0.67, 0.055)
    s.relief(g, head, [[-0.45, 0.285], [-0.27, 0.244], [-0.10, 0.13], [0.12, 0.147], [0.16, -0.08],
      [-0.088, -0.101], [-0.28, -0.217], [-0.414, -0.26], [-0.488, -0.057]], 0.079, [0, 0.51, 0], undefined, 'metal')
    s.relief(g, steel, [[-0.45, 0.272], [-0.37, 0.207], [-0.40, -0.081], [-0.416, -0.239], [-0.479, -0.065]],
      0.032, [0, 0.51, 0.042], undefined, 'metal')
    s.bevel(g, trim, [0, 0.52, 0], [0.13, 0.246, 0.131], undefined, 'trim')
    badge(s, g, 'diamond', [-0.20, 0.51, 0.060], 0.093, trim)
  }
}

function staff(wood: number, metal: number, light: number, tip: 'crystal' | 'moon' | 'cage' | 'flame'): Prop {
  return (s, g) => {
    haft(s, g, wood, -0.41, 0.57)
    s.lathe(g, metal, [0, 0.53, 0], [[0.057, -0.112], [0.091, -0.079], [0.072, 0.018], [0.118, 0.056],
      [0.124, 0.101], [0.082, 0.112]], undefined, 'trim')
    const crest = s.joint(g, 'crest', [0, 0.65, 0.015])
    if (tip === 'moon') {
      s.relief(crest, metal, [[-0.01, -0.04], [-0.17, 0.04], [-0.20, 0.20], [-0.10, 0.35],
        [0.099, 0.38], [0.015, 0.278], [-0.05, 0.162], [0.014, 0.08], [0.14, 0.063]], 0.053, zero, undefined, 'trim')
      gem(s, crest, [0.08, 0.18, 0.017], 0.079, light, [0, 0, -0.3])
    } else if (tip === 'flame') {
      for (const side of [-1, 0, 1]) s.tube(crest, side === 0 ? light : 0xdd6640,
        [[side * 0.036, -0.009, 0], [side * 0.081, 0.108, 0.026], [side * 0.081 + 0.069, 0.212, -0.019],
          [side * 0.045 + 0.06, side === 0 ? 0.365 : 0.24, -0.035]], [0.078, 0.066, 0.043, 0.006], 'glow')
    } else {
      gem(s, crest, [0, 0.148, 0], tip === 'crystal' ? 0.19 : 0.135, light, [0.15, 0.33, -0.10])
      for (let i = 0; i < 4; i++) {
        const prong = s.group(crest, zero, [0, i * turn / 4, 0])
        s.tube(prong, metal, [[0, 0, 0.066], [0, 0.073, 0.144], [0, 0.174, 0.156],
          [0, tip === 'cage' ? 0.30 : 0.203, tip === 'cage' ? 0.024 : 0.124]], [0.035, 0.026, 0.021, 0.008], 'trim')
      }
    }
  }
}

function lantern(frame: number, light: number, size = 1): Prop {
  return (s, parent) => {
    const g = s.group(parent, [0, -0.06, 0.065], [0.08, -0.10, 0.04])
    g.scale.setScalar(size)
    s.torus(g, frame, [0, 0.009, 0], 0.077, 0.022, undefined, 'trim')
    s.lathe(g, frame, [0, -0.135, 0], [[0, -0.056], [0.121, -0.054], [0.135, -0.02], [0.116, 0.003],
      [0.072, 0.055], [0.038, 0.093], [0, 0.094]], undefined, 'trim')
    s.lathe(g, frame, [0, -0.426, 0], [[0, -0.057], [0.10, -0.049], [0.136, -0.012], [0.125, 0.022],
      [0.096, 0.037], [0, 0.037]], undefined, 'metal')
    s.ellipsoid(g, light, [0, -0.296, 0], [0.089, 0.132, 0.083], undefined, 'glow')
    for (let i = 0; i < 4; i++) {
      const post = s.group(g, zero, [0, i * turn / 4 + 0.76, 0])
      s.tube(post, frame, [[0, -0.171, 0.085], [0, -0.245, 0.112], [0, -0.373, 0.111], [0, -0.445, 0.085]],
        [0.022, 0.017, 0.017, 0.021], 'trim')
    }
  }
}

function dish(color: number, trim: number, radius: number, center: Point): Prop {
  return (s, g) => {
    s.lathe(g, color, center, [[0, -0.058], [radius * 0.46, -0.057], [radius * 0.83, -0.013], [radius, 0.041],
      [radius * 0.94, 0.063], [radius * 0.72, 0.027], [0, 0.016]], undefined, 'metal')
    s.torus(g, trim, [center[0], center[1] + 0.042, center[2]], radius * 0.969, 0.016, flat, 'trim')
  }
}

function coin(s: Sculpt, g: Group, at: Point, size = 0.097, rotation: Point = zero): void {
  s.disc(g, brass, at, [size, size * 0.985, 0.031], rotation, 'trim')
  const stamp = s.group(g, at, rotation)
  s.torus(stamp, 0xf9c964, [0, 0.018, 0], size * 0.73, 0.008, flat, 'trim')
  s.facet(stamp, 0xc97938, [0, 0.023, 0], [size * 0.40, 0.011, size * 0.46], undefined, 'metal')
}

function coinBag(s: Sculpt, hand: Group): void {
  const g = s.group(hand, [0, -0.18, 0.09], [0.12, -0.19, 0.21])
  s.lathe(g, 0x956244, zero, [[0, -0.116], [0.15, -0.102], [0.21, -0.048], [0.225, 0.054], [0.174, 0.151],
    [0.109, 0.185], [0.14, 0.223], [0.116, 0.243], [0.078, 0.208]], undefined, 'hide')
  s.torus(g, ivory, [0, 0.181, 0], 0.108, 0.017, flat)
  s.tube(g, ivory, [[0.05, 0.182, 0.094], [0.129, 0.11, 0.106], [0.084, 0.02, 0.162]], [0.016, 0.014, 0.008])
  coin(s, g, [0.066, 0.211, 0.038], 0.099, [0.37, 0.12, 0.67])
  coin(s, g, [-0.08, 0.229, 0.011], 0.084, [1.09, 0.35, -0.28])
}

function backpack(canvas: number, strap: number): Prop {
  return (s, parent) => {
    const pack = s.group(parent, [0, 0.022, -0.16], [0.16, 0.05, -0.12])
    s.bevel(pack, canvas, [0, 0, 0], [0.50, 0.56, 0.30], undefined, 'cloth')
    s.bevel(pack, strap, [0, 0.14, -0.11], [0.47, 0.26, 0.108], [0.28, 0, 0], 'hide')
    s.bevel(pack, canvas, [0, -0.13, -0.15], [0.35, 0.19, 0.115], undefined, 'cloth')
    for (const side of sides) {
      s.tube(pack, leather, [[side * 0.16, 0.22, -0.113], [side * 0.16, 0.061, -0.172],
        [side * 0.16, -0.19, -0.21]], 0.029, 'hide')
      s.bevel(pack, brass, [side * 0.158, 0.031, -0.192], [0.091, 0.082, 0.031], undefined, 'trim')
    }
  }
}

function feather(s: Sculpt, g: Group, color: number, length: number, width: number, at: Point, rotation: Point): void {
  const stem = s.group(g, at, rotation)
  const shape = [[0, 0.23, 0], [0.27, 0.87, 0.031], [0.62, 1, 0.033], [0.86, 0.57, -0.01], [1, 0.035, -0.041]]
    .map(([y, w, z]): Point[] => [[-width * w, length * y, z], [0, length * y + width * 0.1, z + 0.033],
      [width * w * 0.94, length * y + width * 0.24, z]])
  s.ribbon(stem, color, shape, 'cloth', width * 0.32)
  s.tube(stem, color, shape.map((row): Point => row[1]), [width * 0.21, width * 0.27, width * 0.19, width * 0.13, 0.003], 'cloth')
}

function leaf(s: Sculpt, g: Group, color: number, vein: number, size: number, at: Point, rotation: Point): void {
  const petal = s.group(g, at, rotation)
  s.ribbon(petal, color, [[[0, 0, 0], [0.013, 0.018 * size, 0.013], [0.027 * size, 0, 0]],
    [[-0.27 * size, 0.29 * size, 0], [0.038 * size, 0.28 * size, 0.095 * size], [0.28 * size, 0.34 * size, 0.014]],
    [[-0.17 * size, 0.63 * size, -0.024], [0.081 * size, 0.63 * size, 0.13 * size], [0.30 * size, 0.61 * size, 0.012]],
    [[0.087 * size, size * 0.93, -0.035], [0.13 * size, size, 0.03], [0.18 * size, size * 0.91, -0.024]]], 'hide', 0.035)
  s.tube(petal, vein, [[0.013, 0.026, 0.020], [0.04 * size, 0.34 * size, 0.12 * size],
    [0.09 * size, 0.66 * size, 0.16 * size], [0.13 * size, 0.99 * size, 0.047]], [0.017, 0.021, 0.014, 0.004], 'hide')
}

function bird(s: Sculpt, root: Group, featherColor: number, breast: number, beak: number, flying: boolean): void {
  s.ellipsoid(root, featherColor, [0, 0.26, -0.03], [0.16, 0.20, 0.22], [0.51, 0, 0], 'hide')
  s.ellipsoid(root, breast, [0, 0.26, 0.106], [0.128, 0.153, 0.118], [0.22, 0, 0], 'hide')
  const head = s.joint(root, 'head', [0, 0.42, 0.078], 0, [-0.15, 0.18, -0.07])
  s.ellipsoid(head, featherColor, [0, 0.036, 0], [0.146, 0.142, 0.139], undefined, 'hide')
  s.tube(head, beak, [[0, 0.026, 0.091], [0, 0.005, 0.202], [0.01, -0.037, 0.249]], [0.071, 0.047, 0.004], 'hide')
  for (const side of sides) {
    s.ellipsoid(head, ivory, [side * 0.102, 0.064, 0.099], [0.045, 0.047, 0.034], [0, side * 0.57, 0])
    s.ellipsoid(head, black, [side * 0.121, 0.064, 0.125], [0.020, 0.027, 0.016], [0, side * 0.57, 0])
    const wing = s.joint(root, 'wing', [side * 0.107, 0.315, -0.042], side, [0.16, side * (flying ? -0.19 : -1.04), 0])
    s.ellipsoid(wing, featherColor, [side * 0.093, -0.015, 0], flying ? [0.207, 0.074, 0.13] : [0.11, 0.11, 0.105],
      [0, 0, side * 0.15], 'hide')
    for (const [i, length] of [0.35, 0.32, 0.29, 0.24, 0.20].entries()) feather(s, wing, i % 2 ? breast : featherColor,
      length * (flying ? 1.03 : 0.73), 0.036, [side * (0.22 - i * 0.039), -0.024 - i * 0.014, -0.03],
      [-0.78, 0, -side * (1.26 - i * 0.24)])
    s.tube(root, beak, [[side * 0.066, 0.161, 0.018], [side * 0.078, 0.039, 0.073], [side * 0.082, 0.028, 0.149]],
      [0.021, 0.021, 0.008], 'hide')
  }
  const tail = s.joint(root, 'tail', [0, 0.183, -0.17])
  for (const i of [-1, 0, 1]) feather(s, tail, i ? featherColor : breast, 0.31, 0.051,
    [i * 0.047, 0, 0], [-1.98, 0, -i * 0.12])
}

function perchedBird(color: number, breast: number, size: number, rotation = 0): Prop {
  return (s, parent) => {
    s.tube(parent, 0x9f7952, [[-0.24, 0.014, 0], [0, 0.02, 0.06], [0.249, 0.035, 0.03]], [0.04, 0.035, 0.019], 'hide')
    placed(s, parent, [0, 0.034, 0.065], [0, rotation, 0], size,
      (mesh, perch) => bird(mesh, perch, color, breast, brass, false))
  }
}

function hatchling(s: Sculpt, parent: Group, color: number, membrane: number): void {
  s.ellipsoid(parent, color, [0, 0.17, -0.03], [0.156, 0.181, 0.20], [0.48, 0, 0], 'hide')
  const head = s.joint(parent, 'head', [0.01, 0.35, 0.145], 0, [-0.09, -0.24, 0.09])
  s.ellipsoid(head, color, zero, [0.159, 0.142, 0.151], undefined, 'hide')
  s.ellipsoid(head, membrane, [0, -0.063, 0.116], [0.122, 0.079, 0.115], undefined, 'hide')
  for (const side of sides) {
    s.tube(head, ivory, [[side * 0.093, 0.071, -0.028], [side * 0.098, 0.153, -0.068], [side * 0.14, 0.192, -0.103]],
      [0.035, 0.022, 0.004], 'hide')
    s.ellipsoid(head, 0xffd37a, [side * 0.096, 0.027, 0.116], [0.043, 0.043, 0.035], [0, side * 0.48, 0], 'glow')
    s.ellipsoid(head, black, [side * 0.103, 0.027, 0.147], [0.015, 0.029, 0.014], [0, side * 0.41, 0])
    const wing = s.joint(parent, 'wing', [side * 0.098, 0.198, -0.051], side, [0.28, -side * 0.14, 0])
    s.ribbon(wing, membrane, [[[0, 0, 0], [side * 0.104, 0.082, -0.022], [side * 0.285, 0.242, -0.094]],
      [[0, 0.005, -0.058], [side * 0.113, 0.025, -0.109], [side * 0.248, 0.08, -0.154]],
      [[side * -0.015, -0.061, -0.099], [side * 0.083, -0.064, -0.183], [side * 0.152, -0.135, -0.23]]], 'hide', 0.023)
    s.tube(wing, color, [[0, 0, 0], [side * 0.118, 0.095, -0.031], [side * 0.286, 0.238, -0.092]], [0.038, 0.032, 0.004], 'hide')
  }
  const tail = s.joint(parent, 'tail', [0, 0.109, -0.149], -1)
  s.tube(tail, color, [[0, 0, 0], [-0.092, 0.014, -0.18], [-0.019, 0.051, -0.33], [0.062, 0.09, -0.35]],
    [0.066, 0.049, 0.025, 0.006], 'hide')
}

function candle(s: Sculpt, g: Group, at: Point, size: number, wax: number, glow: number): void {
  const stand = s.group(g, at, [0.08, 0, 0.1])
  stand.scale.setScalar(size)
  s.lathe(stand, wax, zero, [[0, -0.063], [0.061, -0.065], [0.073, -0.042], [0.066, 0.126],
    [0.054, 0.146], [0.030, 0.122], [0, 0.121]])
  s.tube(stand, wax, [[0.051, 0.127, 0.036], [0.066, 0.072, 0.030], [0.064, 0.007, 0.026]], [0.022, 0.021, 0.009])
  s.tube(stand, black, [[0, 0.104, 0], [0.012, 0.186, 0]], 0.011)
  s.tube(stand, glow, [[0.011, 0.162, 0], [0.011, 0.224, 0.014], [0.019, 0.27, 0], [0.047, 0.305, -0.01]],
    [0.015, 0.040, 0.025, 0.003], 'glow')
}

function burrowCharge(s: Sculpt, g: Group): void {
  const bundle = s.group(g, [0, 0.083, 0.068], [0.2, -0.2, -0.41])
  for (const [i, [x, z]] of [[0, 0.073], [-0.10, -0.044], [0.11, -0.046]].entries()) {
    s.lathe(bundle, i === 1 ? 0x9b4637 : 0xce593e, [x, i * 0.024, z], [[0, -0.23], [0.083, -0.224], [0.094, -0.18],
      [0.093, 0.18], [0.080, 0.232], [0, 0.232]], undefined, 'hide')
    s.tube(bundle, ivory, [[x, 0.199 + i * 0.024, z], [x + 0.029, 0.318, z + 0.032], [0.03, 0.405, 0.059]], 0.015)
  }
  for (const y of [-0.104, 0.099]) s.torus(bundle, iron, [0, y, -0.009], 0.18, 0.029, flat, 'trim')
  gem(s, bundle, [0.034, 0.423, 0.056], 0.052, 0xffa64a)
}

function trophy(body: number, rim: number): Prop {
  return (s, g) => {
    const cup = s.group(g, [0, 0.08, 0.072], [0.11, 0, -0.12])
    s.lathe(cup, body, zero, [[0, -0.11], [0.132, -0.11], [0.151, -0.079], [0.112, -0.054], [0.047, -0.038],
      [0.042, 0.061], [0.099, 0.096], [0.159, 0.171], [0.185, 0.277], [0.184, 0.327], [0.150, 0.331],
      [0.148, 0.269], [0.102, 0.171], [0, 0.142]], undefined, 'metal')
    band(s, cup, rim, 0.186, 0.305, 0.035)
    band(s, cup, rim, 0.152, -0.082, 0.020)
    for (const side of sides) s.tube(cup, rim, [[side * 0.171, 0.291, 0], [side * 0.267, 0.248, 0.011],
      [side * 0.249, 0.161, 0.016], [side * 0.130, 0.125, 0.009]], [0.032, 0.027, 0.023, 0.022], 'trim')
    badge(s, cup, 'sun', [0, 0.209, 0.167], 0.083, rim)
  }
}

const mantidQueen: Blueprint = {
  height: 1.92, span: 1.99, motion: 'prowl',
  build(s) {
    const { root } = s
    const shell = 0x625c39
    const amber = 0xdaa455
    const carapace = 0x939851
    s.ellipsoid(root, shell, [0, 0.61, -0.365], [0.365, 0.285, 0.52], [0.37, 0, 0], 'hide')
    for (const [i, z] of [-0.11, -0.30, -0.48, -0.63].entries()) {
      s.ellipsoid(root, i % 2 ? 0x817f46 : carapace, [0, 0.66 - i * 0.039, z],
        [0.36 - i * 0.041, 0.253 - i * 0.034, 0.17], [0.27, 0, 0], 'hide')
    }
    s.ellipsoid(root, shell, [0, 0.93, 0.009], [0.263, 0.45, 0.222], [0.42, 0, -0.05], 'hide')
    for (const side of sides) {
      for (const [i, z] of [-0.45, -0.15].entries()) {
        const leg = s.joint(root, 'leg', [side * 0.20, 0.613, z], side)
        const knee: Point = [side * (0.43 + i * 0.048), 0.079, -0.13 + i * 0.18]
        s.tube(leg, carapace, [zero, [side * 0.222, 0.16, 0.025], knee,
          [side * (0.57 + i * 0.14), -0.49, -0.18 + i * 0.36], [side * (0.64 + i * 0.15), -0.58, 0.02 + i * 0.30]],
        [0.105, 0.091, 0.076, 0.039, 0.009], 'hide')
        s.ellipsoid(leg, amber, knee, [0.086, 0.081, 0.094], undefined, 'trim')
      }
      const outer = s.joint(root, 'wing', [side * 0.16, 1.067, -0.11], side, [0.3, 0, -side * 0.15])
      for (const [i, size] of [0.81, 0.63].entries()) leaf(s, outer, i ? 0x8d6743 : 0xb1844d, amber, size,
        [side * i * 0.12, -i * 0.12, -0.032 - i * 0.11], [-1.36, side * 0.36, -side * (0.45 + i * 0.57)])
      const claw = s.joint(root, 'arm', [side * 0.20, 1.167, 0.117], side, [-0.06, 0, side * 0.14])
      s.tube(claw, shell, [zero, [side * 0.21, -0.26, 0.12], [side * 0.43, -0.13, 0.23],
        [side * 0.52, 0.06, 0.29]], [0.117, 0.092, 0.084, 0.061], 'hide')
      const scythe = s.group(claw, [side * 0.51, 0.047, 0.29], [0.22, side * 0.12, side * 0.16])
      s.relief(scythe, amber, [[0, -0.12], [side * 0.17, 0.08], [side * 0.137, 0.26], [-side * 0.02, 0.46],
        [-side * 0.19, 0.54], [-side * 0.098, 0.38], [-side * 0.081, 0.27], [-side * 0.14, 0.197],
        [-side * 0.076, 0.159], [-side * 0.119, 0.073], [-side * 0.034, 0.012]], 0.087, zero, undefined, 'trim')
    }
    const head = s.joint(root, 'head', [0, 1.408, 0.197], 0, [-0.1, 0.06, -0.1])
    s.ellipsoid(head, carapace, [0, 0.015, 0], [0.234, 0.194, 0.203], undefined, 'hide')
    for (const side of sides) {
      const mandible = s.joint(head, 'jaw', [side * 0.13, -0.089, 0.04], side)
      s.tube(mandible, ivory, [zero, [side * 0.083, -0.137, 0.15], [side * 0.047, -0.190, 0.24],
        [-side * 0.076, -0.147, 0.275]], [0.081, 0.067, 0.049, 0.006], 'hide')
      s.ellipsoid(head, 0x343b31, [side * 0.142, 0.031, 0.124], [0.101, 0.109, 0.083], [0, side * 0.56, 0], 'hide')
      s.ellipsoid(head, 0xf39a43, [side * 0.168, 0.049, 0.185], [0.081, 0.078, 0.036], [0, side * 0.61, -side * 0.16], 'glow')
      s.tube(head, amber, [[side * 0.156, 0.12, 0.041], [side * 0.280, 0.269, 0.041], [side * 0.316, 0.496, -0.011],
        [side * 0.269, 0.562, -0.062]], [0.039, 0.031, 0.022, 0.006], 'trim')
    }
    s.relief(head, amber, [[-0.12, -0.06], [-0.105, 0.112], [0, 0.29], [0.105, 0.110], [0.12, -0.06], [0, -0.11]],
      0.048, [0, 0.122, 0.138], [0.22, 0, 0], 'trim')
    gem(s, head, [0, 0.249, 0.223], 0.062, 0xffb84f)
  },
}

const orgozoa: Blueprint = {
  height: 1.84, span: 1.87, lift: 0.13, motion: 'hover',
  build(s) {
    const { root } = s
    const skin = 0x5677a3
    const crest = 0x5caeb7
    const shine = 0x96eac8
    const center: Point = [0, 1.24, 0]
    s.lathe(root, skin, center, [[0, -0.24], [0.239, -0.20], [0.48, -0.114], [0.643, 0.024], [0.637, 0.12], [0.534, 0.249],
      [0.36, 0.394], [0.19, 0.506], [0, 0.55]], undefined, 'hide')
    band(s, root, crest, 0.650, 1.284, 0.027)
    s.ellipsoid(root, 0x694f8d, [0, 1.24, -0.04], [0.408, 0.355, 0.394], [0.11, 0, 0], 'hide')
    for (let i = 0; i < 8; i++) {
      const angle = i * turn / 8
      const ridge = s.group(root, center, [0, angle, 0])
      s.tube(ridge, crest, [[0, 0.44, 0.15], [0, 0.34, 0.325], [0.025, 0.171, 0.54],
        [-0.018, 0.07, 0.649], [0, -0.041, 0.598]], [0.023, 0.042, 0.041, 0.036, 0.009], 'hide')
      const feeler = s.joint(ridge, 'tail', [0, -0.11, 0.455], i % 2 ? 1 : -1, [0.07 * (i % 3), 0, 0])
      const offset = (i % 3) * 0.13
      s.tube(feeler, i % 2 ? skin : 0x9774a7, [zero, [-0.081, -0.27, 0.10], [-0.077, -0.61, 0.221],
        [0.027, -0.85 - offset, 0.125], [0.068, -0.99 - offset, 0.017]], [0.106, 0.091, 0.064, 0.035, 0.005], 'hide')
      for (const [x, y, z, r] of [[-0.055, -0.19, 0.164, 0.044], [-0.083, -0.36, 0.219, 0.037],
        [-0.079, -0.54, 0.275, 0.028]] as const) s.ellipsoid(feeler, shine, [x, y, z], [r, r * 0.92, 0.017], undefined, 'glow')
    }
    const head = s.joint(root, 'head', [0, 1.225, 0.418], 0, [0.12, -0.11, 0])
    s.ellipsoid(head, crest, [0, 0, 0.028], [0.23, 0.195, 0.151], undefined, 'hide')
    for (const side of sides) {
      s.ellipsoid(head, shine, [side * 0.102, 0.021, 0.153], [0.057, 0.067, 0.029], [0, side * 0.36, -side * 0.10], 'glow')
      s.tube(head, skin, [[side * 0.112, -0.043, 0.087], [side * 0.244, -0.139, 0.126], [side * 0.241, -0.27, 0.184]],
        [0.068, 0.047, 0.009], 'hide')
    }
    for (const [x, y, z, size] of [[-0.30, 0.51, 0.169, 0.121], [0.019, 0.56, 0.354, 0.153], [0.27, 0.40, 0.243, 0.112]]) {
      const egg = s.joint(root, 'orbit', [x, y, z], Math.sign(x), [0.16, 0, x])
      s.ellipsoid(egg, 0x6678b3, zero, [size, size * 1.33, size], undefined, 'hide')
      s.torus(egg, shine, [0, -size * 0.29, 0], size * 0.98, 0.014, flat, 'glow')
      gem(s, egg, [0, 0.033, size * 0.88], size * 0.39, shine)
    }
    s.socket(head, 'cast', [0, -0.08, 0.24])
  },
}

function cliffRock(s: Sculpt, parent: Group, at: Point, size: Point, palette: readonly [number, number, number], tilt: Point): void {
  const g = s.group(parent, at, tilt)
  const [w, h, d] = size
  const angles = [0, 0.68, 1.45, 2.38, 3.14, 4.12, 4.83, 5.69, turn]
  const rows = [[-0.54, 0.08, 0.01], [-0.54, 0.61, 0.04], [-0.35, 0.99, 0.03], [0.21, 0.95, -0.04],
    [0.49, 0.62, 0.08], [0.50, 0.02, 0.15]].map(([height, r, dx], row) => angles.map((angle, i): Point => {
    const ridge = r * (i % 2 ? 0.93 : 1)
    return [w * (dx + ridge * Math.sin(angle) * 0.5), h * (height + (row % 2 ? Math.cos(angle * 2) * 0.058 : 0)),
      d * (ridge * Math.cos(angle) * 0.52 + row * 0.007)]
  }))
  s.ribbon(g, palette[0], rows, 'matte', 0.024)
  s.ribbon(g, palette[1], rows.slice(2, 4).map((row, i) => row.map(([x, y, z]): Point =>
    [x * 1.04, y * 0.94 - h * (i ? 0.06 : 0.01), z * 1.045])), 'matte', 0.015)
  s.ribbon(g, palette[2], rows.slice(-2).map(row => row.map(([x, y, z]): Point => [x * 0.88, y + h * 0.02, z * 0.90])), 'matte', 0.017)
}

const realities: Blueprint = {
  height: 1.97, span: 1.91, lift: 0.12, motion: 'hover',
  build(s) {
    const { root } = s
    const light = 0x8be7ed
    const purple = 0x6a62aa
    const teal = 0x36908f
    const strata = [purple, 0x504879, 0x9a76c0] as const
    const ring = s.joint(root, 'orbit', [0, 0.98, -0.026], -1, [0.43, 0.0, -0.36])
    s.torus(ring, 0x82a0bf, zero, 0.60, 0.036, undefined, 'trim')
    s.torus(ring, 0x758fbd, zero, 0.64, 0.016, [0.15, 0.13, 0.07], 'trim')
    gem(s, root, [0, 0.98, 0.02], 0.29, 0x93e6f2, [0.27, 0.4, 0.17])
    for (const [i, at] of [[-0.38, 0.66, -0.023], [-0.17, 0.43, 0.11], [0.24, 0.57, 0.07], [0.27, 0.26, -0.029],
      [-0.06, 0.11, 0.03], [0.34, 1.22, -0.06], [-0.37, 1.16, -0.04]].entries()) {
      const shard = s.joint(root, 'orbit', [at[0], at[1], at[2]], i % 2 ? -1 : 1)
      const size = 0.26 + (i % 3) * 0.083
      cliffRock(s, shard, zero, [size, size * 1.17, size * 0.88], strata, [0.11 + i * 0.12, i * 0.73, i * 0.34])
      gem(s, shard, [0.019, 0.02, size * 0.42], size * 0.24, light)
    }
    const head = s.joint(root, 'head', [0, 1.60, 0.012], 0, [0.04, -0.22, 0.09])
    s.facet(head, teal, [0, 0.004, -0.023], [0.235, 0.281, 0.194], [0.07, 0.38, -0.1], 'metal')
    s.relief(head, 0xc7a1db, [[-0.19, 0.05], [-0.12, 0.17], [0, 0.22], [0.13, 0.18], [0.19, 0.037],
      [0.13, -0.021], [0, -0.18], [-0.121, -0.015]], 0.069, [0, 0.018, 0.129], undefined, 'trim')
    for (const side of sides) {
      const arm = s.joint(root, 'arm', [side * 0.36, 1.18, 0.013], side, [0.27, 0, side * 0.16])
      s.tube(arm, teal, [zero, [side * 0.16, -0.17, 0.02], [side * 0.15, -0.26, 0.19]], [0.075, 0.063, 0.047], 'glow')
      cliffRock(s, arm, [side * 0.21, -0.21, 0.14], [0.32, 0.44, 0.29], strata, [0.56, side * 0.17, side * 0.23])
      s.relief(head, black, [[-0.067, 0.026], [0.069, 0.007], [0.06, -0.023], [-0.047, -0.019]],
        0.026, [side * 0.094, 0.057, 0.184], [0, side * 0.16, -side * 0.14])
      s.tube(head, light, [[side * 0.047, 0.054, 0.203], [side * 0.103, 0.056, 0.208], [side * 0.146, 0.064, 0.192]],
        [0.011, 0.016, 0.008], 'glow')
    }
  },
}

const earth: Blueprint = {
  height: 1.59, span: 1.86, motion: 'bound',
  build(s) {
    const { root } = s
    const shale = [0x807158, 0x544d46, 0x84925f] as const
    const armStone = [0x967a59, 0x58453b, 0x9a9761] as const
    cliffRock(s, root, [0, 0.80, 0], [0.97, 0.87, 0.66], shale, [-0.17, 0.24, -0.19])
    cliffRock(s, root, [-0.14, 0.97, -0.18], [0.63, 0.64, 0.53], shale, [0.31, 0.52, 0.32])
    for (const side of sides) {
      const leg = s.joint(root, 'leg', [side * 0.226, 0.48, 0.07], side)
      cliffRock(s, leg, [side * 0.06, -0.211, side * 0.078], [0.40, 0.51, 0.51], armStone, [0.20, side * 0.6, side * 0.25])
      const arm = s.joint(root, 'arm', [side * 0.36, 1.01 + side * 0.10, 0.012], side, [0.15, side * 0.03, side * 0.46])
      s.ellipsoid(arm, shale[1], [side * 0.08, -0.13, 0], [0.16, 0.21, 0.151])
      cliffRock(s, arm, [side * 0.12, -0.27, 0.078], [0.49, 0.58, 0.43], armStone, [0.22, side * 0.46, 0.21])
      for (const [i, x] of [-0.125, 0.052, 0.178].entries()) cliffRock(s, arm, [side * x, -0.43 - i * 0.015, 0.239],
        [0.155, 0.175, 0.14], shale, [0.04 * i, side * 0.15, i * 0.25])
    }
    const head = s.joint(root, 'head', [0.038, 1.24, 0.204], 0, [0.16, -0.1, -0.17])
    cliffRock(s, head, zero, [0.49, 0.45, 0.40], shale, [0.12, 0.13, 0.12])
    s.tube(head, black, [[-0.143, -0.077, 0.164], [-0.032, -0.097, 0.204], [0.096, -0.071, 0.169]], 0.021)
    for (const side of sides) gem(s, head, [side * 0.097, 0.049, 0.179], 0.053, 0xf2c37a, [0.11, side * 0.27, side * 0.99])
    const seam = [[-0.31, 0.94, 0.22], [-0.16, 0.86, 0.31], [0.038, 0.92, 0.34], [0.15, 0.77, 0.31], [0.27, 0.75, 0.25]] as const
    s.tube(root, black, seam, [0.022, 0.026, 0.033, 0.023, 0.004])
    gem(s, root, [0.034, 0.851, 0.359], 0.108, 0xf6ac59, [0.08, 0.32, -0.39])
    s.relief(root, brass, [[-0.095, 0.053], [-0.02, 0.12], [0.085, 0.079], [0.093, -0.031],
      [0.013, -0.107], [-0.08, -0.055]], 0.033, [0.03, 0.837, 0.327], [0.06, 0, -0.12], 'trim')
    for (const [x, y, z] of [[-0.27, 0.81, -0.23], [0.22, 0.64, -0.27], [0.31, 1.04, -0.136]] as const) {
      leaf(s, root, shale[2], 0xb0a978, 0.29, [x, y, z], [0.82 + x, x, -x * 3.5])
    }
  },
}

const arch: Outline = [[-0.153, -0.204], [-0.153, 0.058], [-0.131, 0.159], [-0.084, 0.212],
  [0, 0.245], [0.084, 0.212], [0.131, 0.159], [0.153, 0.058], [0.153, -0.204]]

function stoneArch(s: Sculpt, g: Group, size: number, light: number): void {
  s.relief(g, 0x393841, arch.map(([x, y]) => [x * size, y * size]), 0.045, zero)
  const stones = [...arch.slice(0, 9)].map(([x, y]): Point => [x * size * 1.17, y * size * 1.09, 0.049])
  s.tube(g, 0xaf8e74, stones, 0.029 * size, 'trim')
  for (const x of [-0.064, 0, 0.064]) s.bevel(g, 0x746258, [x * size, -0.026 * size, 0.036], [0.024 * size, 0.32 * size, 0.038])
  if (light) s.ellipsoid(g, light, [0, 0.068 * size, 0.037], [0.067 * size, 0.084 * size, 0.024], undefined, 'glow')
}

function tower(s: Sculpt, g: Group, at: Point, radius: number, height: number, metal: number): void {
  const column = s.group(g, at)
  s.lathe(column, 0x876c5b, zero, [[0, -0.046], [radius, -0.045], [radius * 0.94, 0.094], [radius * 0.81, height * 0.70],
    [radius * 1.03, height * 0.83], [radius * 1.09, height * 0.946], [radius * 0.85, height * 0.95], [0, height * 0.92]])
  band(s, column, metal, radius * 1.064, height * 0.86, 0.028)
  for (let i = 0; i < 6; i++) {
    const a = i * turn / 6
    s.bevel(column, i % 2 ? 0x9c8170 : 0xae8e77, [Math.sin(a) * radius * 0.83, height * 1.01, Math.cos(a) * radius * 0.83],
      [radius * 0.62, 0.128, radius * 0.46], [0, a, 0])
  }
  placed(s, column, [0, height * 0.57, radius * 0.89], zero, radius * 2.8, (mesh, wall) => stoneArch(mesh, wall, 1, 0))
}

const walkingFort: Blueprint = {
  height: 2.10, span: 2.05, motion: 'stride',
  build(s) {
    const { root } = s
    const granite = 0x866b60
    const trim = 0xaf8765
    for (const side of sides) for (const z of [-0.34, 0.29]) {
      const leg = s.joint(root, 'leg', [side * 0.41, 0.63, z], side, [z * 0.34, 0, side * 0.17])
      s.bevel(leg, 0x594b48, [side * 0.09, -0.193, 0.066], [0.27, 0.40, 0.28], [0.13, 0, side * 0.17])
      s.bevel(leg, granite, [side * 0.16, -0.413, 0.104], [0.38, 0.23, 0.36], [-0.03, side * 0.14, 0])
      s.bevel(leg, trim, [side * 0.16, -0.34, 0.271], [0.30, 0.085, 0.054], undefined, 'trim')
      s.bevel(leg, 0x4b4545, [side * 0.17, -0.50, 0.124], [0.39, 0.088, 0.41])
    }
    s.bevel(root, 0x665955, [0, 0.60, -0.02], [1.20, 0.24, 0.94])
    s.bevel(root, granite, [0, 0.94, -0.022], [1.19, 0.58, 0.91])
    s.bevel(root, 0xa38773, [0, 1.225, -0.024], [1.24, 0.115, 1.0])
    for (const side of sides) {
      for (const z of [-0.36, 0.32]) tower(s, root, [side * 0.48, 0.77, z], 0.207, z < 0 ? 0.86 : 0.75, trim)
      const battlement = s.group(root, [side * 0.54, 1.274, -0.06], [0, side * Math.PI / 2, 0])
      for (const x of [-0.24, 0, 0.24]) s.bevel(battlement, 0xae917e, [x, 0.042, 0], [0.134, 0.182, 0.17])
      for (const y of [0.76, 0.96, 1.12]) for (const x of [-0.34, -0.14, 0.11, 0.35]) {
        s.bevel(root, x < 0 ? 0x8d7569 : 0xa08576, [x + 0.045 * Math.sin(y * 14), y, side * 0.447], [0.184, 0.105, 0.050])
      }
    }
    const gate = s.joint(root, 'jaw', [0, 0.825, 0.505], 0, [0.09, 0, 0])
    stoneArch(s, gate, 1.31, 0xff8c4f)
    s.bevel(gate, 0x54392f, [0, -0.236, 0.053], [0.53, 0.103, 0.19], [0.06, 0, 0])
    for (const x of [-0.19, -0.091, 0.015, 0.123, 0.206]) s.bevel(gate, 0x98704e, [x, -0.231, 0.142], [0.075, 0.08, 0.029])
    const keep = s.joint(root, 'head', [0, 1.34, -0.19], 0, [0, -0.10, 0])
    tower(s, keep, zero, 0.26, 0.508, trim)
    s.bevel(keep, 0x5b4a46, [0, 0.03, 0], [0.49, 0.151, 0.51])
    const flag = s.joint(keep, 'crest', [0, 0.47, 0.001], 1)
    s.tube(flag, brass, [[0, -0.03, 0], [0, 0.43, 0]], [0.031, 0.025], 'trim')
    s.ribbon(flag, 0xa44843, [[[0, 0.382, 0], [0.164, 0.369, 0.053], [0.33, 0.413, 0.013]],
      [[0, 0.231, 0], [0.14, 0.266, 0.057], [0.253, 0.269, 0.021]], [[0, 0.17, 0], [0.178, 0.179, 0.061], [0.37, 0.147, -0.011]]], 'cloth', 0.032)
    badge(s, flag, 'diamond', [0.113, 0.273, 0.061], 0.067, brass)
  },
}

const goldenMonkey: Blueprint = {
  height: 1.65, span: 1.69, motion: 'bound',
  build(s) {
    const { root } = s
    const gold = 0xd9a345
    const light = 0xf7cc78
    const bronze = 0x9a5f38
    s.ellipsoid(root, gold, [0, 0.69, 0], [0.326, 0.377, 0.253], [0.28, 0, 0], 'metal')
    s.ellipsoid(root, light, [0, 0.681, 0.195], [0.25, 0.287, 0.128], [-0.09, 0, 0], 'trim')
    const tail = s.joint(root, 'tail', [0, 0.446, -0.202], 1, [0.16, 0, -0.1])
    s.tube(tail, gold, [zero, [-0.199, -0.10, -0.189], [-0.511, 0.035, -0.294], [-0.65, 0.289, -0.251],
      [-0.55, 0.55, -0.151], [-0.35, 0.591, -0.063], [-0.279, 0.48, 0.049]], [0.079, 0.073, 0.071, 0.061, 0.054, 0.041, 0.025], 'trim')
    const head = s.joint(root, 'head', [0.019, 1.102, 0.11], 0, [-0.12, 0.09, -0.13])
    s.ellipsoid(head, gold, [0, 0.04, 0], [0.278, 0.270, 0.254], undefined, 'trim')
    s.ellipsoid(head, bronze, [0, -0.043, 0.21], [0.227, 0.191, 0.106], undefined, 'metal')
    const jaw = s.joint(head, 'jaw', [0, -0.112, 0.205])
    s.ellipsoid(jaw, light, [0, -0.015, 0.032], [0.163, 0.093, 0.104], undefined, 'trim')
    s.ellipsoid(head, light, [0, -0.057, 0.289], [0.096, 0.061, 0.072], undefined, 'metal')
    s.tube(jaw, bronze, [[-0.101, 0.006, 0.106], [0, -0.026, 0.136], [0.102, 0.015, 0.105]], [0.012, 0.016, 0.004], 'metal')
    for (const side of sides) {
      s.ellipsoid(head, light, [side * 0.271, -0.019, 0.015], [0.098, 0.121, 0.070], [0, side * 0.24, side * 0.19], 'trim')
      s.ellipsoid(head, bronze, [side * 0.303, -0.017, 0.070], [0.059, 0.073, 0.021], [0, side * 0.32, 0], 'metal')
      s.tube(head, light, [[side * 0.043, 0.141, 0.229], [side * 0.121, 0.151, 0.231],
        [side * 0.197, 0.078, 0.192]], [0.037, 0.045, 0.018], 'trim')
      s.ellipsoid(head, black, [side * 0.095, 0.060, 0.275], [0.053, 0.062, 0.032], [0, side * 0.27, 0], 'metal')
      s.ellipsoid(head, 0xe7ffbf, [side * 0.095, 0.067, 0.302], [0.029, 0.035, 0.014], undefined, 'glow')
      const arm = s.joint(root, 'arm', [side * 0.247, 0.851, -0.02], side, [0, 0, side * -0.10])
      const end: Point = [side * (side === 1 ? 0.41 : 0.173), side === 1 ? -0.14 : -0.51, side === 1 ? 0.24 : 0.167]
      s.tube(arm, gold, [zero, [side * 0.207, -0.241, 0.039], end], [0.138, 0.105, 0.085], 'metal')
      s.ellipsoid(arm, light, end, [0.108, 0.114, 0.095], [0, 0, side * 0.32], 'trim')
      const leg = s.joint(root, 'leg', [side * 0.19, 0.484, -0.054], side, [0, side * 0.14, side * 0.24])
      s.tube(leg, gold, [zero, [side * 0.139, -0.20, 0.12], [side * 0.09, -0.38, 0.073]], [0.145, 0.136, 0.086], 'metal')
      s.ellipsoid(leg, light, [side * 0.091, -0.405, 0.17], [0.12, 0.071, 0.166], undefined, 'trim')
      for (let i = -1; i <= 1; i++) s.ellipsoid(leg, light, [side * 0.09 + i * 0.056, -0.411, 0.278 - Math.abs(i) * 0.014],
        [0.037, 0.048, 0.063], undefined, 'trim')
    }
    badge(s, root, 'sun', [0, 0.704, 0.328], 0.104, bronze)
    gem(s, head, [0, 0.223, 0.189], 0.054, 0x4dbea5)
  },
}

function teaService(pot: boolean): Blueprint {
  return {
    height: pot ? 1.61 : 1.32, span: pot ? 1.88 : 1.52, motion: pot ? 'stride' : 'bound',
    build(s) {
      const { root } = s
      const glaze = pot ? 0x6a8ead : 0xc2778f
      const bright = pot ? 0xd5e4cc : 0xf6c696
      const rim = pot ? 0xd6a457 : 0xb98045
      const width = pot ? 0.53 : 0.40
      const vessel = s.joint(root, 'head', [0, 0.67, 0], 0, pot ? [0.07, -0.11, -0.065] : [-0.07, 0.1, 0.18])
      const outline = pot ? [[0, -0.31], [0.61, -0.30], [0.86, -0.24], [0.98, -0.11], [1, 0.09], [0.92, 0.28],
        [0.71, 0.423], [0.43, 0.46], [0.40, 0.35], [0, 0.33]] : [[0, -0.36], [0.55, -0.36], [0.66, -0.30],
        [0.83, -0.11], [0.94, 0.04], [1, 0.26], [1, 0.33], [0.90, 0.35], [0.86, 0.27], [0.79, 0.107], [0.57, -0.26], [0, -0.29]]
      s.lathe(vessel, glaze, zero, outline.map(([r, h]) => [r * width, h]), undefined, 'metal')
      band(s, vessel, rim, width * (pot ? 0.94 : 1.018), pot ? 0.253 : 0.301, 0.034)
      band(s, vessel, rim, width * (pot ? 0.85 : 0.704), pot ? -0.246 : -0.297, 0.024)
      s.tube(vessel, bright, [[-width * 0.87, 0.20, -0.005], [-width - 0.21, 0.28, 0.034], [-width - 0.29, 0.14, 0.052],
        [-width - 0.19, -0.065, 0.05], [-width * 0.82, -0.16, 0.018]], [0.076, 0.071, 0.069, 0.065, 0.070], 'trim')
      if (pot) {
        const spout = s.group(vessel, [0.33, -0.040, 0.113], [0.13, -0.19, -1.14])
        s.lathe(spout, glaze, zero, [[0, -0.094], [0.182, -0.065], [0.162, 0.094], [0.126, 0.213], [0.108, 0.385],
          [0.105, 0.467], [0.132, 0.506], [0.095, 0.522], [0.077, 0.441], [0.060, 0.387], [0, 0.365]], undefined, 'metal')
        band(s, spout, rim, 0.117, 0.489, 0.024)
        const lid = s.joint(vessel, 'crest', [0, 0.432, 0], 1)
        s.lathe(lid, bright, zero, [[0.30, -0.022], [0.325, 0.022], [0.282, 0.064], [0.21, 0.126], [0.103, 0.164], [0, 0.167]], undefined, 'metal')
        s.ellipsoid(lid, rim, [0, 0.193, 0], [0.11, 0.076, 0.105], undefined, 'trim')
        gem(s, lid, [0.001, 0.301, 0.01], 0.086, 0x70d6bd)
      } else {
        s.ellipsoid(vessel, 0x64382c, [0, 0.221, 0], [width * 0.86, 0.025, width * 0.86], undefined, 'hide')
        s.torus(vessel, 0xbc855a, [0.043, 0.247, -0.042], width * 0.54, 0.014, [1.60, 0, -0.04], 'metal')
        const steam = s.joint(vessel, 'crest', [0, 0.271, -0.016], -1)
        s.tube(steam, 0xf7cfac, [[0.022, 0, 0], [-0.056, 0.143, 0.008], [-0.011, 0.255, -0.021],
          [0.108, 0.329, -0.06], [0.11, 0.48, -0.104]], [0.021, 0.048, 0.055, 0.042, 0.004], 'glow')
        s.tube(steam, 0xe4a99c, [[-0.095, 0.016, 0.059], [-0.158, 0.125, 0.081], [-0.124, 0.235, 0.075]], [0.014, 0.025, 0.004], 'glow')
      }
      for (const side of sides) {
        const foot = s.joint(root, 'leg', [side * 0.19, 0.357, 0.044], side, [0, side * 0.22, side * 0.24])
        s.tube(foot, rim, [zero, [side * 0.046, -0.13, 0.025], [side * 0.078, -0.229, 0.092]], [0.083, 0.066, 0.061], 'trim')
        s.ellipsoid(foot, bright, [side * 0.079, -0.242, 0.134], [0.102, 0.066, 0.147], [0.11, side * 0.18, 0], 'metal')
        s.ellipsoid(vessel, black, [side * width * 0.45, 0.072, width * 0.909], [0.082, 0.082, 0.038], [0, side * 0.32, -side * 0.11])
        s.ellipsoid(vessel, bright, [side * width * 0.46, 0.076, width * 0.909 + 0.034], [0.047, 0.048, 0.016], undefined, 'glow')
        s.ellipsoid(vessel, black, [side * width * 0.46 + 0.005, 0.077, width * 0.909 + 0.051], [0.019, 0.026, 0.008])
      }
      s.tube(vessel, rim, [[-0.095, -0.076, width * 0.98], [0, -0.122, width * 1.045],
        [0.095, -0.076, width * 0.97]], [0.016, 0.025, 0.016], 'trim')
      badge(s, vessel, pot ? 'sun' : 'heart', [0, -0.227, width * 0.88], 0.062, bright)
    },
  }
}

const epicEgg: Blueprint = {
  height: 1.48, span: 1.60, motion: 'bound',
  build(s) {
    const { root } = s
    const shell = s.joint(root, 'head', [0, 0.75, -0.048], 0, [-0.11, -0.15, -0.17])
    const base = s.group(shell)
    base.scale.z = 0.91
    const color = 0xa27a65
    s.lathe(base, color, zero, [[0, -0.60], [0.26, -0.57], [0.42, -0.47], [0.52, -0.29], [0.552, -0.078],
      [0.508, 0.095], [0.414, 0.157], [0, 0.175]], undefined, 'hide')
    for (const side of sides) {
      const foot = s.joint(root, 'leg', [side * 0.25, 0.26, 0.08], side, [0.15, side * 0.21, side * 0.21])
      s.ellipsoid(foot, 0x6a5c4b, [side * 0.044, -0.071, 0.053], [0.13, 0.139, 0.141], undefined, 'hide')
      for (const dx of [-0.06, 0, 0.063]) s.tube(foot, ivory, [[dx, -0.112, 0.125], [dx, -0.153, 0.22],
        [dx * 1.18, -0.192, 0.242]], [0.032, 0.022, 0.004], 'hide')
    }
    const lid = s.joint(shell, 'crest', [0.064, 0.296, -0.16], 1, [0.17, -0.07, -0.14])
    s.lathe(lid, 0xc3a188, zero, [[0, -0.07], [0.23, -0.054], [0.38, -0.061], [0.36, 0.045], [0.253, 0.20],
      [0.14, 0.29], [0, 0.327]], undefined, 'hide')
    for (let i = 0; i < 10; i++) {
      const segment = s.group(base, [0, 0, 0], [0, i * turn / 10, 0])
      s.relief(segment, i % 2 ? 0xbe9981 : ivory, [[-0.113, -0.018], [-0.151, 0.053], [-0.081, 0.146],
        [0.006, 0.056], [0.077, 0.162], [0.135, 0.038], [0.145, -0.033]], 0.043, [0, 0.09, 0.455], [0.40, 0, 0], 'hide')
      s.ellipsoid(segment, i % 2 ? 0x816756 : 0x724d4b, [0.061, -0.27 + (i % 3) * 0.073, 0.486],
        [0.053, 0.087, 0.015], [0.19, 0.1, 0.31])
      s.disc(segment, brass, [0, -0.383, 0.473], [0.038, 0.044, 0.020], flat, 'trim')
    }
    const hatch = s.group(shell, [0, 0.087, 0.13], [0.09, 0.17, -0.11])
    hatch.scale.setScalar(0.85)
    hatchling(s, hatch, 0x8d7e53, 0xba7652)
    s.torus(base, 0xad7440, [0, -0.404, 0], 0.438, 0.024, flat, 'trim')
  },
}

const ectoplasm: Blueprint = {
  height: 1.43, span: 1.79, motion: 'slither',
  build(s) {
    const { root } = s
    const ooze = 0x784f9a
    const bright = 0xad83bb
    s.lathe(root, 0x493455, [0, 0.11, -0.059], [[0, -0.057], [0.39, -0.055], [0.57, 0.02], [0.59, 0.12],
      [0.51, 0.23], [0.399, 0.38], [0.19, 0.54], [0, 0.55]], undefined, 'hide')
    const head = s.joint(root, 'head', [0.025, 0.81, 0.108], 0, [0.13, -0.13, 0.18])
    s.ellipsoid(head, ooze, [0, -0.09, -0.04], [0.395, 0.43, 0.30], [0.19, 0, -0.28], 'hide')
    s.tube(head, bright, [[-0.24, 0.114, 0.122], [-0.113, 0.266, 0.148], [0.103, 0.297, 0.097],
      [0.295, 0.223, -0.018]], [0.089, 0.108, 0.070, 0.018], 'hide')
    const maw = s.joint(head, 'jaw', [0.038, -0.211, 0.225])
    s.ellipsoid(head, black, [0.052, -0.125, 0.230], [0.219, 0.17, 0.087])
    s.ellipsoid(maw, bright, [0.006, -0.053, 0.078], [0.181, 0.092, 0.107], undefined, 'hide')
    for (const [x, scale] of [[-0.16, 0.07], [-0.067, 0.105], [0.057, 0.091], [0.15, 0.06]]) {
      s.disc(head, ivory, [x + 0.04, 0.012, 0.302 - 0.12 * Math.abs(x)], [0.036, 0.004, scale], [-0.2, 0, -x], 'hide')
    }
    for (const side of sides) {
      s.ellipsoid(head, 0x9ff3b0, [side * 0.138, 0.101 + side * 0.024, 0.249], [0.075, 0.039, 0.037], [0, side * 0.31, -side * 0.27], 'glow')
      const arm = s.joint(root, 'arm', [side * 0.293, 0.44, -0.04], side, [0.19, side * 0.17, side * 0.23])
      s.tube(arm, ooze, [zero, [side * 0.23, -0.21, 0.19], [side * 0.39, -0.09, 0.33], [side * 0.50, 0.05, 0.31]],
        [0.155, 0.121, 0.070, 0.007], 'hide')
      for (const offset of [0, 0.11, 0.22]) s.ellipsoid(arm, bright, [side * (0.18 + offset), -0.069 + offset * 0.30, 0.193],
        [0.063, 0.061, 0.079], [0.08, 0, side * 0.28], 'hide')
    }
    band(s, root, 0x815d98, 0.575, 0.152, 0.019)
    for (const [x, y, z] of [[-0.21, 0.81, -0.39], [0.36, 0.46, -0.24], [-0.49, 0.32, 0.26]] as const) {
      const drop = s.joint(root, 'orbit', [x, y, z], Math.sign(x))
      s.ellipsoid(drop, 0xb37aca, zero, [0.074, 0.113, 0.074], [0.12, 0.03, -0.16], 'hide')
    }
  },
}

function oldGod(god: 'cthun' | 'yshaarj' | 'nzoth'): Blueprint {
  const eye = god === 'cthun'
  const sha = god === 'yshaarj'
  return {
    height: eye ? 1.58 : 1.57, span: eye ? 1.58 : 1.91, motion: eye ? 'plant' : sha ? 'prowl' : 'hover', lift: !eye && !sha ? 0.12 : undefined,
    build(s) {
      const { root } = s
      if (eye) {
        const flesh = 0x9b646a
        const ridge = 0xce9c6d
        s.ellipsoid(root, 0x69464f, [0, 0.234, -0.05], [0.44, 0.226, 0.42], [0.19, 0, -0.11], 'hide')
        const stalk = s.joint(root, 'tail', [0, 0.27, 0])
        s.tube(stalk, flesh, [zero, [-0.181, 0.24, -0.055], [-0.108, 0.62, -0.096], [0.19, 0.90, -0.01],
          [0.223, 1.15, 0.069], [0.105, 1.28, 0.08]], [0.227, 0.181, 0.151, 0.157, 0.116, 0.027], 'hide')
        const head = s.joint(stalk, 'head', [0.10, 0.83, 0.08], 0, [0.06, -0.1, -0.25])
        s.ellipsoid(head, flesh, [0, 0.04, 0.015], [0.29, 0.246, 0.19], undefined, 'hide')
        s.ellipsoid(head, 0xe6ad55, [0, 0.06, 0.168], [0.213, 0.159, 0.107], undefined, 'glow')
        s.ellipsoid(head, 0xc45842, [0, 0.06, 0.247], [0.126, 0.124, 0.062], undefined, 'glow')
        s.ellipsoid(head, black, [0.012, 0.059, 0.308], [0.038, 0.103, 0.014], [0, 0, -0.16])
        s.ellipsoid(head, ivory, [-0.059, 0.116, 0.293], [0.03, 0.024, 0.015], undefined, 'glow')
        for (const side of sides) s.tube(head, ridge, [[-0.229, 0.046, 0.204], [-0.151, 0.057 + side * 0.123, 0.227],
          [0.021, 0.061 + side * 0.172, 0.237], [0.173, 0.052 + side * 0.112, 0.214], [0.24, 0.038, 0.209]],
        [0.016, 0.037, 0.039, 0.025, 0.01], 'trim')
        for (const [x, y, z] of [[-0.144, 0.17, 0.124], [-0.148, 0.41, 0.06], [0.055, 0.60, 0.09]] as const) {
          s.torus(stalk, 0xaa7959, [x, y, z], 0.057, 0.015, [0.09, x * 1.3, -0.18], 'trim')
        }
        return
      }
      const skin = sha ? 0x57516c : 0x825d8a
      const belly = sha ? 0x382e45 : 0xa479a1
      const light = sha ? 0xffffb5 : 0x76eadc
      const horn = sha ? 0xb2a49a : 0x747599
      s.ellipsoid(root, belly, [0, 0.63, -0.021], sha ? [0.43, 0.49, 0.355] : [0.365, 0.33, 0.30], [-0.12, 0, -0.12], 'hide')
      for (let i = 0; i < (sha ? 6 : 8); i++) {
        const a = i * turn / (sha ? 6 : 8)
        const limb = s.joint(root, sha ? 'leg' : 'tail', [0.216 * Math.sin(a), 0.43 + (i % 2) * 0.12, 0.24 * Math.cos(a)],
          Math.sign(Math.sin(a + 0.01)), [0, a, 0])
        s.tube(limb, skin, [zero, [0.088, sha ? 0.02 : -0.069, 0.20], [0.15, sha ? -0.32 : -0.26, 0.393],
          [0.099, sha ? -0.407 : -0.16, 0.57], [-0.029, sha ? -0.428 : 0.016, 0.61]], [0.144, 0.126, 0.091, 0.056, 0.008], 'hide')
        if (!sha) for (const [x, y, z, r] of [[0.103, 0.034, 0.251, 0.044], [0.142, -0.153, 0.399, 0.035], [0.12, -0.116, 0.508, 0.026]]) {
          s.torus(limb, 0xbc84a6, [x, y, z], r, 0.015, [-1.06, 0.05, 0.09], i % 3 ? 'hide' : 'trim')
        }
      }
      const head = s.joint(root, 'head', [0, sha ? 0.99 : 0.91, 0.115], 0, [0.15, 0.05, -0.13])
      s.ellipsoid(head, skin, [0, 0.064, 0.015], [0.36, 0.28, 0.265], [0.11, 0, 0], 'hide')
      s.ellipsoid(head, black, [0, -0.04, 0.234], [0.247, 0.159, 0.097])
      const jaw = s.joint(head, 'jaw', [0, -0.146, 0.17])
      s.ellipsoid(jaw, skin, [0, -0.041, 0.093], [0.232, 0.103, 0.131], undefined, 'hide')
      for (const side of sides) {
        s.tube(head, horn, [[side * 0.245, 0.141, 0.027], [side * 0.36, 0.263, -0.048], [side * 0.41, 0.43, -0.14],
          [side * 0.317, 0.51, -0.19]], [0.109, 0.082, 0.052, 0.006], 'trim')
        s.tube(jaw, ivory, [[side * 0.141, -0.04, 0.189], [side * 0.138, 0.069, 0.213],
          [side * 0.091, 0.118, 0.189]], [0.045, 0.028, 0.003], 'hide')
        s.ellipsoid(head, light, [side * 0.176, 0.087, 0.239], [0.087, 0.041, 0.036], [0.08, side * 0.39, -side * 0.32], 'glow')
      }
      for (const [x, y, size] of (sha ? [[0, 0.192, 0.079], [-0.088, 0.13, 0.041], [0.088, 0.13, 0.041]] : [[0, 0.142, 0.070]])) {
        s.ellipsoid(head, light, [x, y, 0.258], [size * 0.72, size, 0.032], undefined, 'glow')
        s.ellipsoid(head, black, [x, y, 0.288], [size * 0.22, size * 0.69, 0.009])
      }
      if (sha) for (const [i, x] of [-0.17, -0.08, 0.015, 0.102, 0.172].entries()) {
        s.disc(head, ivory, [x, -0.027, 0.324 - Math.abs(x) * 0.31], [0.038, 0.004, 0.111 - (i % 2) * 0.028], [0.25, 0, -x * 2], 'hide')
      }
    },
  }
}

function tree(botani: boolean): Blueprint {
  return {
    height: botani ? 1.88 : 1.69, span: botani ? 1.78 : 1.82, motion: botani ? 'stride' : 'plant',
    build(s) {
      const { root } = s
      const wood = botani ? 0x78624b : 0x8c6446
      const bark = botani ? 0x4f4f3d : 0x65523d
      const green = botani ? 0x49845d : 0x6e8f42
      const sprout = botani ? 0x99cc89 : 0xb5b565
      const base = s.group(root, [0.01, 0.34, -0.044], [0.04, 0, botani ? 0.15 : -0.12])
      base.scale.z = botani ? 0.70 : 0.95
      s.lathe(base, wood, zero, [[0, -0.121], [0.249, -0.122], [0.267, 0.026], [botani ? 0.15 : 0.295, 0.28],
        [botani ? 0.288 : 0.387, 0.556], [0.24, 0.763], [0.12, 0.83], [0, 0.85]], undefined, 'hide')
      for (let i = 0; i < 6; i++) {
        const ridge = s.group(base, zero, [0, i * turn / 6, 0])
        s.tube(ridge, bark, [[-0.073, -0.071, 0.21], [0, 0.186, botani ? 0.181 : 0.285],
          [-0.009, 0.44, botani ? 0.243 : 0.36], [0.04, 0.58, botani ? 0.277 : 0.375],
          [0.072, 0.723, 0.23]], [0.031, 0.033, 0.044, 0.029, 0.005], 'hide')
      }
      for (const side of sides) {
        const leg = s.joint(root, 'leg', [side * 0.174, 0.365, -0.052], side, [0, side * 0.17, side * 0.16])
        s.tube(leg, wood, [zero, [side * 0.13, -0.16, -0.024], [side * 0.172, -0.31, 0.082]],
          [0.134, 0.105, 0.069], 'hide')
        for (const [i, x] of [-0.067, 0.02, 0.11].entries()) s.tube(leg, bark, [[side * 0.123, -0.29, 0.072],
          [side * (0.192 + x), -0.324, 0.103], [side * (0.225 + x), -0.33, 0.20 + i * 0.045]], [0.05, 0.038, 0.005], 'hide')
        const arm = s.joint(root, 'arm', [side * (botani ? 0.235 : 0.34), 0.89, 0.003], side, [0.23, 0, side * 0.23])
        s.tube(arm, wood, [zero, [side * 0.153, -0.109, 0.034], [side * 0.34, -0.183, 0.148],
          [side * 0.439, botani ? 0.079 : -0.207, 0.276]], [0.134, 0.108, 0.075, 0.020], 'hide')
        s.tube(arm, bark, [[side * 0.235, -0.154, 0.075], [side * 0.34, 0.04, 0.102], [side * 0.373, 0.224, 0.101]],
          [0.067, 0.045, 0.005], 'hide')
        leaf(s, arm, green, sprout, 0.43, [side * 0.25, -0.14, 0.039], [0.39, side * 0.37, -side * 0.84])
        leaf(s, arm, sprout, green, 0.29, [side * 0.30, -0.09, 0.088], [-0.57, side * 0.46, -side * 1.10])
      }
      const head = s.joint(root, 'head', [0, botani ? 1.20 : 1.04, 0.11], 0, [0.14, -0.12, 0.11])
      s.ellipsoid(head, bark, [0, 0.101, 0], [0.231, 0.261, 0.18], [0.09, 0, 0], 'hide')
      for (const side of sides) {
        s.ellipsoid(head, 0xbbef81, [side * 0.101, 0.083, 0.164], [0.053, 0.040, 0.027], [0, side * 0.22, -side * 0.26], 'glow')
        s.tube(head, wood, [[side * 0.047, 0.12, 0.164], [side * 0.112, 0.137, 0.187], [side * 0.194, 0.115, 0.137]],
          [0.025, 0.038, 0.01], 'hide')
      }
      const crest = s.joint(head, 'crest', [0, botani ? 0.208 : 0.252, -0.008])
      for (let i = 0; i < 6; i++) leaf(s, crest, i % 2 ? green : sprout, botani ? 0x8ca56b : 0x8d994d,
        (botani ? 0.58 : 0.39) - i * 0.029, [0.041 * Math.cos(i), 0, 0.043 * Math.sin(i)], [0.14, i * turn / 6, -0.48 - i * 0.051])
      gem(s, head, [0, -0.07, 0.178], 0.066, botani ? 0xa0f0bd : 0xf4bd74)
      s.torus(head, 0xad8e58, [0, -0.068, 0.167], 0.075, 0.018, [0.24, 0, -0.16], 'trim')
    },
  }
}

function cannon(s: Sculpt, parent: Group, shell: number, light: number): void {
  const bore = s.group(parent, zero, [Math.PI / 2, 0, 0])
  s.lathe(bore, shell, zero, [[0, -0.28], [0.23, -0.28], [0.251, -0.21], [0.217, 0.1], [0.183, 0.34],
    [0.232, 0.42], [0.228, 0.53], [0.164, 0.55], [0.151, 0.48], [0.151, 0.16], [0, 0.15]], undefined, 'metal')
  for (const [r, y] of [[0.252, -0.21], [0.234, 0.404], [0.235, 0.503]]) band(s, bore, brass, r, y, 0.028)
  s.ellipsoid(bore, light, [0, 0.19, 0], [0.137, 0.054, 0.137], undefined, 'glow')
}

const replicator: Blueprint = {
  height: 1.64, span: 1.82, motion: 'roll',
  build(s) {
    const { root } = s
    const copper = 0xb47453
    const paint = 0x727851
    s.bevel(root, iron, [0, 0.298, 0.004], [1.04, 0.30, 0.85], undefined, 'metal')
    for (const side of sides) {
      const tread = s.group(root, [side * 0.475, 0.29, 0], [0, 0, -side * 0.04])
      s.bevel(tread, black, zero, [0.247, 0.38, 0.87])
      for (const z of [-0.26, 0.017, 0.285]) {
        const wheel = s.joint(tread, 'wheel', [side * 0.041, 0, z], side)
        const axle: Point = [0, 0, side * Math.PI / 2]
        s.disc(wheel, iron, zero, [0.166, 0.171, 0.246], axle, 'metal')
        s.disc(wheel, copper, [side * 0.127, 0, 0], [0.101, 0.113, 0.041], axle, 'trim')
        for (const a of [0.35, 2.38, 4.41]) s.facet(wheel, steel, [side * 0.148, 0.076 * Math.cos(a), 0.076 * Math.sin(a)],
          [0.019, 0.023, 0.023], undefined, 'metal')
      }
      for (const z of [-0.31, -0.15, 0, 0.15, 0.31]) s.bevel(tread, iron, [0, 0.19, z], [0.282, 0.063, 0.096], undefined, 'metal')
    }
    const chamber = s.joint(root, 'head', [0.03, 0.78, -0.044], 0, [-0.16, -0.14, -0.06])
    s.bevel(chamber, paint, [0, -0.165, 0], [0.73, 0.45, 0.69], undefined, 'metal')
    cannon(s, s.group(chamber, [0, 0.075, 0.118]), copper, 0x81efd1)
    s.socket(chamber, 'cast', [0, 0.075, 0.67])
    for (const side of sides) {
      s.tube(chamber, copper, [[side * 0.22, -0.21, 0.25], [side * 0.352, 0.038, 0.199],
        [side * 0.341, 0.197, 0.02], [side * 0.176, 0.282, -0.16]], [0.054, 0.063, 0.055, 0.043], 'trim')
      const echo = s.joint(chamber, 'orbit', [side * 0.365, 0.40 + side * 0.12, -0.10 + side * 0.083], side, [0.17, 0, side * 0.25])
      s.bevel(echo, 0x448c87, zero, [0.242, 0.211, 0.181], undefined, 'metal')
      gem(s, echo, [0, 0, 0.10], 0.076, 0x7effd1)
      s.torus(echo, 0x80daaf, [0, 0, 0.088], 0.122, 0.018, [0.21, 0, 0], 'glow')
    }
  },
}

function bow(wood: number, metal: number, fletching: number, size = 1): Prop {
  return (s, hand) => {
    const g = s.group(hand, [0.028, 0.032, 0.067], [0.12, -0.20, -0.16])
    g.scale.setScalar(size)
    const limb = [[0.26, -0.53, -0.065], [0.09, -0.43, 0], [-0.026, -0.23, 0.043], [0.017, 0, 0.051],
      [-0.058, 0.26, 0.054], [0.02, 0.48, 0.022], [0.215, 0.59, -0.02]] as const
    s.tube(g, wood, limb, [0.018, 0.044, 0.053, 0.051, 0.054, 0.043, 0.012], 'hide')
    s.tube(g, metal, limb.map(([x, y, z]): Point => [x + 0.018, y, z + 0.024]), [0.014, 0.026, 0.024, 0.019, 0.026, 0.029, 0.013], 'trim')
    s.tube(g, ivory, [limb[0], [0.335, 0, -0.04]], 0.009)
    s.tube(g, ivory, [[0.335, 0, -0.04], limb[limb.length - 1]], 0.009)
    s.tube(g, wood, [[0.36, -0.018, -0.039], [-0.34, 0.055, 0.09]], 0.018)
    s.relief(g, metal, [[-0.12, 0], [0.043, 0.054], [0.025, -0.045]], 0.031, [-0.31, 0.059, 0.09], undefined, 'trim')
    s.relief(g, fletching, [[-0.08, 0.01], [0.101, 0.068], [0.066, 0.002], [0.099, -0.042], [-0.08, -0.01]],
      0.029, [0.29, -0.005, -0.014], [0.12, 0.18, -0.11], 'cloth')
  }
}

function quiver(color: number, fletching: number): Prop {
  return (s, root) => {
    const g = s.group(root, [0.072, 0, -0.095], [0.15, 0.09, -0.41])
    s.lathe(g, color, zero, [[0, -0.38], [0.091, -0.379], [0.118, -0.30], [0.118, 0.102], [0.14, 0.24],
      [0.132, 0.269], [0.103, 0.27], [0.091, 0.123]], undefined, 'hide')
    band(s, g, brass, 0.14, 0.225, 0.024)
    for (const [i, x] of [-0.071, 0.013, 0.076].entries()) {
      const y = 0.45 + i * 0.048
      s.tube(g, leather, [[x * 0.70, -0.014, i * 0.035 - 0.036], [x, y + 0.088, i * 0.048 - 0.041]], 0.012)
      feather(s, g, fletching, 0.146, 0.029, [x, y - 0.038, i * 0.045 - 0.032], [0.07, i * 0.52, -x * 1.9])
    }
  }
}

function standard(cloth: number, inlay: number, symbol: 'sun' | 'cross' | 'diamond' | 'heart'): Prop {
  return (s, parent) => {
    const g = s.group(parent, [0, 0, 0.02], [0.01, -0.11, -0.3])
    haft(s, g, leather, -0.39, 0.89, 0.046)
    const pennant = s.joint(g, 'crest', [0, 0.73, 0], 1)
    s.tube(pennant, inlay, [[-0.367, 0.032, 0], [0.363, 0.025, 0]], [0.037, 0.038], 'trim')
    const rows = [[[0, 0, 0], [0.166, 0.027, 0.045], [0.324, 0.01, 0.031]], [[0, -0.199, 0],
      [0.172, -0.174, 0.066], [0.322, -0.19, 0.027]], [[0, -0.43, 0.016], [0.19, -0.36, 0.069], [0.326, -0.30, 0.007]]] as const
    for (const side of sides) s.ribbon(pennant, cloth, rows.map(row => row.map(([x, y, z]): Point => [side * x, y, z])), 'cloth', 0.037)
    badge(s, pennant, symbol, [0, -0.16, 0.082], 0.139, inlay)
    for (const side of sides) s.tube(pennant, inlay, [[side * 0.321, 0.01, 0.032], [side * 0.316, -0.175, 0.04],
      [side * 0.326, -0.30, 0.018]], [0.017, 0.013, 0.011], 'trim')
  }
}

function compass(s: Sculpt, parent: Group): void {
  const g = s.group(parent, [0, 0.119, 0.105], [0.37, 0.2, -0.20])
  s.lathe(g, brass, zero, [[0, -0.052], [0.151, -0.047], [0.178, -0.019], [0.186, 0.036], [0.170, 0.066],
    [0.138, 0.064], [0.136, 0.027], [0, 0.026]], flat, 'trim')
  s.disc(g, 0x365d63, [0, 0, 0.044], [0.151, 0.146, 0.039], flat, 'metal')
  s.torus(g, ivory, [0, 0, 0.069], 0.131, 0.011, undefined, 'metal')
  for (const side of sides) {
    s.relief(g, side > 0 ? 0xde6446 : ivory, [[0, 0], [0.026, side * 0.055], [0, side * 0.13], [-0.026, side * 0.054]],
      0.024, [0, 0, 0.077], [0, 0, 0.37], 'metal')
    s.bevel(g, brass, [side * 0.1, 0, 0.070], [0.039, 0.012, 0.014], undefined, 'trim')
  }
  s.disc(g, brass, [0, 0, 0.103], [0.029, 0.032, 0.025], flat, 'trim')
  s.torus(g, brass, [0, 0.198, 0.01], 0.057, 0.018, undefined, 'trim')
}

function fish(s: Sculpt, g: Group, color: number, finColor: number): void {
  s.ellipsoid(g, color, [-0.02, 0.07, 0.019], [0.245, 0.14, 0.081], [0.05, 0, -0.14], 'metal')
  s.ellipsoid(g, 0xc6cfae, [0.006, 0.032, 0.041], [0.194, 0.075, 0.064], [0, 0, -0.10], 'hide')
  s.relief(g, finColor, [[0, 0], [0.119, 0.15], [0.263, 0.106], [0.225, 0.013],
    [0.274, -0.105], [0.153, -0.135], [0.016, -0.03]], 0.047, [0.158, 0.02, 0.006], undefined, 'hide')
  s.relief(g, finColor, [[-0.14, -0.02], [-0.083, 0.11], [0.022, 0.155], [0.092, 0.058], [0.158, -0.025]],
    0.037, [0.024, 0.138, 0.003], [0.12, 0, -0.10], 'hide')
  s.ellipsoid(g, ivory, [-0.173, 0.109, 0.08], [0.039, 0.043, 0.024], undefined, 'hide')
  s.ellipsoid(g, black, [-0.172, 0.111, 0.098], [0.018, 0.021, 0.012])
  for (const side of sides) s.tube(g, 0x35545b, [[-0.115, 0.141, side * 0.07], [-0.096, 0.085, side * 0.094],
    [-0.11, 0.026, side * 0.083]], [0.008, 0.013, 0.005], 'hide')
}

function catchOfDay(s: Sculpt, g: Group): void {
  const catchLine = s.group(g, [0, -0.19, 0.126], [0.30, -0.141, 0.87])
  fish(s, catchLine, 0x6ca5b1, 0xdf9661)
  const small = s.group(catchLine, [0.077, -0.13, 0.06], [0.12, -0.13, -0.45])
  small.scale.setScalar(0.66)
  fish(s, small, 0x7fac7d, 0xb8c77e)
  s.tube(g, ivory, [[0.018, -0.27, 0.10], [-0.081, -0.08, 0.091], [0, 0.03, 0.045]], 0.026)
  s.torus(g, brass, [0.013, 0.036, 0.042], 0.064, 0.015, undefined, 'trim')
}

function skillet(s: Sculpt, g: Group): void {
  const pan = s.group(g, [0, 0.14, 0.104], [0.118, -0.08, -0.24])
  haft(s, pan, iron, -0.20, 0.42, 0.041)
  s.lathe(pan, iron, [0, 0.38, 0.004], [[0, -0.056], [0.168, -0.056], [0.249, -0.021], [0.279, 0.04],
    [0.272, 0.059], [0.242, 0.056], [0.219, 0.013], [0, 0.004]], flat, 'metal')
  s.torus(pan, 0xbc8871, [0, 0.38, 0.051], 0.266, 0.016, undefined, 'trim')
  s.ellipsoid(pan, 0xf1c68b, [0.032, 0.36, 0.046], [0.148, 0.117, 0.023], [0, 0, 0.38])
  s.ellipsoid(pan, 0xf9a94d, [0.038, 0.365, 0.067], [0.061, 0.061, 0.043], [0.025, 0, 0.21], 'glow')
}

function teaCup(s: Sculpt, g: Group): void {
  dish(0xb65e6e, brass, 0.244, [0, 0.044, 0.104])(s, g)
  s.lathe(g, 0xe1b29b, [0, 0.14, 0.10], [[0, -0.061], [0.09, -0.06], [0.133, -0.01],
    [0.171, 0.106], [0.164, 0.123], [0.146, 0.12], [0.121, 0.007], [0, 0.004]], undefined, 'metal')
  s.torus(g, brass, [0, 0.251, 0.10], 0.164, 0.012, flat, 'trim')
  s.torus(g, brass, [0.173, 0.177, 0.1], 0.068, 0.018, undefined, 'trim')
  s.ellipsoid(g, 0x60393b, [0, 0.228, 0.10], [0.147, 0.011, 0.147], undefined, 'hide')
}

function parasol(s: Sculpt, g: Group): void {
  const canopy = s.group(g, [0.045, 0.024, 0], [-0.03, 0.07, -0.37])
  haft(s, canopy, 0x633d42, -0.2, 0.89, 0.035)
  const hood = s.joint(canopy, 'crest', [0, 0.91, -0.006])
  for (let i = 0; i < 7; i++) {
    const rib = s.group(hood, zero, [0, i * turn / 7, 0])
    s.ribbon(rib, i % 2 ? 0x783144 : 0x9c4a5b, [[[-0.025, 0.148, 0.026], [0, 0.175, 0.012], [0.025, 0.148, 0.03]],
      [[-0.14, 0.106, 0.277], [0, 0.141, 0.325], [0.14, 0.106, 0.277]],
      [[-0.211, -0.049, 0.429], [0, -0.007, 0.475], [0.211, -0.049, 0.429]]], 'cloth', 0.026)
    s.tube(rib, brass, [[0, 0.17, 0.019], [0.02, 0.143, 0.26], [0.02, 0.039, 0.425], [0.002, -0.013, 0.482]],
      [0.019, 0.014, 0.014, 0.006], 'trim')
  }
  s.facet(hood, brass, [0, 0.239, 0], [0.078, 0.092, 0.079], undefined, 'trim')
}

function pottedPlant(s: Sculpt, g: Group): void {
  const pot = s.group(g, [0, 0.12, 0.084], [0.03, -0.13, -0.11])
  s.lathe(pot, 0xb5734e, zero, [[0, -0.079], [0.141, -0.081], [0.158, -0.048], [0.205, 0.178], [0.221, 0.215],
    [0.221, 0.248], [0.185, 0.248], [0.175, 0.188], [0.133, -0.022], [0, -0.038]])
  s.lathe(pot, 0x584736, zero, [[0.185, 0.173], [0.174, 0.191], [0.117, 0.203], [0, 0.192]])
  band(s, pot, 0xd8a369, 0.223, 0.213, 0.02)
  const shoot = s.joint(pot, 'crest', [0, 0.20, 0])
  s.tube(shoot, 0x769550, [zero, [0.038, 0.177, 0.017], [-0.003, 0.34, 0.052]], [0.034, 0.026, 0.012], 'hide')
  for (let i = 0; i < 5; i++) leaf(s, shoot, i % 2 ? 0xa1b95a : 0x5d944c, 0xb5c16d, 0.30 - i * 0.027,
    [0.01, 0.13 + (i % 3) * 0.045, 0.019], [0.2, i * turn / 5, i % 2 ? 0.96 : -0.7])
  gem(s, shoot, [0.014, 0.364, 0.055], 0.065, 0xe9a0a9)
}

function pickTool(s: Sculpt, g: Group): void {
  haft(s, g, 0x8b6347, -0.33, 0.62, 0.049)
  s.relief(g, steel, [[-0.394, -0.095], [-0.306, 0.075], [-0.124, 0.138], [0.061, 0.115], [0.213, 0.052],
    [0.38, -0.039], [0.252, -0.102], [0.106, -0.047], [-0.068, -0.01], [-0.232, -0.034]], 0.078, [0, 0.508, 0], undefined, 'metal')
  s.bevel(g, brass, [0, 0.531, 0.016], [0.116, 0.176, 0.127], [0, 0, -0.09], 'trim')
}

function rocket(s: Sculpt, g: Group, color: number, light: number): void {
  s.tube(g, 0x916b4d, [[0, -0.32, 0], [0, 0.18, 0]], 0.022)
  s.lathe(g, color, [0, 0.223, 0], [[0.071, -0.195], [0.091, -0.169], [0.10, -0.081], [0.092, 0.128],
    [0.115, 0.135], [0.102, 0.181], [0.051, 0.264], [0, 0.277]], undefined, 'cloth')
  for (const y of [0.107, 0.243, 0.331]) band(s, g, brass, 0.1, y, 0.017)
  for (const side of sides) s.relief(g, color, [[0, 0.044], [side * 0.116, -0.142], [side * 0.028, -0.129]],
    0.027, [side * 0.059, 0.117, 0.018], [0, side * 0.09, 0], 'cloth')
  gem(s, g, [0, 0.528, 0], 0.066, light)
}

function rocketPack(s: Sculpt, g: Group): void {
  backpack(0x45696c, 0x996b4d)(s, g)
  for (const [i, x] of [-0.214, 0.026, 0.24].entries()) placed(s, g, [x, 0.22 + 0.067 * i, -0.36], [0.12, 0, -x * 1.52],
    0.83 + 0.08 * (i % 2), (mesh, tube) => rocket(mesh, tube, i % 2 ? 0x576ab0 : 0xaf4854, i % 2 ? 0x9defff : 0xffab6b))
}

function tickets(s: Sculpt, g: Group, paper: number, emblem: 'sun' | 'heart' | 'diamond'): void {
  for (const [i, offset] of [-0.105, 0.04, 0.159].entries()) {
    const ticket = s.group(g, [offset, 0.133 + (i % 2) * 0.068, 0.082 + 0.019 * i], [0.38, -0.18, 0.35 - i * 0.36])
    s.relief(ticket, paper, [[-0.09, -0.121], [0.09, -0.121], [0.09, -0.064], [0.072, -0.049], [0.09, -0.03], [0.09, 0.124],
      [-0.09, 0.124], [-0.09, -0.03], [-0.072, -0.051], [-0.09, -0.066]], 0.021, zero)
    badge(s, ticket, emblem, [0, 0.05, 0.023], 0.05, brass)
    s.bevel(ticket, 0x724e49, [0, -0.056, 0.02], [0.111, 0.013, 0.012])
  }
}

function keyRing(s: Sculpt, g: Group): void {
  s.torus(g, brass, [0, -0.074, 0.064], 0.114, 0.022, [0.16, 0.22, -0.12], 'trim')
  for (const [i, x] of [-0.059, 0.02, 0.088].entries()) {
    const key = s.group(g, [x, -0.16, 0.081], [0.17 + i * 0.09, -0.28 + i * 0.32, -0.23 + 0.41 * i])
    s.torus(key, steel, zero, 0.046, 0.017, undefined, 'metal')
    s.bevel(key, steel, [0, -0.136, 0], [0.043, 0.21, 0.038], undefined, 'metal')
    s.bevel(key, brass, [0.036, -0.214 + i * 0.019, 0.004], [0.072, 0.059, 0.049], undefined, 'trim')
  }
}

function shellPack(s: Sculpt, g: Group): void {
  const shell = s.group(g, [0, 0.032, -0.12], [0.21, 0, -0.1])
  s.ellipsoid(shell, 0x426f8d, zero, [0.417, 0.507, 0.247], undefined, 'hide')
  s.ellipsoid(shell, 0x78a7a8, [0, -0.018, 0.054], [0.427, 0.494, 0.092], undefined, 'hide')
  for (const [x, y, size] of [[0, 0.027, 1.25], [-0.217, -0.128, 0.81], [0.204, -0.13, 0.81],
    [-0.185, 0.18, 0.88], [0.181, 0.22, 0.82], [0.036, -0.319, 0.83]]) {
    s.relief(shell, 0x639bbb, [[-0.118, 0.067], [0, 0.136], [0.11, 0.076], [0.111, -0.078], [0, -0.132], [-0.12, -0.075]]
      .map(([u, v]) => [u * size, v * size]), 0.047, [x, y, -0.24 + (Math.abs(x) + Math.abs(y)) * 0.19], [0.34 * y, x * -1.8, x * 0.36], 'hide')
  }
  s.torus(shell, 0xa18d6c, [0, 0.015, -0.01], 0.435, 0.026, [0.18, 0, 0], 'trim')
}

function wings(color: number, ribColor: number, size: number, sweep = 0): Prop {
  return (s, g) => {
    for (const side of sides) {
      const wing = s.joint(g, 'wing', [side * 0.16, 0.18, -0.07], side, [0.18, -side * 0.19, -side * (0.12 + sweep)])
      wing.scale.setScalar(size)
      s.ribbon(wing, color, [[[0, 0, 0], [side * 0.23, 0.35, -0.08], [side * 0.56, 0.59, -0.103], [side * 0.81, 0.655, -0.204]],
        [[0, -0.14, -0.018], [side * 0.23, -0.01, -0.115], [side * 0.48, 0.18, -0.22], [side * 0.72, 0.33, -0.26]],
        [[0.006 * side, -0.29, -0.122], [side * 0.22, -0.35, -0.2], [side * 0.41, -0.12, -0.25], [side * 0.68, 0.055, -0.30]]], 'hide', 0.042)
      for (const y of [0, 0.22, 0.44]) s.tube(wing, ribColor, [zero, [side * 0.24, 0.34 - y * 0.51, -0.088 - y * 0.412],
        [side * (0.81 - y * 0.36), 0.655 - y * 1.36, -0.211 - y * 0.2]], [0.060, 0.038, 0.006], 'hide')
    }
  }
}

function horns(color: number, size: number): Prop {
  return (s, g) => {
    for (const side of sides) s.tube(g, color, [[side * 0.172, 0.12, -0.064], [side * 0.28 * size, 0.241, -0.14],
      [side * 0.34 * size, 0.43 * size, -0.18], [side * 0.29 * size, 0.54 * size, -0.22]], [0.078, 0.063, 0.040, 0.005], 'hide')
  }
}

function voidMask(s: Sculpt, g: Group): void {
  const flesh = 0x807198
  s.ellipsoid(g, flesh, [0, 0.018, 0.151], [0.224, 0.235, 0.157], [0.1, 0, -0.03], 'hide')
  for (const [i, x] of [-0.16, -0.057, 0.058, 0.154].entries()) s.tube(g, i % 2 ? flesh : 0xa081a0,
    [[x, -0.064, 0.235], [x * 1.14, -0.16, 0.266], [x * 1.82, -0.268, 0.296],
      [x * 2.16, -0.36 + (i % 2) * 0.12, 0.22]], [0.056, 0.059, 0.035, 0.004], 'hide')
  for (const side of sides) s.ellipsoid(g, 0xf6a9ec, [side * 0.10, 0.058, 0.284], [0.061, 0.028, 0.026], [0, side * 0.40, side * 0.30], 'glow')
}

function serpentineTail(s: Sculpt, g: Group): void {
  const tail = s.joint(g, 'tail', [0, -0.20, -0.026], -1)
  s.tube(tail, 0x963f38, [zero, [-0.12, -0.23, -0.16], [-0.12, -0.34, -0.45], [0.19, -0.35, -0.62],
    [0.48, -0.23, -0.51], [0.52, -0.16, -0.21]], [0.249, 0.209, 0.16, 0.12, 0.07, 0.007], 'hide')
  s.tube(tail, 0xda8a59, [[0, -0.021, 0.166], [-0.13, -0.28, -0.036], [-0.11, -0.37, -0.325],
    [0.15, -0.432, -0.517], [0.45, -0.27, -0.439], [0.51, -0.166, -0.23]], [0.091, 0.071, 0.060, 0.046, 0.033, 0.008], 'hide')
}

function gardenTrowel(s: Sculpt, g: Group): void {
  haft(s, g, 0x895d46, -0.19, 0.24, 0.044)
  s.relief(g, steel, [[-0.043, -0.066], [-0.13, 0.058], [-0.092, 0.18], [0.012, 0.29], [0.104, 0.172],
    [0.121, 0.047], [0.04, -0.067]], 0.055, [0, 0.194, 0.012], [0.12, 0, 0], 'metal')
  s.tube(g, brass, [[0, 0.151, 0.029], [0.002, 0.243, 0.054], [0.012, 0.425, 0.053]], [0.034, 0.023, 0.006], 'trim')
}

function drumstick(s: Sculpt, g: Group, size: number): void {
  const bone = s.group(g, [0, 0.048, 0.083], [0.34, 0.14, 0.68])
  bone.scale.setScalar(size)
  s.ellipsoid(bone, 0xb56841, [0, 0.244, -0.014], [0.148, 0.208, 0.137], [0.09, 0, 0], 'hide')
  s.ellipsoid(bone, 0xe7a764, [-0.022, 0.263, 0.071], [0.105, 0.15, 0.062], [0.13, 0, 0.19], 'hide')
  s.tube(bone, ivory, [[0, -0.121, 0.01], [0, -0.018, 0.021], [0.02, 0.16, 0]], [0.042, 0.036, 0.072], 'hide')
  for (const side of sides) s.ellipsoid(bone, ivory, [side * 0.038, -0.107, 0.02], [0.045, 0.055, 0.045], undefined, 'hide')
}

function tankard(s: Sculpt, g: Group): void {
  const mug = s.group(g, [0.11, 0.064, 0.069], [0.11, -0.18, -0.12])
  s.lathe(mug, 0x91623e, zero, [[0, -0.135], [0.137, -0.133], [0.147, -0.104], [0.169, 0.11], [0.163, 0.177],
    [0.132, 0.183], [0.129, 0.128], [0.12, -0.063], [0, -0.064]], undefined, 'hide')
  band(s, mug, brass, 0.162, -0.094, 0.028)
  band(s, mug, brass, 0.174, 0.145, 0.028)
  s.tube(mug, steel, [[-0.141, 0.093, 0], [-0.237, 0.086, 0.045], [-0.248, -0.037, 0.04], [-0.137, -0.057, 0]], 0.028, 'trim')
  for (const [x, y, z] of [[-0.084, 0.14, 0.04], [0.004, 0.19, 0.018], [0.085, 0.172, -0.021], [0.07, 0.137, 0.108]]) {
    s.ellipsoid(mug, ivory, [x, y, z], [0.082, 0.053, 0.082], undefined, 'hide')
  }
}

function binoculars(s: Sculpt, g: Group): void {
  const glass = s.group(g, [0, 0.087, 0.086], [1.35, 0.2, -0.19])
  s.bevel(glass, leather, [0, 0.02, 0], [0.132, 0.202, 0.127], undefined, 'hide')
  for (const side of sides) {
    const tube = s.group(glass, [side * 0.102, 0, 0], [0, 0, side * 0.10])
    s.lathe(tube, 0x4b6569, zero, [[0, -0.174], [0.063, -0.173], [0.069, -0.028], [0.09, 0.053], [0.096, 0.165],
      [0.081, 0.176], [0.066, 0.151], [0, 0.132]], undefined, 'metal')
    band(s, tube, brass, 0.099, 0.153, 0.024)
    band(s, tube, brass, 0.074, -0.13, 0.021)
    s.ellipsoid(tube, 0x75bec5, [0, 0.158, 0], [0.073, 0.018, 0.073], undefined, 'metal')
  }
}

function microphone(s: Sculpt, g: Group): void {
  haft(s, g, 0x55404c, -0.16, 0.32, 0.041)
  s.ellipsoid(g, iron, [0, 0.37, 0.015], [0.118, 0.159, 0.095], [0.10, 0, -0.12], 'metal')
  for (const y of [0.264, 0.305, 0.35, 0.397, 0.442]) {
    const r = 0.113 * Math.sqrt(1 - ((y - 0.37) / 0.167) ** 2)
    s.torus(g, brass, [0, y, 0.012], r, 0.013, [1.48, 0, -0.12], 'trim')
  }
  s.tube(g, black, [[0, -0.13, 0], [0.071, -0.237, 0.02], [0.162, -0.325, -0.036], [0.256, -0.25, -0.105]], 0.017)
}

function glaive(color: number, size: number): Prop {
  return (s, hand) => {
    const g = s.group(hand, [0, 0.034, 0.065], [0.13, -0.09, -0.58])
    g.scale.setScalar(size)
    haft(s, g, iron, -0.33, 0.37, 0.055)
    for (const side of sides) {
      const blade = s.group(g, [side * 0.026, side * 0.20, 0], [0, side * 0.12, side > 0 ? 0 : Math.PI])
      s.relief(blade, color, [[0, -0.079], [0.141, 0.004], [0.236, 0.141], [0.255, 0.342], [0.082, 0.57],
        [0.10, 0.346], [0.065, 0.225], [-0.052, 0.14], [-0.10, 0.066]], 0.065, zero, undefined, 'metal')
      s.relief(blade, 0xc5ddb0, [[0.141, 0.026], [0.23, 0.153], [0.249, 0.33], [0.088, 0.553],
        [0.17, 0.326], [0.15, 0.17]], 0.020, [0, 0, 0.041], undefined, 'trim')
    }
  }
}

function feedPail(s: Sculpt, g: Group): void {
  const pail = s.group(g, [0, -0.25, 0.086], [0.1, 0, 0.19])
  s.lathe(pail, 0x936f4e, zero, [[0, -0.161], [0.132, -0.162], [0.148, -0.111], [0.184, 0.059], [0.185, 0.091],
    [0.153, 0.089], [0.12, -0.091], [0, -0.098]], undefined, 'hide')
  band(s, pail, steel, 0.187, 0.07, 0.022)
  band(s, pail, brass, 0.154, -0.087, 0.022)
  s.tube(pail, steel, [[-0.185, 0.05, 0.004], [-0.166, 0.186, 0.04], [0, 0.28, 0.054], [0.15, 0.209, 0.041],
    [0.185, 0.05, 0.004]], 0.023, 'metal')
  s.ellipsoid(pail, 0xa29354, [0.008, 0.041, 0.003], [0.148, 0.025, 0.144], undefined, 'hide')
  for (const [x, z] of [[-0.08, -0.042], [0.004, 0.088], [0.051, 0.018], [-0.04, 0.03], [0.058, -0.071]]) {
    s.ellipsoid(pail, 0xd8ba78, [x, 0.06, z], [0.025, 0.021, 0.026], [0.17, 0, 0.1], 'hide')
  }
}

function snackTray(s: Sculpt, g: Group): void {
  dish(0xa57353, brass, 0.292, [0, 0.124, 0.096])(s, g)
  for (const [x, z, spin] of [[-0.14, 0.1, 0.29], [0.09, 0.198, -0.37], [0.082, -0.02, 0.42]]) {
    const bun = s.group(g, [x, 0.202, z], [0, spin, 0.1])
    s.ellipsoid(bun, 0xca8e48, zero, [0.10, 0.078, 0.078], undefined, 'hide')
    s.ellipsoid(bun, 0x65443a, [0, 0.017, 0], [0.102, 0.026, 0.078], undefined, 'hide')
    s.ellipsoid(bun, 0xecb368, [0, 0.048, 0], [0.095, 0.042, 0.070], undefined, 'hide')
  }
}

function ladle(color: number, handle: number): Prop {
  return (s, g) => {
    haft(s, g, handle, -0.26, 0.49, 0.046)
    const scoop = s.group(g, [0, 0.56, 0.074], [0.67, 0, 0.06])
    s.lathe(scoop, color, zero, [[0, -0.075], [0.083, -0.061], [0.148, -0.017], [0.157, 0.03], [0.135, 0.037],
      [0.10, -0.013], [0, -0.043]], undefined, 'hide')
    band(s, scoop, brass, 0.157, 0.02, 0.016)
    s.ellipsoid(scoop, 0x604f36, [0.027, -0.025, 0.023], [0.115, 0.039, 0.102], undefined, 'hide')
  }
}

function hatStack(s: Sculpt, g: Group): void {
  for (const [i, color] of [0x6d4a60, 0x465a78, 0x9d5946].entries()) {
    const hat = s.group(g, [0.051 - i * 0.045, 0.135 + i * 0.19, 0.074], [0.14, 0.35 - i * 0.32, (i - 1) * 0.26])
    const scale = 1 - i * 0.12
    s.lathe(hat, color, zero, [[0, -0.057], [0.231, -0.056], [0.256, -0.035], [0.242, -0.011], [0.151, 0.012],
      [0.139, 0.079], [0.162, 0.167], [0.143, 0.182], [0, 0.183]].map(([r, y]) => [r * scale, y * scale]), undefined, 'cloth')
    band(s, hat, brass, 0.152 * scale, 0.048, 0.024)
  }
}

function sextant(s: Sculpt, g: Group): void {
  const device = s.group(g, [0, 0.196, 0.106], [0.15, -0.29, -0.13])
  const arc = Array.from({ length: 7 }, (_, i): Point => {
    const a = (i - 3) * 0.223
    return [0.293 * Math.sin(a), 0.13 - 0.293 * Math.cos(a), 0.004]
  })
  s.tube(device, brass, arc, 0.032, 'trim')
  for (const [i, [x, y]] of arc.entries()) {
    const angle = (i - 3) * 0.223
    s.bevel(device, ivory, [x, y + 0.012, 0.025], [0.012, 0.039, 0.012], [0, 0, angle])
  }
  for (const side of sides) s.tube(device, brass, [[0, 0.13, -0.008], [side * 0.153, -0.11, 0.006]], 0.026, 'trim')
  s.tube(device, iron, [[-0.135, 0.167, 0.015], [0.133, 0.195, 0.028]], [0.049, 0.062], 'metal')
  s.ellipsoid(device, 0x7cacc2, [0.149, 0.197, 0.035], [0.021, 0.055, 0.056], [0.06, 0, 0.08], 'metal')
}

function lookingGlass(s: Sculpt, g: Group): void {
  const oval = s.group(g, [0, 0.247, 0.075], [0.15, -0.20, 0.17])
  oval.scale.y = 1.29
  s.disc(oval, 0x5d4d75, zero, [0.188, 0.207, 0.06], flat, 'metal')
  s.ellipsoid(oval, 0x9bbcd1, [0, 0, 0.028], [0.173, 0.17, 0.021], undefined, 'metal')
  s.torus(oval, 0xc8a47d, [0, 0, 0.045], 0.181, 0.025, undefined, 'trim')
  badge(s, oval, 'diamond', [0, 0.188, 0.051], 0.067, brass)
  haft(s, g, leather, -0.16, 0.113, 0.041)
}

function timeDial(s: Sculpt, g: Group): void {
  const clock = s.group(g, [0, 0.24, 0.083], [0.15, -0.27, -0.32])
  s.disc(clock, brass, zero, [0.265, 0.245, 0.095], flat, 'trim')
  s.disc(clock, 0xffdc9c, [0, 0, 0.053], [0.222, 0.225, 0.020], flat)
  s.torus(clock, 0x9e6c4f, [0, 0, 0.073], 0.227, 0.017, undefined, 'trim')
  for (let i = 0; i < 12; i++) {
    const a = i * turn / 12
    s.bevel(clock, leather, [0.185 * Math.sin(a), 0.185 * Math.cos(a), 0.072], [0.018, i % 3 ? 0.033 : 0.048, 0.019], [0, 0, -a])
  }
  const hand = s.joint(clock, 'blade', [0, 0, 0.095], -1)
  s.relief(hand, 0x6f6d70, [[-0.016, -0.047], [0.017, -0.047], [0.019, 0.12], [0, 0.17], [-0.019, 0.12]], 0.025, zero, undefined, 'metal')
  s.bevel(clock, 0x755752, [0.054, -0.029, 0.096], [0.156, 0.025, 0.021], [0, 0, -0.52], 'metal')
  s.torus(clock, brass, [0, 0.287, 0], 0.043, 0.016, undefined, 'trim')
}

function abacus(s: Sculpt, g: Group): void {
  const tally = s.group(g, [0, 0.12, 0.078], [0.26, 0.02, -0.16])
  for (const side of sides) {
    s.bevel(tally, 0x7b5040, [side * 0.239, 0, 0], [0.063, 0.36, 0.085], undefined, 'hide')
    s.bevel(tally, 0x8f5e43, [0, side * 0.183, 0], [0.53, 0.066, 0.085], undefined, 'hide')
  }
  for (const [i, y] of [-0.12, -0.042, 0.034, 0.112].entries()) {
    s.tube(tally, brass, [[-0.23, y, 0], [0.23, y, 0]], 0.013, 'trim')
    for (const x of [-0.17, -0.112 + i * 0.03, 0.04 + i * 0.031, 0.176]) {
      s.ellipsoid(tally, i % 2 ? 0xcb9272 : 0xd9aa61, [x, y, 0], [0.026, 0.039, 0.039], undefined, 'metal')
    }
  }
}

function ticketPunch(s: Sculpt, g: Group): void {
  const punch = s.group(g, [0.03, 0.092, 0.071], [0.14, -0.27, -0.72])
  for (const side of sides) {
    s.tube(punch, 0x705666, [[side * 0.154, -0.237, 0], [side * 0.094, -0.107, 0.027],
      [-side * 0.005, 0.06, 0.03], [-side * 0.081, 0.227, 0.012]], [0.045, 0.036, 0.03, 0.04], 'metal')
    s.bevel(punch, steel, [-side * 0.052, 0.222, 0.027], [0.12, 0.059, 0.09], undefined, 'metal')
  }
  s.disc(punch, brass, [0, 0.06, 0.062], [0.051, 0.062, 0.027], flat, 'trim')
  s.relief(punch, ivory, [[-0.075, -0.049], [0.075, -0.049], [0.075, 0.056], [-0.075, 0.056]], 0.016,
    [0.036, 0.244, 0.059], [0, 0, 0.29])
}

export const neutrals: Record<string, Blueprint> = {
  BG20_203: figure({ // Prophet of the Boar, tusked seer with a blood-gem staff
    frame: 'quilboar', stance: 'spell', outfit: 'furs', hair: 'crest', height: 1.80,
    colors: [0xa87669, 0x683d55, 0x594543, 0xc49556, 0x684347],
    build: staff(0x734c42, 0xbc8757, 0xf17a83, 'cage'), offhand: orb(0xed587f, 0xcc745a, 0.106),
  }),
  BG21_002: figure({ // Bird Buddy, field naturalist with a shoulder-high companion
    frame: 'dwarf', stance: 'offer', outfit: 'vest', hat: 'cap', hair: 'beard', height: 1.72,
    colors: [0xca8964, 0x738653, 0xbd9a62, 0xb9824b, 0x844d37],
    build: perchedBird(0x3c7e9b, 0xf2bd63, 1.0, -0.29), offhand: book(0x646248, 0xc1a265, true),
  }),
  BG21_007: figure({ // Impatient Doomsayer, stooped cultist with an infernal hourglass
    frame: 'forsaken', stance: 'sneak', outfit: 'robe', hat: 'hood', eyes: 0xd7f879, height: 1.80, motion: 'stalk',
    colors: [0x9e9781, 0x443350, 0x744865, 0xc8a36a, 0x4a3a46], build: staff(0x653c47, 0xba9457, 0xff905b, 'flame'),
    offhand(s, g) {
      const clock = s.group(g, [0, 0.13, 0.11], [0.06, 0, 0.44])
      for (const y of [-0.23, 0.23]) s.disc(clock, brass, [0, y, 0], [0.163, 0.159, 0.048], undefined, 'trim')
      s.lathe(clock, 0x955d83, zero, [[0.142, -0.22], [0.133, -0.16], [0.074, -0.069], [0.027, 0],
        [0.072, 0.073], [0.132, 0.163], [0.141, 0.21]], undefined, 'metal')
      gem(s, clock, [0, 0.006, 0.04], 0.079, 0xe87960)
      for (const side of sides) s.tube(clock, iron, [[side * 0.137, -0.23, 0], [side * 0.176, 0, 0.014],
        [side * 0.144, 0.23, 0]], [0.023, 0.021, 0.023], 'metal')
    },
  }),
  BG21_011: figure({ // Seafood Slinger, fishmonger with a whole catch and serving platter
    frame: 'tuskarr', stance: 'work', outfit: 'apron', hat: 'cap', height: 1.63,
    colors: [0x9e7e71, 0x3d6f7a, 0xd8bc86, 0xcc9652, 0x9b7864],
    build: catchOfDay, offhand: dish(0x7b9b93, brass, 0.27, [0, 0.095, 0.125]),
  }),
  BG21_013: figure({ // Whelp Smuggler, concealed dragon and a delivery satchel
    frame: 'human', stance: 'sneak', outfit: 'cloak', hat: 'hood', mask: 'veil', height: 1.73, motion: 'stalk',
    colors: [0xbf9279, 0x475248, 0x6f593f, 0xc39a63, 0x4d3a31],
    build(s, g) { hatchling(s, s.group(g, [0, 0.057, 0.093], [0.17, -0.32, -0.23]), 0xb96554, 0xe3a166) },
    back: backpack(0x6a5b49, 0xa2724f), offhand: sword('dagger', steel, 0.73),
  }),
  BG21_030: figure({ // Budding Greenthumb, gardener's apron and a leafy clay pot
    frame: 'gnome', stance: 'offer', outfit: 'apron', hat: 'wideHat', hair: 'braids', height: 1.52,
    colors: [0xdb9a7c, 0x588060, 0xb79468, 0xd4ad60, 0xac593e], build: pottedPlant, offhand: gardenTrowel,
  }),
  BG21_036: realities, // Master of Realities
  BG22_402: mantidQueen, // Mantid Queen
  BG22_404: figure({ // Friend of a Friend, open invitation, linked hearts and a gift satchel
    frame: 'human', stance: 'offer', outfit: 'vest', hat: 'wideHat', hair: 'sweep', height: 1.72,
    colors: [0xb17b63, 0x578c82, 0xb86577, 0xd3a25f, 0x403039], build: scroll(0xf5d7a8, 0xb95e74, 0.65),
    offhand: shield('buckler', 0x956580, 'heart', 0.72), back: backpack(0x6a9b90, 0xac7659),
  }),
  BG23_015: orgozoa, // Orgozoa, the Tender
  BG23_190: figure({ // Uther the Lightbringer, silver and gold plate with the Silver Hand hammer
    frame: 'human', stance: 'heave', outfit: 'armor', hair: 'beard', height: 2.10, breadth: 1.18,
    colors: [0xd9a17a, 0x3b5271, 0xa7bac9, 0xe6b85d, 0xa87547],
    build: hammer(0xaeb9bc, 0xe4ac59, 1.18), offhand: shield('kite', 0x4c6b99, 'cross', 0.93, 0xe0b95f),
  }),
  BG23_318: figure({ // Leeroy the Reckless, mid-charge with a sword and leftover chicken leg
    frame: 'human', stance: 'charge', outfit: 'armor', hair: 'sweep', height: 1.95, breadth: 1.03, motion: 'bound',
    colors: [0x9b6a56, 0x735361, 0xc8b780, 0xd89b51, 0x3e3033], build: sword('greatsword', 0x91acab, 1.20),
    offhand(s, g) { drumstick(s, g, 1.08) }, gearAngle: [0.63, -0.23, -0.57],
  }),
  BG23_352: figure({ // Tavern Tipper, full tankard and coins spread across a serving tray
    frame: 'pandaren', stance: 'swagger', outfit: 'vest', height: 1.66, breadth: 1.06,
    colors: [0xe4cfb1, 0x836148, 0x617971, 0xd5a463, 0x4c3b40], build: tankard,
    offhand(s, g) {
      dish(0x778e81, brass, 0.22, [0, 0.086, 0.097])(s, g)
      coin(s, g, [0.039, 0.148, 0.12], 0.082, [0.05, 0, 0.25])
      coin(s, g, [-0.09, 0.152, 0.14], 0.073, [0.14, 0, 0.09])
    },
  }),
  BG23_353: figure({ // Treasure-Seeker Elise, explorer's hat, brass compass and survey map
    frame: 'elf', stance: 'ready', outfit: 'vest', hat: 'wideHat', hair: 'braids', height: 1.92,
    colors: [0xcba6ba, 0x5f8778, 0x9d6d50, 0xdab979, 0x586078], build: compass,
    offhand: scroll(0xe5cea3, 0x8b4f59, 0.69), back: backpack(0x66826b, 0x785040),
  }),
  BG24_018: figure({ // Tortollan Blue Shell, roundback collector with a blue shell and salvage
    frame: 'tortollan', stance: 'guard', outfit: 'furs', height: 1.63, motion: 'prowl',
    colors: [0x888e68, 0x4d7475, 0x967d5b, 0xc3a165, 0x485c58], build: coinBag,
    offhand: shield('buckler', 0x577f9e, 'diamond', 0.86), back: shellPack,
  }),
  BG24_020: figure({ // Tea Master Theotar, venthyr in a tailored coat holding a parasol and a full cup
    frame: 'venthyr', stance: 'flourish', outfit: 'coat', hair: 'sweep', height: 2.02, span: 1.99,
    colors: [0xaca1a8, 0x622e45, 0xa34b5d, 0xd1a66f, 0xddd0bf], eyes: 0xffac86, build: parasol, offhand: teaCup,
  }),
  BG24_023: figure({ // Vigilant Stoneborn, living gargoyle with stone wings and a watch shield
    frame: 'venthyr', stance: 'guard', outfit: 'armor', hat: 'helmet', height: 1.96, span: 2.02, breadth: 1.15,
    colors: [0x77777e, 0x685b68, 0x737b80, 0xac9681, 0x514a57], eyes: 0xff9874,
    build: mace(0x493a45, 0x939295, 0xa87976, 0.50), offhand: shield('tower', 0x6c6371, 'cross', 0.90, 0xa89179),
    back: wings(0x686776, 0x8b7a7c, 0.79, 0.15), headpiece: horns(0x9a8a91, 0.70),
  }),
  BG24_712: walkingFort, // The Walking Fort
  BG24_715: figure({ // Patient Scout, low stance with optics and a packed bedroll
    frame: 'gnome', stance: 'sneak', outfit: 'cloak', hat: 'goggles', height: 1.47, motion: 'stalk',
    colors: [0xc68e67, 0x677652, 0x534e39, 0xcca160, 0x784e37], build: binoculars, offhand: compass,
    back: backpack(0x637453, 0x927350),
  }),
  BG24_719: figure({ // Faceless Disciple, tentacled mask under ritual robes and a void scepter
    frame: 'venthyr', stance: 'spell', outfit: 'robe', hat: 'hood', height: 1.93, lift: 0.08, motion: 'hover',
    colors: [0x87728a, 0x4d3768, 0x885988, 0xa87575], build: staff(0x68415c, 0xb89587, 0xf2a8e6, 'cage'),
    headpiece: voidMask, offhand: orb(0xb07fe4, 0xa771b0, 0.133),
  }),
  BG25_016: figure({ // Sin'dorei Straight Shot, swept ears, jeweled red armor and a drawn longbow
    frame: 'elf', stance: 'aim', outfit: 'armor', hair: 'bun', height: 1.94, breadth: 0.92,
    colors: [0xe5a681, 0x894154, 0xb44c43, 0xe9bb61, 0xeac985], eyes: 0xacffad,
    build: sword('dagger', 0xaaccb7, 0.63), offhand: bow(0x9a523d, 0xdeb763, 0x74ad83, 1.13), back: quiver(0x77373f, 0xe5bf72),
  }),
  BG25_105: figure({ // Poetic Pen Pal, writing cape, oversized quill and wax-sealed letter
    frame: 'elf', stance: 'work', outfit: 'coat', hat: 'topHat', hair: 'braids', height: 1.73,
    colors: [0xbaa0b9, 0x65577c, 0x935d80, 0xd5b381, 0x62537e],
    build: quill(0xe3b2c8, 0x99719f, 0.87), offhand: scroll(0xf0d4a5, 0xa64870, 0.53),
  }),
  BG25_354: figure({ // Titus Rivendare, gaunt death knight with a runeblade and skull pennant
    frame: 'forsaken', stance: 'guard', outfit: 'armor', hair: 'mane', height: 2.06, motion: 'stalk', breadth: 1.15,
    colors: [0xa49a9e, 0x403c5b, 0x59546a, 0xab987b, 0xb6a9b9], eyes: 0x9ceefa,
    build: sword('greatsword', 0x7796ad, 1.24, 0x87abb3), offhand: standard(0x514266, 0xa2a695, 'diamond'),
    headpiece: horns(0x665c6c, 0.62),
  }),
  BG25_922: figure({ // Fireworks Fanatic, safety goggles, multicolored rockets and a long igniter
    frame: 'goblin', stance: 'heave', outfit: 'vest', hat: 'goggles', height: 1.65,
    colors: [0x7f9a57, 0x9a4e48, 0x4b6e79, 0xe8b56b, 0x72503c],
    build(s, g) { rocket(s, g, 0xb75570, 0xffc870) }, back: rocketPack,
    offhand: staff(0x80533c, 0xae764f, 0xffd489, 'flame'),
  }),
  BGS_082: teaService(false), // Menagerie Mug
  BGS_083: teaService(true), // Menagerie Jug
  BGS_104: figure({ // Nomi, Kitchen Nightmare, pandaren chef with a tall toque and a cast-iron skillet
    frame: 'pandaren', stance: 'work', outfit: 'apron', hat: 'toque', height: 1.86, breadth: 1.05,
    colors: [0xbaa89a, 0x76464b, 0xf1dfb4, 0xc28b4e, 0x45383e], build: skillet,
    offhand: sword('cleaver', steel, 0.72), back: backpack(0x8f5f4a, 0xad835d),
  }),
  BGS_110: figure({ // Arm of the Empire, imperial plate and an oversized shield gauntlet
    frame: 'human', stance: 'guard', outfit: 'armor', hat: 'helmet', height: 2.01, breadth: 1.27,
    colors: [0xb68569, 0x5e423e, 0x776558, 0xd5a866], build: spear(leather, steel, 0xa84e49, 0.96),
    offhand: shield('tower', 0x694b45, 'sun', 1.18, 0xd6a76f),
  }),
  BG_AT_069: figure({ // Sparring Partner, practice pads, wooden sparring sword and target buckler
    frame: 'orc', stance: 'lunge', outfit: 'sash', hat: 'helmet', height: 1.90, breadth: 1.07,
    colors: [0x909659, 0x766653, 0x8d674c, 0xc0945f, 0x534039], build: sword('saber', 0xa0794f, 0.92),
    offhand: shield('buckler', 0x986b51, 'cross', 1.06, 0xbc9664),
  }),
  BG_DAL_775: figure({ // Tunnel Blaster, candle-lit miner with a charge and rock pick
    frame: 'kobold', stance: 'heave', outfit: 'rags', height: 1.55,
    colors: [0xb78771, 0x75624c, 0xa55e45, 0xc9975c, 0x6d4c4c], build: burrowCharge, offhand: pickTool,
    headpiece(s, g) { candle(s, g, [0.018, 0.202, -0.032], 0.86, 0xd7ac77, 0xffa851) },
  }),
  BG20_HERO_102_Buddy: figure({ // Dranosh Saurfang, poised orc with a broad Horde battle axe
    frame: 'orc', stance: 'heave', outfit: 'armor', hair: 'braids', height: 2.05, breadth: 1.04,
    colors: [0x869951, 0x723942, 0x6b6167, 0xbd965f, 0x473639],
    build: axe(0xababb7, 0xc18d63, 1.09), offhand: shield('kite', 0x863d43, 'diamond', 0.98),
  }),
  BG20_HERO_201_Buddy: figure({ // Master Gadrin, Darkspear spirit mask, tusks and ritual glaive
    frame: 'troll', stance: 'spell', outfit: 'robe', hair: 'crest', height: 1.99,
    colors: [0x599b9a, 0x586b54, 0x9e4b4c, 0xc49555, 0xc96947],
    build: spear(0x855b43, 0x9eaf96, 0xb35958, 1.03), offhand: orb(0x96ead5, 0xaf7652, 0.122),
    back(s, g) { feather(s, g, 0xc76b4b, 0.67, 0.135, [-0.15, 0.12, -0.24], [0.19, 0.4, 0.53]) },
  }),
  BG20_HERO_202_Buddy: figure({ // Lei Flamepaw, pandaren wind monk with a flame staff and prayer beads
    frame: 'pandaren', stance: 'flourish', outfit: 'robe', hat: 'wideHat', height: 1.77,
    colors: [0xe2caae, 0x96463b, 0xb9975d, 0xe2ad5d, 0x49373c], build: staff(0x7a4b34, 0xc58950, 0xffb56b, 'flame'),
    offhand: orb(0xf49659, 0xbb704b, 0.123), headpiece(s, g) { feather(s, g, 0xbc6546, 0.38, 0.076, [0.21, 0.13, -0.14], [-0.36, 0, -0.56]) },
  }),
  BG20_HERO_283_Buddy: figure({ // Flight Trainer, flying raptor demonstration and an aviator's flight log
    frame: 'dwarf', stance: 'heave', outfit: 'furs', hat: 'goggles', hair: 'beard', height: 1.81, span: 1.97,
    colors: [0xd2976d, 0x526f8b, 0xad8765, 0xd1ac70, 0xb26642],
    build(s, g) { bird(s, s.group(g, [0.07, 0.04, 0.032], [0.12, -0.16, -0.18]), 0x97785a, 0xe0d9b6, 0xd8a04f, true) },
    offhand: book(0x426783, 0xc8ac72, false),
  }),
  BG20_HERO_301_Buddy: ectoplasm, // Nightmare Ectoplasm
  BG21_HERO_000_Buddy: figure({ // Captain Fairmount, Alliance captain with a conviction standard
    frame: 'human', stance: 'ready', outfit: 'armor', hat: 'helmet', height: 1.99,
    colors: [0x9e725b, 0x466591, 0x9badb8, 0xd0af6f], build: standard(0x44658d, 0xe0b65f, 'sun'),
    offhand: shield('kite', 0x5372a2, 'sun', 0.90), gearAngle: [0.12, 0.08, 0.21],
  }),
  BG21_HERO_010_Buddy: figure({ // Warden Thelwater, Stockades keys and a reinforced gate shield
    frame: 'human', stance: 'guard', outfit: 'coat', hat: 'cap', hair: 'beard', height: 1.88, breadth: 1.14,
    colors: [0xc88a62, 0x4a6986, 0x59615f, 0xba935b, 0x665042], build: keyRing,
    offhand: shield('tower', 0x526471, 'cross', 1.05),
  }),
  BG22_HERO_002_Buddy: figure({ // Frostwolf Lieutenant, heavy fur collar and Frostwolf axes
    frame: 'orc', stance: 'lunge', outfit: 'furs', hair: 'braids', height: 1.97, breadth: 1.14,
    colors: [0x919779, 0x66777b, 0xb7b3a2, 0xc3a379, 0x51484a],
    build: axe(0x97c4c5, 0x9daba4, 1.01), offhand: axe(0x829eab, 0xa6a49a, 0.73), gearAngle: [0.62, 0.05, -0.3],
  }),
  BG22_HERO_003_Buddy: figure({ // Stormpike Lieutenant, wide-set dwarf, snow cape and storm hammer
    frame: 'dwarf', stance: 'guard', outfit: 'armor', hat: 'helmet', hair: 'beard', height: 1.82,
    colors: [0xd49e7f, 0x5d7498, 0xa4a4a4, 0xd2a566, 0xba7451],
    build: hammer(0x779ab4, 0xc2a66e, 0.96), offhand: shield('buckler', 0x577ba6, 'sun', 0.92),
  }),
  BG22_HERO_201_Buddy: figure({ // Submersible Chef, pressure goggles and the day's fish on a hot skillet
    frame: 'gnome', stance: 'offer', outfit: 'apron', hat: 'goggles', height: 1.57,
    colors: [0xcda186, 0x416b74, 0xa99162, 0xbf8a55, 0x665457], build: skillet, offhand: catchOfDay,
    back(s, g) {
      for (const side of sides) {
        const tank = s.group(g, [side * 0.18, 0.037, -0.176], [0.12, 0, side * 0.21])
        s.ellipsoid(tank, 0x55828b, zero, [0.127, 0.296, 0.136], undefined, 'metal')
        for (const y of [-0.158, 0.148]) band(s, tank, brass, 0.135, y, 0.026)
      }
    },
  }),
  BG24_HERO_100_Buddy: figure({ // Shady Aristocrat, venthyr contract dealer with sealed writ and coin bag
    frame: 'venthyr', stance: 'swagger', outfit: 'coat', hat: 'topHat', height: 1.96, breadth: 0.89,
    colors: [0xb9a3a4, 0x59324a, 0x502d43, 0xc78e6a, 0x4d3d54], eyes: 0xffb27d,
    build: scroll(0xdfc2a1, 0x904052, 0.69), offhand: coinBag,
  }),
  BG25_HERO_105_Buddy: figure({ // Talent Scout, concert credentials and a brass stage microphone
    frame: 'tauren', stance: 'flourish', outfit: 'vest', height: 1.99, breadth: 0.92,
    colors: [0x98715a, 0x804b73, 0x3d5364, 0xe0ab69, 0x5f473e], build: microphone,
    offhand(s, g) { tickets(s, g, 0xda9f86, 'sun') },
  }),
  TB_BaconShop_HERO_01_Buddy: figure({ // SI:7 Scout, crouched hooded agent with field glasses and blade
    frame: 'human', stance: 'sneak', outfit: 'cloak', hat: 'hood', mask: 'veil', height: 1.72, motion: 'stalk',
    colors: [0xb77f68, 0x414a50, 0x59646a, 0xb38c62, 0x4b3538], build: binoculars,
    offhand: sword('dagger', 0x819eaa, 0.86), gearAngle: [0.14, 0.22, -0.59],
  }),
  TB_BaconShop_HERO_02_Buddy: figure({ // Apostle of Galakrond, dragonbone horns, relic and purple cult robes
    frame: 'orc', stance: 'spell', outfit: 'robe', hat: 'hood', height: 1.96, eyes: 0xe4a8ff,
    colors: [0x829177, 0x533e70, 0x6c4d78, 0xba996d, 0x665068],
    build: staff(0x553f50, 0x9e7c77, 0xd6a4f7, 'crystal'), offhand: book(0x593051, 0xb38167, true), headpiece: horns(0xcbaf98, 0.92),
  }),
  TB_BaconShop_HERO_08_Buddy: figure({ // Eclipsion Illidari, horned blood elf with green double glaives
    frame: 'elf', stance: 'lunge', outfit: 'sash', mask: 'blindfold', hair: 'mane', height: 1.99, span: 1.96,
    colors: [0xcda083, 0x6c354e, 0x5b4551, 0xa99869, 0x80445e], build: glaive(0x95d965, 1.04),
    offhand: glaive(0x87af71, 0.87), headpiece: horns(0x8e7f73, 0.99), gearAngle: [0.34, -0.42, -0.18],
  }),
  TB_BaconShop_HERO_10_Buddy: figure({ // Bilgewater Mogul, tall hat, hefty gold and a goblin bankroll
    frame: 'goblin', stance: 'swagger', outfit: 'coat', hat: 'topHat', height: 1.56,
    colors: [0x91ae64, 0x66445d, 0x465e52, 0xe7ba6b, 0x6d5144], build: coinBag,
    offhand(s, g) { coin(s, g, [0, 0.204, 0.076], 0.181, [1.32, 0.11, -0.33]) }, back: backpack(0x7d614c, 0xba8d52),
  }),
  TB_BaconShop_HERO_11_Buddy: figure({ // Lucifron, firelord's serpentine lieutenant with ember crown and spear
    frame: 'orc', stance: 'spell', outfit: 'sash', hat: 'crown', height: 2.00, motion: 'slither', breadth: 0.91, eyes: 0xffb75e,
    colors: [0xc45a4b, 0x833c36, 0x554644, 0xc99355, 0x5f3537], build: spear(0x6d473b, 0xdb8c53, 0xb55742, 1.05),
    offhand: orb(0xff9e54, 0xc48347, 0.147), back: serpentineTail, legless: true,
  }),
  TB_BaconShop_HERO_12_Buddy: figure({ // Pigeon Lord, pigeon handler with a roost and feed bucket
    frame: 'human', stance: 'heave', outfit: 'rags', hat: 'cap', hair: 'beard', height: 1.81,
    colors: [0xbb876b, 0x666a78, 0x7f6657, 0xba9a67, 0x5c4c45],
    build: perchedBird(0x65788e, 0xbfc0b4, 1.04, 0.29), offhand: feedPail,
    back(s, g) { bird(s, s.group(g, [-0.27, 0.12, -0.018], [0.05, -0.45, 0.19]), 0x6d7692, 0xc3b6ab, 0xc79c54, false) },
  }),
  TB_BaconShop_HERO_14_Buddy: figure({ // Elder Taggawag, kobold elder with a candle crown and ore staff
    frame: 'kobold', stance: 'spell', outfit: 'robe', height: 1.61,
    colors: [0xb08a75, 0x795266, 0xa77a50, 0xd0a267, 0x72505a], build: staff(0x795941, 0xb88651, 0xf7b95e, 'crystal'), offhand: coinBag,
    headpiece(s, g) {
      candle(s, g, [-0.12, 0.229, -0.014], 0.79, 0xcda57f, 0xffad60)
      candle(s, g, [0.11, 0.206, -0.055], 0.63, 0xddb07b, 0xffc76b)
    },
  }),
  TB_BaconShop_HERO_15_Buddy: figure({ // Karl the Lost, stray paladin with worn shield and searching lantern
    frame: 'human', stance: 'ready', outfit: 'armor', hat: 'helmet', height: 1.90, breadth: 0.98,
    colors: [0xc19474, 0x796c56, 0x8e9f9d, 0xc79e59, 0x7d5b49], build: lantern(0xa7774b, 0xf4d570, 1.18),
    offhand: shield('kite', 0x768a6b, 'sun', 0.95, 0x9a9f7a),
  }),
  TB_BaconShop_HERO_16_Buddy: figure({ // Snack Vendor, apron, paddle tray and wrapped hot snacks
    frame: 'goblin', stance: 'offer', outfit: 'apron', hat: 'cap', height: 1.48,
    colors: [0x90a667, 0x648277, 0xd2a584, 0xdb9a55], build: snackTray,
    offhand: scroll(0xdec2a0, 0x98654e, 0.44),
  }),
  TB_BaconShop_HERO_21_Buddy: figure({ // Street Magician, trick wand, top hat and a conjured dove
    frame: 'human', stance: 'flourish', outfit: 'coat', hat: 'topHat', height: 1.88,
    colors: [0xc69a80, 0x5e4c80, 0x48364e, 0xcfaa75, 0x4c3c46],
    build: staff(0x493954, 0xb88c6a, 0xb387f6, 'moon'), offhand: perchedBird(0xd9c9ba, 0xf4e8d2, 0.80, 0.29),
  }),
  TB_BaconShop_HERO_23_Buddy: figure({ // Muckslinger, muddy murloc with a throwing ladle and bog pail
    frame: 'murloc', stance: 'heave', outfit: 'rags', hair: 'crest', height: 1.43, motion: 'bound',
    colors: [0x728e53, 0x655c4d, 0x9a7750, 0xb69458, 0x67764e], build: ladle(0x67875f, 0x79573f), offhand: feedPail,
  }),
  TB_BaconShop_HERO_27_Buddy: figure({ // Thawed Champion, frostbitten knight with icicles and a broken blade
    frame: 'skeleton', stance: 'ready', outfit: 'armor', hat: 'helmet', height: 1.91, eyes: 0xb1f3ff,
    colors: [0xaec9cb, 0x5b7a91, 0x798ba4, 0x9bbfc7], build: sword('cleaver', 0x7ab7cf, 0.88, 0xa1c1cb),
    offhand: shield('kite', 0x628ca8, 'diamond', 0.97, 0xb5c6c0),
    back(s, g) { wings(0x619fb4, 0x8fbed0, 0.51, 0.36)(s, g) },
  }),
  TB_BaconShop_HERO_29_Buddy: oldGod('cthun'), // Tentacle of C'Thun
  TB_BaconShop_HERO_36_Buddy: figure({ // Asher the Haberdasher, dapper murloc with a stack of hats
    frame: 'murloc', stance: 'swagger', outfit: 'coat', hat: 'topHat', height: 1.51,
    colors: [0x729b83, 0x475b78, 0x72586b, 0xdaa765], build: hatStack, offhand: quill(0xb48a9d, 0x684f6e, 0.49),
  }),
  TB_BaconShop_HERO_39_Buddy: figure({ // Titanic Guardian, sandstone sentinel with an eye shield and obelisk mace
    frame: 'tauren', stance: 'guard', outfit: 'armor', hat: 'helmet', height: 2.08, breadth: 1.09,
    colors: [0xa69574, 0x5f7774, 0xa28d69, 0xdbb167, 0x6e645c], eyes: 0x88e2cf,
    build: mace(0x695249, 0xab9269, 0x81a995, 0.84), offhand: shield('tower', 0x617971, 'sun', 1.11, 0xd8ae67),
  }),
  TB_BaconShop_HERO_41_Buddy: figure({ // Sr. Tomb Diver, broad explorer with excavation pick and relic light
    frame: 'dwarf', stance: 'work', outfit: 'vest', hat: 'wideHat', hair: 'beard', height: 1.70,
    colors: [0xcc9169, 0x756954, 0xa07d4d, 0xd4a65e, 0x885641],
    build: pickTool, offhand: lantern(0xa47b52, 0xffae64, 1.02), back: backpack(0x977c60, 0x80543c),
  }),
  TB_BaconShop_HERO_42_Buddy: figure({ // Jr. Navigator, student cartographer with sextant and route chart
    frame: 'gnome', stance: 'offer', outfit: 'vest', hat: 'cap', hair: 'braids', height: 1.50,
    colors: [0xd4a58a, 0x527d84, 0x8e8761, 0xd4a160, 0xad7149], build: sextant,
    offhand: scroll(0xd9cc9b, 0x678f6c, 0.63), back: backpack(0x678c84, 0x9b7859),
  }),
  TB_BaconShop_HERO_43_Buddy: epicEgg, // Brann's Epic Egg
  TB_BaconShop_HERO_45_Buddy: figure({ // Loyal Henchman, masked thief with a pilfered idol and stiletto
    frame: 'troll', stance: 'sneak', outfit: 'cloak', hat: 'hood', mask: 'veil', height: 1.85, motion: 'stalk',
    colors: [0x65978b, 0x60486c, 0x564269, 0xbe9464, 0x573958],
    build: sword('rapier', 0xa3a6bd, 0.92), offhand: orb(0xba8cdd, 0xc68f5a, 0.144), back: backpack(0x77566e, 0x936748),
  }),
  TB_BaconShop_HERO_49_Buddy: figure({ // Magnus Manastorm, blue-haired gnome with an outsized orb staff
    frame: 'gnome', stance: 'spell', outfit: 'robe', hair: 'crest', height: 1.78, lift: 0.065, motion: 'hover',
    colors: [0xd4a38e, 0x46568e, 0x935c88, 0xd6a575, 0x668dd9],
    build: staff(0x554b75, 0xbb8b76, 0x96c8ff, 'cage'), offhand: book(0x6d528f, 0xdaaa72, false),
  }),
  TB_BaconShop_HERO_50_Buddy: figure({ // Hunter of Old, worgen tracker with quarry bow and quiver
    frame: 'worgen', stance: 'aim', outfit: 'furs', hair: 'mane', height: 1.95, motion: 'prowl',
    colors: [0x777064, 0x546e56, 0x89775a, 0xb49a64, 0x594b49], build: sword('dagger', 0x899caa, 0.67),
    offhand: bow(0x836246, 0xa6a675, 0xc4ad7a, 1.11), back: quiver(0x735e4d, 0xd3c597),
  }),
  TB_BaconShop_HERO_52_Buddy: figure({ // Lady Sinestra, black dragon matriarch in a horned elven visage
    frame: 'elf', stance: 'spell', outfit: 'robe', hair: 'mane', height: 2.00, span: 2.03, eyes: 0xffb372, lift: 0.075, motion: 'hover',
    colors: [0xc39e9e, 0x633a58, 0x8d4353, 0xb88a66, 0x4d364c], build: staff(0x62374d, 0xb87f61, 0xff965e, 'flame'),
    offhand: orb(0xf58566, 0xbb8b6b, 0.129), headpiece: horns(0x6a4557, 1.02), back: wings(0x673854, 0x976063, 0.86),
  }),
  TB_BaconShop_HERO_57_Buddy: figure({ // Chromie, bronze dragon's gnome guise with a giant timepiece
    frame: 'gnome', stance: 'flourish', outfit: 'robe', hair: 'bun', height: 1.61,
    colors: [0xe3b098, 0xb58559, 0x647e82, 0xe7bb70, 0xe9c881], build: timeDial,
    offhand: orb(0xffd077, 0xbf9362, 0.105),
  }),
  TB_BaconShop_HERO_58_Buddy: figure({ // Nexus Lord, blue dragonkin with taloned wings and an arcane crystal
    frame: 'worgen', stance: 'spell', outfit: 'armor', height: 2.06, span: 2.04, motion: 'hover', lift: 0.07, eyes: 0x99edff,
    colors: [0x6885ac, 0x4d557c, 0x738bad, 0xbdab82, 0x7488b2],
    build: staff(0x536582, 0xc0ac8d, 0x82d5ff, 'crystal'), offhand: orb(0xb094ef, 0x91b9c4, 0.132),
    headpiece: horns(0x9daecb, 0.83), back: wings(0x6c79b5, 0x7fadc4, 0.87, 0.14),
  }),
  TB_BaconShop_HERO_59_Buddy: figure({ // Sklibb, Demon Hunter, pint-sized goggles and an oversized war glaive
    frame: 'murloc', stance: 'charge', outfit: 'sash', hair: 'crest', hat: 'goggles', height: 1.50, motion: 'bound',
    colors: [0x75a56c, 0x58456f, 0x867da4, 0xc5a974, 0x805d93], build: glaive(0xaad466, 1.13),
    offhand: sword('dagger', 0xb2d086, 0.69), headpiece: horns(0xa68e7b, 0.53),
  }),
  TB_BaconShop_HERO_60_Buddy: figure({ // Crimson Hand Centurion, crimson blood-elf guard with a ruby spear
    frame: 'elf', stance: 'guard', outfit: 'armor', hat: 'helmet', height: 2.00, eyes: 0x9bf0ae,
    colors: [0xd5a07e, 0x9b453e, 0xa9524c, 0xe5b467, 0xb98f60], build: spear(0x80504a, 0xc99760, 0xb95355, 1.08),
    offhand: shield('kite', 0x96464b, 'diamond', 1.03, 0xeab25a),
  }),
  TB_BaconShop_HERO_62_Buddy: figure({ // Shadow Warden, masked night elf with a crested helm and moonblade
    frame: 'elf', stance: 'sneak', outfit: 'cloak', hat: 'helmet', mask: 'veil', height: 1.96, motion: 'stalk',
    colors: [0xab83a4, 0x4d5d6a, 0x52675f, 0xc7af84, 0x645077], eyes: 0xd6d9ff,
    build: glaive(0x9bc3be, 1.09), offhand: shield('buckler', 0x546c67, 'diamond', 0.91, 0xb6aa83),
    headpiece(s, g) { feather(s, g, 0x5e7785, 0.42, 0.087, [0.04, 0.23, -0.10], [-0.5, 0.2, -0.14]) },
  }),
  TB_BaconShop_HERO_67_Buddy: figure({ // Raging Contender, ring bruiser in wraps, mace and battered buckler
    frame: 'orc', stance: 'lunge', outfit: 'sash', hat: 'bandana', height: 1.89, breadth: 1.13,
    colors: [0x8b9c58, 0xb35947, 0x835742, 0xce9f63, 0x4d4438],
    build: mace(0x7b4f43, 0x88817a, 0xa87862, 0.50), offhand: shield('buckler', 0x776456, 'cross', 0.88),
  }),
  TB_BaconShop_HERO_71_Buddy: figure({ // Jandice's Apprentice, illusionist with a mirror and open spellbook
    frame: 'human', stance: 'spell', outfit: 'robe', hat: 'hood', hair: 'braids', height: 1.83,
    colors: [0xca9687, 0x57628e, 0x785f95, 0xba9f76, 0x684d70], build: lookingGlass,
    offhand: book(0x554b77, 0xcaac7c, true),
  }),
  TB_BaconShop_HERO_72_Buddy: figure({ // Barov's Apprentice, coin bookkeeper in livery with a hand tally
    frame: 'human', stance: 'offer', outfit: 'coat', hat: 'cap', height: 1.79, breadth: 0.93,
    colors: [0xbe8c73, 0x55465f, 0x836271, 0xc3a173, 0x735047], build: abacus,
    offhand: book(0x574b60, 0xce9d60, false),
  }),
  TB_BaconShop_HERO_74_Buddy: tree(true), // Evergreen Botani
  TB_BaconShop_HERO_75_Buddy: figure({ // Lantern Tender, little elemental tending a tall caged flame and wick
    frame: 'gnome', stance: 'heave', outfit: 'robe', hat: 'hood', height: 1.54, eyes: 0xffc263, lift: 0.06, motion: 'hover',
    colors: [0xc27b57, 0x91604f, 0x7c584b, 0xcc9655, 0x763d40],
    build: lantern(0xb68654, 0xffba5e, 1.47), offhand: staff(0x8b513f, 0xd29a60, 0xffd780, 'flame'),
  }),
  TB_BaconShop_HERO_90_Buddy: figure({ // Burth, Darkmoon carnival bruiser holding a prize and striped mallet
    frame: 'ogre', stance: 'heave', outfit: 'stripes', hat: 'cap', height: 1.94, breadth: 0.92,
    colors: [0xad896d, 0x756093, 0x7c5062, 0xd3a366, 0x6a4d4f], build: hammer(0x805f74, 0xc99b66, 1.13),
    offhand: trophy(0xad7772, 0xe0b072),
  }),
  TB_BaconShop_HERO_92_Buddy: oldGod('yshaarj'), // Baby Y'Shaarj
  TB_BaconShop_HERO_93_Buddy: oldGod('nzoth'), // Baby N'Zoth
  TB_BaconShop_HERO_94_Buddy: figure({ // Ticket Collector, fan of perforated tickets and a stamped punch
    frame: 'goblin', stance: 'work', outfit: 'coat', hat: 'topHat', height: 1.59,
    colors: [0x869d64, 0x5e4c77, 0x88536e, 0xd4a05e, 0x68485e],
    build(s, g) { tickets(s, g, 0xe0a86f, 'diamond') }, offhand: ticketPunch,
  }),
  TB_BaconShop_HERO_95_Buddy: tree(false), // Wandering Treant
  BG23_353_Gt: goldenMonkey, // Golden Monkey
  BG_SCH_149: figure({ // Argent Braggart, Argent tournament knight showing off a trophy
    frame: 'human', stance: 'flourish', outfit: 'armor', hat: 'helmet', height: 1.99,
    colors: [0xc39477, 0x72663e, 0xb3ad9d, 0xe5b86c, 0x79574c], build: trophy(0xc28a4e, 0xe5bc69),
    offhand: shield('kite', 0xb1a694, 'sun', 1.03, 0xd5aa60),
  }),
  BG21_HERO_030p: replicator, // Sneed's Replicator
  BG22_HERO_001p_t1e: earth, // Element: Earth
}
