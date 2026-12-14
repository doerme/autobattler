import type { CrewSkill } from './catalog.ts'

const buffTimings = {
  start: '开战时', afterAttack: '首次主动攻击后若存活', afterWound: '首次实际受到伤害后若存活',
  afterKill: '首次主动击败敌人后若存活', death: '阵亡时',
}

const buffTargets = {
  self: '自身', adjacent: '相邻友军', ahead: '前一舱位的友军', behind: '后一舱位的友军',
  nearest: '最近的存活友军', weakest: '当前生命值最低的其他存活友军', front: '最靠前的其他存活友军',
  rear: '其他位于 6、7 号舱位的友军', adjacentRear: '相邻且位于 6、7 号舱位的友军',
}

const attackConditions = {
  always: '', adjacent: '若有相邻友军，', alone: '若没有相邻友军，', opening: '若打出全场第一击，',
  sameBerth: '若目标与自身舱位编号相同，', stronger: '若目标攻击高于自身，',
  rear: '若自身位于 6、7 号舱位，', guard: '若目标是护卫，',
}

const blockTimings = { hit: '首次承受攻击或反击时', counter: '首次承受反击时', attack: '首次被敌人主动攻击时', intercept: '首次替邻位友军迎击时' }

export function crewSkillText(skill: CrewSkill): string {
  switch (skill.kind) {
    case 'buff': {
      const stats = [skill.attack ? `${skill.attack} 攻击` : '', skill.health ? `${skill.health} 生命值` : ''].filter(Boolean).join('和')
      const tie = skill.target === 'nearest' || skill.target === 'weakest' ? '并列时优先舱位编号较小者。' : ''
      return `${buffTimings[skill.when]}，${buffTargets[skill.target]}本场获得 ${stats}。${tie}`
    }
    case 'block': return `${blockTimings[skill.when]}，抵消最多 ${skill.amount} 点伤害。`
    case 'strike': return `首次主动攻击时，${attackConditions[skill.condition]}本次多造成 ${skill.amount} 点伤害。`
    case 'weaken': return `首次主动攻击时，${attackConditions[skill.condition]}目标本场攻击降低 ${skill.amount}（最低为 1），其反击立即按新攻击结算。`
    case 'bypass': return `首次主动攻击时，${attackConditions[skill.condition]}可绕过替邻位迎击的护卫，直击最近的敌人${skill.amount ? `，若成功绕过则多造成 ${skill.amount} 点伤害` : ''}。`
  }
}
