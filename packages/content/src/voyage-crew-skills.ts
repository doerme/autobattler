import type { MinionRace } from '@autobattler/protocol'
import type { CrewSkill } from './catalog.ts'

type Trigger = CrewSkill['trigger']
type Buff = Extract<CrewSkill['action'], { kind: 'buff' }>
type Damage = Extract<CrewSkill['action'], { kind: 'damage' }>
type GrantKeyword = Extract<CrewSkill['action'], { kind: 'keyword' }>
type CrewKeyword = GrantKeyword['keyword']
type SkillOptions = { race?: MinionRace; limit?: number }

export type CrewDesign = { skill: CrewSkill; keywords?: CrewKeyword[] }

function skill(name: string, trigger: Trigger, action: CrewSkill['action'], limit?: number): CrewDesign {
  return { skill: { name, trigger, action, ...(limit === undefined ? {} : { limit }) } }
}

function buff(name: string, trigger: Trigger, target: Buff['target'], attack: number, health: number,
  { race, limit }: SkillOptions = {}): CrewDesign {
  return skill(name, trigger, { kind: 'buff', target, attack, health, ...(race && { race }) }, limit)
}

function damage(name: string, trigger: Trigger, target: Damage['target'], amount: number, limit?: number): CrewDesign {
  return skill(name, trigger, { kind: 'damage', target, amount }, limit)
}

function keyword(name: string, trigger: Trigger, target: GrantKeyword['target'], keyword: CrewKeyword,
  { race, limit }: SkillOptions = {}): CrewDesign {
  return skill(name, trigger, { kind: 'keyword', target, keyword, ...(race && { race }) }, limit)
}

function summon(name: string, trigger: Trigger, race: MinionRace | 'NONE', rank: 1 | 2, count = 1): CrewDesign {
  const port = race === 'NONE' ? 'common' : race.toLowerCase()
  return skill(name, trigger, { kind: 'summon', unitId: `harbor-dispatch-${port}-${rank}`, count })
}

function withKeywords(design: CrewDesign, ...keywords: CrewKeyword[]): CrewDesign {
  return { ...design, keywords }
}

type Grades = readonly [CrewDesign, CrewDesign, CrewDesign, CrewDesign]

// Each row follows one crew job from its duty card through its three foreman cards.
export const portCrewDesigns = {
  // 林兽以低阶援军铺场，再由猎手和木匠把到场的队员转化为战力。
  BEAST: [
    [buff('协猎', 'onAllyKill', 'self', 1, 1), damage('截径', 'onAttack', 'defender', 2),
      buff('猎后鼓劲', 'onAllyKill', 'adjacent', 2, 1, { race: 'BEAST', limit: 2 }),
      withKeywords(buff('并肩围猎', 'onAllyDeath', 'self', 2, 1, { limit: 2 }), 'cleave')],
    [summon('空袋藏哨', 'deathrattle', 'BEAST', 1), buff('倚包卸力', 'onDamage', 'weakestAlly', 0, 2),
      summon('卸袋招援', 'deathrattle', 'BEAST', 2), summon('交托驮囊', 'deathrattle', 'BEAST', 2, 2)],
    [damage('松脂飞哨', 'combatStart', 'randomEnemy', 1), buff('林径传讯', 'onSummon', 'self', 2, 1, { limit: 2 }),
      summon('攀索引路', 'afterAttack', 'BEAST', 1),
      withKeywords(buff('穿林信号', 'onSummon', 'allAllies', 2, 0, { race: 'BEAST', limit: 2 }), 'stealth')],
    [buff('侧梁撑架', 'onSummon', 'adjacent', 1, 0, { limit: 2 }),
      buff('栈板补缝', 'onDamage', 'weakestAlly', 0, 3),
      buff('并排加固', 'onSummon', 'allAllies', 0, 2, { race: 'BEAST', limit: 2 }),
      buff('留木托舱', 'deathrattle', 'allAllies', 2, 2, { race: 'BEAST' })],
  ],
  // 契魔用阵亡换取弹火和增益，前排护卫为后排争取触发时间。
  DEMON: [
    [buff('燃签授印', 'combatStart', 'frontAlly', 1, 0), damage('追签', 'onAllyDeath', 'randomEnemy', 2, 2),
      buff('账册留印', 'deathrattle', 'rearAlly', 3, 1), damage('清账火雨', 'avenge', 'allEnemies', 2, 2)],
    [damage('踏炭', 'onAttack', 'defender', 1), buff('余烬护步', 'onDamage', 'self', 2, 1),
      damage('炭火逼契', 'onAllyDeath', 'weakestEnemy', 3, 2),
      withKeywords(buff('裂印重击', 'avenge', 'self', 4, 2, { limit: 2 }), 'cleave')],
    [damage('契印还火', 'deathrattle', 'randomEnemy', 2), summon('代承火印', 'deathrattle', 'DEMON', 1),
      buff('灼痕还契', 'onDamage', 'self', 2, 2, { limit: 2 }),
      withKeywords(damage('余契续火', 'deathrattle', 'allEnemies', 2), 'shield')],
    [buff('压烬帆布', 'combatStart', 'weakestAlly', 0, 1), buff('烬幕遮锋', 'onAllyDeath', 'adjacent', 1, 1),
      buff('摇帆扇火', 'avenge', 'allAllies', 2, 0, { race: 'DEMON', limit: 2 }),
      summon('借烬招援', 'avenge', 'DEMON', 2, 2)],
  ],
  // 龙裔依靠开战护盾、前后舱协作和高阶俯冲赢下第一轮交锋。
  DRAGON: [
    [damage('试风点翼', 'combatStart', 'weakestEnemy', 1), withKeywords(buff('云脊掠舷', 'afterAttack', 'self', 2, 0), 'stealth'),
      keyword('迎风护翼', 'combatStart', 'frontAlly', 'shield', { race: 'DRAGON' }),
      damage('第一翼俯冲', 'combatStart', 'allEnemies', 2)],
    [buff('侧翼折风', 'combatStart', 'self', 0, 1), withKeywords(buff('交翼补位', 'onShieldLost', 'rearAlly', 0, 2), 'shield'),
      keyword('翼膜卸势', 'onDamage', 'adjacent', 'shield', { race: 'DRAGON' }),
      keyword('断翼托举', 'deathrattle', 'allAllies', 'shield', { race: 'DRAGON' })],
    [buff('扣紧龙缆', 'combatStart', 'adjacent', 0, 1, { race: 'DRAGON' }),
      buff('拉紧前索', 'afterAttack', 'frontAlly', 2, 1),
      buff('双索稳舷', 'combatStart', 'adjacent', 1, 2, { race: 'DRAGON' }),
      buff('升风托桅', 'combatStart', 'allAllies', 2, 2, { race: 'DRAGON' })],
    [damage('读流找位', 'onAttack', 'defender', 1), buff('逆流破翼', 'onAllyKill', 'self', 2, 1, { limit: 2 }),
      withKeywords(buff('折线掠击', 'onAttack', 'self', 2, 0), 'windfury'),
      withKeywords(buff('高空号记', 'afterAttack', 'allAllies', 2, 1, { race: 'DRAGON', limit: 2 }), 'windfury')],
  ],
  // 元灵靠受伤与出手带出的回响给临近队员续力。
  ELEMENTAL: [
    [buff('小调共振', 'afterAttack', 'frontAlly', 1, 1), buff('双声齐鸣', 'afterAttack', 'adjacent', 1, 1),
      buff('回响校音', 'onDamage', 'adjacent', 1, 2, { limit: 2 }), buff('终音和弦', 'deathrattle', 'adjacent', 3, 3)],
    [buff('露滴护面', 'combatStart', 'self', 0, 1), buff('集露分润', 'onDamage', 'weakestAlly', 0, 2, { limit: 2 }),
      buff('露匣回流', 'avenge', 'weakestAlly', 1, 4, { limit: 2 }),
      buff('回湾倾露', 'onAllyKill', 'allAllies', 0, 2, { race: 'ELEMENTAL', limit: 2 })],
    [buff('晶砾垫层', 'onDamage', 'self', 0, 2), keyword('补缝余晶', 'onDamage', 'weakestAlly', 'shield'),
      withKeywords(buff('晶线封口', 'onShieldLost', 'adjacent', 0, 2), 'shield'),
      buff('碎晶填缝', 'deathrattle', 'allAllies', 1, 3, { race: 'ELEMENTAL' })],
    [buff('记下余音', 'combatStart', 'rearAlly', 1, 0), damage('汲取余波', 'onDamage', 'weakestEnemy', 2),
      buff('回音入账', 'onAllyKill', 'adjacent', 2, 1, { race: 'ELEMENTAL', limit: 2 }),
      withKeywords(buff('余波回注', 'afterAttack', 'allAllies', 1, 2, { race: 'ELEMENTAL', limit: 3 }), 'windfury')],
  ],
  // 机偶在护盾破裂时获得强化，再靠备用机件补位或刷新护盾。
  MECHANICAL: [
    [keyword('快拧铆钉', 'combatStart', 'weakestAlly', 'shield', { race: 'MECHANICAL' }),
      buff('回拧补强', 'onSummon', 'adjacent', 0, 2),
      keyword('钉接损件', 'onSummon', 'self', 'shield', { limit: 2 }),
      summon('备铆留件', 'deathrattle', 'MECHANICAL', 2, 2)],
    [summon('齿链卸件', 'deathrattle', 'MECHANICAL', 1), withKeywords(buff('张链护货', 'onShieldLost', 'self', 2, 0), 'shield'),
      summon('对位落链', 'onDamage', 'MECHANICAL', 1),
      withKeywords(keyword('链排接线', 'onShieldLost', 'weakestAlly', 'shield', { race: 'MECHANICAL', limit: 2 }), 'shield')],
    [buff('摆臂承冲', 'onDamage', 'self', 1, 1), withKeywords(damage('铆甲顶撞', 'onShieldLost', 'randomEnemy', 2, 2), 'shield'),
      withKeywords(buff('密铆护面', 'onShieldLost', 'self', 2, 2, { limit: 2 }), 'shield'),
      withKeywords(keyword('重摆接击', 'onSummon', 'self', 'shield', { limit: 3 }), 'shield')],
    [buff('点炉预热', 'combatStart', 'adjacent', 0, 1), buff('校压送汽', 'onSummon', 'self', 2, 1, { limit: 2 }),
      withKeywords(buff('排汽增压', 'onShieldLost', 'allAllies', 1, 1, { race: 'MECHANICAL', limit: 2 }), 'shield'),
      withKeywords(buff('满炉增压', 'onSummon', 'allAllies', 2, 1, { race: 'MECHANICAL', limit: 2 }), 'stealth')],
  ],
  // 贝民先养大抱团的队伍，后期从薄身材的剧毒船员找突破口。
  MURLOC: [
    [buff('扣壳护筒', 'combatStart', 'adjacent', 0, 1, { race: 'MURLOC' }), summon('并筒护货', 'deathrattle', 'MURLOC', 1),
      buff('浮筒卸劲', 'onSummon', 'allAllies', 1, 1, { race: 'MURLOC' }),
      buff('倒筒托运', 'deathrattle', 'allAllies', 2, 2, { race: 'MURLOC' })],
    [damage('破浅浪', 'onAttack', 'defender', 1), buff('破浪咬索', 'afterAttack', 'adjacent', 1, 1, { race: 'MURLOC' }),
      withKeywords(buff('翻浪躲锋', 'combatStart', 'rearAlly', 0, 2), 'stealth'),
      withKeywords(buff('潜越沙脊', 'onAllyKill', 'frontAlly', 2, 0, { limit: 2 }), 'poisonous')],
    [buff('珠匣记号', 'combatStart', 'weakestAlly', 1, 1, { race: 'MURLOC' }),
      buff('珠匣转交', 'onDamage', 'adjacent', 0, 2), buff('散珠救急', 'deathrattle', 'weakestAlly', 2, 3),
      keyword('珠光淬毒', 'combatStart', 'weakestAlly', 'poisonous', { race: 'MURLOC' })],
    [buff('敲壳传令', 'afterAttack', 'frontAlly', 1, 1),
      buff('双壳和声', 'afterAttack', 'allAllies', 1, 0, { race: 'MURLOC', limit: 2 }),
      buff('联络后舱', 'onAllyKill', 'allAllies', 0, 2, { race: 'MURLOC', limit: 2 }),
      buff('众壳齐应', 'avenge', 'allAllies', 2, 2, { race: 'MURLOC', limit: 2 })],
  ],
  // 潮鳞精于挑出低生命值目标，以及为排头与殿后的队员安排接力。
  NAGA: [
    [damage('报潮卸劲', 'combatStart', 'weakestEnemy', 1), damage('抢退潮', 'afterAttack', 'weakestEnemy', 2),
      withKeywords(damage('逆潮压锋', 'onAttack', 'weakestEnemy', 2, 2), 'stealth'),
      buff('高汐号令', 'afterAttack', 'frontAlly', 4, 2, { limit: 2 })],
    [buff('绳结垫舷', 'combatStart', 'rearAlly', 0, 2), buff('受压回绳', 'onDamage', 'self', 1, 2),
      keyword('并绳护肩', 'afterAttack', 'adjacent', 'shield', { race: 'NAGA' }),
      keyword('扯绳救援', 'onAllyDeath', 'weakestAlly', 'shield', { limit: 2 })],
    [damage('借涡偏锋', 'onDamage', 'attacker', 1), damage('回流顶撞', 'onDamage', 'attacker', 2, 2),
      buff('涡心立足', 'onDamage', 'self', 1, 2, { limit: 2 }),
      withKeywords(damage('深涡反卷', 'onShieldLost', 'allEnemies', 2, 2), 'shield')],
    [buff('抛索拽击', 'onAttack', 'self', 1, 0), damage('并索推进', 'onAttack', 'defender', 2, 2),
      withKeywords(buff('潜过护舷', 'afterAttack', 'rearAlly', 2, 2, { limit: 2 }), 'windfury'),
      withKeywords(damage('深槽夺桨', 'afterAttack', 'weakestEnemy', 3, 2), 'cleave')],
  ],
  // 羽人抢先出手，用主动攻击与击杀把攻势传给下一名船员。
  PIRATE: [
    [buff('抢风拉索', 'onAttack', 'frontAlly', 1, 0), buff('风筝借势', 'afterAttack', 'adjacent', 1, 0, { limit: 2 }),
      withKeywords(buff('顺风翻舷', 'onAttack', 'allAllies', 1, 0, { race: 'PIRATE', limit: 2 }), 'windfury'),
      buff('回风领航', 'onAttack', 'allAllies', 2, 1, { race: 'PIRATE', limit: 2 })],
    [buff('绷紧货索', 'combatStart', 'rearAlly', 1, 0), buff('甩包护伴', 'onAllyKill', 'weakestAlly', 0, 3),
      summon('落羽传囊', 'deathrattle', 'PIRATE', 2), buff('风口交接', 'onAllyKill', 'adjacent', 2, 1, { limit: 2 })],
    [buff('轻翼换手', 'onAllyKill', 'self', 1, 1), buff('空渡传话', 'afterAttack', 'frontAlly', 2, 0, { limit: 2 }),
      withKeywords(buff('从尾掠过', 'onAttack', 'rearAlly', 2, 1), 'stealth'),
      keyword('断索递信', 'deathrattle', 'frontAlly', 'windfury')],
    [damage('顺索踢舷', 'onAttack', 'defender', 1), withKeywords(buff('单索闯哨', 'onAllyKill', 'self', 2, 0), 'stealth'),
      withKeywords(buff('乱羽遮锋', 'afterAttack', 'self', 2, 1, { limit: 2 }), 'windfury'),
      withKeywords(buff('收翼闪击', 'onAllyKill', 'allAllies', 2, 0, { race: 'PIRATE', limit: 2 }), 'cleave')],
  ],
  // 晶角护卫需要扛下实伤，整备员和修理员提供活过第一轮的生命值。
  QUILBOAR: [
    [buff('铺轨固舱', 'combatStart', 'adjacent', 0, 1), buff('支梁顶板', 'combatStart', 'frontAlly', 0, 3),
      buff('晶桥并肩', 'onDamage', 'adjacent', 1, 2, { limit: 2 }),
      buff('抬轨反撑', 'avenge', 'allAllies', 2, 2, { race: 'QUILBOAR', limit: 2 })],
    [buff('抵角迎击', 'onDamage', 'self', 1, 1), buff('踏堤固足', 'onDamage', 'self', 1, 2, { limit: 2 }),
      buff('压堤稳阵', 'onDamage', 'allAllies', 1, 1, { race: 'QUILBOAR', limit: 2 }),
      buff('立角留盾', 'deathrattle', 'allAllies', 0, 3, { race: 'QUILBOAR' })],
    [buff('扳手紧栓', 'combatStart', 'weakestAlly', 0, 2), buff('卸压回补', 'onDamage', 'weakestAlly', 1, 2),
      buff('双向卸压', 'onDamage', 'adjacent', 0, 3, { limit: 2 }),
      buff('回压补舱', 'onDamage', 'allAllies', 0, 3, { race: 'QUILBOAR', limit: 2 })],
    [buff('循线凿击', 'onDamage', 'self', 2, 0), damage('守舱破浪', 'onDamage', 'attacker', 2, 2),
      withKeywords(buff('凿开角盾', 'onDamage', 'self', 2, 2, { limit: 2 }), 'cleave'),
      withKeywords(damage('断线折锋', 'afterAttack', 'allEnemies', 2, 2), 'cleave')],
  ],
  // 灯魂把阵亡变成火力，复生与临时援军可以再积一次复仇。
  UNDEAD: [
    [summon('递出冷灯', 'deathrattle', 'UNDEAD', 1), buff('冷灯移火', 'onAllyDeath', 'self', 1, 0, { limit: 3 }),
      summon('留下冷焰', 'deathrattle', 'UNDEAD', 1, 2),
      withKeywords(buff('重灯接班', 'deathrattle', 'allAllies', 2, 0, { race: 'UNDEAD' }), 'reborn')],
    [withKeywords(buff('浮灯迎浪', 'deathrattle', 'frontAlly', 1, 0), 'reborn'),
      buff('提灯护身', 'onAllyDeath', 'self', 0, 2, { limit: 2 }),
      withKeywords(damage('举灯挡舷', 'deathrattle', 'weakestEnemy', 2), 'reborn'),
      withKeywords(summon('弃灯续守', 'deathrattle', 'UNDEAD', 2), 'reborn')],
    [buff('烛账入列', 'onAllyDeath', 'rearAlly', 1, 0, { limit: 2 }),
      buff('烛记交锋', 'avenge', 'allAllies', 1, 1, { race: 'UNDEAD', limit: 2 }),
      keyword('交班残烛', 'combatStart', 'frontAlly', 'reborn', { race: 'UNDEAD' }),
      buff('双抄夜账', 'avenge', 'allAllies', 3, 1, { race: 'UNDEAD', limit: 2 })],
    [buff('报雾低语', 'onSummon', 'self', 1, 0, { limit: 2 }), damage('循雾追魂', 'avenge', 'weakestEnemy', 3, 2),
      withKeywords(buff('没入雾标', 'onAllyDeath', 'self', 2, 1, { limit: 3 }), 'stealth'),
      withKeywords(damage('雾尽点灯', 'avenge', 'allEnemies', 2, 2), 'reborn')],
  ],
} satisfies Record<MinionRace, readonly [Grades, Grades, Grades, Grades]>

export const mixedCrewDesigns = [
  buff('借风横斧', 'onAllyKill', 'adjacent', 1, 0, { limit: 2 }),
  withKeywords(damage('煤铆承击', 'onShieldLost', 'randomEnemy', 2, 2), 'shield'),
  withKeywords(damage('测潮滑翔', 'combatStart', 'weakestEnemy', 2), 'stealth'),
  buff('冷光回调', 'avenge', 'adjacent', 2, 2, { limit: 2 }),
  withKeywords(buff('矿轨支舱', 'onShieldLost', 'adjacent', 1, 2, { limit: 2 }), 'shield'),
  buff('浮筒共载', 'onSummon', 'allAllies', 1, 1, { limit: 2 }),
  damage('涡响牵引', 'afterAttack', 'weakestEnemy', 1),
  summon('盘风接驳', 'deathrattle', 'PIRATE', 1),
  buff('盘龙架梁', 'combatStart', 'adjacent', 1, 2),
  withKeywords(buff('珠灯相传', 'deathrattle', 'weakestAlly', 2, 2), 'reborn'),
  withKeywords(keyword('山坞倒链', 'onSummon', 'self', 'shield', { limit: 2 }), 'shield'),
  withKeywords(buff('双栈绞击', 'onAttack', 'adjacent', 2, 2, { limit: 2 }), 'cleave'),
] satisfies readonly [...Grades, ...Grades, ...Grades]

export const commonCrewDesigns = [
  buff('收缆待发', 'combatStart', 'self', 0, 1),
  buff('临门回护', 'deathrattle', 'frontAlly', 0, 2),
  buff('复抄工单', 'onDamage', 'weakestAlly', 0, 2),
  buff('分货接力', 'afterAttack', 'rearAlly', 1, 1),
  damage('三渡号箭', 'combatStart', 'randomEnemy', 1),
  buff('连桩扎稳', 'onDamage', 'adjacent', 0, 2),
  summon('逆风短驳', 'deathrattle', 'NONE', 1),
  buff('早钟叫班', 'onSummon', 'self', 1, 1, { limit: 2 }),
  withKeywords(buff('背水扶栏', 'onShieldLost', 'adjacent', 0, 1), 'shield'),
  buff('抽样分装', 'onAllyKill', 'weakestAlly', 1, 2, { limit: 2 }),
  withKeywords(buff('山火传讯', 'afterAttack', 'rearAlly', 2, 0), 'stealth'),
  damage('换舵甩浪', 'onAttack', 'weakestEnemy', 2, 2),
  keyword('复层帆格', 'combatStart', 'adjacent', 'shield'),
  summon('连岛转乘', 'deathrattle', 'NONE', 1, 2),
  buff('接手浮仓', 'avenge', 'allAllies', 1, 1, { limit: 2 }),
  withKeywords(buff('白塔换岗', 'onShieldLost', 'adjacent', 1, 2, { limit: 2 }), 'shield'),
  keyword('沿岸淬钩', 'onAllyKill', 'weakestAlly', 'poisonous'),
  keyword('峡口抛救索', 'onAllyDeath', 'weakestAlly', 'shield', { limit: 2 }),
  withKeywords(buff('议港巡航', 'onAttack', 'frontAlly', 3, 3, { limit: 2 }), 'cleave'),
  withKeywords(summon('末班摆渡', 'deathrattle', 'NONE', 2, 2), 'reborn'),
] satisfies readonly [...Grades, ...Grades, ...Grades, ...Grades, ...Grades]

type SupportDesigns = {
  partners: readonly [CrewDesign, ...Grades, ...Grades]
  dispatch: readonly [CrewDesign, CrewDesign, ...Grades]
}


export const supportCrewDesigns = {
  BEAST: {
    partners: [
      buff('舷边追猎', 'onSummon', 'self', 2, 1, { limit: 2 }),
      summon('苔带扶肩', 'deathrattle', 'BEAST', 2, 2),
      withKeywords(damage('林哨报敌', 'onAllyKill', 'weakestEnemy', 2, 2), 'stealth'),
      buff('顺纹补板', 'onSummon', 'weakestAlly', 1, 2, { limit: 2 }),
      withKeywords(buff('猎径抄近', 'onAllyDeath', 'self', 2, 0, { limit: 2 }), 'cleave'),
      buff('侧背护包', 'deathrattle', 'allAllies', 1, 2, { race: 'BEAST' }),
      summon('抬哨领路', 'avenge', 'BEAST', 2),
      buff('并梁夜修', 'onSummon', 'adjacent', 1, 2, { limit: 2 }),
      buff('翻桥重猎', 'onAllyKill', 'allAllies', 2, 1, { race: 'BEAST', limit: 2 }),
    ],
    dispatch: [
      buff('短索追击', 'onAttack', 'self', 1, 0), buff('近岸背货', 'deathrattle', 'rearAlly', 0, 1),
      damage('松哨侧闪', 'combatStart', 'randomEnemy', 1), buff('穿峡插楔', 'onSummon', 'adjacent', 0, 2),
      withKeywords(buff('逆风合围', 'onAllyKill', 'self', 2, 1, { limit: 2 }), 'cleave'),
      buff('深航卸驮', 'deathrattle', 'allAllies', 2, 1, { race: 'BEAST' }),
    ],
  },
  DEMON: {
    partners: [
      damage('清账点火', 'onAllyDeath', 'randomEnemy', 2, 2),
      withKeywords(buff('踏火追索', 'avenge', 'self', 3, 2, { limit: 2 }), 'cleave'),
      summon('红契代付', 'deathrattle', 'DEMON', 2, 2),
      buff('烘帆强索', 'onAllyDeath', 'adjacent', 1, 1, { limit: 2 }),
      damage('燃契押注', 'avenge', 'allEnemies', 2, 2),
      buff('余火孤冲', 'onDamage', 'self', 2, 1, { limit: 3 }),
      withKeywords(damage('裂印余温', 'onShieldLost', 'allEnemies', 1, 2), 'shield'),
      buff('帆烬蔽舷', 'avenge', 'allAllies', 2, 1, { race: 'DEMON', limit: 2 }),
      summon('封账分焰', 'onAllyDeath', 'DEMON', 1),
    ],
    dispatch: [
      buff('短驳落签', 'deathrattle', 'frontAlly', 1, 0), damage('近岸踏火', 'onAttack', 'defender', 1),
      damage('转港封印', 'deathrattle', 'randomEnemy', 2), buff('峡风扇烬', 'avenge', 'adjacent', 2, 1, { limit: 2 }),
      damage('逆风留账', 'onAllyDeath', 'weakestEnemy', 2, 3), buff('深航烬踏', 'avenge', 'self', 4, 2, { limit: 2 }),
    ],
  },
  DRAGON: {
    partners: [
      damage('轻翼探路', 'combatStart', 'weakestEnemy', 2),
      withKeywords(keyword('双翼代挡', 'onShieldLost', 'rearAlly', 'shield'), 'shield'),
      buff('倒索扶舷', 'combatStart', 'allAllies', 0, 2, { race: 'DRAGON' }),
      withKeywords(damage('迎流坠翼', 'onAttack', 'defender', 1, 2), 'windfury'),
      keyword('云脊旗语', 'combatStart', 'randomAlly', 'shield', { race: 'DRAGON' }),
      withKeywords(buff('硬翼卸力', 'onShieldLost', 'adjacent', 1, 2, { limit: 2 }), 'shield'),
      buff('龙缆再整', 'combatStart', 'adjacent', 2, 2, { race: 'DRAGON' }),
      withKeywords(buff('俯冲断帆', 'onAllyKill', 'self', 2, 1, { limit: 2 }), 'cleave'),
      damage('云上夺风', 'combatStart', 'allEnemies', 2),
    ],
    dispatch: [
      damage('近地试翔', 'combatStart', 'randomEnemy', 1), buff('浅坡护翼', 'deathrattle', 'rearAlly', 0, 1),
      keyword('转港收索', 'combatStart', 'frontAlly', 'shield', { race: 'DRAGON' }),
      withKeywords(buff('穿峡贴壁', 'afterAttack', 'self', 1, 1, { limit: 2 }), 'windfury'),
      damage('逆风夺位', 'combatStart', 'weakestEnemy', 4),
      keyword('深空留翼', 'deathrattle', 'allAllies', 'shield', { race: 'DRAGON' }),
    ],
  },
  ELEMENTAL: {
    partners: [
      buff('共鸣托手', 'afterAttack', 'adjacent', 1, 1, { limit: 2 }),
      buff('攒露补给', 'onDamage', 'weakestAlly', 1, 3, { limit: 2 }),
      withKeywords(buff('补晶渡光', 'onShieldLost', 'allAllies', 0, 2, { race: 'ELEMENTAL' }), 'shield'),
      damage('收录回响', 'onAllyKill', 'weakestEnemy', 2, 2),
      buff('共拍增幅', 'combatStart', 'adjacent', 2, 2, { race: 'ELEMENTAL' }),
      keyword('凝露卸力', 'onDamage', 'self', 'shield', { limit: 2 }),
      buff('填隙护舱', 'onDamage', 'rearAlly', 1, 2, { limit: 2 }),
      buff('录下尾音', 'deathrattle', 'allAllies', 2, 2, { race: 'ELEMENTAL' }),
      buff('长音接力', 'afterAttack', 'weakestAlly', 1, 3, { limit: 2 }),
    ],
    dispatch: [
      buff('短音传调', 'combatStart', 'rearAlly', 1, 0), buff('露面挡浪', 'onDamage', 'self', 0, 1),
      keyword('近岸补晶', 'onDamage', 'weakestAlly', 'shield'), damage('峡音错拍', 'afterAttack', 'weakestEnemy', 2, 2),
      buff('余音托底', 'deathrattle', 'adjacent', 1, 3), buff('深露护队', 'onDamage', 'allAllies', 1, 2, { race: 'ELEMENTAL', limit: 2 }),
    ],
  },
  MECHANICAL: {
    partners: [
      buff('试铆扶梁', 'onSummon', 'allAllies', 0, 1, { race: 'MECHANICAL', limit: 2 }),
      summon('提链卸冲', 'deathrattle', 'MECHANICAL', 2, 2),
      withKeywords(keyword('摆臂接力', 'onSummon', 'self', 'shield', { limit: 3 }), 'shield'),
      buff('回汽预热', 'onSummon', 'allAllies', 1, 1, { race: 'MECHANICAL', limit: 2 }),
      keyword('倒铆复位', 'onSummon', 'weakestAlly', 'shield', { race: 'MECHANICAL', limit: 2 }),
      withKeywords(buff('卸链护肩', 'onShieldLost', 'adjacent', 2, 1, { limit: 2 }), 'shield'),
      withKeywords(damage('摆臂撞挡', 'onShieldLost', 'weakestEnemy', 3, 2), 'shield'),
      withKeywords(buff('蒸汽增幅', 'onShieldLost', 'allAllies', 2, 1, { race: 'MECHANICAL', limit: 2 }), 'shield'),
      summon('备板留舱', 'afterAttack', 'MECHANICAL', 1),
    ],
    dispatch: [
      buff('短驳随修', 'onSummon', 'self', 0, 1), withKeywords(buff('齿轮刹停', 'onShieldLost', 'self', 1, 0), 'shield'),
      withKeywords(damage('转港加甲', 'onShieldLost', 'weakestEnemy', 2), 'shield'), buff('穿峡送汽', 'onSummon', 'adjacent', 2, 0, { limit: 2 }),
      keyword('逆风紧板', 'onSummon', 'self', 'shield', { limit: 2 }),
      withKeywords(buff('深舱甩索', 'onShieldLost', 'allAllies', 2, 1, { race: 'MECHANICAL', limit: 2 }), 'shield'),
    ],
  },
  MURLOC: {
    partners: [
      buff('并壳撑舷', 'combatStart', 'allAllies', 0, 1, { race: 'MURLOC' }),
      withKeywords(damage('窥浪辨势', 'afterAttack', 'weakestEnemy', 2, 2), 'stealth'),
      buff('珠囊交接', 'deathrattle', 'allAllies', 1, 2, { race: 'MURLOC' }),
      buff('侧壳应声', 'afterAttack', 'adjacent', 2, 1, { race: 'MURLOC', limit: 2 }),
      summon('空筒引渡', 'deathrattle', 'MURLOC', 2, 2),
      withKeywords(buff('碎浪掠舷', 'onAllyKill', 'randomAlly', 1, 1, { race: 'MURLOC', limit: 2 }), 'poisonous'),
      keyword('珠库开匣', 'combatStart', 'weakestAlly', 'poisonous', { race: 'MURLOC' }),
      buff('合壳回传', 'onAllyKill', 'allAllies', 1, 1, { race: 'MURLOC', limit: 2 }),
      buff('沉筒护尾', 'avenge', 'allAllies', 1, 2, { race: 'MURLOC', limit: 2 }),
    ],
    dispatch: [
      buff('短驳扎筒', 'deathrattle', 'rearAlly', 0, 1), damage('踏浅探路', 'onAttack', 'defender', 1),
      buff('转港验珠', 'afterAttack', 'frontAlly', 1, 1), buff('穿峡碰壳', 'onAllyKill', 'adjacent', 1, 1, { limit: 2 }),
      withKeywords(buff('逆浪补筒', 'onAllyKill', 'weakestAlly', 0, 2), 'poisonous'),
      buff('深航合壳', 'deathrattle', 'allAllies', 2, 2, { race: 'MURLOC' }),
    ],
  },
  NAGA: {
    partners: [
      damage('举标先探', 'afterAttack', 'weakestEnemy', 2, 2),
      keyword('索结托力', 'combatStart', 'rearAlly', 'shield'),
      withKeywords(damage('涡臂接冲', 'onShieldLost', 'weakestEnemy', 3, 2), 'shield'),
      withKeywords(buff('反索卸劲', 'afterAttack', 'rearAlly', 2, 1, { limit: 2 }), 'windfury'),
      damage('横汐压阵', 'combatStart', 'allEnemies', 1),
      buff('绳桥补舷', 'onDamage', 'adjacent', 0, 3, { limit: 2 }),
      damage('涡心夹绳', 'onDamage', 'attacker', 2, 2),
      withKeywords(damage('长槽拽桨', 'onAttack', 'weakestEnemy', 2, 2), 'stealth'),
      keyword('潮尺交接', 'deathrattle', 'rearAlly', 'windfury'),
    ],
    dispatch: [
      damage('浅汐试力', 'afterAttack', 'weakestEnemy', 1), buff('近岸补索', 'onDamage', 'self', 0, 1),
      damage('回湾护渡', 'onDamage', 'attacker', 1, 2),
      withKeywords(buff('穿峡抽索', 'afterAttack', 'rearAlly', 1, 1, { limit: 2 }), 'windfury'),
      damage('逆流抑锋', 'onAttack', 'weakestEnemy', 3, 2), keyword('深潮补结', 'onAllyDeath', 'weakestAlly', 'shield', { limit: 2 }),
    ],
  },
  PIRATE: {
    partners: [
      withKeywords(buff('挂风掠哨', 'onAttack', 'adjacent', 1, 0, { limit: 2 }), 'windfury'),
      buff('货囊作盾', 'onAllyKill', 'frontAlly', 1, 2, { limit: 2 }),
      keyword('展翼滑开', 'afterAttack', 'rearAlly', 'shield'),
      withKeywords(buff('探索突刺', 'onAttack', 'self', 2, 0, { limit: 2 }), 'cleave'),
      buff('侧风割绳', 'onAttack', 'allAllies', 2, 0, { race: 'PIRATE', limit: 2 }),
      summon('落羽呼航', 'onAllyKill', 'PIRATE', 1),
      buff('交信留令', 'deathrattle', 'adjacent', 2, 1),
      withKeywords(damage('跳索踢盾', 'onAttack', 'defender', 2, 2), 'windfury'),
      buff('回风稳舷', 'onAllyKill', 'allAllies', 1, 1, { race: 'PIRATE', limit: 2 }),
    ],
    dispatch: [
      buff('短驳抢风', 'onAttack', 'self', 1, 0), buff('近岸理货', 'onAllyKill', 'rearAlly', 1, 0),
      buff('转港递翼', 'afterAttack', 'frontAlly', 2, 0),
      withKeywords(buff('穿峡荡索', 'onAttack', 'self', 1, 0, { limit: 2 }), 'windfury'),
      withKeywords(buff('借逆风收翼', 'afterAttack', 'adjacent', 2, 1, { limit: 2 }), 'stealth'),
      buff('深航护货', 'onAttack', 'allAllies', 2, 1, { race: 'PIRATE', limit: 2 }),
    ],
  },
  QUILBOAR: {
    partners: [
      buff('加轨托底', 'combatStart', 'frontAlly', 0, 3),
      buff('顶晶迎浪', 'onDamage', 'allAllies', 0, 2, { race: 'QUILBOAR', limit: 2 }),
      buff('松阀回压', 'onDamage', 'weakestAlly', 1, 3, { limit: 2 }),
      withKeywords(buff('拔角断舷', 'onDamage', 'self', 2, 1, { limit: 2 }), 'cleave'),
      buff('横梁跨舱', 'combatStart', 'adjacent', 1, 3, { race: 'QUILBOAR' }),
      buff('角盾移位', 'onDamage', 'adjacent', 1, 2, { limit: 2 }),
      buff('回旋压舱', 'onDamage', 'rearAlly', 1, 3, { limit: 2 }),
      damage('踏轨折盾', 'onDamage', 'attacker', 3, 2),
      buff('桥骨垫底', 'deathrattle', 'allAllies', 1, 3, { race: 'QUILBOAR' }),
    ],
    dispatch: [
      buff('短轨立撑', 'combatStart', 'frontAlly', 0, 1), buff('近岸按盾', 'onDamage', 'self', 0, 1),
      buff('转港试压', 'onDamage', 'weakestAlly', 0, 2), damage('穿峡同轴', 'onDamage', 'attacker', 2, 2),
      buff('逆流固舱', 'combatStart', 'adjacent', 0, 3), buff('深航压盾', 'onDamage', 'allAllies', 1, 2, { race: 'QUILBOAR', limit: 2 }),
    ],
  },
  UNDEAD: {
    partners: [
      summon('冷焰托运', 'deathrattle', 'UNDEAD', 1, 2),
      withKeywords(buff('浮灯拦浪', 'deathrattle', 'allAllies', 1, 0, { race: 'UNDEAD' }), 'reborn'),
      buff('拨烛催更', 'avenge', 'allAllies', 2, 1, { race: 'UNDEAD', limit: 2 }),
      withKeywords(damage('拨雾失准', 'avenge', 'weakestEnemy', 2, 2), 'stealth'),
      withKeywords(summon('寒灯留舱', 'deathrattle', 'UNDEAD', 2), 'reborn'),
      withKeywords(buff('双灯挡舷', 'onAllyDeath', 'self', 2, 1, { limit: 2 }), 'reborn'),
      keyword('烛引同伴', 'combatStart', 'adjacent', 'reborn', { race: 'UNDEAD' }),
      withKeywords(buff('伏雾穿舷', 'onSummon', 'allAllies', 1, 0, { race: 'UNDEAD', limit: 3 }), 'stealth'),
      buff('留灯续航', 'onAllyDeath', 'adjacent', 2, 1, { limit: 3 }),
    ],
    dispatch: [
      buff('短驳递灯', 'deathrattle', 'frontAlly', 1, 0), withKeywords(buff('近岸守灯', 'onDamage', 'self', 1, 0), 'reborn'),
      buff('转港抄烛', 'onAllyDeath', 'rearAlly', 1, 0, { limit: 2 }),
      damage('穿峡循标', 'avenge', 'weakestEnemy', 2, 2), withKeywords(buff('逆风传冷焰', 'deathrattle', 'adjacent', 1, 2), 'reborn'),
      withKeywords(buff('深航续浮灯', 'avenge', 'allAllies', 2, 1, { race: 'UNDEAD', limit: 2 }), 'reborn'),
    ],
  },
} satisfies Record<MinionRace, SupportDesigns>

export const commonSupportDesigns = {
  partners: [
    summon('外湾接驳', 'deathrattle', 'NONE', 2, 2),
    buff('载水修舷', 'onSummon', 'weakestAlly', 1, 2, { limit: 2 }),
  ],
  dispatch: [
    buff('回收浮索', 'deathrattle', 'rearAlly', 0, 1), damage('换班鸣笛', 'deathrattle', 'randomEnemy', 1),
    buff('校准斜桅', 'combatStart', 'adjacent', 0, 2), keyword('露台覆板', 'onDamage', 'weakestAlly', 'shield'),
    withKeywords(buff('引灯探航', 'afterAttack', 'frontAlly', 3, 1, { limit: 2 }), 'stealth'),
  ],
} satisfies {
  partners: readonly [CrewDesign, CrewDesign]
  dispatch: readonly [CrewDesign, ...Grades]
}
