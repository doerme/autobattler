import type { Blueprint, Point, Sculpt } from '../sculpt.ts'
import { bone, brass, haft, horizontal, ink, posedArm, sides } from './tribe-parts.ts'

interface MurlocShape {
  skin: number
  belly: number
  fin: number
  iris: number
  torso: Point
  skull: Point
  lean: Point
  perch: number
  stride: number
  gaze: Point
  maw: number
  reach: readonly [Point, Point]
  frill: readonly [number, number, number]
  patch?: true
}

function murloc(s: Sculpt, p: MurlocShape) {
  const { root } = s
  const [width, rise, depth] = p.torso
  const body = s.group(root, [0, p.perch, 0], p.lean)
  s.ellipsoid(body, p.skin, [0, 0, -0.045], p.torso, undefined, 'hide')
  s.ellipsoid(body, p.belly, [0, -rise * 0.11, depth * 0.56], [width * 0.76, rise * 0.71, depth * 0.58], [0.04, 0, 0], 'hide')
  const head = s.joint(body, 'head', [0, rise * 0.80, depth * 0.40], 0, p.gaze)
  const [w, h, z] = p.skull
  s.ellipsoid(head, p.skin, [0, 0.014, -0.04], p.skull, undefined, 'hide')
  s.ellipsoid(head, p.belly, [0, -h * 0.34, z * 0.78], [w * 0.73, h * 0.43, z * 0.39], [-0.15, 0, 0], 'hide')
  s.ellipsoid(head, ink, [0, -h * 0.51, z * 0.91 + 0.028], [w * 0.68, p.maw, z * 0.37])
  const jaw = s.joint(head, 'jaw', [0, -h * 0.57, z * 0.44], 0, [p.maw * 1.9, 0, 0])
  s.ellipsoid(jaw, p.belly, [0, -p.maw * 0.51, z * 0.48], [w * 0.72, h * 0.29, z * 0.48], undefined, 'hide')

  for (const side of sides) {
    const eye = s.group(head, [side * w * 0.71, h * 0.32, z * 0.64], [-0.07, side * 0.42, -side * 0.15])
    const radius = w * 0.335
    s.ellipsoid(eye, p.skin, [0, 0, 0], [radius * 1.15, radius * 1.14, radius * 0.88], undefined, 'hide')
    if (p.patch && side < 0) {
      s.ellipsoid(eye, 0x413744, [0, 0, 0.055], [radius, radius * 0.94, radius * 0.65], undefined, 'cloth')
      s.tube(head, 0x604746, [[-w * 0.94, -0.008, 0.039], [-w * 0.78, h * 0.42, z * 0.78],
        [-w * 0.43, h * 0.66, z * 0.7], [0.009, h * 0.87, z * 0.28]], [0.026, 0.027, 0.024, 0.019], 'cloth')
      s.facet(eye, brass, [0, 0, 0.113], [0.041, 0.039, 0.021], [0, 0, -0.20], 'trim')
    } else {
      s.ellipsoid(eye, p.iris, [0, -0.008, radius * 0.46], [radius * 0.86, radius * 0.86, radius * 0.48])
      s.ellipsoid(eye, ink, [-side * radius * 0.17, -0.008, radius * 0.88], [radius * 0.38, radius * 0.57, radius * 0.18])
      s.ellipsoid(eye, 0xffebc4, [-side * radius * 0.27 - 0.013, radius * 0.22, radius], [0.022, 0.022, 0.013])
    }
    const toothX = side * w * 0.40
    s.disc(head, bone, [toothX, -h * 0.49, z * 1.14], [0.036, 0.004, 0.10], [0.10, 0, side * 0.22]);
    s.disc(jaw, bone, [toothX * 0.53, -0.017, z * 0.88], [0.006, 0.027, 0.079], [0.17, 0, side * 0.18]);

    const leg = s.joint(root, 'leg', [side * width * 0.54, p.perch - rise * 0.58, 0.018], side)
    const x = side * width * (side > 0 ? 0.63 : 0.46)
    const y = -leg.position.y + 0.085
    const step = side * p.stride
    s.tube(leg, p.skin, [[0, 0, 0], [x * 1.08, y * 0.46, step - 0.116], [x, y, step]], [width * 0.40, width * 0.31, width * 0.25], 'hide')
    const web = s.group(leg, [x, y - 0.026, step], [0, side * 0.21, 0])
    const toe = Math.max(width * 0.54, 0.139)
    s.ribbon(web, p.belly, [
      [[-toe * 0.48, 0.028, -0.045], [0, 0.061, -0.054], [toe * 0.48, 0.028, -0.045]],
      [[-toe * 0.75, 0.065, 0.056], [0, 0.103, 0.083], [toe * 0.75, 0.065, 0.053]],
      [[-toe, -0.006, 0.205], [0, -0.023, 0.275], [toe, -0.006, 0.205]],
    ], 'hide', 0.061)
    for (const digit of [-1, 0, 1]) s.tube(web, p.skin, [[digit * toe * 0.35, 0.035, 0.026],
      [digit * toe * 0.79, 0.024, 0.149], [digit * toe, -0.01, 0.231 + (1 - Math.abs(digit)) * 0.059]], [0.036, 0.033, 0.012], 'hide')
  }

  const crest = s.joint(head, 'crest', [0, h * 0.6, -0.126], 0, [-0.12, -0.07, 0]);
  const [height, spread, sweep] = p.frill
  s.ribbon(crest, p.fin, [
    [[-spread * 0.9, -0.123, 0], [-spread * 0.84, height * 0.49, -0.033], [-spread, height * 0.62, sweep * 0.63]],
    [[-spread * 0.26, -0.082, -0.01], [-spread * 0.43, height * 0.59, 0.047], [-spread * 0.26, height, sweep]],
    [[spread * 0.30, -0.057, 0.01], [spread * 0.33, height * 0.61, 0.049], [spread * 0.36, height * 0.85, sweep * 0.83]],
    [[spread * 0.87, -0.113, -0.015], [spread * 0.88, height * 0.37, -0.029], [spread, height * 0.55, sweep * 0.66]],
  ], 'hide', 0.047)
  for (const side of sides) {
    s.tube(crest, p.belly, [[side * spread * 0.30, -0.031, 0.028], [side * spread * 0.44, height * 0.49, 0.04],
      [side * spread * 0.30, height * 0.80, sweep * 0.84]], [0.029, 0.026, 0.009], 'hide')
    const gill = s.group(head, [side * w * 0.88, -h * 0.14, -0.058], [0.3, side * 0.29, side * 0.12]);
    s.relief(gill, p.fin, [[0, -0.096], [side * 0.086, 0.084], [side * spread * 0.88, 0.16], [side * spread * 1.04, 0.049],
      [side * spread * 0.93, -0.076], [side * 0.068, -0.13]], 0.034, [0, 0, 0], undefined, 'hide')
  }
  const arms = p.reach.map((wrist, i) => {
    const sign = sides[i]
    const hand = posedArm(s, body, sign, p.skin, [sign * width * 0.79, rise * 0.42, 0.02],
      [sign * (width * 0.41 + 0.034), wrist[1] * 0.52 - 0.056, wrist[2] * 0.44 - 0.014], wrist, width * 0.4 + 0.021)
    s.disc(hand, brass, [0, 0.014, -0.045], [width * 0.27 + 0.027, width * 0.26 + 0.025, 0.043], [1.22, 0, sign * 0.32], 'trim')
    return hand
  })
  s.socket(head, 'impact', [0, 0.01, z * 1.20])
  s.socket(arms[1], 'cast', [0.025, 0.054, 0.118])
  return { body, head, crest, left: arms[0], right: arms[1] }
}

export const murlocCrews = {
  BG21_010: { // Swolefin
    height: 2.14, span: 2.06, motion: 'stride',
    build(s) {
      const { body, head, right, left } = murloc(s, { skin: 0x5485a0, belly: 0xc5a584, fin: 0xaa6970, iris: 0xf8be65,
        torso: [0.48, 0.47, 0.30], skull: [0.327, 0.213, 0.239], lean: [0.08, -0.14, -0.08], perch: 1.00, stride: 0.12,
        gaze: [-0.08, 0.14, 0.087], maw: 0.048, reach: [[-0.30, 0.035, 0.19], [0.285, 0.153, 0.22]], frill: [0.2, 0.27, -0.10] })
      for (const side of sides) {
        s.ellipsoid(body, 0x729bb0, [side * 0.202, 0.154, 0.213], [0.212, 0.176, 0.131], [0.10, side * 0.22, -side * 0.31], 'hide')
        s.tube(head, 0xbd786e, [[side * 0.072, 0.163, 0.103], [side * 0.20, 0.176, 0.176], [side * 0.272, 0.121, 0.124]], [0.041, 0.04, 0.013], 'hide')
      }
      const weight = s.group(right, [0.016, 0.047, 0.085], [0.29, 0.12, -0.96])
      s.disc(weight, 0x674b45, [0, 0, 0], [0.045, 0.045, 0.49], undefined, 'metal')
      for (const side of sides) {
        s.disc(weight, 0x4b5567, [0, side * 0.236, 0], [0.171, 0.171, 0.14], undefined, 'metal')
        s.disc(weight, brass, [0, side * 0.308, 0], [0.091, 0.098, 0.067], undefined, 'trim')
      }
      s.bevel(left, 0x654958, [0, 0.043, 0.051], [0.22, 0.154, 0.19], [0.22, 0.25, 0.14], 'cloth')
    },
  },
  BG22_202: { // Tad
    height: 1.69, span: 1.82, motion: 'bound',
    build(s) {
      const { body, head, left, right } = murloc(s, { skin: 0x5593a4, belly: 0xacd0a7, fin: 0x4d8299, iris: 0xffdea2,
        torso: [0.252, 0.298, 0.251], skull: [0.345, 0.265, 0.265], lean: [0.18, -0.22, -0.17], perch: 0.69, stride: 0.168,
        gaze: [-0.23, 0.19, 0.21], maw: 0.058, reach: [[-0.16, -0.16, 0.20], [0.26, 0.10, 0.21]], frill: [0.26, 0.197, -0.15] })
      const tail = s.joint(body, 'tail', [0, -0.11, -0.184], 1)
      s.tube(tail, 0x5a9bae, [[0, 0, 0], [0.135, -0.090, -0.238], [0.431, 0.037, -0.396], [0.559, 0.23, -0.43]],
        [0.163, 0.138, 0.077, 0.005], 'hide')
      s.relief(head, 0x98b9aa, [[-0.036, -0.068], [0.021, 0.09], [0.063, -0.051], [0.012, -0.104]],
        0.028, [0.017, 0.139, 0.227], [0.11, 0, -0.21], 'hide')
      const pail = s.group(left, [-0.049, -0.124, 0.102], [0.22, -0.19, 0.27])
      s.lathe(pail, 0x5d7285, [0, 0, 0], [[0, -0.16], [0.132, -0.159], [0.166, 0.118], [0.162, 0.156],
        [0.133, 0.15], [0.107, -0.119], [0, -0.119]], undefined, 'metal')
      s.torus(pail, brass, [0, 0.142, 0], 0.15, 0.023, horizontal, 'trim')
      s.tube(pail, brass, [[-0.156, 0.112, 0], [-0.12, 0.25, -0.015], [0, 0.29, -0.039], [0.115, 0.249, -0.013],
        [0.158, 0.111, 0]], [0.017, 0.021, 0.022, 0.018, 0.017], 'metal')
      s.ellipsoid(pail, 0x72bfd0, [0.024, 0.119, 0], [0.109, 0.047, 0.107], undefined, 'hide')
      s.facet(right, 0xb3d5b4, [0.014, 0.09, 0.09], [0.059, 0.103, 0.034], [0.26, 0.1, -0.30], 'hide')
    },
  },
  BG22_401: { // Swampstriker
    height: 1.80, span: 1.99, motion: 'stalk',
    build(s) {
      const { body, head, right, left } = murloc(s, { skin: 0x4f776c, belly: 0xa3a772, fin: 0x6d873f, iris: 0xf0ad58,
        torso: [0.329, 0.344, 0.321], skull: [0.354, 0.197, 0.273], lean: [0.36, -0.3, 0.12], perch: 0.78, stride: 0.213,
        gaze: [-0.28, 0.31, -0.03], maw: 0.052, reach: [[-0.22, -0.18, 0.26], [0.13, -0.21, 0.39]], frill: [0.19, 0.29, -0.16] })
      for (const [x, z, yaw] of [[-0.21, -0.054, -0.34], [0.21, -0.103, 0.39], [-0.044, -0.28, 0.14]]) {
        s.relief(body, 0x557b43, [[-0.122, -0.1], [-0.142, 0.094], [-0.034, 0.243], [0.13, 0.16], [0.081, 0.047],
          [0.124, -0.001], [0.057, -0.109]], 0.047, [x, 0.21, z], [1.07, yaw, -x * 1.81], 'hide')
      }
      const spear = s.group(right, [0.045, 0.018, 0.046], [0.82, 0.06, -0.74]);
      haft(s, spear, -0.57, 0.52, 0.039, 0x72634d)
      s.relief(spear, 0x81929a, [[-0.073, -0.043], [-0.131, 0.142], [0.002, 0.106], [0.185, 0.32],
        [0.134, 0.079], [0.06, 0.019]], 0.057, [0, 0.46, 0], undefined, 'metal')
      s.relief(head, 0x628a4d, [[-0.151, -0.047], [-0.099, 0.112], [0.038, 0.161], [0.13, 0.069],
        [0.077, -0.09]], 0.034, [0, 0.159, 0.051], [-0.68, 0.25, 0.17], 'hide')
      s.torus(left, 0x8d7a4d, [0, 0.016, 0.057], 0.112, 0.022, [0.39, 0.24, 0.30], 'cloth')
    },
  },
  BG22_403: { // Young Murk-Eye
    height: 2.05, span: 2.05, motion: 'stride',
    build(s) {
      const { body, head, left, right } = murloc(s, { skin: 0x567c8c, belly: 0xb7a780, fin: 0x466f8f, iris: 0xe9b07d,
        torso: [0.352, 0.446, 0.264], skull: [0.306, 0.232, 0.267], lean: [0.13, 0.15, -0.077], perch: 0.963, stride: 0.157,
        gaze: [-0.17, -0.15, 0.08], maw: 0.082, reach: [[-0.22, 0.117, 0.26], [0.22, 0.062, 0.32]], frill: [0.39, 0.224, -0.27], patch: true })
      s.tube(body, 0x76634d, [[-0.244, 0.25, 0.159], [-0.157, 0.038, 0.274], [0.066, -0.134, 0.289],
        [0.241, -0.245, 0.125]], [0.047, 0.043, 0.042, 0.032], 'cloth')
      s.torus(head, brass, [0.335, -0.095, 0.009], 0.069, 0.019, [0.24, -0.27, 0.17], 'trim')
      const hook = s.group(right, [0.03, 0.022, 0.064], [0.33, 0.08, -0.24]);
      haft(s, hook, -0.67, 0.44, 0.042)
      s.tube(hook, bone, [[0, 0.408, 0], [0.079, 0.566, 0.025], [0.203, 0.659, 0.069], [0.289, 0.558, 0.118],
        [0.241, 0.428, 0.144]], [0.061, 0.055, 0.047, 0.031, 0.005]);
      s.ribbon(hook, 0x598d96, [
        [[0.016, 0.325, 0], [0.14, 0.312, 0.021], [0.299, 0.317, -0.069]],
        [[0.018, 0.241, 0], [0.15, 0.237, 0.039], [0.232, 0.224, -0.075]],
        [[0.018, 0.166, 0], [0.13, 0.147, 0.028], [0.275, 0.177, -0.1]],
      ], 'cloth', 0.029)
      for (const [x, z] of [[-0.04, 0.065], [0.06, 0.075]]) s.tube(left, 0x86a7a6, [[x, 0.035, z], [x - 0.019, 0.108, z + 0.071],
        [x - 0.031, 0.143, z + 0.134]], [0.028, 0.021, 0.006], 'hide')
    },
  },
  BG25_046: { // Magmaloc
    height: 2.05, span: 2.06, motion: 'plant',
    build(s) {
      const magma = 0xff943e
      const rock = 0x665057
      const { body, head, left, right } = murloc(s, { skin: 0xb65143, belly: 0xef7941, fin: 0xcc664b, iris: 0xffcb5a,
        torso: [0.447, 0.408, 0.37], skull: [0.353, 0.209, 0.251], lean: [0.13, -0.23, 0.067], perch: 0.82, stride: 0.087,
        gaze: [0.05, 0.11, -0.22], maw: 0.073, reach: [[-0.23, -0.21, 0.32], [0.35, -0.103, 0.09]], frill: [0.43, 0.274, -0.22] })
      s.relief(body, rock, [[-0.288, 0.089], [-0.154, 0.222], [0.018, 0.127], [0.257, 0.21], [0.305, 0.020],
        [0.133, -0.181], [-0.157, -0.169]], 0.14, [0.023, -0.031, 0.37], [0.14, 0.1, -0.17]);
      s.relief(body, magma, [[-0.19, 0.124], [-0.046, 0.013], [0.14, 0.12], [0.087, 0.02], [0.143, -0.09],
        [0.021, -0.031], [-0.096, -0.111], [-0.061, -0.018]], 0.032, [0.02, -0.029, 0.457], [0.13, 0.1, -0.17], 'glow')
      for (const [x, y, z, roll] of [[-0.24, 0.254, -0.13, 0.43], [0.25, 0.213, -0.1, -0.61], [0.054, 0.3, -0.28, -0.14]]) {
        s.facet(body, rock, [x, y, z], [0.127, 0.227, 0.113], [-0.45, 0, roll]);
        s.facet(body, magma, [x, y + 0.142, z], [0.051, 0.128, 0.064], [-0.43, 0, roll], 'glow')
      }
      s.relief(head, rock, [[-0.187, 0], [-0.072, 0.125], [0.109, 0.14], [0.207, 0.035], [0.087, -0.07], [-0.071, -0.065]],
        0.074, [0.005, 0.142, 0.15], [-0.42, 0, 0.09]);
      s.bevel(right, rock, [0.026, 0.022, 0.082], [0.26, 0.25, 0.23], [0.19, -0.14, -0.35]);
      s.facet(left, magma, [-0.024, 0.09, 0.164], [0.111, 0.178, 0.102], [-0.34, 0, 0.23], 'glow')
    },
  },
  BG21_HERO_020_Buddy: { // Sous Chef
    height: 2.11, span: 2.05, motion: 'stride',
    build(s) {
      const { body, head, left, right } = murloc(s, { skin: 0x648c90, belly: 0xbcab82, fin: 0x60817c, iris: 0xe9d19e,
        torso: [0.327, 0.402, 0.305], skull: [0.297, 0.225, 0.225], lean: [-0.08, 0.12, -0.07], perch: 0.896, stride: 0.115,
        gaze: [-0.13, -0.26, 0.07], maw: 0.044, reach: [[-0.24, -0.13, 0.305], [0.24, 0.15, 0.20]], frill: [0.089, 0.18, -0.046] });
      const hat = s.group(head, [0.008, 0.18, -0.025], [0.03, 0.15, -0.20]);
      s.lathe(hat, 0xd2ccaf, [0, 0, 0], [[0, -0.018], [0.218, -0.018], [0.219, 0.12], [0.306, 0.23],
        [0.324, 0.34], [0.248, 0.415], [0.1, 0.434], [0, 0.43]], undefined, 'cloth')
      s.torus(hat, brass, [0, 0.05, 0], 0.215, 0.022, horizontal, 'trim')
      s.relief(body, 0xcdc6a7, [[-0.174, 0.258], [0.14, 0.26], [0.247, -0.219], [0.041, -0.285],
        [-0.209, -0.228]], 0.046, [0, -0.025, 0.341], [0.22, 0, 0.068], 'cloth');
      s.bevel(body, 0x9b6b5e, [-0.08, -0.103, 0.386], [0.16, 0.122, 0.028], [0.18, 0, -0.12], 'cloth');
      const spoon = s.group(right, [0, 0.033, 0.08], [-0.39, 0.2, -0.41]);
      haft(s, spoon, -0.29, 0.38, 0.034);
      s.ellipsoid(spoon, 0xb1956b, [0, 0.439, 0.01], [0.117, 0.16, 0.062], [0.18, 0.14, -0.11], 'metal');
      s.ellipsoid(spoon, 0x824a42, [0.01, 0.45, 0.06], [0.086, 0.121, 0.021], [0.18, 0.14, -0.11]);
      const pan = s.group(left, [-0.167, 0.028, 0.074], [0.37, -0.12, 0.16]);
      s.lathe(pan, 0x515365, [0, 0, 0], [[0, -0.07], [0.186, -0.063], [0.252, 0.02], [0.229, 0.026],
        [0.174, -0.035], [0, -0.039]], undefined, 'metal');
      s.disc(pan, 0xae6b43, [0, -0.013, 0.011], [0.173, 0.169, 0.034]);
      s.facet(pan, 0xe2a16b, [-0.096, 0.03, 0.069], [0.061, 0.047, 0.069], [0, 0.14, 0]);
    },
  },
  TB_BaconShop_HERO_35_Buddy: { // Acolyte of Yogg-Saron
    height: 2.10, span: 2.03, motion: 'stalk',
    build(s) {
      const { body, head, right, left } = murloc(s, { skin: 0x9c8f57, belly: 0xcdb271, fin: 0x987153, iris: 0xf3a157,
        torso: [0.285, 0.471, 0.291], skull: [0.29, 0.24, 0.216], lean: [0.23, -0.10, -0.13], perch: 0.98, stride: 0.055,
        gaze: [0.08, 0.26, 0.14], maw: 0.051, reach: [[-0.12, -0.34, 0.34], [0.19, 0.06, 0.26]], frill: [0.16, 0.195, -0.15] });
      s.relief(head, 0x513d58, [[-0.316, -0.048], [-0.336, 0.156], [-0.182, 0.299], [0.042, 0.472], [0.19, 0.339],
        [0.321, 0.144], [0.303, -0.064], [0.194, 0.089], [0.03, 0.166], [-0.179, 0.096]],
      0.20, [0, 0.02, 0.049], [-0.12, 0.13, -0.06], 'cloth');
      s.facet(head, brass, [0.026, 0.284, 0.165], [0.082, 0.108, 0.033], [0.12, 0, -0.1], 'trim');
      s.relief(body, 0x5e465f, [[-0.223, 0.247], [0.251, 0.26], [0.194, -0.272], [0.12, -0.331], [-0.17, -0.29]],
        0.059, [0, -0.105, 0.28], [0.17, 0.09, -0.11], 'cloth');
      const wheel = s.joint(right, 'blade', [0.071, 0.105, 0.088], 1, [0.10, -0.24, 0.15]);
      s.torus(wheel, brass, [0, 0, 0], 0.245, 0.039, undefined, 'trim');
      for (const a of [0, 1.05, 2.09, 3.14, 4.19, 5.24]) {
        s.bevel(wheel, 0x846075, [Math.sin(a) * 0.164, Math.cos(a) * 0.164, 0.008], [0.039, 0.19, 0.052], [0, 0, -a], 'metal');
      }
      s.ellipsoid(wheel, 0xffc363, [0, 0, 0.046], [0.116, 0.087, 0.045], undefined, 'glow');
      s.ellipsoid(wheel, ink, [0, 0, 0.084], [0.021, 0.053, 0.01]);
      s.tube(left, 0x9b7464, [[0, 0.031, 0.069], [-0.073, -0.128, 0.123], [-0.172, -0.125, 0.153], [-0.192, -0.008, 0.176]],
        [0.073, 0.053, 0.029, 0.008], 'hide');
    },
  },
  TB_BaconShop_HERO_55_Buddy: { // Sparkfin Soothsayer
    height: 2.06, span: 1.98, motion: 'stride',
    build(s) {
      const { body, crest, left, right } = murloc(s, { skin: 0x526f9a, belly: 0xc6a17e, fin: 0xd08d54, iris: 0xa9eaff,
        torso: [0.294, 0.42, 0.235], skull: [0.306, 0.228, 0.214], lean: [0.06, 0.25, 0.08], perch: 0.92, stride: 0.105,
        gaze: [-0.09, -0.21, -0.2], maw: 0.04, reach: [[-0.16, -0.27, 0.26], [0.23, 0.108, 0.25]], frill: [0.36, 0.31, -0.053] });
      for (const side of sides) {
        s.facet(crest, brass, [side * 0.224, 0.196, 0.019], [0.071, 0.168, 0.038], [-0.28, 0.21, side * -0.25], 'trim');
        s.tube(body, 0xc6a07b, [[side * 0.23, 0.25, 0.13], [side * 0.14, 0.126, 0.24], [0, 0.061, 0.283]], [0.023, 0.032, 0.031], 'hide')
      }
      const staff = s.group(right, [0.021, 0.023, 0.06], [0.23, 0.14, -0.42]);
      haft(s, staff, -0.66, 0.46, 0.041, 0x69494e);
      s.relief(staff, 0x7e6266, [[-0.155, -0.02], [-0.11, 0.235], [0.05, 0.305], [0.167, 0.202], [0.15, -0.04],
        [0, -0.123]], 0.16, [0, 0.48, 0.018], [0.06, 0.07, 0], 'metal');
      s.relief(staff, 0xa9eafa, [[-0.08, 0.08], [0.002, 0.276], [0.014, 0.129], [0.102, 0.127],
        [0.017, -0.071], [0.005, 0.078]], 0.039, [0, 0.49, 0.115], [0.08, 0, -0.09], 'glow');
      s.disc(left, brass, [-0.027, 0.027, 0.1], [0.097, 0.078, 0.057], [1.45, -0.28, 0.14], 'trim');
      s.facet(left, 0x9edde9, [-0.027, 0.037, 0.163], [0.063, 0.091, 0.057], [-0.24, 0.12, 0.31], 'glow');
    },
  },
} satisfies Record<string, Blueprint>
