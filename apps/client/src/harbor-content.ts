import { crewRoleNames, crewSkillText, heroes, units } from '@autobattler/content'
import type { HeroDefinition, Race } from '@autobattler/content'
import { captainPortraits, crewPortraits } from './assets/harbor/voyage-portraits.ts'

const portInk: Record<Race, string> = {
  NONE: '#c6bee3', ALL: '#c6bee3', BEAST: '#b4d19d', DEMON: '#f3a780', DRAGON: '#c5a9ed',
  ELEMENTAL: '#a2dfec', MECHANICAL: '#edbb78', MURLOC: '#aee5bf', NAGA: '#75d9d7',
  PIRATE: '#f1c18c', QUILBOAR: '#ec9dc0', UNDEAD: '#c5c1ed',
}
const roleMarks = { carrier: '箱', guard: '盾', repair: '修', lookout: '望', striker: '锋', rigger: '索', purser: '粮' } as const
const illustrations = new Map<string, string>()

function pennant(race: Race, mark: string): string | undefined {
  if (typeof document === 'undefined') return
  const key = race + mark
  const cached = illustrations.get(key)
  if (cached) return cached
  const canvas = document.createElement('canvas')
  canvas.width = 320
  canvas.height = 268
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const ink = portInk[race]
  const light = ctx.createRadialGradient(160, 105, 16, 160, 111, 220)
  light.addColorStop(0, ink)
  light.addColorStop(0.63, '#283b56')
  light.addColorStop(1, '#121927')
  ctx.fillStyle = light
  ctx.fillRect(0, 0, canvas.width, canvas.height)

  ctx.fillStyle = '#111a29'
  ctx.strokeStyle = ink
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(90, 39)
  ctx.lineTo(230, 39)
  ctx.lineTo(219, 185)
  ctx.lineTo(160, 225)
  ctx.lineTo(101, 185)
  ctx.closePath()
  ctx.fill()
  ctx.stroke()
  ctx.beginPath()
  ctx.ellipse(160, 114, 42, 47, 0, 0, Math.PI * 2)
  ctx.stroke()
  ctx.fillStyle = ink
  ctx.font = '600 38px "Microsoft YaHei", sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(mark, 160, 115)
  ctx.fillRect(132, 55, 56, 2)
  ctx.fillRect(142, 176, 36, 2)

  const image = canvas.toDataURL('image/webp', 0.84)
  illustrations.set(key, image)
  return image
}

export function cardDesign(id: string) {
  const unit = units[id]
  if (!unit) return
  const { skill } = unit
  const combatText = skill && `「${skill.name}」${crewSkillText(skill)}`
  const rules = (text: string) => [text, combatText].filter(Boolean).join('\n')
  return { name: unit.name, skill: crewRoleNames[unit.voyage.role], intro: '',
    normal: { rules: rules(unit.text) }, gold: { rules: rules(unit.goldenText ?? unit.text) } }
}

export function designName(id: string): string {
  return units[id]?.name ?? id
}

export function unitPortrait(id: string): string | undefined {
  const unit = units[id]
  return unit && (crewPortraits[id] ?? pennant(unit.race, roleMarks[unit.voyage.role]))
}

export function heroIllustration(id: string): string | undefined {
  const hero = heroes[id]
  return hero && (captainPortraits[id] ?? pennant(hero.race, hero.name.split('·').at(-1)?.slice(-1) ?? '航'))
}

export function harborText(text: string): string {
  return text
}

export function harborHero(id?: string): HeroDefinition | undefined {
  return id && Object.hasOwn(heroes, id) ? heroes[id] : undefined
}
