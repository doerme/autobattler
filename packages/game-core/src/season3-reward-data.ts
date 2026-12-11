import type { MinionRace } from '@autobattler/content'
import type { CombatHook } from './combat.ts'
import type { Player } from './recruit.ts'
import type { RecruitTrigger } from './season3-recruit.ts'

export type QuestEvent = RecruitTrigger | 'onAllyDeath' | 'onDeathrattle' | 'onAttack' | 'combatStart' | 'combatEnd' | 'turnEnd'

export const questEvents: Readonly<Record<string, QuestEvent>> = {
  BG24_Quest_112: 'onRefresh',
  BG24_Quest_114: 'onSummon',
  BG24_Quest_120: 'combatEnd',
  BG24_Quest_123: 'onStatsGain',
  BG24_Quest_124: 'onAllyDeath',
  BG24_Quest_125: 'combatStart',
  BG24_Quest_126: 'onSpend',
  BG24_Quest_151: 'onPlay',
  BG24_Quest_311: 'onPlay',
  BG24_Quest_313: 'onBuy',
  BG24_Quest_314: 'onGain',
  BG24_Quest_320: 'onDeathrattle',
  BG24_Quest_351: 'turnEnd',
  BG24_Quest_352: 'onAttack',
}

export const raceLabels: Record<MinionRace, string> = {
  BEAST: '野兽', DEMON: '恶魔', DRAGON: '龙', ELEMENTAL: '元素', MECHANICAL: '机械',
  MURLOC: '鱼人', NAGA: '纳迦', PIRATE: '海盗', QUILBOAR: '野猪人', UNDEAD: '亡灵',
}

export interface QuestProgress {
  questId: string
  goal: number
  progress: number
  races?: MinionRace[]
  rewardId: string
  rewardRace?: MinionRace
  rewardUnitId?: string
}

export interface QuestReward {
  id: string
  race?: MinionRace
  unitId?: string
  counter?: number
}

export function activeQuestRewards(player: Player): readonly QuestReward[] {
  const { questRewards = [], turnReward } = player.season ?? {}
  return turnReward ? [...questRewards, turnReward] : questRewards
}

export const questRewardSpells: Record<string, string> = {
  BG24_Reward_718: 'BG24_Reward_718t',
  BG24_Reward_719: 'BG24_Reward_719t',
}

export const wisdomNeutralShops: readonly (readonly string[])[] = [
  ['BG25_354', 'BG23_190', 'BG_OG_221', 'BG_DAL_775', 'BG22_402', 'BG23_318', 'BGS_022', 'BG25_016'],
  ['BG_LOE_077', 'BG23_353', 'BG24_018', 'BG24_020', 'BGS_009'],
]

export const questCombatHooks: Readonly<Record<string, readonly CombatHook[]>> = {
  BG24_Reward_109: [{ trigger: 'combatStart', actions: [{ kind: 'golden', target: 'edges' }] }],
  BG24_Reward_111: [{ trigger: 'combatStart', actions: [{ kind: 'summonCopy', target: 'highestHealth' }] }],
  BG24_Reward_113: [{ trigger: 'onAllyDeath', deathrattle: true,
    actions: [{ kind: 'buff', target: 'died', attack: 4, health: 4, permanent: true }] }],
  BG24_Reward_312: [{ trigger: 'combatStart', actions: [{ kind: 'buff', target: 'allAllies', attack: 12, health: 12 }] }],
  BG24_Reward_364: [{ trigger: 'afterAttack', beforeDeaths: true, actions: [{ kind: 'destroy', target: 'subject' }] }],
}
