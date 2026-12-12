import { units } from '@autobattler/content'
import type { UnitDefinition } from '@autobattler/content'
import type { Keyword, UnitView } from '@autobattler/protocol'

export const keywordNames: Record<Keyword, string> = {
  taunt: '嘲讽', shield: '圣盾', poisonous: '剧毒', reborn: '复生', windfury: '风怒', megaWindfury: '超级风怒',
  charge: '冲锋', magnetic: '磁力', stealth: '潜行',
}

type PassiveTone = 'guard' | 'strike' | 'spirit' | 'growth' | 'recruit'
type PassiveBadge = readonly [label: string, short: string, tone: PassiveTone]
type PassiveMark = readonly [...PassiveBadge, id: string]

export type PassivePlacement = { position: 'left' | 'center' | 'right'; color: string }
type PassivePlacements = ReadonlyMap<string, PassivePlacement>

const keywordMarks: readonly [Keyword, string, PassiveTone][] = [
  ['taunt', '嘲', 'guard'], ['shield', '盾', 'guard'], ['poisonous', '毒', 'growth'], ['reborn', '复', 'spirit'],
  ['megaWindfury', '飓', 'strike'], ['windfury', '怒', 'strike'], ['stealth', '潜', 'guard'], ['charge', '冲', 'strike'],
]

const marks = {
  deathrattle: ['亡语', '亡', 'spirit'],
  aura: ['光环', '环', 'growth'],
  avenge: ['复仇', '仇', 'spirit'],
  frenzy: ['暴怒', '暴', 'strike'],
  combatStart: ['战斗开始', '战', 'strike'],
  cleave: ['横扫', '扫', 'strike'],
  lowestAttack: ['锁定弱敌', '锁', 'strike'],
  deathrattleExtra: ['额外亡语', '响', 'spirit'],
  retainEnchantments: ['保留战斗增益', '留', 'growth'],
  eternalKnight: ['阵亡成长', '长', 'growth'],
  rebornWithEnchantments: ['保留增益复生', '续', 'spirit'],
  immuneWhileAttacking: ['攻击时免疫', '免', 'guard'],
  beforeAttack: ['攻击时', '攻', 'strike'],
  beforeAttacked: ['被攻击时', '御', 'guard'],
  afterAttack: ['攻击后', '追', 'strike'],
  onSummon: ['友方登场时', '登', 'growth'],
  onDamage: ['受伤时', '伤', 'guard'],
  onAllyDeath: ['友方阵亡', '殁', 'spirit'],
  onEnemyDeath: ['敌方阵亡', '陨', 'spirit'],
  onAllyKill: ['友方击杀', '斩', 'strike'],
  onShieldLost: ['失去圣盾时', '破', 'guard'],
  onReborn: ['复生后', '苏', 'spirit'],
  onStatGain: ['获得属性时', '增', 'growth'],
  onGain: ['获得卡牌时', '获', 'growth'],
  heroPower: ['英雄技能联动', '技', 'recruit'],
  turnStart: ['回合开始', '始', 'recruit'],
  turnEnd: ['回合结束', '终', 'recruit'],
  spellcraft: ['塑造法术', '塑', 'recruit'],
  permanentSpellcraft: ['塑造法术永久生效', '续', 'recruit'],
  battlecryMultiplier: ['额外战吼', '吼', 'recruit'],
  endTurnMultiplier: ['额外回合结束效果', '倍', 'recruit'],
  extraOffers: ['刷新额外队员', '添', 'recruit'],
  combineCount: ['两张变金', '合', 'recruit'],
  replaceHeroDamage: ['英雄免伤', '援', 'guard'],
  onPlay: ['上阵联动', '阵', 'recruit'],
  onBuy: ['购买联动', '购', 'recruit'],
  onSell: ['出售联动', '售', 'recruit'],
  onOffer: ['队员到店时', '店', 'recruit'],
  onSpell: ['施法联动', '法', 'recruit'],
  onSpend: ['花费金币时', '费', 'recruit'],
  onRefresh: ['刷新时', '刷', 'recruit'],
  onUpgrade: ['升阶时', '升', 'recruit'],
  onGem: ['赤晶联动', '晶', 'growth'],
  onDiscover: ['发现联动', '寻', 'recruit'],
} as const satisfies Record<string, PassiveBadge>

type MarkId = keyof typeof marks
const markOrder = Object.keys(marks) as MarkId[]
const combatHooks: Readonly<Partial<Record<string, MarkId>>> = {
  combatStart: 'combatStart', beforeAttack: 'beforeAttack', beforeAttacked: 'beforeAttacked', afterAttack: 'afterAttack',
  onSummon: 'onSummon', onDamage: 'onDamage', onAllyDeath: 'onAllyDeath', onEnemyDeath: 'onEnemyDeath',
  onAllyKill: 'onAllyKill', onShieldLost: 'onShieldLost', onReborn: 'onReborn', onStatGain: 'onStatGain',
  onCardGain: 'onGain', onHeroPowerDamage: 'heroPower',
}
const recruitTriggers: Readonly<Partial<Record<string, MarkId>>> = {
  onPlay: 'onPlay', onBuy: 'onBuy', onSell: 'onSell', onSummon: 'onSummon', onOffer: 'onOffer', onGain: 'onGain',
  onSpell: 'onSpell', onSpend: 'onSpend', onRefresh: 'onRefresh', onUpgrade: 'onUpgrade', onGem: 'onGem',
  onAttackGain: 'onStatGain', onHealthGain: 'onStatGain', onStatsGain: 'onStatGain', onDiscover: 'onDiscover', heroPower: 'heroPower',
}

// Read the parts of the season rules that identify a mechanic, independent of its actions and amounts.
type CombatRules = Partial<Record<'aura' | 'deathrattleExtra' | 'retainEnchantments' | 'eternalKnight' | 'rebornWithEnchantments' |
  'attackPerFriendlyDeath' | 'cleave' | 'attackTarget', unknown>> & {
  deathrattle?: readonly unknown[]
  hooks?: readonly { trigger: string; avenge?: unknown; frenzy?: true; actions?: readonly { kind: string }[] }[]
}
type RecruitRules = Partial<Record<'turnStart' | 'turnEnd' | 'spellcraft' | 'shopAura' | 'gemAura' | 'battlecryMultiplier' |
  'endTurnMultiplier' | 'extraOffers' | 'combineCount' | 'replaceHeroDamage' | 'heroModifier' | 'onGem' |
  'firstGemBonus' | 'extraGems' | 'permanentSpellcraft', unknown>> & {
  triggers?: readonly { trigger: string }[]
}

const combatRules = (unitId: string) => units[unitId]?.combatEffects as CombatRules | undefined
const recruitRules = (unitId: string) => units[unitId]?.recruitEffects as RecruitRules | undefined

export function unitKeywords(unit: UnitDefinition, golden = false): readonly Keyword[] {
  return (golden ? unit.goldenKeywords ?? unit.keywords : unit.keywords) ?? []
}

type PassiveUnit = Pick<UnitView, 'unitId' | 'creation' | 'deathrattles'> & { keywords: readonly Keyword[] }

export function unitPassives(unit: PassiveUnit, combat = false): PassiveMark[] {
  const keywords = new Set(unit.keywords)
  if (keywords.has('megaWindfury')) keywords.delete('windfury')
  const indicators: PassiveMark[] = []
  for (const [keyword, short, tone] of keywordMarks) {
    if (keywords.has(keyword)) indicators.push([keywordNames[keyword], short, tone, keyword === 'charge' ? 'immediateAttack' : keyword])
  }

  const mechanisms = new Set<MarkId>()
  const components = unit.creation ? [unit.creation.primary, unit.creation.secondary] : []
  const sources = new Set([unit.unitId, ...components])
  if ([...sources, ...(unit.deathrattles?.map(({ unitId }) => unitId) ?? [])].some(id => combatRules(id)?.deathrattle?.length)) {
    mechanisms.add('deathrattle')
  }
  for (const id of sources) {
    const rules = combatRules(id)
    if (!rules) continue
    if (rules.aura) mechanisms.add('aura')
    if (rules.attackPerFriendlyDeath) mechanisms.add('onAllyDeath')
    if (rules.deathrattleExtra) mechanisms.add('deathrattleExtra')
    if (rules.retainEnchantments) mechanisms.add('retainEnchantments')
    if (id === unit.unitId && rules.eternalKnight) mechanisms.add('eternalKnight')
    if (combat && keywords.has('reborn') && rules.rebornWithEnchantments) mechanisms.add('rebornWithEnchantments')
    if (rules.cleave) mechanisms.add('cleave')
    if (rules.attackTarget) mechanisms.add('lowestAttack')
    for (const hook of rules.hooks ?? []) {
      const mark = combat && hook.actions?.some(action => action.kind === 'immuneWhileAttacking')
        ? 'immuneWhileAttacking' : hook.avenge ? 'avenge' : hook.frenzy ? 'frenzy' : combatHooks[hook.trigger]
      if (mark) mechanisms.add(mark)
    }
  }

  if (!combat) {
    const rules = recruitRules(unit.unitId)
    if (rules?.shopAura || rules?.gemAura) mechanisms.add('aura')
    if (rules?.turnEnd) mechanisms.add('turnEnd')
    if (rules?.spellcraft) mechanisms.add('spellcraft')
    if (rules?.permanentSpellcraft) mechanisms.add('permanentSpellcraft')
    if (rules?.battlecryMultiplier) mechanisms.add('battlecryMultiplier')
    if (rules?.endTurnMultiplier) mechanisms.add('endTurnMultiplier')
    if (rules?.extraOffers) mechanisms.add('extraOffers')
    if (rules?.combineCount) mechanisms.add('combineCount')
    if (rules?.replaceHeroDamage) mechanisms.add('replaceHeroDamage')
    if (rules?.heroModifier) mechanisms.add('heroPower')
    if (rules?.onGem || rules?.firstGemBonus || rules?.extraGems) mechanisms.add('onGem')
    // Created units inherit turn-start actions and recruit event listeners from their components.
    for (const id of sources) {
      const source = recruitRules(id)
      if (source?.turnStart) mechanisms.add('turnStart')
      for (const { trigger } of source?.triggers ?? []) {
        const mark = recruitTriggers[trigger]
        if (mark) mechanisms.add(mark)
      }
    }
  }

  return [...indicators, ...markOrder.filter(id => mechanisms.has(id)).map(id =>
    [...marks[id], id === 'onGain' ? 'onCardGain' : id === 'heroPower' ? 'onHeroPowerDamage' : id] as const)]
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
