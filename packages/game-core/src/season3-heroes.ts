import { hasRace, heroAvailable, season3BuddyDiscovery, heroes, undeadCreationOptions, units, unitRaces, unitTier } from '@autobattler/content'
import type { MinionRace, UnitDefinition } from '@autobattler/content'
import type { HeroPowerView, Keyword, RecruitChoice, ShopOffer, UnitEffect, UnitView } from '@autobattler/protocol'
import { combatOpponent, recruitsFor } from './index.ts'
import type { MatchState } from './index.ts'
import type { CombatSideResult } from './combat.ts'
import { auraStats } from './effects.ts'
import { nextInt } from './random.ts'
import type { OwnedUnit, Player } from './recruit.ts'
import { hasBattlecry } from './season3-recruit.ts'

type ChoiceAction = 'keep' | 'replace' | 'power' | 'flight' | 'aim' | 'element' | 'guess' | 'wager' | 'faelin' | 'creationBase' | 'creationExtra'
interface HeroChoice {
  prompt: RecruitChoice
  action: ChoiceAction
  reserved?: string[]
  targetId?: string
  remainingTiers?: number[]
  correct?: string
  golden?: boolean
  warband?: UnitView[]
}

export interface SeasonHeroProgress {
  usesThisTurn?: number
  totalUses?: number
  bought?: number
  acquisitions?: string[]
  sold?: number
  played?: number
  refreshed?: number
  spent?: number
  bonusGold?: number
  bonusAttack?: number
  lastPowerRound?: number
  savedPower?: string
  pending?: HeroChoice
  targetId?: string
  wagerSeat?: number
  rotationRace?: MinionRace
  flight?: { id: string; arrives: number }
  lastFlight?: string
  dormant?: { until: number; offer: ShopOffer }[]
  faelin?: { tier: number; unitId: string }[]
  killCount?: number
  deaths?: number
  pirateDiscount?: number
  firstSpellcraftRound?: number
  sales?: number
  playCount?: number
  questLevel?: number
  cookieTypes?: MinionRace[]
  cookieCount?: number
  tickets?: number
  combatOption?: string
  creationBase?: string
  dig?: number
  eliminatedBoards?: UnitView[][]
}

export interface SeasonHeroOps {
  gain(unitId: string, options?: { copies?: number; golden?: boolean; offer?: ShopOffer; exact?: UnitView }): OwnedUnit | undefined
  discovered(unit: OwnedUnit): void
  canGain(unitId?: string, golden?: boolean): boolean
  buff(unit: OwnedUnit, attack: number, health: number, keywords?: Keyword[]): void
  temporary(unit: OwnedUnit, attack: number, health: number, keywords?: Keyword[]): void
  makeGolden(unit: OwnedUnit): void
  take(unit: OwnedUnit): void
  addSpell(spellId: string): void
  offerPrize(tier: number): void
  offerQuest(): void
  refresh(higher?: readonly string[]): void
  consume(unit: OwnedUnit): boolean
  hurt(amount: number): void
  buyOffer(offer: ShopOffer, extraAttack?: number, extraHealth?: number, setStats?: number): boolean
  addOffer(unitId: string, slot?: number, bonus?: Partial<ShopOffer>, fromPool?: boolean, copies?: number): ShopOffer | undefined
  releaseOffer(offer: ShopOffer): void
  offerCopies(offer: ShopOffer): number
  offerStats(offer: ShopOffer): { attack: number; health: number; keywords: Keyword[] }
  replace(target: OwnedUnit | ShopOffer, unitId: string): void
  swapOffer(unit: OwnedUnit, offer: ShopOffer, bonus: number): void
  closePortal(purchased: OwnedUnit): OwnedUnit[]
  triggerBattlecry(unit: OwnedUnit): void
  attachDeathrattle(unit: OwnedUnit, unitId: string): void
  createUndead(primary: string, secondary: string): boolean
  specialPower?(id: string): boolean
  canUseSpecialPower?(id: string): boolean
}

export const heroProgress = (player: Player): SeasonHeroProgress => player.seasonHero ??= {}
const heroId = (player: Player) => player.seasonHero?.savedPower ?? player.heroId
const skill = (player: Player) => heroes[heroId(player) ?? '']
const board = (player: Player) => player.board.filter(unit => unit !== null)
const owned = (player: Player) => [...board(player), ...player.bench]
const offers = (player: Player) => player.shop.filter(offer => offer !== null)
const isRace = (unit: { unitId: string }, race: MinionRace) => hasRace(units[unit.unitId], race)
const heroName = (id: string | undefined) => id && heroes[id]?.name
const coin = 'TB_BaconShop_HP_008a'
const banana = 'EX1_014t'
const bigBanana = 'BGS_Treasures_000'

function randomChoice<T>(state: MatchState, values: readonly T[]): T | undefined {
  if (!values.length) return undefined
  const [index, next] = nextInt(state.random, values.length)
  state.random = next
  return values[index]
}

function sample<T>(state: MatchState, values: readonly T[], count: number): T[] {
  const remaining = [...values]
  const result: T[] = []
  while (remaining.length && result.length < count) {
    const selected = randomChoice(state, remaining)!
    remaining.splice(remaining.indexOf(selected), 1)
    result.push(selected)
  }
  return result
}

function heroEffect(player: Player, targets: UnitEffect['targets'] = []) {
  if (!player.heroId || !player.effects) return
  player.effects.events.push({
    sourceId: `hero-${player.seat}`, heroId: player.heroId, unitId: player.heroId, golden: false,
    trigger: 'heroPower', outcome: targets.length ? 'buff' : 'action', targets,
  })
}

function buff(player: Player, ops: SeasonHeroOps, target: OwnedUnit, attack: number, health: number, keywords?: Keyword[]) {
  ops.buff(target, attack, health, keywords)
  heroEffect(player, [{ id: target.id, ...(attack > 0 && { attackGain: attack }), ...(health > 0 && { healthGain: health }), keywords }])
}

function buffOffer(offer: ShopOffer, attack: number, health: number) {
  if (attack) offer.attackBonus = (offer.attackBonus ?? 0) + attack
  if (health) offer.healthBonus = (offer.healthBonus ?? 0) + health
}

const stock = (state: MatchState, filter: (unit: UnitDefinition) => boolean) =>
  recruitsFor(state).filter(unit => state.pool[unit.id] > 0 && filter(unit))

function exactTier(state: MatchState, tier: number) {
  return stock(state, unit => unit.tier === tier)
}

function randomGain(state: MatchState, ops: SeasonHeroOps, candidates: readonly UnitDefinition[]) {
  const selected = randomChoice(state, candidates.filter(unit => ops.canGain(unit.id)))
  if (!selected) return undefined
  const copies = Number(state.pool[selected.id] > 0)
  const result = ops.gain(selected.id, { copies })
  if (result && copies) state.pool[selected.id] -= 1
  return result
}

function discover(state: MatchState, player: Player, candidates: readonly UnitDefinition[], action: ChoiceAction,
  settings: Omit<HeroChoice, 'prompt' | 'action' | 'reserved'> & { title?: string; count?: number; reserve?: boolean } = {}) {
  if (!candidates.length || player.seasonHero?.pending) return false
  const { title, reserve, count = 3, ...rest } = settings
  const options = sample(state, [...new Map(candidates.map(unit => [unit.id, unit])).values()], count)
  const reserved = reserve ? options.filter(unit => state.pool[unit.id] > 0).map(unit => unit.id) : []
  for (const unitId of reserved) state.pool[unitId] -= 1
  heroProgress(player).pending = {
    action, ...rest, reserved,
    prompt: { kind: 'discover', id: `choice-${++state.nextId}`, title, options: options.map(unit => ({ id: unit.id, unitId: unit.id })) },
  }
  return true
}

function choice(state: MatchState, player: Player, action: ChoiceAction, title: string, options: { id: string; label: string }[]) {
  if (player.seasonHero?.pending || !options.length) return false
  heroProgress(player).pending = { action, prompt: { kind: 'options', id: `choice-${++state.nextId}`, title, options } }
  return true
}

export function clearSeasonHeroChoice(state: MatchState, player: Player, keep?: string) {
  const progress = player.seasonHero
  for (const id of progress?.pending?.reserved ?? []) if (id !== keep) state.pool[id] += 1
  if (progress) delete progress.pending
}

export function seasonHeroChoiceFor(player: Player): RecruitChoice | undefined {
  return player.seasonHero?.pending?.prompt
}

export const heroSkipsRecruit = (state: MatchState, player: Player) =>
  (heroId(player) === 'TB_BaconShop_HERO_16' && state.round <= 2) || (heroId(player) === 'BG22_HERO_201' && state.round === 1)

// These powers require the original hero's opening draft or starting board.
const copiedPowerExclusions = new Set(['BG20_HERO_202', 'BG22_HERO_201', 'BG24_HERO_100', 'TB_BaconShop_HERO_16',
  'TB_BaconShop_HERO_33', 'TB_BaconShop_HERO_34', 'TB_BaconShop_HERO_40', 'TB_BaconShop_HERO_93'])

function offerPowers(state: MatchState, player: Player, count: number, heroIds?: readonly string[]) {
  const available = Object.values(heroes).filter(hero => !copiedPowerExclusions.has(hero.id) &&
    (!heroIds || heroIds.includes(hero.id)) && hero.id !== player.heroId && heroAvailable(hero, state.activeRaces))
  choice(state, player, 'power', '选择英雄技能', sample(state, available, count).map(hero => ({
    id: hero.id, label: `${hero.powerName} · ${hero.description}`,
  })))
}

function nextFaelinChoice(state: MatchState, player: Player, tiers: number[]) {
  if (!tiers.length) return
  const [tier, ...remainingTiers] = tiers
  if (!discover(state, player, exactTier(state, tier), 'faelin', { remainingTiers, title: `选择一名${tier}阶远征随从` })) {
    nextFaelinChoice(state, player, remainingTiers)
  }
}

export function seasonHeroGameStart(state: MatchState, player: Player, ops: SeasonHeroOps) {
  if (!skill(player)) return
  switch (heroId(player)) {
    case 'BG24_HERO_100': ops.offerQuest(); break
    case 'TB_BaconShop_HERO_33': ops.gain('TB_BaconShop_HP_033t'); break
    case 'TB_BaconShop_HERO_93': ops.gain('TB_BaconShop_HP_105t'); break
    case 'TB_BaconShop_HERO_40': {
      const unused = Object.keys(heroes).filter(id => state.players.every(other => other.heroId !== id))
      offerPowers(state, player, 3, unused)
      break
    }
    case 'BG22_HERO_201': nextFaelinChoice(state, player, [2, 4, 6]); break
  }
}

export function seasonHeroTurnStart(state: MatchState, player: Player, ops: SeasonHeroOps) {
  if (!skill(player)) return
  const progress = heroProgress(player)
  progress.bought = 0
  progress.acquisitions = []
  progress.sold = 0
  progress.played = 0
  progress.refreshed = 0
  progress.spent = 0
  progress.usesThisTurn = 0
  delete progress.targetId
  delete progress.combatOption
  delete progress.bonusAttack

  if (progress.bonusGold) player.gold += progress.bonusGold
  delete progress.bonusGold

  if (player.heroId === 'BG20_HERO_202') {
    delete progress.savedPower
    delete progress.totalUses
    const options = Math.max(2, ...board(player).filter(unit => unit.unitId === 'BG20_HERO_202_Buddy').map(unit => unit.golden ? 4 : 3))
    offerPowers(state, player, options)
  }
  if (heroId(player) === 'TB_BaconShop_HERO_12') {
    progress.rotationRace = randomChoice(state, state.activeRaces.filter(race => race !== progress.rotationRace))
  }
  if (heroId(player) === 'TB_BaconShop_HERO_16' && state.round === 3) {
    discover(state, player, exactTier(state, 3), 'keep', { reserve: true, remainingTiers: [3] })
  }
  if (heroId(player) === 'TB_BaconShop_HERO_94' && state.round % 4 === 0) {
    ops.offerPrize(Math.min(4, state.round / 4))
  }
  if (heroId(player) === 'TB_BaconShop_HERO_62' && progress.dormant?.length) {
    progress.dormant = progress.dormant.filter(entry => {
      if (entry.until > state.round) return true
      if (!ops.gain(entry.offer.unitId, { copies: ops.offerCopies(entry.offer), offer: entry.offer, golden: entry.offer.golden })) {
        ops.releaseOffer(entry.offer)
      }
      return false
    })
  }
  if (heroId(player) === 'BG20_HERO_283' && progress.flight?.arrives === state.round) {
    const { id } = progress.flight
    const repetitions = Math.max(1, ...board(player).filter(unit => unit.unitId === 'BG20_HERO_283_Buddy').map(unit => unit.golden ? 3 : 2))
    if (id === 'westfall' && board(player)[0]) buff(player, ops, board(player)[0], 2 * repetitions, 2 * repetitions)
    if (id === 'ironforge') player.gold += 2 * repetitions
    if (id === 'plaguelands') discover(state, player, exactTier(state, player.tier), 'keep', { reserve: true, remainingTiers: Array(repetitions - 1).fill(player.tier) })
    progress.lastFlight = id
    delete progress.flight
  }
  if (progress.eliminatedBoards?.length && !progress.pending) {
    const lost = progress.eliminatedBoards.shift()!
    discoverLastWarband(state, player, lost)
  }
}

export function seasonHeroOfferCost(player: Player) {
  return heroId(player) === 'TB_BaconShop_HERO_49' ? 2 : 3
}

export function seasonHeroRefreshCost(player: Player): number | undefined {
  if (heroId(player) === 'TB_BaconShop_HERO_49') return 2
  if (heroId(player) === 'TB_BaconShop_HERO_57' && !player.seasonHero?.refreshed) return 0
}

export function seasonHeroShopSize(player: Player, size: number) {
  return heroId(player) === 'TB_BaconShop_HERO_59' && (player.seasonHero?.playCount ?? 0) >= 5 ? 7 : size
}

export function seasonHeroShopOpen(state: MatchState, player: Player, ops: SeasonHeroOps) {
  if (!skill(player)) return
  const bonus = heroId(player) === 'TB_BaconShop_HERO_53'
    ? randomChoice(state, stock(state, unit => unit.tier <= player.tier && hasRace(unit, 'DRAGON'))) : undefined
  if (bonus) ops.addOffer(bonus.id)
  if (heroId(player) === 'TB_BaconShop_HERO_90' && !offers(player).some(offer => offer.ticket)) {
    const ticket = randomChoice(state, offers(player))
    if (ticket) ticket.ticket = true
  }
}

export function seasonHeroRefreshStarted(player: Player) {
  const progress = heroProgress(player)
  progress.refreshed = (progress.refreshed ?? 0) + 1
  if (heroId(player) === 'TB_BaconShop_HERO_59') progress.playCount = (progress.playCount ?? 0) + 1
}

export function seasonHeroRefreshed(state: MatchState, player: Player, ops: SeasonHeroOps) {
  switch (heroId(player)) {
    case 'BG24_HERO_204': {
      const offer = randomChoice(state, offers(player))
      const enhancements: Keyword[] = ['taunt', 'windfury', 'reborn', 'shield']
      const keyword = offer && randomChoice(state, enhancements.filter(word => !units[offer.unitId].keywords?.includes(word)))
      if (offer && keyword) offer.keywords = [...new Set([...(offer.keywords ?? []), keyword])]
      break
    }
    case 'BG22_HERO_004': {
      const best = randomChoice(state, offers(player).filter(offer => units[offer.unitId].tier ===
        Math.max(...offers(player).map(other => units[other.unitId].tier))))
      if (!best) break
      const copy = ops.addOffer(best.unitId, undefined, best, false)
      if (copy) best.frozen = copy.frozen = true
      const buddy = board(player).filter(unit => unit.unitId === 'BG22_HERO_004_Buddy').reduce((sum, unit) => sum + (unit.golden ? 2 : 1), 0)
      for (const offer of copy ? [best, copy] : [best]) buffOffer(offer, player.tier * buddy, player.tier * buddy)
      break
    }
  }
}

export function seasonHeroBeforeBuy(player: Player): { attackBonus: number; healthBonus: number } {
  const progress = player.seasonHero
  const attack = progress?.bonusAttack ?? 0
  if (!attack) return { attackBonus: 0, healthBonus: 0 }
  delete progress!.bonusAttack
  const buddy = board(player).filter(unit => unit.unitId === 'BG20_HERO_102_Buddy').reduce((sum, unit) => sum + (unit.golden ? 2 : 1), 0)
  return { attackBonus: attack, healthBonus: attack * buddy }
}

export function seasonHeroBought(state: MatchState, player: Player, offer: ShopOffer, purchased: OwnedUnit, ops: SeasonHeroOps) {
  const progress = heroProgress(player)
  progress.bought = (progress.bought ?? 0) + 1
  ;(progress.acquisitions ??= []).push(purchased.id)
  if (heroId(player) === 'TB_BaconShop_HERO_18' && isRace(offer, 'PIRATE')) progress.pirateDiscount = (progress.pirateDiscount ?? 0) + 1
  if (heroId(player) === 'TB_BaconShop_HERO_43' && hasBattlecry(offer)) {
    progress.playCount = (progress.playCount ?? 0) + 1
    if (progress.playCount === 5) ops.gain('BG_LOE_077')
  }
  if (heroId(player) === 'BG20_HERO_280' && !player.season?.portalClosed) {
    const level = progress.questLevel ?? 0
    if (progress.bought >= level + 3) {
      progress.questLevel = level + 1
      if (level === 2) {
        const allies = ops.closePortal(purchased)
        heroEffect(player, allies.map(unit => ({ id: unit.id, attackGain: 2, healthGain: 2 })))
        return
      }
      const allies = new Set([...owned(player), purchased])
      for (const unit of allies) if (level > 0 || progress.acquisitions!.includes(unit.id)) buff(player, ops, unit, 2, 2)
    }
  }
  if (offer.ticket && heroId(player) === 'TB_BaconShop_HERO_90') {
    progress.tickets = (progress.tickets ?? 0) + 1
    if (progress.tickets >= 3 && discover(state, player, exactTier(state, player.tier), 'keep', { reserve: true })) progress.tickets -= 3
  }
}

export function seasonHeroPlayed(player: Player, unit: OwnedUnit, ops: SeasonHeroOps) {
  const progress = heroProgress(player)
  progress.played = (progress.played ?? 0) + 1
  if (heroId(player) === 'TB_BaconShop_HERO_60') {
    progress.playCount = (progress.playCount ?? 0) + 1
    if (progress.playCount % 3 === 0) {
      buff(player, ops, unit, 2, 2)
      const bonus = board(player).filter(ally => ally.unitId === 'TB_BaconShop_HERO_60_Buddy')
        .reduce((sum, ally) => sum + (ally.golden ? 2 : 1), 0)
      if (bonus) for (const ally of owned(player)) buff(player, ops, ally, bonus, bonus)
    }
  }
  if (heroId(player) === 'TB_BaconShop_HERO_78' && isRace(unit, 'ELEMENTAL')) {
    progress.playCount = (progress.playCount ?? 0) + 1
    if (progress.playCount % 3 === 0 && player.upgradeCost !== null) player.upgradeCost = Math.max(0, player.upgradeCost - 3)
  }
}

export function seasonHeroSummoned(player: Player, unit: OwnedUnit, ops: SeasonHeroOps) {
  if (heroId(player) === 'TB_BaconShop_HERO_17' && isRace(unit, 'MECHANICAL')) buff(player, ops, unit, 2, 0)
  seasonHeroBoardChanged(player)
}

export function seasonHeroBoardChanged(player: Player) {
  if (heroId(player) !== 'BG22_HERO_007') return
  const allies = board(player)
  const attack = allies.reduce((sum, unit) => sum + unit.attack + auraStats(unit, allies).attack, 0)
  if (attack >= 30) heroProgress(player).questLevel = 1
}

export function seasonHeroSold(state: MatchState, player: Player, ops: SeasonHeroOps) {
  const progress = heroProgress(player)
  progress.sold = (progress.sold ?? 0) + 1
  progress.sales = (progress.sales ?? 0) + 1
  switch (heroId(player)) {
    case 'TB_BaconShop_HERO_10': progress.bonusGold = (progress.bonusGold ?? 0) + 1 + (player.season?.extraHeroRepeats ?? 0); break
    case 'TB_BaconShop_HERO_36':
      for (let i = 0; i < 3; i += 1) {
        const offer = randomChoice(state, offers(player))
        if (offer) buffOffer(offer, 1, 1)
      }
      break
    case 'TB_BaconShop_HERO_55':
      if (progress.sales % 5 === 0) randomGain(state, ops, stock(state, unit => hasRace(unit, 'MURLOC')))
      break
  }
}

export function seasonHeroUpgrade(state: MatchState, player: Player, ops: SeasonHeroOps) {
  switch (heroId(player)) {
    case 'TB_BaconShop_HERO_49': if (player.upgradeCost !== null) player.upgradeCost += 1; break
    case 'TB_BaconShop_HERO_74': player.gold += 2; break
    case 'BG20_HERO_103': ops.addSpell('BG20_GEM'); ops.addSpell('BG20_GEM'); break
    case 'TB_BaconShop_HERO_56':
      if (player.tier === 5) discover(state, player, stock(state, unit => hasRace(unit, 'DRAGON')), 'keep', { reserve: true, remainingTiers: [-1] })
      break
    case 'BG22_HERO_201': {
      const entry = player.seasonHero?.faelin?.find(reward => reward.tier === player.tier)
      if (entry) ops.gain(entry.unitId)
      break
    }
  }
}

export function seasonHeroTurnEnd(state: MatchState, player: Player, ops: SeasonHeroOps, addBanana: (other: Player) => void) {
  const progress = player.seasonHero
  switch (heroId(player)) {
    case 'TB_BaconShop_HERO_11':
      if ((progress?.killCount ?? 0) >= 25) {
        const allies = board(player)
        for (const unit of new Set([allies[0], allies.at(-1)])) if (unit) buff(player, ops, unit, 3, 3)
      }
      break
    case 'TB_BaconShop_HERO_29':
      if (progress?.usesThisTurn) {
        for (let i = 1; i < state.round; i += 1) {
          const unit = randomChoice(state, board(player))
          if (unit) buff(player, ops, unit, 1, 1)
        }
      }
      break
    case 'TB_BaconShop_HERO_27':
      for (const offer of offers(player)) if (offer.frozen || player.frozen) buffOffer(offer, 2, 1)
      break
    case 'TB_BaconShop_HERO_38':
      if (progress?.usesThisTurn) for (const other of state.players) if (other !== player && other.rank === null) addBanana(other)
      break
  }
}

function discoverLastWarband(state: MatchState, player: Player, lost: UnitView[]) {
  return discover(state, player, lost.map(unit => units[unit.unitId]), 'keep', { title: '选择一名出局玩家的随从', warband: lost })
}

export function seasonHeroPlayerEliminated(player: Player, warband: UnitView[], ops: SeasonHeroOps) {
  if (heroId(player) !== 'TB_BaconShop_HERO_70') return
  if (warband.length) (heroProgress(player).eliminatedBoards ??= []).push(warband)
  else ops.addSpell('TB_BaconShop_HP_080t')
}

const flightPaths = [
  { id: 'westfall', label: '西部荒野 · 1 回合后，使最左边的随从获得 +2/+2', turns: 1 },
  { id: 'ironforge', label: '铁炉堡 · 2 回合后，获得 2 金币', turns: 2 },
  { id: 'plaguelands', label: '东瘟疫之地 · 3 回合后，发现当前酒馆等级的随从', turns: 3 },
]
const aimOptions = [
  { id: 'left', label: '瞄准最左边的敌方随从' }, { id: 'right', label: '瞄准最右边的敌方随从' },
  { id: 'lowest', label: '瞄准生命值最低的敌方随从' }, { id: 'highest', label: '瞄准生命值最高的敌方随从' },
]
const elementOptions = [
  { id: 'earth', label: '大地祈咒 · 使至多 4 名友方随从获得召唤 1/1 元素的亡语' },
  { id: 'fire', label: '火焰祈咒 · 使最左边的随从攻击力翻倍' },
  { id: 'water', label: '流水祈咒 · 使最右边的随从获得 +3 生命值和嘲讽' },
  { id: 'lightning', label: '闪电祈咒 · 对至多 5 名随机敌方随从造成 1 点伤害' },
]

function activePower(player: Player) {
  const hero = skill(player)
  if (hero?.kind === 'active') return hero
  if (hero?.id === 'BG22_HERO_007' && player.seasonHero?.questLevel === 1) {
    return { ...hero, kind: 'active' as const, target: 'none' as const, cost: 1, powerName: '纳迦征服', description: '发现一名纳迦。' }
  }
}

function heroCost(state: MatchState, player: Player, initial: number) {
  const progress = player.seasonHero
  switch (heroId(player)) {
    case 'BG23_HERO_305': return Math.max(0, 11 - state.round + (progress?.lastPowerRound ?? 0))
    case 'TB_BaconShop_HERO_18': return Math.max(0, initial - (progress?.pirateDiscount ?? 0))
    case 'TB_BaconShop_HERO_42': return Math.max(0, initial + (progress?.totalUses ?? 0) - (player.season?.heroDiscount ?? 0))
    default: return initial
  }
}

function availableTargets(state: MatchState, player: Player, ops: SeasonHeroOps) {
  const id = heroId(player)
  const warband = board(player)
  const tavern = offers(player)
  const all = owned(player)
  switch (id) {
    case 'BG20_HERO_101': return tavern.filter(offer => ops.canGain(offer.unitId)).map(offer => offer.id)
    case 'BG20_HERO_201':
    case 'TB_BaconShop_HERO_58': return [...warband, ...tavern].map(unit => unit.id)
    case 'BG21_HERO_020': return [...warband, ...tavern].map(unit => unit.id)
    case 'TB_BaconShop_HERO_02': return tavern.filter(offer => units[offer.unitId].tier < 6 && exactTier(state, units[offer.unitId].tier + 1).length).map(offer => offer.id)
    case 'TB_BaconShop_HERO_27': return tavern.filter(offer => !offer.frozen && !player.frozen).map(offer => offer.id)
    case 'TB_BaconShop_HERO_62': return tavern.map(offer => offer.id)
    case 'TB_BaconShop_HERO_37': return tavern.length ? warband.filter(unit => isRace(unit, 'DEMON')).map(unit => unit.id) : []
    case 'TB_BaconShop_HERO_23': return warband.filter(hasBattlecry).map(unit => unit.id)
    case 'TB_BaconShop_HERO_15': return warband.filter(unit => !unit.keywords.includes('shield')).map(unit => unit.id)
    case 'TB_BaconShop_HERO_22': return warband.filter(unit => !unit.keywords.includes('reborn')).map(unit => unit.id)
    case 'TB_BaconShop_HERO_41': return warband.filter(unit => !unit.golden).map(unit => unit.id)
    case 'TB_BaconShop_HERO_71': return tavern.length ? warband.filter(unit => !unit.golden).map(unit => unit.id) : []
    case 'TB_BaconShop_HERO_01': return player.seasonHero?.bought ? warband.map(unit => unit.id) : []
    case 'TB_BaconShop_HERO_75':
    case 'TB_BaconShop_HERO_39':
    case 'TB_BaconShop_HERO_702':
    case 'TB_BaconShop_HERO_67':
    case 'BG20_HERO_301':
    case 'BG25_HERO_103': return warband.map(unit => unit.id)
    case 'BG21_HERO_030': return all.map(unit => unit.id)
    default: return []
  }
}

function tripleTarget(state: MatchState, player: Player) {
  const counts = new Map<string, number>()
  for (const unit of owned(player)) if (!unit.golden && !unit.creation && !unit.shiftsInBench) counts.set(unit.unitId, (counts.get(unit.unitId) ?? 0) + 1)
  return [...counts].find(([unitId, count]) => count === 2 && state.pool[unitId] > 0)?.[0]
}

function unrestrictedPowerAvailable(state: MatchState, player: Player, ops: SeasonHeroOps) {
  const progress = player.seasonHero
  switch (heroId(player)) {
    case 'BG23_HERO_304':
    case 'TB_BaconShop_HERO_21': return ops.canUseSpecialPower?.(heroId(player)!) ?? false
    case 'BG20_HERO_283': return !progress?.flight
    case 'BG20_HERO_242':
    case 'BG21_HERO_000': return board(player).length > 0
    case 'BG21_HERO_010': return ops.canGain() && !!combatOpponent(state, player.seat)?.board.some(Boolean)
    case 'BG23_HERO_305': return offers(player).some(offer => ops.canGain(offer.unitId, offer.golden))
    case 'BG23_HERO_306': return board(player).some(unit => player.lastCombat?.died?.includes(unit.id))
    case 'BG25_HERO_100': return ops.canGain() && (progress?.totalUses ?? 0) < 3 && undeadCreationOptions(player.tier, 'primary').length > 0
    case 'BG25_HERO_105': return player.tier >= 2 && ops.canGain()
    case 'TB_BaconShop_HERO_35': return offers(player).some(offer => ops.canGain(offer.unitId))
    case 'TB_BaconShop_HERO_18':
    case 'TB_BaconShop_HERO_42':
    case 'BG22_HERO_007': return ops.canGain()
    case 'TB_BaconShop_HERO_12': return !!progress?.rotationRace && ops.canGain()
    case 'TB_BaconShop_HERO_50': return !!player.lastCombat?.opponent.length
    case 'TB_BaconShop_HERO_64': return (progress?.dig ?? 0) < 4 || ops.canGain(undefined, true)
    case 'TB_BaconShop_HERO_91': return (progress?.totalUses ?? 0) < 3 && !!tripleTarget(state, player)
    default: return true
  }
}

function dynamicPowerDescription(state: MatchState, player: Player, description: string): string {
  const progress = player.seasonHero
  switch (heroId(player)) {
    case 'BG20_HERO_102': return `你购买的下一个随从获得 +${state.round + 1} 攻击力。`
    case 'BG21_HERO_000': {
      const [attack, health] = conviction(player)
      const target = player.tier >= 5 ? '所有友方随从' : player.tier >= 3 ? '四个随机友方随从' : '两个随机友方随从'
      return `使${target}获得 +${attack}/+${health}。`
    }
    case 'TB_BaconShop_HERO_29': return `在你的回合结束时，使一个友方随从获得 +1/+1。触发 ${state.round - 1} 次。`
    case 'TB_BaconShop_HERO_39': return `使一个随从获得 +${state.round - (progress?.lastPowerRound ?? 0)} 生命值。`
    case 'TB_BaconShop_HERO_68': return `获得 ${state.round} 枚铸币。每局限用一次。`
    case 'TB_BaconShop_HERO_702': return `使一个随从获得 +${jailerStats(player)}/+${jailerStats(player)}。每有九个友方随从死亡后升级。`
    case 'BG25_HERO_100': return `制造一个自定义的亡灵。还剩${Math.max(0, 3 - (progress?.totalUses ?? 0))}件作品。`
    case 'TB_BaconShop_HERO_25': return '受到 4 点伤害。获得 2 枚铸币。'
    default: return description
  }
}

export function seasonHeroPowerFor(state: MatchState, player: Player, ops: SeasonHeroOps): HeroPowerView | undefined {
  if (state.phase !== 'recruit') return undefined
  const current = skill(player)
  const progress = player.seasonHero
  if (current?.id === 'BG20_HERO_280') {
    const level = progress?.questLevel ?? 0
    const complete = !!player.season?.portalClosed
    const name = complete || level === 2 ? '关闭传送门' : level === 1 ? '汲取动力' : current.powerName
    const target = level === 2 ? '本局对战中的所有随从' : level === 1 ? '你手牌和战场上的随从' : '这三个随从'
    const description = complete ? '被动：本局对战中，你的随从获得+2/+2。'
      : `被动：在一回合内购买${level + 3}个随从，使${target}获得+2/+2。（还剩${Math.max(0, level + 3 - (progress?.bought ?? 0))}个）`
    return { used: false, canUse: false, passive: true, targetIds: [], name, description }
  }
  if (current?.id === 'TB_BaconShop_HERO_94' ||
      (current?.id === 'BG20_HERO_283' && progress?.flight) ||
      (current?.id === 'TB_BaconShop_HERO_11' && (progress?.killCount ?? 0) >= 25)) {
    const flight = progress?.flight
    const [name, description] = current.id === 'TB_BaconShop_HERO_94' ? [current.powerName,
      `被动：每4个回合，发现一个暗月奖品。还剩${4 - state.round % 4}个回合。`]
      : current.id === 'BG20_HERO_283' ? [flightPaths.find(path => path.id === flight!.id)!.label.split(' · ')[0],
        `航行中，还剩${flight!.arrives - state.round}个回合。`]
      : ['萨弗拉斯', '被动：在你的回合结束时，使你最左边和最右边的随从获得+3/+3。']
    return { used: false, canUse: false, passive: true, targetIds: [], name, description }
  }
  const hero = activePower(player)
  if (!hero) return player.seasonHero?.savedPower && current ? {
    used: false, canUse: false, passive: true, targetIds: [], name: current.powerName, description: current.description,
  } : undefined
  const id = hero.id
  const once = id === 'TB_BaconShop_HERO_41' || id === 'TB_BaconShop_HERO_68'
  const uses = id === 'TB_BaconShop_HERO_58' ? 2 : id === 'BG21_HERO_020'
    ? 1 + board(player).filter(unit => unit.unitId === 'BG21_HERO_020_Buddy').reduce((n, unit) => n + (unit.golden ? 2 : 1), 0) : 1
  const used = (progress?.usesThisTurn ?? 0) >= uses || (once && !!progress?.totalUses)
  const cost = heroCost(state, player, hero.cost)
  const targetIds = availableTargets(state, player, ops)
  const maxTargets = id === 'BG20_HERO_201' ? 2 : undefined
  const actionable = hero.target === 'none' ? unrestrictedPowerAvailable(state, player, ops) : targetIds.length >= (maxTargets ?? 1)
  const canUse = !used && !player.ready && player.rank === null && !player.choice && !progress?.pending && player.gold >= cost && actionable &&
    player.tier >= (hero.unlockTier ?? 1)
  return { used, canUse, cost, targetIds, maxTargets, name: hero.powerName, description: dynamicPowerDescription(state, player, hero.description) }
}

function conviction(player: Player): [number, number] {
  return [1 + (player.season?.convictionAttack ?? 0), 1 + (player.season?.convictionHealth ?? 0)]
}

function jailerStats(player: Player) {
  return 1 + Math.floor((player.seasonHero?.deaths ?? 0) / 9)
}

function replaceSlots(player: Player, ops: SeasonHeroOps, unitsToOffer: readonly string[]) {
  for (const offer of offers(player)) {
    const slot = player.shop.indexOf(offer)
    ops.releaseOffer(offer)
    player.shop[slot] = null
  }
  player.frozen = false
  for (const unitId of unitsToOffer) ops.addOffer(unitId, undefined, undefined, false)
}

function nextOpponentLastWarband(state: MatchState, player: Player) {
  const opponent = combatOpponent(state, player.seat)
  if (!opponent) return []
  return 'kind' in opponent ? opponent.lastCombat?.warband ?? [] : opponent.board.filter(unit => unit !== null)
}

function useUntargetedPower(state: MatchState, player: Player, id: string, ops: SeasonHeroOps): boolean {
  const progress = heroProgress(player)
  switch (id) {
    case 'BG20_HERO_102': progress.bonusAttack = state.round + 1; return true
    case 'BG20_HERO_242': {
      for (const tier of new Set(board(player).map(unitTier))) {
        const target = randomChoice(state, board(player).filter(unit => unitTier(unit) === tier))
        if (target) buff(player, ops, target, 2, 2)
      }
      return true
    }
    case 'BG20_HERO_283': return choice(state, player, 'flight', '选择飞行路线', flightPaths.filter(option => option.id !== progress.lastFlight))
    case 'BG21_HERO_000': {
      const [attack, health] = conviction(player)
      const count = player.tier >= 5 ? 7 : player.tier >= 3 ? 4 : 2
      for (const unit of sample(state, board(player), count)) buff(player, ops, unit, attack, health)
      return true
    }
    case 'BG21_HERO_010': {
      const warband = combatOpponent(state, player.seat)?.board ?? []
      return discover(state, player, warband.flatMap(unit => unit ? [units[unit.unitId]] : []), 'keep')
    }
    case 'BG22_HERO_000': return choice(state, player, 'aim', '选择瞄准位置', aimOptions)
    case 'BG22_HERO_001': return choice(state, player, 'element', '选择一种元素', elementOptions)
    case 'BG22_HERO_007': {
      const applied = discover(state, player, stock(state, unit => hasRace(unit, 'NAGA')), 'keep', { reserve: true })
      if (applied) progress.questLevel = 1
      return applied
    }
    case 'BG23_HERO_303': {
      const warband = nextOpponentLastWarband(state, player)
      const correct = randomChoice(state, warband)
      const decoy = randomChoice(state, recruitsFor(state).filter(unit => unit.tier <= player.tier && !warband.some(ally => ally.unitId === unit.id)))
      if (!decoy) return false
      const choices = [{ id: decoy.id, label: decoy.name }, { id: correct?.unitId ?? 'none', label: correct ? units[correct.unitId].name : '没有随从' }]
      if (!choice(state, player, 'guess', '猜测下一位对手上一场的阵容', sample(state, choices, 2))) return false
      progress.pending!.correct = correct?.unitId ?? 'none'
      return true
    }
    case 'BG23_HERO_305': {
      for (const offer of offers(player)) if (ops.canGain(offer.unitId, offer.golden)) ops.buyOffer(offer)
      return true
    }
    case 'BG23_HERO_306': {
      for (const unit of board(player)) if (player.lastCombat?.died?.includes(unit.id)) buff(player, ops, unit, 2, 1)
      return true
    }
    case 'BG25_HERO_100': return discover(state, player, undeadCreationOptions(player.tier, 'primary'), 'creationBase', { title: '选择第一名亡灵' })
    case 'BG25_HERO_105': return discover(state, player, season3BuddyDiscovery, 'keep')
    case 'TB_BaconShop_HERO_12': return discover(state, player, stock(state, unit => hasRace(unit, progress.rotationRace!)), 'keep', { reserve: true })
    case 'TB_BaconShop_HERO_18': {
      if (!randomGain(state, ops, stock(state, unit => hasRace(unit, 'PIRATE')))) return false
      progress.pirateDiscount = 0
      return true
    }
    case 'TB_BaconShop_HERO_25': ops.hurt(4); player.gold += 2; return true
    case 'TB_BaconShop_HERO_28': {
      const candidates = player.tier < 6 ? exactTier(state, player.tier + 1) : []
      ops.refresh(sample(state, candidates, 2).map(unit => unit.id))
      return true
    }
    case 'TB_BaconShop_HERO_29': return true
    case 'TB_BaconShop_HERO_35': {
      const offer = randomChoice(state, offers(player).filter(offer => ops.canGain(offer.unitId)))
      return !!offer && ops.buyOffer(offer, 1, 1)
    }
    case 'TB_BaconShop_HERO_38': {
      // Patch 20.8 raised Mukla's own drop rate to 50%. Gifts stayed regular through Season 3.
      for (let i = 0; i < 2; i += 1) {
        const [roll, next] = nextInt(state.random, 2)
        state.random = next
        ops.addSpell(roll === 0 ? bigBanana : banana)
      }
      return true
    }
    case 'TB_BaconShop_HERO_42': return discover(state, player, exactTier(state, player.tier), 'keep', { reserve: true })
    case 'TB_BaconShop_HERO_45': progress.combatOption = 'steal'; return true
    case 'TB_BaconShop_HERO_50': replaceSlots(player, ops, player.lastCombat!.opponent); return true
    case 'TB_BaconShop_HERO_64': {
      const dig = (progress.dig ?? 0) + 1
      if (dig < 5) { progress.dig = dig; return true }
      const selected = randomChoice(state, stock(state, unit => unit.tier <= player.tier))
      if (!selected || !ops.gain(selected.id, { golden: true })) return false
      progress.dig = 0
      discover(state, player, exactTier(state, Math.min(6, player.tier + 1)), 'keep', { reserve: true, title: '选择三连奖励' })
      return true
    }
    case 'TB_BaconShop_HERO_68': player.gold += state.round; return true
    case 'TB_BaconShop_HERO_72': {
      const choices = sample(state, state.players.filter(ally => ally !== player && ally.rank === null &&
        combatOpponent(state, ally.seat)?.seat !== player.seat), 2)
      return choice(state, player, 'wager', '押注下一场战斗的赢家', choices.map(ally => ({
        id: String(ally.seat), label: heroName(ally.heroId) || ally.name,
      })))
    }
    case 'TB_BaconShop_HERO_91': {
      const unitId = tripleTarget(state, player)
      if (!unitId || !ops.gain(unitId, { copies: 1 })) return false
      state.pool[unitId] -= 1
      return true
    }
    case 'TB_BaconShop_HERO_92': progress.combatOption = 'summon'; return true
    default: return ops.specialPower?.(id) ?? false
  }
}

export function useSeasonHeroPower(state: MatchState, player: Player, ops: SeasonHeroOps, target?: string, second?: string): string | null {
  const power = seasonHeroPowerFor(state, player, ops)
  if (!power) return '当前英雄没有主动技能。'
  if (!power.canUse) return '当前无法使用英雄技能。'
  if (power.targetIds.length ? !target || !power.targetIds.includes(target) : target !== undefined) return '英雄技能目标无效或已更新。'
  if (power.maxTargets === 2 ? !second || second === target || !power.targetIds.includes(second) : second !== undefined) return '第二个英雄技能目标无效。'
  const id = heroId(player)!
  const activate = () => target ? useTargetedPower(state, player, id, target, second, ops) : useUntargetedPower(state, player, id, ops)
  if (!activate()) return '当前没有可用的技能选项。'
  const progress = heroProgress(player)
  for (let i = 0; i < (player.season?.extraHeroRepeats ?? 0); i += 1) {
    if (progress.pending || player.choice || player.health <= 0 ||
        (target ? !availableTargets(state, player, ops).includes(target) : !unrestrictedPowerAvailable(state, player, ops))) break
    if (!activate()) break
  }
  player.gold -= power.cost ?? 0
  progress.spent = (progress.spent ?? 0) + (power.cost ?? 0)
  progress.usesThisTurn = (progress.usesThisTurn ?? 0) + 1
  progress.totalUses = (progress.totalUses ?? 0) + 1
  progress.lastPowerRound = state.round
  heroEffect(player)
  return null
}

export function resolveSeasonHeroChoice(state: MatchState, player: Player, ops: SeasonHeroOps, choiceId: string, optionId: string): string | null {
  const progress = player.seasonHero
  const pending = progress?.pending
  if (!pending || pending.prompt.id !== choiceId || !pending.prompt.options.some(option => option.id === optionId)) return '这个选项已失效。'
  const reserved = pending.reserved?.includes(optionId) ?? false
  switch (pending.action) {
    case 'power': {
      progress!.savedPower = optionId
      if (optionId === 'TB_BaconShop_HERO_49' && player.upgradeCost !== null) player.upgradeCost += 1
      if (optionId === 'TB_BaconShop_HERO_12') progress!.rotationRace = randomChoice(state, state.activeRaces)
      break
    }
    case 'flight': progress!.flight = { id: optionId, arrives: state.round + flightPaths.find(option => option.id === optionId)!.turns }; break
    case 'aim':
    case 'element': progress!.combatOption = optionId; break
    case 'wager': progress!.wagerSeat = Number(optionId); break
    case 'guess': {
      if (optionId === pending.correct) {
        ops.addSpell(coin)
        for (const unit of board(player)) if (unit.unitId === 'BG23_HERO_303_Buddy' && optionId !== 'none') {
          for (let i = 0; i < (unit.golden ? 2 : 1); i += 1) ops.gain(optionId)
        }
      }
      break
    }
    case 'replace': {
      const slot = player.shop.findIndex(offer => offer?.id === pending.targetId)
      if (slot < 0) return '该商店位置已更新。'
      const current = player.shop[slot]!
      ops.releaseOffer(current)
      ops.addOffer(optionId, slot, undefined, !reserved, reserved ? 1 : undefined)
      break
    }
    case 'keep': {
      const exact = pending.warband?.find(unit => unit.unitId === optionId)
      const unit = ops.gain(optionId, { copies: Number(reserved), exact, golden: pending.golden || exact?.golden })
      if (!unit) return '待命区已满。'
      ops.discovered(unit)
      break
    }
    case 'faelin': {
      const tier = units[optionId].tier
      ;(progress!.faelin ??= []).push({ tier, unitId: optionId })
      break
    }
    case 'creationBase': progress!.creationBase = optionId; break
    case 'creationExtra': {
      const primary = progress!.creationBase!
      if (!ops.createUndead(primary, optionId)) return '待命区已满。'
      delete progress!.creationBase
      break
    }
  }
  clearSeasonHeroChoice(state, player, reserved ? optionId : undefined)
  if (pending.action === 'faelin' && pending.remainingTiers?.length) nextFaelinChoice(state, player, pending.remainingTiers)
  if (pending.action === 'creationBase') {
    discover(state, player, undeadCreationOptions(player.tier, 'secondary', optionId), 'creationExtra', { title: '选择第二名亡灵' })
  }
  if (pending.action === 'keep' && pending.remainingTiers?.length) {
    const [tier, ...remainingTiers] = pending.remainingTiers
    const candidates = tier < 0 ? stock(state, unit => hasRace(unit, 'DRAGON')) : exactTier(state, tier)
    discover(state, player, candidates, 'keep', { reserve: true, remainingTiers })
  }
  return null
}

export function finishSeasonHeroChoices(state: MatchState, player: Player, ops: SeasonHeroOps) {
  while (seasonHeroChoiceFor(player)) {
    const prompt = seasonHeroChoiceFor(player)!
    if (resolveSeasonHeroChoice(state, player, ops, prompt.id, prompt.options[0].id)) clearSeasonHeroChoice(state, player)
  }
}

export function seasonHeroCombatDone(state: MatchState, player: Player, ops: SeasonHeroOps, result: CombatSideResult) {
  const progress = heroProgress(player)
  progress.deaths = (progress.deaths ?? 0) + result.friendlyDeaths
  progress.killCount = (progress.killCount ?? 0) + result.enemyDeaths.length
  const id = heroId(player)
  while (id === 'BG22_HERO_200' && progress.deaths >= 12) {
    progress.deaths -= 12
    randomGain(state, ops, stock(state, unit => hasRace(unit, 'MECHANICAL')))
  }
  if (typeof progress.wagerSeat === 'number') {
    const wager = state.battles.find(battle => battle.ghostSeat !== progress.wagerSeat &&
      (battle.leftSeat === progress.wagerSeat || battle.rightSeat === progress.wagerSeat))
    if (wager?.winner === 'draw') ops.addSpell(coin)
    else if (wager && (wager.winner === 'left' ? wager.leftSeat : wager.rightSeat) === progress.wagerSeat) {
      for (let i = 0; i < 3; i += 1) ops.addSpell(coin)
    }
    delete progress.wagerSeat
  }
}

export function seasonHeroCombatOptions(state: MatchState, player: Player) {
  const progress = player.seasonHero
  return {
    heroId: heroId(player), option: progress?.combatOption, targetId: progress?.targetId, round: state.round,
    sales: progress?.sales ?? 0, tier: player.tier,
  }
}


function targetStats(ops: SeasonHeroOps, target: OwnedUnit | undefined, offer: ShopOffer | undefined): [number, number] {
  if (target) return [target.attack, target.health]
  const stats = ops.offerStats(offer!)
  return [stats.attack, stats.health]
}

function useTargetedPower(state: MatchState, player: Player, id: string, targetId: string, secondTarget: string | undefined, ops: SeasonHeroOps): boolean {
  const progress = heroProgress(player)
  const unit = owned(player).find(ally => ally.id === targetId)
  const offer = offers(player).find(listing => listing.id === targetId)
  const data = units[(unit ?? offer)!.unitId]
  switch (id) {
    case 'BG20_HERO_101': return ops.buyOffer(offer!, 0, 0, 2)
    case 'BG20_HERO_201': {
      const other = owned(player).find(ally => ally.id === secondTarget)
      const otherOffer = offers(player).find(listing => listing.id === secondTarget)
      const [attack, health] = targetStats(ops, unit, offer)
      const [otherAttack, otherHealth] = targetStats(ops, other, otherOffer)
      if (unit) buff(player, ops, unit, otherAttack - attack, otherHealth - health)
      else buffOffer(offer!, otherAttack - attack, otherHealth - health)
      if (other) buff(player, ops, other, attack - otherAttack, health - otherHealth)
      else buffOffer(otherOffer!, attack - otherAttack, health - otherHealth)
      return true
    }
    case 'BG20_HERO_301': {
      const targets = board(player).filter(ally => ally !== unit)
      const count = unit!.unitId === 'BG20_HERO_301_Buddy' ? unit!.golden ? 3 : 2 : 1
      ops.take(unit!)
      for (const ally of sample(state, targets, count)) buff(player, ops, ally, unit!.attack, unit!.health)
      player.gold += 1
      return true
    }
    case 'BG21_HERO_020': {
      const types = new Set([...(progress.cookieTypes ?? []), ...unitRaces(data)])
      if (unit) ops.take(unit)
      else {
        player.shop[player.shop.indexOf(offer!)] = null
        ops.releaseOffer(offer!)
      }
      progress.cookieCount = (progress.cookieCount ?? 0) + 1
      progress.cookieTypes = [...types]
      if (progress.cookieCount === 3) {
        discover(state, player, stock(state, candidate => [...types].some(race => hasRace(candidate, race))), 'keep', { reserve: true })
        progress.cookieCount = 0
        progress.cookieTypes = []
      }
      return true
    }
    case 'BG21_HERO_030': ops.attachDeathrattle(unit!, 'BG21_HERO_030p'); return true
    case 'BG25_HERO_103': progress.targetId = targetId; return true
    case 'TB_BaconShop_HERO_01': buff(player, ops, unit!, 2 * progress.bought!, progress.bought!); return true
    case 'TB_BaconShop_HERO_02': return discover(state, player, exactTier(state, data.tier + 1), 'replace', { targetId, reserve: true })
    case 'TB_BaconShop_HERO_15':
      buff(player, ops, unit!, 0, 0, ['shield'])
      return true
    case 'TB_BaconShop_HERO_22': ops.temporary(unit!, 0, 0, ['reborn']); return true
    case 'TB_BaconShop_HERO_23': ops.triggerBattlecry(unit!); return true
    case 'TB_BaconShop_HERO_27': offer!.frozen = true; return true
    case 'TB_BaconShop_HERO_37': return ops.consume(unit!)
    case 'TB_BaconShop_HERO_39': buff(player, ops, unit!, 0, state.round - (progress.lastPowerRound ?? 0)); return true
    case 'TB_BaconShop_HERO_41': ops.makeGolden(unit!); return true
    case 'TB_BaconShop_HERO_58': {
      const tierShift = Math.max(0, ...board(player).filter(ally => ally.unitId === 'TB_BaconShop_HERO_58_Buddy')
        .map(ally => ally.golden ? 2 : 1))
      const replacement = randomChoice(state, exactTier(state, Math.min(6, unitTier(unit ?? offer!) + tierShift)))
      if (!replacement) return false
      ops.replace(unit ?? offer!, replacement.id)
      return true
    }
    case 'TB_BaconShop_HERO_62': {
      buffOffer(offer!, 2, 2)
      const charges = player.season?.heroCharges ?? 0
      if (charges > 0) {
        player.season!.heroCharges = charges - 1
        offer!.golden = true
      }
      ;(progress.dormant ??= []).push({ until: state.round + (charges > 0 ? 2 : 3), offer: offer! })
      player.shop[player.shop.indexOf(offer!)] = null
      return true
    }
    case 'TB_BaconShop_HERO_67': {
      ops.take(unit!)
      const tier = unitTier(unit!)
      for (const ally of board(player)) if (ally.unitId === 'TB_BaconShop_HERO_67_Buddy') player.gold += tier * (ally.golden ? 2 : 1)
      discover(state, player, exactTier(state, Math.max(1, tier - 1)), 'keep', { reserve: true, count: 2 })
      return true
    }
    case 'TB_BaconShop_HERO_71': {
      const selected = randomChoice(state, offers(player))!
      const bonus = board(player).filter(ally => ally.unitId === 'TB_BaconShop_HERO_71_Buddy')
        .reduce((sum, ally) => sum + player.tier * (ally.golden ? 2 : 1), 0)
      ops.swapOffer(unit!, selected, bonus)
      return true
    }
    case 'TB_BaconShop_HERO_75': {
      const tier = unitTier(unit!)
      buff(player, ops, unit!, tier, tier)
      return true
    }
    case 'TB_BaconShop_HERO_702': buff(player, ops, unit!, jailerStats(player), jailerStats(player)); return true
    default: return false
  }
}
