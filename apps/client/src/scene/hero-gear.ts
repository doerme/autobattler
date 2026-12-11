import type { Group } from 'three'
import type { Equipment, Insignia } from './hero-identities.ts'
import type { HeroStyle } from './hero-tailoring.ts'
import type { Point, Sculpt } from './sculpt.ts'

const upright: Point = [Math.PI / 2, 0, 0]
const sides = [-1, 1] as const
const hide = 0x614135
const ivory = 0xe7d1aa

type Gear = Exclude<Equipment, import('./hero-models.ts').HeroModelId>

export function sculptGear(s: Sculpt, g: Group, id: Gear, { cloth, plate, trim, light }: HeroStyle): Point {
  switch (id) {
    case 'knife':
    case 'sword':
    case 'runeSword': {
      const length = id === 'knife' ? 0.48 : id === 'runeSword' ? 1.03 : 0.84
      const width = id === 'runeSword' ? 0.118 : 0.067
      s.tube(g, hide, [[0, -0.23, 0], [0, 0.19, 0]], [0.039, 0.036], 'hide')
      s.ellipsoid(g, trim, [0, -0.213, 0], [0.061, 0.064, 0.052], undefined, 'trim')
      s.tube(g, trim, [[-0.19, 0.134, 0], [-0.099, 0.151, 0], [0, 0.194, 0], [0.098, 0.157, 0], [0.175, 0.181, 0]],
        [0.013, 0.035, 0.046, 0.036, 0.015], 'trim')
      s.relief(g, plate, [[-width, 0.18], [width, 0.18], [width * 0.96, length * 0.82], [0.04, length],
        [-width * 0.79, length * 0.79]], 0.051, [0, 0, 0], undefined, 'metal')
      for (const side of sides) s.tube(g, ivory, [[side * width * 0.92, 0.23, 0.027], [side * width * 0.83, length * 0.80, 0.027],
        [0.04, length, 0.009]], [0.014, 0.011, 0.002], 'metal')
      if (id === 'runeSword') for (const y of [0.27, 0.43, 0.65]) s.facet(g, light, [0.01, y, 0.041],
        [0.022, 0.043, 0.013], [0, 0, y], 'glow')
      return [0, length * 0.89, 0.04]
    }
    case 'axe':
    case 'cleaver': {
      const heavy = id === 'cleaver'
      s.tube(g, hide, [[0, -0.46, 0], [-0.023, 0.13, 0], [0.028, 0.61, 0]], heavy ? 0.052 : 0.043, 'hide')
      s.bevel(g, trim, [0.015, 0.488, 0], [0.18, 0.255, 0.167], undefined, 'trim')
      const head = heavy ? [[-0.36, 0.24], [0.074, 0.174], [0.088, -0.12], [-0.278, -0.19], [-0.39, -0.072]] as const :
        [[-0.27, 0.29], [-0.044, 0.15], [0.15, 0.098], [0.142, -0.081], [-0.095, -0.095], [-0.304, -0.188], [-0.363, 0.008]] as const
      s.relief(g, plate, head, heavy ? 0.14 : 0.105, [0.003, 0.49, 0], undefined, 'metal')
      s.tube(g, ivory, [[head[0][0], 0.49 + head[0][1], 0.059], [-0.36, 0.50, 0.076], [-0.30, 0.29, 0.072]], 0.020, 'metal')
      s.facet(g, light, [-0.105, 0.51, 0.088], [0.045, 0.063, 0.023], [0, 0, 0.42], 'glow')
      return [-0.31, 0.54, 0.065]
    }
    case 'glaive': {
      s.tube(g, hide, [[-0.12, -0.144, 0], [0.02, 0.11, 0], [0.19, 0.234, 0]], 0.046, 'hide')
      for (const side of sides) {
        const blade = s.group(g, [0, 0.05, 0], [0, 0, side === 1 ? 0 : Math.PI])
        s.relief(blade, plate, [[0.008, 0.012], [-0.151, 0.104], [-0.141, 0.333], [0.039, 0.588], [0.280, 0.664],
          [0.148, 0.509], [0.071, 0.323], [0.101, 0.159]], 0.062, [0, 0, 0], undefined, 'metal')
        s.tube(blade, light, [[-0.131, 0.151, 0.039], [-0.12, 0.328, 0.038], [0.060, 0.568, 0.038],
          [0.261, 0.649, 0.032]], [0.013, 0.021, 0.015, 0.004], 'glow')
      }
      s.torus(g, trim, [0, 0.059, 0], 0.076, 0.025, undefined, 'trim')
      return [0.12, 0.51, 0.055]
    }
    case 'rifle':
    case 'cannon': {
      const cannon = id === 'cannon'
      const bore = cannon ? 0.143 : 0.071
      s.relief(g, hide, [[-0.13, -0.34], [0.083, -0.32], [0.101, -0.091], [0.077, 0.14], [-0.066, 0.18],
        [-0.071, -0.086], [-0.19, -0.221]], cannon ? 0.17 : 0.092, [0, 0, 0], undefined, 'hide')
      s.lathe(g, plate, [0, 0.061, 0], [[bore * 1.06, 0], [bore, 0.17], [bore * 0.70, 0.42], [bore, 0.68],
        [bore * 1.15, 0.71], [bore * 1.14, 0.76], [bore * 0.72, 0.76], [bore * 0.70, 0.20]], undefined, 'metal')
      for (const y of [0.24, 0.60, 0.80]) s.torus(g, trim, [0, y, 0], bore * 0.94, 0.021, upright, 'trim')
      s.disc(g, 0x362733, [0, 0.737, 0], [bore * 0.61, bore * 0.61, 0.019], undefined, 'metal')
      s.bevel(g, trim, [0.066, 0.43, 0.039], [0.067, 0.239, 0.045], undefined, 'trim')
      return [0, 0.84, 0]
    }
    case 'ladle':
    case 'crownStaff':
    case 'frostMace':
    case 'branch':
    case 'spore': {
      s.tube(g, hide, [[0.033, -0.57, -0.038], [-0.041, -0.18, 0.017], [-0.014, 0.11, 0], [0.024, 0.60, 0]],
        [0.041, 0.060, 0.052, 0.035], 'hide')
      s.torus(g, trim, [-0.017, 0.130, 0], 0.053, 0.020, upright, 'trim')
      if (id === 'ladle') {
        s.lathe(g, trim, [0.025, 0.556, 0.045], [[0, -0.11], [0.102, -0.080], [0.172, 0.064], [0.154, 0.075],
          [0.088, -0.056], [0, -0.074]], upright, 'metal')
        s.ellipsoid(g, light, [0.028, 0.554, 0.094], [0.104, 0.098, 0.027], undefined, 'trim')
      } else if (id === 'frostMace' || id === 'crownStaff') {
        s.facet(g, light, [0.023, 0.68, 0], id === 'frostMace' ? [0.179, 0.202, 0.155] : [0.102, 0.153, 0.103], undefined, 'glow')
        for (const side of sides) s.tube(g, trim, [[0, 0.49, 0.06], [side * 0.144, 0.61, 0.075],
          [side * 0.11, 0.80, 0.026]], [0.029, 0.038, 0.005], 'trim')
        s.torus(g, trim, [0.014, 0.57, 0], 0.12, 0.028, upright, 'trim')
      } else if (id === 'spore') {
        for (const i of [-1, 0, 1]) {
          const y = 0.71 - Math.abs(i) * 0.116
          const x = i * 0.103
          s.tube(g, ivory, [[0.019, 0.47, 0], [x, y, 0]], [0.025, 0.042])
          s.lathe(g, cloth, [x, y, 0], [[0, -0.023], [0.12, -0.031], [0.134, -0.011], [0.084, 0.079], [0, 0.122]],
            [0, 0, -i * 0.36], 'cloth')
          s.facet(g, light, [x, y + 0.036, 0.092], [0.043, 0.037, 0.023], undefined, 'glow')
        }
      } else {
        for (const side of sides) {
          s.tube(g, hide, [[0.018, 0.50, 0], [side * 0.116, 0.63, 0.024], [side * 0.181, 0.78, 0.018]], [0.044, 0.042, 0.006], 'hide')
          s.relief(g, cloth, [[-0.09, -0.06], [-0.07, 0.071], [0.034, 0.162], [0.117, 0.058], [0.06, -0.012]], 0.035,
            [side * 0.149, 0.71, 0.042], [0, side * 0.45, -side * 0.58], 'cloth')
        }
        s.facet(g, light, [0.026, 0.71, 0.05], [0.069, 0.089, 0.063], undefined, 'glow')
      }
      return [0.02, id === 'ladle' ? 0.55 : 0.73, 0.07]
    }
    case 'claw':
    case 'hook': {
      s.lathe(g, plate, [0, 0, 0], [[0.087, -0.16], [0.102, -0.05], [0.097, 0.094], [0.058, 0.157]], undefined, 'metal')
      s.torus(g, trim, [0, -0.04, 0], 0.104, 0.021, upright, 'trim')
      for (const i of id === 'hook' ? [0] : [-1, 0, 1]) {
        s.tube(g, id === 'hook' ? trim : ivory, [[i * 0.075, 0.101, 0], [i * 0.124 + 0.042, 0.271, 0.004],
          [i * 0.129 + 0.069, 0.421 - Math.abs(i) * 0.075, 0.029], [i * 0.105 - 0.041, 0.388, 0.093]],
        [0.048, 0.043, 0.023, 0.003], 'metal')
      }
      return [0, 0.365, 0.078]
    }
    case 'saw':
    case 'wrench': {
      s.tube(g, hide, [[0, -0.295, 0], [0, -0.053, 0], [0.026, 0.395, 0]], [0.045, 0.052, 0.045], 'hide')
      if (id === 'saw') {
        const blade = s.joint(g, 'blade', [0.034, 0.37, 0.019])
        s.disc(blade, plate, [0, 0, 0], [0.176, 0.176, 0.059], upright, 'metal')
        s.torus(blade, trim, [0, 0, 0.035], 0.127, 0.016, undefined, 'trim')
        for (let i = 0; i < 10; i += 1) {
          const a = i * Math.PI / 5
          s.facet(blade, trim, [Math.sin(a) * 0.177, Math.cos(a) * 0.177, 0], [0.050, 0.071, 0.044], [0, 0, -a - 0.33], 'metal')
        }
        s.facet(blade, light, [0, 0, 0.055], [0.068, 0.067, 0.035], undefined, 'glow')
      } else {
        s.relief(g, plate, [[-0.056, -0.113], [-0.129, 0.005], [-0.161, 0.144], [-0.096, 0.218], [-0.071, 0.118],
          [0.056, 0.087], [0.126, 0.177], [0.157, 0.11], [0.102, -0.054], [0.053, -0.114]], 0.084,
        [0.027, 0.349, 0], undefined, 'metal')
        s.bevel(g, trim, [0.028, 0.364, 0.063], [0.12, 0.076, 0.038], undefined, 'trim')
      }
      return [0.035, 0.52, 0.068]
    }
    case 'mirror':
    case 'magnifier':
    case 'compass': {
      const large = id === 'mirror' ? 0.215 : id === 'magnifier' ? 0.192 : 0.157
      s.tube(g, hide, [[0, -0.17, 0], [0, 0.127, 0], [0, 0.174, 0]], 0.041, 'hide')
      const lens = s.group(g, [0, 0.121 + large, 0.023], [0.08, -0.15, -0.09])
      lens.scale.y = id === 'mirror' ? 1.21 : 1
      s.torus(lens, trim, [0, 0, 0], large, 0.033, undefined, 'trim')
      s.ellipsoid(lens, id === 'magnifier' ? 0x6caaa1 : light, [0, 0, -0.012], [large * 0.91, large * 0.92, 0.028], undefined, 'metal')
      for (const side of sides) s.facet(lens, id === 'compass' ? plate : ivory, [side * large * 0.29, 0.026, 0.034],
        [0.014, large * 0.62, 0.013], [0, 0, id === 'compass' ? side * 0.84 : -0.39], 'trim')
      return [0, 0.121 + large, 0.067]
    }
    case 'flask':
    case 'censer': {
      const censer = id === 'censer'
      const jar = s.group(g, [0, censer ? 0.300 : 0.218, 0.009], [0, 0, -0.18])
      s.lathe(jar, censer ? plate : light, [0, 0, 0], [[0, -0.147], [0.107, -0.138], [0.167, -0.068],
        [0.177, -0.015], [0.139, 0.052], [0.062, 0.103], [0.054, 0.204], [0.073, 0.211]], undefined, censer ? 'metal' : 'trim')
      s.torus(jar, trim, [0, 0.205, 0], 0.073, 0.019, upright, 'trim')
      s.facet(jar, light, [0, 0.064, 0.139], [0.075, 0.061, 0.022], undefined, 'glow')
      if (censer) s.torus(jar, trim, [0, 0.25, 0], 0.067, 0.016, undefined, 'trim')
      else s.bevel(jar, hide, [0, 0.221, 0], [0.091, 0.057, 0.093], undefined, 'hide')
      return [0, censer ? 0.64 : 0.50, 0.07]
    }
    case 'guitar': {
      const instrument = s.group(g, [0, 0, 0.052], [0.08, 0, -0.69])
      s.relief(instrument, cloth, [[-0.14, 0.00], [-0.27, -0.14], [-0.18, -0.47], [0, -0.389], [0.201, -0.456],
        [0.29, -0.19], [0.18, 0.034], [0.06, -0.056]], 0.105, [0, 0, 0], undefined, 'metal')
      s.bevel(instrument, hide, [0.026, 0.192, 0.012], [0.103, 0.55, 0.075], undefined, 'hide')
      s.relief(instrument, trim, [[-0.054, -0.072], [-0.076, 0.113], [0.094, 0.16], [0.061, -0.054]], 0.055,
        [0.026, 0.478, 0], undefined, 'trim')
      for (const y of [-0.09, -0.231]) s.bevel(instrument, plate, [0.026, y, 0.073], [0.147, 0.055, 0.030], undefined, 'metal')
      for (const x of [-0.032, -0.011, 0.011, 0.032]) s.tube(instrument, ivory, [[0.026 + x, -0.295, 0.10],
        [0.026 + x * 1.17, 0.505, 0.058]], 0.005, 'trim')
      return [0.18, -0.105, 0.157]
    }
    case 'pillow': {
      const cushion = s.group(g, [0.02, 0.18, 0.031], [0.21, 0.18, -0.24])
      s.bevel(cushion, cloth, [0, 0, 0], [0.40, 0.366, 0.172], undefined, 'cloth')
      s.ellipsoid(cushion, plate, [0, 0.008, 0.042], [0.206, 0.184, 0.113], undefined, 'cloth')
      for (const x of sides) for (const y of sides) s.tube(cushion, trim, [[x * 0.158, y * 0.137, 0.049],
        [x * 0.20, y * 0.19, 0.019], [x * 0.206, y * 0.148 - 0.07, 0.013]], [0.014, 0.027, 0.008], 'trim')
      s.facet(cushion, light, [0, 0, 0.15], [0.075, 0.081, 0.010], undefined, 'trim')
      return [0.02, 0.19, 0.18]
    }
    case 'hourglass': {
      const timer = s.group(g, [0, 0.237, 0.02], [0, 0, -0.18])
      for (const y of [-0.161, 0.161]) s.disc(timer, trim, [0, y, 0], [0.163, 0.153, 0.044], undefined, 'trim')
      s.lathe(timer, light, [0, 0, 0], [[0.130, -0.148], [0.102, -0.107], [0.039, -0.014], [0.031, 0.002],
        [0.062, 0.082], [0.128, 0.149]], undefined, 'metal')
      for (const side of sides) s.tube(timer, plate, [[side * 0.133, -0.166, 0.024], [side * 0.159, -0.02, 0.05],
        [side * 0.133, 0.165, 0.024]], [0.021, 0.018, 0.022], 'metal')
      s.facet(timer, light, [0, 0.002, 0.059], [0.041, 0.034, 0.022], undefined, 'glow')
      return [0, 0.239, 0.077]
    }
    case 'coins':
    case 'tickets': {
      for (const i of [-1, 0, 1]) {
        const z = 0.037 - i * 0.023
        const y = 0.218 - Math.abs(i) * 0.032
        if (id === 'coins') {
          s.disc(g, trim, [i * 0.104, y, z], [0.104, 0.104, 0.027], [1.49, i * 0.20, 0], 'trim')
          s.torus(g, plate, [i * 0.104, y, z + 0.017], 0.072, 0.009, undefined, 'metal')
        } else {
          s.relief(g, i ? ivory : cloth, [[-0.107, 0.149], [0.108, 0.149], [0.108, 0.071], [0.085, 0.050],
            [0.111, 0.017], [0.110, -0.117], [-0.104, -0.117]], 0.023, [i * 0.088, y, z], [0, 0, -i * 0.35], 'cloth')
          s.facet(g, trim, [i * 0.091, y, z + 0.027], [0.047, 0.065, 0.012], [0, 0, -i * 0.35], 'trim')
        }
      }
      return [0, 0.25, 0.08]
    }
  }
}

export function sculptInsignia(s: Sculpt, torso: Group, id: Insignia, { width, cloth, plate, trim, light, skin }: HeroStyle) {
  switch (id) {
    case 'banner':
    case 'quiver': {
      const rack = s.group(torso, [-width * 0.54, 0.05, -0.26], [0.07, -0.16, 0.46])
      if (id === 'quiver') {
        s.lathe(rack, plate, [0, 0.045, 0], [[0, -0.37], [0.11, -0.32], [0.14, 0.207], [0.124, 0.254], [0.109, 0.205]], undefined, 'hide')
        for (const i of [-1, 0, 1]) {
          s.tube(rack, hide, [[i * 0.071, -0.21, 0], [i * 0.082, 0.55 + i * 0.07, 0]], 0.012)
          s.facet(rack, trim, [i * 0.082, 0.46 + i * 0.07, 0], [0.051, 0.124, 0.029], undefined, 'trim')
        }
      } else {
        s.tube(rack, hide, [[0, -0.53, 0], [0, 0.21, 0], [0, 0.80, 0]], 0.033, 'hide')
        s.facet(rack, trim, [0, 0.81, 0], [0.073, 0.111, 0.069], undefined, 'trim')
        s.ribbon(rack, cloth, [
          [[0, 0.75, 0], [-0.202, 0.71, -0.032], [-0.398, 0.723, 0.019]],
          [[0, 0.54, 0], [-0.163, 0.52, 0.022], [-0.373, 0.50, -0.018]],
          [[0, 0.22, 0], [-0.159, 0.338, 0.031], [-0.368, 0.24, -0.035]],
        ], 'cloth', 0.034)
        s.facet(rack, trim, [-0.192, 0.542, 0.045], [0.081, 0.119, 0.019], undefined, 'trim')
      }
      break
    }
    case 'bones':
    case 'leaves':
    case 'crystals':
    case 'spores': {
      for (const side of sides) for (const i of [0, 1, 2]) {
        const x = side * (width * 0.68 + i * 0.093)
        const y = 0.211 - i * 0.035
        const z = -0.073 - Math.abs(i - 1) * 0.066
        if (id === 'bones') s.tube(torso, ivory, [[x * 0.84, y - 0.034, z], [x, y + 0.13, z],
          [x * 1.16, y + 0.21 + i * 0.053, z - 0.023]], [0.065, 0.042, 0.005], 'hide')
        else if (id === 'leaves') s.relief(torso, i === 1 ? trim : cloth,
          [[-0.11, -0.055], [-0.086, 0.102], [-0.016, 0.219], [0.121, 0.108], [0.108, -0.040]], 0.040,
          [x, y, z], [0.23, side * 0.17, -side * (0.47 + i * 0.13)], 'cloth')
        else if (id === 'crystals') s.facet(torso, i === 1 ? light : plate, [x, y + 0.142, z], [0.076, 0.198 - i * 0.025, 0.079],
          [0.23, side * 0.13, -side * (0.35 + i * 0.21)], i === 1 ? 'glow' : 'trim')
        else {
          const cap = s.group(torso, [x * 1.09, y + 0.084, z], [0, 0, side * 0.28 * i])
          s.tube(cap, ivory, [[0, -0.10, 0], [0, 0.042, 0]], [0.03, 0.029])
          s.lathe(cap, cloth, [0, 0.036, 0], [[0, -0.015], [0.092, -0.024], [0.121, -0.016], [0.092, 0.061], [0, 0.094]], undefined, 'cloth')
          s.facet(cap, light, [0, 0.054, 0.078], [0.03, 0.031, 0.016], undefined, 'glow')
        }
      }
      break
    }
    case 'wolfFur':
    case 'mantle':
    case 'lightRibbons': {
      for (const side of sides) {
        const panel = s.joint(torso, 'crest', [side * width * 0.52, 0.24, -0.144], side)
        const reach = width * (id === 'wolfFur' ? 0.89 : 1.27)
        const drop = id === 'lightRibbons' ? 0.69 : 0.43
        s.ribbon(panel, id === 'wolfFur' ? ivory : cloth, [
          [[-side * 0.131, 0.079, -0.031], [side * reach * 0.38, 0.109, -0.073], [side * reach, 0.046, -0.098]],
          [[-side * 0.116, -0.19, -0.079], [side * reach * 0.44, -0.133, -0.194], [side * reach * 1.05, -0.118, -0.151]],
          [[-side * 0.061, -drop, -0.164], [side * reach * 0.52, -drop + 0.048, -0.288], [side * reach * 1.24, -drop + 0.092, -0.36]],
        ], 'cloth', id === 'wolfFur' ? 0.072 : 0.035)
        s.tube(panel, id === 'lightRibbons' ? light : trim, [[side * reach, 0.046, -0.095], [side * reach * 1.05, -0.118, -0.15],
          [side * reach * 1.24, -drop + 0.092, -0.36]], 0.016, id === 'lightRibbons' ? 'glow' : 'trim')
      }
      break
    }
    case 'tanks':
    case 'backpack': {
      const pack = s.group(torso, [0, 0.017, -0.272])
      s.bevel(pack, id === 'backpack' ? hide : plate, [0, -0.02, -0.082], [width * 1.45, 0.43, 0.16], undefined, id === 'backpack' ? 'hide' : 'metal')
      for (const side of sides) {
        const x = side * width * 0.66
        s.lathe(pack, id === 'tanks' ? plate : cloth, [x, 0, -0.152], [[0, -0.274], [0.103, -0.248], [0.111, -0.194],
          [0.111, 0.221], [0.081, 0.286], [0, 0.299]], [0, 0, -side * 0.12], id === 'tanks' ? 'metal' : 'hide')
        s.torus(pack, trim, [x, 0.15, -0.152], 0.109, 0.022, [1.57, 0, -side * 0.12], 'trim')
        s.tube(pack, trim, [[x, 0.237, -0.18], [x + side * 0.10, 0.39, -0.195], [x + side * 0.19, 0.29, -0.148]], [0.025, 0.033, 0.014], 'trim')
        s.facet(pack, light, [x + side * 0.16, 0.298, -0.138], [0.032, 0.043, 0.032], undefined, 'glow')
      }
      break
    }
    case 'parrot':
    case 'phoenix': {
      const bird = s.joint(torso, 'crest', [-width * 0.69, 0.32, -0.049], -1, [0, -0.28, 0.20])
      const fire = id === 'phoenix'
      const plume = fire ? 0xfb703f : 0xcb633f
      s.ellipsoid(bird, plume, [0, 0.103, 0], [0.136, 0.177, 0.127], [0.37, 0, 0])
      s.ellipsoid(bird, fire ? light : 0x8bb66e, [0, 0.259, 0.047], [0.104, 0.111, 0.101])
      s.tube(bird, trim, [[0, 0.267, 0.12], [0.017, 0.230, 0.206], [0.015, 0.181, 0.192]], [0.050, 0.041, 0.004], 'trim')
      for (const side of sides) {
        const wing = s.joint(bird, 'wing', [side * 0.088, 0.17, -0.05], side)
        s.facet(bird, 0x422d3e, [side * 0.073, 0.273, 0.118], [0.026, 0.025, 0.015])
        s.ribbon(wing, fire ? plume : 0x427a9e, [
          [[0, 0.046, 0], [side * 0.110, 0.14, -0.079], [side * 0.21, fire ? 0.285 : 0.082, -0.174]],
          [[0, -0.031, 0], [side * 0.137, 0.004, -0.111], [side * 0.18, fire ? 0.051 : -0.11, -0.207]],
          [[0, -0.079, 0], [side * 0.124, -0.117, -0.141], [side * 0.074, -0.182, -0.23]],
        ], 'hide', 0.028)
      }
      break
    }
    case 'extraArms':
    case 'wings': {
      for (const side of sides) {
        const arm = s.joint(torso, id === 'wings' ? 'wing' : 'arm',
          [side * (id === 'wings' ? 0.14 : width * 0.67), id === 'wings' ? 0.17 : -0.042, -0.143], side)
        if (id === 'wings') {
          s.ribbon(arm, cloth, [
            [[0, 0, 0], [side * 0.489, 0.350, -0.197], [side * 0.821, 0.573, -0.344]],
            [[0, -0.125, 0], [side * 0.526, 0.135, -0.272], [side * 0.876, 0.202, -0.421]],
            [[0, -0.292, -0.018], [side * 0.550, -0.148, -0.354], [side * 0.674, -0.218, -0.487]],
          ], 'hide', 0.052)
          s.tube(arm, plate, [[0, 0, 0], [side * 0.374, 0.182, -0.176], [side * 0.489, 0.350, -0.197],
            [side * 0.821, 0.573, -0.344]], [0.077, 0.059, 0.045, 0.006], 'hide')
        } else {
          s.tube(arm, skin, [[0, 0, 0], [side * 0.23, -0.127, 0.028], [side * 0.42, -0.269, 0.164],
            [side * 0.41, -0.305, 0.342]], [0.09, 0.086, 0.059, 0.050], 'hide')
          s.facet(arm, light, [side * 0.414, -0.292, 0.428], [0.074, 0.066, 0.061], undefined, 'glow')
        }
      }
      break
    }
    case 'chains': {
      for (const side of sides) for (let i = 0; i < 5; i += 1) {
        s.torus(torso, trim, [side * (width * 0.85 + i * 0.015), 0.18 - i * 0.104, -0.041 + i * 0.069], 0.074, 0.017,
          [i % 2 ? 0.12 : 0.61, i % 2 ? 0.14 : 0.98, side * 0.32], 'metal')
      }
      break
    }
    case 'treats': {
      for (const side of sides) for (const y of [0.03, -0.19]) {
        s.ellipsoid(torso, trim, [side * width * 0.73, y, 0.209], [0.108, 0.071, 0.073], [0, side * 0.26, side * 0.26], 'trim')
        s.torus(torso, plate, [side * width * 0.73, y, 0.216], 0.068, 0.011, undefined, 'metal')
      }
      break
    }
  }
}
