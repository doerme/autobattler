import type { MinionRace } from '@autobattler/protocol'
import type { CrewRole } from './catalog.ts'

export type CaptainBattleSkill = {
  target: 'none' | 'board'
  role?: CrewRole
  race: MinionRace
  previousAction: 'cargo' | 'repair'
  name: string
  description: string
}

const skills = {
  'harbor-captain-beast-1': {
    name: '并肩扑击', race: 'BEAST', target: 'board', previousAction: 'cargo',
    description: '选一名林兽。它首次主动攻击时，若有相邻林兽存活，额外造成 2 伤害。若两侧都有林兽，本次承受的反击还减伤 2。',
  },
  'harbor-captain-beast-2': {
    name: '林间支援', race: 'BEAST', target: 'board', previousAction: 'repair',
    description: '选一名林兽，开战时 +1 生命值。它前一格的林兽首次实际受伤并存活后，两者各 +2 生命值。',
  },
  'harbor-captain-beast-8': {
    name: '带伤反扑', race: 'BEAST', target: 'board', previousAction: 'repair',
    description: '选一名林兽。它首次承受反击并存活后，本场 +2 攻击。若它是修理员，后一格存活的林兽也 +2 攻击。',
  },

  'harbor-captain-demon-1': {
    name: '代付火印', race: 'DEMON', target: 'board', role: 'guard', previousAction: 'repair',
    description: '选一名契魔护卫。它首次替相邻契魔迎击时减伤 2。护卫若在交锋后存活，被保护者 +2 攻击。',
  },
  'harbor-captain-demon-5': {
    name: '借火追收', race: 'DEMON', target: 'board', previousAction: 'cargo',
    description: '选一名契魔。它首次主动击败敌人并存活后，最近的其他存活契魔 +3 生命值。若受益者是补给员，同时 +1 攻击。',
  },
  'harbor-captain-demon-7': {
    name: '拨火护账', race: 'DEMON', target: 'board', previousAction: 'repair',
    description: '选一名契魔。它首次主动攻击并存活后，前一格契魔下次承受反击时减伤 3。若受益者是补给员，立即再 +2 生命值。',
  },
  'harbor-captain-demon-9': {
    name: '封阵结契', race: 'DEMON', target: 'board', role: 'rigger', previousAction: 'cargo',
    description: '选一名契魔整备员。开战时，相邻的契魔护卫 +2 生命值，相邻的契魔突击员 +2 攻击。两种职责都在时，两名邻员各额外 +1 生命值。',
  },

  'harbor-captain-dragon-4': {
    name: '首尾夹击', race: 'DRAGON', target: 'board', previousAction: 'cargo',
    description: '选一名龙裔。若它在 1–3 号舱首次主动攻击并存活，舱号最大的存活后舱龙裔 +2 攻击、+2 生命值。',
  },
  'harbor-captain-dragon-6': {
    name: '双翼卸力', race: 'DRAGON', target: 'board', role: 'guard', previousAction: 'repair',
    description: '选一名龙裔护卫。它第一次替左侧龙裔迎击和第一次替右侧龙裔迎击时，各减伤 2。若两侧都触发且护卫存活，它再 +2 生命值。',
  },
  'harbor-captain-dragon-8': {
    name: '低空突袭', race: 'DRAGON', target: 'board', role: 'lookout', previousAction: 'cargo',
    description: '选一名龙裔瞭望员，舰队先航值 +1。它首次主动攻击若命中同舱号敌人，目标本场攻击 −2，本次反击即按降低后的攻击结算。',
  },
  'harbor-captain-dragon-9': {
    name: '末翼卸冲', race: 'DRAGON', target: 'board', previousAction: 'repair',
    description: '选一名龙裔。若它在 6、7 号舱，敌方首次瞄准它时，实际承伤的龙裔减伤 3。由异族护卫代挡时，本次调度耗尽。',
  },

  'harbor-captain-elemental-3': {
    name: '凝露回声', race: 'ELEMENTAL', target: 'board', previousAction: 'cargo',
    description: '选一名元灵。它首次实际受伤并存活后，自身 +2 生命值，后一格存活元灵的下一次主动攻击额外造成 2 伤害。',
  },
  'harbor-captain-elemental-5': {
    name: '双槽调律', race: 'ELEMENTAL', target: 'board', role: 'rigger', previousAction: 'repair',
    description: '选一名元灵整备员。开战时，前一格元灵 +2 生命值，后一格元灵 +2 攻击。两侧都有元灵时，整备员自身再 +2 生命值。',
  },
  'harbor-captain-elemental-7': {
    name: '接力护盾', race: 'ELEMENTAL', target: 'board', previousAction: 'cargo',
    description: '选一名元灵。它首次主动攻击并存活后，相邻存活元灵中当前生命值较低的一名，下次受击减伤 2。并列取舱号较小者。',
  },
  'harbor-captain-elemental-8': {
    name: '补缝回响', race: 'ELEMENTAL', target: 'board', role: 'repair', previousAction: 'repair',
    description: '选一名元灵修理员。它首次承受反击并存活后，按本次实际受到的伤害，给最近的其他存活元灵增加等量生命值，最多 +3。',
  },

  'harbor-captain-mechanical-2': {
    name: '齿链接击', race: 'MECHANICAL', target: 'board', previousAction: 'cargo',
    description: '选一名机偶。若它首次主动攻击的敌人打完这次交锋仍存活，后一格机偶的下一次主动攻击若命中同一敌人，额外造成 3 伤害。',
  },
  'harbor-captain-mechanical-4': {
    name: '反冲校验', race: 'MECHANICAL', target: 'board', previousAction: 'repair',
    description: '选一名机偶。它首次承受反击时减伤 3。若实际减免了至少 1 点伤害且它存活，自身 +2 攻击。',
  },
  'harbor-captain-mechanical-6': {
    name: '双端联动', race: 'MECHANICAL', target: 'none', previousAction: 'cargo',
    description: '若开战时 1–3 号舱与后舱都有机偶，两端各取舱号最小的一名。前端机偶首次受击减伤 2，后端机偶首次主动攻击额外造成 3 伤害。',
  },
  'harbor-captain-mechanical-7': {
    name: '护架卸压', race: 'MECHANICAL', target: 'board', role: 'guard', previousAction: 'repair',
    description: '选一名机偶护卫。它首次替相邻机偶迎击时减伤 3。返航按本技能实际减免的伤害修复船况，最多修 2 点。',
  },

  'harbor-captain-murloc-1': {
    name: '并壳回击', race: 'MURLOC', target: 'board', previousAction: 'cargo',
    description: '选一名贝民。开战时它前一格的贝民 +2 生命值。该邻员首次反击时，若所选船员仍存活，本次反击额外造成 2 伤害。',
  },
  'harbor-captain-murloc-3': {
    name: '珠囊垫背', race: 'MURLOC', target: 'board', previousAction: 'repair',
    description: '选一名贝民。若开战时前一格也是贝民，该邻员下次受击减伤 2。若该邻员阵亡且所选船员仍存活，所选船员 +3 攻击。',
  },
  'harbor-captain-murloc-5': {
    name: '接筒续送', race: 'MURLOC', target: 'board', role: 'carrier', previousAction: 'cargo',
    description: '选一名贝民运货员。它阵亡时，相邻存活贝民中舱号较小的一名接手，立即 +2 生命值。接手者若活着返航，额外提供 1 运力。',
  },
  'harbor-captain-murloc-6': {
    name: '壳墙连排', race: 'MURLOC', target: 'none', previousAction: 'repair',
    description: '开战时找到最长的一段连续贝民，至少两名，并列取靠前的一段。首位和末位各获得一次受击减伤 2。',
  },

  'harbor-captain-naga-2': {
    name: '后舱伏潮', race: 'NAGA', target: 'board', previousAction: 'repair',
    description: '选一名潮鳞。若它开战时在后舱，自身 +2 生命值，首次反击额外造成 3 伤害。',
  },
  'harbor-captain-naga-4': {
    name: '双舱回流', race: 'NAGA', target: 'none', previousAction: 'cargo',
    description: '若开战时 6、7 号舱均为潮鳞，6 号舱船员首次受击减伤 2，7 号舱船员首次主动攻击额外造成 3 伤害。',
  },
  'harbor-captain-naga-5': {
    name: '迎浪扎索', race: 'NAGA', target: 'board', previousAction: 'repair',
    description: '选一名潮鳞。首次替它迎击的潮鳞护卫减伤 2。代挡发生后，所选船员下一次主动攻击使目标本场攻击 −2，本次反击即按降低后的攻击结算。',
  },
  'harbor-captain-naga-9': {
    name: '深槽穿阵', race: 'NAGA', target: 'board', previousAction: 'cargo',
    description: '选一名潮鳞。若它在后舱首次主动攻击，可绕过替目标迎击的护卫。成功绕过时，本次额外造成 3 伤害。',
  },

  'harbor-captain-pirate-1': {
    name: '借风齐发', race: 'PIRATE', target: 'none', previousAction: 'repair',
    description: '舰队先航值 +1。若己方打出全场第一击，交锋结束后，舱号最小的另一名存活羽人 +2 攻击。',
  },
  'harbor-captain-pirate-3': {
    name: '抢风破阵', race: 'PIRATE', target: 'board', previousAction: 'cargo',
    description: '选一名羽人。若它打出全场第一击，本次额外造成 2 伤害。交锋结束后，目标若仍存活，本场攻击 −2。',
  },
  'harbor-captain-pirate-4': {
    name: '同帆掩护', race: 'PIRATE', target: 'board', previousAction: 'repair',
    description: '选一名羽人，开战时 +1 生命值。第一次有其他羽人主动击败敌人时，若所选船员仍存活，再 +3 生命值。',
  },
  'harbor-captain-pirate-8': {
    name: '递帆加速', race: 'PIRATE', target: 'board', previousAction: 'cargo',
    description: '选一名羽人。它首次主动攻击并存活后，前一格羽人下次主动攻击额外造成 3 伤害。',
  },

  'harbor-captain-quilboar-2': {
    name: '晶轨迎击', race: 'QUILBOAR', target: 'board', role: 'guard', previousAction: 'cargo',
    description: '选一名晶角护卫。它首次替相邻晶角迎击时减伤 2，同一次交锋的反击额外造成 2 伤害。',
  },
  'harbor-captain-quilboar-3': {
    name: '加轨托底', race: 'QUILBOAR', target: 'board', previousAction: 'repair',
    description: '选一名晶角。开战时若与晶角整备员相邻，自身 +2 生命值。它首次主动攻击若命中护卫，额外造成 2 伤害。',
  },
  'harbor-captain-quilboar-9': {
    name: '阵墙传力', race: 'QUILBOAR', target: 'board', role: 'guard', previousAction: 'repair',
    description: '选一名晶角护卫。它首次凭自身职责或技能实际减伤并存活后，相邻存活晶角各获得一次受击减伤 2。',
  },

  'harbor-captain-undead-1': {
    name: '冷灯接力', race: 'UNDEAD', target: 'none', previousAction: 'cargo',
    description: '第一名灯魂阵亡后，舱号最大的存活后舱灯魂 +3 攻击。若阵亡者来自 1–5 号舱，受益者同时 +2 生命值。',
  },
  'harbor-captain-undead-2': {
    name: '替身护灯', race: 'UNDEAD', target: 'board', role: 'guard', previousAction: 'repair',
    description: '选一名灯魂护卫。它首次替相邻灯魂迎击时，被保护者 +2 攻击。若护卫在本次交锋中阵亡且被保护者存活，后者下次主动攻击额外造成 2 伤害。',
  },
  'harbor-captain-undead-6': {
    name: '遗灯分护', race: 'UNDEAD', target: 'board', role: 'purser', previousAction: 'cargo',
    description: '选一名灯魂补给员。它阵亡时，前一格存活灯魂 +2 攻击，后一格存活灯魂 +3 生命值。',
  },
  'harbor-captain-undead-8': {
    name: '半灯守位', race: 'UNDEAD', target: 'board', role: 'lookout', previousAction: 'repair',
    description: '选一名灯魂瞭望员，舰队先航值 +1。第一次有其他灯魂阵亡时，若瞭望员仍存活，它与后一格存活灯魂各获得一次受击减伤 2。',
  },
} satisfies Record<string, CaptainBattleSkill>

export type CaptainBattleSkillId = keyof typeof skills
export const captainBattleSkills: Readonly<Record<CaptainBattleSkillId, Readonly<CaptainBattleSkill>>> = skills

export function isCaptainBattleSkillId(id: string): id is CaptainBattleSkillId {
  return Object.hasOwn(captainBattleSkills, id)
}
