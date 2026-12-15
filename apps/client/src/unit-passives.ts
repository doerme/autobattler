import { crewRoleNames, keywordNames, units } from '@autobattler/content'
import type { CrewRole, CrewSkill, UnitDefinition } from '@autobattler/content'
import type { Keyword, UnitView } from '@autobattler/protocol'

type PassiveTone = 'guard' | 'strike' | 'spirit' | 'growth' | 'recruit'
type PassiveMark = readonly [label: string, short: string, tone: PassiveTone, id: string]

export type PassivePlacement = { position: 'left' | 'center' | 'right'; color: string }
type PassivePlacements = ReadonlyMap<string, PassivePlacement>

const roleBadges: Record<CrewRole, readonly [string, PassiveTone]> = {
  carrier: ['运', 'recruit'], guard: ['卫', 'guard'], repair: ['修', 'growth'], lookout: ['望', 'spirit'],
  striker: ['锋', 'strike'], rigger: ['整', 'growth'], purser: ['给', 'recruit'],
}
const keywordTones: Record<Keyword, PassiveTone> = {
  taunt: 'guard', shield: 'guard', poisonous: 'strike', reborn: 'spirit', windfury: 'strike', megaWindfury: 'strike',
  charge: 'strike', magnetic: 'growth', stealth: 'spirit', cleave: 'strike',
}
const skillTones: Record<Exclude<CrewSkill['action']['kind'], 'keyword'>, PassiveTone> = {
  buff: 'growth', damage: 'strike', summon: 'spirit',
}

export function unitKeywords(unit: UnitDefinition, golden = false): readonly Keyword[] {
  return (golden ? unit.goldenKeywords ?? unit.keywords : unit.keywords) ?? []
}

type PassiveUnit = Pick<UnitView, 'unitId'> & { keywords: readonly Keyword[] }

export function unitPassives(unit: PassiveUnit, combat = false): PassiveMark[] {
  const definition = units[unit.unitId]
  const keywords: PassiveMark[] = Array.from(new Set(unit.keywords), keyword => {
    const label = keywordNames[keyword]
    return [label, label[0], keywordTones[keyword], keyword]
  })
  if (!definition) return keywords
  const { voyage: { role }, skill } = definition
  const passives: PassiveMark[] = []
  if (!combat || (role === 'guard' && !unit.keywords.includes('taunt')) || role === 'lookout' || role === 'striker' || role === 'rigger') {
    const [short, tone] = roleBadges[role]
    passives.push([crewRoleNames[role], short, tone, role])
  }
  if (skill) {
    const { action } = skill
    const tone = action.kind === 'keyword' ? keywordTones[action.keyword] : skillTones[action.kind]
    passives.push([skill.name, skill.name[0], tone, 'crewSkill'])
  }
  return combat ? [...keywords, ...passives] : [...passives, ...keywords]
}

export function passiveSummary(passives: readonly PassiveMark[]): string {
  return passives.map(([label]) => label).join('、')
}

function renderPlacedBadges(row: HTMLElement, passives: readonly PassiveMark[], placements: PassivePlacements): void {
  const columns = new Map<PassivePlacement['position'], { label: string; short: string; tone: PassiveTone; color?: string }[]>()
  for (const [label, short, tone, id] of passives) {
    const style = placements.get(id)
    const position = style?.position ?? 'center'
    const marks = columns.get(position) ?? []
    if (!columns.has(position)) columns.set(position, marks)
    marks.push({ label, short, tone, color: style?.color })
  }
  row.replaceChildren(...Array.from(columns).map(([position, [first, ...rest]]) => {
    const column = document.createElement('span')
    column.className = 'unit-passive-column'
    column.dataset.position = position
    column.setAttribute('aria-hidden', 'true')
    const badge = document.createElement('span')
    badge.className = 'unit-passive'
    badge.dataset.tone = first.tone
    if (first.color) badge.style.setProperty('--effect-mark-color', first.color)
    badge.textContent = first.short
    badge.title = first.label
    column.append(badge)
    if (rest.length) {
      const count = document.createElement('span')
      count.className = 'unit-passive unit-passive-more'
      count.textContent = `+${rest.length}`
      count.title = rest.map(mark => mark.label).join('、')
      column.append(count)
    }
    return column
  }))
}

export function renderPassiveBadges(row: HTMLElement, passives: readonly PassiveMark[], placements?: PassivePlacements): void {
  const summary = passiveSummary(passives)
  row.hidden = !summary
  if (row.getAttribute('aria-label') === summary && row.hasAttribute('data-placed') === !!placements) return
  row.setAttribute('aria-label', summary)
  row.toggleAttribute('data-placed', !!placements)
  if (placements) {
    renderPlacedBadges(row, passives, placements)
    return
  }
  const compact = row.hasAttribute('data-compact')
  const badges = passives.slice(0, compact ? 2 : undefined).map(([label, short, tone], index) => {
    const badge = document.createElement('span')
    badge.className = 'unit-passive'
    badge.dataset.tone = tone
    if (compact && index === 1) badge.dataset.second = ''
    badge.textContent = compact ? short : label
    badge.setAttribute('aria-hidden', 'true')
    return badge
  })
  if (compact) {
    for (const visible of [2, 1]) {
      if (passives.length <= visible) continue
      const count = document.createElement('span')
      count.className = 'unit-passive unit-passive-more'
      if (visible === 1) count.dataset.narrow = ''
      count.textContent = `+${passives.length - visible}`
      count.setAttribute('aria-hidden', 'true')
      badges.push(count)
    }
  }
  row.replaceChildren(...badges)
}

export function passiveBadges(passives: readonly PassiveMark[], compact = false, placements?: PassivePlacements): HTMLElement {
  const row = document.createElement('span')
  row.className = 'unit-passives'
  row.setAttribute('role', 'group')
  row.toggleAttribute('data-compact', compact)
  renderPassiveBadges(row, passives, placements)
  return row
}
