import { heroes, season3Rewards, season3Spells, units } from '@autobattler/content'
import type { Keyword, UnitEffect } from '@autobattler/protocol'

export const keywordNames: Record<Keyword, string> = {
  taunt: '嘲讽', shield: '圣盾', poisonous: '剧毒', reborn: '复生', windfury: '风怒', megaWindfury: '超级风怒',
  charge: '冲锋', magnetic: '磁力', stealth: '潜行',
}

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
  combatStart: ['开战吐息', 'fire'],
  onSummon: ['召唤时', 'green'],
  onDamage: ['受伤时', 'ice'],
  onAllyDeath: ['友方阵亡', 'violet'],
  onAllyKill: ['友方击杀', 'gold'],
  onShieldLost: ['失去圣盾时', 'shield'],
  overkill: ['超杀', 'slash'],
  reborn: ['复生', 'mint'],
  cleave: ['横扫', 'slash'],
  windfury: ['风怒', 'wind'],
  poisonous: ['剧毒', 'poison'],
  shield: ['圣盾抵挡', 'shield'],
  attackMultiplier: ['攻击力倍增', 'gold'],
  attackTarget: ['锁定弱敌', 'steel'],
  aura: ['光环', 'green'],
  heroImmune: ['英雄免疫', 'shield'],
  onPlay: ['上阵联动', 'gold'],
  onHeroDamage: ['英雄受伤时', 'gold'],
  turnStart: ['回合开始', 'mint'],
  turnEnd: ['回合结束', 'violet'],
  discover: ['发现', 'ice'],
  adapt: ['进化', 'green'],
  magnetic: ['磁力合体', 'steel'],
  sell: ['出售效果', 'gold'],
  transform: ['变形', 'violet'],
  summonMultiplier: ['额外召唤', 'ice'],
  battlecryMultiplier: ['额外战吼', 'gold'],
  deathrattleMultiplier: ['额外亡语', 'violet'],
  avenge: ['复仇', 'violet'],
  frenzy: ['暴怒', 'fire'],
  onAttack: ['攻击时', 'slash'],
  onAttacked: ['被攻击时', 'shield'],
  afterAttack: ['攻击后', 'slash'],
  onReborn: ['复生后', 'mint'],
  spellcraft: ['塑造法术', 'ice'],
  onSpell: ['施放法术', 'ice'],
  onBuy: ['购买时', 'gold'],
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
  const namedEffect = season3Rewards[effect.unitId] ?? season3Spells[effect.unitId]
  if (namedEffect) return { ...look, label: namedEffect.name }
  if (effect.trigger === 'heroPower' && effect.heroId) return { ...look, label: heroes[effect.heroId]?.powerName ?? label }
  if (effect.trigger === 'onShieldLost' && effect.targets.some(target => target.keywords?.includes('shield'))) {
    return { ...look, label: '恢复圣盾' }
  }
  const definition = units[effect.unitId]
  const rawId = definition?.sourceId ?? effect.unitId
  if (effect.trigger === 'windfury' && effect.golden && definition?.goldenKeywords?.includes('megaWindfury')) {
    return { ...look, label: '超级风怒' }
  }
  if (effect.outcome === 'damage' && rawId === 'BGS_002') return { color: '#d896ff', pattern: 'bolt', label }
  if (effect.outcome === 'damage' && (rawId === 'BOT_606' || rawId === 'BG_BOT_606')) return { ...palettes.fire, label }
  if (effect.outcome === 'damage' && (rawId === 'FP1_024' || rawId === 'BG_FP1_024')) return { color: '#bc95fa', pattern: 'flare', label }
  return { ...look, label }
}

export function effectTargetLook(effect: UnitEffect, target: UnitEffect['targets'][number], look: EffectLook): EffectLook {
  if (effect.trigger === 'magnetic' || effect.trigger === 'reborn' || effect.trigger === 'onReborn') return look
  if (target.keywords?.includes('shield')) return palettes.shield
  if (target.keywords?.includes('poisonous')) return palettes.poison
  if (effect.outcome === 'summon') return { color: look.color, pattern: 'spiral' }
  if (effect.outcome === 'buff') return palettes.green
  return { color: look.color, pattern: 'flare' }
}

function effectGainParts({ attackGain, healthGain, keywords }: UnitEffect['targets'][number]) {
  const stats = [
    attackGain ? `+${attackGain} ⚔︎` : '',
    healthGain ? `+${healthGain} ♥︎` : '',
  ].filter(Boolean).join(' · ')
  return { stats, keywords: (keywords ?? []).map(keyword => keywordNames[keyword]).join(' · ') }
}

export function effectGains(target: UnitEffect['targets'][number]): string {
  const { stats, keywords } = effectGainParts(target)
  return [stats, keywords].filter(Boolean).join(' · ')
}

export function effectGainNodes(target: UnitEffect['targets'][number]): (HTMLElement | string)[] {
  const { stats, keywords } = effectGainParts(target)
  if (!stats) return keywords ? [keywords] : []
  const label = document.createElement('span')
  label.className = 'stat-gain'
  label.dataset.statChange = 'up'
  label.textContent = stats
  return keywords ? [label, ` · ${keywords}`] : [label]
}
