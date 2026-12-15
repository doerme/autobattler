import { captainBattleSkills, isCaptainBattleSkillId } from './captain-battle-skills.ts'
import { CONTENT_VERSION, parseContent } from './catalog.ts'
import crewVoices from './crew-voices.json' with { type: 'json' }
import type { ContentCatalog, CrewRole, MinionRace, VoyageAction } from './index.ts'
import {
  commonCrewDesigns, commonSupportDesigns, mixedCrewDesigns, portCrewDesigns, supportCrewDesigns,
} from './voyage-crew-skills.ts'
import type { CrewDesign } from './voyage-crew-skills.ts'

type Port = {
  name: string
  crews: readonly [string, string, string, string]
  roles: readonly [CrewRole, CrewRole, CrewRole, CrewRole]
  family: string
}

const ports = {
  BEAST: { name: '拂树湾', crews: ['索桥猎手', '苔垫驮手', '松脂斥候', '栈道木匠'], roles: ['striker', 'carrier', 'lookout', 'repair'], family: '栎' },
  DEMON: { name: '赭岩渡', crews: ['燃签账房', '炭步打手', '契印看守', '烬幕帆工'], roles: ['purser', 'striker', 'guard', 'rigger'], family: '缇' },
  DRAGON: { name: '双翼坡', crews: ['云脊引航员', '侧翼替班', '龙纹缆工', '上升气流测绘师'], roles: ['lookout', 'guard', 'rigger', 'striker'], family: '岫' },
  ELEMENTAL: { name: '回响坞', crews: ['共振调律员', '露滴采运工', '晶砾补缝师', '余波记账员'], roles: ['rigger', 'carrier', 'repair', 'purser'], family: '泠' },
  MECHANICAL: { name: '铆灯城', crews: ['铆钉维护工', '齿链装卸工', '摆臂护船员', '校准司炉'], roles: ['repair', 'carrier', 'guard', 'rigger'], family: '钟' },
  MURLOC: { name: '浅沙埠', crews: ['浮筒搬运工', '碎浪瞭望员', '珍珠库管', '贝壳联络官'], roles: ['carrier', 'lookout', 'purser', 'rigger'], family: '蒲' },
  NAGA: { name: '沉弦湾', crews: ['测汐员', '绳结修补师', '涡流护船员', '深槽索手'], roles: ['lookout', 'repair', 'guard', 'striker'], family: '渚' },
  PIRATE: { name: '盘风台', crews: ['风筝领航员', '落羽货商', '空渡信使', '绷索前哨'], roles: ['lookout', 'purser', 'carrier', 'striker'], family: '翎' },
  QUILBOAR: { name: '赤晶关', crews: ['晶轨架桥工', '角堤守卫', '压力扳手工', '凿线破浪手'], roles: ['rigger', 'guard', 'repair', 'striker'], family: '砾' },
  UNDEAD: { name: '长灯岸', crews: ['冷灯接力员', '浮灯看守', '烛账交接员', '雾标巡视员'], roles: ['carrier', 'guard', 'purser', 'lookout'], family: '烛' },
} as const satisfies Record<MinionRace, Port>

const races = Object.keys(ports) as MinionRace[]
const characters: Readonly<Record<string, { name: string }>> = crewVoices
const roles: readonly CrewRole[] = ['carrier', 'guard', 'repair', 'lookout', 'striker', 'rigger', 'purser']
type Unit = ContentCatalog['recruits'][number]
type Tactic = ContentCatalog['spells'][number]
type Contract = ContentCatalog['quests'][number]
type Hero = ContentCatalog['heroes'][number]

function idFor(race: MinionRace | 'NONE'): string {
  return race === 'NONE' ? 'common' : race.toLowerCase()
}

function roleText(role: CrewRole, strength: number): string {
  switch (role) {
    case 'carrier': return '返航时若存活，可多交付 ' + strength + ' 箱货物。'
    case 'guard': return '自带掩护。'
    case 'repair': return '返航时若存活，修复 ' + strength + ' 点船况。'
    case 'lookout': return '双方开战人数相同时，为己方提供 ' + strength + ' 点先航值。'
    case 'striker': return '本场首次主动攻击额外造成 ' + strength + ' 点伤害。'
    case 'rigger': return '开战时使相邻舱位的队员本场攻击提高 ' + strength + '。'
    case 'purser': return '返航时若存活，下轮追加 ' + strength + ' 点补给。'
  }
}

function crew(id: string, assignment: string, race: Unit['race'], role: CrewRole, tier: number, variant: number,
  { skill, keywords = [] }: CrewDesign, pool: 'recruit' | 'partner' | 'dispatch' = 'recruit'): Unit {
  const strength = 1 + Math.floor((tier - 1 + variant % 2) / 3)
  // Partners are earned through contracts. Dispatch can also enter combat as reinforcements.
  const bodyBonus = Number(pool === 'partner') - Number(pool === 'dispatch')
  const hitsMultiple = keywords.includes('windfury') || keywords.includes('cleave')
  const resistsOneHit = keywords.includes('shield') || keywords.includes('reborn')
  const poisonous = keywords.includes('poisonous')
  const durable = role === 'guard' || role === 'carrier' || role === 'repair'
  const attack = tier + Math.floor((tier - 1) / 2) + variant % 2 + Number(role === 'striker') + bodyBonus
    - Number(hitsMultiple) - 2 * Number(poisonous)
  const health = 2 + tier + Math.floor(tier / 2) + Number(variant % 3 === 2) + Number(durable) + bodyBonus
    - Number(resistsOneHit) - (poisonous ? 1 + Math.ceil(tier / 2) : 0)
  const character = characters[id]
  return {
    id, name: character?.name ?? assignment, ...(character && { assignment }),
    race, tier, voyage: { role, strength }, text: roleText(role, strength),
    attack: Math.max(1, attack), health: Math.max(1, health), skill,
    ...(role === 'guard' ? { keywords: ['taunt', ...keywords] } : keywords.length ? { keywords } : {}),
  }
}

function actionText(action: VoyageAction): string {
  switch (action.kind) {
    case 'cargo': return '向本轮货舱装入 ' + action.amount + ' 箱货物。'
    case 'repair': return '恢复 ' + action.amount + ' 点船况。'
    case 'attack': return '使一名已上场队员的攻击永久提高 ' + action.amount + '。'
    case 'health': return '使一名已上场队员的生命值永久提高 ' + action.amount + '。'
    case 'supply': return '立即获得 ' + action.amount + ' 点补给。'
    case 'dispatch': return '按当前航程，从指定港口调一名临时队员入待命区。'
    case 'equip': return action.unitId === 'harbor-gear-keel' ? '给一名已上场队员安装护甲，使其生命值永久提高 4。'
      : '给一名已上场队员装上探照灯，使其攻击永久提高 3。'
  }
}

function tactic(id: string, name: string, race: Tactic['race'], tier: number, action: VoyageAction): Tactic {
  return { id, name, race, tier, action, text: actionText(action) }
}

const crewGrades = [
  { suffix: '值班', tiers: [1, 1, 1, 1] },
  { suffix: '见习领班', tiers: [2, 2, 2, 3] },
  { suffix: '离港领班', tiers: [3, 3, 4, 4] },
  { suffix: '远航领班', tiers: [4, 5, 5, 6] },
] as const
const mixedRaces: readonly (readonly [MinionRace, MinionRace])[] = [
  ['BEAST', 'PIRATE'], ['DEMON', 'MECHANICAL'], ['DRAGON', 'NAGA'], ['ELEMENTAL', 'UNDEAD'],
  ['MECHANICAL', 'QUILBOAR'], ['MURLOC', 'BEAST'], ['NAGA', 'ELEMENTAL'], ['PIRATE', 'DEMON'],
  ['QUILBOAR', 'DRAGON'], ['UNDEAD', 'MURLOC'], ['BEAST', 'MECHANICAL'], ['QUILBOAR', 'PIRATE'],
]
const mixedNames = [
  '借风伐木队', '煤约修理班', '测潮飞行组', '冷光调音师', '矿轨调度员', '林岸浮筒手',
  '涡响接驳员', '盘风赊料员', '盘龙架桥工', '灯塔采珠队', '山坞装卸组', '双栈绞盘手',
]
const commonCrews = [
  '夜缆见习生', '雾桥守门人', '船渠抄表员', '深仓点货员', '三渡哨手', '巡桩巡检员',
  '逆风车夫', '早钟领班', '水线司事', '东栈验货人', '山火传信员', '换舵领航手',
  '帆格裁缝', '连岛中转使', '浮仓护送员', '白塔调度员', '沿海经纪人', '峡口救援队',
  '议港巡航员', '末班点灯人',
]
const commonTiers = [1, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 4, 4, 4, 5, 5, 5, 6, 6]
const captainJobs = [
  '装卸会长', '船坞领事', '前哨都督', '收帆署长', '分仓经理', '运务教官', '护线监事', '巡泊队长', '雾图测绘官',
]
const givenNames = ['荻', '杉', '桐', '苇', '芦', '澜', '川', '岭', '霁', '蓼', '松', '荷', '汀', '枫', '舟', '桥', '岚']

function captain(id: string, name: string, health: number): Hero {
  if (!isCaptainBattleSkillId(id)) throw new Error('Missing captain battle skill for ' + id)
  const { race, passive, cost, target, name: powerName, description } = captainBattleSkills[id]
  return {
    id, name, race, health, armor: 0, kind: passive ? 'passive' : 'active', buddyId: id + '-partner',
    powerId: id + '-skill', powerName, description, cost, target, voyage: { kind: 'battle', skill: id },
  }
}

const deliveryRoutes: readonly [string, MinionRace, MinionRace, number, number][] = [
  ['浅沙陶罐', 'MURLOC', 'MECHANICAL', 2, 3],
  ['拂树药箱', 'BEAST', 'ELEMENTAL', 2, 3],
  ['赤晶桥材', 'QUILBOAR', 'DRAGON', 3, 4],
  ['冷灯补给', 'UNDEAD', 'MURLOC', 3, 4],
  ['回响钟锤', 'ELEMENTAL', 'MECHANICAL', 4, 5],
  ['双翼坡风帆', 'DRAGON', 'PIRATE', 4, 5],
  ['沉弦湾压舱石', 'NAGA', 'DEMON', 5, 6],
]
const escortRoutes: readonly [string, MinionRace, MinionRace, number, number][] = [
  ['赭岩渡回程', 'DEMON', 'QUILBOAR', 1, 3],
  ['盘风台换班', 'PIRATE', 'BEAST', 1, 3],
  ['长灯岸护灯', 'UNDEAD', 'ELEMENTAL', 1, 4],
  ['铆灯城送信', 'MECHANICAL', 'NAGA', 2, 5],
  ['赤晶关守舱', 'QUILBOAR', 'DEMON', 2, 5],
  ['双翼坡救援', 'DRAGON', 'PIRATE', 2, 6],
  ['沉弦湾夜渡', 'NAGA', 'UNDEAD', 2, 6],
]

function makeContract(kind: Contract['kind'], route: typeof deliveryRoutes[number], index: number): Contract {
  const [name, first, second, goal, points] = route
  const text = kind === 'delivery' ? '结算时交付至少 ' + goal + ' 箱货物。'
    : '让第 6、7 号舱位中至少 ' + goal + ' 名队员活着返航。'
  return { id: 'harbor-contract-' + kind + '-' + (index + 1), name, kind, goal, points, text, races: [first, second] }
}

export function createVoyageCatalog(): ContentCatalog {
  const recruits: Unit[] = []
  const buddies: Unit[] = []
  const heroes: Hero[] = []
  const tokens: Unit[] = []
  const spells: Tactic[] = []
  const rewards: ContentCatalog['rewards'] = []
  for (const [portIndex, race] of races.entries()) {
    const port = ports[race]
    const designs = portCrewDesigns[race]
    const support = supportCrewDesigns[race]
    const prefix = idFor(race)
    for (const [grade, { suffix, tiers }] of crewGrades.entries()) {
      port.crews.forEach((name, job) => {
        recruits.push(crew('harbor-crew-' + prefix + '-' + (grade * 4 + job + 1),
          name + '·' + suffix, race, port.roles[job], tiers[job], grade + job, designs[job][grade]))
      })
    }
    for (const [job, occupation] of captainJobs.entries()) {
      const id = 'harbor-captain-' + prefix + '-' + (job + 1)
      heroes.push(captain(id, occupation + '·' + port.family + givenNames[(portIndex + job) % givenNames.length], 12 + job % 2))
      const crewJob = job % 4
      const partner = crew(id + '-partner', port.crews[crewJob] + '·随船支援', race, port.roles[crewJob], 3 + job % 3, job,
        support.partners[job], 'partner')
      buddies.push({ ...partner, buddy: true })
    }
    for (let rank = 1; rank <= 6; rank += 1) {
      const job = (rank - 1) % 4
      tokens.push(crew('harbor-dispatch-' + prefix + '-' + rank,
        port.name + port.crews[job] + '·' + ['短驳', '近岸', '转港', '穿峡', '逆风', '深航'][rank - 1], race,
        port.roles[job], rank, rank + portIndex, support.dispatch[rank - 1], 'dispatch'))
    }
    const tactics = [
      ['临时堆场', { kind: 'cargo', amount: 2 }, 1],
      ['舱缝封蜡', { kind: 'repair', amount: 3 }, 1],
      ['船坞借料', { kind: 'supply', amount: 2 }, 2],
      ['接班便笺', { kind: 'dispatch', race }, 2],
      ['索道训练', { kind: 'attack', amount: 2 }, 3],
      ['浸油紧固', { kind: 'health', amount: 3 }, 3],
      ['双桅转运', { kind: 'cargo', amount: 4 }, 4],
      ['外港支援信', { kind: 'dispatch', race: races[(portIndex + 3) % races.length] }, 5],
      ['大修调拨', { kind: 'repair', amount: 6 }, 6],
    ] as const
    tactics.forEach(([name, action, tier], i) => spells.push(tactic('harbor-tactic-' + prefix + '-' + (i + 1),
      port.name + '·' + name, race, tier, action)))
  }
  commonCrews.forEach((name, i) => recruits.push(crew('harbor-crew-common-' + (i + 1),
    name, 'NONE', roles[i % roles.length], commonTiers[i], i, commonCrewDesigns[i])))
  mixedRaces.forEach(([first, second], i) => recruits.push({
    ...crew('harbor-crew-mixed-' + (i + 1), mixedNames[i], first, roles[i % roles.length], 1 + i % 6, i, mixedCrewDesigns[i]),
    races: [first, second],
  }))
  for (const [i, name] of ['巡港调度·苓舟', '浮仓领航·辛桥'].entries()) {
    const id = 'harbor-captain-common-' + (i + 1)
    heroes.push(captain(id, name, 12))
    const partner = crew(id + '-partner', i ? '浮仓修理手' : '巡港转运手', 'NONE', i ? 'repair' : 'carrier', 4, i,
      commonSupportDesigns.partners[i], 'partner')
    buddies.push({ ...partner, buddy: true })
  }
  for (const [i, name] of ['内湾打捞员', '航标换班手', '斜桅量尺工', '露台补缝工', '远岬灯塔手'].entries()) {
    tokens.push(crew('harbor-dispatch-common-' + (i + 1), name, 'NONE', roles[i], i + 1, i,
      commonSupportDesigns.dispatch[i], 'dispatch'))
  }
  const gear = [
    { id: 'harbor-gear-keel', name: '复层护板', attack: 3, voyage: { role: 'guard', strength: 1 } },
    { id: 'harbor-gear-lamp', name: '长束探照灯', attack: 5, voyage: { role: 'lookout', strength: 2 } },
  ] as const
  gear.forEach(({ id, name, attack, voyage }, i) => {
    tokens.push({
      id, name, race: 'NONE', tier: 3, attack, health: 6, voyage,
      text: actionText({ kind: 'equip', unitId: id }), attachment: true,
    })
    spells.push(tactic('harbor-tactic-gear-' + (i + 1), '安装' + name, 'NONE', 3, { kind: 'equip', unitId: id }))
  })
  const commonTactics = [
    ['调回值班组', { kind: 'dispatch', race: 'NONE' }, 1],
    ['夜航加餐', { kind: 'supply', amount: 2 }, 2],
    ['临时接驳', { kind: 'cargo', amount: 3 }, 2],
    ['港务援修', { kind: 'repair', amount: 5 }, 4],
    ['轮训结业', { kind: 'attack', amount: 4 }, 5],
  ] as const
  commonTactics.forEach(([name, action, tier], i) => spells.push(tactic('harbor-tactic-common-' + (i + 1), name, 'NONE', tier, action)))
  const rewardLabels = ['沿岸', '槽湾', '船渠', '深水', '夜渡', '回潮', '外海', '会港']
  for (const [i, label] of rewardLabels.entries()) {
    const tier = 1 + Math.floor(i * 6 / rewardLabels.length)
    const port = races[(i * 3) % races.length]
    const records = [
      ['delivery', label + '补给票', { kind: 'supply', amount: 1 + Math.floor(i / 4) }],
      ['delivery', label + '转运人手', { kind: 'dispatch', race: port }],
      ['escort', label + '维修券', { kind: 'repair', amount: 2 + Math.floor(i / 2) }],
      ['escort', label + '调班令', { kind: 'dispatch', race: races[(i * 3 + 1) % races.length] }],
    ] as const
    records.forEach(([contractKind, name, action], j) => rewards.push({
      id: 'harbor-reward-' + (i * 4 + j + 1), name, contractKind, tier, action, text: actionText(action),
    }))
  }
  return parseContent({
    version: CONTENT_VERSION, recruits, heroes, buddies, tokens, spells, rewards,
    quests: [...deliveryRoutes.map((route, i) => makeContract('delivery', route, i)),
      ...escortRoutes.map((route, i) => makeContract('escort', route, i))],
  })
}
