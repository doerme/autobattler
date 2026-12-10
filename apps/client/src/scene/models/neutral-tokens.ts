import type { Blueprint, Point } from '../sculpt.ts'

const sides = [-1, 1] as const

export const neutralTokens: Record<string, Blueprint> = {
  // Finkle Einhorn
  EX1_finkle: {
    height: 1.54, span: 1.56, motion: 'stride',
    build(s) {
      const { root } = s
      const leather = 0x865037
      const wool = 0x37656d
      const brass = 0xc99149
      const coal = 0x302736
      const skin = 0xc9865b
      s.ellipsoid(root, wool, [0, 0.78, 0.03], [0.35, 0.31, 0.235], [0.08, 0, 0])
      s.bevel(root, leather, [0, 0.59, 0.032], [0.64, 0.14, 0.46])
      s.bevel(root, brass, [0.05, 0.60, 0.281], [0.20, 0.138, 0.043], undefined, 'trim')
      s.bevel(root, coal, [0.05, 0.60, 0.306], [0.105, 0.065, 0.024])
      s.bevel(root, leather, [0, 0.83, -0.31], [0.57, 0.50, 0.31], [0.2, 0, 0])
      s.disc(root, 0xb0a480, [0, 1.06, -0.35], [0.13, 0.13, 0.68], [0, 0, Math.PI / 2])
      for (const side of sides) {
        s.bevel(root, leather, [side * 0.214, 1.063, -0.35], [0.083, 0.267, 0.27], [0.19, 0, 0])
        s.tube(root, 0xdb9d5b, [[side * 0.18, 0.635, 0.24], [side * 0.26, 0.88, 0.23],
          [side * 0.232, 1.015, 0.056], [side * 0.225, 0.977, -0.325]], 0.047)
        const leg = s.joint(root, 'leg', [side * 0.172, 0.56, 0.035], side, [0, side * 0.14, side * 0.11])
        s.ellipsoid(leg, 0x485760, [0, -0.15, -0.005], [0.158, 0.196, 0.153])
        s.bevel(leg, leather, [0, -0.31, 0.002], [0.277, 0.30, 0.314], [0.12, 0, 0])
        s.ellipsoid(leg, coal, [0, -0.43, 0.107], [0.149, 0.113, 0.231])
        s.bevel(leg, 0x5b4843, [0, -0.494, 0.111], [0.292, 0.083, 0.438])
        const arm = s.joint(root, 'arm', [side * 0.304, 0.942, 0.036], side, [-0.36, 0, side * 0.24])
        s.tube(arm, wool, [[0, 0.035, -0.019], [side * 0.087, -0.148, 0], [side * 0.08, -0.305, 0.055]], [0.142, 0.133, 0.095])
        s.ellipsoid(arm, skin, [side * 0.086, -0.328, 0.072], [0.103, 0.110, 0.108])
        if (side > 0) {
          s.tube(arm, leather, [[0.08, -0.49, 0.07], [0.086, -0.258, 0.08], [0.10, -0.055, 0.087]], 0.038)
          s.tube(arm, 0xa5b3be, [[-0.14, -0.13, 0.087], [0.061, -0.043, 0.087],
            [0.245, -0.085, 0.087], [0.352, -0.182, 0.09]], [0.018, 0.068, 0.045, 0.004], 'metal')
        }
      }

      const head = s.joint(root, 'head', [0, 1.194, 0.056])
      s.ellipsoid(head, skin, [0, 0.023, 0], [0.268, 0.272, 0.252])
      s.ellipsoid(head, 0xab5038, [0, -0.139, 0.133], [0.239, 0.135, 0.173], [0.15, 0, 0])
      s.ellipsoid(head, 0xd29466, [0, -0.045, 0.252], [0.105, 0.078, 0.106])
      s.ellipsoid(head, leather, [0, 0.151, -0.04], [0.296, 0.203, 0.275])
      s.ellipsoid(head, 0xa36a44, [0, 0.077, 0.012], [0.331, 0.071, 0.323])
      s.bevel(head, leather, [0.016, 0.173, 0.234], [0.202, 0.132, 0.065])
      s.disc(head, brass, [0.028, 0.172, 0.269], [0.096, 0.112, 0.077], [Math.PI / 2, 0, 0], 'trim')
      s.ellipsoid(head, 0xffd086, [0.028, 0.172, 0.309], [0.072, 0.072, 0.026], undefined, 'glow')
      for (const side of sides) {
        s.ellipsoid(head, skin, [side * 0.237, -0.02, -0.013], [0.069, 0.102, 0.075])
        s.ellipsoid(head, coal, [side * 0.111, 0.016, 0.216], [0.070, 0.043, 0.029], [0, side * 0.32, 0])
        s.ellipsoid(head, 0xe7ddc4, [side * 0.104, 0.024, 0.238], [0.034, 0.027, 0.012])
        s.tube(head, 0xca703f, [[side * 0.033, -0.098, 0.236], [side * 0.128, -0.105, 0.259],
          [side * 0.235, -0.074, 0.198]], [0.058, 0.050, 0.004])
      }
    },
  },

  // Plant summoned by Living Spores
  UNG_999t2t1: {
    height: 1.31, span: 1.52, motion: 'plant',
    build(s) {
      const { root } = s
      const stemColor = 0x457842
      const leafColor = 0x76a14c
      const veinColor = 0xa9bf61
      s.tube(root, stemColor, [[0, 0.08, 0], [-0.12, 0.42, -0.01], [0.11, 0.85, 0.045],
        [0.03, 1.09, 0.10]], [0.13, 0.11, 0.12, 0.14])
      for (let i = 0; i < 5; i += 1) {
        const rad = i * 2 * Math.PI / 5
        s.tube(root, 0x715036, [[0, 0.16, 0], [Math.cos(rad) * 0.24, 0.086, Math.sin(rad) * 0.24],
          [Math.cos(rad + 0.28) * 0.51, 0.04, Math.sin(rad + 0.28) * 0.49]], [0.098, 0.074, 0.013])
      }
      for (const side of sides) {
        const leaf = s.joint(root, 'arm', [side * 0.06, 0.52 + side * 0.08, 0.018], side,
          [-0.36, side * 0.37, 0])
        const outline = [[0, 0], [0.17, 0.21], [0.36, 0.35], [0.66, 0.41], [0.58, 0.19],
          [0.64, 0.14], [0.41, 0.052], [0.30, -0.057], [0.18, -0.034]].map(([x, y]) => [x * side, y] as const)
        s.relief(leaf, leafColor, outline, 0.045, [0, 0, 0])
        s.tube(leaf, veinColor, [[0, 0, 0.044], [side * 0.31, 0.16, 0.044],
          [side * 0.61, 0.38, 0.042]], [0.026, 0.019, 0.004])
        for (const mark of [0.18, 0.32, 0.45]) {
          s.tube(leaf, veinColor, [[side * mark, mark * 0.54, 0.044],
            [side * (mark + 0.09), mark * 0.58 - 0.076, 0.043]], [0.012, 0.003])
        }
      }
      const head = s.joint(root, 'head', [0.022, 1.067, 0.122], 0, [-0.22, 0, 0.10])
      s.ellipsoid(head, stemColor, [0, 0.035, 0], [0.33, 0.26, 0.25])
      for (let i = 0; i < 7; i += 1) {
        const angle = i * 2 * Math.PI / 7
        s.ellipsoid(head, i % 2 ? 0xd16958 : 0xe59463,
          [Math.cos(angle) * 0.24, Math.sin(angle) * 0.24, 0.145], [0.235, 0.111, 0.131],
          [0.22, 0, angle])
      }
      s.ellipsoid(head, 0x55312e, [0, 0, 0.236], [0.239, 0.208, 0.10])
      const jaw = s.joint(head, 'jaw', [0, -0.12, 0.26])
      s.ellipsoid(jaw, 0xbb574c, [0, -0.06, 0.060], [0.225, 0.101, 0.106])
      for (const x of [-0.148, -0.068, 0.068, 0.148]) {
        s.tube(head, 0xf3dcab, [[x, 0.108, 0.293], [x * 0.95, 0.019, 0.322], [x * 0.88, -0.014, 0.302]], [0.031, 0.019, 0.004])
        s.tube(jaw, 0xf3dcab, [[x, -0.028, 0.109], [x * 0.97, 0.032, 0.119]], [0.022, 0.003])
      }
    },
  },

  // Living Spores adaptation
  UNG_999t2: {
    height: 1.44, span: 1.65, motion: 'hover', lift: 0.11,
    build(s) {
      const { root } = s
      const mint = 0x91dcb4
      const sprout = 0xcaf5aa
      const violet = 0x775294
      const gill = 0x5b385d
      s.lathe(root, mint, [0, 0.03, 0], [[0, 0], [0.092, 0.065], [0.144, 0.20],
        [0.12, 0.45], [0.14, 0.68], [0.22, 0.84], [0.03, 0.88], [0, 0.88]])
      const cap = s.joint(root, 'crest', [0, 0.82, 0], 0, [-0.12, 0, 0.14])
      s.lathe(cap, violet, [0, 0, 0], [[0, -0.12], [0.29, -0.124], [0.49, -0.079], [0.59, 0.02],
        [0.56, 0.116], [0.44, 0.234], [0.25, 0.325], [0.08, 0.36], [0, 0.361]])
      s.torus(cap, 0xc07bab, [0, -0.02, 0], 0.546, 0.047, [-Math.PI / 2, 0, 0])
      for (let index = 0; index < 11; index += 1) {
        const angle = index * 2 * Math.PI / 11
        const at = (radius: number, y: number): Point => [Math.cos(angle) * radius, y, Math.sin(angle) * radius]
        s.tube(cap, gill, [at(0.11, -0.13), at(0.35, -0.14), at(0.54, -0.052)], [0.019, 0.027, 0.005])
        const radius = 0.16 + (index % 3) * 0.115
        s.ellipsoid(cap, index % 2 ? sprout : mint, at(radius, 0.36 - radius ** 2 * 0.72),
          [0.055 + (index % 3) * 0.012, 0.026, 0.056], [0, angle, 0], 'glow')
      }
      const spores = s.joint(root, 'orbit', [0, 0.60, 0])
      for (let index = 0; index < 7; index += 1) {
        const angle = index * 2 * Math.PI / 7
        const radius = 0.65 + (index % 3) * 0.065
        const size = 0.032 + (index % 3) * 0.011
        const position: Point = [Math.cos(angle) * radius, index * 0.10 - 0.22, Math.sin(angle) * radius]
        s.ellipsoid(spores, index % 2 ? sprout : 0xa981c6, position, [size, size * 1.38, size],
          [0, angle, 0.36], 'glow')
      }
    },
  },
}
