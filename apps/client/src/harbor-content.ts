import { heroes, units } from '@autobattler/content'
import type { HeroDefinition } from '@autobattler/content'
import cardCatalog from '../../../design/star-harbor-cards/cards.js?raw'
import heroDesign from './assets/harbor/hero-design.json'

interface CardDesign {
  id: string
  name: string
  skill: string
  intro: string
  normal: { rules: string }
  gold: { rules: string }
}

const catalog: { units: CardDesign[] } = JSON.parse(cardCatalog.trim().slice('const catalog = '.length, -1))
const cardDesigns = new Map(catalog.units.map(card => [card.id, card]))
const heroDesigns: Record<string, { name: string; powerName: string }> = heroDesign

function indexPortraits(files: Record<string, string>) {
  return new Map(Object.entries(files).map(([path, url]) => [path.slice(path.lastIndexOf('/') + 1, path.lastIndexOf('.')), url]))
}

const unitPortraits = indexPortraits(import.meta.glob<string>('../../../design/star-harbor-cards/portraits/*.jpg', {
  eager: true, query: '?url', import: 'default',
}))
const heroPortraits = indexPortraits(import.meta.glob<string>('./assets/harbor/heroes/*.webp', {
  eager: true, query: '?url', import: 'default',
}))

export const unitPortrait = (id: string) => unitPortraits.get(id)
export const heroIllustration = (id: string) => heroPortraits.get(id)
export const cardDesign = (id: string) => cardDesigns.get(id)
export const designName = (id: string) => cardDesign(id)?.name ?? units[id]?.name ?? id

const terms = new Map(Object.entries({
  '随从类型': '队员种族', '随从': '队员',
  '鲍勃的酒馆': '招募所', '酒馆': '招募所', '鲍勃': '店主', '鲜血宝石': '赤晶',
  '野兽': '林兽', '恶魔': '契魔', '元素': '元灵', '机械': '机偶', '鱼人': '贝民',
  '纳迦': '潮鳞', '海盗': '羽人', '野猪人': '晶角', '亡灵': '灯魂',
  '纳迦远征': '潮门征募', '暗月': '港集',
}))
for (const [id, design] of Object.entries(heroDesigns)) {
  const hero = heroes[id]
  if (!hero) continue
  terms.set(hero.name, design.name)
  terms.set(hero.powerName, design.powerName)
}
for (const [id, design] of cardDesigns) {
  const original = units[id]?.name
  if (original && original.length >= 3 && !terms.has(original)) terms.set(original, design.name)
}
const escape = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const terminology = new RegExp([...terms.keys()].sort((a, b) => b.length - a.length).map(escape).join('|'), 'g')

export function harborText(text: string): string {
  return text.replace(terminology, term => terms.get(term)!)
    .replace(/(条|友方的?|你的|其他)龙(?![裔角鳞])/g, (_, prefix: string) => `${prefix === '条' ? '名' : prefix}龙裔`)
    .replace(/龙牌/g, '龙裔牌')
}

export function harborHero(id?: string): HeroDefinition | undefined {
  const hero = id && Object.hasOwn(heroes, id) ? heroes[id] : undefined
  if (!hero) return undefined
  return { ...hero, ...heroDesigns[hero.id], description: harborText(hero.description) }
}
