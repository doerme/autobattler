import { effectValue, hasRace, heroRoster, recruitUnits, season3Heroes, season3RecruitUnits, season3Units, summonPools, units } from '@autobattler/content'
import type { BuffEffect, DamageEffect, EffectValue, HeroDefinition, MinionRace, Race, SummonEffect, UnitDefinition } from '@autobattler/content'
import type { Keyword, UnitEffect } from '@autobattler/protocol'
import { baseUnitStats } from '../presentation.ts'

type PreviewUnit = UnitDefinition & { type: 'unit'; token: boolean; seasonal: boolean }
type PreviewHero = HeroDefinition & { type: 'hero'; seasonal: boolean; races: readonly MinionRace[] }
export type PreviewAsset = PreviewUnit | PreviewHero

const shopIds = new Set([...recruitUnits, ...season3RecruitUnits].map(unit => unit.id))
const seasonalIds = new Set(Object.values(season3Units).map(unit => unit.id))
export const catalog = {
  unit: Object.values(units).map((unit): PreviewUnit => ({
    ...unit, type: 'unit', token: !shopIds.has(unit.id) && !unit.buddy, seasonal: seasonalIds.has(unit.id),
  })),
  hero: [
    ...heroRoster.map((hero): PreviewHero => ({
      ...hero, type: 'hero', seasonal: false, races: 'powerRaces' in hero ? hero.powerRaces : [],
    })),
    ...season3Heroes.map((hero): PreviewHero => ({
      ...hero, type: 'hero', seasonal: true, races: hero.requiredRaces ?? [],
    })),
  ],
}

export function assetHasRace(asset: PreviewAsset, race: Race): boolean {
  if (asset.type === 'unit') return hasRace(asset, race)
  if (race === 'NONE') return asset.races.length === 0
  return race !== 'ALL' && asset.races.includes(race)
}

type TargetModel = { unitId: string; golden?: boolean }
type Trigger = UnitEffect['trigger']
type Gains = Omit<UnitEffect['targets'][number], 'id'>

export type EffectPreview = { type: 'hero' }
  | { type: 'unit'; effect: UnitEffect; model?: TargetModel; labelSuffix?: string }

export const SOURCE = 'source'
export const TARGET = 'target'
export const practiceUnitId = 'ICC_038'

export function unitKeywords(unit: UnitDefinition, golden: boolean): readonly Keyword[] {
  return (golden ? unit.goldenKeywords ?? unit.keywords : unit.keywords) ?? []
}

function exampleUnit(race: Race, asset: PreviewUnit) {
  return (asset.seasonal ? season3RecruitUnits : recruitUnits).find(unit => hasRace(unit, race) && unit.id !== asset.id)?.id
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
export function effectPreviews(asset: PreviewAsset, golden: boolean): EffectPreview[] {
  if (asset.type === 'hero') return [{ type: 'hero' }]

  const { effects, id, race } = asset
  const previews: EffectPreview[] = []
  const add = (trigger: Trigger, outcome: UnitEffect['outcome'], target?: string, gains?: Gains,
    model?: TargetModel, labelSuffix?: string) => {
    previews.push({ type: 'unit', model, labelSuffix, effect: {
      trigger, outcome, sourceId: SOURCE, unitId: id, golden, targets: target ? [{ id: target, ...gains }] : [],
    } })
  }
  const buff = (trigger: Trigger, effect?: BuffEffect) => {
    if (!effect) return
    const attackGain = effectValue(effect.attack, golden)
    const healthGain = effectValue(effect.health, golden)
    const gains = { attackGain, healthGain, keywords: effect.keyword ? [effect.keyword] : undefined }
    const to = effect.target
    const targetRace = typeof to === 'object' ? ('race' in to ? to.race : to.oneEach[0]) : race
    const unitId = exampleUnit(targetRace, asset)
    add(trigger, 'buff', to === 'self' ? SOURCE : TARGET, gains, unitId ? { unitId } : undefined)
  }
  const apply = (trigger: Trigger, effect?: BuffEffect | DamageEffect | SummonEffect) => {
    if (!effect) return
    if (effect.kind === 'buff') buff(trigger, effect)
    if (effect.kind === 'damage') add(trigger, 'damage', TARGET)
    if (effect.kind === 'summon') {
      const { pool, keyword } = effect
      const model = typeof pool === 'object' ? pool : {
        unitId: (pool === 'fallenMechs' ? exampleUnit('MECHANICAL', asset) : summonPools[pool].find(unit => unit.id !== id)?.id) ?? id,
      }
      add(trigger, 'summon', TARGET, keyword ? { keywords: [keyword] } : undefined, model)
    }
  }

  const seasonalPreview = (trigger: Trigger, actions?: EffectActions) => {
    if (!actions) return
    for (const action of Array.isArray(actions) ? actions : [actions]) {
      if (action.action) {
        seasonalPreview(trigger, action.action)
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
        unitId: (action.unitId && (season3Units[action.unitId]?.id ?? units[action.unitId]?.id))
          || exampleUnit(race, asset) || practiceUnitId,
        golden: action.golden,
      } : undefined
      add(action.kind === 'discover' ? 'discover' : trigger, outcome, target, { attackGain: attack, healthGain: health, keywords }, model)
    }
  }

  const battlecry = effects?.battlecry
  switch (battlecry?.kind) {
    case 'discover':
    case 'adapt': {
      const { kind } = battlecry
      add(kind, 'action', undefined, undefined, undefined, '选择')
      const unitId = exampleUnit(battlecry.race, asset)
      if (kind === 'discover') add(kind, 'summon', TARGET, undefined, unitId ? { unitId } : undefined, '获得随从')
      else add(kind, 'buff', TARGET, { attackGain: 3 }, unitId ? { unitId } : undefined, '获得增益')
      break
    }
    case 'copyOpponent': add('battlecry', 'summon', TARGET, undefined, { unitId: practiceUnitId, golden }); break
    case 'heroDamage': add('battlecry', 'damage'); break
    case 'buff':
    case 'summon': apply('battlecry', battlecry); break
  }
  for (const trigger of ['deathrattle', 'combatStart', 'onDamage', 'overkill'] as const) apply(trigger, effects?.[trigger])
  apply('onAllyDeath', effects?.onAllyDeath?.action)
  for (const trigger of ['onHeroDamage', 'onShieldLost', 'turnStart', 'turnEnd'] as const) buff(trigger, effects?.[trigger])
  buff('onSummon', effects?.onSummon?.buff)
  buff('onAllyKill', effects?.onAllyKill?.buff)
  buff('onPlay', effects?.onPlay?.buff)
  if (effects?.onPlay?.heroDamage) add('onPlay', 'damage', undefined, undefined, undefined, '英雄受伤')
  if (effects?.aura) {
    const { attack, health, race, perUnit, heroImmune } = effects.aura
    const unitId = exampleUnit(race, asset)
    add('aura', 'buff', perUnit ? SOURCE : TARGET,
      { attackGain: effectValue(attack, golden), healthGain: effectValue(health, golden) }, unitId ? { unitId } : undefined)
    if (heroImmune) add('heroImmune', 'action')
  }
  if (effects?.sell) {
    add('sell', 'buff', TARGET, { attackGain: effectValue(effects.sell.attack, golden), healthGain: effectValue(effects.sell.health, golden) })
  }
  if (effects?.attackMultiplier) {
    add('attackMultiplier', 'buff', SOURCE, { attackGain: baseUnitStats(asset, golden).attack * (effectValue(effects.attackMultiplier, golden) - 1) })
  }
  if (effects?.attackTarget) add('attackTarget', 'action', TARGET)
  if (effects?.cleave) add('cleave', 'damage', TARGET)
  if (effects?.transformInBench) add('transform', 'action', TARGET)
  if (effects?.multipliers?.summon) add('summonMultiplier', 'summon', TARGET)
  if (effects?.multipliers?.battlecry) add('battlecryMultiplier', 'action', TARGET)
  if (effects?.multipliers?.deathrattle) add('deathrattleMultiplier', 'action', TARGET)

  const recruit = asset.recruitEffects as { battlecry?: EffectActions; turnStart?: EffectActions; turnEnd?: EffectActions; sell?: EffectActions;
    triggers?: { trigger: string; action: EffectActions }[]; spellcraft?: [string, string]; onGem?: EffectActions; shopAura?: EffectAction } | undefined
  const combat = asset.combatEffects as { deathrattle?: EffectActions; aura?: EffectAction;
    hooks?: { trigger: string; avenge?: EffectValue; frenzy?: true; actions: EffectActions }[]; cleave?: true } | undefined
  seasonalPreview('battlecry', recruit?.battlecry)
  seasonalPreview('turnStart', recruit?.turnStart)
  seasonalPreview('turnEnd', recruit?.turnEnd)
  seasonalPreview('sell', recruit?.sell)
  seasonalPreview('aura', recruit?.shopAura && { ...recruit.shopAura, kind: 'shopBuff' })
  seasonalPreview('onSpell', recruit?.onGem)
  if (recruit?.spellcraft) add('spellcraft', 'action')
  for (const hook of recruit?.triggers ?? []) seasonalPreview(recruitTriggers[hook.trigger] ?? 'onPlay', hook.action)
  seasonalPreview('deathrattle', combat?.deathrattle)
  seasonalPreview('aura', combat?.aura && { ...combat.aura, kind: 'buff' })
  for (const hook of combat?.hooks ?? []) {
    const trigger = hook.avenge ? 'avenge' : hook.frenzy ? 'frenzy' : combatHooks[hook.trigger]
    if (trigger) seasonalPreview(trigger, hook.actions)
  }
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
