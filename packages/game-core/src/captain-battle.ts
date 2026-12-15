import type { CaptainBattleSkillId } from '@autobattler/content'

export type Side = 'left' | 'right'
export type CaptainOrder = { skill: CaptainBattleSkillId; targetId?: string }
