import type { CrewRole, Race } from '@autobattler/content'
import type { Blueprint } from './sculpt.ts'

const colors: Readonly<Record<Race, readonly [number, number]>> = {
  NONE: [0x394d70, 0xedc880], ALL: [0x394d70, 0xedc880],
  BEAST: [0x425b37, 0xd5e095], DEMON: [0x9a443e, 0xffae70], DRAGON: [0x5d487f, 0xc6a6f3],
  ELEMENTAL: [0x366978, 0xa9eddf], MECHANICAL: [0x4b6476, 0xf2ae5e], MURLOC: [0x3b7774, 0xd5e6b1],
  NAGA: [0x36577e, 0x9fdcef], PIRATE: [0x5e6a93, 0xedd7ac], QUILBOAR: [0x856044, 0xffc173],
  UNDEAD: [0x606473, 0xd6efd2],
}

const brass = 0xb78b57
const leather = 0x372b2b
const paper = 0xf0d5a9
const iron = 0x44515c

export function voyageFigure(id: string, race: Race, role: CrewRole, tier: number, captain = false): Blueprint {
  const [cloth, light] = colors[race]
  const arc = [...id].reduce((hash, char) => Math.imul(hash ^ char.charCodeAt(0), 16777619), 2166136261) >>> 0
  const jacket = 0.55 + (arc % 5) * 0.027
  const height = (captain ? 2.12 : 1.62) + tier * 0.058
  const floating = race === 'ELEMENTAL' || race === 'UNDEAD'
  const winged = race === 'PIRATE' || race === 'DRAGON'

  return {
    height, span: captain ? 1.35 : 1.12, motion: floating ? 'hover' : winged ? 'fly' : 'stride', lift: floating ? 0.08 : 0,
    build(s) {
      const body = s.group(s.root, [0, height * 0.47, 0])
      s.ellipsoid(body, cloth, [0, 0.12, 0], [jacket * 0.55, 0.36, 0.20], undefined, 'cloth')
      s.bevel(body, leather, [0, -0.16, 0.02], [jacket * 0.8, 0.1, 0.33])
      s.bevel(body, brass, [0, -0.16, 0.21], [0.16, 0.11, 0.04], undefined, 'trim')
      for (const sign of [-1, 1]) {
        const leg = s.joint(body, 'leg', [sign * 0.16, -0.23, 0], sign)
        s.bevel(leg, cloth, [0, -0.23, 0], [0.22, 0.47, 0.23], undefined, 'cloth')
        s.bevel(leg, leather, [0, -0.46, 0.055], [0.24, 0.16, 0.34])
        const arm = s.joint(body, 'arm', [sign * jacket * 0.55, 0.26, 0], sign)
        s.ellipsoid(arm, cloth, [sign * 0.04, -0.17, 0.035], [0.115, 0.26, 0.12], [0.14, 0, sign * 0.19], 'cloth')
        s.bevel(arm, leather, [sign * 0.075, -0.36, 0.105], [0.17, 0.16, 0.195])
        if (sign === -1) continue
        const grip = s.group(arm, [0.12, -0.32, 0.17], [-0.16, 0.19, -0.12])
        if (role === 'carrier') {
          s.bevel(grip, 0x856041, [0, 0, 0], [0.36, 0.31, 0.31])
          s.bevel(grip, brass, [0, 0, 0.165], [0.08, 0.30, 0.027], undefined, 'trim')
        } else if (role === 'guard') {
          s.bevel(grip, iron, [0, 0.02, 0.03], [0.38, 0.52, 0.12], [0, 0, 0.12], 'metal')
          s.facet(grip, light, [0, 0.04, 0.11], [0.10, 0.17, 0.055], undefined, 'glow')
        } else if (role === 'lookout') {
          s.tube(grip, brass, [[0, 0, -0.14], [0, 0.13, 0.33]], [0.07, 0.11], 'trim')
          s.ellipsoid(grip, light, [0, 0.13, 0.32], [0.106, 0.10, 0.036], undefined, 'glow')
        } else if (role === 'purser') {
          s.bevel(grip, leather, [0, 0.04, 0.02], [0.30, 0.34, 0.14], undefined, 'hide')
          s.bevel(grip, paper, [0, 0.04, 0.09], [0.22, 0.26, 0.03])
        } else {
          const length = role === 'striker' ? 0.47 : 0.31
          s.tube(grip, leather, [[0, -0.15, 0], [0, length, 0]], 0.042)
          s.bevel(grip, role === 'repair' ? brass : light, [0, length, 0.02], [0.29, 0.10, 0.12], undefined, 'metal')
        }
        s.socket(grip, 'cast', [0, 0.25, 0.14])
      }
      const head = s.joint(body, 'head', [0, 0.46, 0.02])
      const width = 0.18 + (arc >>> 3) % 4 * 0.013
      const skin = race === 'MECHANICAL' ? iron : floating ? light : race === 'MURLOC' || race === 'NAGA' ? 0x7aaf96 : 0xc88c68
      s.ellipsoid(head, skin, [0, 0.055, 0.02], [width, 0.205, 0.163], undefined, floating ? 'glow' : 'matte')
      s.ellipsoid(head, cloth, [0, 0.156, -0.015], [width + 0.026, captain ? 0.164 : 0.123, 0.184], [0, 0, (arc % 3 - 1) * 0.13], 'cloth')
      s.bevel(head, brass, [0, 0.144, 0.17], [width * 1.53, 0.047 + Number(captain) * 0.023, 0.07], undefined, 'trim')
      for (const sign of [-1, 1]) {
        s.ellipsoid(head, 0x1b232d, [sign * 0.072, 0.064, 0.163], [0.044, 0.036, 0.024])
        s.ellipsoid(head, light, [sign * 0.072, 0.065, 0.183], [0.022, 0.018, 0.014], undefined, 'glow')
        if (race === 'BEAST' || race === 'QUILBOAR' || race === 'DRAGON') {
          s.facet(head, light, [sign * 0.165, 0.239, -0.013], [0.065, 0.142, 0.07], [0, 0, -sign * 0.46], 'hide')
        }
        if (winged) {
          const wing = s.joint(body, 'wing', [sign * 0.17, 0.21, -0.16], sign)
          s.ellipsoid(wing, light, [sign * 0.20, -0.05, -0.04], [0.17, 0.37, 0.075], [0, 0, sign * 0.64], 'cloth')
        } else if (race === 'NAGA' || race === 'MURLOC') {
          s.facet(head, light, [sign * 0.196, 0.012, -0.011], [0.09, 0.13, 0.025], [0, 0, sign * 0.72], 'hide')
        }
      }
      if (captain) s.facet(body, light, [0, 0.26, 0.213], [0.063, 0.09, 0.035], undefined, 'trim')
      s.socket(head, 'portrait', [0, 0.12, 0.07])
      s.socket(body, 'impact', [0, 0.16, 0.26])
    },
  }
}
