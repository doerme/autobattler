import { season3UnitId } from '@autobattler/content'
import { HAND_SIZE } from '@autobattler/protocol'
import type { CombatAction, CombatEffects, CombatHook, CombatSideOptions, CombatTargetName } from './combat.ts'
import type { MatchState } from './index.ts'
import type { Player } from './recruit.ts'
import { seasonHeroCombatOptions } from './season3-heroes.ts'
import { activeQuestRewards, questCombatHooks } from './season3-reward-data.ts'

type HeroEffects = Pick<CombatEffects, 'hooks' | 'aura'>
type PowerState = ReturnType<typeof seasonHeroCombatOptions>

const start = (...actions: CombatAction[]): HeroEffects => ({ hooks: [{ trigger: 'combatStart', actions }] })
const hook = (trigger: CombatHook['trigger'], action: CombatAction, filter: Omit<CombatHook, 'trigger' | 'actions'> = {}): HeroEffects =>
  ({ hooks: [{ trigger, actions: [action], ...filter }] })

const fixed: Record<string, HeroEffects> = {
  BG20_HERO_100: hook('onAllyKill', { kind: 'buff', target: 'subject', attack: 1, permanent: true }),
  BG20_HERO_282: start({ kind: 'destroy', target: 'lowestHealth', shareStats: 5 }),
  BG22_HERO_002: hook('onAllyDeath', { kind: 'buff', target: 'allAllies', attack: 1, permanent: true }, { avenge: 3 }),
  BG22_HERO_003: hook('onAllyDeath', { kind: 'buff', target: 'allAllies', health: 1, permanent: true }, { avenge: 2 }),
  BG22_HERO_305: hook('onAllyDeath', { kind: 'summon', unitId: 'BG22_HERO_305t', count: 1, immediateAttack: true }, { avenge: 4 }),
  BG23_HERO_201: start({ kind: 'summon', unitId: 'BG23_HERO_201pt', count: 1, statBonus: { variable: 'tentacleSize' } }),
  BG25_HERO_103: start({ kind: 'destroy', target: 'selected', resummon: 'exact' }),
  TB_BaconShop_HERO_08: start({ kind: 'buff', target: 'edges', attack: 2 }, { kind: 'attack', target: 'edges' }),
  TB_BaconShop_HERO_14: start({ kind: 'buff', target: { target: 'oneEach', count: 3 }, attack: 1, health: 1, scale: 'targetTier' }),
  TB_BaconShop_HERO_17: hook('onSummon', { kind: 'buff', target: 'subject', attack: 2 }, { race: 'MECHANICAL' }),
  TB_BaconShop_HERO_52: { aura: { target: 'all', attack: 3 } },
  TB_BaconShop_HERO_76: start({ kind: 'buff', target: 'leftmost', keywords: ['windfury', 'shield', 'taunt'] }),
  TB_BaconShop_HERO_95: hook('onSummon', { kind: 'buff', target: 'subject', attack: 1, health: 2, keywords: ['taunt'] }),
}

const aimedTargets: Record<string, CombatTargetName> = {
  left: 'leftmostEnemy', right: 'rightmostEnemy', lowest: 'lowestEnemyHealth', highest: 'highestEnemyHealth',
}

function heroEffects(power: PowerState): HeroEffects | undefined {
  const { heroId, option, round } = power
  if (!heroId) return undefined
  if (heroId === 'BG22_HERO_000' && option && aimedTargets[option]) {
    return start({ kind: 'damage', target: aimedTargets[option], amount: round })
  }
  if (heroId === 'BG22_HERO_001' && (option === 'earth' || option === 'fire' || option === 'water' || option === 'lightning')) {
    return start({ kind: 'invoke', element: option })
  }
  if (heroId === 'TB_BaconShop_HERO_45' && option === 'steal') {
    return hook('onAllyKill', { kind: 'addCard', from: 'target', count: 1 }, { first: 1 })
  }
  if (heroId === 'TB_BaconShop_HERO_92' && option === 'summon') {
    return start({ kind: 'summon', pool: { tier: 'tavern' }, count: 1, addToHand: true })
  }
  return fixed[heroId]
}

function resolveReferences(effects: HeroEffects | undefined): HeroEffects | undefined {
  if (!effects?.hooks) return effects
  return {
    ...effects,
    hooks: effects.hooks.map(entry => ({
      ...entry,
      actions: entry.actions.map(action => 'unitId' in action && action.unitId ? { ...action, unitId: season3UnitId(action.unitId) } : action),
    })),
  }
}

export function combatSideOptions(state: MatchState, player: Player): CombatSideOptions {
  const power = seasonHeroCombatOptions(state, player)
  const spells = player.season?.spells ?? []
  return {
    heroId: power.heroId,
    heroEffects: resolveReferences(heroEffects(power)),
    rewards: activeQuestRewards(player).flatMap(({ id }) => {
      const hooks = questCombatHooks[id]
      const aura = id === 'BG24_Reward_125' ? { target: 'allAllies' as const, attack: 4 }
        : id === 'BG24_Reward_364' ? { target: 'allAllies' as const, attack: 7, health: 7 } : undefined
      return hooks || aura ? [{ id, effects: { hooks, aura } }] : []
    }),
    targetId: power.targetId,
    variables: { ...player.season?.combatMemory, tentacleSize: power.sales + (player.season?.combatMemory?.tentacleSize ?? 0), round: state.round },
    undeadAttack: player.season?.undeadAttack,
    eternalKnightDeaths: player.season?.knightDeaths,
    handSize: player.bench.length + spells.length,
    handLimit: HAND_SIZE,
    handUnitIds: player.bench.map(unit => unit.unitId),
    secrets: player.health > 0 ? player.season?.secrets?.slice() : undefined,
    effectiveHealth: player.health + (player.armor ?? 0),
    immune: player.season?.immuneThisTurn,
  }
}
