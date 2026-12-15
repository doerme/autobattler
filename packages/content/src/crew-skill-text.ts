import type { Keyword, MinionRace } from '@autobattler/protocol'
import type { CrewSkill } from './catalog.ts'

export const keywordNames: Record<Keyword, string> = {
  taunt: '掩护', shield: '护罩', poisonous: '腐蚀', reborn: '重整', windfury: '连击', megaWindfury: '急袭',
  charge: '先遣', magnetic: '拼装', stealth: '潜行', cleave: '横扫',
}

const timings = {
  combatStart: '开战时', onAttack: '主动攻击前', afterAttack: '主动攻击结算后若存活', onDamage: '受伤后若存活',
  onAllyDeath: '友方队员阵亡时', onAllyKill: '友方队员消灭敌人时', onShieldLost: '自身护罩打破时',
  onSummon: '友方单位入场时', deathrattle: '自身阵亡时', avenge: '每有两名友方队员阵亡时',
} satisfies Record<CrewSkill['trigger'], string>

const targets = {
  self: '自身', adjacent: '相邻舱友军', frontAlly: '最靠前的友军', rearAlly: '最靠后的友军',
  weakestAlly: '生命值最低的友军', randomAlly: '一名随机友军', allAllies: '所有友军',
  attacker: '交锋的敌人', defender: '攻击目标', randomEnemy: '一名随机敌人', weakestEnemy: '生命值最低的敌人', allEnemies: '所有敌人',
}

export function crewSkillText(skill: CrewSkill, names?: { race(race: MinionRace): string; unit(unitId: string): string }): string {
  const { trigger, action, limit = 1 } = skill
  const timing = timings[trigger] + '，'
  const uses = trigger === 'combatStart' || trigger === 'deathrattle' ? '' : `每场战斗最多触发 ${limit} 次。`
  if (action.kind === 'summon') {
    return `${timing}在空舱召唤最多 ${action.count} 名${names ? `「${names.unit(action.unitId)}」` : '临时队员'}。${uses}`
  }
  const race = 'race' in action && action.race && names ? `（限${names.race(action.race)}）` : ''
  const target = targets[action.target] + race
  if (action.kind === 'damage') return `${timing}对${target}造成 ${action.amount} 点伤害。${uses}`
  if (action.kind === 'keyword') return `${timing}使${target}获得${keywordNames[action.keyword]}。${uses}`
  const stats = [action.attack ? `+${action.attack} 攻击` : '', action.health ? `+${action.health} 生命值` : ''].filter(Boolean).join('、')
  return `${timing}${target}获得 ${stats}。${uses}`
}
