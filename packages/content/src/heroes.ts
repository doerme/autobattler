import type { MinionRace } from '@autobattler/protocol'

type HeroDefinition = {
  id: string
  name: string
  description: string
  powerRaces?: readonly MinionRace[]
} & ({ kind: 'passive' } | { kind: 'active'; cost: number; target: 'none' | 'board' | 'shop' | 'owned' })

export const heroRoster = [
  { id: 'forgeForeman', name: '锻炉监工', kind: 'active', cost: 1, target: 'board', powerRaces: ['MECHANICAL'], description: '使一名已上阵的机械获得 +2/+1。' },
  { id: 'mossTracker', name: '苔径猎手', kind: 'active', cost: 1, target: 'board', powerRaces: ['BEAST'], description: '使一名已上阵的野兽获得 +1/+2，其相邻野兽各获得 +1 生命。' },
  { id: 'shoalDispatcher', name: '浅湾调度官', kind: 'active', cost: 1, target: 'board', powerRaces: ['MURLOC'], description: '使一名已上阵的鱼人获得 +1/+1，其相邻鱼人各获得 +1 攻击。' },
  { id: 'ashBinder', name: '灰契法师', kind: 'active', cost: 1, target: 'board', powerRaces: ['DEMON'], description: '使一名已上阵的恶魔获得 +3 攻击。若它是最右侧已上阵随从，再获得 +1 生命。' },
  { id: 'starSmith', name: '星轨铸师', kind: 'active', cost: 1, target: 'shop', description: '使一名与酒馆同阶的在售随从获得 +2/+2。' },
  { id: 'towerGuard', name: '白塔卫士', kind: 'active', cost: 1, target: 'board', description: '使一名无嘲讽的已上阵随从获得嘲讽和 +2 生命。' },
  { id: 'shieldWeaver', name: '织盾师', kind: 'active', cost: 2, target: 'board', description: '使一名二阶及以下、无圣盾的已上阵随从获得圣盾。' },
  { id: 'warehouseBroker', name: '货栈经纪', kind: 'active', cost: 2, target: 'shop', description: '买入一名指定的一阶在售随从，使其在三连结算前获得 +1 生命。' },
  { id: 'fogGuide', name: '雾路向导', kind: 'active', cost: 1, target: 'none', description: '刷新酒馆，使新商店最左侧的随从获得 +1/+2。' },
  { id: 'copperAppraiser', name: '铜秤估价师', kind: 'active', cost: 0, target: 'owned', description: '出售一名指定的己方随从并多得 1 金币。' },
  { id: 'alleyKeeper', name: '三巷掌柜', kind: 'active', cost: 1, target: 'none', description: '当前升阶费用至少为 2 金币时，将其降低 2 金币。' },
  { id: 'wellProspector', name: '旧井寻宝人', kind: 'active', cost: 2, target: 'none', description: '从共享池随机获得一名与酒馆同阶且可接收的随从。' },
  { id: 'stoneMayor', name: '岩门镇长', kind: 'passive', description: '初始生命增加 6 点。' },
  { id: 'emberAccountant', name: '余烬会计', kind: 'passive', description: '招募结束时若至少剩 2 金币，下回合多得 1 金币。' },
  { id: 'bellOverseer', name: '钟楼工头', kind: 'passive', description: '升阶后，使当前在售的随从各获得 +2 生命。' },
  { id: 'greenApprentice', name: '绿炉学徒', kind: 'passive', description: '每买到第 4 名随从，使其在三连结算前获得 +2/+1。' },
  { id: 'granaryClerk', name: '粮仓主计', kind: 'passive', description: '每回合第 2 次成功出售时多得 1 金币。' },
  { id: 'frostPainter', name: '霜画匠', kind: 'passive', description: '招募开始时，使上一回合冻结保留的最左侧随从获得 +2/+1。' },
  { id: 'rampartWarden', name: '筑垒官', kind: 'passive', description: '招募结束时，若场上至少有两名嘲讽随从，使最左侧嘲讽随从获得 +2 生命。' },
  { id: 'dragonScribe', name: '龙迹抄录员', kind: 'passive', powerRaces: ['DRAGON'], description: '每回合买到的第一条龙在三连结算前获得 +1/+2。' },
  { id: 'duskTamer', name: '薄暮驯灵人', kind: 'passive', description: '招募结束时，若场上至少有 3 个非中立种族，使最左和最右侧随从各获得 +1/+1。' },
  { id: 'sparkSalvager', name: '拾火匠', kind: 'passive', description: '上回合打平或战败，下个招募回合多得 1 金币。' },
  { id: 'twinRingSmith', name: '双环铸师', kind: 'passive', description: '每次三连产生的金色随从获得 +1/+2。' },
  { id: 'rainMerchant', name: '雨塔巡商', kind: 'passive', description: '每回合首次在酒馆有空位时执行普通刷新，返还 1 金币。' },
] as const satisfies readonly HeroDefinition[]

export type HeroId = (typeof heroRoster)[number]['id']
export const heroes = Object.fromEntries(heroRoster.map(hero => [hero.id, hero])) as Readonly<Record<HeroId, (typeof heroRoster)[number]>>
