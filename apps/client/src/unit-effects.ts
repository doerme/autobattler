import { tacticCards, units } from '@autobattler/content'
import type { UnitEffect } from '@autobattler/protocol'
import { cardDesign, harborHero, harborText } from './harbor-content.ts'
import { keywordNames } from './unit-passives.ts'

const palettes = {
  gold: { color: '#ffd779', pattern: 'flare' },
  violet: { color: '#ce9aff', pattern: 'spirit' },
  fire: { color: '#ff9b59', pattern: 'bolt' },
  ice: { color: '#80daff', pattern: 'spiral' },
  green: { color: '#a5ef9c', pattern: 'bloom' },
  mint: { color: '#78f3db', pattern: 'spiral' },
  steel: { color: '#97dcff', pattern: 'hex' },
  shield: { color: '#ffe49b', pattern: 'shield' },
  slash: { color: '#ffa389', pattern: 'slash' },
  wind: { color: '#c8efff', pattern: 'slash' },
  poison: { color: '#d8f774', pattern: 'bloom' },
} as const

type Palette = keyof typeof palettes
export type EffectPattern = (typeof palettes)[Palette]['pattern']
export type EffectLook = { color: string; pattern: EffectPattern }

const triggers: Record<UnitEffect['trigger'], [label: string, palette: Palette]> = {
  battlecry: ['战吼', 'gold'],
  deathrattle: ['亡语', 'violet'],
  combatStart: ['出航整备', 'steel'],
  onSummon: ['友方登场时', 'green'],
  onDamage: ['受伤时', 'ice'],
  onAllyDeath: ['友方阵亡', 'violet'],
  onAllyKill: ['友方击杀', 'gold'],
  onShieldLost: ['失去圣盾时', 'shield'],
  reborn: ['复生', 'mint'],
  cleave: ['横扫', 'slash'],
  windfury: ['风怒', 'wind'],
  poisonous: ['剧毒', 'poison'],
  shield: ['圣盾抵挡', 'shield'],
  attackTarget: ['锁定弱敌', 'steel'],
  aura: ['光环', 'green'],
  heroImmune: ['英雄免疫', 'shield'],
  onPlay: ['上阵联动', 'gold'],
  onHeroDamage: ['英雄受伤时', 'gold'],
  turnStart: ['回合开始', 'mint'],
  turnEnd: ['回合结束', 'violet'],
  discover: ['发现', 'ice'],
  magnetic: ['磁力合体', 'steel'],
  sell: ['出售效果', 'gold'],
  transform: ['变形', 'violet'],
  battlecryMultiplier: ['额外战吼', 'gold'],
  deathrattleMultiplier: ['额外亡语', 'violet'],
  avenge: ['复仇', 'violet'],
  frenzy: ['暴怒', 'fire'],
  onAttack: ['攻击时', 'slash'],
  onAttacked: ['护卫迎击', 'shield'],
  afterAttack: ['攻击后', 'slash'],
  onReborn: ['复生后', 'mint'],
  spellcraft: ['塑造法术', 'ice'],
  onSpell: ['施放法术', 'ice'],
  onBuy: ['招募时', 'gold'],
  onRefresh: ['刷新时', 'mint'],
  onUpgrade: ['升阶时', 'gold'],
  onGain: ['获得时', 'green'],
  onStatGain: ['获得属性时', 'green'],
  buddy: ['伙伴', 'gold'],
  heroPower: ['英雄技能', 'gold'],
}

export function effectLook(effect: UnitEffect): EffectLook & { label: string } {
  const [label, palette] = triggers[effect.trigger]
  const look = palettes[palette]
  if (effect.heroId) return { ...look, label: harborHero(effect.heroId)?.powerName ?? '船长技能' }
  const definition = units[effect.unitId]
  if (effect.crewSkill && definition?.skill) return { ...look, label: definition.skill.name }
  const namedEffect = tacticCards[effect.unitId]
  if (namedEffect) return { ...look, label: harborText(namedEffect.name) }
  if (effect.trigger === 'onShieldLost' && effect.targets.some(target => target.keywords?.includes('shield'))) {
    return { ...look, label: '恢复圣盾' }
  }
  if (effect.trigger === 'windfury' && effect.golden && definition?.goldenKeywords?.includes('megaWindfury')) {
    return { ...look, label: '超级风怒' }
  }
  if (effect.trigger === 'battlecry' || effect.trigger === 'deathrattle') {
    return { ...look, label: cardDesign(effect.unitId)?.skill || label }
  }
  return { ...look, label }
}

export function effectTargetLook(effect: UnitEffect, target: UnitEffect['targets'][number], look: EffectLook): EffectLook {
  if (effect.trigger === 'magnetic' || effect.trigger === 'reborn' || effect.trigger === 'onReborn') return look
  if (target.damageReduction || target.keywords?.includes('shield')) return palettes.shield
  if (target.keywords?.includes('poisonous')) return palettes.poison
  if (effect.outcome === 'summon') return { color: look.color, pattern: 'spiral' }
  if (effect.outcome === 'buff') return palettes.green
  return { color: look.color, pattern: 'flare' }
}

function effectGainParts(target: UnitEffect['targets'][number], effect?: UnitEffect) {
  const { attackGain, healthGain, keywords, damageBonus, damageReduction, attackLoss, initiativeGain } = target
  const stats = [
    attackGain ? `+${attackGain} ⚔︎` : '',
    healthGain ? `+${healthGain} ♥︎` : '',
    initiativeGain ? `先航 +${initiativeGain}` : '',
  ].filter(Boolean).join(' · ')
  const details = [
    effect?.heroId && effect.trigger === 'attackTarget' ? '绕过护卫' : '',
    damageBonus ? `额外伤害 +${damageBonus}` : '',
    damageReduction ? `减伤 ${damageReduction}` : '',
    ...(keywords ?? []).map(keyword => keywordNames[keyword]),
  ].filter(Boolean).join(' · ')
  return { stats, loss: attackLoss ? `−${attackLoss} 攻击` : '', details }
}

export function effectGains(target: UnitEffect['targets'][number], effect?: UnitEffect): string {
  const { stats, loss, details } = effectGainParts(target, effect)
  return [stats, loss, details].filter(Boolean).join(' · ')
}

export function effectGainNodes(target: UnitEffect['targets'][number], effect?: UnitEffect): (HTMLElement | string)[] {
  const { stats, loss, details } = effectGainParts(target, effect)
  const parts: (HTMLElement | string)[] = []
  for (const [text, change] of [[stats, 'up'], [loss, 'down'], [details, undefined]] as const) {
    if (!text) continue
    if (parts.length) parts.push(' · ')
    if (!change) {
      parts.push(text)
      continue
    }
    const label = document.createElement('span')
    label.className = 'stat-gain'
    label.dataset.statChange = change
    label.textContent = text
    parts.push(label)
  }
  return parts
}
