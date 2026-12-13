import { effectValue, hasRace, heroRoster, recruitUnits, units } from '@autobattler/content'
import type { EffectValue, HeroDefinition, Race, UnitDefinition } from '@autobattler/content'
import type { ArenaId, Keyword, UnitEffect } from '@autobattler/protocol'
import { baseUnitStats } from '../presentation.ts'
import { unitKeywords } from '../unit-passives.ts'
import { arenas } from '../scene/arena-themes.ts'
import type { ArenaTheme } from '../scene/arena-themes.ts'

type PreviewUnit = UnitDefinition & { type: 'unit'; token: boolean }
type PreviewHero = HeroDefinition & { type: 'hero' }
type PreviewActor = PreviewUnit | PreviewHero
type PreviewArena = ArenaTheme & { type: 'arena'; description: string }
export type PreviewAsset = PreviewActor | PreviewArena

const arenaDescriptions: Record<ArenaId, string> = {
  grassland: '铜铃挂在渡口的老树上。雾从石桥下流过，远处的浮岛沿瀑布连成一线。',
  desert: '赤晶矿脉从关墙下穿过。斜阳把矿道和渡桥照成暖橙色，战斗会带起晶砂。',
  'machine-city': '铆灯城的钟楼为工坊报时。夜里，暖灯照着管道和栈桥，撞击在台面迸出火星。',
}

const shopIds = new Set(recruitUnits.map(unit => unit.id))
export const catalog = {
  unit: Object.values(units).map((unit): PreviewUnit => ({
    ...unit, type: 'unit', token: !shopIds.has(unit.id) && !unit.buddy,
  })),
  hero: heroRoster.map((hero): PreviewHero => ({ ...hero, type: 'hero' })),
  arena: arenas.map((theme): PreviewArena => ({ ...theme, type: 'arena', description: arenaDescriptions[theme.id] })),
}

export function assetHasRace(asset: PreviewActor, race: Race): boolean {
  if (asset.type === 'unit') return hasRace(asset, race)
  return asset.race === race
}

type TargetModel = { unitId: string; golden?: boolean }
type Trigger = UnitEffect['trigger']
type Gains = Omit<UnitEffect['targets'][number], 'id'>

export type EffectPreview = { type: 'hero' }
  | { type: 'unit'; effect: UnitEffect; model?: TargetModel; labelSuffix?: string }

export const SOURCE = 'source'
export const TARGET = 'target'
export const practiceUnitId = recruitUnits[0].id
export const arenaPracticeUnitId = recruitUnits.find(unit => unit.voyage.role === 'rigger')!.id
export const arenaSplashTargets = [{ id: 'splash-left', slot: 3 }, { id: 'splash-right', slot: 5 }] as const

export const arenaDemos = { ambient: '环境全景', walk: '走动', attack: '普通攻击', aoe: '范围伤害', buff: '增益', summon: '队员登场' }
export type ArenaDemo = keyof typeof arenaDemos

function arenaEffect(trigger: Trigger, outcome: UnitEffect['outcome'], targets: UnitEffect['targets']): UnitEffect {
  return { trigger, outcome, targets, sourceId: SOURCE, unitId: arenaPracticeUnitId, golden: false }
}

export const arenaDemoEffects = {
  attack: arenaEffect('onAttack', 'damage', [{ id: TARGET }]),
  aoe: arenaEffect('cleave', 'damage', [{ id: TARGET }, ...arenaSplashTargets.map(({ id }) => ({ id }))]),
  buff: arenaEffect('battlecry', 'buff', [{ id: TARGET, attackGain: 2, healthGain: 2 }]),
  summon: arenaEffect('onSummon', 'summon', [{ id: TARGET }]),
}

function exampleUnit(race: Race, asset: PreviewUnit) {
  return recruitUnits.find(unit => hasRace(unit, race) && unit.id !== asset.id)?.id
}

type EffectAction = { kind: string; target?: unknown; unitId?: string; golden?: true; attack?: EffectValue; health?: EffectValue;
  keyword?: Keyword; keywords?: readonly Keyword[]; action?: EffectActions }
type EffectActions = EffectAction | EffectAction[]

const combatHooks: Partial<Record<string, Trigger>> = {
  combatStart: 'combatStart', beforeAttack: 'onAttack', beforeAttacked: 'onAttacked', afterAttack: 'afterAttack',
  onSummon: 'onSummon', onDamage: 'onDamage', onAllyDeath: 'onAllyDeath', onAllyKill: 'onAllyKill',
  onEnemyDeath: 'onAllyKill', onShieldLost: 'onShieldLost', onReborn: 'onReborn', onStatGain: 'onStatGain',
  onHeroPowerDamage: 'heroPower', onCardGain: 'onGain',
}
const recruitTriggers: Partial<Record<string, Trigger>> = {
  onBuy: 'onBuy', onSell: 'sell', onOffer: 'onRefresh', onGain: 'onGain', onPlay: 'onPlay', onSummon: 'onSummon',
  onRefresh: 'onRefresh', onUpgrade: 'onUpgrade', onSpell: 'onSpell', onGem: 'onSpell', onSpend: 'onPlay',
  onAttackGain: 'onStatGain', onHealthGain: 'onStatGain', onStatsGain: 'onStatGain', onDiscover: 'discover', heroPower: 'heroPower',
}

// Feed the game effect renderer a single representative target for each configured outcome.
export function effectPreviews(asset: PreviewActor, golden: boolean): EffectPreview[] {
  if (asset.type === 'hero') return [{ type: 'hero' }]

  const { id, race } = asset
  const previews: EffectPreview[] = []
  const add = (trigger: Trigger, outcome: UnitEffect['outcome'], target?: string, gains?: Gains,
    model?: TargetModel, labelSuffix?: string) => {
    previews.push({ type: 'unit', model, labelSuffix, effect: {
      trigger, outcome, sourceId: SOURCE, unitId: id, golden, targets: target ? [{ id: target, ...gains }] : [],
    } })
  }
  const previewActions = (trigger: Trigger, actions?: EffectActions) => {
    if (!actions) return
    for (const action of Array.isArray(actions) ? actions : [actions]) {
      if (action.action) {
        previewActions(trigger, action.action)
        continue
      }
      let outcome: UnitEffect['outcome'] = 'action'
      switch (action.kind) {
        case 'buff': case 'shopBuff': outcome = 'buff'; break
        case 'summon': case 'gain': case 'addCard': outcome = 'summon'; break
        case 'damage': case 'destroy': case 'heroDamage': outcome = 'damage'; break
      }
      const attack = effectValue(action.attack, golden)
      const health = effectValue(action.health, golden)
      const keywords = action.keywords ? [...action.keywords] : action.keyword ? [action.keyword] : undefined
      const target = action.target === 'self' ? SOURCE : outcome === 'action' || action.kind === 'heroDamage' ? undefined : TARGET
      const model = target === TARGET ? {
        unitId: (action.unitId && Object.hasOwn(units, action.unitId) ? action.unitId : exampleUnit(race, asset)) ?? practiceUnitId,
        golden: golden && !!action.golden,
      } : undefined
      add(action.kind === 'discover' ? 'discover' : trigger, outcome, target, { attackGain: attack, healthGain: health, keywords }, model)
    }
  }

  const recruit = asset.recruitEffects as { battlecry?: EffectActions; turnStart?: EffectActions; turnEnd?: EffectActions; sell?: EffectActions;
    triggers?: { trigger: string; action: EffectActions }[]; spellcraft?: [string, string]; onGem?: EffectActions; shopAura?: EffectAction;
    battlecryMultiplier?: EffectValue } | undefined
  const combat = asset.combatEffects as { deathrattle?: EffectActions; aura?: EffectAction; attackTarget?: 'lowestAttack';
    hooks?: { trigger: string; avenge?: EffectValue; frenzy?: true; actions: EffectActions }[]; cleave?: true } | undefined
  previewActions('battlecry', recruit?.battlecry)
  previewActions('turnStart', recruit?.turnStart)
  previewActions('turnEnd', recruit?.turnEnd)
  previewActions('sell', recruit?.sell)
  previewActions('aura', recruit?.shopAura && { ...recruit.shopAura, kind: 'shopBuff' })
  previewActions('onSpell', recruit?.onGem)
  if (recruit?.spellcraft) add('spellcraft', 'action')
  const battlecries = effectValue(recruit?.battlecryMultiplier, golden)
  if (battlecries > 1) add('battlecryMultiplier', 'action', TARGET, undefined, { unitId: arenaPracticeUnitId }, `${battlecries} 次`)
  if (asset.voyage.role === 'rigger') {
    add('combatStart', 'buff', TARGET, { attackGain: asset.voyage.strength }, { unitId: practiceUnitId })
  }
  if (asset.voyage.role === 'guard') add('onAttacked', 'action', SOURCE)
  for (const hook of recruit?.triggers ?? []) previewActions(recruitTriggers[hook.trigger] ?? 'onPlay', hook.action)
  previewActions('deathrattle', combat?.deathrattle)
  previewActions('aura', combat?.aura && { ...combat.aura, kind: 'buff' })
  for (const hook of combat?.hooks ?? []) {
    const trigger = hook.avenge ? 'avenge' : hook.frenzy ? 'frenzy' : combatHooks[hook.trigger]
    if (trigger) previewActions(trigger, hook.actions)
  }
  if (combat?.attackTarget) add('attackTarget', 'action', TARGET)
  if (combat?.cleave) add('cleave', 'damage', TARGET)
  if (asset.buddy) add('buddy', 'action', SOURCE)

  const keywords = unitKeywords(asset, golden)
  if (keywords.includes('shield')) add('shield', 'action', SOURCE)
  if (keywords.includes('poisonous')) add('poisonous', 'damage', TARGET)
  if (keywords.includes('windfury') || keywords.includes('megaWindfury')) add('windfury', 'action', TARGET)
  if (keywords.includes('reborn')) add('reborn', 'summon', TARGET, undefined, { unitId: id, golden })
  if (keywords.includes('magnetic')) {
    const { attack, health } = baseUnitStats(asset, golden)
    const unitId = exampleUnit('MECHANICAL', asset)
    add('magnetic', 'buff', TARGET, {
      attackGain: attack, healthGain: health, keywords: keywords.filter(word => word !== 'magnetic'),
    }, unitId ? { unitId } : undefined)
  }
  return previews
}
