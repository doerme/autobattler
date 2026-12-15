import type { MinionRace } from '@autobattler/protocol'
import type { CrewSkill } from './catalog.ts'
import { crewSkillText } from './crew-skill-text.ts'
import crewVoices from './crew-voices.json' with { type: 'json' }

export type CaptainBattleSkill = {
  name: string
  description: string
  race: MinionRace | 'NONE'
  target: 'none' | 'board'
  previousAction: 'cargo' | 'repair' | 'attack' | 'health' | 'supply'
  effect: CrewSkill
  cost: number
  passive?: true
}

const crewByRace = {
  NONE: '队员', BEAST: '林兽', DEMON: '契魔', DRAGON: '龙裔', ELEMENTAL: '元灵', MECHANICAL: '机偶',
  MURLOC: '贝民', NAGA: '潮鳞', PIRATE: '羽人', QUILBOAR: '晶角', UNDEAD: '灯魂',
} satisfies Record<CaptainBattleSkill['race'], string>
const voices: Readonly<Record<string, { name: string }>> = crewVoices
const skillNames = { race: (race: MinionRace) => crewByRace[race], unit: (id: string) => voices[id].name }

type Action = CrewSkill['action']
type Buff = Extract<Action, { kind: 'buff' }>
type Grant = Extract<Action, { kind: 'keyword' }>
type Damage = Extract<Action, { kind: 'damage' }>

function buff(target: Buff['target'], attack: number, health: number, race?: MinionRace): Buff {
  return { kind: 'buff', target, attack, health, ...(race && { race }) }
}

function grant(target: Grant['target'], keyword: Grant['keyword']): Grant {
  return { kind: 'keyword', target, keyword }
}

function damage(target: Damage['target'], amount: number): Damage {
  return { kind: 'damage', target, amount }
}

function summon(race: CaptainBattleSkill['race'], rank: number, count = 1): Action {
  const port = race === 'NONE' ? 'common' : race.toLowerCase()
  return { kind: 'summon', unitId: `harbor-dispatch-${port}-${rank}`, count }
}

function captain(race: CaptainBattleSkill['race'], name: string, previousAction: CaptainBattleSkill['previousAction'],
  activation: CaptainBattleSkill['target'] | 'passive', trigger: CrewSkill['trigger'], action: Action,
  options: { cost?: 1 | 2 | 3; limit?: 2 | 3 | 4 } = {}): CaptainBattleSkill {
  const effect: CrewSkill = { name, trigger, action, ...(options.limit && { limit: options.limit }) }
  const targeted = activation === 'board'
  const lineupTrigger = trigger === 'onAllyDeath' || trigger === 'onAllyKill' || trigger === 'onSummon' || trigger === 'avenge'
  const member = crewByRace[race]
  const choice = targeted ? `选择一名已上场的${member}作为技能来源。` : ''
  const scope = race === 'NONE' || (targeted && !lineupTrigger) ? '' : trigger === 'combatStart'
    ? `开战时以最靠前的友方${member}为技能来源。`
    : `仅由友方${member}触发。`
  const survival = targeted && lineupTrigger ? '触发时所选队员须存活。' : ''
  const deathrattleLimit = trigger === 'deathrattle' && !targeted ? `每场战斗最多触发 ${effect.limit ?? 1} 次。` : ''
  const description = choice + scope + survival + crewSkillText(effect, skillNames) + deathrattleLimit
  return {
    race, name, description, previousAction, effect,
    target: targeted ? 'board' : 'none', cost: activation === 'passive' ? 0 : options.cost ?? 2,
    ...(activation === 'passive' && { passive: true }),
  }
}

export type CaptainBattleSkillId = string

export const captainBattleSkills: Readonly<Record<string, CaptainBattleSkill>> = {
  // 林兽靠阵亡、召唤和相邻队员接力。
  'harbor-captain-beast-1': captain('BEAST', '并肩扑击', 'cargo', 'board', 'onAttack', buff('adjacent', 2, 1), { limit: 2 }),
  'harbor-captain-beast-2': captain('BEAST', '林间支援', 'repair', 'board', 'onDamage', buff('adjacent', 0, 3)),
  'harbor-captain-beast-3': captain('BEAST', '新援磨爪', 'attack', 'passive', 'onSummon', buff('self', 2, 0), { limit: 3 }),
  'harbor-captain-beast-4': captain('BEAST', '落林双援', 'health', 'board', 'deathrattle', summon('BEAST', 2, 2), { cost: 3 }),
  'harbor-captain-beast-5': captain('BEAST', '群兽复仇', 'supply', 'passive', 'avenge', buff('allAllies', 1, 0, 'BEAST'), { limit: 2 }),
  'harbor-captain-beast-6': captain('BEAST', '拂树号角', 'cargo', 'none', 'combatStart', summon('BEAST', 2), { cost: 3 }),
  'harbor-captain-beast-7': captain('BEAST', '索桥守猎', 'health', 'board', 'combatStart', grant('self', 'taunt'), { cost: 1 }),
  'harbor-captain-beast-8': captain('BEAST', '带伤反扑', 'repair', 'board', 'onDamage', buff('self', 3, 1), { limit: 2 }),
  'harbor-captain-beast-9': captain('BEAST', '荆枝反抽', 'attack', 'passive', 'onAllyDeath', damage('randomEnemy', 2), { limit: 2 }),

  // 契魔靠承伤、反击和收割触发契约。
  'harbor-captain-demon-1': captain('DEMON', '代付火印', 'repair', 'board', 'onDamage', damage('attacker', 4), { limit: 2 }),
  'harbor-captain-demon-2': captain('DEMON', '烙伤催火', 'attack', 'passive', 'onDamage', buff('self', 2, 0), { limit: 2 }),
  'harbor-captain-demon-3': captain('DEMON', '蚀刃血契', 'health', 'board', 'onAttack', grant('self', 'poisonous'), { cost: 3 }),
  'harbor-captain-demon-4': captain('DEMON', '双契招援', 'supply', 'passive', 'avenge', summon('DEMON', 1)),
  'harbor-captain-demon-5': captain('DEMON', '借火追收', 'cargo', 'none', 'onAllyKill', buff('self', 2, 3), { limit: 3 }),
  'harbor-captain-demon-6': captain('DEMON', '焚契余烬', 'health', 'board', 'deathrattle', damage('allEnemies', 3), { cost: 3 }),
  'harbor-captain-demon-7': captain('DEMON', '拨火护账', 'repair', 'board', 'afterAttack', buff('frontAlly', 1, 3), { limit: 2 }),
  'harbor-captain-demon-8': captain('DEMON', '寻隙火舌', 'attack', 'none', 'combatStart', damage('weakestEnemy', 4), { cost: 3 }),
  'harbor-captain-demon-9': captain('DEMON', '封阵结契', 'cargo', 'board', 'combatStart', buff('adjacent', 2, 3)),

  // 龙裔用先攻、前后排协作和攻击关键词扩大优势。
  'harbor-captain-dragon-1': captain('DRAGON', '俯冲蓄势', 'attack', 'passive', 'onAttack', buff('self', 2, 0), { limit: 2 }),
  'harbor-captain-dragon-2': captain('DRAGON', '折翼回旋', 'health', 'board', 'combatStart', grant('self', 'windfury'), { cost: 3 }),
  'harbor-captain-dragon-3': captain('DRAGON', '传捷末翼', 'supply', 'passive', 'onAllyKill', buff('rearAlly', 1, 1), { limit: 2 }),
  'harbor-captain-dragon-4': captain('DRAGON', '首尾夹击', 'cargo', 'board', 'afterAttack', buff('rearAlly', 3, 2), { limit: 2 }),
  'harbor-captain-dragon-5': captain('DRAGON', '遗鳞裹伤', 'health', 'none', 'onAllyDeath', grant('weakestAlly', 'shield'), { limit: 2 }),
  'harbor-captain-dragon-6': captain('DRAGON', '双翼卸力', 'repair', 'board', 'combatStart', grant('adjacent', 'shield')),
  'harbor-captain-dragon-7': captain('DRAGON', '展翼横扫', 'attack', 'board', 'onAttack', grant('self', 'cleave'), { cost: 3 }),
  'harbor-captain-dragon-8': captain('DRAGON', '低空突袭', 'cargo', 'board', 'onAttack', damage('defender', 3), { limit: 2 }),
  'harbor-captain-dragon-9': captain('DRAGON', '末翼卸冲', 'repair', 'none', 'combatStart', grant('rearAlly', 'stealth'), { cost: 1 }),

  // 元灵护盾破裂后把增益或伤害传回阵线。
  'harbor-captain-elemental-1': captain('ELEMENTAL', '裂壳聚能', 'health', 'passive', 'onShieldLost', buff('self', 2, 2), { limit: 3 }),
  'harbor-captain-elemental-2': captain('ELEMENTAL', '离坞震波', 'supply', 'none', 'combatStart', damage('allEnemies', 1), { cost: 3 }),
  'harbor-captain-elemental-3': captain('ELEMENTAL', '凝露回声', 'cargo', 'board', 'onDamage', buff('self', 0, 3), { limit: 2 }),
  'harbor-captain-elemental-4': captain('ELEMENTAL', '续脉回流', 'health', 'passive', 'onAllyDeath', buff('randomAlly', 0, 2), { limit: 3 }),
  'harbor-captain-elemental-5': captain('ELEMENTAL', '双槽调律', 'repair', 'board', 'combatStart', buff('adjacent', 1, 4)),
  'harbor-captain-elemental-6': captain('ELEMENTAL', '碎罩激荡', 'attack', 'board', 'onShieldLost', damage('allEnemies', 2), { limit: 2 }),
  'harbor-captain-elemental-7': captain('ELEMENTAL', '接力护盾', 'cargo', 'board', 'afterAttack', grant('weakestAlly', 'shield'), { limit: 2 }),
  'harbor-captain-elemental-8': captain('ELEMENTAL', '补缝回响', 'repair', 'passive', 'onDamage', buff('weakestAlly', 0, 2), { limit: 2 }),
  'harbor-captain-elemental-9': captain('ELEMENTAL', '双源余震', 'attack', 'none', 'avenge', damage('allEnemies', 2), { limit: 2 }),

  // 机偶通过补件入场和护盾消耗维持续航。
  'harbor-captain-mechanical-1': captain('MECHANICAL', '出厂护罩', 'supply', 'passive', 'onSummon', grant('self', 'shield'), { limit: 2 }),
  'harbor-captain-mechanical-2': captain('MECHANICAL', '齿链接击', 'cargo', 'board', 'afterAttack', damage('defender', 4), { limit: 2 }),
  'harbor-captain-mechanical-3': captain('MECHANICAL', '弹射备机', 'health', 'board', 'deathrattle', summon('MECHANICAL', 3), { cost: 3 }),
  'harbor-captain-mechanical-4': captain('MECHANICAL', '反冲校验', 'repair', 'board', 'onShieldLost', damage('attacker', 5), { cost: 1 }),
  'harbor-captain-mechanical-5': captain('MECHANICAL', '破罩放电', 'attack', 'passive', 'onShieldLost', buff('allAllies', 1, 0, 'MECHANICAL'), { limit: 2 }),
  'harbor-captain-mechanical-6': captain('MECHANICAL', '双端联动', 'cargo', 'none', 'onSummon', buff('frontAlly', 2, 2), { limit: 3 }),
  'harbor-captain-mechanical-7': captain('MECHANICAL', '护架卸压', 'repair', 'board', 'onDamage', grant('adjacent', 'shield'), { cost: 3 }),
  'harbor-captain-mechanical-8': captain('MECHANICAL', '重启拨杆', 'attack', 'board', 'combatStart', grant('self', 'reborn')),
  'harbor-captain-mechanical-9': captain('MECHANICAL', '应急接敌', 'health', 'passive', 'avenge', grant('frontAlly', 'taunt'), { limit: 2 }),

  // 贝民用剧毒打高生命值敌人，以护盾和阵亡增益延续阵线。
  'harbor-captain-murloc-1': captain('MURLOC', '并壳回击', 'cargo', 'board', 'onDamage', damage('attacker', 3), { cost: 1 }),
  'harbor-captain-murloc-2': captain('MURLOC', '遗珠续壳', 'health', 'passive', 'onAllyDeath', buff('weakestAlly', 0, 2), { limit: 3 }),
  'harbor-captain-murloc-3': captain('MURLOC', '珠囊垫背', 'repair', 'board', 'onAllyDeath', buff('self', 2, 2), { limit: 2 }),
  'harbor-captain-murloc-4': captain('MURLOC', '尖壳浸蚀', 'attack', 'board', 'combatStart', grant('self', 'poisonous'), { cost: 3 }),
  'harbor-captain-murloc-5': captain('MURLOC', '接筒续送', 'cargo', 'board', 'deathrattle', summon('MURLOC', 1, 2), { cost: 3 }),
  'harbor-captain-murloc-6': captain('MURLOC', '壳墙连排', 'repair', 'none', 'combatStart', buff('allAllies', 0, 2, 'MURLOC')),
  'harbor-captain-murloc-7': captain('MURLOC', '酸珠传手', 'attack', 'passive', 'avenge', grant('randomAlly', 'poisonous')),
  'harbor-captain-murloc-8': captain('MURLOC', '接应合壳', 'health', 'board', 'onSummon', grant('self', 'shield'), { limit: 2 }),
  'harbor-captain-murloc-9': captain('MURLOC', '分润战利', 'supply', 'passive', 'onAllyKill', buff('randomAlly', 1, 2), { limit: 2 }),

  // 潮鳞保护后排，再用连击与潮汐伤害完成反攻。
  'harbor-captain-naga-1': captain('NAGA', '沉弦压舱', 'health', 'passive', 'combatStart', buff('rearAlly', 0, 2)),
  'harbor-captain-naga-2': captain('NAGA', '后舱伏潮', 'repair', 'board', 'onDamage', buff('self', 4, 0)),
  'harbor-captain-naga-3': captain('NAGA', '余波追缝', 'attack', 'board', 'afterAttack', damage('weakestEnemy', 2), { limit: 3 }),
  'harbor-captain-naga-4': captain('NAGA', '双舱回流', 'cargo', 'none', 'combatStart', buff('rearAlly', 3, 3)),
  'harbor-captain-naga-5': captain('NAGA', '迎浪扎索', 'repair', 'board', 'onAttack', grant('frontAlly', 'shield'), { limit: 2 }),
  'harbor-captain-naga-6': captain('NAGA', '涡流追击', 'attack', 'passive', 'onAllyKill', damage('randomEnemy', 2), { limit: 2 }),
  'harbor-captain-naga-7': captain('NAGA', '凯潮撑舱', 'health', 'board', 'onAllyKill', buff('adjacent', 1, 2), { limit: 2 }),
  'harbor-captain-naga-8': captain('NAGA', '碎沫隐尾', 'supply', 'passive', 'onShieldLost', grant('rearAlly', 'stealth'), { limit: 2 }),
  'harbor-captain-naga-9': captain('NAGA', '深槽穿阵', 'cargo', 'board', 'onAttack', damage('defender', 5)),

  // 羽人靠首轮交锋、风怒和击杀连锁抢节奏。
  'harbor-captain-pirate-1': captain('PIRATE', '借风齐发', 'repair', 'none', 'combatStart', buff('allAllies', 2, 0, 'PIRATE'), { cost: 3 }),
  'harbor-captain-pirate-2': captain('PIRATE', '夺旗鼓翼', 'attack', 'passive', 'onAllyKill', buff('self', 2, 1), { limit: 2 }),
  'harbor-captain-pirate-3': captain('PIRATE', '抢风破阵', 'cargo', 'board', 'onAttack', damage('defender', 2), { cost: 1 }),
  'harbor-captain-pirate-4': captain('PIRATE', '同帆掩护', 'repair', 'board', 'onAllyKill', grant('self', 'shield'), { limit: 3 }),
  'harbor-captain-pirate-5': captain('PIRATE', '尾流碎羽', 'attack', 'none', 'afterAttack', damage('allEnemies', 1), { limit: 2 }),
  'harbor-captain-pirate-6': captain('PIRATE', '并帆踏浪', 'health', 'passive', 'afterAttack', buff('adjacent', 1, 1), { limit: 2 }),
  'harbor-captain-pirate-7': captain('PIRATE', '盘风连斩', 'supply', 'board', 'onAttack', grant('self', 'windfury'), { cost: 3 }),
  'harbor-captain-pirate-8': captain('PIRATE', '递帆加速', 'cargo', 'board', 'afterAttack', buff('adjacent', 3, 0), { limit: 2 }),
  'harbor-captain-pirate-9': captain('PIRATE', '断帆传旗', 'health', 'passive', 'deathrattle', buff('rearAlly', 2, 1), { limit: 2 }),

  // 晶角在受伤与护盾交换中积累身材，依赖队形分享增益。
  'harbor-captain-quilboar-1': captain('QUILBOAR', '带伤结晶', 'attack', 'passive', 'onDamage', buff('self', 1, 1), { limit: 3 }),
  'harbor-captain-quilboar-2': captain('QUILBOAR', '晶轨迎击', 'cargo', 'board', 'onDamage', damage('attacker', 2), { limit: 3 }),
  'harbor-captain-quilboar-3': captain('QUILBOAR', '加轨托底', 'repair', 'board', 'combatStart', buff('self', 1, 4)),
  'harbor-captain-quilboar-4': captain('QUILBOAR', '赤晶复垒', 'attack', 'none', 'avenge', buff('allAllies', 1, 2, 'QUILBOAR'), { limit: 2 }),
  'harbor-captain-quilboar-5': captain('QUILBOAR', '凯旋补垒', 'health', 'passive', 'onAllyKill', buff('frontAlly', 0, 2), { limit: 2 }),
  'harbor-captain-quilboar-6': captain('QUILBOAR', '磨角催锋', 'supply', 'board', 'onAttack', buff('self', 1, 1), { cost: 3, limit: 4 }),
  'harbor-captain-quilboar-7': captain('QUILBOAR', '遗晶补罩', 'cargo', 'passive', 'deathrattle', grant('weakestAlly', 'shield')),
  'harbor-captain-quilboar-8': captain('QUILBOAR', '关前晶罩', 'health', 'none', 'combatStart', grant('frontAlly', 'shield'), { cost: 1 }),
  'harbor-captain-quilboar-9': captain('QUILBOAR', '阵墙传力', 'repair', 'board', 'onDamage', buff('adjacent', 1, 2), { limit: 3 }),

  // 灯魂用亡语、复仇和复生把阵亡变成第二波攻势。
  'harbor-captain-undead-1': captain('UNDEAD', '冷灯接力', 'cargo', 'passive', 'onAllyDeath', buff('rearAlly', 2, 0), { limit: 3 }),
  'harbor-captain-undead-2': captain('UNDEAD', '替身护灯', 'repair', 'board', 'combatStart', grant('self', 'reborn'), { cost: 1 }),
  'harbor-captain-undead-3': captain('UNDEAD', '两烛召返', 'attack', 'none', 'avenge', summon('UNDEAD', 2), { limit: 2 }),
  'harbor-captain-undead-4': captain('UNDEAD', '熄灯索敌', 'health', 'board', 'deathrattle', damage('weakestEnemy', 5)),
  'harbor-captain-undead-5': captain('UNDEAD', '引魂添烛', 'supply', 'passive', 'onSummon', buff('self', 1, 1), { limit: 3 }),
  'harbor-captain-undead-6': captain('UNDEAD', '遗灯分护', 'cargo', 'board', 'deathrattle', buff('adjacent', 3, 3)),
  'harbor-captain-undead-7': captain('UNDEAD', '首灯重燃', 'health', 'none', 'combatStart', grant('frontAlly', 'reborn')),
  'harbor-captain-undead-8': captain('UNDEAD', '半灯守位', 'repair', 'board', 'onAllyDeath', grant('adjacent', 'shield'), { limit: 2 }),
  'harbor-captain-undead-9': captain('UNDEAD', '幽火复仇', 'attack', 'passive', 'avenge', damage('weakestEnemy', 3), { limit: 2 }),

  'harbor-captain-common-1': captain('NONE', '浮仓接驳', 'cargo', 'board', 'deathrattle', summon('NONE', 2)),
  'harbor-captain-common-2': captain('NONE', '靠岸急修', 'repair', 'passive', 'avenge', buff('weakestAlly', 0, 3), { limit: 2 }),
}

export function isCaptainBattleSkillId(id: string): id is CaptainBattleSkillId {
  return Object.hasOwn(captainBattleSkills, id)
}
