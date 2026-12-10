import { economy, effectValue, heroes, recruitUnits, units } from '@autobattler/content'
import type { BuffEffect, HeroId, Race, SummonEffect, UnitDefinition, UnitEffects } from '@autobattler/content'
import { BOARD_SIZE } from '@autobattler/protocol'
import type { HeroPowerView, Keyword, PlayerKind, RecruitChoice, RecruitCommand, RecruitEffects, ShopOffer, ShopPlay, Snapshot, UnitEffect, UnitView } from '@autobattler/protocol'
import { adjacentUnits, auraContributions, copySummon, summonMultipliers } from './effects.ts'
import type { MatchState } from './index.ts'
import { nextInt } from './random.ts'

export interface OwnedUnit extends UnitView {
  copies: number
  extraCopies?: Record<string, number>
  shiftsInBench?: true
}

type EffectSource = Pick<OwnedUnit, 'id' | 'unitId' | 'golden'>
type EffectTarget = UnitEffect['targets'][number]
type ChoiceRequest = { kind: 'discover'; race: Race; exclude: string } | { kind: 'adapt'; race: Race }
type PendingChoice = {
  request: ChoiceRequest
  remaining: number
  source?: EffectSource
  multiplier?: { source: EffectSource; extraChoices: number }
}

export interface Player {
  seat: number
  name: string
  kind: PlayerKind
  ready: boolean
  health: number
  gold: number
  tier: number
  upgradeCost: number | null
  rank: number | null
  frozen: boolean
  shop: (ShopOffer | null)[]
  board: (OwnedUnit | null)[]
  bench: OwnedUnit[]
  heroId?: HeroId
  heroOffers?: HeroId[]
  heroPowerUsed?: true
  heroPurchaseCount?: number
  heroTurnTriggers?: number
  pogosPlayed?: number
  lastCombat?: { won: boolean; opponent: string[] }
  choice?: PendingChoice & { prompt: RecruitChoice }
  effects?: RecruitEffects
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

function choose<T>(state: MatchState, options: readonly T[]): T {
  const [index, random] = nextInt(state.random, options.length)
  state.random = random
  return options[index]
}

const deployed = (player: Player) => player.board.filter(unit => unit !== null)
const raceOf = (unit: UnitView) => units[unit.unitId].race
const strength = (unit: UnitView) => unit.attack + unit.health + 1.5 * unit.keywords.length
const effectSource = ({ id, unitId, golden }: OwnedUnit): EffectSource => ({ id, unitId, golden })

export function startingHealth(player: Player) {
  return economy.startingHealth + (player.heroId === 'stoneMayor' ? 6 : 0)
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
  return {
    attack: definition.attack * multiplier,
    health: definition.health * multiplier,
    keywords: [...(golden ? definition.goldenKeywords ?? definition.keywords ?? [] : definition.keywords ?? [])],
  }
}

function newUnit(state: MatchState, unitId: string, copies: number, golden = false): OwnedUnit {
  return { id: `unit-${++state.nextId}`, unitId, ...statsFor(unitId, golden), golden, copies }
}

function takeUnit(player: Player, id: string): OwnedUnit | undefined {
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
  return [...player.bench, ...deployed(player)].filter(unit => !unit.golden && !unit.shiftsInBench && unit.unitId === unitId)
}

function addExtraCopies(unit: OwnedUnit, unitId: string, copies: number) {
  if (!copies) return
  unit.extraCopies ??= {}
  unit.extraCopies[unitId] = (unit.extraCopies[unitId] ?? 0) + copies
}

function returnCopies(state: MatchState, unit: OwnedUnit) {
  if (unit.copies) state.pool[unit.unitId] += unit.copies
  for (const [unitId, copies] of Object.entries(unit.extraCopies ?? {})) state.pool[unitId] += copies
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

function applyGains(unit: OwnedUnit, attackGain: number, healthGain: number, keywords: readonly Keyword[] = []): EffectTarget | undefined {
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
    golden.attack += member.attack - base.attack
    golden.health += member.health - base.health
    golden.copies += member.copies
    for (const keyword of bonusKeywords(member)) addKeyword(golden, keyword)
    if (member.deathrattles) (golden.deathrattles ??= []).push(...member.deathrattles)
    for (const [unitId, copies] of Object.entries(member.extraCopies ?? {})) addExtraCopies(golden, unitId, copies)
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
  const freed = copies.length === 2 ? copies.filter(unit => player.bench.includes(unit)).length : 0
  return player.bench.length - freed < BOARD_SIZE
}

type OfferBonuses = Pick<ShopOffer, 'attackBonus' | 'healthBonus'>

function buffOffer(offer: ShopOffer, attack: number, health: number) {
  if (attack) offer.attackBonus = (offer.attackBonus ?? 0) + attack
  if (health) offer.healthBonus = (offer.healthBonus ?? 0) + health
}

function acquireUnit(state: MatchState, player: Player, unitId: string, copies: number, golden: boolean,
  duplicates: OwnedUnit[], bonus?: OfferBonuses) {
  const unit = newUnit(state, unitId, copies, golden)
  unit.attack += bonus?.attackBonus ?? 0
  unit.health += bonus?.healthBonus ?? 0
  return duplicates.length === 2 ? combine(state, player, unit, duplicates) : unit
}

function gainUnit(state: MatchState, player: Player, unitId: string, copies: number, golden = false) {
  const duplicates = golden ? [] : matches(player, unitId).slice(0, 2)
  if (!canReceive(player, duplicates)) return undefined
  const unit = acquireUnit(state, player, unitId, copies, golden, duplicates)
  player.bench.push(unit)
  return unit
}

function combineOnBoard(state: MatchState, player: Player, unit: OwnedUnit) {
  if (unit.golden || !player.board.includes(unit)) return
  const others = matches(player, unit.unitId).filter(ally => ally !== unit).slice(0, 2)
  if (others.length === 2 && canReceive(player, others)) player.bench.push(combine(state, player, unit, others))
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

function drawOffer(state: MatchState, tier: number): ShopOffer | null {
  const choices = recruitUnits.filter(unit => unit.tier <= tier && state.pool[unit.id] > 0)
  if (!choices.length) return null
  const unitId = drawFromPool(state, choices)
  return { id: `offer-${++state.nextId}`, unitId }
}

export function returnShop(state: MatchState, player: Player) {
  for (const offer of player.shop) if (offer) state.pool[offer.unitId] += 1
  player.shop = []
}

export function fillShop(state: MatchState, player: Player) {
  player.shop = Array.from({ length: economy.shopSize[player.tier - 1] }, (_, slot) =>
    player.shop[slot] ?? drawOffer(state, player.tier))
}

function offerForPurchase(player: Player, slot: number, offerId: string, cost: number): ShopOffer | string {
  if (!Number.isInteger(slot) || slot < 0 || slot >= player.shop.length) return '该商店位置已更新。'
  const offer = player.shop[slot]
  if (!offer || offer.id !== offerId) return '该商店位置已更新。'
  if (player.gold < cost) return '金币不足。'
  return offer
}

function purchase(state: MatchState, player: Player, slot: number, offer: ShopOffer, duplicates: OwnedUnit[],
  cost: number = economy.buy, extraHealth = 0) {
  const bonus = { ...offer, healthBonus: (offer.healthBonus ?? 0) + extraHealth }
  const purchaseCount = (player.heroPurchaseCount ?? 0) + 1
  const firstDragon = player.heroId === 'dragonScribe' && units[offer.unitId].race === 'DRAGON' && !player.heroTurnTriggers
  if (firstDragon) buffOffer(bonus, 1, 2)
  if (player.heroId === 'greenApprentice' && purchaseCount % 4 === 0) buffOffer(bonus, 2, 1)
  const unit = acquireUnit(state, player, offer.unitId, 1, false, duplicates, bonus)
  if (firstDragon) player.heroTurnTriggers = 1
  if (player.heroId === 'greenApprentice') player.heroPurchaseCount = purchaseCount
  player.gold -= cost
  player.shop[slot] = null
  return unit
}

function buy(state: MatchState, player: Player, slot: number, offerId: string, cost: number = economy.buy, extraHealth = 0): string | null {
  const offer = offerForPurchase(player, slot, offerId, cost)
  if (typeof offer === 'string') return offer
  const duplicates = matches(player, offer.unitId).slice(0, 2)
  if (!canReceive(player, duplicates)) return '待命区已满。'
  player.bench.push(purchase(state, player, slot, offer, duplicates, cost, extraHealth))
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

function hurtHero(state: MatchState, player: Player, source: OwnedUnit, trigger: 'battlecry' | 'onPlay', amount: number) {
  if (!amount) return false
  const allies = deployed(player)
  const guardian = allies.find(ally => units[ally.unitId].effects?.aura?.heroImmune)
  if (guardian) {
    if (player.health > 0) recordEffect(player, guardian, 'heroImmune', 'action')
    return false
  }
  const health = player.health
  player.health = Math.max(0, player.health - amount)
  const damaged = player.health < health
  if (damaged) recordEffect(player, source, trigger, 'damage')
  for (const ally of allies) {
    const effect = units[ally.unitId].effects?.onHeroDamage
    if (effect) applyBuff(state, player, ally, effect, 'onHeroDamage')
  }
  return damaged
}

function offerChoice(state: MatchState, player: Player, choice: PendingChoice, announce = true) {
  const { request, remaining, source } = choice
  if (remaining <= 0) return
  let prompt: RecruitChoice
  if (request.kind === 'discover') {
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
  if (source && announce) recordEffect(player, source, request.kind, 'action')
}

function returnChoice(state: MatchState, player: Player, keep?: string) {
  const prompt = player.choice?.prompt
  if (prompt?.kind === 'discover') {
    for (const option of prompt.options) if (option.id !== keep) state.pool[option.unitId] += 1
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
    const unit = gainUnit(state, player, unitId, 1)
    if (!unit) return '待命区已满。'
    targets.push({ id: unit.id })
  } else {
    const option = adaptOptions.find(adapt => adapt.id === optionId)!
    for (const ally of deployed(player)) {
      if (raceOf(ally) !== request.race) continue
      const gain = applyGains(ally, option.attack ?? 0, option.health ?? 0, option.keyword ? [option.keyword] : [])
      if (option.deathrattle) (ally.deathrattles ??= []).push({ unitId: option.deathrattle, golden: false })
      if (gain || option.deathrattle) targets.push(gain ?? { id: ally.id })
    }
  }
  const appliedMultiplier = multiplier && remaining <= multiplier.extraChoices && targets.length > 0
  if (source && targets.length) {
    recordEffect(player, source, prompt.kind, prompt.kind === 'discover' ? 'summon' : 'buff', targets)
    if (appliedMultiplier) recordEffect(player, multiplier.source, 'battlecryMultiplier', 'action')
  }
  returnChoice(state, player, optionId)
  offerChoice(state, player, { request, source, multiplier: appliedMultiplier ? undefined : multiplier, remaining: remaining - 1 }, announceNext)
  return null
}

function finishChoices(state: MatchState, player: Player) {
  while (player.choice) {
    const { id, options } = player.choice.prompt
    if (chooseOption(state, player, id, options[0].id, false)) returnChoice(state, player)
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
  recordEffect(player, unit, 'magnetic', gain ? 'buff' : 'action', [gain ?? { id: host.id }])
}

function battlecryTargets(board: Player['board'], unitId: string) {
  const effect = units[unitId].effects?.battlecry
  const scope = effect?.kind === 'buff' ? effect.target : undefined
  return typeof scope === 'object' && 'mode' in scope && scope.mode === 'chosen'
    ? board.filter((ally): ally is OwnedUnit => ally !== null && raceOf(ally) === scope.race)
    : []
}

function selectBattlecryTarget(eligible: OwnedUnit[], targetId?: string): OwnedUnit | string | undefined {
  const target = eligible.find(ally => ally.id === targetId)
  if (eligible.length && !target) return '请选择符合条件的友方随从。'
  if (targetId !== undefined && !target) return '该战吼目标无效。'
  return target
}

const mechanicalHost = (unit: OwnedUnit | null | undefined) => unit && raceOf(unit) === 'MECHANICAL' ? unit : undefined

function planShopPlay(player: Player, offer: ShopOffer, duplicates: OwnedUnit[]) {
  // The purchased unit plays after any golden merge removes its board copies.
  const board = player.board.map(ally => duplicates.length === 2 && ally && duplicates.includes(ally) ? null : ally)
  return { board, slot: board.indexOf(null), targets: battlecryTargets(board, offer.unitId) }
}

function magneticOffer(offer: ShopOffer, duplicates: OwnedUnit[]) {
  const definition = units[offer.unitId]
  if (duplicates.length < 2) return !!definition.keywords?.includes('magnetic')
  const keywords = definition.goldenKeywords ?? definition.keywords
  return !!keywords?.includes('magnetic') || duplicates.some(unit => bonusKeywords(unit).includes('magnetic'))
}

export function shopActionsFor(state: MatchState, player: Player, now: number): Snapshot['you']['shopActions'] {
  if (state.phase !== 'recruit') return undefined
  const canPurchase = state.deadline !== null && now < state.deadline &&
    player.kind === 'human' && !player.ready && player.rank === null && !player.choice && player.gold >= economy.buy
  const actions: NonNullable<Snapshot['you']['shopActions']> = {}
  for (const offer of player.shop) {
    if (!offer) continue
    if (!canPurchase) {
      actions[offer.id] = { canBuy: false }
      continue
    }
    const duplicates = matches(player, offer.unitId).slice(0, 2)
    const canBuy = canReceive(player, duplicates)
    const { board, slot, targets } = planShopPlay(player, offer, duplicates)
    let play: ShopPlay | undefined
    if (slot >= 0) play = { kind: 'deploy', slot, targetIds: targets.map(unit => unit.id) }
    else if (magneticOffer(offer, duplicates)) {
      const slots = board.flatMap((unit, index) => mechanicalHost(unit) ? [index] : [])
      if (slots.length) play = { kind: 'magnetic', slots }
    }
    actions[offer.id] = { canBuy, ...(play && { play }) }
  }
  return actions
}

function buyAndPlay(state: MatchState, player: Player, { slot, offerId, playSlot, targetId, magnetic }:
  Extract<RecruitCommand, { type: 'BuyAndPlayUnit' }>): string | null {
  const offer = offerForPurchase(player, slot, offerId, economy.buy)
  if (typeof offer === 'string') return offer
  if (!Number.isInteger(playSlot) || playSlot < 0 || playSlot >= BOARD_SIZE) return '无效的站位。'
  const duplicates = matches(player, offer.unitId).slice(0, 2)
  const plan = planShopPlay(player, offer, duplicates)
  const host = magnetic ? mechanicalHost(plan.board[playSlot]) : undefined
  if (magnetic) {
    if (plan.slot >= 0) return '有空位时请直接上场。'
    if (!host || !magneticOffer(offer, duplicates)) return '磁力只能合体到友方机械。'
  } else if (plan.board[playSlot]) return '该站位已有随从。'
  const target = selectBattlecryTarget(plan.targets, targetId)
  if (typeof target === 'string') return target

  return withRecruitEffects(player, () => {
    const unit = purchase(state, player, slot, offer, duplicates)
    resolvePlay(state, player, unit, playSlot, target, host)
    return null
  })
}

function play(state: MatchState, player: Player, { unitId, slot, targetId, magnetic }: Extract<RecruitCommand, { type: 'PlayUnit' }>): string | null {
  const index = player.bench.findIndex(unit => unit.id === unitId)
  if (index < 0) return '待命区没有这名随从。'
  const unit = player.bench[index]
  const host = magnetic ? mechanicalHost(player.board[slot]) : undefined
  if (magnetic) {
    if (!host || !unit.keywords.includes('magnetic')) return '磁力只能合体到友方机械。'
  } else if (player.board[slot]) return '该站位已有随从。'

  const target = selectBattlecryTarget(battlecryTargets(player.board, unit.unitId), targetId)
  if (typeof target === 'string') return target
  player.bench.splice(index, 1)
  resolvePlay(state, player, unit, slot, target, host)
  return null
}

function resolvePlay(state: MatchState, player: Player, unit: OwnedUnit, slot: number, target: OwnedUnit | undefined,
  host?: OwnedUnit) {
  delete unit.shiftsInBench
  if (host) magnetize(player, unit, host)
  else {
    player.board[slot] = unit
    summoned(state, player, unit)
  }
  const effects = units[unit.unitId].effects
  const action = effects?.battlecry
  const choice = action && battlecry(state, player, unit, action, slot, target)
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
  if (command.type !== 'ChooseOption' && player.choice) return '请先完成当前选择。'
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

function sell(state: MatchState, player: Player, unitId: string, extraGold = 0): string | null {
  const unit = takeUnit(player, unitId)
  if (!unit) return '找不到要出售的随从。'
  returnCopies(state, unit)
  player.gold += economy.sell + extraGold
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

function refreshShop(state: MatchState, player: Player) {
  player.frozen = false
  returnShop(state, player)
  fillShop(state, player)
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

export function heroPowerFor(state: MatchState, player: Player): HeroPowerView | undefined {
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
    case 'ChooseOption': return chooseOption(state, player, command.choiceId, command.optionId)
    case 'UseHeroPower': return useHeroPower(state, player, command.targetId)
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
      player.gold -= player.upgradeCost
      player.tier += 1
      player.upgradeCost = economy.upgrade[player.tier - 1] ?? null
      if (player.heroId === 'bellOverseer') for (const offer of player.shop) if (offer) buffOffer(offer, 0, 2)
      return null
    case 'SetShopFrozen':
      player.frozen = command.frozen
      return null
  }
}

export function prepareRecruitTurn(state: MatchState, player: Player) {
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
  for (const unit of [...deployed(player), ...player.bench]) returnCopies(state, unit)
  returnShop(state, player)
}

export function recruitBot(state: MatchState, player: Player) {
  function usePower(heroId: HeroId, targetId?: string) {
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
