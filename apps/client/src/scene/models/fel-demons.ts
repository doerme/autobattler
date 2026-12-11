import type { Group } from 'three'
import type { Blueprint, Point, Sculpt } from '../sculpt.ts'
import { bone, brass, haft, horizontal, ink, posedArm, sides } from './tribe-parts.ts'

interface Flesh {
  skin: number
  ridge: number
  light: number
}

function demonFace(s: Sculpt, head: Group, flesh: Flesh, skull: Point, snout: number, gape: number): Group {
  const [width, height, depth] = skull
  s.ellipsoid(head, flesh.skin, [0, 0, -0.036], skull, undefined, 'hide')
  s.ellipsoid(head, flesh.ridge, [0, -height * 0.22, depth * 0.66 + snout * 0.32],
    [width * 0.69, height * 0.39, depth * 0.57 + snout * 0.63], undefined, 'hide')
  const jaw = s.joint(head, 'jaw', [0, -height * 0.5, depth * 0.2], 0, [gape, 0, 0])
  s.ellipsoid(head, ink, [0, -height * 0.53, depth * 0.66 + snout * 0.42],
    [width * 0.66, height * 0.29, depth * 0.63 + snout * 0.42])
  s.ellipsoid(jaw, flesh.ridge, [0, -height * 0.23, depth * 0.52 + snout * 0.42],
    [width * 0.65, height * 0.31, depth * 0.63 + snout * 0.52], undefined, 'hide')
  for (const side of sides) {
    const x = side * width * 0.51
    const z = depth * 0.82
    s.ellipsoid(head, ink, [x, height * 0.34, z], [width * 0.35, height * 0.22, height * 0.22], [0, side * 0.24, side * 0.27])
    s.ellipsoid(head, flesh.light, [x, height * 0.31, z + height * 0.14],
      [width * 0.23, height * 0.10, height * 0.13], [0, side * 0.24, side * 0.29], 'glow')
    s.tube(head, flesh.ridge, [[x * 0.45, height * 0.42, z + 0.022],
      [x, height * 0.51, z + 0.031], [x * 1.57, height * 0.66, z - 0.029]], [0.027, 0.033, 0.013], 'hide')
    s.disc(head, bone, [x * 0.72, -height * 0.53, depth * 1.06 + snout * 0.79], [0.022, 0.003, height * 0.44], [0.28, 0, side * 0.16])
  }
  return jaw
}

function hornPair(s: Sculpt, parent: Group, color: number, path: readonly Point[], radii: readonly number[]): void {
  for (const side of sides) s.tube(parent, color, path.map(([x, y, z]): Point => [x * side, y, z]), radii)
}

interface ImpShape extends Flesh {
  torso: Point
  height: number
  lean: Point
  skull: Point
  ears: Point
  hands: readonly [Point, Point]
  step: number
}

function imp(s: Sculpt, parent: Group, p: ImpShape) {
  const [width, rise, depth] = p.torso
  const body = s.group(parent, [0, p.height, 0], p.lean)
  s.ellipsoid(body, p.skin, [0, 0, 0], p.torso, undefined, 'hide')
  s.ellipsoid(body, p.ridge, [0, -rise * 0.19, depth * 0.57], [width * 0.68, rise * 0.68, depth * 0.63], undefined, 'hide')
  const head = s.joint(body, 'head', [0, rise * 0.82, depth * 0.28], 0, [-0.12, -0.14, -0.08])
  const jaw = demonFace(s, head, p, p.skull, 0.034, 0.12)
  const [earWidth, earRise, earSweep] = p.ears
  for (const side of sides) {
    const ear = s.group(head, [side * p.skull[0] * 0.76, 0.018, -0.06], [0, side * 0.1, 0])
    s.ribbon(ear, p.ridge, [
      [[0, 0.102, 0], [side * earWidth * 0.54, earRise * 0.63 + 0.086, earSweep * 0.52], [side * earWidth, earRise, earSweep]],
      [[0, 0.014, 0.049], [side * earWidth * 0.52, earRise * 0.62, earSweep * 0.53 + 0.042], [side * earWidth * 0.95, earRise - 0.01, earSweep + 0.008]],
      [[0, -0.078, 0.003], [side * earWidth * 0.42, earRise * 0.47 - 0.049, earSweep * 0.46], [side * earWidth * 0.84, earRise - 0.037, earSweep]],
    ], 'hide', 0.042)
    const leg = s.joint(parent, 'leg', [side * width * 0.48, p.height - rise * 0.62, -0.031], side)
    const drop = leg.position.y - 0.095
    const foot: Point = [side * width * 0.31, -drop + (side < 0 ? p.step * 0.22 : 0), side * p.step]
    s.tube(leg, p.skin, [[0, 0, 0], [foot[0] * 1.52, -drop * 0.54, foot[2] - 0.112], foot], [width * 0.45, width * 0.33, width * 0.26], 'hide')
    s.ellipsoid(leg, p.ridge, [foot[0], foot[1], foot[2] + 0.047], [width * 0.43, 0.064, 0.117], undefined, 'hide')
    for (const toe of sides) {
      const x = foot[0] + toe * width * 0.18
      s.tube(leg, bone, [[x, foot[1], foot[2] + 0.119], [x, foot[1] - 0.026, foot[2] + 0.189]], [0.024, 0.003])
    }
  }
  const arms = p.hands.map((wrist, i) => {
    const side = sides[i]
    const elbow: Point = [side * (width * 0.38 + 0.064), wrist[1] * 0.59 - 0.062, wrist[2] * 0.28 - 0.019]
    const hand = posedArm(s, body, side, p.skin, [side * width * 0.82, rise * 0.44, 0], elbow, wrist, width * 0.43 + 0.024)
    s.disc(hand, brass, [0, 0, -0.052], [0.075, 0.079, 0.041], horizontal, 'trim')
    return hand
  })
  const tail = s.joint(body, 'tail', [0, -rise * 0.6, -depth * 0.72])
  s.socket(arms[1], 'cast', [0, 0.063, 0.105])
  s.socket(head, 'impact', [0, -0.017, p.skull[2] + 0.09])
  return { body, head, jaw, tail, left: arms[0], right: arms[1] }
}

function spade(s: Sculpt, tail: Group, flesh: Flesh, path: readonly Point[], roll: number): void {
  s.tube(tail, flesh.skin, path, [0.076, 0.064, 0.045, 0.025], 'hide')
  s.relief(tail, flesh.ridge, [[-0.076, -0.059], [-0.084, 0.034], [0.019, 0.136], [0.079, 0.015], [0.059, -0.062], [0, -0.032]],
    0.036, path[path.length - 1], [0.24, -0.38, roll])
}

interface HoundShape extends Flesh {
  chest: Point
  hind: Point
  head: Point
  skull: Point
  snout: number
  stride: number
  paw: number
}

function felHound(s: Sculpt, p: HoundShape) {
  const [chest, height, front] = p.chest
  const [hips, rump, back] = p.hind
  const { root } = s
  s.ellipsoid(root, p.skin, [0, height, front], [chest, chest * 1.29, 0.46], [-0.11, 0, 0], 'hide')
  s.ellipsoid(root, p.skin, [0, rump, back], [hips, hips * 1.22, 0.43], [0.21, 0, 0], 'hide')
  s.tube(root, p.ridge, [[0, height, front + 0.08], [0, (height + rump) * 0.47, (front + back) / 2], [0, rump, back - 0.08]],
    [chest * 0.89, (chest + hips) * 0.4, hips * 0.88], 'hide')
  for (const side of sides) {
    for (const fore of sides) {
      const width = fore > 0 ? chest : hips
      const shoulder = fore > 0 ? height : rump
      const leg = s.joint(root, 'leg', [side * width * 0.72, shoulder - 0.08, fore > 0 ? front : back], side * fore)
      const z = side * fore * p.stride
      const x = side * width * (fore > 0 ? 0.35 : 0.43)
      const y = -shoulder + 0.17
      s.tube(leg, p.skin, [[0, 0, 0], [x * 1.07, y * 0.57, z * 0.64 - 0.105], [x, y, z]],
        [width * 0.55, p.paw * 0.78, p.paw * 0.55], 'hide')
      for (const toe of sides) {
        s.bevel(leg, p.ridge, [x + toe * p.paw * 0.48, y - 0.024, z + 0.049],
          [p.paw * 0.91, p.paw * 0.93, p.paw * 1.73], [0.06, toe * 0.12, 0])
      }
    }
  }
  const head = s.joint(root, 'head', p.head, 0, [0.04, -0.13, 0.045])
  const jaw = demonFace(s, head, p, p.skull, p.snout, 0.25)
  const tail = s.joint(root, 'tail', [0, rump + 0.13, back - 0.24])
  s.socket(jaw, 'impact', [0, 0.01, p.skull[2] + p.snout])
  return { head, jaw, tail }
}

function batWing(s: Sculpt, side: number, spar: number, membrane: number): void {
  const wing = s.joint(s.root, 'wing', [side * 0.23, 1.14, -0.11], side, [0.16, side * 0.16, side * 0.08])
  const elbow: Point = [side * 0.37, 0.33, -0.03]
  const wrist: Point = [side * 0.67, 0.52, -0.11]
  const claws: readonly Point[] = [[side * 1.05, 0.33, -0.14], [side * 0.88, -0.29, -0.32], [side * 0.53, -0.49, -0.30], [side * 0.15, -0.40, -0.23], [0, -0.10, 0]]
  s.tube(wing, spar, [[0, 0, 0], elbow, wrist], [0.097, 0.058, 0.045], 'hide')
  for (let i = 0; i < claws.length - 1; i++) {
    const a = claws[i]
    const b = claws[i + 1]
    s.ribbon(wing, membrane, [0.045, 0.43, 0.76, 1].map(reach => [0, 0.5, 1].map((across): Point => {
      const scallop = across === 0.5 ? 0.24 * reach * reach : 0
      const t = reach - scallop
      return [wrist[0] + (a[0] + (b[0] - a[0]) * across - wrist[0]) * t,
        wrist[1] + (a[1] + (b[1] - a[1]) * across - wrist[1]) * t,
        wrist[2] + (a[2] + (b[2] - a[2]) * across - wrist[2]) * t + scallop * 0.22]
    })), 'hide', 0.024)
    s.tube(wing, spar, [wrist, [(a[0] + wrist[0]) / 2, (a[1] + wrist[1]) / 2, (a[2] + wrist[2]) / 2], a], [0.04, 0.026, 0.005], 'hide')
  }
  s.disc(wing, brass, [side * 0.43, 0.36, -0.006], [0.075, 0.071, 0.042], [1.18, 0, -side * 0.38], 'trim')
  s.tube(wing, bone, [wrist, [side * 0.706, 0.62, -0.089], [side * 0.78, 0.66, -0.04]], [0.047, 0.024, 0.003])
}

interface GuardShape extends Flesh {
  chest: Point
  skull: Point
  waist: number
  lean: Point
  boots: number
}

function demonGuard(s: Sculpt, p: GuardShape) {
  const [width, rise, depth] = p.chest
  const body = s.group(s.root, [0, p.waist, 0], p.lean)
  s.ellipsoid(body, p.skin, [0, rise * 0.72, 0], p.chest, undefined, 'hide')
  s.ellipsoid(body, p.ridge, [0, rise * 0.38, depth * 0.57], [width * 0.73, rise * 0.68, depth * 0.58], undefined, 'hide')
  const head = s.joint(body, 'head', [0, rise * 1.51, depth * 0.38])
  const jaw = demonFace(s, head, p, p.skull, 0.039, 0.055)
  for (const side of sides) {
    const leg = s.joint(s.root, 'leg', [side * width * 0.57, p.waist + 0.04, 0], side)
    const x = side * p.boots
    const z = side * 0.18
    const y = -p.waist + 0.051
    s.tube(leg, p.skin, [[0, 0, 0], [x * 0.78, y * 0.47, z - 0.126], [x, y, z]], [width * 0.44, width * 0.34, width * 0.28], 'hide')
    for (const toe of sides) s.bevel(leg, ink, [x + toe * width * 0.15, y - 0.019, z + 0.065],
      [width * 0.28, 0.15, width * 0.59], [0.08, toe * 0.14, 0])
  }
  s.socket(jaw, 'impact', [0, 0, p.skull[2]])
  return { body, head }
}

export const felDemons = {
  BG21_004: { // Insatiable Ur'zul
    height: 2.08, span: 2.07, motion: 'prowl',
    build(s) {
      const flesh = { skin: 0x685578, ridge: 0x9b829b, light: 0xc9ff79 }
      const { head, jaw, tail } = felHound(s, { ...flesh, chest: [0.51, 0.89, 0.23], hind: [0.30, 0.65, -0.52],
        head: [0.025, 0.94, 0.73], skull: [0.36, 0.32, 0.22], snout: 0.10, stride: 0.15, paw: 0.16 })
      for (const side of sides) {
        const captive = s.group(s.root, [side * 0.34, side < 0 ? 1.26 : 1.36, side < 0 ? 0.49 : 0.21], [0.1, side * 0.53, -side * 0.42])
        demonFace(s, captive, { skin: 0x9b8778, ridge: 0x6a5663, light: 0xaaf780 }, [0.137, 0.162, 0.103], 0.012, 0.02)
        s.tube(head, bone, [[side * 0.26, 0.02, 0.021], [side * 0.42, 0.16, 0.029], [side * 0.43, 0.37, -0.09]], [0.082, 0.054, 0.006])
        s.tube(jaw, bone, [[side * 0.224, -0.1, 0.18], [side * 0.28, -0.005, 0.27], [side * 0.24, 0.157, 0.31]], [0.059, 0.04, 0.005])
        s.torus(s.root, 0x95686b, [side * 0.37, 1.04, 0.58], 0.095, 0.024, [0.16, side * 0.15, 0], 'trim')
      }
      s.tube(tail, flesh.ridge, [[0, 0, 0], [-0.12, 0.05, -0.27], [0.1, 0.33, -0.40], [0.26, 0.49, -0.37]], [0.116, 0.087, 0.04, 0.006], 'hide')
      for (const [x, z, h] of [[-0.15, 0.15, 0.36], [0.09, -0.11, 0.31], [-0.10, -0.32, 0.22]]) {
        s.facet(s.root, 0x39404e, [x, 1.13, z], [0.11, h, 0.16], [0.29, 0.08, x])
      }
    },
  },
  BG21_005: { // Famished Felbat
    height: 1.91, span: 2.09, lift: 0.19, motion: 'fly',
    build(s) {
      const flesh = { skin: 0x435b79, ridge: 0x506b86, light: 0xcaff6a }
      const { root } = s
      s.ellipsoid(root, flesh.skin, [0, 0.92, -0.061], [0.31, 0.48, 0.25], [-0.27, 0, 0], 'hide')
      s.ribbon(root, 0x909873, [
        [[-0.21, 1.19, 0.13], [0, 1.22, 0.25], [0.21, 1.19, 0.13]],
        [[-0.20, 0.98, 0.13], [0, 1.03, 0.24], [0.20, 0.98, 0.13]],
        [[-0.11, 0.65, 0.046], [0, 0.64, 0.17], [0.12, 0.65, 0.046]],
      ], 'hide', 0.06)
      const head = s.joint(root, 'head', [0, 1.32, 0.12], 0, [0.09, -0.09, 0])
      const jaw = demonFace(s, head, flesh, [0.214, 0.207, 0.185], 0.073, 0.41)
      hornPair(s, head, flesh.ridge, [[0.12, 0.12, 0], [0.25, 0.29, -0.06], [0.23, 0.46, -0.15]], [0.103, 0.081, 0.006])
      for (const side of sides) {
        batWing(s, side, 0x435675, side < 0 ? 0x527b78 : 0x4b6c7c)
        const leg = s.joint(root, 'leg', [side * 0.135, 0.68, -0.12], side)
        s.tube(leg, flesh.ridge, [[0, 0, 0], [side * 0.13, -0.21, -0.18], [side * 0.14, -0.37, -0.064]], [0.095, 0.062, 0.037], 'hide')
        for (const toe of sides) s.tube(leg, bone, [[side * 0.14 + toe * 0.032, -0.35, -0.062],
          [side * 0.14 + toe * 0.046, -0.41, 0.039], [side * 0.14 + toe * 0.036, -0.48, -0.013]], [0.032, 0.024, 0.003])
      }
      const tail = s.joint(root, 'tail', [0, 0.56, -0.12]);
      spade(s, tail, flesh, [[0, 0, 0], [0, -0.19, -0.37], [0.16, -0.08, -0.60], [0.32, 0.083, -0.63]], -0.73)
      s.socket(jaw, 'impact', [0, -0.02, 0.29])
    },
  },
  BG21_006: { // Impulsive Trickster
    height: 1.85, span: 1.93, motion: 'bound',
    build(s) {
      const flesh = { skin: 0x5581a2, ridge: 0x8574a1, light: 0x9afaff }
      const { head, tail, left, right } = imp(s, s.root, { ...flesh, torso: [0.195, 0.286, 0.18], height: 0.89,
        lean: [0.19, -0.23, -0.12], skull: [0.235, 0.219, 0.183], ears: [0.36, 0.076, -0.145],
        hands: [[-0.25, 0.14, 0.21], [0.26, -0.23, 0.19]], step: 0.24 })
      hornPair(s, head, ink, [[0.098, 0.15, -0.03], [0.189, 0.283, 0.013], [0.145, 0.36, 0.107]], [0.06, 0.041, 0.004])
      spade(s, tail, flesh, [[0, 0, 0], [-0.14, -0.11, -0.25], [-0.39, 0.055, -0.41], [-0.48, 0.30, -0.29]], 0.4)
      const heart = [[0, 0.10], [-0.081, 0.16], [-0.183, 0.118], [-0.205, 0.022], [-0.145, -0.069],
        [0, -0.19], [0.145, -0.069], [0.205, 0.022], [0.183, 0.118], [0.081, 0.16]] as const
      s.relief(left, 0x9e365c, heart, 0.14, [-0.008, 0.106, 0.10], [0.13, -0.22, 0.28], 'metal')
      s.facet(left, 0xff7fae, [-0.02, 0.112, 0.195], [0.086, 0.12, 0.034], [0, 0, 0.29], 'glow')
      s.bevel(right, 0x504366, [0.02, 0.02, 0.103], [0.15, 0.12, 0.072], [0, -0.21, -0.29], 'trim')
    },
  },
  BG21_029: { // Icky Imp
    height: 1.59, span: 1.74, motion: 'bound',
    build(s) {
      const flesh = { skin: 0xa85266, ridge: 0xc6778c, light: 0xf8b758 }
      const { body, head, tail, left, right } = imp(s, s.root, { ...flesh, torso: [0.26, 0.23, 0.224], height: 0.59,
        lean: [0.29, 0.10, 0.09], skull: [0.28, 0.208, 0.21], ears: [0.23, -0.109, -0.12],
        hands: [[-0.21, -0.28, 0.10], [0.12, -0.14, 0.30]], step: 0.09 })
      hornPair(s, head, 0x593c4e, [[0.123, 0.14, -0.063], [0.189, 0.259, -0.069], [0.252, 0.289, -0.12]], [0.076, 0.056, 0.004])
      spade(s, tail, flesh, [[0, 0, 0], [0.17, -0.07, -0.16], [0.40, 0.048, -0.20], [0.43, 0.18, -0.09]], -0.57)
      s.ellipsoid(body, 0x718740, [0, -0.16, 0.117], [0.231, 0.17, 0.176], [0.17, 0, 0], 'hide')
      for (const [hand, sign] of [[left, -1], [right, 1]] as const) {
        s.ellipsoid(hand, 0xb4b948, [sign * 0.026, -0.024, 0.044], [0.103, 0.11, 0.102], [0.17, sign * 0.30, 0], 'hide')
        s.tube(hand, 0xc8cb66, [[0, -0.026, 0.12], [sign * 0.019, -0.143, 0.126], [sign * 0.052, -0.194, 0.12]], [0.043, 0.032, 0.006], 'hide')
      }
    },
  },
  BG21_039: { // Kathra'natir
    height: 2.20, span: 2.08, motion: 'stride',
    build(s) {
      const flesh = { skin: 0x87667b, ridge: 0x574061, light: 0xffc064 }
      const { body, head } = demonGuard(s, { ...flesh, chest: [0.42, 0.46, 0.28], skull: [0.191, 0.245, 0.17],
        waist: 0.76, lean: [0.01, -0.17, 0.045], boots: 0.075 })
      hornPair(s, head, 0x402d4b, [[0.125, 0.148, -0.079], [0.299, 0.24, -0.13], [0.325, 0.419, -0.105], [0.24, 0.52, -0.027]], [0.098, 0.08, 0.042, 0.004])
      s.facet(head, 0xd3a16e, [0, 0.174, 0.162], [0.057, 0.115, 0.045], [-0.26, 0, 0], 'trim')
      s.relief(body, 0x724054, [[-0.35, 0.51], [-0.20, 0.58], [0, 0.36], [0.22, 0.60], [0.34, 0.50],
        [0.23, 0.13], [0, -0.02], [-0.23, 0.14]], 0.087, [0, 0.12, 0.246], undefined, 'metal')
      s.facet(body, brass, [0, 0.35, 0.324], [0.10, 0.16, 0.056], undefined, 'trim')
      for (const side of sides) {
        const wing = s.joint(body, 'wing', [side * 0.28, 0.43, -0.19], side, [0.23, side * 0.28, 0])
        s.ribbon(wing, 0x713953, [
          [[0, 0.02, 0], [side * 0.28, 0.70, -0.18], [side * 0.61, 0.94, -0.22]],
          [[side * 0.034, -0.15, -0.07], [side * 0.40, 0.39, -0.23], [side * 0.72, 0.53, -0.24]],
          [[side * 0.05, -0.31, -0.12], [side * 0.29, 0.12, -0.28], [side * 0.59, 0.05, -0.20]],
          [[side * 0.066, -0.45, -0.14], [side * 0.28, -0.21, -0.25], [side * 0.43, -0.3, -0.15]],
        ], 'hide', 0.045)
        s.tube(wing, flesh.ridge, [[0, 0.02, 0], [side * 0.27, 0.68, -0.15], [side * 0.61, 0.94, -0.18]], [0.095, 0.061, 0.006], 'hide')
      }
      const guard = posedArm(s, body, -1, flesh.skin, [-0.34, 0.51, 0], [-0.15, -0.32, 0.024], [-0.06, -0.34, 0.32], 0.148)
      s.relief(guard, brass, [[-0.18, 0.19], [0, 0.27], [0.18, 0.19], [0.125, -0.14], [0, -0.25], [-0.126, -0.14]],
        0.074, [0, 0.043, 0.092], [0.23, -0.24, -0.18], 'trim')
      const hand = posedArm(s, body, 1, flesh.skin, [0.34, 0.49, 0], [0.20, -0.31, -0.07], [0.25, -0.42, 0.21], 0.148)
      for (const x of [-0.05, 0.05]) s.facet(hand, bone, [x, -0.041, 0.11], [0.029, 0.104, 0.039], [-0.39, 0, x])
      s.socket(hand, 'cast', [0, -0.034, 0.126])
    },
  },
  BG23_357: { // Mind Muck
    height: 1.92, span: 1.98, motion: 'slither',
    build(s) {
      const { root } = s
      const slime = 0x665696
      const flesh = 0x946da8
      s.lathe(root, slime, [0, 0, 0], [[0, 0.02], [0.39, 0.02], [0.49, 0.104], [0.43, 0.26], [0.28, 0.54], [0.25, 0.88], [0.34, 1.13], [0.22, 1.32], [0, 1.36]], undefined, 'hide')
      const head = s.joint(root, 'head', [0, 1.05, 0.16], 0, [0.05, -0.17, 0])
      s.ellipsoid(head, flesh, [0, 0.005, 0.105], [0.32, 0.28, 0.21], undefined, 'hide')
      s.ellipsoid(head, 0xe6a5b4, [0.018, 0.042, 0.249], [0.224, 0.165, 0.113])
      s.ellipsoid(head, 0xa9327a, [0.045, 0.036, 0.344], [0.098, 0.113, 0.038], undefined, 'glow')
      s.ellipsoid(head, ink, [0.052, 0.033, 0.375], [0.034, 0.072, 0.014])
      s.tube(head, 0x544070, [[-0.24, 0.07, 0.253], [-0.165, 0.19, 0.311], [0.04, 0.231, 0.312], [0.22, 0.125, 0.282]], [0.047, 0.044, 0.046, 0.028], 'hide')
      s.facet(head, brass, [0.04, 0.267, 0.154], [0.088, 0.099, 0.051], [0.10, 0, 0.16], 'trim')
      for (const side of sides) {
        const feeler = s.joint(root, 'arm', [side * 0.27, 0.36, -0.04], side)
        s.tube(feeler, slime, [[0, 0, 0], [side * 0.39, 0.044, 0.12], [side * 0.55, 0.32 + side * 0.15, 0.26],
          [side * 0.39, 0.52 + side * 0.17, 0.34], [side * 0.30, 0.41 + side * 0.17, 0.39]], [0.158, 0.13, 0.082, 0.045, 0.009], 'hide')
        s.ellipsoid(root, flesh, [side * 0.25, 0.35, 0.19], [0.139, 0.238, 0.139], [-0.32, 0, side * 0.31], 'hide')
      }
      s.socket(head, 'cast', [0.041, 0.05, 0.39])
      s.socket(head, 'impact', [0, -0.143, 0.241])
    },
  },
  BG23_361: { // Legion Overseer
    height: 2.12, span: 2.02, motion: 'stride',
    build(s) {
      const flesh = { skin: 0x78558c, ridge: 0x4b3d69, light: 0xb8ff71 }
      const { body, head } = demonGuard(s, { ...flesh, chest: [0.455, 0.36, 0.257], skull: [0.238, 0.198, 0.187],
        waist: 0.77, lean: [0.11, 0.12, -0.07], boots: 0.153 })
      hornPair(s, head, bone, [[0.163, 0.072, -0.077], [0.303, 0.161, -0.112], [0.341, 0.34, -0.18]], [0.076, 0.057, 0.005])
      for (const side of sides) {
        s.relief(body, 0x423451, [[-0.22, -0.07], [-0.19, 0.17], [0.032, 0.18], [0.21, 0.07], [0.18, -0.14]],
          0.25, [side * 0.40, 0.39, 0.025], [0.08, side * 0.22, side * -0.22], 'metal')
        s.facet(body, bone, [side * 0.46, 0.58, -0.035], [0.073, 0.14, 0.078], [0.02, 0.05, side * -0.38], 'metal')
      }
      s.bevel(body, brass, [0, 0.02, 0.295], [0.27, 0.123, 0.083], [0.10, 0, -0.08], 'trim')
      s.ribbon(body, 0x783752, [
        [[-0.158, -0.02, 0.31], [0, -0.006, 0.34], [0.158, -0.02, 0.31]],
        [[-0.134, -0.26, 0.30], [0, -0.27, 0.371], [0.113, -0.24, 0.312]],
        [[-0.109, -0.43, 0.22], [-0.007, -0.47, 0.282], [0.10, -0.38, 0.23]],
      ], 'cloth', 0.04)
      const grip = posedArm(s, body, 1, flesh.skin, [0.38, 0.34, 0], [0.19, -0.29, 0.044], [0.26, -0.16, 0.29], 0.162)
      const halberd = s.group(grip, [0, 0, 0.071], [0.28, -0.1, -0.25])
      haft(s, halberd, -0.69, 0.67, 0.044)
      s.relief(halberd, 0x878ba5, [[-0.07, -0.15], [0.041, -0.014], [0.268, 0.018], [0.297, 0.238],
        [0.107, 0.171], [0.02, 0.341], [-0.065, 0.18]], 0.093, [0, 0.54, 0], undefined, 'metal')
      s.facet(halberd, 0xc0fe6f, [0.039, 0.63, 0.064], [0.036, 0.132, 0.021], [0, 0, -0.22], 'glow')
      posedArm(s, body, -1, flesh.skin, [-0.38, 0.33, 0.019], [-0.14, -0.25, 0.063], [-0.26, -0.43, 0.155], 0.154)
      s.socket(halberd, 'cast', [0.03, 0.77, 0.042])
    },
  },
  BG24_009: { // Picky Eater
    height: 1.73, span: 1.95, motion: 'prowl',
    build(s) {
      const flesh = { skin: 0xb26745, ridge: 0x6c4b56, light: 0xe2f57a }
      const { head, tail } = felHound(s, { ...flesh, chest: [0.33, 0.64, 0.21], hind: [0.25, 0.51, -0.52],
        head: [0.025, 0.63, 0.55], skull: [0.257, 0.21, 0.164], snout: 0.106, stride: 0.14, paw: 0.12 })
      for (const side of sides) {
        s.tube(head, flesh.ridge, [[side * 0.19, 0.096, -0.009], [side * 0.42, 0.245, -0.15],
          [side * 0.46, 0.42, -0.095], [side * 0.37, 0.40, 0.12]], [0.10, 0.078, 0.042, 0.006], 'hide')
        s.facet(head, 0xa9d55a, [side * 0.44, 0.35, -0.004], [0.049, 0.084, 0.057], [0.5, side * 0.23, 0], 'glow')
      }
      s.torus(s.root, brass, [0, 0.58, 0.41], 0.273, 0.039, [-0.33, 0.14, 0.02], 'trim')
      s.facet(s.root, 0x8bd752, [0, 0.38, 0.607], [0.074, 0.081, 0.049], [0, 0.15, 0.08], 'glow')
      spade(s, tail, flesh, [[0, 0, 0], [0.09, 0.04, -0.16], [0.25, 0.24, -0.25], [0.41, 0.27, -0.18]], -0.94)
    },
  },
  BG25_042: { // Felstomper
    height: 2.08, span: 2.08, motion: 'prowl',
    build(s) {
      const flesh = { skin: 0x53664f, ridge: 0x395246, light: 0xbdff5f }
      const { head, jaw, tail } = felHound(s, { ...flesh, chest: [0.47, 0.99, 0.13], hind: [0.39, 0.70, -0.49],
        head: [0, 0.99, 0.59], skull: [0.34, 0.282, 0.244], snout: 0.071, stride: 0.23, paw: 0.223 })
      hornPair(s, head, 0xaca581, [[0.24, 0.08, 0.055], [0.42, 0.17, 0.10], [0.53, 0.36, 0.05], [0.45, 0.49, -0.12]], [0.117, 0.093, 0.056, 0.005])
      hornPair(s, jaw, bone, [[0.19, -0.08, 0.21], [0.28, -0.04, 0.30], [0.35, 0.064, 0.39]], [0.058, 0.037, 0.004])
      s.relief(head, 0x515655, [[-0.24, 0.05], [-0.16, 0.22], [0.03, 0.3], [0.19, 0.182], [0.24, 0.054], [0, 0.016]],
        0.079, [0, 0.064, 0.15], [-0.34, 0, 0], 'metal')
      s.facet(head, brass, [0.016, 0.233, 0.222], [0.07, 0.09, 0.034], [0, 0, 0.19], 'trim')
      for (const [x, y, z, width] of [[0, 1.33, 0.11, 0.27], [0.10, 1.26, -0.21, 0.26], [-0.07, 1.13, -0.48, 0.20]]) {
        s.facet(s.root, 0x607957, [x, y, z], [width, 0.30, 0.21], [0.38, 0.12, x * 3.1], 'metal')
        s.facet(s.root, 0xb0ef4f, [x, y + 0.15, z + 0.117], [width * 0.29, 0.117, 0.036], [0.49, 0, x * 3.1], 'glow')
      }
      s.tube(tail, flesh.skin, [[0, 0, 0], [-0.14, 0.10, -0.24], [-0.17, 0.29, -0.36]], [0.15, 0.086, 0.026], 'hide')
    },
  },
  BG25_520: { // Leeching Felhound
    height: 1.93, span: 2.01, motion: 'stalk',
    build(s) {
      const flesh = { skin: 0x894b67, ridge: 0x4b3557, light: 0xff783e }
      const { head, jaw, tail } = felHound(s, { ...flesh, chest: [0.39, 0.75, 0.16], hind: [0.26, 0.72, -0.54],
        head: [-0.067, 0.68, 0.53], skull: [0.265, 0.198, 0.155], snout: 0.205, stride: 0.22, paw: 0.13 })
      for (const side of sides) {
        const x = side * 0.20
        s.tube(head, flesh.ridge, [[x, 0.104, -0.047], [side * 0.41, 0.25, -0.08], [side * 0.45, 0.54, 0.15],
          [side * 0.31, 0.49, 0.32], [side * 0.27, 0.30, 0.39]], [0.112, 0.086, 0.063, 0.048, 0.019], 'hide')
        s.tube(head, 0xe27358, [[side * 0.43, 0.38, 0.024], [side * 0.447, 0.49, 0.15], [side * 0.36, 0.48, 0.30]], [0.024, 0.029, 0.019], 'glow')
        s.tube(jaw, bone, [[x * 0.67, -0.092, 0.23], [x * 0.92, -0.142, 0.40], [x * 0.77, 0.018, 0.46]], [0.043, 0.044, 0.004])
      }
      s.relief(s.root, 0x715469, [[-0.24, -0.10], [-0.27, 0.086], [-0.12, 0.19], [0.16, 0.16], [0.25, 0.055], [0.21, -0.11]],
        0.12, [0.028, 1.05, -0.04], [-1.20, 0.08, -0.18], 'trim')
      for (const x of [-0.12, 0.12]) s.facet(s.root, 0xf58066, [x, 1.15, -0.034], [0.045, 0.085, 0.105], [0.23, x, 0], 'glow')
      s.tube(tail, flesh.ridge, [[0, 0, 0], [0.10, 0.05, -0.24], [0.31, 0.21, -0.28], [0.42, 0.13, -0.25]], [0.103, 0.076, 0.05, 0.009], 'hide')
    },
  },
  BG25_807: { // Mecha-Jaraxxus
    height: 2.24, span: 2.09, motion: 'stride',
    build(s) {
      const { root } = s
      const alloy = 0x6e5b79
      const hot = 0xc2ff61
      const chest = s.group(root, [0, 1.16, 0], [0.05, -0.13, -0.04])
      s.relief(chest, alloy, [[-0.46, 0.33], [-0.25, 0.48], [0.26, 0.48], [0.47, 0.3],
        [0.32, -0.05], [0.19, -0.28], [-0.22, -0.28], [-0.36, -0.03]], 0.44, [0, 0, 0], undefined, 'metal')
      const ring = s.group(chest, [0, 0.17, 0.255]);
      s.torus(ring, brass, [0, 0, 0], 0.18, 0.042, undefined, 'trim')
      s.disc(ring, 0x2e323e, [0, 0, -0.024], [0.164, 0.164, 0.092], horizontal, 'metal')
      s.facet(ring, hot, [0, 0, 0.05], [0.13, 0.15, 0.061], [0.21, 0, 0.22], 'glow')
      const head = s.joint(chest, 'head', [0, 0.53, 0.065])
      s.bevel(head, 0x875974, [0, 0.071, 0], [0.42, 0.39, 0.32], [0.04, 0, 0], 'metal')
      const jaw = s.joint(head, 'jaw', [0, -0.07, 0.05])
      s.bevel(jaw, 0x46394e, [0, -0.055, 0.071], [0.32, 0.136, 0.239], undefined, 'metal')
      for (const side of sides) {
        s.bevel(head, hot, [side * 0.115, 0.095, 0.168], [0.14, 0.044, 0.04], [0, side * 0.16, side * 0.25], 'glow')
        s.bevel(jaw, brass, [side * 0.091, -0.03, 0.187], [0.045, 0.082, 0.039], [0.13, 0, -side * 0.13], 'trim')
        const leg = s.joint(root, 'leg', [side * 0.225, 0.955, 0], side)
        const z = side * 0.14
        s.bevel(leg, alloy, [side * 0.055, -0.26, z * 0.4], [0.26, 0.45, 0.25], [0.19, 0, side * 0.20], 'metal')
        s.disc(leg, brass, [side * 0.087, -0.48, z], [0.138, 0.138, 0.27], [0, 0, 1.57], 'trim')
        s.bevel(leg, 0x3e3d4b, [side * 0.108, -0.76, z + 0.06], [0.33, 0.32, 0.42], [-0.038, side * 0.13, 0], 'metal')
      }
      hornPair(s, head, alloy, [[0.17, 0.17, -0.06], [0.30, 0.24, -0.083], [0.36, 0.43, -0.02]], [0.095, 0.075, 0.017])
      const cannon = s.joint(chest, 'arm', [0.435, 0.26, 0.012], 1, [-0.20, -0.08, 0.11])
      s.bevel(cannon, alloy, [0.13, -0.14, 0], [0.32, 0.51, 0.33], [0.12, 0, 0.33], 'metal')
      s.bevel(cannon, 0x4c405f, [0.18, -0.30, 0.26], [0.39, 0.35, 0.57], [0.06, -0.02, 0], 'metal')
      s.torus(cannon, brass, [0.18, -0.304, 0.55], 0.142, 0.037, undefined, 'trim')
      s.disc(cannon, hot, [0.18, -0.304, 0.543], [0.103, 0.103, 0.062], horizontal, 'glow')
      const claw = s.joint(chest, 'arm', [-0.44, 0.29, 0], -1, [0.12, 0.04, -0.12])
      s.bevel(claw, alloy, [-0.15, -0.24, 0.10], [0.31, 0.66, 0.31], [-0.33, 0, -0.27], 'metal')
      for (const x of [-0.28, -0.14, -0.01]) {
        s.relief(claw, 0x8c848b, [[-0.054, 0.095], [0.058, 0.088], [0.062, -0.075], [0.015, -0.21], [-0.028, -0.119]],
          0.095, [x, -0.56, 0.26], [-0.3, 0, 0.17], 'metal')
      }
      s.socket(cannon, 'cast', [0.18, -0.304, 0.64])
      s.socket(ring, 'impact', [0, 0, 0.10])
    },
  },
  BGS_204: { // Bigfernal
    height: 2.18, span: 2.08, motion: 'plant',
    build(s) {
      const { root } = s
      const rock = 0x4e5554
      const fel = 0xadf74c
      s.bevel(root, 0x4c6d47, [0, 0.95, 0.01], [0.70, 0.51, 0.55], [0.03, 0.15, 0], 'hide')
      s.relief(root, rock, [[-0.54, 0.22], [-0.32, 0.45], [0.23, 0.5], [0.48, 0.25], [0.36, -0.18],
        [0.13, -0.38], [-0.25, -0.28], [-0.48, -0.06]], 0.58, [0, 1.29, 0.02], [0.02, -0.06, -0.11])
      s.relief(root, fel, [[-0.26, 0.16], [-0.06, 0.074], [0.042, 0.21], [0.019, 0.041], [0.23, 0.025],
        [0.002, -0.026], [-0.11, -0.24], [-0.12, -0.015]], 0.027, [0, 1.30, 0.342], [0, 0, -0.13], 'glow')
      const head = s.joint(root, 'head', [0, 1.70, 0.13]);
      s.bevel(head, 0x69715e, [0, 0.045, 0], [0.52, 0.36, 0.37], [-0.16, 0.13, 0.08])
      s.relief(head, fel, [[-0.19, 0.084], [-0.07, 0.036], [0.15, 0.085], [0.177, 0.018], [-0.002, -0.043], [-0.177, 0.019]],
        0.026, [0, 0.07, 0.194], [0, 0.11, 0.08], 'glow')
      for (const side of sides) {
        const arm = s.joint(root, 'arm', [side * 0.43, 1.43, 0.02], side, [-side * 0.24, 0, side * 0.10])
        s.bevel(arm, rock, [side * 0.145, -0.17, -0.021], [0.37, 0.47, 0.37], [0.04, side * 0.22, side * 0.37])
        s.disc(arm, 0x829c54, [side * 0.24, -0.36, 0.11], [0.184, 0.203, 0.115], [-0.8, 0, side * 0.22], 'trim')
        s.bevel(arm, 0x637767, [side * 0.28, -0.43, 0.25], [0.36, 0.37, 0.40], [-0.85, side * 0.1, side * -0.23])
        s.facet(arm, fel, [side * 0.33, 0.049, -0.07], [0.135, 0.31, 0.129], [0.31, 0, side * -0.49], 'glow')
        const leg = s.joint(root, 'leg', [side * 0.255, 0.84, -0.064], side)
        s.bevel(leg, rock, [side * 0.119, -0.27, side * 0.10], [0.35, 0.54, 0.33], [0.16, side * 0.1, side * 0.30])
        s.bevel(leg, 0x677063, [side * 0.16, -0.59, side * 0.10 + 0.083], [0.385, 0.34, 0.48], [0.02, side * 0.22, side * 0.05])
      }
      s.socket(head, 'impact', [0, 0, 0.26])
    },
  },
  BG_AV_309: { // Piggyback Imp
    height: 2.12, span: 1.96, motion: 'bound',
    build(s) {
      const carrier = { skin: 0x5f709e, ridge: 0x8274a0, light: 0xffb683 }
      const { body, head, tail } = imp(s, s.root, { ...carrier, torso: [0.256, 0.35, 0.236], height: 0.86,
        lean: [0.33, -0.21, 0.08], skull: [0.246, 0.204, 0.178], ears: [0.31, 0.033, -0.11],
        hands: [[-0.19, -0.16, 0.21], [0.23, 0.05, 0.29]], step: 0.19 })
      hornPair(s, head, bone, [[0.11, 0.137, -0.04], [0.164, 0.238, -0.08], [0.128, 0.28, -0.153]], [0.063, 0.046, 0.004])
      spade(s, tail, carrier, [[0, 0, 0], [-0.16, -0.02, -0.24], [-0.39, 0.17, -0.34], [-0.49, 0.36, -0.22]], 0.74)
      const saddle = s.group(body, [0, 0.30, -0.19], [0.06, 0, -0.15])
      s.bevel(saddle, 0x8a514f, [0, 0, -0.026], [0.42, 0.20, 0.31], undefined, 'cloth')
      s.bevel(saddle, brass, [0, 0.1, -0.01], [0.38, 0.054, 0.28], undefined, 'trim')
      const rider = s.joint(saddle, 'crest', [0.023, 0.17, -0.035])
      s.ellipsoid(rider, 0x8872a7, [0, 0.11, 0], [0.15, 0.207, 0.137], undefined, 'hide')
      const riderHead = s.joint(rider, 'head', [0, 0.292, 0.049], 0, [-0.1, 0.23, -0.13])
      const purple = { skin: 0x9b7bb6, ridge: 0x6d4b8b, light: 0xf6b5fb }
      demonFace(s, riderHead, purple, [0.172, 0.167, 0.123], 0.018, 0.02)
      hornPair(s, riderHead, purple.ridge, [[0.108, 0.071, 0], [0.245, 0.148, -0.047], [0.235, 0.255, -0.084]], [0.068, 0.051, 0.005])
      posedArm(s, rider, -1, purple.skin, [-0.105, 0.13, 0], [-0.10, -0.078, 0.10], [-0.10, -0.20, 0.25], 0.066)
      const wave = posedArm(s, rider, 1, purple.skin, [0.10, 0.15, 0], [0.16, 0.087, 0.05], [0.21, 0.23, 0.17], 0.068)
      s.relief(wave, 0xaf6289, [[-0.055, -0.135], [0.057, 0.02], [0.12, 0.15], [0.161, 0.078], [0.034, -0.051]],
        0.033, [0.08, 0.113, 0.034], [0, -0.16, -0.30], 'cloth')
    },
  },
  BG_DMF_533: { // Ring Matron
    height: 2.21, span: 2.03, motion: 'stride',
    build(s) {
      const flesh = { skin: 0xa85e80, ridge: 0x723c62, light: 0xffbb71 }
      const { body, head } = demonGuard(s, { ...flesh, chest: [0.309, 0.42, 0.246], skull: [0.194, 0.241, 0.174],
        waist: 0.80, lean: [-0.04, -0.26, 0.09], boots: 0.06 })
      const gown = s.group(body, [0, -0.01, -0.052]);
      gown.scale.z = 0.78
      s.lathe(gown, 0x773350, [0, 0, 0], [[0.44, -0.57], [0.43, -0.47], [0.295, -0.27], [0.233, 0.01], [0.25, 0.21], [0.292, 0.34]], undefined, 'cloth')
      s.lathe(gown, 0xc15a5b, [0, 0, 0], [[0.454, -0.58], [0.446, -0.53], [0.429, -0.49]], undefined, 'trim')
      hornPair(s, head, 0x633449, [[0.123, 0.133, -0.092], [0.24, 0.27, -0.065], [0.23, 0.43, 0.04], [0.169, 0.47, 0.12]], [0.083, 0.067, 0.044, 0.006])
      s.relief(head, brass, [[-0.161, 0.019], [-0.119, 0.132], [0, 0.075], [0.115, 0.134], [0.154, 0.015], [0, -0.003]],
        0.048, [0, 0.124, 0.176], undefined, 'trim')
      const left = posedArm(s, body, -1, flesh.skin, [-0.266, 0.49, 0.02], [-0.20, -0.21, 0.07], [-0.24, -0.08, 0.29], 0.113)
      const hoop = s.group(left, [-0.22, 0.05, 0.055], [0.14, -0.39, 0.16]);
      s.torus(hoop, 0xad554a, [0, 0, 0], 0.333, 0.043, undefined, 'trim')
      for (const [x, y, roll] of [[-0.301, 0.127, 0.27], [0.193, 0.248, -0.25], [0.012, 0.322, -0.09]]) {
        s.tube(hoop, 0xff8a53, [[x, y, 0], [x - roll * 0.20, y + 0.145, 0.046], [x - roll * 0.36, y + 0.27, -0.012]], [0.073, 0.041, 0.005], 'glow')
      }
      const right = posedArm(s, body, 1, flesh.skin, [0.25, 0.49, 0], [0.12, -0.29, -0.07], [0.17, -0.27, 0.31], 0.109)
      const baton = s.group(right, [0, 0, 0.06], [0.21, 0.04, -0.60])
      haft(s, baton, -0.34, 0.39, 0.035)
      s.facet(baton, 0xfbb26d, [0, 0.43, 0], [0.071, 0.154, 0.072], undefined, 'glow')
      s.socket(baton, 'cast', [0, 0.45, 0.03])
    },
  },
  TB_BaconShop_HERO_37_Buddy: { // Kil'rek
    height: 1.76, span: 1.88, motion: 'bound',
    build(s) {
      const flesh = { skin: 0x9a497b, ridge: 0x77436d, light: 0xffa96c }
      const { body, head, tail, right } = imp(s, s.root, { ...flesh, torso: [0.201, 0.329, 0.181], height: 0.77,
        lean: [-0.10, 0.19, -0.11], skull: [0.192, 0.214, 0.176], ears: [0.29, 0.169, -0.092],
        hands: [[-0.26, -0.12, 0.058], [0.19, 0.20, 0.24]], step: 0.14 })
      hornPair(s, head, 0x5c3d72, [[0.076, 0.15, -0.084], [0.155, 0.31, -0.10], [0.10, 0.45, -0.11]], [0.073, 0.06, 0.004])
      s.torus(body, brass, [0, 0.197, 0.057], 0.16, 0.031, [1.37, -0.09, -0.17], 'trim')
      s.facet(body, 0xffa76c, [0.008, 0.098, 0.235], [0.061, 0.104, 0.033], [0.02, 0, 0.12], 'glow')
      spade(s, tail, flesh, [[0, 0, 0], [0.22, 0.02, -0.21], [0.43, 0.20, -0.26], [0.40, 0.44, -0.18]], -0.18)
      const flame = s.joint(right, 'crest', [0.05, 0.076, 0.12], 1)
      s.tube(flame, 0xd4497e, [[0, 0, 0], [0.044, 0.118, 0.027], [-0.023, 0.25, 0.066], [0.103, 0.39, 0.14]], [0.099, 0.12, 0.078, 0.005], 'hide')
      s.facet(flame, 0xffad6b, [0.03, 0.124, 0.102], [0.063, 0.119, 0.056], [0.17, 0, -0.17], 'glow')
    },
  },
  BG_AV_309t: { // Backpiggy Imp
    height: 1.53, span: 1.70, motion: 'bound',
    build(s) {
      const flesh = { skin: 0x8877b5, ridge: 0x6b569d, light: 0xffbbef }
      const { head, tail, right, left } = imp(s, s.root, { ...flesh, torso: [0.168, 0.219, 0.161], height: 0.57,
        lean: [-0.16, 0.29, -0.17], skull: [0.216, 0.207, 0.171], ears: [0.34, 0.14, -0.04],
        hands: [[-0.25, 0.14, 0.17], [0.26, 0.18, 0.14]], step: 0.21 })
      hornPair(s, head, 0x504267, [[0.092, 0.144, -0.04], [0.208, 0.21, -0.147], [0.227, 0.28, -0.201]], [0.069, 0.045, 0.004])
      spade(s, tail, flesh, [[0, 0, 0], [-0.13, 0.04, -0.18], [-0.28, 0.173, -0.29], [-0.37, 0.103, -0.39]], 1.30)
      for (const hand of [left, right]) {
        for (const x of [-0.047, 0, 0.047]) s.tube(hand, bone, [[x, 0.037, 0.061], [x * 1.29, 0.106, 0.088],
          [x * 1.25, 0.147, 0.054]], [0.022, 0.018, 0.003])
      }
    },
  },
  BG_DMF_533t: { // Fiery Imp
    height: 1.63, span: 1.76, lift: 0.11, motion: 'bound',
    build(s) {
      const flesh = { skin: 0x9c416d, ridge: 0xca526c, light: 0xffda8c }
      const { body, head, tail, left } = imp(s, s.root, { ...flesh, torso: [0.208, 0.27, 0.171], height: 0.69,
        lean: [0.29, -0.10, 0.21], skull: [0.227, 0.177, 0.171], ears: [0.24, 0.23, -0.13],
        hands: [[-0.18, 0.17, 0.31], [0.27, -0.21, 0.10]], step: 0.19 })
      hornPair(s, head, 0xec7659, [[0.122, 0.115, -0.04], [0.16, 0.28, -0.10], [0.22, 0.42, -0.20]], [0.071, 0.055, 0.004])
      const crest = s.joint(head, 'crest', [0, 0.13, -0.09]);
      s.tube(crest, 0xff8656, [[0, 0, 0], [-0.025, 0.155, 0.012], [0.045, 0.29, -0.07], [0.013, 0.41, -0.097]], [0.117, 0.113, 0.055, 0.004], 'glow')
      s.facet(body, brass, [0, 0.019, 0.208], [0.083, 0.143, 0.037], [0.18, 0, -0.18], 'trim')
      s.tube(tail, 0xce5168, [[0, 0, 0], [0.17, -0.04, -0.19], [0.39, 0.14, -0.31], [0.31, 0.34, -0.35]], [0.103, 0.077, 0.065, 0.006], 'hide')
      s.tube(left, 0xffad60, [[0, 0.023, 0.084], [-0.097, 0.099, 0.15], [-0.133, 0.275, 0.095]], [0.096, 0.071, 0.004], 'glow')
    },
  },
} satisfies Record<string, Blueprint>
