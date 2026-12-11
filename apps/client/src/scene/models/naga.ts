import type { Group } from 'three'
import type { Blueprint, Point, Sculpt } from '../sculpt.ts'
import { bone, brass, haft, horizontal, ink, posedArm, sides } from './tribe-parts.ts'

interface NagaShape {
  scales: number
  belly: number
  fins: number
  eyes: number
  waist: Point
  torso: Point
  skull: Point
  lean: Point
  gaze: Point
  coil: readonly [bend: number, depth: number, curl: number, tip: number]
  crown: readonly [spread: number, rise: number, sweep: number]
  hands: readonly [Point, Point]
}

function naga(s: Sculpt, p: NagaShape) {
  const { root } = s
  const [width, rise, depth] = p.torso
  const [bend, reach, curl, tip] = p.coil
  const base = p.waist[1]
  const tail = s.joint(root, 'tail', p.waist, Math.sign(bend))
  const end: Point = [bend * curl, -base + tip, reach * 0.58]
  s.tube(tail, p.scales, [[0, 0, 0], [bend * 0.32, -base * 0.48, -reach * 0.49], [bend * 0.81, -base + 0.182, -reach],
    [bend, -base + 0.147, -reach * 0.38], [bend * 0.8, -base + 0.11, reach * 0.42], end],
  [width * 0.85, width * 0.79, width * 0.64, width * 0.51, width * 0.36, 0.018], 'hide')
  s.relief(tail, p.fins, [[-0.114, -0.11], [0.015, 0.044], [0.086, 0.181], [0.18, 0.24], [0.14, 0.089], [0.19, 0.003], [0.067, 0.009]],
    0.039, end, [-0.61, -bend, bend * -1.15], 'hide')
  const body = s.group(root, p.waist, p.lean)
  s.ellipsoid(body, p.scales, [0, rise * 0.68, -0.024], p.torso, undefined, 'hide')
  s.ellipsoid(body, p.belly, [0, rise * 0.46, depth * 0.51], [width * 0.73, rise * 0.8, depth * 0.63], undefined, 'hide')
  for (const y of [0.03, 0.14, 0.25]) {
    s.ribbon(body, p.scales, [
      [[-width * 0.67, y + 0.035, depth * 0.8], [0, y + 0.004, depth * 1.18], [width * 0.67, y + 0.039, depth * 0.79]],
      [[-width * 0.62, y + 0.017, depth * 0.82], [0, y - 0.021, depth * 1.17], [width * 0.63, y + 0.009, depth * 0.81]],
    ], 'hide', 0.019)
  }
  s.facet(body, brass, [0, rise * 0.66, depth * 1.165], [width * 0.27, 0.088, 0.038], [0.1, 0, -0.07], 'trim')
  const head = s.joint(body, 'head', [0, rise * 1.49, depth * 0.37], 0, p.gaze)
  const [w, h, z] = p.skull
  s.ellipsoid(head, p.scales, [0, 0.02, -0.045], p.skull, undefined, 'hide')
  s.ellipsoid(head, p.belly, [0, -h * 0.31, z * 0.72], [w * 0.70, h * 0.51, z * 0.64], [-0.25, 0, 0], 'hide')
  s.ellipsoid(head, ink, [0, -h * 0.65, z * 0.97], [w * 0.63, h * 0.15, z * 0.43])
  const jaw = s.joint(head, 'jaw', [0, -h * 0.7, z * 0.23], 0, [0.06, 0, 0])
  s.ellipsoid(jaw, p.belly, [0, -h * 0.16, z * 0.61], [w * 0.59, h * 0.29, z * 0.56], undefined, 'hide')
  const [spread, height, sweep] = p.crown
  const crest = s.joint(head, 'crest', [0, h * 0.63, -z * 0.38])
  for (const side of sides) {
    const x = side * w * 0.56
    s.ellipsoid(head, ink, [x, h * 0.25, z * 0.81], [w * 0.40, h * 0.23, 0.046], [0, side * 0.37, side * 0.23])
    s.ellipsoid(head, p.eyes, [x, h * 0.24, z * 0.81 + 0.033], [w * 0.27, h * 0.124, 0.022], [0, side * 0.37, side * 0.23], 'glow')
    s.ellipsoid(head, ink, [x * 0.94, h * 0.245, z * 0.81 + 0.055], [0.014, h * 0.076, 0.009], [0, side * 0.29, side * 0.16]);
    s.disc(head, bone, [side * w * 0.38, -h * 0.69, z * 1.29], [w * 0.128, 0.003, h * 0.365], [0.14, side * 0.15, side * 0.18]);
    s.ribbon(crest, p.fins, [
      [[side * w * 0.39, -0.031, -0.015], [side * spread * 0.46, height * 0.58, sweep * 0.14], [side * spread * 0.52, height, sweep]],
      [[side * w * 0.64, -0.093, 0.01], [side * spread * 0.63, height * 0.29, sweep * 0.07], [side * spread * 0.78, height * 0.67, sweep * 0.79]],
      [[side * w * 0.79, -0.169, 0.016], [side * spread * 0.83, -0.016, sweep * 0.13], [side * spread, height * 0.33, sweep * 0.64]],
      [[side * w * 0.62, -0.223, 0], [side * spread * 0.78, -0.096, sweep * 0.18], [side * spread * 0.87, height * 0.04, sweep * 0.54]],
    ], 'hide', 0.040)
    s.tube(crest, p.belly, [[side * w * 0.62, -0.139, 0.035], [side * spread * 0.69, height * 0.12, sweep * 0.1],
      [side * spread * 0.78, height * 0.61, sweep * 0.75]], [0.026, 0.023, 0.005], 'hide')
  }
  const arms = p.hands.map((wrist, i) => {
    const sign = sides[i]
    return posedArm(s, body, sign, p.scales, [sign * width * 0.83, rise * 1.04, 0],
      [sign * width * 0.55, wrist[1] * 0.65 - 0.08, (wrist[2] - 0.1) * 0.52], wrist, width * 0.4 + 0.012)
  })
  s.socket(head, 'impact', [0, -h * 0.07, z * 1.27]);
  s.socket(arms[1], 'cast', [0.014, 0.06, 0.12]);
  return { body, head, jaw, crest, tail, left: arms[0], right: arms[1] }
}

function clam(s: Sculpt, parent: Group, color: number, lining: number, width: number, depth: number): void {
  const edges = [-1, -0.72, -0.40, 0, 0.40, 0.72, 1]
  for (const side of sides) {
    const shell = s.group(parent, [0, side * 0.016, 0], [side * 0.47, 0, 0])
    s.ribbon(shell, color, [0, 0.37, 0.77, 1].map(t => edges.map((x, i): Point => [
      (0.09 + width * t * 0.81) * x, side * (Math.sin(Math.PI * t) * width * 0.37 * (1 - Math.abs(x) * 0.73)),
      depth * t * (1 - 0.26 * x * x - (i % 2) * 0.056 * t),
    ])), 'hide', 0.056)
    for (const x of [-0.70, -0.33, 0.07, 0.47, 0.78]) {
      s.tube(shell, lining, [[x * 0.085, 0, 0.011], [x * width * 0.49, side * width * 0.39 * (1 - Math.abs(x) * 0.7), depth * 0.51],
        [x * width * 0.88, side * 0.011, depth * (0.96 - x * x * 0.25)]], [0.013, 0.023, 0.009], 'hide')
    }
  }
  s.ellipsoid(parent, lining, [0.015, 0.014, depth * 0.61], [width * 0.31, width * 0.30, width * 0.29], undefined, 'metal')
}

export const nagaModels = {
  BG23_000: { // Mini-Myrmidon
    height: 1.76, span: 1.85, motion: 'slither',
    build(s) {
      const { head, left, right } = naga(s, { scales: 0x6694aa, belly: 0xacb7bc, fins: 0x8a7aa4, eyes: 0xffd98f,
        waist: [0.026, 0.57, 0], torso: [0.246, 0.26, 0.181], skull: [0.25, 0.208, 0.186], lean: [0.19, -0.22, 0.1], gaze: [-0.17, 0.13, -0.13],
        coil: [-0.49, 0.41, 0.28, 0.138], crown: [0.32, 0.235, -0.118], hands: [[-0.19, -0.072, 0.26], [0.17, 0.13, 0.22]] })
      s.relief(head, brass, [[-0.174, -0.061], [-0.098, 0.139], [0.021, 0.104], [0.146, 0.156], [0.175, -0.067], [0, -0.025]],
        0.053, [0, 0.125, 0.145], [-0.1, 0, -0.06], 'trim');
      const shell = s.group(left, [-0.026, 0.04, 0.091], [1.02, -0.45, 0.26]);
      clam(s, shell, 0x86658c, 0xe1b6a3, 0.189, 0.241);
      const wand = s.group(right, [0, 0.036, 0.064], [0.29, 0.19, -0.61]);
      haft(s, wand, -0.25, 0.28, 0.031);
      s.facet(wand, 0xb1eaf2, [0.034, 0.308, 0.016], [0.091, 0.161, 0.068], [0.10, 0.21, -0.25], 'glow');
    },
  },
  BG23_001: { // Snail Cavalry
    height: 2.03, span: 2.07, motion: 'slither',
    build(s) {
      const { root } = s
      const snail = s.joint(root, 'head', [0, 0.31, 0.19], 0, [-0.11, 0.08, 0.01]);
      s.tube(root, 0x738980, [[0.03, 0.15, -0.64], [0.04, 0.14, -0.37], [0.05, 0.19, -0.045], [0, 0.23, 0.24]],
        [0.053, 0.18, 0.23, 0.17], 'hide');
      s.ellipsoid(snail, 0x97a467, [0, 0.007, 0.13], [0.222, 0.179, 0.278], [-0.19, 0, 0], 'hide');
      const shell = s.group(root, [-0.12, 0.47, -0.27], [0.24, -0.79, -0.06]);
      s.ellipsoid(shell, 0xb66d4b, [0, 0, 0], [0.407, 0.413, 0.315], [0, 0, -0.11], 'hide');
      const whorl = Array.from({ length: 12 }, (_, i): Point => {
        const a = i * 0.78;
        const r = 0.049 + i * 0.027;
        return [r * Math.cos(a), r * Math.sin(a), 0.31 - r * r * 1.55];
      });
      s.tube(shell, 0xeaa766, whorl, whorl.map((_, i) => 0.018 + i * 0.0065), 'hide');
      for (const side of sides) {
        s.tube(snail, 0x9aaf80, [[side * 0.114, 0.104, 0.16], [side * 0.214, 0.24, 0.26], [side * 0.19, 0.43, 0.31]],
          [0.054, 0.043, 0.037], 'hide');
        s.ellipsoid(snail, 0xf4bd76, [side * 0.19, 0.43, 0.317], [0.073, 0.073, 0.061]);
        s.ellipsoid(snail, ink, [side * 0.19, 0.44, 0.371], [0.026, 0.033, 0.015]);
      }
      s.bevel(root, 0x774c56, [0.04, 0.72, -0.065], [0.49, 0.171, 0.43], [0.065, -0.15, 0.077], 'cloth');
      const { right, left } = naga(s, { scales: 0x4e748e, belly: 0xa9a39b, fins: 0x557b9d, eyes: 0xffc074,
        waist: [0.11, 0.90, -0.018], torso: [0.228, 0.265, 0.175], skull: [0.189, 0.177, 0.147], lean: [0.24, -0.16, -0.06], gaze: [-0.12, 0.18, -0.11],
        coil: [0.27, 0.32, 0.45, 0.58], crown: [0.30, 0.16, -0.11], hands: [[-0.135, -0.18, 0.27], [0.17, -0.09, 0.20]] });
      const lance = s.group(right, [0.04, 0.016, 0.062], [1.05, -0.19, -0.49]);
      haft(s, lance, -0.58, 0.56, 0.044);
      s.relief(lance, 0xa6b8ba, [[-0.051, -0.079], [-0.106, 0.123], [0.062, 0.332], [0.114, 0.101], [0.047, -0.099]],
        0.061, [0, 0.51, 0], undefined, 'metal');
      s.tube(left, 0xa38470, [[0, 0.012, 0.115], [-0.072, -0.133, 0.186], [-0.14, -0.337, 0.11]], [0.023, 0.018, 0.013], 'cloth');
    },
  },
  BG23_002: { // Shell Collector
    height: 1.87, span: 2.02, motion: 'slither',
    build(s) {
      const { body, head, right, left } = naga(s, { scales: 0x569d9b, belly: 0xb8cbb1, fins: 0x6379a7, eyes: 0xffdb91,
        waist: [-0.053, 0.64, 0.02], torso: [0.293, 0.309, 0.218], skull: [0.224, 0.193, 0.154], lean: [-0.08, 0.24, -0.15], gaze: [0.07, -0.25, 0.16],
        coil: [0.53, 0.46, -0.16, 0.22], crown: [0.27, 0.177, -0.15], hands: [[-0.21, -0.218, 0.23], [0.21, 0.054, 0.30]] });
      const shell = s.group(right, [0.043, 0.062, 0.052], [-0.39, -0.17, -0.32]);
      clam(s, shell, 0x897399, 0xecc3a5, 0.27, 0.294);
      s.disc(shell, brass, [0.043, 0.085, 0.283], [0.093, 0.093, 0.027], [1.23, 0.22, -0.23], 'trim');
      const satchel = s.group(body, [-0.249, -0.049, 0.064], [0.16, 0.12, -0.37]);
      s.lathe(satchel, 0x7c6c75, [0, 0, 0], [[0, -0.21], [0.116, -0.21], [0.19, -0.123], [0.169, 0.098],
        [0.124, 0.165], [0.097, 0.167]], undefined, 'cloth');
      s.torus(satchel, brass, [0, 0.119, 0], 0.137, 0.025, horizontal, 'trim');
      s.torus(head, brass, [0.236, -0.113, -0.03], 0.065, 0.019, [0.14, -0.24, 0], 'trim');
      s.facet(left, 0xadb5da, [0, 0.063, 0.106], [0.093, 0.111, 0.061], [0.14, 0, 0.51], 'metal');
    },
  },
  BG23_003: { // Critter Wrangler
    height: 2.10, span: 2.06, motion: 'slither',
    build(s) {
      const { body, head, right, left } = naga(s, { scales: 0x547f91, belly: 0x98b8af, fins: 0x5b99a3, eyes: 0xe8c576,
        waist: [-0.018, 0.78, -0.025], torso: [0.379, 0.343, 0.252], skull: [0.218, 0.207, 0.155], lean: [0.12, -0.2, 0.08], gaze: [0.11, 0.30, -0.15],
        coil: [-0.53, 0.60, 0.53, 0.142], crown: [0.36, 0.158, -0.03], hands: [[-0.28, 0.12, 0.19], [0.30, -0.15, 0.23]] });
      const crab = s.group(left, [-0.06, 0.104, 0.11], [0.17, -0.24, 0.14]);
      s.ellipsoid(crab, 0xb4785d, [0, 0, 0.006], [0.168, 0.119, 0.135], [0.08, 0, 0.11], 'hide');
      for (const side of sides) {
        s.tube(crab, 0xc48668, [[side * 0.095, 0.044, 0.066], [side * 0.21, 0.095, 0.15], [side * 0.24, 0.208, 0.165]], [0.047, 0.041, 0.031], 'hide');
        s.relief(crab, 0xdf9978, [[-0.059, -0.073], [-0.073, 0.071], [-0.022, 0.115], [0.003, 0.025],
          [0.063, 0.107], [0.082, 0.048], [0.066, -0.055]], 0.076, [side * 0.24, 0.199, 0.166], [0.12, 0.22, -side * 0.33], 'hide');
        s.ellipsoid(crab, 0xeee2bb, [side * 0.053, 0.093, 0.102], [0.028, 0.031, 0.026]);
        for (const z of [0.036, -0.052]) {
          s.tube(crab, 0xae625b, [[side * 0.106, -0.012, z], [side * 0.184, -0.022, z + 0.022], [side * 0.217, -0.11, z + 0.057]], [0.026, 0.021, 0.004], 'hide');
        }
      }
      const crook = s.group(right, [0.077, 0.023, 0.043], [0.15, -0.20, -0.29]);
      haft(s, crook, -0.66, 0.59, 0.046);
      s.tube(crook, 0xc6a880, [[0, 0.55, 0], [0.07, 0.733, 0.055], [0.23, 0.822, 0.11], [0.305, 0.716, 0.14],
        [0.266, 0.609, 0.157]], [0.062, 0.058, 0.048, 0.038, 0.012]);
      s.facet(body, brass, [0.047, 0.09, 0.303], [0.093, 0.076, 0.049], [0.13, 0.05, 0.23], 'trim');
      s.torus(head, brass, [-0.25, -0.113, -0.05], 0.08, 0.017, [0.21, 0.14, -0.1], 'trim');
    },
  },
  BG23_004: { // Deep-Sea Angler
    height: 2.03, span: 2.04, motion: 'slither',
    build(s) {
      const { crest, head, left, right } = naga(s, { scales: 0x4a608b, belly: 0x8d8fac, fins: 0x745fa4, eyes: 0x9ef5e4,
        waist: [0.04, 0.71, 0.03], torso: [0.299, 0.373, 0.251], skull: [0.25, 0.232, 0.185], lean: [0.25, 0.23, 0.11], gaze: [-0.22, -0.19, -0.09],
        coil: [0.62, 0.54, 0.62, 0.29], crown: [0.40, 0.245, -0.18], hands: [[-0.24, -0.19, 0.18], [0.16, 0.034, 0.32]] });
      const rod = s.group(right, [0.04, 0.026, 0.047], [0.19, -0.26, -0.38]);
      s.tube(rod, 0x736986, [[0, -0.48, 0], [0, 0.12, 0], [0.06, 0.46, 0.051], [0.228, 0.703, 0.116],
        [0.403, 0.754, 0.20]], [0.05, 0.051, 0.038, 0.026, 0.008], 'metal');
      s.tube(rod, bone, [[0.402, 0.748, 0.199], [0.396, 0.51, 0.247], [0.377, 0.341, 0.275]], [0.011, 0.011, 0.011]);
      s.facet(rod, 0x97fce7, [0.377, 0.279, 0.276], [0.09, 0.107, 0.079], [0.11, -0.26, -0.14], 'glow');
      s.torus(rod, brass, [0.377, 0.221, 0.266], 0.067, 0.018, horizontal, 'trim');
      s.facet(crest, 0x84c9bc, [0, 0.20, -0.031], [0.064, 0.15, 0.061], [0.1, 0.09, 0.06], 'glow');
      s.tube(head, 0x546886, [[-0.144, -0.09, 0.126], [-0.229, -0.154, 0.159], [-0.224, -0.32, 0.186]], [0.039, 0.027, 0.003], 'hide');
      s.torus(left, 0x707d93, [0, 0.058, 0.066], 0.119, 0.024, [0.3, -0.18, 0.16], 'metal');
    },
  },
  BG23_006: { // Eelbound Archer
    height: 2.11, span: 2.07, motion: 'slither',
    build(s) {
      const { head, right, left, body } = naga(s, { scales: 0x566f99, belly: 0xa9bdd1, fins: 0x8a75ae, eyes: 0xc1e8ff,
        waist: [0.022, 0.83, 0.013], torso: [0.277, 0.38, 0.196], skull: [0.198, 0.225, 0.149], lean: [-0.11, 0.34, 0.10], gaze: [-0.08, -0.45, -0.09],
        coil: [-0.67, 0.46, 0.42, 0.235], crown: [0.29, 0.233, -0.23], hands: [[-0.41, 0.009, 0.26], [0.02, 0.008, 0.38]] });
      const bow = s.group(left, [-0.02, 0.033, 0.092], [0.15, 0.38, -0.16]);
      const bowShape: readonly Point[] = [[0.13, -0.57, -0.11], [-0.082, -0.412, -0.05], [-0.129, -0.216, 0.01],
        [0, 0, 0.052], [-0.148, 0.22, -0.016], [-0.108, 0.46, -0.04], [0.12, 0.60, -0.11]];
      s.tube(bow, 0x88a7b7, bowShape, [0.029, 0.053, 0.068, 0.056, 0.072, 0.063, 0.027], 'metal');
      s.tube(bow, 0xd5bb9e, [bowShape[0], [0.30, 0.035, -0.001], bowShape[6]], [0.012, 0.012, 0.012]);
      s.tube(bow, 0x7884b3, [[-0.106, 0.183, 0.04], [-0.211, 0.336, 0.07], [-0.133, 0.49, 0.13], [0.045, 0.537, 0.104]],
        [0.005, 0.046, 0.053, 0.067], 'hide');
      s.ellipsoid(bow, 0x9ee5ff, [0.063, 0.541, 0.158], [0.036, 0.022, 0.016], undefined, 'glow');
      s.disc(bow, brass, [0.01, -0.012, 0.048], [0.082, 0.08, 0.125], undefined, 'trim');
      s.tube(right, 0xb19b83, [[0.084, 0.035, 0.07], [-0.41, 0.067, 0.167]], 0.017);
      s.facet(right, 0xb7eff8, [-0.455, 0.069, 0.185], [0.11, 0.047, 0.051], [0, 0.09, -0.14], 'glow');
      s.bevel(body, 0x625a82, [0.184, 0.32, -0.20], [0.195, 0.51, 0.19], [0.33, -0.25, 0.36], 'cloth');
      s.relief(head, 0xa4a5b5, [[-0.17, 0.02], [-0.105, 0.142], [0.083, 0.157], [0.146, 0.1], [0.045, -0.044]],
        0.034, [0, 0.12, 0.106], [-0.13, 0.06, -0.21], 'metal');
    },
  },
  BG23_007: { // Waverider
    height: 2.10, span: 2.08, motion: 'slither',
    build(s) {
      const { head, left, right } = naga(s, { scales: 0x5b91a7, belly: 0xa7d1c8, fins: 0x7470ad, eyes: 0xc0ffd8,
        waist: [0.102, 0.91, 0.03], torso: [0.274, 0.303, 0.215], skull: [0.221, 0.184, 0.191], lean: [0.32, -0.38, -0.21], gaze: [-0.21, 0.15, 0.12],
        coil: [0.36, 0.68, -0.86, 0.46], crown: [0.35, 0.25, -0.29], hands: [[-0.38, 0.07, 0.22], [0.41, -0.17, 0.22]] });
      const wave = s.joint(s.root, 'tail', [0.031, 0.31, -0.09], -1, [0.11, -0.24, -0.12]);
      const rows = [
        [[-0.79, -0.226, 0.32], [-0.44, -0.245, 0.43], [-0.07, -0.21, 0.50], [0.43, -0.181, 0.33], [0.68, -0.16, 0.21]],
        [[-0.62, -0.08, 0.02], [-0.40, 0.04, 0.15], [-0.019, 0.17, 0.18], [0.37, 0.085, 0.12], [0.63, 0.097, 0.046]],
        [[-0.42, 0.10, -0.235], [-0.299, 0.31, -0.26], [0.054, 0.44, -0.216], [0.38, 0.34, -0.14], [0.56, 0.21, -0.10]],
        [[-0.26, 0.24, -0.275], [-0.18, 0.41, -0.23], [0.06, 0.57, -0.175], [0.31, 0.405, -0.081], [0.48, 0.31, -0.041]],
      ] as const;
      s.ribbon(wave, 0x509db9, rows, 'hide', 0.099);
      s.tube(wave, 0xb3eee7, rows[3], [0.034, 0.061, 0.082, 0.055, 0.022], 'glow');
      s.relief(s.root, 0x6e568c, [[-0.70, -0.061], [-0.42, -0.147], [0.28, -0.153], [0.70, -0.048],
        [0.49, 0.115], [-0.21, 0.146], [-0.59, 0.07]], 0.092, [0.05, 0.42, 0.128], [1.38, 0.01, 0.07], 'metal');
      s.bevel(right, brass, [0, 0.024, 0.078], [0.174, 0.128, 0.076], [0.19, 0.24, -0.37], 'trim');
      s.facet(left, 0xaffcf5, [-0.014, 0.08, 0.106], [0.068, 0.114, 0.058], [0.14, 0.21, 0.4], 'glow');
      s.torus(head, brass, [0.167, -0.088, 0.10], 0.053, 0.015, [0.21, -0.30, -0.1], 'trim');
    },
  },
  BG23_008: { // Glowscale
    height: 2.10, span: 2.03, motion: 'slither',
    build(s) {
      const { crest, head, right, left } = naga(s, { scales: 0x659c9b, belly: 0xb7d7c5, fins: 0xa6a66e, eyes: 0xffe7a0,
        waist: [0.045, 0.86, -0.05], torso: [0.352, 0.36, 0.233], skull: [0.207, 0.199, 0.169], lean: [-0.037, 0.15, 0.083], gaze: [0.04, -0.15, 0.09],
        coil: [-0.49, 0.48, 0.1, 0.207], crown: [0.397, 0.245, -0.106], hands: [[-0.125, -0.20, 0.32], [0.196, 0.11, 0.236]] })
      const shield = s.group(left, [-0.078, 0.045, 0.157], [0.013, -0.31, -0.20])
      s.relief(shield, brass, [[0, -0.402], [-0.21, -0.211], [-0.321, 0.008], [-0.283, 0.179], [-0.163, 0.288],
        [-0.04, 0.269], [0.045, 0.315], [0.177, 0.269], [0.294, 0.145], [0.319, -0.04], [0.236, -0.208]],
      0.085, [0, 0, 0], undefined, 'trim')
      s.ellipsoid(shield, 0xc1b27d, [0, 0.006, 0.055], [0.272, 0.295, 0.12], undefined, 'metal')
      for (const x of [-0.213, -0.104, 0, 0.111, 0.216]) {
        s.tube(shield, 0xf8e3a3, [[x * 0.13, -0.262, 0.118], [x * 0.66, -0.03, 0.167 - Math.abs(x) * 0.12],
          [x, 0.157, 0.156 - Math.abs(x) * 0.19], [x * 0.72, 0.243 - Math.abs(x) * 0.31, 0.128]], [0.016, 0.022, 0.021, 0.008], 'glow')
      }
      s.facet(shield, 0xfff1ab, [0.008, -0.10, 0.17], [0.066, 0.097, 0.025], [0.26, 0, -0.08], 'glow')
      s.facet(right, 0xe2eaa6, [0.034, 0.107, 0.093], [0.105, 0.165, 0.091], [0.2, 0.18, -0.42], 'glow')
      s.facet(head, brass, [0.008, 0.136, 0.139], [0.065, 0.095, 0.038], [-0.18, 0.09, 0], 'trim')
      for (const side of sides) s.facet(crest, 0xffda85, [side * 0.297, 0.088, -0.021], [0.034, 0.107, 0.038], [-0.15, 0.11, side * -0.47], 'glow')
    },
  },
  BG23_009: { // Lava Lurker
    height: 1.83, span: 2.09, motion: 'prowl',
    build(s) {
      const basalt = 0x673f4f
      const magma = 0xff8739
      const { body, head, jaw, tail, left, right } = naga(s, { scales: 0xa7493e, belly: 0xe88449, fins: 0xd65f42, eyes: 0xffd46f,
        waist: [0.03, 0.49, 0.017], torso: [0.41, 0.32, 0.296], skull: [0.316, 0.157, 0.264], lean: [0.54, -0.27, 0.18], gaze: [-0.21, 0.19, -0.09],
        coil: [0.69, 0.57, -0.42, 0.175], crown: [0.36, 0.166, -0.28], hands: [[-0.31, -0.34, 0.35], [0.28, -0.30, 0.21]] })
      s.ellipsoid(head, basalt, [0.005, -0.053, 0.23], [0.222, 0.09, 0.277], [-0.14, 0, 0], 'hide')
      s.ellipsoid(jaw, 0xa85142, [0, -0.072, 0.292], [0.205, 0.065, 0.215], [0.07, 0, 0], 'hide')
      for (const side of sides) {
        s.disc(jaw, bone, [side * 0.16, -0.03, 0.421], [0.003, 0.043, 0.145], [0.16, 0, side * 0.24])
        s.facet(head, magma, [side * 0.104, -0.009, 0.448], [0.037, 0.027, 0.037], [0.06, 0, side * 0.2], 'glow')
      }
      for (const [x, y, z, roll, size] of [[0.17, -0.068, -0.12, -0.7, 0.19], [0.35, -0.184, -0.37, -0.48, 0.177],
        [0.53, -0.202, -0.46, 0.21, 0.155], [0.64, -0.279, -0.21, 0.46, 0.13]]) {
        s.facet(tail, basalt, [x, y, z], [size, size * 1.27, size * 0.72], [0.25, 0.12, roll]);
        s.facet(tail, magma, [x, y + size * 0.77, z], [size * 0.39, size, size * 0.61], [0.31, 0.12, roll], 'glow');
      }
      s.facet(body, brass, [0, 0.17, 0.369], [0.111, 0.094, 0.043], [0.21, 0.08, 0.24], 'trim');
      for (const [hand, sign] of [[left, -1], [right, 1]] as const) {
        for (const x of [-0.062, 0.063]) s.tube(hand, magma, [[x, 0, 0.023], [x + sign * 0.042, -0.075, 0.141],
          [x + sign * 0.064, -0.137, 0.192]], [0.044, 0.039, 0.004], 'glow');
      }
    },
  },
  BG23_010: { // Eventide Brute
    height: 2.18, span: 2.09, motion: 'plant',
    build(s) {
      const { body, head, left, right } = naga(s, { scales: 0x5e6c94, belly: 0xa58c7b, fins: 0x7d5876, eyes: 0xffb86c,
        waist: [-0.049, 0.74, 0.02], torso: [0.49, 0.418, 0.327], skull: [0.277, 0.205, 0.214], lean: [0.19, 0.18, -0.14], gaze: [-0.08, -0.23, 0.14],
        coil: [0.56, 0.5, -0.23, 0.20], crown: [0.389, 0.181, -0.18], hands: [[-0.31, -0.21, 0.156], [0.27, 0.012, 0.22]] });
      s.relief(body, 0x77647b, [[-0.43, 0.143], [-0.32, 0.373], [-0.05, 0.25], [0.24, 0.38], [0.416, 0.206],
        [0.329, -0.05], [-0.01, -0.184], [-0.32, -0.035]], 0.11, [0, 0.217, 0.279], [0.10, 0.02, 0.18], 'metal');
      s.relief(body, brass, [[-0.271, -0.068], [-0.175, 0.084], [-0.081, 0.018], [-0.013, 0.12], [0.106, 0.048], [0.249, 0.088], [0.171, -0.085]],
        0.041, [0, 0.253, 0.352], [0.07, 0.02, 0.18], 'trim');
      s.relief(head, 0x524c6e, [[-0.198, 0.013], [-0.109, 0.154], [0.095, 0.177], [0.194, 0.06],
        [0.164, -0.086], [0.019, -0.059], [-0.129, -0.086]], 0.083, [0, 0.134, 0.134], [-0.23, 0.09, 0.09], 'metal');
      const anchor = s.group(right, [0.048, 0.06, 0.065], [0.24, 0.12, -0.57]);
      haft(s, anchor, -0.6, 0.43, 0.052, 0x5f575e);
      s.relief(anchor, 0x7e7c92, [[-0.07, -0.121], [-0.29, -0.042], [-0.36, 0.14], [-0.27, 0.093], [-0.26, 0.21],
        [-0.12, 0.076], [0.12, 0.076], [0.26, 0.23], [0.265, 0.098], [0.37, 0.141], [0.28, -0.044], [0.08, -0.126]],
      0.136, [0, 0.50, 0.01], [0.06, 0, -0.04], 'metal');
      s.facet(anchor, 0xf4a565, [0.006, 0.512, 0.089], [0.087, 0.093, 0.045], [0.10, 0.08, 0.04], 'glow');
      s.bevel(left, 0x846365, [0, -0.03, 0.085], [0.253, 0.172, 0.189], [-0.22, -0.15, 0.35], 'trim');
    },
  },
  BG23_011: { // Shoal Commander
    height: 2.15, span: 2.06, motion: 'slither',
    build(s) {
      const { body, head, left, right } = naga(s, { scales: 0x4d778d, belly: 0x92aab0, fins: 0xa6556e, eyes: 0xf3ca8f,
        waist: [-0.04, 0.80, -0.035], torso: [0.319, 0.357, 0.215], skull: [0.191, 0.222, 0.163], lean: [-0.08, -0.18, -0.04], gaze: [0.05, 0.28, 0.09],
        coil: [-0.57, 0.49, -0.20, 0.21], crown: [0.354, 0.254, -0.22], hands: [[-0.21, -0.13, 0.33], [0.282, 0.14, 0.20]] });
      s.relief(head, 0xbb8171, [[-0.182, -0.033], [-0.149, 0.096], [-0.062, 0.08], [0.005, 0.229],
        [0.068, 0.091], [0.156, 0.126], [0.185, -0.028], [0.012, 0.028]], 0.059, [0, 0.132, 0.143], [-0.19, 0.01, 0], 'trim');
      s.ribbon(body, 0x9c485f, [
        [[-0.314, 0.397, 0.052], [-0.25, 0.371, 0.204], [-0.16, 0.331, 0.241]],
        [[-0.26, 0.178, 0.14], [-0.16, 0.18, 0.262], [-0.08, 0.181, 0.276]],
        [[-0.134, 0.00, 0.20], [-0.082, -0.073, 0.253], [0.055, -0.023, 0.280]],
      ], 'cloth', 0.041);
      const pennant = s.group(right, [0.06, 0.03, 0.059], [0.16, 0.27, -0.28]);
      haft(s, pennant, -0.66, 0.75, 0.035);
      s.facet(pennant, brass, [0.004, 0.778, 0.01], [0.063, 0.103, 0.04], [0, 0, -0.1], 'trim');
      s.ribbon(pennant, 0xb7536b, [
        [[0.016, 0.66, 0], [0.223, 0.643, 0.055], [0.46, 0.603, -0.047]],
        [[0.011, 0.503, 0], [0.268, 0.516, 0.066], [0.35, 0.47, -0.04]],
        [[0.013, 0.359, 0], [0.202, 0.38, 0.07], [0.47, 0.363, -0.037]],
      ], 'cloth', 0.035);
      s.relief(left, 0xddae83, [[-0.12, -0.041], [-0.025, 0.058], [0.014, 0.144], [0.057, 0.042], [0.16, -0.023],
        [0.035, -0.087]], 0.064, [-0.018, 0.023, 0.092], [-0.20, 0.11, -0.3]);
    },
  },
  BG23_012: { // Corrupted Myrmidon
    height: 2.15, span: 2.09, motion: 'slither',
    build(s) {
      const scars = 0xb3ed9b;
      const { body, head, crest, left, right } = naga(s, { scales: 0x4d727a, belly: 0x8da38e, fins: 0x555b80, eyes: scars,
        waist: [0.033, 0.74, 0.019], torso: [0.375, 0.41, 0.26], skull: [0.276, 0.192, 0.22], lean: [0.26, -0.28, 0.08], gaze: [-0.15, 0.23, -0.13],
        coil: [0.62, 0.51, -0.61, 0.204], crown: [0.41, 0.22, -0.153], hands: [[-0.35, 0.05, 0.13], [0.37, 0.13, 0.22]] });
      s.ellipsoid(head, 0x54436b, [0.017, 0.14, 0.128], [0.091, 0.105, 0.067], [-0.14, 0, 0], 'hide');
      s.facet(head, scars, [0.017, 0.15, 0.191], [0.045, 0.069, 0.027], [-0.14, 0, 0.09], 'glow');
      for (const side of sides) {
        s.tube(crest, 0x63807e, [[side * 0.139, 0.013, -0.02], [side * 0.34, 0.246, -0.127],
          [side * 0.427, 0.329, -0.215], [side * 0.341, 0.43, -0.14]], [0.068, 0.047, 0.032, 0.005], 'hide');
        const lower = posedArm(s, body, side, 0x584c70, [side * 0.289, 0.217, 0.011], [side * 0.20, -0.15, 0.076],
          [side * 0.23, -0.18, 0.306], 0.091);
        s.tube(lower, 0x88aa85, [[0, 0, 0.073], [side * 0.055, 0.081, 0.141], [side * 0.108, -0.051, 0.264]], [0.067, 0.043, 0.005], 'hide');
        s.facet(lower, scars, [side * 0.042, 0.078, 0.171], [0.054, 0.082, 0.035], [0.26, 0.05, side * -0.42], 'glow');
      }
      for (const [hand, sign] of [[left, -1], [right, 1]] as const) {
        s.relief(hand, 0x6f7880, [[-0.08, -0.14], [-0.12, 0.049], [0.012, 0.246], [0.074, 0.28], [0.047, 0.131],
          [0.124, 0.045], [0.085, -0.09]], 0.093, [sign * 0.08, 0.075, 0.08], [-0.26, sign * 0.1, sign * -0.47], 'metal');
      }
    },
  },
  BG23_013: { // Tidemistress Athissa
    height: 2.26, span: 2.10, motion: 'slither',
    build(s) {
      const scales = 0x638daa;
      const { body, head, left, right, tail } = naga(s, { scales, belly: 0xc4b9aa, fins: 0x667ca8, eyes: 0xc7fbf6,
        waist: [0.026, 0.85, -0.017], torso: [0.338, 0.43, 0.237], skull: [0.218, 0.232, 0.164], lean: [-0.05, 0.09, -0.06], gaze: [-0.09, -0.18, 0.04],
        coil: [-0.68, 0.54, -0.48, 0.27], crown: [0.464, 0.36, -0.193], hands: [[-0.38, 0.10, 0.14], [0.295, 0.04, 0.265]] });
      s.relief(head, brass, [[-0.32, 0.229], [-0.204, 0.38], [-0.106, 0.247], [0.009, 0.466], [0.126, 0.261],
        [0.208, 0.379], [0.317, 0.224], [0.165, 0.104], [0.019, 0.16], [-0.167, 0.121]], 0.07, [0, 0.026, 0.099], [0.08, 0.05, 0], 'trim');
      s.facet(head, 0x9eeaf1, [0.008, 0.255, 0.161], [0.074, 0.113, 0.051], [0.1, 0.05, 0.02], 'glow');
      for (const side of sides) {
        s.relief(body, 0xa87563, [[-0.16, -0.06], [-0.12, 0.117], [0.01, 0.16], [0.15, 0.10], [0.157, -0.056], [0.021, -0.11]],
          0.085, [side * 0.156, 0.35, 0.223], [0.10, side * 0.4, side * -0.23], 'trim');
        const arm = posedArm(s, body, side, scales, [side * 0.266, 0.273, -0.04], [side * 0.22, -0.174, -0.044],
          [side * 0.30, -0.29, 0.22], 0.089);
        s.disc(arm, brass, [0, 0.03, 0.008], [0.087, 0.078, 0.081], [1.39, side * 0.17, -side * 0.19], 'trim');
        s.tube(arm, 0x91d9e5, [[0, 0.045, 0.09], [side * 0.046, 0.131, 0.18], [side * 0.19, 0.169, 0.201]], [0.045, 0.042, 0.005], 'glow');
      }
      const trident = s.group(right, [0.049, 0.026, 0.048], [0.18, 0.09, -0.22]);
      haft(s, trident, -0.66, 0.51, 0.041, 0x827584);
      for (const side of sides) s.tube(trident, 0xa5b7b6, [[0, 0.47, 0], [side * 0.196, 0.526, 0.007],
        [side * 0.201, 0.659, 0.05], [side * 0.192, 0.789, 0.08]], [0.047, 0.047, 0.038, 0.004], 'metal');
      s.facet(trident, 0xb4f4ee, [0, 0.659, 0.023], [0.072, 0.207, 0.067], [-0.11, 0.07, 0.02], 'glow');
      s.ellipsoid(left, 0x99e1e7, [-0.021, 0.138, 0.079], [0.106, 0.111, 0.085], undefined, 'glow');
      s.torus(left, brass, [-0.019, 0.129, 0.082], 0.144, 0.021, [0.36, 0.31, 0.25], 'trim');
      s.relief(tail, 0x6484ac, [[-0.12, -0.15], [0.031, 0.07], [0.22, 0.186], [0.145, 0.057], [0.27, -0.077], [0.1, -0.089]],
        0.064, [-0.36, -0.575, -0.376], [-0.8, -0.6, 0.73], 'hide');
    },
  },
  BG23_014: { // Pashmar the Vengeful
    height: 2.11, span: 2.07, motion: 'slither',
    build(s) {
      const magic = 0x8decd3;
      const { body, head, crest, left, right } = naga(s, { scales: 0x467f81, belly: 0x90a28d, fins: 0x527b86, eyes: magic,
        waist: [0.028, 0.83, 0.018], torso: [0.258, 0.379, 0.186], skull: [0.191, 0.234, 0.144], lean: [0.12, -0.24, -0.16], gaze: [0.09, 0.29, 0.1],
        coil: [0.68, 0.45, 0.1, 0.32], crown: [0.453, 0.25, -0.26], hands: [[-0.218, 0.15, 0.37], [0.31, 0.01, 0.164]] });
      for (const side of sides) {
        s.tube(crest, 0x3c546f, [[side * 0.083, 0.02, 0.004], [side * 0.241, 0.288, -0.13],
          [side * 0.369, 0.398, -0.242], [side * 0.582, 0.313, -0.233]], [0.067, 0.051, 0.039, 0.005], 'hide');
        s.facet(body, 0x717879, [side * 0.221, 0.338, 0.14], [0.107, 0.167, 0.09], [0.19, side * 0.35, side * -0.33], 'metal');
      }
      s.relief(head, brass, [[-0.137, 0.036], [-0.061, 0.167], [0.034, 0.124], [0.149, 0.176], [0.167, 0.037], [0.029, -0.052]],
        0.056, [0, 0.134, 0.126], [-0.27, 0, 0.16], 'trim');
      const staff = s.group(right, [0.065, 0.05, 0.057], [0.21, 0.18, -0.31]);
      haft(s, staff, -0.68, 0.58, 0.044, 0x4f616e);
      s.tube(staff, 0x799789, [[0, 0.53, 0], [-0.129, 0.65, 0.021], [-0.15, 0.79, 0.068], [-0.041, 0.912, 0.094],
        [0.118, 0.885, 0.092], [0.171, 0.758, 0.10]], [0.055, 0.045, 0.052, 0.044, 0.04, 0.008], 'metal');
      s.facet(staff, magic, [0.033, 0.741, 0.064], [0.093, 0.154, 0.075], [0.12, 0.14, -0.26], 'glow');
      s.relief(left, magic, [[0.029, 0.29], [0.088, 0.081], [0.167, 0.061], [0.043, -0.102],
        [0.025, 0.019], [-0.034, 0.041]], 0.039, [-0.047, 0.073, 0.088], [0.10, -0.31, 0.52], 'glow');
    },
  },
  BG25_044: { // Greta Gold-Gun
    height: 2.14, span: 2.05, motion: 'slither',
    build(s) {
      const { body, head, left, right } = naga(s, { scales: 0x567e9a, belly: 0xafac90, fins: 0x8481a4, eyes: 0xf8d976,
        waist: [0.067, 0.81, -0.04], torso: [0.298, 0.379, 0.217], skull: [0.233, 0.192, 0.171], lean: [-0.085, -0.3, 0.12], gaze: [0.09, 0.24, -0.13],
        coil: [-0.58, 0.52, 0.04, 0.32], crown: [0.28, 0.135, -0.14], hands: [[-0.24, -0.16, 0.21], [0.29, 0.16, 0.44]] });
      const hat = s.group(head, [0, 0.13, -0.057], [0.03, 0.12, 0.12]);
      const brim = [[-0.386, 0.136], [-0.279, 0.29], [-0.121, 0.125], [0.008, 0.291], [0.177, 0.146],
        [0.34, 0.273], [0.385, 0.105], [0.207, -0.029], [-0.197, -0.06]] as const;
      s.relief(hat, 0x55425d, brim, 0.18, [0, 0.05, 0.075], [0.14, 0, 0], 'cloth');
      s.tube(hat, brass, [[-0.36, 0.18, 0.18], [-0.23, 0.082, 0.194], [0.008, 0.075, 0.191], [0.325, 0.159, 0.171]],
        [0.024, 0.024, 0.025, 0.021], 'trim');
      s.facet(hat, 0xedc58e, [0.012, 0.158, 0.19], [0.063, 0.066, 0.031], [0.07, 0, 0.21], 'trim');
      s.torus(head, brass, [-0.233, -0.104, -0.009], 0.073, 0.018, [0.13, 0.22, -0.13], 'trim');
      s.ribbon(body, 0x963f53, [
        [[-0.245, 0.38, 0.12], [0, 0.301, 0.26], [0.244, 0.358, 0.145]],
        [[-0.206, 0.175, 0.14], [-0.021, 0.126, 0.274], [0.153, 0.165, 0.218]],
        [[-0.12, -0.045, 0.127], [0.059, -0.08, 0.20], [0.186, -0.128, 0.134]],
      ], 'cloth', 0.049);
      const pistol = s.group(right, [0.039, 0.025, 0.106], [-0.21, -0.27, -0.42]);
      s.relief(pistol, 0xc09157, [[-0.112, -0.12], [-0.072, 0.04], [-0.017, 0.158], [0.319, 0.155], [0.366, 0.077],
        [0.298, 0.002], [0.084, 0.012], [-0.009, -0.157]], 0.16, [0, 0.07, 0], undefined, 'metal');
      s.disc(pistol, brass, [0.332, 0.155, 0.004], [0.099, 0.076, 0.117], [0, 0, -Math.PI / 2], 'trim');
      s.disc(pistol, ink, [0.401, 0.155, 0.004], [0.051, 0.051, 0.016], [0, 0, -Math.PI / 2], 'metal');
      s.torus(pistol, brass, [0.068, 0.017, 0.004], 0.079, 0.018, undefined, 'trim');
      s.disc(left, brass, [-0.018, 0.066, 0.105], [0.091, 0.091, 0.058], [1.37, -0.02, -0.52], 'trim');
    },
  },
  BGS_200: { // Warden of Old
    height: 2.06, span: 2.03, motion: 'slither',
    build(s) {
      const { body, head, left, right } = naga(s, { scales: 0xaa5954, belly: 0xd29573, fins: 0x823c59, eyes: 0xffbc77,
        waist: [-0.07, 0.71, -0.02], torso: [0.386, 0.352, 0.257], skull: [0.225, 0.215, 0.177], lean: [0.21, 0.27, -0.04], gaze: [-0.16, -0.26, 0.09],
        coil: [0.44, 0.59, -0.59, 0.2], crown: [0.36, 0.24, -0.138], hands: [[-0.24, 0.05, 0.304], [0.26, -0.13, 0.21]] });
      for (const side of sides) s.relief(head, 0x785358, [[0, -0.138], [side * 0.11, 0.036], [side * 0.174, 0.258],
        [side * 0.24, 0.138], [side * 0.193, -0.08]], 0.085, [side * 0.102, 0.093, 0.072], [0.16, side * 0.2, 0], 'metal');
      s.facet(head, brass, [0.001, 0.162, 0.157], [0.058, 0.087, 0.036], [-0.17, 0, -0.15], 'trim');
      s.tube(body, 0x77504e, [[-0.33, 0.265, 0.113], [-0.20, 0.232, 0.262], [0.07, 0.078, 0.30], [0.273, -0.015, 0.139]],
        [0.045, 0.043, 0.042, 0.052], 'cloth');
      const lantern = s.group(left, [-0.052, -0.154, 0.115], [0.11, -0.13, -0.18]);
      s.torus(lantern, brass, [0, 0.223, 0], 0.063, 0.016, undefined, 'trim');
      s.disc(lantern, 0x8f6358, [0, 0.112, 0], [0.083, 0.152, 0.105], undefined, 'metal');
      s.ellipsoid(lantern, 0xffb572, [0, -0.012, 0], [0.091, 0.136, 0.087], undefined, 'glow');
      s.disc(lantern, 0x946c52, [0, -0.15, 0], [0.144, 0.124, 0.075], undefined, 'metal');
      for (const [x, z] of [[-0.105, 0.065], [0.103, 0.062], [-0.103, -0.063], [0.103, -0.067]]) {
        s.tube(lantern, brass, [[x, -0.131, z], [x, 0.108, z]], [0.021, 0.018], 'trim');
      }
      const sword = s.group(right, [0.052, 0.028, 0.082], [0.74, -0.14, -0.61]);
      haft(s, sword, -0.24, 0.22, 0.043);
      s.relief(sword, 0xa79b8f, [[-0.06, -0.06], [0.105, 0.025], [0.238, 0.255], [0.278, 0.517], [0.17, 0.422],
        [-0.016, 0.169]], 0.069, [0, 0.16, 0], undefined, 'metal');
    },
  },
  BG22_HERO_007_Buddy: { // Imperial Defender
    height: 2.17, span: 2.08, motion: 'plant',
    build(s) {
      const { body, head, left, right } = naga(s, { scales: 0x558e9f, belly: 0xa0c1b5, fins: 0x648e9d, eyes: 0xffd687,
        waist: [0.034, 0.83, 0.031], torso: [0.418, 0.379, 0.266], skull: [0.205, 0.229, 0.176], lean: [0.05, -0.21, 0.08], gaze: [0.07, 0.22, 0.026],
        coil: [-0.57, 0.54, 0.51, 0.13], crown: [0.305, 0.291, -0.20], hands: [[-0.19, -0.18, 0.347], [0.224, -0.06, 0.247]] });
      const armor = 0x578d9a;
      s.relief(body, armor, [[-0.35, 0.09], [-0.27, 0.31], [-0.14, 0.18], [0, 0.246], [0.155, 0.176],
        [0.285, 0.29], [0.349, 0.086], [0.209, -0.22], [-0.196, -0.21]], 0.125, [0, 0.254, 0.222], [0.08, 0.05, 0], 'metal');
      for (const side of sides) s.facet(body, brass, [side * 0.324, 0.446, 0.038], [0.139, 0.171, 0.162], [0.13, -side * 0.13, side * -0.44], 'trim');
      s.relief(head, 0x72959a, [[-0.211, -0.16], [-0.179, 0.14], [-0.068, 0.18], [0, 0.304], [0.072, 0.186],
        [0.173, 0.131], [0.198, -0.159], [0.114, -0.105], [0.102, 0.056], [-0.104, 0.05], [-0.119, -0.118]],
      0.069, [0, 0.086, 0.102], [-0.10, 0, -0.06], 'metal');
      const guard = s.group(left, [-0.041, -0.02, 0.173], [0.12, -0.33, 0.05]);
      s.relief(guard, brass, [[-0.239, -0.317], [-0.28, 0.238], [-0.147, 0.33], [0.095, 0.391], [0.253, 0.259],
        [0.242, -0.274], [0.012, -0.479]], 0.125, [0, 0, 0], undefined, 'trim');
      s.relief(guard, armor, [[-0.168, -0.246], [-0.204, 0.196], [-0.098, 0.266], [0.093, 0.303], [0.183, 0.21],
        [0.168, -0.224], [0.005, -0.37]], 0.069, [0, 0, 0.075], undefined, 'metal');
      s.facet(guard, 0xadd1be, [0.008, 0.045, 0.135], [0.084, 0.223, 0.048], [0.09, 0, -0.11], 'metal');
      const glaive = s.group(right, [0.067, 0.02, 0.066], [0.21, -0.22, -0.26]);
      haft(s, glaive, -0.72, 0.49, 0.041);
      s.relief(glaive, 0xacc0bf, [[-0.067, -0.134], [-0.115, 0.064], [0, 0.379], [0.174, 0.436], [0.126, 0.188],
        [0.09, -0.083]], 0.075, [0, 0.55, 0], [0.02, 0, -0.057], 'metal');
    },
  },
  BG23_HERO_304_Buddy: { // Coilfang Elite
    height: 2.13, span: 2.08, motion: 'slither',
    build(s) {
      const { body, head, left, right, crest } = naga(s, { scales: 0x4a8e89, belly: 0xa9b894, fins: 0x5e9394, eyes: 0xffcb83,
        waist: [0.06, 0.69, -0.019], torso: [0.383, 0.371, 0.245], skull: [0.224, 0.192, 0.173], lean: [0.31, 0.19, -0.14], gaze: [-0.28, -0.29, 0.12],
        coil: [-0.67, 0.39, -0.11, 0.35], crown: [0.387, 0.237, -0.317], hands: [[-0.30, 0.015, 0.28], [0.29, -0.12, 0.286]] });
      s.relief(head, 0x576b6e, [[-0.19, -0.033], [-0.164, 0.101], [-0.063, 0.194], [-0.026, 0.106],
        [0.136, 0.222], [0.172, 0.101], [0.093, -0.071]], 0.092, [0, 0.125, 0.123], [-0.17, 0.1, 0.16], 'metal');
      s.facet(crest, brass, [0.096, 0.223, -0.081], [0.072, 0.183, 0.061], [-0.13, 0, -0.25], 'trim');
      for (const [hand, side, tilt] of [[left, -1, 0.66], [right, 1, -0.74]] as const) {
        const blade = s.group(hand, [side * 0.04, 0.018, 0.109], [tilt, side * 0.2, side * -0.46]);
        haft(s, blade, -0.32, 0.22, 0.042, 0x755c5e);
        s.relief(blade, 0x91ad9f, [[-0.138, -0.16], [-0.19, 0.048], [-0.051, 0.296], [0.244, 0.384],
          [0.133, 0.191], [0.191, 0.063], [0.075, -0.136]], 0.082, [0, 0.21, 0], undefined, 'metal');
        s.facet(blade, 0xe5bd79, [-0.034, 0.248, 0.057], [0.081, 0.121, 0.033], [0.07, 0.05, -0.28], 'trim');
        s.facet(body, 0x63796e, [side * 0.302, 0.314, 0.075], [0.188, 0.21, 0.163], [0.21, 0.16, side * -0.57], 'metal');
      }
    },
  },
} satisfies Record<string, Blueprint>
