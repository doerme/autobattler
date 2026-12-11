import { hasRace, unitRaces, units, unitTier } from '@autobattler/content'
import type { EffectValue, Race, UnitDefinition } from '@autobattler/content'
import type { Keyword, ShopOffer } from '@autobattler/protocol'
import type { OwnedUnit } from './recruit.ts'
import type { QuestProgress, QuestReward } from './season3-reward-data.ts'

export type RecruitTarget = OwnedUnit | ShopOffer

export interface TargetFilter {
  area: 'board' | 'either'
  race?: Race
  races?: Race[]
  excludeIds?: string[]
  nongolden?: true
  maxTier?: number
  buddy?: true
  deathrattle?: true
  onlyNormalSource?: true
}

export interface RecruitFilter {
  source?: 'pool' | 'buddies' | 'generated'
  race?: Race
  races?: Race[]
  unitIds?: readonly string[]
  excludeSelf?: true
  excludeUnitId?: string
  needsFriendly?: true
  battlecry?: true
  atOrBelowTier?: true
  exactTier?: true
  subjectTier?: true
  nextTier?: true
  scoutTier?: true
  rewardTier?: true
  singleOwned?: true
  tier?: number
  maxTier?: number
}

type Recipient = 'self' | 'subject' | 'target' | 'adjacent' | 'died' | {
  race?: Race
  others?: true
  excludeSubject?: true
  all?: true
  count?: EffectValue
  differentRaces?: number
  keyword?: Keyword
  tier?: number
  golden?: true
}

export type RecruitTrigger = 'onPlay' | 'onBuy' | 'onSell' | 'onSummon' | 'onOffer' | 'onGain' | 'onSpell' | 'onSpend' |
  'onRefresh' | 'onUpgrade' | 'onGem' | 'onAttackGain' | 'onHealthGain' | 'onStatsGain' | 'onDiscover' | 'heroPower'

interface TriggerFilter {
  race?: Race
  effect?: 'battlecry' | 'deathrattle'
  unitIds?: string[]
  keyword?: Keyword
  self?: true
  other?: true
  duplicate?: true
  spellcraft?: true
  banana?: true
  spellId?: string
  equalStats?: true
  sameTier?: true
}

type Scale = 'otherMurlocs' | 'dragons' | 'nagas' | 'tier' | 'unspentGold' | 'missingHealth' | 'onePlusPlayed' |
  'piratesBought' | 'piratesPlayed' | 'goldenMinions' | 'subjectTier' | 'elementals' | 'races'

export type RecruitAction =
  | { kind: 'buff'; target: Recipient; attack: EffectValue; health: EffectValue; keyword?: Keyword;
      temporary?: true | 'normal'; scale?: Scale | 'sourceStats' | 'subjectGains'; repeats?: EffectValue }
  | { kind: 'spell'; spellId: string; count: EffectValue }
  | { kind: 'gems'; count: EffectValue; target: Recipient }
  | { kind: 'gain' | 'discover'; count: EffectValue; filter: RecruitFilter }
  | { kind: 'gold' | 'heroDamage' | 'undeadAttack' | 'buddyDiscount' | 'upgradeDiscount' | 'setStats' | 'heroDiscount' |
      'heroCharges' | 'discoverBuff'; value: EffectValue; scale?: Scale }
  | { kind: 'golden'; temporary?: true }
  | { kind: 'consume' | 'removeForNeighbors'; target?: Recipient; multiplier: EffectValue }
  | { kind: 'transform' | 'transformShop'; tiers: EffectValue; race?: Race }
  | { kind: 'summon'; unitId: string; count?: EffectValue; golden?: true }
  | { kind: 'shopBuff'; attack: EffectValue; health: EffectValue; race?: Race; persistence: 'turn' | 'game' }
  | { kind: 'neighborBattlecry'; race: Race }
  | { kind: 'progress'; key: string; every: number; action: RecruitActions }
  | { kind: 'once'; key: string; action: RecruitActions }
  | { kind: 'freeRefresh' | 'monkey' | 'oddTiers' | 'copyDeathrattles' | 'copySpellcraft' | 'copyOfferSpell' |
      'copyFrozen' | 'powerBuddy' | 'lowestHealthCopy' | 'yoggWheel' | 'darkmoonPrize'; count: EffectValue }
  | { kind: 'opponentBuddy'; count: EffectValue; opponent: 'next' | 'last' }
  | { kind: 'addOffer'; count?: EffectValue; filter: RecruitFilter; attack?: EffectValue; health?: EffectValue }
  | { kind: 'choiceBuff'; mode: 'conviction' | 'goldSpent' }
  | { kind: 'copyAttack'; neighbors: true }
  | { kind: 'prizeEffect'; id: string }
  | { kind: 'copyOpponent' | 'resetHeroPower' | 'tierShop' | 'opponentsShop' | 'buddyQuest' | 'stealGems' | 'goldenDeathrattles' | 'swapStats' }

export type RecruitActions = RecruitAction | RecruitAction[]

export interface ShopAura {
  attack: EffectValue
  health: EffectValue
  race?: Race
  perKeyword?: true
  perRefresh?: true
}

export interface SeasonUnitRecruitEffects {
  battlecry?: RecruitActions
  target?: TargetFilter
  triggers?: { trigger: RecruitTrigger; action: RecruitActions; filter?: TriggerFilter }[]
  turnStart?: RecruitActions
  turnEnd?: RecruitActions
  sell?: RecruitActions
  spellcraft?: [string, string]
  permanentSpellcraft?: EffectValue
  cost?: 'health'
  combineCount?: 2
  shopAura?: ShopAura
  firstGemBonus?: EffectValue
  gemAura?: EffectValue
  onGem?: RecruitActions
  extraGems?: EffectValue
  saleValue?: EffectValue
  saleIfLost?: EffectValue
  saleDiscoverTier?: true
  heroModifier?: string
  endTurnMultiplier?: EffectValue
  extraOffers?: { count: EffectValue; race: Race; frozen?: true }
  replaceHeroDamage?: EffectValue
}

export interface SeasonSpellDefinition {
  name: string
  text: string
  action: RecruitActions
  target?: TargetFilter
  spellcraft?: true
  banana?: true
}

export interface RecruitSpell {
  id: string
  spellId: string
  expires?: number
  tier?: number
  unitId?: string
  permanent?: true
}

export interface TemporaryBuff {
  attack: number
  health: number
  keywords: Keyword[]
  suppressedKeywords?: Keyword[]
  golden?: true
}

export interface SeasonOfferState {
  copies?: number
  extraCopies?: Record<string, number>
  attack?: number
  health?: number
  temporary?: TemporaryBuff
  deathrattles?: OwnedUnit['deathrattles']
  gemAttack?: number
  gemHealth?: number
  saleBonus?: number
  purchasedTurn?: number
  recruitProgress?: Record<string, number>
}

export interface SeasonRecruitState {
  buddyCost?: number
  buddyBuys?: number
  spells?: RecruitSpell[]
  offers?: Record<string, SeasonOfferState>
  freeRefreshes?: number
  bonusShopSize?: number
  buyDiscount?: number
  freeRefreshesEachTurn?: number
  immuneThisTurn?: true
  battlecryBonus?: number
  unlimitedCoins?: number
  extraHeroRepeats?: number
  firstSpellcraftRound?: number
  secrets?: string[]
  iceBlockDiscovered?: true
  startTurnBuffs?: Record<string, number>
  turnShopBuffs?: { race?: Race; attack: number; health: number }[]
  gameShopBuffs?: { race?: Race; attack: number; health: number }[]
  undeadAttack?: number
  knightDeaths?: number
  playedPirates?: number
  heroDiscount?: number
  heroCharges?: number
  convictionAttack?: number
  convictionHealth?: number
  combatMemory?: Record<string, number>
  turn?: { spent: number; bought: number; piratesBought: number; played: number; refreshed: number; round?: number; battlecries?: number }
  quests?: QuestProgress[]
  questRewards?: QuestReward[]
  turnReward?: QuestReward
}

export function recruitEffectsFor(value: Pick<RecruitTarget, 'unitId'> | UnitDefinition): SeasonUnitRecruitEffects | undefined {
  const definition: UnitDefinition & { recruitEffects?: unknown } = 'unitId' in value ? units[value.unitId] : value
  return definition?.recruitEffects as SeasonUnitRecruitEffects | undefined
}

export function creationEffectsFor(unit: Pick<OwnedUnit, 'creation'>) {
  return unit.creation ? [unit.creation.primary, unit.creation.secondary].flatMap(id => recruitEffectsFor(units[id]) ?? []) : []
}

export function rawUnitId(value: Pick<RecruitTarget, 'unitId'>): string {
  return units[value.unitId]?.sourceId ?? value.unitId
}

export function hasBattlecry(value: (Pick<RecruitTarget, 'unitId'> & Pick<OwnedUnit, 'creation'>) | UnitDefinition): boolean {
  const definition = 'unitId' in value ? units[value.unitId] : value
  const creation = 'unitId' in value ? value.creation : undefined
  return Boolean(definition?.effects?.battlecry || recruitEffectsFor(definition)?.battlecry ||
    creation && [creation.primary, creation.secondary].some(unitId => hasBattlecry(units[unitId])))
}

export function hasDeathrattle(value: Pick<OwnedUnit, 'unitId' | 'creation' | 'deathrattles'>): boolean {
  const definition = units[value.unitId]
  return Boolean(definition?.effects?.deathrattle || ('deathrattles' in value && value.deathrattles?.length) ||
    (value.creation && [value.creation.primary, value.creation.secondary].some(unitId => hasDeathrattle({ unitId }))) ||
    (definition as UnitDefinition & { combatEffects?: { deathrattle?: unknown } })?.combatEffects?.deathrattle ||
    definition?.text.includes('亡语'))
}

export function targetMatches(filter: TargetFilter, target: RecruitTarget): boolean {
  const definition = units[target.unitId]
  return (!filter.race || hasRace(definition, filter.race)) &&
    (!filter.races || filter.races.some(race => hasRace(definition, race))) &&
    (!filter.excludeIds || !filter.excludeIds.includes(rawUnitId(target))) &&
    (!filter.nongolden || !target.golden) && (!filter.buddy || Boolean(definition.buddy)) &&
    (filter.maxTier === undefined || unitTier(target) <= filter.maxTier) && (!filter.deathrattle || hasDeathrattle(target))
}

export function differentRaceUnits<T extends Pick<RecruitTarget, 'unitId'>>(allies: T[], limit: number): T[] {
  const byRace = new Map<Race, T>()
  const candidates = (unit: T) => unitRaces(units[unit.unitId])

  function assign(unit: T, visited: Set<Race>): boolean {
    for (const race of candidates(unit)) {
      if (visited.has(race)) continue
      visited.add(race)
      const other = byRace.get(race)
      if (other && !assign(other, visited)) continue
      byRace.set(race, unit)
      return true
    }
    return false
  }

  for (const unit of allies) {
    if (byRace.size >= limit) break
    assign(unit, new Set())
  }
  return [...byRace.values()]
}
