import { distinctRaceUnits, economy, effectValue, hasRace, heroes, minionRaces, recruitUnits, season3BuddyDiscovery, season3Economy, season3RecruitUnits, season3UnitId, unitRaces, units, unitTier } from '@autobattler/content'
import { season3Quests, season3Rewards, season3Spells } from '@autobattler/content'
import type { BuffEffect, EffectValue, MinionRace, Race, SummonEffect, UnitDefinition, UnitEffects } from '@autobattler/content'
import { BOARD_SIZE, HAND_SIZE } from '@autobattler/protocol'
import type { HeroPowerView, Keyword, PlayerKind, RecruitChoice, RecruitCommand, RecruitEffects, ShopOffer, ShopPlay, Snapshot, UnitEffect, UnitView } from '@autobattler/protocol'
import { adjacentUnits, auraContributions, copySummon, summonMultipliers } from './effects.ts'
import { combatOpponent, recruitsFor } from './index.ts'
import type { MatchState } from './index.ts'
import { nextInt } from './random.ts'
import { creationEffectsFor, hasBattlecry, hasDeathrattle, rawUnitId, recruitEffectsFor, targetMatches } from './season3-recruit.ts'
import type { RecruitAction, RecruitActions, RecruitFilter, RecruitSpell, RecruitTarget, RecruitTrigger, SeasonOfferState, SeasonRecruitState, SeasonSpellDefinition, TargetFilter, TemporaryBuff } from './season3-recruit.ts'
import {
  clearSeasonHeroChoice, finishSeasonHeroChoices, heroProgress, heroSkipsRecruit, resolveSeasonHeroChoice, seasonHeroBoardChanged,
  seasonHeroBeforeBuy, seasonHeroBought, seasonHeroChoiceFor, seasonHeroOfferCost, seasonHeroPlayed,
  seasonHeroPowerFor, seasonHeroRefreshCost, seasonHeroRefreshStarted, seasonHeroRefreshed, seasonHeroShopOpen, seasonHeroShopSize, seasonHeroSold,
  seasonHeroSummoned, seasonHeroTurnEnd, seasonHeroTurnStart, seasonHeroUpgrade, useSeasonHeroPower,
} from './season3-heroes.ts'
import type { SeasonHeroOps, SeasonHeroProgress } from './season3-heroes.ts'
import type { CombatMutation, CombatSideResult } from './combat.ts'
import { activeQuestRewards, questEvents, questRewardSpells, raceLabels, wisdomNeutralShops } from './season3-reward-data.ts'
import type { QuestEvent, QuestProgress, QuestReward } from './season3-reward-data.ts'

export interface OwnedUnit extends UnitView {
  copies: number
  extraCopies?: Record<string, number>
  shiftsInBench?: true
  tripleReward?: true
  purchasedTurn?: number
  gemAttack?: number
  gemHealth?: number
  temporary?: TemporaryBuff
  recruitProgress?: Record<string, number>
  turnProgress?: Record<string, number>
  globalAttack?: number
  globalHealth?: number
  creation?: { primary: string; secondary: string }
  saleBonus?: number
}

type EffectSource = Pick<OwnedUnit, 'id' | 'unitId' | 'golden'>
type EffectTarget = UnitEffect['targets'][number]
type ChoiceRequest = { kind: 'discover'; race: Race; exclude: string } | { kind: 'adapt'; race: Race }
  | { kind: 'seasonDiscover'; filter: RecruitFilter; sourceId?: string; tier?: number }
  | { kind: 'seasonOptions'; options: { id: string; label: string }[]; title: string; action: SeasonOption }
type SeasonOption = { kind: 'conviction'; value: number } | { kind: 'goldSpent'; value: number; targetId: string }
  | { kind: 'quest'; options: Record<string, QuestProgress> } | { kind: 'questReward'; options: Record<string, QuestReward> }
  | { kind: 'prize' | 'spellcraft' | 'secret' | 'heroPower' }
  | { kind: 'battlecryTarget'; unitId: string }
type PendingChoice = {
  request: ChoiceRequest
  remaining: number
  source?: EffectSource
  multiplier?: { source: EffectSource; extraChoices: number }
  reserved?: string[]
}

export interface Player {
  seat: number
  name: string
  kind: PlayerKind
  ready: boolean
  health: number
  armor?: number
  gold: number
  tier: number
  upgradeCost: number | null
  rank: number | null
  frozen: boolean
  shop: (ShopOffer | null)[]
  board: (OwnedUnit | null)[]
  bench: OwnedUnit[]
  heroId?: string
  heroOffers?: string[]
  heroPowerUsed?: true
  heroPurchaseCount?: number
  heroTurnTriggers?: number
  pogosPlayed?: number
  lastCombat?: { won: boolean; opponent: string[]; result?: 'win' | 'tie' | 'loss'; died?: string[]; opponentSeat?: number; warband?: UnitView[] }
  choice?: PendingChoice & { prompt: RecruitChoice }
  effects?: RecruitEffects
  season?: SeasonRecruitState
  seasonHero?: SeasonHeroProgress
  queuedChoices?: PendingChoice[]
}

const adaptOptions: readonly { id: string; label: string; attack?: number; health?: number; keyword?: Keyword; deathrattle?: string }[] = [
  { id: 'flamingClaws', label: '烈焰利爪 · +3 攻击力', attack: 3 },
  { id: 'rockyCarapace', label: '岩质甲壳 · +3 生命值', health: 3 },
  { id: 'volcanicMight', label: '火山之力 · +1/+1', attack: 1, health: 1 },
  { id: 'cracklingShield', label: '爆裂护盾 · 圣盾', keyword: 'shield' },
  { id: 'massive', label: '巨型体态 · 嘲讽', keyword: 'taunt' },
  { id: 'lightningSpeed', label: '闪电之速 · 风怒', keyword: 'windfury' },
  { id: 'poisonSpit', label: '毒液喷吐 · 剧毒', keyword: 'poisonous' },
  { id: 'livingSpores', label: '活性孢子 · 亡语召唤两个 1/1 的植物', deathrattle: 'UNG_999t2' },
]

export function choose<T>(state: MatchState, options: readonly T[]): T {
  const [index, random] = nextInt(state.random, options.length)
  state.random = random
  return options[index]
}

export const deployed = (player: Player) => player.board.filter(unit => unit !== null)
const raceOf = (unit: UnitView) => units[unit.unitId].race
const strength = (unit: UnitView) => unit.attack + unit.health + 1.5 * unit.keywords.length
const effectSource = ({ id, unitId, golden }: OwnedUnit): EffectSource => ({ id, unitId, golden })

export function startingHealth(player: Player) {
  return (player.heroId && heroes[player.heroId]?.health) || economy.startingHealth + (player.heroId === 'stoneMayor' ? 6 : 0)
}

export function resetRecruitEffects(player: Player) {
  if (player.kind === 'human') player.effects = { revision: (player.effects?.revision ?? 0) + 1, events: [] }
}

function recordEffect(player: Player, source: EffectSource, trigger: UnitEffect['trigger'], outcome: UnitEffect['outcome'],
  targets: EffectTarget[] = []) {
  if (player.kind === 'human') {
    player.effects?.events.push({ trigger, outcome, sourceId: source.id, unitId: source.unitId, golden: source.golden, targets })
  }
}

function recordNewAuras(player: Player, before: OwnedUnit[]) {
  const after = deployed(player)
  // Moving an existing formation never changes these auras.
  if (after.length === before.length && after.every(unit => before.includes(unit))) return
  const targetsBySource = new Map<UnitView, EffectTarget[]>()
  for (const target of after) {
    const previous = before.includes(target) ? auraContributions(target, before) : []
    for (const { source, attack, health } of auraContributions(target, after)) {
      const prior = previous.find(contribution => contribution.source === source)
      const attackGain = attack - (prior?.attack ?? 0)
      const healthGain = health - (prior?.health ?? 0)
      if (attackGain <= 0 && healthGain <= 0) continue
      const targets = targetsBySource.get(source) ?? []
      targets.push({ id: target.id, ...(attackGain > 0 && { attackGain }), ...(healthGain > 0 && { healthGain }) })
      targetsBySource.set(source, targets)
    }
  }
  for (const [source, targets] of targetsBySource) recordEffect(player, source, 'aura', 'buff', targets)
}

function statsFor(unitId: string, golden: boolean) {
  const definition = units[unitId]
  const multiplier = golden ? 2 : 1
  const nativeGolden = (definition as UnitDefinition & { nativeGolden?: boolean }).nativeGolden
  return {
    attack: golden ? definition.goldenAttack ?? definition.attack * (nativeGolden ? 1 : multiplier) : definition.attack,
    health: golden ? definition.goldenHealth ?? definition.health * (nativeGolden ? 1 : multiplier) : definition.health,
    keywords: [...(golden ? definition.goldenKeywords ?? definition.keywords ?? [] : definition.keywords ?? [])],
  }
}

function newUnit(state: MatchState, unitId: string, copies: number, golden = false): OwnedUnit {
  return { id: `unit-${++state.nextId}`, unitId, ...statsFor(unitId, golden), golden, copies }
}

export function takeUnit(player: Player, id: string): OwnedUnit | undefined {
  const slot = player.board.findIndex(unit => unit?.id === id)
  if (slot >= 0) {
    const unit = player.board[slot]!
    player.board[slot] = null
    return unit
  }
  const index = player.bench.findIndex(unit => unit.id === id)
  return index < 0 ? undefined : player.bench.splice(index, 1)[0]
}

function matches(player: Player, unitId: string): OwnedUnit[] {
  return [...player.bench, ...deployed(player)].filter(unit => (!unit.golden || unit.temporary?.golden) && !unit.shiftsInBench && !unit.creation && unit.unitId === unitId)
}

const seasonProgress = (player: Player) => player.season ??= {}
const turnProgress = (player: Player) => seasonProgress(player).turn ??= { spent: 0, bought: 0, piratesBought: 0, played: 0, refreshed: 0 }
const handSize = (player: Player) => player.bench.length + (player.season?.spells?.length ?? 0)
const handLimit = (player: Player) => player.season ? HAND_SIZE : BOARD_SIZE
const duplicatesFor = (player: Player, unitId: string, golden = false) => golden ? [] : matches(player, unitId).slice(0, tripleSize(player, unitId) - 1)
const tripleSize = (player: Player, unitId: string) => hasQuestReward(player, 'BG24_Reward_350') ? 2 : recruitEffectsFor(units[unitId])?.combineCount ?? 3
const canTriple = (player: Player, unitId: string, duplicates: OwnedUnit[]) => duplicates.length === tripleSize(player, unitId) - 1

function addExtraCopies(unit: OwnedUnit, unitId: string, copies: number) {
  if (!copies) return
  unit.extraCopies ??= {}
  unit.extraCopies[unitId] = (unit.extraCopies[unitId] ?? 0) + copies
}

function releasePoolCopies(state: MatchState, unitId: string, copies: number) {
  if (copies && Object.hasOwn(state.pool, unitId)) state.pool[unitId] += copies
}

export function returnCopies(state: MatchState, unit: OwnedUnit) {
  releasePoolCopies(state, unit.unitId, unit.copies)
  for (const [unitId, copies] of Object.entries(unit.extraCopies ?? {})) releasePoolCopies(state, unitId, copies)
}

function addKeyword(unit: OwnedUnit, keyword: Keyword) {
  if (unit.keywords.includes(keyword)) return false
  unit.keywords.push(keyword)
  return true
}

function bonusKeywords(unit: OwnedUnit) {
  const base = units[unit.unitId].keywords
  return unit.keywords.filter(keyword => !base?.includes(keyword))
}

export function applyGains(unit: OwnedUnit, attackGain: number, healthGain: number, keywords: readonly Keyword[] = []): EffectTarget | undefined {
  unit.attack += attackGain
  unit.health += healthGain
  const added = keywords.filter(keyword => addKeyword(unit, keyword))
  if (!attackGain && !healthGain && !added.length) return undefined
  return {
    id: unit.id,
    ...(attackGain ? { attackGain } : {}),
    ...(healthGain ? { healthGain } : {}),
    ...(added.length ? { keywords: added } : {}),
  }
}

function combine(state: MatchState, player: Player, unit: OwnedUnit, others: OwnedUnit[]) {
  const golden = newUnit(state, unit.unitId, 0, true)
  if (player.heroId === 'twinRingSmith') applyGains(golden, 1, 2)
  const base = units[unit.unitId]
  const members = [...others, unit]
  for (const member of members) {
    takeUnit(player, member.id)
    golden.attack += member.attack - base.attack - (member.globalAttack ?? 0)
    golden.health += member.health - base.health - (member.globalHealth ?? 0)
    golden.copies += member.copies
    for (const keyword of bonusKeywords(member)) addKeyword(golden, keyword)
    if (member.deathrattles) (golden.deathrattles ??= []).push(...member.deathrattles)
    for (const [unitId, copies] of Object.entries(member.extraCopies ?? {})) addExtraCopies(golden, unitId, copies)
    if (state.activeRaces) {
      golden.gemAttack = (golden.gemAttack ?? 0) + (member.gemAttack ?? 0)
      golden.gemHealth = (golden.gemHealth ?? 0) + (member.gemHealth ?? 0)
      if (member.temporary) {
        const temporary = golden.temporary ??= { attack: 0, health: 0, keywords: [] }
        temporary.attack += member.temporary.attack
        temporary.health += member.temporary.health
        for (const keyword of member.temporary.keywords) {
          if (!temporary.keywords.includes(keyword) && members.every(other => !other.keywords.includes(keyword) || other.temporary?.keywords.includes(keyword))) {
            temporary.keywords.push(keyword)
          }
        }
      }
    }
  }
  if (state.activeRaces) {
    golden.tripleReward = true
    syncGlobalStats(player, golden)
  }
  // Gains from this batch follow the copies that merged into the golden unit.
  if (player.kind === 'human' && player.effects) {
    for (const event of player.effects.events) {
      const merged = event.targets.filter(target => members.some(member => member.id === target.id))
      if (!merged.length) continue
      const attackGain = merged.reduce((sum, target) => sum + (target.attackGain ?? 0), 0)
      const healthGain = merged.reduce((sum, target) => sum + (target.healthGain ?? 0), 0)
      const keywords = [...new Set(merged.flatMap(target => target.keywords ?? []))]
      Object.assign(merged[0], {
        id: golden.id,
        ...(attackGain ? { attackGain } : {}),
        ...(healthGain ? { healthGain } : {}),
        ...(keywords.length ? { keywords } : {}),
      })
      if (merged.length > 1) {
        const duplicates = new Set(merged.slice(1))
        event.targets = event.targets.filter(target => !duplicates.has(target))
      }
    }
  }
  return golden
}

function canReceive(player: Player, copies: OwnedUnit[]) {
  const freed = copies.filter(unit => player.bench.includes(unit)).length
  return handSize(player) - freed < handLimit(player)
}

type OfferBonuses = Pick<ShopOffer, 'attackBonus' | 'healthBonus'>

export function buffOffer(offer: ShopOffer, attack: number, health: number) {
  if (attack) offer.attackBonus = (offer.attackBonus ?? 0) + attack
  if (health) offer.healthBonus = (offer.healthBonus ?? 0) + health
}

export function acquireUnit(state: MatchState, player: Player, unitId: string, copies: number, golden: boolean,
  duplicates: OwnedUnit[], bonus?: OfferBonuses, offer?: ShopOffer) {
  const unit = newUnit(state, unitId, copies, golden)
  unit.attack += bonus?.attackBonus ?? 0
  unit.health += bonus?.healthBonus ?? 0
  if (state.activeRaces) {
    const holder = offer && player.season?.offers?.[offer.id]
    if (holder) {
      const { copies: _copies, attack: _attack, health: _health, ...enchantments } = holder
      Object.assign(unit, structuredClone(enchantments))
    }
    if (offer?.keywords) for (const keyword of offer.keywords) addKeyword(unit, keyword)
    syncGlobalStats(player, unit)
  }
  return canTriple(player, unitId, duplicates) ? combine(state, player, unit, duplicates) : unit
}

export function gainUnit(state: MatchState, player: Player, unitId: string, copies: number, golden = false, bonus?: OfferBonuses,
  offer?: ShopOffer, chain?: Set<string>, combatResolved = false) {
  if (!units[unitId]) return undefined
  if (state.activeRaces) seasonProgress(player)
  const duplicates = duplicatesFor(player, unitId, golden)
  const tripling = canTriple(player, unitId, duplicates)
  if (!canReceive(player, tripling ? duplicates : [])) return undefined
  const unit = acquireUnit(state, player, unitId, copies, golden, duplicates, bonus, offer)
  player.bench.push(unit)
  if (state.activeRaces) emitRecruit(state, player, 'onGain', { subject: unit, duplicate: duplicates.length > 0, chain, combatResolved })
  return unit
}

function combineOwned(state: MatchState, player: Player, unit: OwnedUnit) {
  if (unit.golden || unit.creation || unit.shiftsInBench) return
  const others = matches(player, unit.unitId).filter(ally => ally !== unit).slice(0, tripleSize(player, unit.unitId) - 1)
  if (!canTriple(player, unit.unitId, others) || !canReceive(player, [unit, ...others])) return
  const golden = combine(state, player, unit, others)
  player.bench.push(golden)
  if (state.activeRaces) emitRecruit(state, player, 'onGain', { subject: golden, duplicate: true })
}

function combineOnBoard(state: MatchState, player: Player, unit: OwnedUnit) {
  if (player.board.includes(unit)) combineOwned(state, player, unit)
}

function drawFromPool(state: MatchState, choices: readonly UnitDefinition[]): string {
  const [index, random] = nextInt(state.random, choices.reduce((sum, unit) => sum + state.pool[unit.id], 0))
  state.random = random
  let remaining = index
  for (const unit of choices) {
    remaining -= state.pool[unit.id]
    if (remaining >= 0) continue
    state.pool[unit.id] -= 1
    return unit.id
  }
  throw new Error('Shop pool is inconsistent')
}

export function drawOffer(state: MatchState, tier: number): ShopOffer | null {
  const choices = recruitsFor(state).filter(unit => unit.tier <= tier && state.pool[unit.id] > 0)
  if (!choices.length) return null
  const unitId = drawFromPool(state, choices)
  return { id: `offer-${++state.nextId}`, unitId }
}

export function returnShop(state: MatchState, player: Player) {
  for (const offer of player.shop) if (offer) releaseOffer(state, player, offer)
  player.shop = []
}

export function returnUnfrozenShop(state: MatchState, player: Player) {
  if (player.frozen) return
  if (!state.activeRaces) return returnShop(state, player)
  player.shop = player.shop.map(offer => {
    if (offer?.frozen) return offer
    if (offer) releaseOffer(state, player, offer)
    return null
  })
}

function shopSize(state: MatchState, player: Player) {
  const size = economy.shopSize[player.tier - 1]
  return state.activeRaces ? Math.min(BOARD_SIZE, seasonHeroShopSize(player, size + (player.season?.bonusShopSize ?? 0))) : size
}

export function fillShop(state: MatchState, player: Player) {
  const baseSize = shopSize(state, player)
  const length = state.activeRaces ? Math.max(baseSize, player.shop.findLastIndex(offer => offer !== null) + 1) : baseSize
  const offers: ShopOffer[] = []
  player.shop = Array.from({ length }, (_, slot) => {
    if (player.shop[slot]) return player.shop[slot]
    if (slot >= baseSize) return null
    const offer = drawOffer(state, player.tier)
    if (offer) offers.push(offer)
    return offer
  })
  if (state.activeRaces) {
    for (const offer of offers) emitRecruit(state, player, 'onOffer', { subject: offer })
  }
}

function offerState(player: Player, offer: ShopOffer): SeasonOfferState {
  return (seasonProgress(player).offers ??= {})[offer.id] ??= {}
}

export function offerCopies(state: MatchState, player: Player, offer: ShopOffer): number {
  return player.season?.offers?.[offer.id]?.copies ?? Number(Object.hasOwn(state.pool, offer.unitId))
}

export function releaseOffer(state: MatchState, player: Player, offer: ShopOffer) {
  releasePoolCopies(state, offer.unitId, offerCopies(state, player, offer))
  const reserved = player.season?.offers?.[offer.id]
  for (const [id, count] of Object.entries(reserved?.extraCopies ?? {})) releasePoolCopies(state, id, count)
  if (reserved) delete player.season!.offers![offer.id]
}

export function createOffer(state: MatchState, player: Player, unitId: string, slot?: number,
  bonus?: Partial<ShopOffer>, fromPool = true, copies?: number): ShopOffer | undefined {
  if (!units[unitId]) return undefined
  const reserved = copies ?? (fromPool ? 1 : 0)
  if (fromPool && (!state.pool[unitId] || state.pool[unitId] < reserved)) return undefined
  const empty = player.shop.indexOf(null)
  const nextSlot = slot ?? (empty >= 0 ? empty : player.shop.length)
  if (nextSlot >= BOARD_SIZE) return undefined
  if (fromPool) state.pool[unitId] -= reserved
  const offer = { ...bonus, id: `offer-${++state.nextId}`, unitId }
  player.shop[nextSlot] = offer
  if (state.activeRaces) {
    offerState(player, offer).copies = reserved
    emitRecruit(state, player, 'onOffer', { subject: offer })
  }
  return offer
}

function effectiveOffer(player: Player, offer: ShopOffer) {
  const stats = statsFor(offer.unitId, !!offer.golden)
  const definition = units[offer.unitId]
  const saved = player.season?.offers?.[offer.id]
  const keywords = [...new Set([...stats.keywords, ...(offer.keywords ?? [])])]
  let attack = (saved?.attack ?? stats.attack) + (offer.attackBonus ?? 0)
  let health = (saved?.health ?? stats.health) + (offer.healthBonus ?? 0)
  const { attack: globalAttack, health: globalHealth } = globalStats(player, definition, !!offer.golden)
  attack += globalAttack
  health += globalHealth
  for (const effect of [...(player.season?.gameShopBuffs ?? []), ...(player.season?.turnShopBuffs ?? [])]) {
    if (effect.race && !hasRace(definition, effect.race)) continue
    attack += effect.attack
    health += effect.health
  }
  for (const unit of deployed(player)) {
    const aura = recruitEffectsFor(unit)?.shopAura
    if (!aura || aura.race && !hasRace(definition, aura.race)) continue
    const scale = aura.perRefresh ? player.season?.turn?.refreshed ?? 0 : aura.perKeyword ?
      keywords.filter(keyword => keyword === 'taunt' || keyword === 'shield' || keyword === 'reborn' || keyword === 'windfury' || keyword === 'megaWindfury').length : 1
    attack += effectValue(aura.attack, unit.golden) * scale
    health += effectValue(aura.health, unit.golden) * scale
  }
  const turn = player.season?.turn
  if (hasQuestReward(player, 'BG24_Reward_308')) {
    attack += turn?.refreshed ?? 0
    health += turn?.refreshed ?? 0
  }
  if (hasQuestReward(player, 'BG24_Reward_321') && definition.tier % 2 === (turn?.round ?? 1) % 2) {
    attack += 7
    health += 7
  }
  return { attack: Math.max(0, attack), health: Math.max(1, health), keywords, globalAttack, globalHealth }
}

function priceFor(player: Player, offer: ShopOffer, goldCost?: number): { value: number; type: 'gold' | 'health' } {
  if (goldCost !== undefined) return { value: goldCost, type: 'gold' }
  const value = Math.max(0, (seasonHeroOfferCost(player) ?? economy.buy) - (player.season?.buyDiscount ?? 0))
  return { value, type: recruitEffectsFor(offer)?.cost === 'health' ? 'health' : 'gold' }
}

export function shopViewsFor(state: MatchState, player: Player): Player['shop'] {
  if (!state.activeRaces) return player.shop.map(offer => offer && { ...offer })
  return player.shop.map(offer => {
    if (!offer) return null
    const base = statsFor(offer.unitId, !!offer.golden)
    const { attack, health, keywords } = effectiveOffer(player, offer)
    const price = priceFor(player, offer)
    return {
      ...offer, attackBonus: attack - base.attack, healthBonus: health - base.health,
      keywords, cost: price.value, costType: price.type,
    }
  })
}

function canAfford(player: Player, price: ReturnType<typeof priceFor>): boolean {
  if (price.type === 'gold') return player.gold >= price.value
  return !!player.season?.immuneThisTurn || heroDamageGuard(player) !== undefined || player.health + (player.armor ?? 0) > price.value
}

function offerForPurchase(state: MatchState, player: Player, slot: number, offerId: string, cost?: number): ShopOffer | string {
  if (!Number.isInteger(slot) || slot < 0 || slot >= player.shop.length) return '该商店位置已更新。'
  const offer = player.shop[slot]
  if (!offer || offer.id !== offerId) return '该商店位置已更新。'
  if (state.activeRaces) {
    const price = priceFor(player, offer, cost)
    if (!canAfford(player, price)) return price.type === 'gold' ? '金币不足。' : '生命值不足。'
  } else if (player.gold < (cost ?? economy.buy)) return '金币不足。'
  return offer
}

function purchase(state: MatchState, player: Player, slot: number, offer: ShopOffer, duplicates: OwnedUnit[],
  cost?: number, extraHealth = 0, extraAttack = 0, setStats?: number) {
  if (state.activeRaces) {
    const price = priceFor(player, offer, cost)
    const stats = effectiveOffer(player, offer)
    const base = statsFor(offer.unitId, !!offer.golden)
    const heroBonus = seasonHeroBeforeBuy(player)
    const bonus = {
      attackBonus: (setStats ?? stats.attack) - base.attack - stats.globalAttack + heroBonus.attackBonus + extraAttack,
      healthBonus: (setStats ?? stats.health) - base.health - stats.globalHealth + heroBonus.healthBonus + extraHealth,
    }
    const unit = acquireUnit(state, player, offer.unitId, offerCopies(state, player, offer), !!offer.golden, duplicates, bonus, offer)
    unit.purchasedTurn = state.round
    player.shop[slot] = null
    if (player.season?.offers) delete player.season.offers[offer.id]
    if (price.type === 'health') hurtHero(state, player, unit, 'onBuy', price.value)
    else spendGold(state, player, price.value)
    const turn = turnProgress(player)
    turn.bought += 1
    if (hasRace(units[offer.unitId], 'PIRATE')) turn.piratesBought += 1
    return unit
  }
  const bonus = { ...offer, healthBonus: (offer.healthBonus ?? 0) + extraHealth }
  const purchaseCount = (player.heroPurchaseCount ?? 0) + 1
  const firstDragon = player.heroId === 'dragonScribe' && units[offer.unitId].race === 'DRAGON' && !player.heroTurnTriggers
  if (firstDragon) buffOffer(bonus, 1, 2)
  if (player.heroId === 'greenApprentice' && purchaseCount % 4 === 0) buffOffer(bonus, 2, 1)
  const unit = acquireUnit(state, player, offer.unitId, 1, false, duplicates, bonus)
  if (firstDragon) player.heroTurnTriggers = 1
  if (player.heroId === 'greenApprentice') player.heroPurchaseCount = purchaseCount
  player.gold -= cost ?? economy.buy
  player.shop[slot] = null
  return unit
}

function bought(state: MatchState, player: Player, offer: ShopOffer, unit: OwnedUnit, duplicates: OwnedUnit[]) {
  if (!state.activeRaces) return
  emitRecruit(state, player, 'onGain', { subject: unit, duplicate: duplicates.length > 0 })
  emitRecruit(state, player, 'onBuy', { subject: unit })
  seasonHeroBought(state, player, offer, unit, seasonHeroOps(state, player))
}

export function buy(state: MatchState, player: Player, slot: number, offerId: string, cost?: number, extraHealth = 0,
  extraAttack = 0, setStats?: number): string | null {
  const offer = offerForPurchase(state, player, slot, offerId, cost)
  if (typeof offer === 'string') return offer
  const duplicates = duplicatesFor(player, offer.unitId, !!offer.golden)
  if (!canReceive(player, canTriple(player, offer.unitId, duplicates) ? duplicates : [])) return '待命区已满。'
  const unit = purchase(state, player, slot, offer, duplicates, cost, extraHealth, extraAttack, setStats)
  player.bench.push(unit)
  bought(state, player, offer, unit, duplicates)
  return null
}

function applyBuff(state: MatchState, player: Player, source: OwnedUnit, effect: BuffEffect, trigger: UnitEffect['trigger'],
  subject?: OwnedUnit) {
  const allies = deployed(player)
  const others = allies.filter(ally => ally !== source)
  const target = effect.target
  let targets: OwnedUnit[]
  if (target === 'self') targets = [source]
  else if (target === 'subject') targets = subject ? [subject] : []
  else if (target === 'adjacent') targets = adjacentUnits(player.board, player.board.indexOf(source))
  else if (target === 'allAllies') targets = allies
  else if (target === 'taunts') targets = allies.filter(ally => ally.keywords.includes('taunt'))
  else if (target === 'randomAlly') targets = others.length ? [choose(state, others)] : []
  else if ('oneEach' in target) {
    targets = target.oneEach.flatMap(race => {
      const eligible = allies.filter(ally => raceOf(ally) === race)
      return eligible.length ? [choose(state, eligible)] : []
    })
  } else if (target.mode === 'chosen') targets = subject && allies.includes(subject) ? [subject] : []
  else {
    const eligible = (target.others ? others : allies).filter(ally => raceOf(ally) === target.race)
    targets = target.mode === 'random' && eligible.length ? [choose(state, eligible)] : eligible
  }

  let scale = 1
  if (effect.scale === 'friendlyDragons') scale = allies.filter(ally => raceOf(ally) === 'DRAGON').length
  if (effect.scale === 'pastPogos') scale = player.pogosPlayed ?? 0
  if (effect.scale === 'damageTaken') scale = startingHealth(player) - player.health
  const attack = effectValue(effect.attack, source.golden) * scale
  const health = effectValue(effect.health, source.golden) * scale
  const keywords = effect.keyword ? [effect.keyword] : []
  const gains = targets.flatMap(ally => applyGains(ally, attack, health, keywords) ?? [])
  if (gains.length) recordEffect(player, source, trigger, 'buff', gains)
  return gains.length > 0
}

function summoned(state: MatchState, player: Player, subject: OwnedUnit) {
  if (state.activeRaces) {
    emitRecruit(state, player, 'onSummon', { subject })
    seasonHeroSummoned(player, subject, seasonHeroOps(state, player))
    return
  }
  for (const ally of deployed(player)) {
    const trigger = units[ally.unitId].effects?.onSummon
    if (ally !== subject && trigger && !trigger.combatOnly && trigger.race === raceOf(subject)) {
      applyBuff(state, player, ally, trigger.buff, 'onSummon', subject)
    }
  }
}

function summon(state: MatchState, player: Player, source: OwnedUnit, effect: SummonEffect, slot: number) {
  if (typeof effect.pool !== 'object') throw new Error('Recruit summons must specify a unit')
  const board = player.board
  const multipliers = summonMultipliers(deployed(player))
  const count = effectValue(effect.count, source.golden)
  let nextSlot = slot + 1

  function insert(token: OwnedUnit, origin: OwnedUnit, trigger: 'battlecry' | 'summonMultiplier') {
    const right = board.indexOf(null, nextSlot)
    if (right >= 0) {
      for (let empty = right; empty > nextSlot; empty -= 1) board[empty] = board[empty - 1]
    } else {
      nextSlot -= 1
      const left = board.lastIndexOf(null, nextSlot)
      for (let empty = left; empty < nextSlot; empty += 1) board[empty] = board[empty + 1]
    }
    board[nextSlot] = token
    recordEffect(player, origin, trigger, 'summon', [{ id: token.id }])
    summoned(state, player, token)
    combineOnBoard(state, player, token)
    if (board[nextSlot] === token) nextSlot += 1
  }

  let summonedCount = 0
  for (; summonedCount < count && board.includes(null); summonedCount += 1) {
    const token = newUnit(state, effect.pool.unitId, 0, !!effect.pool.golden && source.golden)
    insert(token, source, 'battlecry')
    // Khadgar copies the original's summon buffs before the copy triggers those buffs again.
    copySummon(token, multipliers, (original, multiplier) => {
      if (!board.includes(null)) return undefined
      const copy = { ...original, id: `unit-${++state.nextId}`, keywords: [...original.keywords] }
      insert(copy, multiplier, 'summonMultiplier')
      return copy
    })
  }
  return summonedCount > 0
}

function heroDamageGuard(player: Player) {
  return deployed(player).find(ally => units[ally.unitId].effects?.aura?.heroImmune || rawUnitId(ally) === 'BG21_039' ||
    (recruitEffectsFor(ally)?.replaceHeroDamage && (ally.turnProgress?.heroDamage ?? 0) < 2))
}

export function hurtHero(state: MatchState, player: Player, source: OwnedUnit | undefined,
  trigger: 'battlecry' | 'onPlay' | 'onBuy' | 'heroPower', amount: number) {
  if (!amount || player.season?.immuneThisTurn) return false
  const allies = deployed(player)
  const guardian = state.activeRaces ? heroDamageGuard(player) : allies.find(ally => units[ally.unitId].effects?.aura?.heroImmune)
  if (guardian) {
    const replacement = state.activeRaces && recruitEffectsFor(guardian)?.replaceHeroDamage
    if (replacement) {
      const progress = guardian.turnProgress ??= {}
      progress.heroDamage = (progress.heroDamage ?? 0) + 1
      const gain = effectValue(replacement, guardian.golden)
      buffRecruitTarget(state, player, guardian, gain, gain, [], false, guardian, 'onHeroDamage')
    } else if (player.health > 0) recordEffect(player, guardian, 'heroImmune', 'action')
    return false
  }
  const progress = player.season
  const ice = progress?.secrets?.indexOf('TB_Bacon_Secrets_12') ?? -1
  if (ice >= 0 && amount >= player.health + (player.armor ?? 0)) {
    progress!.secrets!.splice(ice, 1)
    progress!.immuneThisTurn = true
    recordEffect(player, cardSource(state, 'TB_Bacon_Secrets_12'), 'heroPower', 'action')
    return false
  }
  const health = player.health
  if (state.activeRaces && player.armor) {
    const stopped = Math.min(player.armor, amount)
    player.armor -= stopped
    amount -= stopped
  }
  player.health = Math.max(0, player.health - amount)
  const damaged = player.health < health
  if (damaged && source) recordEffect(player, source, trigger, 'damage')
  for (const ally of allies) {
    const effect = units[ally.unitId].effects?.onHeroDamage
    if (effect) applyBuff(state, player, ally, effect, 'onHeroDamage')
  }
  return damaged
}

function offerChoice(state: MatchState, player: Player, choice: PendingChoice, announce = true) {
  const { request, remaining, source } = choice
  if (remaining <= 0 || (request.kind === 'seasonOptions' && !request.options.length)) return
  let prompt: RecruitChoice
  if (request.kind === 'seasonDiscover') {
    const candidates = recruitCandidates(state, player, request.filter, request.sourceId, request.tier)
      .filter(unit => canReceiveUnit(player, unit.id))
    if (!candidates.length) return
    const picked = sample(state, candidates, 3)
    choice.reserved = []
    if ((request.filter.source ?? 'pool') === 'pool') {
      for (const unit of picked) {
        state.pool[unit.id] -= 1
        choice.reserved.push(unit.id)
      }
    }
    prompt = { id: `choice-${++state.nextId}`, kind: 'discover', options: picked.map(unit => ({ id: unit.id, unitId: unit.id })) }
  } else if (request.kind === 'seasonOptions') {
    prompt = { id: `choice-${++state.nextId}`, kind: 'options', title: request.title, options: request.options }
  } else if (request.kind === 'discover') {
    const available = recruitUnits.filter(unit => unit.id !== request.exclude && unit.race === request.race &&
      state.pool[unit.id] > 0 && canReceive(player, matches(player, unit.id).slice(0, 2)))
    if (!available.length) return
    const options: { id: string; unitId: string }[] = []
    while (options.length < 3 && available.length) {
      const unit = choose(state, available)
      available.splice(available.indexOf(unit), 1)
      state.pool[unit.id] -= 1
      options.push({ id: unit.id, unitId: unit.id })
    }
    prompt = { id: `choice-${++state.nextId}`, kind: 'discover', options }
  } else {
    if (!deployed(player).some(ally => raceOf(ally) === request.race)) return
    const available = [...adaptOptions]
    const options = Array.from({ length: 3 }, () => {
      const { id, label } = choose(state, available)
      available.splice(available.findIndex(option => option.id === id), 1)
      return { id, label }
    })
    prompt = { id: `choice-${++state.nextId}`, kind: 'adapt', options }
  }
  player.choice = { ...choice, prompt }
  if (source && announce) recordEffect(player, source, prompt.kind === 'adapt' ? 'adapt' : 'discover', 'action')
}

function returnChoice(state: MatchState, player: Player, keep?: string) {
  const { prompt, reserved } = player.choice ?? {}
  if (prompt?.kind === 'discover') {
    for (const option of prompt.options) {
      if (option.id !== keep && (!reserved || reserved.includes(option.unitId))) releasePoolCopies(state, option.unitId, 1)
    }
  }
  delete player.choice
}

function chooseOption(state: MatchState, player: Player, choiceId: string, optionId: string, announceNext = true): string | null {
  const choice = player.choice
  if (!choice || choice.prompt.id !== choiceId || !choice.prompt.options.some(option => option.id === optionId)) {
    return '这个选项已失效。'
  }
  const { prompt, request, source, multiplier, remaining } = choice
  const targets: EffectTarget[] = []
  if (prompt.kind === 'discover') {
    const { unitId } = prompt.options.find(option => option.id === optionId)!
    const unit = gainUnit(state, player, unitId, Number(!choice.reserved || choice.reserved.includes(unitId)))
    if (!unit) return '待命区已满。'
    targets.push({ id: unit.id })
    if (state.activeRaces) emitRecruit(state, player, 'onDiscover', { subject: unit })
  } else if (request.kind === 'seasonOptions') {
    resolveRecruitOption(state, player, optionId, request.action, source)
  } else if (request.kind === 'adapt') {
    const option = adaptOptions.find(adapt => adapt.id === optionId)!
    for (const ally of deployed(player)) {
      if (raceOf(ally) !== request.race) continue
      const gain = applyGains(ally, option.attack ?? 0, option.health ?? 0, option.keyword ? [option.keyword] : [])
      if (option.deathrattle) (ally.deathrattles ??= []).push({ unitId: option.deathrattle, golden: false })
      if (gain || option.deathrattle) targets.push(gain ?? { id: ally.id })
    }
  }
  const appliedMultiplier = multiplier && remaining <= multiplier.extraChoices && targets.length > 0
  if (source && targets.length && prompt.kind !== 'options') {
    recordEffect(player, source, prompt.kind, prompt.kind === 'discover' ? 'summon' : 'buff', targets)
    if (appliedMultiplier) recordEffect(player, multiplier.source, 'battlecryMultiplier', 'action')
  }
  returnChoice(state, player, optionId)
  offerChoice(state, player, { request, source, multiplier: appliedMultiplier ? undefined : multiplier, remaining: remaining - 1 }, announceNext)
  if (state.activeRaces) nextRecruitChoice(state, player, announceNext)
  return null
}

function finishChoices(state: MatchState, player: Player) {
  if (state.activeRaces) nextRecruitChoice(state, player, false)
  while (player.choice) {
    const { id, options } = player.choice.prompt
    if (chooseOption(state, player, id, options[0].id, false)) {
      returnChoice(state, player)
      if (state.activeRaces) nextRecruitChoice(state, player, false)
    }
  }
}

function copyOpponent(state: MatchState, player: Player, source: OwnedUnit, count: number) {
  const army = player.lastCombat?.opponent.filter(unitId => !source.golden || unitId !== source.unitId) ?? []
  if (!army.length) return false
  let applied = false
  for (let i = 0; i < count; i += 1) {
    const unitId = choose(state, army)
    const copies = state.pool[unitId] > 0 ? 1 : 0
    const unit = gainUnit(state, player, unitId, copies, source.golden)
    if (!unit) break
    if (copies) state.pool[unitId] -= copies
    recordEffect(player, source, 'battlecry', 'summon', [{ id: unit.id }])
    applied = true
  }
  return applied
}

function battlecry(state: MatchState, player: Player, unit: OwnedUnit, effect: NonNullable<UnitEffects['battlecry']>,
  slot: number, target?: OwnedUnit): PendingChoice | undefined {
  let repeats = 1
  let multiplier: OwnedUnit | undefined
  for (const ally of deployed(player)) {
    const count = effectValue(units[ally.unitId].effects?.multipliers?.battlecry, ally.golden)
    if (count <= repeats) continue
    repeats = count
    multiplier = ally
  }
  if (effect.kind === 'discover' || effect.kind === 'adapt') {
    if (effect.kind === 'discover' && !deployed(player).some(ally => ally !== unit && raceOf(ally) === effect.race)) return
    const request: ChoiceRequest = effect.kind === 'discover' ? { kind: 'discover', race: effect.race, exclude: unit.unitId }
      : { kind: 'adapt', race: effect.race }
    const count = effectValue(effect.count, unit.golden)
    return {
      request, remaining: count * repeats, source: effectSource(unit),
      ...(multiplier ? { multiplier: { source: effectSource(multiplier), extraChoices: count * (repeats - 1) } } : {}),
    }
  }
  let multiplied = false
  for (let i = 0; i < repeats && player.health > 0; i += 1) {
    let applied = false
    if (effect.kind === 'buff') applied = applyBuff(state, player, unit, effect, 'battlecry', target)
    else if (effect.kind === 'summon') applied = summon(state, player, unit, effect, slot)
    else if (effect.kind === 'heroDamage') applied = hurtHero(state, player, unit, 'battlecry', effectValue(effect.amount, unit.golden))
    else if (effect.kind === 'copyOpponent') applied = copyOpponent(state, player, unit, effectValue(effect.count, unit.golden))
    if (multiplier && i > 0 && applied && !multiplied) {
      recordEffect(player, multiplier, 'battlecryMultiplier', 'action', [{ id: unit.id }])
      multiplied = true
    }
  }
}

function magnetize(player: Player, unit: OwnedUnit, host: OwnedUnit) {
  const gain = applyGains(host, unit.attack, unit.health, unit.keywords.filter(keyword => keyword !== 'magnetic'))
  if (units[unit.unitId].effects?.deathrattle) {
    (host.deathrattles ??= []).push({ unitId: unit.unitId, golden: unit.golden })
  }
  if (unit.deathrattles) (host.deathrattles ??= []).push(...unit.deathrattles)
  addExtraCopies(host, unit.unitId, unit.copies)
  for (const [unitId, copies] of Object.entries(unit.extraCopies ?? {})) addExtraCopies(host, unitId, copies)
  if (player.season) {
    host.gemAttack = (host.gemAttack ?? 0) + (unit.gemAttack ?? 0)
    host.gemHealth = (host.gemHealth ?? 0) + (unit.gemHealth ?? 0)
    if (unit.temporary) {
      const temporary = host.temporary ??= { attack: 0, health: 0, keywords: [] }
      temporary.attack += unit.temporary.attack
      temporary.health += unit.temporary.health
      temporary.keywords.push(...unit.temporary.keywords.filter(keyword => gain?.keywords?.includes(keyword)))
    }
    if (hasNativeDeathrattle(unit) && !units[unit.unitId].effects?.deathrattle) (host.deathrattles ??= []).push({ unitId: unit.unitId, golden: unit.golden })
  }
  recordEffect(player, unit, 'magnetic', gain ? 'buff' : 'action', [gain ?? { id: host.id }])
}

function battlecryTargets(board: Player['board'], unitId: string) {
  const effect = units[unitId].effects?.battlecry
  const scope = effect?.kind === 'buff' ? effect.target : undefined
  return typeof scope === 'object' && 'mode' in scope && scope.mode === 'chosen'
    ? board.filter((ally): ally is OwnedUnit => ally !== null && raceOf(ally) === scope.race)
    : []
}

function selectBattlecryTarget<T extends RecruitTarget>(eligible: T[], targetId?: string): T | string | undefined {
  const target = eligible.find(ally => ally.id === targetId)
  if (eligible.length && !target) return '请选择符合条件的友方随从。'
  if (targetId !== undefined && !target) return '该战吼目标无效。'
  return target
}

function magneticHost(unitId: string, host: OwnedUnit | null | undefined) {
  const definition = host && units[host.unitId]
  if (!definition || !host) return undefined
  const source = rawUnitId({ unitId })
  return hasRace(definition, 'MECHANICAL') || /^BG25_807t[23]?$/.test(source) && hasRace(definition, 'DEMON') ? host : undefined
}

function targetsForBattlecry(state: MatchState, player: Player, board: Player['board'], unitId: string, golden: boolean,
  excludedId?: string, creation?: OwnedUnit['creation']): RecruitTarget[] {
  if (!state.activeRaces) return battlecryTargets(board, unitId)
  const filter = recruitEffectsFor(units[creation?.secondary ?? unitId])?.target
  if (!filter || filter.onlyNormalSource && golden) return []
  return targetsMatching(player, filter, board, excludedId)
}

export function benchPlayTargetsFor(state: MatchState, player: Player): Snapshot['you']['benchPlayTargets'] {
  if (!state.activeRaces || state.phase !== 'recruit') return undefined
  return Object.fromEntries(player.bench.flatMap(unit => {
    const targets = targetsForBattlecry(state, player, player.board, unit.unitId, unit.golden, unit.id, unit.creation)
    if (!targets.length) return []
    return [[unit.id, targets.map(target => target.id)]]
  }))
}

function planShopPlay(state: MatchState, player: Player, offer: ShopOffer, duplicates: OwnedUnit[]) {
  // The purchased unit plays after any golden merge removes its board copies.
  const tripling = canTriple(player, offer.unitId, duplicates)
  const board = player.board.map(ally => tripling && ally && duplicates.includes(ally) ? null : ally)
  return { board, slot: board.indexOf(null), targets: targetsForBattlecry(state, player, board, offer.unitId, !!offer.golden || tripling, offer.id) }
}

function magneticOffer(player: Player, offer: ShopOffer, duplicates: OwnedUnit[]) {
  const definition = units[offer.unitId]
  if (offer.keywords?.includes('magnetic')) return true
  if (!canTriple(player, offer.unitId, duplicates) && !offer.golden) return !!definition.keywords?.includes('magnetic')
  const keywords = definition.goldenKeywords ?? definition.keywords
  return !!keywords?.includes('magnetic') || duplicates.some(unit => bonusKeywords(unit).includes('magnetic'))
}

export function shopActionsFor(state: MatchState, player: Player, now: number): Snapshot['you']['shopActions'] {
  if (state.phase !== 'recruit') return undefined
  const canPurchase = state.deadline !== null && now < state.deadline &&
    player.kind === 'human' && !player.ready && player.rank === null && !recruitChoiceFor(player) &&
    (!state.activeRaces || !heroSkipsRecruit(state, player))
  const actions: NonNullable<Snapshot['you']['shopActions']> = {}
  for (const offer of player.shop) {
    if (!offer) continue
    if (!canPurchase || !(state.activeRaces ? canAfford(player, priceFor(player, offer)) : player.gold >= economy.buy)) {
      actions[offer.id] = { canBuy: false }
      continue
    }
    const duplicates = duplicatesFor(player, offer.unitId, !!offer.golden)
    const canBuy = canReceive(player, canTriple(player, offer.unitId, duplicates) ? duplicates : [])
    const { board, slot, targets } = planShopPlay(state, player, offer, duplicates)
    let play: ShopPlay | undefined
    if (slot >= 0) play = { kind: 'deploy', slot, targetIds: targets.map(unit => unit.id) }
    else if (magneticOffer(player, offer, duplicates)) {
      const slots = board.flatMap((unit, index) => magneticHost(offer.unitId, unit) ? [index] : [])
      if (slots.length) play = { kind: 'magnetic', slots }
    }
    actions[offer.id] = { canBuy, ...(play && { play }) }
  }
  return actions
}

function buyAndPlay(state: MatchState, player: Player, { slot, offerId, playSlot, targetId, magnetic }:
  Extract<RecruitCommand, { type: 'BuyAndPlayUnit' }>): string | null {
  const offer = offerForPurchase(state, player, slot, offerId)
  if (typeof offer === 'string') return offer
  if (!Number.isInteger(playSlot) || playSlot < 0 || playSlot >= BOARD_SIZE) return '无效的站位。'
  const duplicates = duplicatesFor(player, offer.unitId, !!offer.golden)
  const plan = planShopPlay(state, player, offer, duplicates)
  const host = magnetic ? magneticHost(offer.unitId, plan.board[playSlot]) : undefined
  if (magnetic) {
    if (!state.activeRaces && plan.slot >= 0) return '有空位时请直接上场。'
    if (!host || !magneticOffer(player, offer, duplicates)) return '磁力只能合体到友方机械。'
    if (state.activeRaces && plan.slot < 0 && !/^BG25_807t[23]?$/.test(rawUnitId(offer))) return '棋盘已满。'
  } else if (plan.board[playSlot]) return '该站位已有随从。'
  const target = selectBattlecryTarget(plan.targets, targetId)
  if (typeof target === 'string') return target

  return withRecruitEffects(player, () => {
    const unit = purchase(state, player, slot, offer, duplicates)
    bought(state, player, offer, unit, duplicates)
    resolvePlay(state, player, unit, playSlot, target, host)
    return null
  })
}

function play(state: MatchState, player: Player, { unitId, slot, targetId, magnetic }: Extract<RecruitCommand, { type: 'PlayUnit' }>): string | null {
  const index = player.bench.findIndex(unit => unit.id === unitId)
  if (index < 0) return '待命区没有这名随从。'
  const unit = player.bench[index]
  const host = magnetic ? magneticHost(unit.unitId, player.board[slot]) : undefined
  if (magnetic) {
    if (!host || !unit.keywords.includes('magnetic')) return '磁力只能合体到友方机械。'
    if (state.activeRaces && !player.board.includes(null) && !/^BG25_807t[23]?$/.test(rawUnitId(unit))) return '棋盘已满。'
  } else if (player.board[slot]) return '该站位已有随从。'

  const target = selectBattlecryTarget(targetsForBattlecry(state, player, player.board, unit.unitId, unit.golden, unit.id, unit.creation), targetId)
  if (typeof target === 'string') return target
  player.bench.splice(index, 1)
  resolvePlay(state, player, unit, slot, target, host)
  return null
}

function resolvePlay(state: MatchState, player: Player, unit: OwnedUnit, slot: number, target: RecruitTarget | undefined,
  host?: OwnedUnit) {
  delete unit.shiftsInBench
  if (host) magnetize(player, unit, host)
  else {
    player.board[slot] = unit
    summoned(state, player, unit)
  }
  if (state.activeRaces) {
    const turn = turnProgress(player)
    turn.played += 1
    if (hasRace(units[unit.unitId], 'PIRATE')) seasonProgress(player).playedPirates = (player.season?.playedPirates ?? 0) + 1
    runSeasonBattlecry(state, player, unit, target)
    if (player.health <= 0) return
    emitRecruit(state, player, 'onPlay', { subject: unit })
    seasonHeroPlayed(player, unit, seasonHeroOps(state, player))
    if (!host && player.board.includes(unit)) createSpellcraft(state, player, unit)
    if (unit.tripleReward) {
      delete unit.tripleReward
      addSpell(state, player, 'TB_BaconShop_Triples_01', { tier: Math.min(6, player.tier + 1), unitId: unit.unitId })
    }
    combineOnBoard(state, player, unit)
    return
  }
  const effects = units[unit.unitId].effects
  const action = effects?.battlecry
  const choice = action && battlecry(state, player, unit, action, slot, target && isOwned(target) ? target : undefined)
  if (action?.kind === 'buff' && action.scale === 'pastPogos') player.pogosPlayed = (player.pogosPlayed ?? 0) + 1
  for (const ally of deployed(player)) {
    if (player.health === 0) break
    const trigger = units[ally.unitId].effects?.onPlay
    if (!trigger) continue
    const { condition } = trigger
    const triggered = typeof condition === 'object' ? condition.race === raceOf(unit)
      : !!effects?.[condition] || (condition === 'deathrattle' && !!unit.deathrattles?.length)
    if (!triggered) continue
    hurtHero(state, player, ally, 'onPlay', effectValue(trigger.heroDamage, ally.golden))
    applyBuff(state, player, ally, trigger.buff, 'onPlay', unit)
  }
  combineOnBoard(state, player, unit)
  if (choice) offerChoice(state, player, choice)
}

export function recruit(state: MatchState, player: Player, command: RecruitCommand): string | null {
  if (command.type !== 'ChooseOption' && recruitChoiceFor(player)) return '请先完成当前选择。'
  if (state.activeRaces && command.type !== 'ChooseOption' && heroSkipsRecruit(state, player)) return '本回合无法招募。'
  if (command.type === 'BuyAndPlayUnit') return buyAndPlay(state, player, command)
  return withRecruitEffects(player, () => resolveRecruitCommand(state, player, command))
}

function withRecruitEffects(player: Player, resolve: () => string | null) {
  const previous = player.effects
  const before = player.kind === 'human' ? deployed(player) : undefined
  resetRecruitEffects(player)
  const reason = resolve()
  if (before) {
    if (reason === null) recordNewAuras(player, before)
    else if (previous) player.effects = previous
    else delete player.effects
  }
  return reason
}

export function sell(state: MatchState, player: Player, unitId: string, extraGold = 0): string | null {
  if (state.activeRaces && !player.board.some(unit => unit?.id === unitId)) return '只能出售已上阵随从。'
  const unit = takeUnit(player, unitId)
  if (!unit) return '找不到要出售的随从。'
  returnCopies(state, unit)
  player.gold += sellValueFor(player, unit) + extraGold
  if (state.activeRaces) {
    runRecruitActions(state, player, unit, recruitEffectsFor(unit)?.sell, {}, 'sell')
    emitRecruit(state, player, 'onSell', { subject: unit })
    seasonHeroSold(state, player, seasonHeroOps(state, player))
    return null
  }
  if (player.heroId === 'granaryClerk') {
    player.heroTurnTriggers = (player.heroTurnTriggers ?? 0) + 1
    if (player.heroTurnTriggers === 2) player.gold += 1
  }
  const effect = units[unit.unitId].effects?.sell
  if (effect) {
    const attackGain = effectValue(effect.attack, unit.golden)
    const healthGain = effectValue(effect.health, unit.golden)
    const targets: EffectTarget[] = []
    for (const offer of player.shop) {
      if (!offer) continue
      buffOffer(offer, attackGain, healthGain)
      if (attackGain || healthGain) targets.push({ id: offer.id, ...(attackGain && { attackGain }), ...(healthGain && { healthGain }) })
    }
    if (targets.length) recordEffect(player, unit, 'sell', 'buff', targets)
  }
  return null
}

export function refreshShop(state: MatchState, player: Player) {
  player.frozen = false
  returnShop(state, player)
  fillShop(state, player)
}

export function finishShopOpening(state: MatchState, player: Player) {
  if (!state.activeRaces) return
  seasonHeroShopOpen(state, player, seasonHeroOps(state, player))
  for (const unit of deployed(player)) {
    const extra = recruitEffectsFor(unit)?.extraOffers
    if (!extra) continue
    for (let i = 0; i < valueFor(unit, extra.count); i += 1) {
      const options = recruitCandidates(state, player, { race: extra.race, atOrBelowTier: true })
      if (options.length) createOffer(state, player, choose(state, options).id, undefined, extra.frozen ? { frozen: true } : undefined)
    }
  }
}

function canReceiveOffer(player: Player, unitId: string) {
  return canReceive(player, matches(player, unitId).slice(0, 2))
}

function prospectChoices(state: MatchState, player: Player) {
  return recruitUnits.filter(unit => unit.tier === player.tier && state.pool[unit.id] > 0 && canReceiveOffer(player, unit.id))
}

function heroPowerTargets(player: Player): string[] {
  const board = deployed(player)
  switch (player.heroId) {
    case 'forgeForeman': return board.filter(unit => raceOf(unit) === 'MECHANICAL').map(unit => unit.id)
    case 'mossTracker': return board.filter(unit => raceOf(unit) === 'BEAST').map(unit => unit.id)
    case 'shoalDispatcher': return board.filter(unit => raceOf(unit) === 'MURLOC').map(unit => unit.id)
    case 'ashBinder': return board.filter(unit => raceOf(unit) === 'DEMON').map(unit => unit.id)
    case 'towerGuard': return board.filter(unit => !unit.keywords.includes('taunt')).map(unit => unit.id)
    case 'shieldWeaver': return board.filter(unit => units[unit.unitId].tier <= 2 && !unit.keywords.includes('shield')).map(unit => unit.id)
    case 'starSmith': return player.shop.flatMap(offer => offer && units[offer.unitId].tier === player.tier ? [offer.id] : [])
    case 'warehouseBroker': return player.shop.flatMap(offer =>
      offer && units[offer.unitId].tier === 1 && canReceiveOffer(player, offer.unitId) ? [offer.id] : [])
    case 'copperAppraiser': return [...board, ...player.bench].map(unit => unit.id)
    default: return []
  }
}

export function heroPowerFor(state: MatchState, player: Player, now?: number): HeroPowerView | undefined {
  if (state.activeRaces) {
    const view = seasonHeroPowerFor(state, player, seasonHeroOps(state, player))
    if (view && (recruitChoiceFor(player) || (now !== undefined && (state.deadline === null || now >= state.deadline)))) {
      return { ...view, targetIds: [], canUse: false }
    }
    return view
  }
  const hero = player.heroId && heroes[player.heroId]
  if (state.phase !== 'recruit' || !hero || hero.kind !== 'active') return undefined
  const used = !!player.heroPowerUsed
  const unavailable = { used, canUse: false, targetIds: [] }
  if (used || player.ready || player.rank !== null || player.health <= 0 || player.choice || player.gold < hero.cost) return unavailable
  if (hero.target !== 'none') {
    const targetIds = heroPowerTargets(player)
    return { used, canUse: targetIds.length > 0, targetIds }
  }
  const canUse = hero.id === 'alleyKeeper' ? (player.upgradeCost ?? 0) >= 2
    : hero.id === 'wellProspector' ? prospectChoices(state, player).length > 0
    : player.shop.some(Boolean) || recruitUnits.some(unit => unit.tier <= player.tier && state.pool[unit.id] > 0)
  return { used, canUse, targetIds: [] }
}

function useHeroPower(state: MatchState, player: Player, targetId?: string): string | null {
  const hero = player.heroId && heroes[player.heroId]
  if (!hero || hero.kind !== 'active') return '当前英雄没有主动技能。'
  if (player.heroPowerUsed) return '本回合已使用英雄技能。'
  if (player.gold < hero.cost) return '金币不足。'
  const power = heroPowerFor(state, player)
  if (hero.target === 'none' ? targetId !== undefined : !targetId || !power?.targetIds.includes(targetId)) {
    return '英雄技能目标无效或已更新。'
  }
  if (!power?.canUse) return '当前无法使用英雄技能。'

  if (hero.id === 'warehouseBroker') {
    const reason = buy(state, player, player.shop.findIndex(offer => offer?.id === targetId), targetId!, hero.cost, 1)
    if (reason) return reason
  } else if (hero.id === 'copperAppraiser') {
    const reason = sell(state, player, targetId!, 1)
    if (reason) return reason
  } else {
    switch (hero.id) {
      case 'forgeForeman':
      case 'mossTracker':
      case 'shoalDispatcher':
      case 'ashBinder':
      case 'towerGuard':
      case 'shieldWeaver': {
        const slot = player.board.findIndex(unit => unit?.id === targetId)
        const unit = player.board[slot]!
        if (hero.id === 'forgeForeman') applyGains(unit, 2, 1)
        if (hero.id === 'mossTracker') applyGains(unit, 1, 2)
        if (hero.id === 'shoalDispatcher') applyGains(unit, 1, 1)
        if (hero.id === 'ashBinder') applyGains(unit, 3, player.board.slice(slot + 1).some(Boolean) ? 0 : 1)
        if (hero.id === 'towerGuard') applyGains(unit, 0, 2, ['taunt'])
        if (hero.id === 'shieldWeaver') addKeyword(unit, 'shield')
        if (hero.id === 'mossTracker' || hero.id === 'shoalDispatcher') {
          const adjacent = adjacentUnits(player.board, slot).filter(ally => raceOf(ally) === raceOf(unit))
          for (const ally of adjacent) {
            if (hero.id === 'mossTracker') applyGains(ally, 0, 1)
            else applyGains(ally, 1, 0)
          }
        }
        break
      }
      case 'starSmith': buffOffer(player.shop.find(offer => offer?.id === targetId)!, 2, 2); break
      case 'fogGuide': {
        refreshShop(state, player)
        const first = player.shop.find(offer => offer !== null)
        if (first) buffOffer(first, 1, 2)
        break
      }
      case 'alleyKeeper': player.upgradeCost! -= 2; break
      case 'wellProspector': {
        const unitId = drawFromPool(state, prospectChoices(state, player))
        gainUnit(state, player, unitId, 1)
        break
      }
    }
    player.gold -= hero.cost
  }
  player.heroPowerUsed = true
  return null
}

function resolveRecruitCommand(state: MatchState, player: Player, command: Exclude<RecruitCommand, { type: 'BuyAndPlayUnit' }>): string | null {
  switch (command.type) {
    case 'ChooseOption': {
      if (state.activeRaces && !player.choice && seasonHeroChoiceFor(player)) {
        const reason = resolveSeasonHeroChoice(state, player, seasonHeroOps(state, player), command.choiceId, command.optionId)
        if (!reason) nextRecruitChoice(state, player)
        return reason
      }
      return chooseOption(state, player, command.choiceId, command.optionId)
    }
    case 'UseHeroPower': {
      if (!state.activeRaces) return useHeroPower(state, player, command.targetId)
      const cost = heroPowerFor(state, player)?.cost ?? 0
      const reason = useSeasonHeroPower(state, player, seasonHeroOps(state, player), command.targetId, command.secondTargetId)
      if (!reason) {
        if (cost) recordGoldSpent(state, player, cost)
        emitRecruit(state, player, 'heroPower', {})
      }
      return reason
    }
    case 'BuyBuddy': return state.activeRaces ? buyBuddy(state, player) : '当前对局没有伙伴。'
    case 'CastSpell': return state.activeRaces ? castSpell(state, player, command.spellId, command.targetId) : '当前对局没有法术。'
    case 'BuyUnit': return buy(state, player, command.slot, command.offerId)
    case 'PlayUnit': return play(state, player, command)
    case 'MoveUnit': {
      const from = player.board.findIndex(unit => unit?.id === command.unitId)
      if (from < 0) return '棋盘上没有这名随从。'
      const target = player.board[command.slot]
      player.board[command.slot] = player.board[from]
      player.board[from] = target
      return null
    }
    case 'SellUnit': return sell(state, player, command.unitId)
    case 'RerollShop':
      if (state.activeRaces) {
        const cost = refreshCostFor(player)
        if (player.gold < cost) return '金币不足。'
        spendGold(state, player, cost)
        if (player.season?.freeRefreshes && !hasFreeRefresh(player)) player.season.freeRefreshes -= 1
        recordRefresh(state, player)
        return null
      }
      if (player.gold < economy.reroll) return '金币不足。'
      player.gold -= economy.reroll
      if (player.heroId === 'rainMerchant' && !player.heroTurnTriggers && player.shop.includes(null)) {
        player.gold += 1
        player.heroTurnTriggers = 1
      }
      refreshShop(state, player)
      return null
    case 'UpgradeTavern':
      if (player.upgradeCost === null) return '酒馆已满级。'
      if (player.gold < player.upgradeCost) return '金币不足。'
      if (state.activeRaces) spendGold(state, player, player.upgradeCost)
      else player.gold -= player.upgradeCost
      player.tier += 1
      player.upgradeCost = (state.activeRaces ? season3Economy : economy).upgrade[player.tier - 1] ?? null
      if (state.activeRaces) {
        emitRecruit(state, player, 'onUpgrade', {})
        seasonHeroUpgrade(state, player, seasonHeroOps(state, player))
        return null
      }
      if (player.heroId === 'bellOverseer') for (const offer of player.shop) if (offer) buffOffer(offer, 0, 2)
      return null
    case 'SetShopFrozen':
      player.frozen = command.frozen
      if (state.activeRaces) {
        for (const offer of player.shop) if (offer) {
          if (command.frozen) offer.frozen = true
          else delete offer.frozen
        }
      }
      return null
  }
}

export function prepareRecruitTurn(state: MatchState, player: Player) {
  if (state.activeRaces) {
    const progress = seasonProgress(player)
    progress.turn = { spent: 0, bought: 0, piratesBought: 0, played: 0, refreshed: 0, round: state.round }
    delete progress.turnShopBuffs
    delete progress.battlecryBonus
    delete progress.immuneThisTurn
    progress.spells = progress.spells?.filter(card => !card.expires || card.expires >= state.round)
    delete progress.turnReward
    for (const unit of [...deployed(player), ...player.bench]) {
      expireBuff(unit)
      delete unit.turnProgress
    }
    for (const offer of player.shop) {
      if (!offer) continue
      delete offer.frozen
      const holder = progress.offers?.[offer.id]
      if (holder?.temporary) {
        buffOffer(offer, -holder.temporary.attack, -holder.temporary.health)
        offer.keywords = offer.keywords?.filter(keyword => !holder.temporary!.keywords.includes(keyword))
        delete holder.temporary
      }
    }
    player.gold = Math.min(season3Economy.goldCap, season3Economy.startingGold + state.round - 1)
    return
  }
  const savedGold = player.heroId === 'emberAccountant' && state.round > 1 && player.gold >= 2
  const lostOrDrew = player.heroId === 'sparkSalvager' && player.lastCombat?.won === false
  player.gold = Math.min(economy.goldCap, economy.startingGold + state.round - 1) + Number(savedGold || lostOrDrew)
  delete player.heroPowerUsed
  delete player.heroTurnTriggers
  if (player.heroId === 'frostPainter' && player.frozen) {
    const first = player.shop.find(offer => offer !== null)
    if (first) buffOffer(first, 2, 1)
  }
}

export function startRecruitTurn(state: MatchState, player: Player) {
  resetRecruitEffects(player)
  if (state.activeRaces) {
    seasonHeroTurnStart(state, player, seasonHeroOps(state, player))
    for (const unit of [...deployed(player), ...player.bench]) syncGlobalStats(player, unit)
    for (const unit of player.bench) {
      if (!unit.shiftsInBench) continue
      const pool = recruitsFor(state)
      if (!pool.length) continue
      unit.unitId = choose(state, pool).id
      Object.assign(unit, statsFor(unit.unitId, unit.golden), { globalAttack: 0, globalHealth: 0 })
      syncGlobalStats(player, unit)
      recordEffect(player, { ...effectSource(unit), unitId: season3UnitId('BGS_029') }, 'transform', 'action', [{ id: unit.id }])
    }
    const secrets = player.season?.secrets
    if (secrets?.includes('TB_Bacon_Secrets_13')) {
      secrets.splice(secrets.indexOf('TB_Bacon_Secrets_13'), 1)
      for (const unit of deployed(player)) buffRecruitTarget(state, player, unit, 1, 1)
    }
    for (const unit of deployed(player)) {
      runRecruitActions(state, player, unit, recruitEffectsFor(unit)?.turnStart, {}, 'turnStart')
      for (const effects of creationEffectsFor(unit)) runRecruitActions(state, player, unit, effects.turnStart, {}, 'turnStart')
      createSpellcraft(state, player, unit)
    }
    questRewardsAtTurnStart(state, player)
    return
  }
  for (const unit of deployed(player)) {
    const effect = units[unit.unitId].effects?.turnStart
    if (effect && (!effect.afterWin || player.lastCombat?.won)) applyBuff(state, player, unit, effect, 'turnStart')
  }
  for (const unit of player.bench) {
    if (!unit.shiftsInBench && !units[unit.unitId].effects?.transformInBench) continue
    const origin = unit.shiftsInBench ? 'BGS_029' : unit.unitId
    const before = { attack: unit.attack, health: unit.health, keywords: unit.keywords, unitId: unit.unitId }
    addExtraCopies(unit, unit.unitId, unit.copies)
    unit.copies = 0
    unit.shiftsInBench = true
    unit.unitId = choose(state, recruitUnits).id
    Object.assign(unit, statsFor(unit.unitId, unit.golden))
    if (unit.unitId !== before.unitId || unit.attack !== before.attack || unit.health !== before.health ||
        unit.keywords.length !== before.keywords.length || unit.keywords.some((keyword, index) => keyword !== before.keywords[index])) {
      recordEffect(player, { ...effectSource(unit), unitId: origin }, 'transform', 'action', [{ id: unit.id }])
    }
  }
}

export function endRecruitTurn(state: MatchState, player: Player) {
  resetRecruitEffects(player)
  finishChoices(state, player)
  if (state.activeRaces) {
    const ops = seasonHeroOps(state, player)
    while (seasonHeroChoiceFor(player) || player.choice) {
      finishSeasonHeroChoices(state, player, ops)
      finishChoices(state, player)
    }
    const repeats = Math.max(hasQuestReward(player, 'BG24_Reward_130') ? 2 : 1,
      ...deployed(player).map(unit => effectValue(recruitEffectsFor(unit)?.endTurnMultiplier, unit.golden)))
    advanceQuest(state, player, 'turnEnd', Number(player.gold > 0))
    for (let i = 0; i < repeats && player.health > 0; i += 1) {
      for (const unit of deployed(player)) {
        runRecruitActions(state, player, unit, recruitEffectsFor(unit)?.turnEnd, {}, 'turnEnd')
        const bonus = unit.recruitProgress?.gruul ?? 0
        if (bonus) buffRecruitTarget(state, player, unit, bonus, bonus, [], false, unit, 'turnEnd')
      }
      seasonHeroTurnEnd(state, player, ops, other => addSpell(state, other, 'EX1_014t'))
      questRewardsAtTurnEnd(state, player)
    }
    for (let i = 0; i < (player.season?.unlimitedCoins ?? 0); i += 1) addSpell(state, player, 'BGS_Treasures_014')
    if (player.season) delete player.season.unlimitedCoins
    finishChoices(state, player)
    return
  }
  const board = deployed(player)
  for (const unit of board) {
    const effect = units[unit.unitId].effects?.turnEnd
    if (effect) applyBuff(state, player, unit, effect, 'turnEnd')
  }
  if (player.heroId === 'rampartWarden') {
    const taunts = board.filter(unit => unit.keywords.includes('taunt'))
    if (taunts.length >= 2) applyGains(taunts[0], 0, 2)
  }
  if (player.heroId === 'duskTamer') {
    const races = new Set(board.map(raceOf))
    races.delete('NONE')
    if (races.size >= 3) {
      applyGains(board[0], 1, 1)
      applyGains(board[board.length - 1], 1, 1)
    }
  }
}

export function returnPlayerUnits(state: MatchState, player: Player) {
  returnChoice(state, player)
  if (state.activeRaces) {
    clearSeasonHeroChoice(state, player)
    for (const entry of player.seasonHero?.dormant ?? []) releaseOffer(state, player, entry.offer)
    delete player.queuedChoices
    if (player.seasonHero) delete player.seasonHero.dormant
    if (player.season) delete player.season.spells
  }
  for (const unit of [...deployed(player), ...player.bench]) returnCopies(state, unit)
  returnShop(state, player)
}

export function recruitBot(state: MatchState, player: Player) {
  if (state.activeRaces) return seasonRecruitBot(state, player)
  function usePower(heroId: string, targetId?: string) {
    return player.heroId === heroId && recruit(state, player, { type: 'UseHeroPower', targetId }) === null
  }

  const cost = player.upgradeCost
  if (cost !== null && player.health > 8 && deployed(player).length >= player.tier) {
    const reserve = player.seat === 1 ? economy.buy : 0
    if (player.gold >= cost - 1 + reserve) usePower('alleyKeeper')
    if (player.upgradeCost! + reserve <= player.gold) recruit(state, player, { type: 'UpgradeTavern' })
  }
  for (let attempts = 0; attempts < 10 && player.health > 0; attempts += 1) {
    const held = player.bench[0]
    const empty = player.board.indexOf(null)
    if (held) {
      const host = held.keywords.includes('magnetic') ? player.board.findIndex(unit => unit && raceOf(unit) === 'MECHANICAL') : -1
      if (host >= 0) {
        recruit(state, player, { type: 'PlayUnit', unitId: held.id, slot: host, magnetic: true })
        continue
      }
      if (empty >= 0) {
        const [target] = battlecryTargets(player.board, held.unitId)
        recruit(state, player, { type: 'PlayUnit', unitId: held.id, slot: empty, targetId: target?.id })
        finishChoices(state, player)
        continue
      }
      const weakest = deployed(player).sort((a, b) => strength(a) - strength(b))[0]
      const unitId = strength(held) > strength(weakest) ? weakest.id : held.id
      if (!usePower('copperAppraiser', unitId)) recruit(state, player, { type: 'SellUnit', unitId })
      continue
    }
    const canBuy = player.gold >= economy.buy
    const brokerTargets = player.heroId === 'warehouseBroker' ? heroPowerFor(state, player)?.targetIds ?? [] : []
    const best = player.shop.flatMap((offer, slot) => {
      if (!offer || (!canBuy && !brokerTargets.includes(offer.id))) return []
      const unit = units[offer.unitId]
      const copies = matches(player, unit.id).length
      const score = unit.attack + (offer.attackBonus ?? 0) + unit.health + (offer.healthBonus ?? 0) +
        (unit.keywords?.length ?? 0) * 1.5 + copies * 3 + (unit.effects ? 1.5 : 0)
      return [{ offer, slot, copies, score }]
    }).sort((a, b) => b.score - a.score)[0]
    const weakest = Math.min(...player.board.map(unit => unit ? strength(unit) : 0))
    if (best && (best.copies >= 2 || best.score > weakest)) {
      if (brokerTargets.includes(best.offer.id) && usePower('warehouseBroker', best.offer.id)) continue
      if (player.gold >= economy.buy + 1) usePower('starSmith', best.offer.id)
      if (recruit(state, player, { type: 'BuyUnit', slot: best.slot, offerId: best.offer.id }) === null) continue
    }
    if (empty >= 0 && usePower('wellProspector')) continue
    if (player.gold < economy.buy + economy.reroll) break
    if (!usePower('fogGuide')) recruit(state, player, { type: 'RerollShop' })
  }
  const hero = player.heroId && heroes[player.heroId]
  if (hero && hero.kind === 'active' && hero.target === 'board') {
    const targets = heroPowerFor(state, player)?.targetIds ?? []
    const best = deployed(player).filter(unit => targets.includes(unit.id)).sort((a, b) => strength(b) - strength(a))[0]
    if (best) usePower(hero.id, best.id)
  }
}

const isOwned = (target: RecruitTarget): target is OwnedUnit => 'copies' in target
const hasMinionRace = (target: RecruitTarget, race: Race) => hasRace(units[target.unitId], race)
const seasonSpells = () => season3Spells as Readonly<Record<string, SeasonSpellDefinition & { prizeTier?: number }>>

function sample<T>(state: MatchState, values: readonly T[], count: number): T[] {
  const available = [...values]
  const drawn: T[] = []
  while (available.length && drawn.length < count) {
    const value = choose(state, available)
    available.splice(available.indexOf(value), 1)
    drawn.push(value)
  }
  return drawn
}

function questText(quest: QuestProgress) {
  const [first, second] = quest.races ?? []
  return season3Quests[quest.questId].text.replace('{0}', String(quest.goal))
    .replace('{2}', first ? raceLabels[first] : '').replace('{3}', second ? raceLabels[second] : '')
}

function questRewardText(reward: QuestReward) {
  const spell = seasonSpells()[reward.id]
  if (spell) return spell
  const card = season3Rewards[reward.id]
  const detail = reward.race ? raceLabels[reward.race] : reward.unitId ? units[reward.unitId].name : ''
  return { name: card.name, text: card.text.replace('{0}', detail) }
}

export function questViewsFor(player: Player): Snapshot['you']['quests'] {
  return player.season?.quests?.map(quest => {
    const { name: reward, text: rewardText } = questRewardText({ id: quest.rewardId, race: quest.rewardRace, unitId: quest.rewardUnitId })
    return { id: quest.questId, name: season3Quests[quest.questId].name, text: questText(quest), progress: quest.progress,
      goal: quest.goal, reward, rewardText }
  })
}

function rewardOptions(state: MatchState, player: Player, count: number, temporary = false): QuestReward[] {
  const active = activeQuestRewards(player)
  const roster = recruitsFor(state)
  const options = Object.values(season3Rewards).filter(card =>
    !active.some(reward => reward.id === card.id) &&
    (!temporary || !['BG24_Reward_130', 'BG24_Reward_311', 'BG24_Reward_350', 'BG24_Reward_363'].includes(card.id)))
  const races = state.activeRaces!.filter(race => roster.some(unit => hasRace(unit, race)))
  const endTurnCards = roster.filter(unit => recruitEffectsFor(unit)?.turnEnd)
  const available = options.filter(card => card.availability === undefined || nextIntForReward(state, card.availability))
  return sample(state, available.length >= count ? available : options, count).map(card => ({ id: card.id,
    ...(card.id === 'BG24_Reward_134' && { race: choose(state, races) }),
    ...(card.id === 'BG24_Reward_130' && { unitId: (endTurnCards.length ? choose(state, endTurnCards) : units[season3UnitId('BGS_009')]).id }),
  }))
}

function nextIntForReward(state: MatchState, chance: number) {
  const [roll, random] = nextInt(state.random, 100)
  state.random = random
  return roll < chance
}

function offerQuest(state: MatchState, player: Player, source?: OwnedUnit) {
  const offered = sample(state, Object.values(season3Quests), source ? 3 : 2)
  const rewards = source ? [] : rewardOptions(state, player, offered.length)
  const options = Object.fromEntries(offered.map((quest, index): [string, QuestProgress] => {
    const reward = rewards[index]
    // CardDefs supplies the base target and reward difficulty. The live server adjustments were never published.
    const difficulty = source ? 2 : (season3Rewards[reward.id].difficulty + 40 - (player.armor ?? 0)) / 140
    const goal = Math.max(1, Math.round(quest.goal * difficulty))
    return [quest.id, { questId: quest.id, goal, progress: 0,
      ...(quest.id === 'BG24_Quest_151' && { races: sample(state, state.activeRaces!, 2) }),
      rewardId: source ? source.golden ? 'BG24_HERO_100_Buddy_Gt' : 'BG24_HERO_100_Buddyt' : reward.id,
      rewardRace: reward?.race, rewardUnitId: reward?.unitId }]
  }))
  offerOptions(state, player, source, { kind: 'quest', options }, source ? '发现任务' : '选择任务和奖励',
    Object.entries(options).map(([id, quest]) => {
      const reward = questRewardText({ id: quest.rewardId, race: quest.rewardRace, unitId: quest.rewardUnitId })
      return { id, label: `${season3Quests[id].name} · ${questText(quest)}\n${reward.name} · ${reward.text}` }
    }))
}

function hasQuestReward(player: Player, id: string) {
  return activeQuestRewards(player).some(reward => reward.id === id)
}

function advanceQuest(state: MatchState, player: Player, event: QuestEvent, amount = 1, subject?: RecruitTarget) {
  if (amount <= 0) return
  for (const quest of player.season?.quests?.slice() ?? []) {
    if (quest.progress >= quest.goal || questEvents[quest.questId] !== event) continue
    if (quest.questId === 'BG24_Quest_311' && (!subject || !hasBattlecry(subject))) continue
    if (quest.races?.length && (!subject || !quest.races.some(race => hasMinionRace(subject, race)))) continue
    quest.progress = Math.min(quest.goal, quest.progress + amount)
    if (quest.progress < quest.goal) continue
    if (seasonSpells()[quest.rewardId]?.action) {
      addSpell(state, player, quest.rewardId)
      continue
    }
    const reward = { id: quest.rewardId, race: quest.rewardRace, unitId: quest.rewardUnitId }
    if (reward.id === 'BG24_Reward_311') {
      quest.progress = 0
      offerRecruitChoice(state, player, { exactTier: true })
    } else {
      const rewards = seasonProgress(player).questRewards ??= []
      rewards.push(reward)
      if (reward.unitId) gainUnit(state, player, reward.unitId, 0)
      if (reward.id === 'BG24_Reward_350') {
        for (const unit of [...deployed(player), ...player.bench]) {
          if (player.board.includes(unit) || player.bench.includes(unit)) combineOwned(state, player, unit)
        }
      }
      grantQuestSpell(state, player, reward)
    }
  }
}

function grantQuestSpell(state: MatchState, player: Player, reward: QuestReward) {
  const spellId = questRewardSpells[reward.id]
  if (spellId) addSpell(state, player, spellId, { expires: state.round })
}

function questRewardsAtTurnStart(state: MatchState, player: Player, rewards = activeQuestRewards(player)) {
  for (const reward of rewards) {
    switch (reward.id) {
      case 'BG24_Reward_131':
        if (player.bench.length) buffRecruitTarget(state, player, choose(state, player.bench), 12, 12)
        break
      case 'BG24_Reward_134':
        for (let i = 0; i < 2; i += 1) giveRandomRecruit(state, player, { race: reward.race })
        break
      case 'BG24_Reward_135': spinYogg(state, player, cardSource(state, reward.id)); break
      case 'BG24_Reward_361':
        reward.counter = (reward.counter ?? 0) + 1
        player.gold += reward.counter
        break
      case 'BG24_Reward_363': {
        const options = rewardOptions(state, player, 2, true)
        offerOptions(state, player, undefined, { kind: 'questReward', options: Object.fromEntries(options.map(option => [option.id, option])) },
          '选择本回合的任务奖励', options.map(option => {
            const card = questRewardText(option)
            return { id: option.id, label: `${card.name} · ${card.text}` }
          }))
        break
      }
      case 'BG24_Reward_715': addSpell(state, player, choose(state, ['BG24_Reward_715t', 'BG24_Reward_715t2', 'BG24_Reward_715t3', 'BG24_Reward_715t4'])); break
      default: grantQuestSpell(state, player, reward)
    }
  }
}

function questRewardsAtTurnEnd(state: MatchState, player: Player) {
  for (const reward of activeQuestRewards(player)) {
    const board = deployed(player)
    const left = board[0]
    const right = board.at(-1)
    switch (reward.id) {
      case 'BG24_Reward_107':
        for (const target of sample(state, board.filter(hasBattlecry), 2)) repeatBattlecry(state, player, target)
        break
      case 'BG24_Reward_115':
        if (right) {
          buffRecruitTarget(state, player, right, 0, 8)
          buffRecruitTarget(state, player, right, 0, 0, ['stealth'], true)
        }
        break
      case 'BG24_Reward_136':
        for (const target of sample(state, board.filter(unit => units[unit.unitId].tier <= 3), 3)) buffRecruitTarget(state, player, target, 3, 3)
        break
      case 'BG24_Reward_309':
        for (const target of new Set([left, right])) if (target) consumeOffer(state, player, target)
        break
      case 'BG24_Reward_331': {
        const attack = distinctRaceUnits(board, minionRaces, options => options[0]).length
        for (const target of board) buffRecruitTarget(state, player, target, attack, 0)
        break
      }
      case 'BG24_Reward_362': {
        const zerus = gainUnit(state, player, season3UnitId('BGS_029'), 0)
        if (zerus) zerus.shiftsInBench = true
        break
      }
      case 'BG24_Reward_708':
        if (right) buffRecruitTarget(state, player, right, startingHealth(player) - player.health, 0)
        break
    }
  }
}

function resolveQuestTriggers(state: MatchState, player: Player, event: RecruitTrigger, context: RecruitContext) {
  const { subject } = context
  for (const reward of activeQuestRewards(player)) {
    if (event === 'onRefresh' && reward.id === 'BG24_Reward_128') {
      const offers = player.shop.filter(offer => offer !== null)
      if (offers.length) buffRecruitTarget(state, player, choose(state, offers), 4, 4, ['shield'])
    }
    if (event === 'onDiscover' && reward.id === 'BG24_Reward_129') {
      if (context.spell) addSpell(state, player, context.spell.spellId, { expires: context.spell.expires })
      else if (subject) gainUnit(state, player, subject.unitId, 0, subject.golden)
    }
    if (event === 'onBuy' && reward.id === 'BG24_Reward_306' && subject) {
      reward.counter = (reward.counter ?? 0) + 1
      buffRecruitTarget(state, player, subject, reward.counter, reward.counter)
    }
    if (event === 'onPlay' && reward.id === 'BG24_Reward_712' && subject) {
      const tier = units[subject.unitId].tier
      for (const target of sample(state, deployed(player).filter(unit => unit !== subject && units[unit.unitId].tier === tier), 2)) {
        buffRecruitTarget(state, player, target, 2, 2)
      }
    }
  }
  advanceQuest(state, player, event, context.spent ?? 1, subject)
}

function targetsMatching(player: Player, filter: TargetFilter, board = player.board, excludedId?: string): RecruitTarget[] {
  return [...board, ...(filter.area === 'either' ? player.shop : [])].filter((target): target is RecruitTarget =>
    target !== null && target.id !== excludedId && targetMatches(filter, target))
}

function canReceiveUnit(player: Player, unitId?: string, golden = false): boolean {
  const duplicates = unitId ? duplicatesFor(player, unitId, golden) : []
  return canReceive(player, unitId && canTriple(player, unitId, duplicates) ? duplicates : [])
}

function recruitCandidates(state: MatchState, player: Player, filter: RecruitFilter, sourceId?: string, tier?: number): UnitDefinition[] {
  const { source = 'pool' } = filter
  const copy = sourceId && [...deployed(player), ...player.bench].find(unit => unit.id === sourceId)
  const ids = filter.unitIds?.map(season3UnitId)
  const owned = [...deployed(player), ...player.bench]
  const sources = source === 'buddies' ? season3BuddyDiscovery : ids ? ids.map(id => units[id]).filter(Boolean) : filter.singleOwned ?
    owned.filter(unit => !unit.golden && owned.filter(other => other.unitId === unit.unitId).length === 1).map(unit => units[unit.unitId]) : recruitsFor(state)
  const maxTier = filter.atOrBelowTier ? player.tier : filter.maxTier
  const wantedTier = filter.exactTier ? player.tier : filter.nextTier ? Math.min(6, player.tier + 1) :
    filter.scoutTier || filter.rewardTier || filter.subjectTier ? tier : filter.tier
  if (filter.needsFriendly && filter.race && !deployed(player).some(unit => unit.id !== sourceId && hasMinionRace(unit, filter.race!))) return []
  return [...new Map(sources.map(unit => [unit.id, unit])).values()].filter(unit =>
    (source !== 'pool' || state.pool[unit.id] > 0) &&
    (!filter.excludeSelf || unit.id !== (copy ? copy.unitId : sourceId)) && unit.id !== filter.excludeUnitId &&
    (!filter.race || hasRace(unit, filter.race)) && (!filter.races || filter.races.some(race => hasRace(unit, race))) &&
    (!filter.battlecry || hasBattlecry(unit)) && (wantedTier === undefined || unit.tier === wantedTier) &&
    (maxTier === undefined || unit.tier <= maxTier))
}

export function recruitChoiceFor(player: Player): RecruitChoice | undefined {
  return player.choice?.prompt ?? seasonHeroChoiceFor(player)
}

function nextRecruitChoice(state: MatchState, player: Player, announce = true) {
  while (!recruitChoiceFor(player) && player.queuedChoices?.length) {
    offerChoice(state, player, player.queuedChoices.shift()!, announce)
  }
  if (!player.queuedChoices?.length) delete player.queuedChoices
}

export function offerRecruitChoice(state: MatchState, player: Player, filter: RecruitFilter, count = 1,
  source?: OwnedUnit, tier?: number) {
  const request: ChoiceRequest = { kind: 'seasonDiscover', filter, sourceId: source?.id, tier }
  queueRecruitChoice(state, player, { request, remaining: count, ...(source && { source: effectSource(source) }) })
}

function queueRecruitChoice(state: MatchState, player: Player, pending: PendingChoice) {
  ;(player.queuedChoices ??= []).push(pending)
  nextRecruitChoice(state, player)
}

function offerOptions(state: MatchState, player: Player, source: OwnedUnit | undefined, action: SeasonOption,
  title: string, options: { id: string; label: string }[]) {
  if (options.length) queueRecruitChoice(state, player, { request: { kind: 'seasonOptions', action, title, options }, remaining: 1,
    ...(source && { source: effectSource(source) }) })
}

function globalStats(player: Player, definition: UnitDefinition, golden: boolean) {
  const knight = definition.sourceId === 'BG25_008' ? (player.season?.knightDeaths ?? 0) * (golden ? 2 : 1) : 0
  const undead = hasRace(definition, 'UNDEAD') ? player.season?.undeadAttack ?? 0 : 0
  return { attack: undead + knight, health: knight }
}

function syncGlobalStats(player: Player, unit: OwnedUnit) {
  const { attack, health } = globalStats(player, units[unit.unitId], unit.golden)
  unit.attack += attack - (unit.globalAttack ?? 0)
  unit.health += health - (unit.globalHealth ?? 0)
  unit.globalAttack = attack
  unit.globalHealth = health
}

function temporaryBuff(target: OwnedUnit): TemporaryBuff {
  return target.temporary ??= { attack: 0, health: 0, keywords: [] }
}

function expireBuff(unit: OwnedUnit) {
  const temporary = unit.temporary
  if (!temporary) return
  unit.attack = Math.max(0, unit.attack - temporary.attack)
  unit.health = Math.max(1, unit.health - temporary.health)
  unit.keywords = unit.keywords.filter(keyword => !temporary.keywords.includes(keyword))
  for (const keyword of temporary.suppressedKeywords ?? []) addKeyword(unit, keyword)
  if (temporary.golden) unit.golden = false
  delete unit.temporary
}

interface RecruitContext {
  subject?: RecruitTarget
  target?: RecruitTarget
  spell?: RecruitSpell
  attack?: number
  health?: number
  spent?: number
  duplicate?: boolean
  permanent?: boolean
  chain?: Set<string>
  combatResolved?: boolean
}

function filterTrigger(state: MatchState, unit: OwnedUnit, filter: NonNullable<NonNullable<ReturnType<typeof recruitEffectsFor>>['triggers']>[number]['filter'],
  context: RecruitContext): boolean {
  if (!filter) return true
  const { subject, spell } = context
  const definition = subject && units[subject.unitId]
  return (!filter.race || !!definition && hasRace(definition, filter.race)) &&
    (!filter.effect || !!subject && (filter.effect === 'battlecry' ? hasBattlecry(subject) : hasDeathrattle(subject))) &&
    (!filter.unitIds || !!subject && filter.unitIds.includes(rawUnitId(subject))) &&
    (!filter.keyword || !!subject?.keywords?.includes(filter.keyword)) &&
    (!filter.self || unit === subject) && (!filter.other || unit !== subject) &&
    (!filter.duplicate || !!context.duplicate) && (!filter.spellId || spell?.spellId === filter.spellId) &&
    (!filter.spellcraft || !!spell && !!seasonSpells()[spell.spellId]?.spellcraft) &&
    (!filter.banana || !!spell && !!seasonSpells()[spell.spellId]?.banana) &&
    (!filter.equalStats || !!subject && isOwned(subject) && subject.attack === subject.health) &&
    (!filter.sameTier || !!subject && unitTier(subject) === state.players.find(player => player.board.includes(unit))?.tier)
}

function emitRecruit(state: MatchState, player: Player, trigger: RecruitTrigger, context: RecruitContext) {
  const chain = context.chain ?? new Set<string>()
  const feedback = trigger === 'onSpend' ? 'onPlay' : trigger === 'onGem' || trigger === 'onSpell' ? 'onSpell' :
    trigger === 'onOffer' || trigger === 'onRefresh' ? 'onRefresh' :
    trigger === 'onAttackGain' || trigger === 'onHealthGain' || trigger === 'onStatsGain' || trigger === 'onDiscover' ? 'onGain' :
    trigger === 'onSell' ? 'sell' : trigger
  for (const observer of context.combatResolved ? [] : deployed(player)) {
    const triggers = [...recruitEffectsFor(observer)?.triggers ?? [], ...creationEffectsFor(observer).flatMap(effects => effects.triggers ?? [])]
    for (const [index, entry] of triggers.entries()) {
      if (entry.trigger !== trigger || !filterTrigger(state, observer, entry.filter, context)) continue
      const key = `${observer.id}:${index}`
      if (chain.has(key)) continue
      chain.add(key)
      runRecruitActions(state, player, observer, entry.action, { ...context, chain }, feedback)
      chain.delete(key)
    }
  }
  resolveQuestTriggers(state, player, trigger, context)
}

function buffRecruitTarget(state: MatchState, player: Player, target: RecruitTarget, attack: number, health: number,
  keywords: readonly Keyword[] = [], temporary = false, source?: OwnedUnit, trigger: UnitEffect['trigger'] = 'onGain', chain?: Set<string>) {
  if (!isOwned(target)) {
    const current = effectiveOffer(player, target)
    attack = Math.max(-current.attack, attack)
    health = Math.max(1 - current.health, health)
    buffOffer(target, attack, health)
    const added = keywords.filter(keyword => !current.keywords.includes(keyword))
    if (added.length) target.keywords = [...(target.keywords ?? []), ...added]
    if (temporary) {
      const holder = offerState(player, target)
      const buff = holder.temporary ??= { attack: 0, health: 0, keywords: [] }
      buff.attack += attack
      buff.health += health
      buff.keywords.push(...added)
    } else if (player.season?.offers?.[target.id]?.temporary) {
      const buff = player.season.offers[target.id].temporary!
      buff.keywords = buff.keywords.filter(keyword => !keywords.includes(keyword))
    }
    if (source && (attack > 0 || health > 0 || added.length)) {
      recordEffect(player, source, trigger, 'buff', [{ id: target.id, ...(attack > 0 && { attackGain: attack }),
        ...(health > 0 && { healthGain: health }), ...(added.length && { keywords: added }) }])
    }
    return
  }
  attack = Math.max(-target.attack, attack)
  health = Math.max(1 - target.health, health)
  const gain = applyGains(target, attack, health, keywords)
  if (attack > 0 && player.board.includes(target)) seasonHeroBoardChanged(player)
  if (temporary) {
    const pending = temporaryBuff(target)
    pending.attack += attack
    pending.health += health
    pending.keywords.push(...(gain?.keywords ?? []))
  } else if (target.temporary) target.temporary.keywords = target.temporary.keywords.filter(keyword => !keywords.includes(keyword))
  if (source && gain && (attack > 0 || health > 0 || gain.keywords?.length)) {
    recordEffect(player, source, trigger, 'buff', [{ id: target.id, ...(attack > 0 && { attackGain: attack }),
      ...(health > 0 && { healthGain: health }), keywords: gain.keywords }])
  }
  if (attack > 0) emitRecruit(state, player, 'onAttackGain', { subject: target, attack, health, chain })
  if (health > 0) emitRecruit(state, player, 'onHealthGain', { subject: target, attack, health, chain })
  if (attack > 0 || health > 0) emitRecruit(state, player, 'onStatsGain', { subject: target, attack, health, chain })
}

function chooseRecipients(state: MatchState, player: Player, source: OwnedUnit,
  recipient: Extract<RecruitAction, { kind: 'buff' }>['target'], context: RecruitContext): RecruitTarget[] {
  const board = deployed(player)
  if (recipient === 'self') return [source]
  if (recipient === 'subject') return context.subject ? [context.subject] : []
  if (recipient === 'target') return context.target ? [context.target] : []
  if (recipient === 'adjacent') return adjacentUnits(player.board, player.board.indexOf(source))
  if (recipient === 'died') return board.filter(unit => player.lastCombat?.died?.includes(unit.id))
  const eligible = board.filter(unit => (!recipient.race || hasMinionRace(unit, recipient.race)) &&
    (!recipient.others || unit !== source) && (!recipient.excludeSubject || unit !== context.subject) &&
    (!recipient.keyword || unit.keywords.includes(recipient.keyword)) && (!recipient.tier || units[unit.unitId].tier === recipient.tier) &&
    (!recipient.golden || unit.golden))
  if (recipient.all) return eligible
  if (recipient.differentRaces) return distinctRaceUnits(eligible, minionRaces, options => options.length ? choose(state, options) : undefined, recipient.differentRaces)
  return sample(state, eligible, effectValue(recipient.count ?? 1, source.golden))
}

function scaleFor(player: Player, source: OwnedUnit, scale: Extract<RecruitAction, { kind: 'buff' }>['scale'], context: RecruitContext) {
  const board = deployed(player)
  switch (scale) {
    case 'otherMurlocs': return board.filter(unit => unit !== source && hasMinionRace(unit, 'MURLOC')).length
    case 'dragons': return board.filter(unit => hasMinionRace(unit, 'DRAGON')).length
    case 'nagas': return board.filter(unit => hasMinionRace(unit, 'NAGA')).length
    case 'elementals': return board.filter(unit => hasMinionRace(unit, 'ELEMENTAL')).length
    case 'tier': return player.tier
    case 'unspentGold': return Number(player.gold > 0)
    case 'missingHealth': return Math.max(0, startingHealth(player) - player.health)
    case 'onePlusPlayed': return 1 + (player.season?.turn?.played ?? 0)
    case 'piratesBought': return player.season?.turn?.piratesBought ?? 0
    case 'piratesPlayed': return player.season?.playedPirates ?? 0
    case 'goldenMinions': return board.filter(unit => unit.golden).length
    case 'subjectTier': return context.subject ? units[context.subject.unitId].tier : 0
    case 'races': return distinctRaceUnits(board, minionRaces, options => options[0]).length
    default: return 1
  }
}

export function makeGolden(state: MatchState, player: Player, unit: RecruitTarget, temporary = false) {
  if (unit.golden) {
    if (isOwned(unit) && unit.temporary?.golden && !temporary) delete unit.temporary.golden
    return
  }
  const normal = statsFor(unit.unitId, false)
  const golden = statsFor(unit.unitId, true)
  unit.golden = true
  if (!isOwned(unit)) return
  const removed = normal.keywords.filter(keyword => !golden.keywords.includes(keyword) && unit.keywords.includes(keyword))
  unit.keywords = unit.keywords.filter(keyword => !removed.includes(keyword))
  if (temporary) {
    temporaryBuff(unit).golden = true
    temporaryBuff(unit).suppressedKeywords = removed
  }
  buffRecruitTarget(state, player, unit, golden.attack - normal.attack, golden.health - normal.health, golden.keywords, temporary)
  syncGlobalStats(player, unit)
}

function battlecryCopies(player: Player) {
  return Math.max(player.season?.battlecryBonus ?? 1, ...deployed(player).map(unit =>
    effectValue(units[unit.unitId].effects?.multipliers?.battlecry, unit.golden) || (rawUnitId(unit) === 'BG_LOE_077' ? unit.golden ? 3 : 2 : 1)))
}

function runSeasonBattlecry(state: MatchState, player: Player, unit: OwnedUnit, target?: RecruitTarget) {
  const definitions = unit.creation ? [unit.creation.primary, unit.creation.secondary].map(id => units[id]) : [units[unit.unitId]]
  const abilities = definitions.flatMap(definition => recruitEffectsFor(definition)?.battlecry ?? [])
  if (!abilities.length) return
  const sources = deployed(player).filter(ally => rawUnitId(ally) === 'BG_LOE_077')
  const turn = turnProgress(player)
  const extra = hasQuestReward(player, 'BG24_Reward_123') && !turn.battlecries ? 2 : 0
  turn.battlecries = (turn.battlecries ?? 0) + 1
  const repeats = battlecryCopies(player) + extra
  if (repeats > 1 && sources.length) {
    const brann = sources.find(ally => ally.golden) ?? sources[0]
    recordEffect(player, brann, 'battlecryMultiplier', 'action', [{ id: unit.id }])
  }
  for (let i = 0; i < repeats && player.health > 0; i += 1) {
    runRecruitActions(state, player, unit, abilities, { target }, 'battlecry')
  }
}

export function activateUnitBattlecry(state: MatchState, player: Player, unit: OwnedUnit, targetId?: string): string | null {
  if (!state.activeRaces || !player.board.includes(unit) || !hasBattlecry(unit)) return '没有可触发的战吼。'
  const selected = selectBattlecryTarget(targetsForBattlecry(state, player, player.board, unit.unitId, unit.golden, unit.id, unit.creation), targetId)
  if (typeof selected === 'string') return selected
  runSeasonBattlecry(state, player, unit, selected)
  return null
}

function repeatBattlecry(state: MatchState, player: Player, unit: OwnedUnit) {
  if (!player.board.includes(unit)) return
  const targets = targetsForBattlecry(state, player, player.board, unit.unitId, unit.golden, unit.id, unit.creation)
  runSeasonBattlecry(state, player, unit, targets.length ? choose(state, targets) : undefined)
}

function consumeOffer(state: MatchState, player: Player, target: OwnedUnit, multiplier = 1, source?: OwnedUnit,
  trigger: UnitEffect['trigger'] = 'battlecry') {
  const offers = player.shop.filter(offer => offer !== null)
  if (!offers.length) return false
  const offer = choose(state, offers)
  const { attack, health } = effectiveOffer(player, offer)
  player.shop[player.shop.indexOf(offer)] = null
  releaseOffer(state, player, offer)
  buffRecruitTarget(state, player, target, attack * multiplier, health * multiplier, [], false, source, trigger)
  return true
}

function removeRecruitTarget(state: MatchState, player: Player, target: RecruitTarget) {
  if (isOwned(target)) {
    takeUnit(player, target.id)
    returnCopies(state, target)
  } else {
    player.shop[player.shop.indexOf(target)] = null
    releaseOffer(state, player, target)
  }
}

function transformRecruitTarget(state: MatchState, player: Player, target: RecruitTarget, tier: number, race?: Race) {
  const candidates = recruitCandidates(state, player, { tier, race })
  if (!candidates.length) return
  const unit = units[drawFromPool(state, candidates)]
  if (isOwned(target)) {
    returnCopies(state, target)
    const id = target.id
    for (const key of Object.keys(target)) delete (target as unknown as Record<string, unknown>)[key]
    Object.assign(target, { id, unitId: unit.id, ...statsFor(unit.id, false), golden: false, copies: 1 })
    syncGlobalStats(player, target)
    combineOnBoard(state, player, target)
  } else {
    const slot = player.shop.indexOf(target)
    releaseOffer(state, player, target)
    createOffer(state, player, unit.id, slot, target.frozen ? { frozen: true } : undefined, false, 1)
  }
}

function runRecruitActions(state: MatchState, player: Player, source: OwnedUnit, actions: RecruitActions | undefined,
  context: RecruitContext, trigger: UnitEffect['trigger']) {
  for (const action of Array.isArray(actions) ? actions : actions ? [actions] : []) {
    if (player.health <= 0) break
    runRecruitAction(state, player, source, action, context, trigger)
  }
}

function runRecruitAction(state: MatchState, player: Player, source: OwnedUnit, action: RecruitAction,
  context: RecruitContext, trigger: UnitEffect['trigger']) {
  const value = (effect: EffectValue | undefined) => effectValue(effect, source.golden)
  const count = 'count' in action ? value(action.count ?? 1) : 1
  const { subject, target } = context
  const progress = seasonProgress(player)
  switch (action.kind) {
    case 'buff': {
      const scale = scaleFor(player, source, action.scale, context)
      const attack = value(action.attack) * (action.scale === 'sourceStats' ? source.attack : action.scale === 'subjectGains' ? context.attack ?? 0 : scale)
      const health = value(action.health) * (action.scale === 'sourceStats' ? source.health : action.scale === 'subjectGains' ? context.health ?? 0 : scale)
      const temporary = !context.permanent && (action.temporary === true || action.temporary === 'normal' && !source.golden)
      for (let i = 0; i < value(action.repeats ?? 1); i += 1) {
        for (const target of chooseRecipients(state, player, source, action.target, context)) {
          buffRecruitTarget(state, player, target, attack, health, action.keyword ? [action.keyword] : [], temporary, source, trigger, context.chain)
        }
      }
      return
    }
    case 'spell': {
      const extra = action.spellId === 'BG20_GEM' ? deployed(player).reduce((sum, unit) =>
        sum + valueFor(unit, recruitEffectsFor(unit)?.extraGems), 0) : 0
      for (let i = 0; i < count * (1 + extra); i += 1) addSpell(state, player, action.spellId, {}, context.chain)
      return
    }
    case 'gems': {
      const recipients = chooseRecipients(state, player, source, action.target, context).filter(isOwned)
      for (let i = 0; i < count; i += 1) for (const recipient of recipients) playBloodGem(state, player, recipient, source, context.chain)
      return
    }
    case 'gain': {
      for (let i = 0; i < count; i += 1) {
        const candidates = recruitCandidates(state, player, action.filter, source.unitId)
          .filter(definition => canReceiveUnit(player, definition.id))
        if (!candidates.length) break
        const fromPool = !action.filter.source || action.filter.source === 'pool'
        const unitId = fromPool ? drawFromPool(state, candidates) : choose(state, candidates).id
        const unit = gainUnit(state, player, unitId, Number(fromPool), false, undefined, undefined, context.chain)
        if (!unit && fromPool) releasePoolCopies(state, unitId, 1)
        if (unit) recordEffect(player, source, trigger, 'summon', [{ id: unit.id }])
      }
      return
    }
    case 'discover': {
      if (action.filter.needsFriendly && action.filter.race && !deployed(player).some(ally => ally !== source && hasMinionRace(ally, action.filter.race!))) return
      const filter = action.filter.excludeSelf ? { ...action.filter, excludeSelf: undefined, excludeUnitId: source.unitId } : action.filter
      offerRecruitChoice(state, player, filter, count, source, action.filter.scoutTier ?
        Math.min(6, 1 + state.round - (source.purchasedTurn ?? state.round)) : context.spell?.tier)
      return
    }
    case 'gold': player.gold += value(action.value) * scaleFor(player, source, action.scale, context); return
    case 'heroDamage': hurtHero(state, player, source, trigger === 'onPlay' ? 'onPlay' : 'battlecry', value(action.value)); return
    case 'undeadAttack': {
      progress.undeadAttack = (progress.undeadAttack ?? 0) + value(action.value)
      for (const unit of [...deployed(player), ...player.bench]) syncGlobalStats(player, unit)
      recordEffect(player, source, trigger, 'action')
      return
    }
    case 'buddyDiscount': discountBuddy(player, value(action.value)); return
    case 'upgradeDiscount': if (player.upgradeCost !== null) player.upgradeCost = Math.max(0, player.upgradeCost - value(action.value)); return
    case 'setStats': {
      if (!target) return
      const current = isOwned(target) ? target : effectiveOffer(player, target)
      const stat = value(action.value)
      buffRecruitTarget(state, player, target, stat - current.attack, stat - current.health, [], false, source, trigger, context.chain)
      return
    }
    case 'swapStats': {
      if (!target) return
      const { attack, health } = isOwned(target) ? target : effectiveOffer(player, target)
      buffRecruitTarget(state, player, target, health - attack, attack - health, [], false, source, trigger, context.chain)
      return
    }
    case 'heroDiscount': progress.heroDiscount = (progress.heroDiscount ?? 0) + value(action.value); return
    case 'heroCharges': progress.heroCharges = (progress.heroCharges ?? 0) + value(action.value); return
    case 'discoverBuff': {
      if (!subject) return
      const stats = source.recruitProgress ??= {}
      const amount = 1 + (stats.discover ?? 0)
      buffRecruitTarget(state, player, subject, amount, amount, [], false, source, trigger, context.chain)
      stats.discover = (stats.discover ?? 0) + value(action.value)
      return
    }
    case 'golden': {
      if (target) {
        makeGolden(state, player, target, !!action.temporary && !context.permanent)
        recordEffect(player, source, trigger, 'action', [{ id: target.id }])
      }
      return
    }
    case 'consume':
      for (const recipient of chooseRecipients(state, player, source, action.target ?? 'self', context)) {
        if (isOwned(recipient)) consumeOffer(state, player, recipient, value(action.multiplier), source, trigger)
      }
      return
    case 'removeForNeighbors': {
      if (!target || !isOwned(target)) return
      const neighbors = adjacentUnits(player.board, player.board.indexOf(target))
      removeRecruitTarget(state, player, target)
      for (const neighbor of neighbors) buffRecruitTarget(state, player, neighbor, target.attack * value(action.multiplier),
        target.health * value(action.multiplier), [], false, source, trigger, context.chain)
      return
    }
    case 'transform':
      if (target) transformRecruitTarget(state, player, target, Math.min(6, units[target.unitId].tier + value(action.tiers)), action.race)
      return
    case 'transformShop':
      for (const offer of player.shop.filter(offer => offer !== null)) {
        transformRecruitTarget(state, player, offer, Math.min(6, units[offer.unitId].tier + value(action.tiers)), action.race)
      }
      return
    case 'summon': {
      const unitId = season3UnitId(action.unitId)
      const slot = player.board.indexOf(source)
      if (units[unitId] && slot >= 0) summon(state, player, source,
        { kind: 'summon', count: action.count ?? 1, pool: { unitId, golden: action.golden } }, slot)
      return
    }
    case 'shopBuff': {
      const buffs = action.persistence === 'turn' ? progress.turnShopBuffs ??= [] : progress.gameShopBuffs ??= []
      const current = buffs.find(buff => buff.race === action.race)
      if (current) { current.attack += value(action.attack); current.health += value(action.health) }
      else buffs.push({ race: action.race, attack: value(action.attack), health: value(action.health) })
      return
    }
    case 'neighborBattlecry': {
      const slot = player.board.indexOf(source)
      const neighbors = source.golden ? adjacentUnits(player.board, slot) : [player.board.slice(0, slot).findLast(unit => unit !== null)]
      for (const unit of neighbors) if (unit && hasMinionRace(unit, action.race)) repeatBattlecry(state, player, unit)
      return
    }
    case 'progress': {
      const counters = source.recruitProgress ??= {}
      const total = (counters[action.key] ?? 0) + (context.spent ?? 1)
      counters[action.key] = total % action.every
      for (let i = 0; i < Math.floor(total / action.every); i += 1) runRecruitActions(state, player, source, action.action, context, trigger)
      return
    }
    case 'once': {
      const counters = source.turnProgress ??= {}
      if (counters[action.key]) return
      counters[action.key] = 1
      runRecruitActions(state, player, source, action.action, context, trigger)
      return
    }
    case 'freeRefresh': progress.freeRefreshes = (progress.freeRefreshes ?? 0) + count; return
    case 'monkey': {
      for (let i = 0; i < count; i += 1) createOffer(state, player, season3UnitId('BG23_353_Gt'), undefined, { golden: true }, false)
      return
    }
    case 'oddTiers': {
      for (let i = 0; i < count; i += 1) for (const tier of [1, 3, 5]) giveRandomRecruit(state, player, { tier })
      return
    }
    case 'copyDeathrattles': {
      if (!target || !isOwned(target)) return
      const deathrattles = [...(target.deathrattles ?? [])]
      if (hasNativeDeathrattle(target)) deathrattles.unshift({ unitId: target.unitId, golden: target.golden })
      for (let i = 0; i < count; i += 1) (source.deathrattles ??= []).push(...deathrattles.map(effect => ({ ...effect })))
      return
    }
    case 'copySpellcraft': {
      if (!context.spell || !player.board.includes(source)) return
      const spell = seasonSpells()[context.spell.spellId]
      if (!spell?.target || !targetMatches(spell.target, source)) return
      for (let i = 0; i < count; i += 1) resolveSpell(state, player, context.spell, source, context.chain)
      return
    }
    case 'copyOfferSpell': {
      if (!subject) return
      const spellId = recruitEffectsFor(subject)?.spellcraft?.[subject.golden ? 1 : 0]
      if (spellId) for (let i = 0; i < count; i += 1) addSpell(state, player, spellId, { expires: state.round, unitId: subject.unitId })
      return
    }
    case 'copyFrozen': {
      const offers = player.shop.filter((offer): offer is ShopOffer => offer !== null && (player.frozen || !!offer.frozen) && canReceiveUnit(player, offer.unitId, !!offer.golden))
      for (const offer of sample(state, offers, count)) {
        const stats = effectiveOffer(player, offer)
        const base = statsFor(offer.unitId, !!offer.golden)
        gainUnit(state, player, offer.unitId, 0, !!offer.golden, { attackBonus: stats.attack - base.attack - stats.globalAttack,
          healthBonus: stats.health - base.health - stats.globalHealth }, { ...offer, id: '', keywords: stats.keywords })
      }
      return
    }
    case 'powerBuddy': {
      const buddyId = heroes[player.seasonHero?.savedPower ?? '']?.buddyId
      if (buddyId) for (let i = 0; i < count; i += 1) gainUnit(state, player, buddyId, 0)
      return
    }
    case 'lowestHealthCopy': {
      const lowest = state.players.filter(other => other !== player && other.rank === null)
        .sort((a, b) => a.health + (a.armor ?? 0) - b.health - (b.armor ?? 0) || a.seat - b.seat)[0]
      const board = lowest && deployed(lowest)
      if (board?.length) for (let i = 0; i < count; i += 1) gainUnit(state, player, choose(state, board).unitId, 0)
      return
    }
    case 'yoggWheel': for (let i = 0; i < count; i += 1) spinYogg(state, player, source); return
    case 'darkmoonPrize': for (let i = 0; i < count; i += 1) offerDarkmoonPrize(state, player, source, Math.min(4, Math.floor(state.round / 4) + 1)); return
    case 'opponentBuddy': {
      const seat = action.opponent === 'last' ? player.lastCombat?.opponentSeat : combatOpponent(state, player.seat)?.seat
      const buddyId = heroes[seat === undefined ? '' : state.players[seat].heroId ?? '']?.buddyId
      if (buddyId) for (let i = 0; i < count; i += 1) gainUnit(state, player, buddyId, 0)
      return
    }
    case 'addOffer': {
      const tier = subject ? units[subject.unitId].tier : undefined
      for (let i = 0; i < count; i += 1) {
        const candidates = recruitCandidates(state, player, action.filter, undefined, tier)
        if (!candidates.length) break
        createOffer(state, player, choose(state, candidates).id, undefined,
          { attackBonus: value(action.attack), healthBonus: value(action.health) })
      }
      return
    }
    case 'choiceBuff': {
      if (action.mode === 'goldSpent' && !target) return
      const option: SeasonOption = action.mode === 'conviction' ? { kind: 'conviction', value: source.golden ? 4 : 2 } :
        { kind: 'goldSpent', value: (progress.turn?.spent ?? 0) * (source.golden ? 2 : 1), targetId: target!.id }
      offerOptions(state, player, source, option, units[source.unitId].name, [
        { id: 'attack', label: `+${option.value} 攻击力` }, { id: 'health', label: `+${option.value} 生命值` },
      ])
      return
    }
    case 'copyAttack': {
      const slot = player.board.indexOf(source)
      const neighbors = source.golden ? adjacentUnits(player.board, slot) : [player.board.slice(0, slot).findLast(unit => unit !== null)]
      for (const unit of neighbors) if (unit) buffRecruitTarget(state, player, unit, source.attack - unit.attack, 0, [], false, source, trigger, context.chain)
      return
    }
    case 'copyOpponent': copyOpponent(state, player, source, 1); return
    case 'resetHeroPower': {
      const hero = heroProgress(player)
      delete hero.usesThisTurn
      delete hero.totalUses
      return
    }
    case 'tierShop': {
      returnShop(state, player)
      for (let tier = 1; tier <= 6; tier += 1) {
        const candidates = recruitCandidates(state, player, { tier })
        if (candidates.length) createOffer(state, player, choose(state, candidates).id)
      }
      return
    }
    case 'opponentsShop': {
      returnShop(state, player)
      for (const opponent of state.players.filter(other => other !== player && other.rank === null)) {
        const best = (opponent.lastCombat?.warband ?? []).filter(unit => !unit.creation).sort((a, b) => unitTier(b) - unitTier(a))[0]
        if (best) createOffer(state, player, best.unitId, undefined, undefined, false)
      }
      return
    }
    case 'buddyQuest': {
      offerQuest(state, player, source)
      return
    }
    case 'stealGems': {
      if (!target || !isOwned(target)) return
      for (const unit of adjacentUnits(player.board, player.board.indexOf(target))) {
        const attack = unit.gemAttack ?? 0
        const health = unit.gemHealth ?? 0
        unit.attack = Math.max(0, unit.attack - attack)
        unit.health = Math.max(1, unit.health - health)
        delete unit.gemAttack
        delete unit.gemHealth
        target.gemAttack = (target.gemAttack ?? 0) + attack
        target.gemHealth = (target.gemHealth ?? 0) + health
        buffRecruitTarget(state, player, target, attack, health, [], false, source, trigger, context.chain)
      }
      return
    }
    case 'goldenDeathrattles': {
      const targets = source.golden ? deployed(player).filter(unit => unit !== source && hasDeathrattle(unit)) : target ? [target] : []
      for (const unit of targets) makeGolden(state, player, unit)
      return
    }
    case 'prizeEffect': resolvePrizeEffect(state, player, source, action.id, target); return
  }
}

const valueFor = (unit: OwnedUnit, value: EffectValue | undefined) => effectValue(value, unit.golden)

function giveRandomRecruit(state: MatchState, player: Player, filter: RecruitFilter) {
  const candidates = recruitCandidates(state, player, filter).filter(unit => canReceiveUnit(player, unit.id))
  if (!candidates.length) return undefined
  const unitId = drawFromPool(state, candidates)
  const unit = gainUnit(state, player, unitId, 1)
  if (!unit) releasePoolCopies(state, unitId, 1)
  return unit
}

function hasNativeDeathrattle(unit: OwnedUnit) {
  return hasDeathrattle({ ...unit, deathrattles: undefined })
}

function playBloodGem(state: MatchState, player: Player, recipient: OwnedUnit, source: OwnedUnit, chain?: Set<string>) {
  const effect = recruitEffectsFor(recipient)
  const counters = recipient.turnProgress ??= {}
  const bonus = counters.gems ? 0 : valueFor(recipient, effect?.firstGemBonus)
  counters.gems = (counters.gems ?? 0) + 1
  const aura = deployed(player).reduce((sum, unit) => sum + valueFor(unit, recruitEffectsFor(unit)?.gemAura), 0)
  const stats = 1 + aura + bonus
  recipient.gemAttack = (recipient.gemAttack ?? 0) + stats
  recipient.gemHealth = (recipient.gemHealth ?? 0) + stats
  buffRecruitTarget(state, player, recipient, stats, stats, [], false, source, 'onSpell', chain)
  runRecruitActions(state, player, recipient, effect?.onGem, { subject: recipient, chain }, 'onSpell')
  emitRecruit(state, player, 'onGem', { subject: recipient, chain })
}

export function discountBuddy(player: Player, amount: number) {
  const unitId = heroes[player.heroId ?? '']?.buddyId
  if (!unitId) return
  const progress = seasonProgress(player)
  const buys = progress.buddyBuys ?? 0
  if (buys < 2) progress.buddyCost = Math.max(0, (progress.buddyCost ?? (9 + 2 * units[unitId].tier + 2 * buys)) - amount)
}

export function recordSeasonCombat(player: Player, result: 'win' | 'tie' | 'loss') {
  if (player.lastCombat) player.lastCombat.result = result
  discountBuddy(player, result === 'loss' ? 2 : 3)
}

export function settleQuestCombat(state: MatchState, player: Player, result: CombatSideResult) {
  const specter = hasQuestReward(player, 'BG24_Reward_138')
  advanceQuest(state, player, 'combatEnd', Number(player.lastCombat?.result !== 'win'))
  advanceQuest(state, player, 'onSummon', result.summons)
  advanceQuest(state, player, 'onStatsGain', result.statsGained)
  advanceQuest(state, player, 'onAttack', result.attacks)
  advanceQuest(state, player, 'onAllyDeath', result.friendlyDeaths)
  advanceQuest(state, player, 'onDeathrattle', result.deathrattles)
  if (specter && result.lastFriendlyDeath) gainUnit(state, player, result.lastFriendlyDeath, 0)
}

export function beforeQuestCombat(state: MatchState, player: Player) {
  const allies = deployed(player)
  if (allies.length < 2) return
  const attacks = allies.map(unit => unit.attack + auraContributions(unit, allies).reduce((sum, aura) => sum + aura.attack, 0))
  if (attacks.every((attack, slot) => slot === 0 || attack >= attacks[slot - 1])) advanceQuest(state, player, 'combatStart')
}

function canRecruitNow(state: MatchState, player: Player, now?: number) {
  return state.phase === 'recruit' && (now === undefined || state.deadline !== null && now < state.deadline) &&
    !player.ready && player.rank === null && player.health > 0 && !recruitChoiceFor(player) && !heroSkipsRecruit(state, player)
}

function canReceiveBuddies(player: Player, unitId: string, count: number) {
  const duplicates = matches(player, unitId)
  let hand = handSize(player)
  let held = duplicates.length
  let inHand = duplicates.filter(unit => player.bench.includes(unit)).length
  for (let i = 0; i < count; i += 1) {
    if (held >= tripleSize(player, unitId) - 1) {
      hand = hand - inHand + 1
      held = inHand = 0
    } else {
      held += 1
      inHand += 1
      hand += 1
    }
    if (hand > handLimit(player)) return false
  }
  return true
}

export function buddyFor(state: MatchState, player: Player, now?: number): Snapshot['you']['buddy'] {
  const unitId = state.activeRaces && heroes[player.heroId ?? '']?.buddyId
  if (!unitId || !units[unitId]) return undefined
  const count = player.season?.buddyBuys ?? 0
  const cost = count === 2 ? 0 : player.season?.buddyCost ?? 9 + 2 * units[unitId].tier + 2 * count
  return { unitId, count, cost, canBuy: count < 2 && player.gold >= cost && canRecruitNow(state, player, now) &&
    canReceiveBuddies(player, unitId, count + 1) }
}

function buyBuddy(state: MatchState, player: Player): string | null {
  const buddy = buddyFor(state, player)
  if (!buddy || buddy.count === 2) return '伙伴已领取。'
  if (player.gold < buddy.cost) return '金币不足。'
  if (!buddy.canBuy) return '待命区已满。'
  const progress = seasonProgress(player)
  progress.buddyBuys = buddy.count + 1
  progress.buddyCost = buddy.count ? 0 : 11 + 2 * units[buddy.unitId].tier
  for (let i = 0; i <= buddy.count; i += 1) {
    const unit = gainUnit(state, player, buddy.unitId, 0)
    if (unit) recordEffect(player, unit, 'buddy', 'summon', [{ id: unit.id }])
  }
  spendGold(state, player, buddy.cost)
  return null
}

export function addSpell(state: MatchState, player: Player, spellId: string,
  options: Omit<RecruitSpell, 'id' | 'spellId'> = {}, chain?: Set<string>, combatResolved = false): boolean {
  if (!seasonSpells()[spellId]?.action || handSize(player) >= HAND_SIZE) return false
  ;(seasonProgress(player).spells ??= []).push({ id: `spell-${++state.nextId}`, spellId, ...options })
  emitRecruit(state, player, 'onGain', { chain, combatResolved })
  return true
}

function createSpellcraft(state: MatchState, player: Player, unit: OwnedUnit) {
  const spellId = recruitEffectsFor(unit)?.spellcraft?.[unit.golden ? 1 : 0]
  if (spellId && addSpell(state, player, spellId, { expires: state.round, unitId: unit.unitId })) {
    recordEffect(player, unit, 'spellcraft', 'action')
  }
}

export function spellViewsFor(state: MatchState, player: Player, now?: number): Snapshot['you']['spells'] {
  if (!state.activeRaces) return undefined
  return (player.season?.spells ?? []).flatMap(card => {
    const spell = seasonSpells()[card.spellId]
    if (!spell?.action) return []
    const targetIds = spell.target ? targetsMatching(player, spell.target).map(unit => unit.id) : []
    return [{ id: card.id, spellId: card.spellId, name: spell.name, text: card.tier ? `${spell.text} · ${card.tier}阶` : spell.text,
      targetIds, canCast: canRecruitNow(state, player, now) && (!spell.target || targetIds.length > 0) }]
  })
}

function castSpell(state: MatchState, player: Player, spellId: string, targetId?: string): string | null {
  const spells = player.season?.spells ?? []
  const index = spells.findIndex(card => card.id === spellId)
  const card = spells[index]
  const definition = card && seasonSpells()[card.spellId]
  if (!definition?.action) return '这张法术已失效。'
  const target = definition.target && targetsMatching(player, definition.target).find(unit => unit.id === targetId)
  if (definition.target ? !target : targetId !== undefined) return '法术目标无效。'
  spells.splice(index, 1)
  resolveSpell(state, player, card, target || undefined)
  return null
}

function resolveSpell(state: MatchState, player: Player, card: RecruitSpell, target?: RecruitTarget, chain?: Set<string>) {
  const spell = seasonSpells()[card.spellId]
  const source = { id: card.id, unitId: card.unitId ?? card.spellId, attack: 0, health: 1, golden: false, keywords: [], copies: 0 }
  let permanent = !!card.permanent
  if (spell.spellcraft && target && isOwned(target)) {
    const uses = valueFor(target, recruitEffectsFor(target)?.permanentSpellcraft)
    const counters = target.turnProgress ??= {}
    if ((counters.spellcraft ?? 0) < uses) {
      counters.spellcraft = (counters.spellcraft ?? 0) + 1
      permanent = true
    }
  }
  if (spell.spellcraft && (player.seasonHero?.savedPower ?? player.heroId) === 'BG23_HERO_304') {
    const hero = seasonProgress(player)
    if (hero.firstSpellcraftRound !== state.round) {
      hero.firstSpellcraftRound = state.round
      permanent = true
    }
  }
  runRecruitActions(state, player, source, spell.action, { spell: card, target, permanent, chain }, spell.spellcraft ? 'spellcraft' : 'onSpell')
  emitRecruit(state, player, 'onSpell', { spell: card, subject: target, target, chain })
}

export function sellValueFor(player: Player, unit: OwnedUnit): number {
  const effect = recruitEffectsFor(unit)
  const fromLoss = player.lastCombat?.result === 'loss' ? valueFor(unit, effect?.saleIfLost) : 0
  return (fromLoss || valueFor(unit, effect?.saleValue) || economy.sell) + (unit.saleBonus ?? 0)
}

export function refreshCostFor(player: Player): number {
  return hasFreeRefresh(player) || (player.season?.freeRefreshes ?? 0) > 0 ? 0 : seasonHeroRefreshCost(player) ?? economy.reroll
}

function hasFreeRefresh(player: Player) {
  const progress = player.season
  const free = (progress?.freeRefreshesEachTurn ?? 0) > (progress?.turn?.refreshed ?? 0)
  const ratKing = player.seasonHero?.rotationRace
  const buddy = ratKing && deployed(player).some(unit => recruitEffectsFor(unit)?.heroModifier === 'ratKingRefresh')
  const freeFromBuddy = buddy && !player.shop.some(offer => offer && hasMinionRace(offer, ratKing))
  return free || !!freeFromBuddy || seasonHeroRefreshCost(player) === 0
}

function recordGoldSpent(state: MatchState, player: Player, amount: number) {
  if (!amount) return
  turnProgress(player).spent += amount
  emitRecruit(state, player, 'onSpend', { spent: amount })
}

function spendGold(state: MatchState, player: Player, amount: number) {
  player.gold -= amount
  recordGoldSpent(state, player, amount)
}

function recordRefresh(state: MatchState, player: Player, higher: readonly string[] = []) {
  turnProgress(player).refreshed += 1
  seasonHeroRefreshStarted(player)
  player.frozen = false
  returnShop(state, player)
  const firstSpecialSlot = economy.shopSize[player.tier - 1] - higher.length
  higher.forEach((unitId, index) => createOffer(state, player, unitId, firstSpecialSlot + index))
  if (hasQuestReward(player, 'BG24_Reward_313')) wisdomRefresh(state, player)
  fillShop(state, player)
  const ops = seasonHeroOps(state, player)
  seasonHeroRefreshed(state, player, ops)
  fillShop(state, player)
  finishShopOpening(state, player)
  emitRecruit(state, player, 'onRefresh', {})
}

function wisdomRefresh(state: MatchState, player: Player) {
  // Contemporary players documented these outcomes. The proc rate and pool weights are estimates.
  // https://www.reddit.com/r/BobsTavern/comments/x80qzy/how_exactly_does_wondrous_wisdomball_work/
  if (!nextIntForReward(state, 20)) return
  const shopSlots = Array.from({ length: BOARD_SIZE }, (_, slot) => slot)
  const slots = shopSlots.slice(0, shopSize(state, player)).filter(slot => !player.shop[slot])
  const openSlots = shopSlots.filter(slot => !player.shop[slot])
  const modifyOffers = (modify: (offers: ShopOffer[]) => void) => () => {
    fillShop(state, player)
    modify(player.shop.filter(offer => offer !== null))
  }
  const stock = recruitsFor(state).filter(unit => state.pool[unit.id] > 0)
  const inTier = stock.filter(unit => unit.tier <= player.tier)
  const allies = deployed(player)
  const mirror = allies.filter(unit => !unit.creation && !unit.shiftsInBench)
  const races = state.activeRaces!.filter(race => allies.some(unit => hasMinionRace(unit, race)) && inTier.some(unit => hasRace(unit, race)))
  const triples = stock.filter(unit => {
    const owned = matches(player, unit.id).length
    const needed = tripleSize(player, unit.id) - owned
    return owned > 0 && needed > 0 && needed <= slots.length && state.pool[unit.id] >= needed
  })
  const repeats = inTier.filter(unit => state.pool[unit.id] >= openSlots.length)

  const fillFrom = (pool: readonly UnitDefinition[]) => {
    for (const slot of slots) {
      const available = pool.filter(unit => state.pool[unit.id] > 0)
      if (!available.length) break
      createOffer(state, player, choose(state, available).id, slot)
    }
  }
  const refreshes = [
    modifyOffers(offers => {
      for (const offer of offers) buffRecruitTarget(state, player, offer, player.tier, player.tier)
    }),
    modifyOffers(offers => {
      for (const offer of offers) buffRecruitTarget(state, player, offer, 0, 0, ['shield'])
    }),
    modifyOffers(offers => {
      const candidates = offers.filter(offer => !offer.golden)
      if (candidates.length) makeGolden(state, player, choose(state, candidates))
    }),
  ]
  const pools = [stock.filter(unit => unit.tier > player.tier), stock.filter(unit => unit.legendary),
    ...wisdomNeutralShops.map(group => stock.filter(unit => group.includes(unit.sourceId ?? unit.id)))]
  for (const pool of pools) if (pool.length && slots.length) refreshes.push(() => fillFrom(pool))
  if (races.length && slots.length) refreshes.push(() => {
    const race = choose(state, races)
    fillFrom(inTier.filter(unit => hasRace(unit, race)))
  })
  if (mirror.length && openSlots.length) refreshes.push(() => {
    mirror.slice(0, openSlots.length).forEach((unit, index) => createOffer(state, player, unit.unitId, openSlots[index], undefined, false))
  })
  if (triples.length) refreshes.push(() => {
    const unit = choose(state, triples)
    const needed = tripleSize(player, unit.id) - matches(player, unit.id).length
    for (const slot of slots.slice(-needed)) createOffer(state, player, unit.id, slot)
  })
  if (repeats.length && openSlots.length) refreshes.push(() => {
    const unit = choose(state, repeats)
    for (const slot of openSlots) createOffer(state, player, unit.id, slot)
  })
  choose(state, refreshes)()
  recordEffect(player, cardSource(state, 'BG24_Reward_313'), 'onRefresh', 'action')
}

function cardSource(state: MatchState, unitId: string): OwnedUnit {
  return { id: `effect-${++state.nextId}`, unitId, copies: 0, attack: 0, health: 1, golden: false, keywords: [] }
}

function resolveRecruitOption(state: MatchState, player: Player, optionId: string, action: SeasonOption, source?: EffectSource) {
  const progress = seasonProgress(player)
  switch (action.kind) {
    case 'conviction':
      if (optionId === 'attack') progress.convictionAttack = (progress.convictionAttack ?? 0) + action.value
      else progress.convictionHealth = (progress.convictionHealth ?? 0) + action.value
      break
    case 'goldSpent': {
      const target = [...deployed(player), ...player.shop].find(unit => unit?.id === action.targetId)
      if (target) buffRecruitTarget(state, player, target, optionId === 'attack' ? action.value : 0, optionId === 'health' ? action.value : 0,
        [], false, source && { ...cardSource(state, source.unitId), ...source }, 'battlecry')
      break
    }
    case 'quest': (progress.quests ??= []).push(action.options[optionId]); break
    case 'questReward': {
      const reward = progress.turnReward = action.options[optionId]
      questRewardsAtTurnStart(state, player, [reward])
      break
    }
    case 'prize':
    case 'spellcraft': {
      const expires = action.kind === 'spellcraft' ? state.round : undefined
      if (addSpell(state, player, optionId, { expires })) {
        emitRecruit(state, player, 'onDiscover', { spell: { id: '', spellId: optionId, expires } })
      }
      break
    }
    case 'secret':
      if (activateSecret(player, optionId) && optionId === 'TB_Bacon_Secrets_12') progress.iceBlockDiscovered = true
      break
    case 'heroPower': {
      const hero = heroProgress(player)
      hero.savedPower = optionId
      delete hero.usesThisTurn
      break
    }
    case 'battlecryTarget': {
      const unit = deployed(player).find(unit => unit.id === action.unitId)
      if (unit) activateUnitBattlecry(state, player, unit, optionId)
      break
    }
  }
}

function availablePrizes(tier: number) {
  return Object.entries(seasonSpells()).filter(([, spell]) => spell.prizeTier === tier && spell.action)
}

function offerDarkmoonPrize(state: MatchState, player: Player, source: OwnedUnit | undefined, tier: number) {
  const prizes = sample(state, availablePrizes(tier), 3)
  if (prizes.length) offerOptions(state, player, source, { kind: 'prize' }, '发现暗月奖品',
    prizes.map(([id, spell]) => ({ id, label: `${spell.name} · ${spell.text}` })))
}

function takeTavern(state: MatchState, player: Player) {
  for (const [slot, offer] of player.shop.entries()) if (offer) buy(state, player, slot, offer.id, 0)
}

function spinYogg(state: MatchState, player: Player, source: OwnedUnit) {
  const allies = deployed(player)
  const [roll, random] = nextInt(state.random, 100)
  state.random = random
  const spin = Math.floor(roll / 19)
  if (spin === 0) {
    const progress = seasonProgress(player)
    progress.extraHeroRepeats = (progress.extraHeroRepeats ?? 0) + 1
  } else if (spin === 1) {
    const prizes = [1, 2, 3, 4].flatMap(availablePrizes)
    if (prizes.length) for (let i = 0; i < 2; i += 1) addSpell(state, player, choose(state, prizes)[0])
  } else if (spin === 2) {
    const stats = sample(state, allies.map(unit => ({ attack: unit.attack + 3, health: unit.health + 3 })), allies.length)
    allies.forEach((unit, i) => buffRecruitTarget(state, player, unit, stats[i].attack - unit.attack, stats[i].health - unit.health, [], false, source, 'sell'))
  } else if (spin === 3) {
    takeTavern(state, player)
    recordRefresh(state, player)
  } else if (spin === 4) {
    while (allies.length && player.shop.some(Boolean)) consumeOffer(state, player, choose(state, allies), 1, source, 'sell')
    recordRefresh(state, player)
  } else {
    const offers = player.shop.filter(Boolean) as ShopOffer[]
    const targets = [...allies, ...offers, null, null]
    for (let i = 0; i < 100; i += 1) {
      const target = choose(state, targets)
      if (!target) break
      buffRecruitTarget(state, player, target, 4, 4, [], false, source, 'sell')
    }
  }
}

function resolvePrizeEffect(state: MatchState, player: Player, source: OwnedUnit, id: string, target?: RecruitTarget) {
  const progress = seasonProgress(player)
  switch (id) {
    case 'gruul': {
      if (target && isOwned(target)) {
        const counters = target.recruitProgress ??= {}
        counters.gruul = (counters.gruul ?? 0) + 2
      }
      break
    }
    case 'opponent': {
      const unitIds = player.lastCombat?.opponent ?? []
      if (unitIds.length) offerRecruitChoice(state, player, { unitIds, source: 'generated' }, 1, source)
      break
    }
    case 'heroPower': {
      const eligible = Object.values(heroes).filter(hero => hero.buddyId && hero.kind === 'active' && hero.id !== player.heroId)
      offerOptions(state, player, source, { kind: 'heroPower' }, '发现英雄技能', sample(state, eligible, 3)
        .map(hero => ({ id: hero.id, label: `${hero.powerName ?? hero.name} · ${hero.description}` })))
      break
    }
    case 'unlimitedCoin': player.gold += 1; progress.unlimitedCoins = (progress.unlimitedCoins ?? 0) + 1; break
    case 'raiseStakes': case 'repeatCustomer': {
      if (!target || !isOwned(target) || handSize(player) >= HAND_SIZE) break
      if (id === 'raiseStakes') makeGolden(state, player, target)
      else buffRecruitTarget(state, player, target, 2, 2)
      takeUnit(player, target.id)
      player.bench.push(target)
      emitRecruit(state, player, 'onGain', { subject: target, duplicate: matches(player, target.unitId).length > 1 })
      break
    }
    case 'doubleAttack':
      if (target) buffRecruitTarget(state, player, target, (isOwned(target) ? target.attack : effectiveOffer(player, target).attack) + 4, 0)
      break
    case 'buyDiscount': progress.buyDiscount = (progress.buyDiscount ?? 0) + 1; break
    case 'openBar': progress.freeRefreshesEachTurn = Math.max(5, progress.freeRefreshesEachTurn ?? 0); break
    case 'iceBlock': activateSecret(player, 'TB_Bacon_Secrets_12'); break
    case 'kidnapSack': {
      if (!target || handSize(player) >= HAND_SIZE) break
      if (isOwned(target)) {
        takeUnit(player, target.id)
        player.bench.push(target)
        emitRecruit(state, player, 'onGain', { subject: target })
      } else {
        const slot = player.shop.indexOf(target)
        const stats = effectiveOffer(player, target)
        const base = statsFor(target.unitId, false)
        const unit = gainUnit(state, player, target.unitId, offerCopies(state, player, target), false,
          { attackBonus: stats.attack - base.attack - stats.globalAttack, healthBonus: stats.health - base.health - stats.globalHealth }, target)
        if (unit && slot >= 0) {
          player.shop[slot] = null
          if (progress.offers) delete progress.offers[target.id]
        }
      }
      break
    }
    case 'freshTab': player.gold = Math.max(player.gold, Math.min(season3Economy.goldCap, season3Economy.startingGold + state.round - 1)); break
    case 'brann': progress.battlecryBonus = Math.max(2, progress.battlecryBonus ?? 0); break
    case 'previousPrizes': for (const tier of [1, 2, 3]) offerDarkmoonPrize(state, player, source, tier); break
    case 'shopSize': progress.bonusShopSize = (progress.bonusShopSize ?? 0) + 1; fillShop(state, player); break
    case 'goldenOffer': {
      const eligible = player.shop.filter((offer): offer is ShopOffer => offer !== null && !offer.golden)
      if (eligible.length) makeGolden(state, player, choose(state, eligible))
      break
    }
    case 'stealTavern': takeTavern(state, player); recordRefresh(state, player); break
  }
}

function spellcraftChoices(player: Player): string[] {
  return [...new Set(season3RecruitUnits.filter(unit => unit.tier <= player.tier)
    .flatMap(unit => recruitEffectsFor(unit)?.spellcraft?.[0] ?? []))]
}

function secretChoices(player: Player) {
  const progress = player.season
  if ((progress?.secrets?.length ?? 0) >= 5) return []
  return Object.keys(seasonSpells()).filter(id => id.startsWith('TB_Bacon_Secrets_') && !progress?.secrets?.includes(id) &&
    (id !== 'TB_Bacon_Secrets_12' || !progress?.iceBlockDiscovered))
}

function activateSecret(player: Player, id: string) {
  const secrets = seasonProgress(player).secrets ??= []
  if (secrets.length >= 5 || secrets.includes(id)) return false
  secrets.push(id)
  return true
}

export function secretViewsFor(player: Player): Snapshot['you']['secrets'] {
  return player.season?.secrets?.map(id => ({ id, name: seasonSpells()[id].name, text: seasonSpells()[id].text }))
}

function specialPowerChoices(player: Player, id: string) {
  if (id === 'BG23_HERO_304') return handSize(player) < HAND_SIZE ? spellcraftChoices(player) : []
  if (id === 'TB_BaconShop_HERO_21') return secretChoices(player)
  return []
}

function chooseBattlecryTarget(state: MatchState, player: Player, unit: OwnedUnit) {
  const targets = targetsForBattlecry(state, player, player.board, unit.unitId, unit.golden, unit.id, unit.creation)
  if (!targets.length) return runSeasonBattlecry(state, player, unit)
  offerOptions(state, player, unit, { kind: 'battlecryTarget', unitId: unit.id }, '选择战吼目标', targets.map(target => ({
    id: target.id, label: `${units[target.unitId].name} · ${isOwned(target) ? '战团' : '酒馆'}`,
  })))
}

function swapOffer(state: MatchState, player: Player, unit: OwnedUnit, offer: ShopOffer, bonus: number) {
  const boardSlot = player.board.indexOf(unit)
  const shopSlot = player.shop.indexOf(offer)
  if (boardSlot < 0 || shopSlot < 0) return
  const stats = effectiveOffer(player, offer)
  const base = statsFor(offer.unitId, !!offer.golden)
  const incoming = acquireUnit(state, player, offer.unitId, offerCopies(state, player, offer), !!offer.golden, [], {
    attackBonus: stats.attack - base.attack - stats.globalAttack + bonus,
    healthBonus: stats.health - base.health - stats.globalHealth + bonus,
  }, offer)
  const { deathrattles, extraCopies, gemAttack, gemHealth, temporary, saleBonus, purchasedTurn, recruitProgress } = unit
  const outgoingBase = statsFor(unit.unitId, unit.golden)
  const outgoing = createOffer(state, player, unit.unitId, shopSlot, {
    attackBonus: unit.attack - outgoingBase.attack - (unit.globalAttack ?? 0) + bonus,
    healthBonus: unit.health - outgoingBase.health - (unit.globalHealth ?? 0) + bonus,
    keywords: [...unit.keywords],
  }, false, unit.copies)!
  Object.assign(offerState(player, outgoing), { deathrattles, extraCopies, gemAttack, gemHealth, temporary, saleBonus, purchasedTurn, recruitProgress })
  if (player.season?.offers) delete player.season.offers[offer.id]
  player.board[boardSlot] = incoming
  combineOnBoard(state, player, incoming)
}

export function seasonHeroOps(state: MatchState, player: Player): SeasonHeroOps {
  return {
    gain(unitId, options) {
      const { copies = 0, golden, offer, exact } = options ?? {}
      let bonus: OfferBonuses | undefined
      if (exact || offer) {
        const base = statsFor(unitId, !!(golden ?? exact?.golden ?? offer?.golden))
        const stats = exact ?? effectiveOffer(player, offer!)
        bonus = { attackBonus: stats.attack - base.attack, healthBonus: stats.health - base.health }
        if (!exact && offer) {
          const global = globalStats(player, units[unitId], !!(golden ?? offer.golden))
          bonus.attackBonus! -= global.attack
          bonus.healthBonus! -= global.health
        }
      }
      const copy = exact ? { id: '', unitId, keywords: exact.keywords } : offer
      const gained = gainUnit(state, player, unitId, copies, !!(golden ?? exact?.golden ?? offer?.golden), bonus, copy)
      if (gained && exact?.deathrattles) gained.deathrattles = [...(gained.deathrattles ?? []), ...structuredClone(exact.deathrattles)]
      if (gained && exact?.creation) gained.creation = { ...exact.creation }
      if (gained && offer && player.season?.offers) delete player.season.offers[offer.id]
      return gained
    },
    canGain: (unitId, golden) => canReceiveUnit(player, unitId, golden),
    discovered: unit => emitRecruit(state, player, 'onDiscover', { subject: unit }),
    buff: (unit, attack, health, keywords) => buffRecruitTarget(state, player, unit, attack, health, keywords),
    temporary: (unit, attack, health, keywords) => buffRecruitTarget(state, player, unit, attack, health, keywords, true),
    makeGolden: unit => makeGolden(state, player, unit),
    take: unit => removeRecruitTarget(state, player, unit),
    addSpell: spellId => {
      const extra = spellId === 'BG20_GEM' ? deployed(player).reduce((sum, unit) => sum + valueFor(unit, recruitEffectsFor(unit)?.extraGems), 0) : 0
      for (let i = 0; i <= extra; i += 1) addSpell(state, player, spellId)
    },
    offerPrize: tier => offerDarkmoonPrize(state, player, undefined, tier),
    offerQuest: () => offerQuest(state, player),
    refresh: higher => recordRefresh(state, player, higher),
    consume: unit => consumeOffer(state, player, unit),
    hurt: amount => hurtHero(state, player, undefined, 'heroPower', amount),
    buyOffer: (offer, attack, health, setStats) => buy(state, player, player.shop.indexOf(offer), offer.id, 0, health, attack, setStats) === null,
    addOffer: (unitId, slot, bonus, fromPool, copies) => createOffer(state, player, unitId, slot, bonus, fromPool, copies),
    releaseOffer: offer => releaseOffer(state, player, offer),
    offerCopies: offer => offerCopies(state, player, offer),
    offerStats: offer => effectiveOffer(player, offer),
    swapOffer: (unit, offer, bonus) => swapOffer(state, player, unit, offer, bonus),
    triggerBattlecry: unit => chooseBattlecryTarget(state, player, unit),
    attachDeathrattle: (unit, unitId) => (unit.deathrattles ??= []).push({ unitId, golden: false }),
    createUndead(primary, secondary) {
      if (!canReceiveUnit(player)) return false
      const unit = newUnit(state, season3UnitId('BG25_HERO_100pt'), 0)
      const first = units[primary]
      const second = units[secondary]
      Object.assign(unit, { creation: { primary, secondary }, attack: first.attack + second.attack, health: first.health + second.health,
        keywords: [...new Set([...first.keywords ?? [], ...second.keywords ?? []])] })
      syncGlobalStats(player, unit)
      player.bench.push(unit)
      emitRecruit(state, player, 'onGain', { subject: unit })
      return true
    },
    canUseSpecialPower: id => specialPowerChoices(player, id).length > 0,
    specialPower(id) {
      const options = specialPowerChoices(player, id)
      if (!options.length) return false
      const spellcraft = id === 'BG23_HERO_304'
      offerOptions(state, player, cardSource(state, id), { kind: spellcraft ? 'spellcraft' : 'secret' },
        spellcraft ? '发现塑造法术' : '发现奥秘', sample(state, options, 3).map(id => ({
          id, label: `${seasonSpells()[id].name} · ${seasonSpells()[id].text}`,
        })))
      return true
    },
  }
}

export function applyCombatMutations(state: MatchState, player: Player, mutations: readonly CombatMutation[]) {
  if (!state.activeRaces) return
  const progress = seasonProgress(player)
  for (const mutation of mutations) {
    switch (mutation.kind) {
      case 'buff': {
        const target = deployed(player).find(unit => unit.id === mutation.id)
        if (!target) break
        applyGains(target, mutation.attack, mutation.health, mutation.keywords)
        if (mutation.deathrattles?.length) (target.deathrattles ??= []).push(...structuredClone(mutation.deathrattles))
        break
      }
      case 'addCard': {
        if (seasonSpells()[mutation.unitId]?.action) addSpell(state, player, mutation.unitId, {}, undefined, mutation.combatResolved)
        else if (units[mutation.unitId] && canReceiveUnit(player, mutation.unitId)) {
          const copies = Number(state.pool[mutation.unitId] > 0)
          if (copies) state.pool[mutation.unitId] -= 1
          if (!gainUnit(state, player, mutation.unitId, copies, false, undefined, undefined, undefined, mutation.combatResolved)) {
            releasePoolCopies(state, mutation.unitId, copies)
          }
        }
        break
      }
      case 'shopBuff': (progress.gameShopBuffs ??= []).push({ race: mutation.race, attack: mutation.attack, health: mutation.health }); break
      case 'sellValue': {
        const target = deployed(player).find(unit => unit.id === mutation.id)
        if (target) target.saleBonus = (target.saleBonus ?? 0) + mutation.amount
        break
      }
      case 'undeadAttack': progress.undeadAttack = (progress.undeadAttack ?? 0) + mutation.amount; break
      case 'eternalKnightDeaths': progress.knightDeaths = (progress.knightDeaths ?? 0) + mutation.amount; break
      case 'secret':
        if (mutation.active) activateSecret(player, mutation.unitId)
        else progress.secrets = progress.secrets?.filter(id => id !== mutation.unitId)
        break
      case 'remember': {
        const memory = progress.combatMemory ??= {}
        memory[mutation.key] = (memory[mutation.key] ?? 0) + mutation.amount
        break
      }
    }
  }
  for (const target of [...deployed(player), ...player.bench]) syncGlobalStats(player, target)
}

function seasonRecruitBot(state: MatchState, player: Player) {
  const now = state.deadline === null ? undefined : state.deadline - 1
  if (heroSkipsRecruit(state, player)) {
    finishSeasonHeroChoices(state, player, seasonHeroOps(state, player))
    return
  }
  const usedPower = () => {
    const power = heroPowerFor(state, player)
    if (!power?.canUse) return false
    const targetId = power.targetIds[0]
    const secondTargetId = power.maxTargets === 2 ? power.targetIds[1] : undefined
    return recruit(state, player, { type: 'UseHeroPower', targetId, secondTargetId }) === null
  }
  for (let attempts = 0; attempts < 24 && player.health > 0; attempts += 1) {
    const choice = recruitChoiceFor(player)
    if (choice) {
      const reason = recruit(state, player, { type: 'ChooseOption', choiceId: choice.id, optionId: choice.options[0].id })
      if (!reason) continue
      break
    }
    const buddy = buddyFor(state, player, now)
    if (buddy?.canBuy && (buddy.cost <= 1 || deployed(player).length >= 3)) {
      if (recruit(state, player, { type: 'BuyBuddy' }) === null) continue
    }
    const playable = player.bench[0]
    if (playable) {
      const empty = player.board.indexOf(null)
      const host = playable.keywords.includes('magnetic') ? player.board.findIndex(unit => magneticHost(playable.unitId, unit)) : -1
      const targets = targetsForBattlecry(state, player, player.board, playable.unitId, playable.golden, playable.id, playable.creation)
      if (host >= 0 && (empty >= 0 || /^BG25_807t[23]?$/.test(rawUnitId(playable)))) {
        if (recruit(state, player, { type: 'PlayUnit', slot: host, unitId: playable.id, magnetic: true, targetId: targets[0]?.id }) === null) continue
      }
      if (empty >= 0) {
        if (recruit(state, player, { type: 'PlayUnit', slot: empty, unitId: playable.id, targetId: targets[0]?.id }) === null) continue
      } else {
        const weakest = deployed(player).sort((a, b) => strength(a) - strength(b))[0]
        if ((playable.tripleReward || strength(playable) > strength(weakest)) && recruit(state, player, { type: 'SellUnit', unitId: weakest.id }) === null) continue
      }
    }
    const spell = spellViewsFor(state, player, now)?.find(spell => spell.canCast)
    if (spell && recruit(state, player, { type: 'CastSpell', spellId: spell.id, targetId: spell.targetIds[0] }) === null) continue
    if (player.upgradeCost !== null && player.gold >= player.upgradeCost && player.health > 8 && deployed(player).length >= player.tier &&
        recruit(state, player, { type: 'UpgradeTavern' }) === null) continue
    const best = player.shop.flatMap((offer, slot) => {
      if (!offer || !canAfford(player, priceFor(player, offer)) || !canReceiveUnit(player, offer.unitId, offer.golden)) return []
      const stats = effectiveOffer(player, offer)
      const score = stats.attack + stats.health + stats.keywords.length * 1.5 + matches(player, offer.unitId).length * 4
      return [{ offer, slot, score }]
    }).sort((a, b) => b.score - a.score)[0]
    const weakest = Math.min(...player.board.map(unit => unit ? strength(unit) : 0))
    if (best && (best.score > weakest || matches(player, best.offer.unitId).length > 0) &&
        recruit(state, player, { type: 'BuyUnit', slot: best.slot, offerId: best.offer.id }) === null) continue
    if (usedPower()) continue
    if (player.gold >= refreshCostFor(player) + 2 && recruit(state, player, { type: 'RerollShop' }) === null) continue
    break
  }
}
