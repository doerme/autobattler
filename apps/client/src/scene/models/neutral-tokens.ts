import type { Blueprint, Point } from '../sculpt.ts'

const sides = [-1, 1] as const
const front: Point = [Math.PI / 2, 0, 0]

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
      s.bevel(root, coal, [0.05, 0.60, 0.306], [0.108, 0.071, 0.024])
      s.bevel(root, brass, [0.024, 0.60, 0.319], [0.098, 0.023, 0.019], undefined, 'trim')
      s.bevel(root, leather, [0, 0.83, -0.31], [0.57, 0.50, 0.31], [0.2, 0, 0])
      const bedroll = s.group(root, [0, 1.06, -0.35], [0, 0, -Math.PI / 2])
      s.lathe(bedroll, 0xc1ae87, [0, 0, 0], [[0, -0.335], [0.091, -0.343], [0.126, -0.319],
        [0.132, -0.224], [0.112, -0.074], [0.123, 0.167], [0.137, 0.293], [0.107, 0.34], [0, 0.335]])
      for (const side of sides) {
        s.lathe(bedroll, leather, [0, side * 0.218, 0], [[0.123, -0.045], [0.137, -0.034],
          [0.14, 0.031], [0.125, 0.046]])
        s.tube(bedroll, 0x8d765d, [[0, side * 0.345, 0], [0.036, side * 0.345, 0.044],
          [0.082, side * 0.345, -0.020], [0.016, side * 0.346, -0.091], [-0.077, side * 0.343, -0.044]],
          [0.009, 0.013, 0.015, 0.013, 0.007])
        s.tube(root, 0xdb9d5b, [[side * 0.18, 0.635, 0.24], [side * 0.26, 0.88, 0.23],
          [side * 0.232, 1.015, 0.056], [side * 0.225, 0.977, -0.325]], 0.047)
        s.bevel(root, brass, [side * 0.243, 0.812, 0.268], [0.108, 0.063, 0.030], [0, side * 0.25, side * -0.27], 'trim')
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
          s.relief(arm, 0x748192, [[-0.163, -0.137], [-0.057, -0.041], [0.08, 0.008], [0.221, -0.033],
            [0.299, -0.087], [0.367, -0.182], [0.249, -0.122], [0.106, -0.097], [-0.045, -0.105]],
          0.055, [0, 0, 0.087], undefined, 'metal')
          s.relief(arm, 0xb5c0c4, [[-0.151, -0.128], [-0.051, -0.045], [0.085, 0.004], [0.218, -0.039],
            [0.30, -0.098], [0.19, -0.068], [0.073, -0.032], [-0.049, -0.063]],
          0.015, [0, 0, 0.119], undefined, 'metal')
          s.disc(arm, brass, [0.092, -0.064, 0.128], [0.036, 0.045, 0.035], front, 'metal')
        }
      }

      const head = s.joint(root, 'head', [0, 1.194, 0.056])
      s.ellipsoid(head, skin, [0, 0.023, 0], [0.268, 0.272, 0.252])
      s.ellipsoid(head, 0xab5038, [0, -0.139, 0.133], [0.239, 0.135, 0.173], [0.15, 0, 0])
      s.ellipsoid(head, 0xd29466, [0, -0.045, 0.252], [0.105, 0.078, 0.106])
      s.ellipsoid(head, leather, [0, 0.151, -0.04], [0.296, 0.203, 0.275])
      s.ellipsoid(head, 0xa36a44, [0, 0.077, 0.012], [0.331, 0.071, 0.323])
      s.bevel(head, leather, [0.016, 0.173, 0.234], [0.202, 0.132, 0.065])
      const lamp = s.group(head, [0.028, 0.172, 0.269], [-0.11, 0.03, 0])
      s.lathe(lamp, brass, [0, 0, 0], [[0.076, -0.035], [0.108, -0.019], [0.112, 0.024], [0.101, 0.057],
        [0.081, 0.062], [0.068, 0.044]], front, 'trim')
      s.lathe(lamp, 0xffd086, [0, 0, 0], [[0.069, 0.042], [0.068, 0.057], [0.041, 0.067], [0, 0.069]], front, 'glow')
      s.facet(lamp, 0xfff4cf, [-0.02, 0.027, 0.069], [0.039, 0.012, 0.008], [0, 0, 0.42], 'glow')
      for (const side of sides) {
        s.ellipsoid(head, skin, [side * 0.237, -0.02, -0.013], [0.069, 0.102, 0.075])
        s.ellipsoid(head, coal, [side * 0.111, 0.016, 0.216], [0.070, 0.043, 0.029], [0, side * 0.32, 0])
        s.ellipsoid(head, 0xe7ddc4, [side * 0.104, 0.024, 0.238], [0.034, 0.027, 0.012])
        s.ellipsoid(head, coal, [side * 0.097, 0.021, 0.249], [0.014, 0.019, 0.008])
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
      const petalColors = [0xe59360, 0xd97757, 0xdc8058, 0xc66753, 0xda845c, 0xde7c54, 0xe99b65] as const
      s.tube(root, stemColor, [[0, 0.08, 0], [-0.12, 0.42, -0.01], [0.11, 0.85, 0.045],
        [0.03, 1.09, 0.10]], [0.13, 0.11, 0.12, 0.14])
      for (let i = 0; i < 5; i += 1) {
        const angle = i * 2 * Math.PI / 5
        const rootlet = s.group(root, [0, 0, 0], [0, angle, 0])
        s.tube(rootlet, 0x715036, [[0, 0.16, 0], [0.24, 0.086, 0], [0.49, 0.04, 0.136]], [0.098, 0.074, 0.013])
        s.tube(rootlet, 0x94653f, [[0.16, 0.097, 0.034], [0.267, 0.049, -0.096], [0.368, 0.032, -0.12]],
          [0.042, 0.028, 0.006])
      }
      for (const side of sides) {
        const leaf = s.joint(root, 'arm', [side * 0.06, 0.52 + side * 0.08, 0.018], side,
          [-0.36, side * 0.37, 0])
        const blade = [
          [[0.005, 0.024, -0.013], [0.056, 0.019, 0.012], [0.054, -0.025, -0.009]],
          [[0.161, 0.226, -0.014], [0.22, 0.126, 0.056], [0.289, -0.037, -0.017]],
          [[0.305, 0.309, -0.026], [0.373, 0.214, 0.084], [0.410, 0.039, -0.014]],
          [[0.467, 0.367, -0.073], [0.517, 0.294, 0.065], [0.606, 0.141, -0.005]],
          [[0.633, 0.411, -0.055], [0.656, 0.396, -0.043], [0.644, 0.373, -0.040]],
        ] as const
        s.ribbon(leaf, leafColor, blade.map(row => row.map(([x, y, z]) => [side * x, y, z])), 'matte', 0.024)
        s.tube(leaf, veinColor, blade.map((row): Point => [side * row[1][0], row[1][1], row[1][2] + 0.014]),
          [0.025, 0.022, 0.016, 0.011, 0.004])
        for (const [edge, middle] of blade.slice(1, 4)) {
          s.ribbon(leaf, veinColor, [
            [[side * middle[0], middle[1] - 0.012, middle[2] + 0.016], [side * middle[0], middle[1] + 0.019, middle[2] + 0.015]],
            [[side * (edge[0] + 0.019), edge[1] - 0.017, edge[2] + 0.012], [side * (edge[0] + 0.014), edge[1] - 0.010, edge[2] + 0.012]],
          ], 'matte', 0.010)
        }
      }
      const head = s.joint(root, 'head', [0.022, 1.067, 0.122], 0, [-0.22, 0, 0.10])
      s.ellipsoid(head, stemColor, [0, 0.035, 0], [0.33, 0.26, 0.25])
      for (let i = 0; i < 7; i += 1) {
        const angle = i * 2 * Math.PI / 7 - 0.26
        const petal = s.group(head, [0, 0, 0], [0, 0, angle])
        const width = i % 2 ? 0.91 : 1
        const curl = i % 3 ? 0.011 : -0.019
        s.ribbon(petal, petalColors[i], [
          [[-0.092, 0.114, 0.158], [0, 0.119, 0.231], [0.092, 0.117, 0.159]],
          [[-0.156 * width, 0.219, 0.191], [0, 0.251, 0.277], [0.164 * width, 0.206, 0.203]],
          [[-0.127 * width, 0.320, 0.181], [0.010, 0.337, 0.258], [0.117 * width, 0.313, 0.183]],
          [[-0.044, 0.366, 0.141 + curl], [0.023, 0.428, 0.157 + curl], [0.090, 0.355, 0.130 + curl]],
        ], 'matte', 0.032)
        s.ribbon(petal, 0xb75c50, [
          [[-0.025, 0.137, 0.242], [0.027, 0.142, 0.245]],
          [[-0.022, 0.234, 0.283], [0.017, 0.244, 0.285]],
          [[-0.001, 0.331, 0.267], [0.014, 0.332, 0.267]],
        ], 'matte', 0.012)
      }
      s.ellipsoid(head, 0x55312e, [0, 0, 0.230], [0.226, 0.205, 0.093])
      s.tube(head, 0xd5815a, [[-0.189, 0.011, 0.261], [-0.133, 0.106, 0.293], [0, 0.133, 0.315],
        [0.142, 0.102, 0.289], [0.199, 0.019, 0.261]], [0.033, 0.049, 0.048, 0.042, 0.029])
      const jaw = s.joint(head, 'jaw', [0, -0.12, 0.26])
      s.ellipsoid(jaw, 0xbb574c, [0, -0.06, 0.060], [0.225, 0.101, 0.106])
      s.ellipsoid(jaw, 0xb37465, [0, -0.009, 0.091], [0.121, 0.043, 0.053], [-0.15, 0, 0])
      for (const x of [-0.153, -0.070, 0.075, 0.154]) {
        const height = 0.092 + (0.154 - Math.abs(x)) * 0.39
        s.relief(head, 0xf3dcab, [[-0.029, 0], [0.025, 0], [0.019, -height * 0.60],
          [-x * 0.12, -height], [-0.020, -height * 0.48]], 0.022, [x, 0.105, 0.304 - Math.abs(x) * 0.15],
          [-0.16, x * 2.1, -x * 0.97])
        s.relief(jaw, 0xf3dcab, [[-0.022, 0], [0.021, 0], [x * -0.055, 0.056], [-0.016, 0.023]],
          0.022, [x, -0.037, 0.117 - Math.abs(x) * 0.10], [-0.13, x * 2, x])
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
      s.lathe(root, 0x65a999, [0, 0.03, 0], [[0, 0], [0.092, 0.065], [0.144, 0.20],
        [0.12, 0.45], [0.14, 0.68], [0.22, 0.84], [0.03, 0.88], [0, 0.88]])
      for (let i = 0; i < 5; i++) {
        const stem = s.group(root, [0, 0.034, 0], [0, i * 2 * Math.PI / 5, 0])
        s.ribbon(stem, mint, [
          [[-0.027, 0.660, 0.142], [0.018, 0.696, 0.153], [0.046, 0.676, 0.143]],
          [[-0.048, 0.455, 0.111], [-0.014, 0.435, 0.139], [0.023, 0.470, 0.122]],
          [[-0.030, 0.215, 0.151], [0.008, 0.192, 0.167], [0.037, 0.223, 0.144]],
          [[0.016, 0.056, 0.082], [0.031, 0.039, 0.083], [0.047, 0.067, 0.083]],
        ], 'matte', 0.016)
      }
      const cap = s.joint(root, 'crest', [0, 0.82, 0], 0, [-0.12, 0, 0.14])
      const capProfile = [[0, 0.361], [0.08, 0.36], [0.25, 0.325], [0.44, 0.234], [0.53, 0.152],
        [0.576, 0.082], [0.59, 0.02], [0.58, -0.02], [0.535, -0.062]] as const
      s.lathe(cap, 0xb484a5, [0, 0, 0], [[0, -0.156], [0.174, -0.161], [0.35, -0.139], [0.476, -0.099],
        [0.55, -0.053], [0.57, 0.023]])
      s.lathe(cap, violet, [0, 0, 0], [...capProfile].reverse())
      s.lathe(cap, 0xcc8eb1, [0, 0, 0], [[0.535, -0.064], [0.571, -0.050], [0.591, -0.018],
        [0.596, 0.010], [0.59, 0.035], [0.58, 0.041]])
      for (let index = 0; index < 11; index += 1) {
        const angle = index * 2 * Math.PI / 11
        const rib = s.group(cap, [0, 0, 0], [0, angle, 0])
        s.ribbon(rib, gill, [
          [[-0.012, -0.160, 0.124], [0, -0.189, 0.124], [0.012, -0.160, 0.124]],
          [[-0.020, -0.146, 0.326], [0.002, -0.185, 0.325], [0.021, -0.146, 0.326]],
          [[-0.013, -0.109, 0.464], [0.015, -0.145, 0.469], [0.034, -0.108, 0.468]],
          [[0.024, -0.065, 0.527], [0.031, -0.087, 0.538], [0.037, -0.069, 0.533]],
        ], 'matte', 0.019)
      }
      for (const [x, z, rx, rz, turn] of [[-0.096, 0.183, 0.082, 0.066, 0.41], [0.21, 0.199, 0.067, 0.088, -0.39],
        [-0.297, 0.282, 0.065, 0.051, 0.40], [0.314, -0.031, 0.077, 0.060, 0.77], [-0.326, -0.106, 0.063, 0.101, -0.41],
        [0.068, -0.253, 0.086, 0.059, 0.23], [0.308, -0.322, 0.057, 0.051, 0.15], [-0.117, -0.411, 0.050, 0.056, 0.36],
        [-0.015, 0.397, 0.050, 0.056, -0.56]] as const) {
        const rows = [-1, 0, 1].map(row => [-1, 0, 1].map((column): Point => {
          const dx = column * rx * (row === 0 ? 1 : 0.58)
          const dz = row * rz * (column === 0 ? 1 : 0.69)
          const px = x + dx * Math.cos(turn) - dz * Math.sin(turn)
          const pz = z + dx * Math.sin(turn) + dz * Math.cos(turn)
          const radius = Math.hypot(px, pz)
          const edge = capProfile.findIndex(([r]) => r >= radius)
          const [r0, y0] = capProfile[edge - 1]
          const [r1, y1] = capProfile[edge]
          const y = y0 + (y1 - y0) * (radius - r0) / (r1 - r0)
          return [px, y + (row === 0 && column === 0 ? 0.017 : 0.008), pz]
        }))
        s.ribbon(cap, sprout, rows, 'glow', 0.012)
      }
      const spores = s.joint(root, 'orbit', [0, 0.60, 0])
      for (let index = 0; index < 7; index += 1) {
        const angle = index * 2 * Math.PI / 7
        const radius = 0.65 + (index % 3) * 0.065
        const size = 0.032 + (index % 3) * 0.011
        const position: Point = [Math.cos(angle) * radius, index * 0.10 - 0.22, Math.sin(angle) * radius]
        s.facet(spores, index % 2 ? sprout : 0xc097db, position, [size, size * 1.38, size], [0, angle, 0.36], 'glow')
      }
    },
  },
}
