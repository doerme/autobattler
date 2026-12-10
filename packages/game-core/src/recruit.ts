import { economy, effectValue, recruitUnits, units } from '@autobattler/content'
import type { BuffEffect, Race, SummonEffect, UnitEffects } from '@autobattler/content'
import { BOARD_SIZE } from '@autobattler/protocol'
import type { Command, Keyword, PlayerKind, RecruitChoice, ShopOffer, UnitView } from '@autobattler/protocol'
import { adjacentUnits, copySummon, summonMultipliers } from './effects.ts'
import type { MatchState } from './index.ts'
import { nextInt } from './random.ts'

export interface OwnedUnit extends UnitView {
  copies: number
  extraCopies?: Record<string, number>
  shiftsInBench?: true
}

type ChoiceRequest = { kind: 'discover'; race: Race; exclude: string } | { kind: 'adapt'; race: Race }
type PendingChoice = { request: ChoiceRequest; remaining: number }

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
  pogosPlayed?: number
  lastCombat?: { won: boolean; opponent: string[] }
  choice?: PendingChoice & { prompt: RecruitChoice }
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
  if (!unit.keywords.includes(keyword)) unit.keywords.push(keyword)
}

function combine(state: MatchState, player: Player, unit: OwnedUnit, others: OwnedUnit[]) {
  const golden = newUnit(state, unit.unitId, 0, true)
  const base = units[unit.unitId]
  for (const member of [...others, unit]) {
    takeUnit(player, member.id)
    golden.attack += member.attack - base.attack
    golden.health += member.health - base.health
    golden.copies += member.copies
    for (const keyword of member.keywords) {
      if (!base.keywords?.includes(keyword)) addKeyword(golden, keyword)
    }
    if (member.deathrattles) (golden.deathrattles ??= []).push(...member.deathrattles)
    for (const [unitId, copies] of Object.entries(member.extraCopies ?? {})) addExtraCopies(golden, unitId, copies)
  }
  player.bench.push(golden)
}

function canReceive(player: Player, copies: OwnedUnit[]) {
  const freed = copies.length === 2 ? copies.filter(unit => player.bench.includes(unit)).length : 0
  return player.bench.length - freed < BOARD_SIZE
}

function gainUnit(state: MatchState, player: Player, unitId: string, copies: number, golden = false, offer?: ShopOffer) {
  const duplicates = golden ? [] : matches(player, unitId).slice(0, 2)
  if (!canReceive(player, duplicates)) return false
  const unit = newUnit(state, unitId, copies, golden)
  unit.attack += offer?.attackBonus ?? 0
  unit.health += offer?.healthBonus ?? 0
  if (duplicates.length === 2) combine(state, player, unit, duplicates)
  else player.bench.push(unit)
  return true
}

function combineOnBoard(state: MatchState, player: Player, unit: OwnedUnit) {
  if (unit.golden || !player.board.includes(unit)) return
  const others = matches(player, unit.unitId).filter(ally => ally !== unit).slice(0, 2)
  if (others.length === 2 && canReceive(player, others)) combine(state, player, unit, others)
}

function drawOffer(state: MatchState, tier: number): ShopOffer | null {
  const choices = recruitUnits.filter(unit => unit.tier <= tier && state.pool[unit.id] > 0)
  if (!choices.length) return null
  const [index, random] = nextInt(state.random, choices.reduce((sum, unit) => sum + state.pool[unit.id], 0))
  state.random = random
  let remaining = index
  for (const unit of choices) {
    remaining -= state.pool[unit.id]
    if (remaining >= 0) continue
    state.pool[unit.id] -= 1
    return { id: `offer-${++state.nextId}`, unitId: unit.id }
  }
  throw new Error('Shop pool is inconsistent')
}

export function returnShop(state: MatchState, player: Player) {
  for (const offer of player.shop) if (offer) state.pool[offer.unitId] += 1
  player.shop = []
}

export function fillShop(state: MatchState, player: Player) {
  player.shop = Array.from({ length: economy.shopSize[player.tier - 1] }, (_, slot) =>
    player.shop[slot] ?? drawOffer(state, player.tier))
}

function buy(state: MatchState, player: Player, slot: number, offerId: string): string | null {
  const offer = player.shop[slot]
  if (!offer || offer.id !== offerId) return '该商店位置已更新。'
  if (player.gold < economy.buy) return '金币不足。'
  if (!gainUnit(state, player, offer.unitId, 1, false, offer)) return '待命区已满。'
  player.gold -= economy.buy
  player.shop[slot] = null
  return null
}

function applyBuff(state: MatchState, player: Player, source: OwnedUnit, effect: BuffEffect, subject?: OwnedUnit) {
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
  if (effect.scale === 'damageTaken') scale = economy.startingHealth - player.health
  for (const ally of targets) {
    ally.attack += effectValue(effect.attack, source.golden) * scale
    ally.health += effectValue(effect.health, source.golden) * scale
    if (effect.keyword) addKeyword(ally, effect.keyword)
  }
}

function summoned(state: MatchState, player: Player, subject: OwnedUnit) {
  for (const ally of deployed(player)) {
    const trigger = units[ally.unitId].effects?.onSummon
    if (ally !== subject && trigger && !trigger.combatOnly && trigger.race === raceOf(subject)) {
      applyBuff(state, player, ally, trigger.buff, subject)
    }
  }
}

function summon(state: MatchState, player: Player, source: OwnedUnit, effect: SummonEffect, slot: number) {
  if (typeof effect.pool !== 'object') throw new Error('Recruit summons must specify a unit')
  const board = player.board
  const multipliers = summonMultipliers(deployed(player))
  const count = effectValue(effect.count, source.golden)
  let nextSlot = slot + 1

  function insert(token: OwnedUnit) {
    const right = board.indexOf(null, nextSlot)
    if (right >= 0) {
      for (let empty = right; empty > nextSlot; empty -= 1) board[empty] = board[empty - 1]
    } else {
      nextSlot -= 1
      const left = board.lastIndexOf(null, nextSlot)
      for (let empty = left; empty < nextSlot; empty += 1) board[empty] = board[empty + 1]
    }
    board[nextSlot] = token
    summoned(state, player, token)
    combineOnBoard(state, player, token)
    if (board[nextSlot] === token) nextSlot += 1
  }

  for (let i = 0; i < count && board.includes(null); i += 1) {
    const token = newUnit(state, effect.pool.unitId, 0, !!effect.pool.golden && source.golden)
    insert(token)
    // Khadgar copies the original's summon buffs before the copy triggers those buffs again.
    copySummon(token, multipliers, original => {
      if (!board.includes(null)) return undefined
      const copy = { ...original, id: `unit-${++state.nextId}`, keywords: [...original.keywords] }
      insert(copy)
      return copy
    })
  }
}

function hurtHero(state: MatchState, player: Player, amount: number) {
  const allies = deployed(player)
  if (!amount || allies.some(ally => units[ally.unitId].effects?.aura?.heroImmune)) return
  player.health = Math.max(0, player.health - amount)
  for (const ally of allies) {
    const effect = units[ally.unitId].effects?.onHeroDamage
    if (effect) applyBuff(state, player, ally, effect)
  }
}

function offerChoice(state: MatchState, player: Player, request: ChoiceRequest, remaining: number) {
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
  player.choice = { request, prompt, remaining }
}

function returnChoice(state: MatchState, player: Player, keep?: string) {
  const prompt = player.choice?.prompt
  if (prompt?.kind === 'discover') {
    for (const option of prompt.options) if (option.id !== keep) state.pool[option.unitId] += 1
  }
  delete player.choice
}

function chooseOption(state: MatchState, player: Player, choiceId: string, optionId: string): string | null {
  const choice = player.choice
  if (!choice || choice.prompt.id !== choiceId || !choice.prompt.options.some(option => option.id === optionId)) {
    return '这个选项已失效。'
  }
  if (choice.prompt.kind === 'discover') {
    const { unitId } = choice.prompt.options.find(option => option.id === optionId)!
    if (!gainUnit(state, player, unitId, 1)) return '待命区已满。'
  } else {
    const option = adaptOptions.find(adapt => adapt.id === optionId)!
    for (const ally of deployed(player)) {
      if (raceOf(ally) !== choice.request.race) continue
      ally.attack += option.attack ?? 0
      ally.health += option.health ?? 0
      if (option.keyword) addKeyword(ally, option.keyword)
      if (option.deathrattle) (ally.deathrattles ??= []).push({ unitId: option.deathrattle, golden: false })
    }
  }
  returnChoice(state, player, optionId)
  offerChoice(state, player, choice.request, choice.remaining - 1)
  return null
}

function finishChoices(state: MatchState, player: Player) {
  while (player.choice) {
    const { id, options } = player.choice.prompt
    if (chooseOption(state, player, id, options[0].id)) returnChoice(state, player)
  }
}

function copyOpponent(state: MatchState, player: Player, source: OwnedUnit, count: number) {
  const army = player.lastCombat?.opponent.filter(unitId => !source.golden || unitId !== source.unitId) ?? []
  if (!army.length) return
  for (let i = 0; i < count; i += 1) {
    const unitId = choose(state, army)
    const copies = state.pool[unitId] > 0 ? 1 : 0
    if (!gainUnit(state, player, unitId, copies, source.golden)) break
    if (copies) state.pool[unitId] -= copies
  }
}

function battlecry(state: MatchState, player: Player, unit: OwnedUnit, effect: NonNullable<UnitEffects['battlecry']>,
  slot: number, target?: OwnedUnit): PendingChoice | undefined {
  const repeats = Math.max(1, ...deployed(player).map(ally =>
    effectValue(units[ally.unitId].effects?.multipliers?.battlecry, ally.golden)))
  if (effect.kind === 'discover') {
    if (deployed(player).some(ally => ally !== unit && raceOf(ally) === effect.race)) {
      return {
        request: { kind: 'discover', race: effect.race, exclude: unit.unitId },
        remaining: effectValue(effect.count, unit.golden) * repeats,
      }
    }
    return
  }
  if (effect.kind === 'adapt') {
    return { request: { kind: 'adapt', race: effect.race }, remaining: effectValue(effect.count, unit.golden) * repeats }
  }
  for (let i = 0; i < repeats && player.health > 0; i += 1) {
    if (effect.kind === 'buff') applyBuff(state, player, unit, effect, target)
    else if (effect.kind === 'summon') summon(state, player, unit, effect, slot)
    else if (effect.kind === 'heroDamage') hurtHero(state, player, effectValue(effect.amount, unit.golden))
    else if (effect.kind === 'copyOpponent') copyOpponent(state, player, unit, effectValue(effect.count, unit.golden))
  }
}

function magnetize(unit: OwnedUnit, host: OwnedUnit) {
  host.attack += unit.attack
  host.health += unit.health
  for (const keyword of unit.keywords) if (keyword !== 'magnetic') addKeyword(host, keyword)
  if (units[unit.unitId].effects?.deathrattle) {
    (host.deathrattles ??= []).push({ unitId: unit.unitId, golden: unit.golden })
  }
  if (unit.deathrattles) (host.deathrattles ??= []).push(...unit.deathrattles)
  addExtraCopies(host, unit.unitId, unit.copies)
  for (const [unitId, copies] of Object.entries(unit.extraCopies ?? {})) addExtraCopies(host, unitId, copies)
}

function play(state: MatchState, player: Player, { unitId, slot, targetId, magnetic }: Extract<Command, { type: 'PlayUnit' }>): string | null {
  const index = player.bench.findIndex(unit => unit.id === unitId)
  if (index < 0) return '待命区没有这名随从。'
  const unit = player.bench[index]
  const host = player.board[slot]
  if (magnetic) {
    if (!host || raceOf(host) !== 'MECHANICAL' || !unit.keywords.includes('magnetic')) return '磁力只能合体到友方机械。'
  } else if (host) return '该站位已有随从。'

  const effects = units[unit.unitId].effects
  const scope = effects?.battlecry?.kind === 'buff' ? effects.battlecry.target : undefined
  let target: OwnedUnit | undefined
  if (typeof scope === 'object' && 'mode' in scope && scope.mode === 'chosen') {
    const eligible = deployed(player).filter(ally => raceOf(ally) === scope.race)
    target = eligible.find(ally => ally.id === targetId)
    if (eligible.length && !target) return '请选择符合条件的友方随从。'
  }
  if (targetId && !target) return '该战吼目标无效。'

  player.bench.splice(index, 1)
  delete unit.shiftsInBench
  if (magnetic && host) magnetize(unit, host)
  else {
    player.board[slot] = unit
    summoned(state, player, unit)
  }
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
    hurtHero(state, player, effectValue(trigger.heroDamage, ally.golden))
    applyBuff(state, player, ally, trigger.buff, unit)
  }
  combineOnBoard(state, player, unit)
  if (choice) offerChoice(state, player, choice.request, choice.remaining)
  return null
}

export function recruit(state: MatchState, player: Player, command: Exclude<Command, { type: 'Ready' }>): string | null {
  if (command.type === 'ChooseOption') return chooseOption(state, player, command.choiceId, command.optionId)
  if (player.choice) return '请先完成当前选择。'
  switch (command.type) {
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
    case 'SellUnit': {
      const unit = takeUnit(player, command.unitId)
      if (!unit) return '找不到要出售的随从。'
      returnCopies(state, unit)
      player.gold += economy.sell
      const effect = units[unit.unitId].effects?.sell
      if (effect) {
        for (const offer of player.shop) {
          if (!offer) continue
          offer.attackBonus = (offer.attackBonus ?? 0) + effectValue(effect.attack, unit.golden)
          offer.healthBonus = (offer.healthBonus ?? 0) + effectValue(effect.health, unit.golden)
        }
      }
      return null
    }
    case 'RerollShop':
      if (player.gold < economy.reroll) return '金币不足。'
      player.gold -= economy.reroll
      player.frozen = false
      returnShop(state, player)
      fillShop(state, player)
      return null
    case 'UpgradeTavern':
      if (player.upgradeCost === null) return '酒馆已满级。'
      if (player.gold < player.upgradeCost) return '金币不足。'
      player.gold -= player.upgradeCost
      player.tier += 1
      player.upgradeCost = economy.upgrade[player.tier - 1] ?? null
      return null
    case 'SetShopFrozen':
      player.frozen = command.frozen
      return null
  }
}

export function startRecruitTurn(state: MatchState, player: Player) {
  for (const unit of deployed(player)) {
    const effect = units[unit.unitId].effects?.turnStart
    if (effect && (!effect.afterWin || player.lastCombat?.won)) applyBuff(state, player, unit, effect)
  }
  for (const unit of player.bench) {
    if (!unit.shiftsInBench && !units[unit.unitId].effects?.transformInBench) continue
    addExtraCopies(unit, unit.unitId, unit.copies)
    unit.copies = 0
    unit.shiftsInBench = true
    unit.unitId = choose(state, recruitUnits).id
    Object.assign(unit, statsFor(unit.unitId, unit.golden))
  }
}

export function endRecruitTurn(state: MatchState, player: Player) {
  finishChoices(state, player)
  for (const unit of deployed(player)) {
    const effect = units[unit.unitId].effects?.turnEnd
    if (effect) applyBuff(state, player, unit, effect)
  }
}

export function returnPlayerUnits(state: MatchState, player: Player) {
  returnChoice(state, player)
  for (const unit of [...deployed(player), ...player.bench]) returnCopies(state, unit)
  returnShop(state, player)
}

export function recruitBot(state: MatchState, player: Player) {
  const cost = player.upgradeCost
  if (cost !== null && cost <= player.gold && player.health > 8 &&
      deployed(player).length >= player.tier && (player.seat !== 1 || player.gold >= cost + economy.buy)) {
    recruit(state, player, { type: 'UpgradeTavern' })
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
        const effect = units[held.unitId].effects?.battlecry
        const scope = effect?.kind === 'buff' ? effect.target : undefined
        const target = typeof scope === 'object' && 'mode' in scope && scope.mode === 'chosen'
          ? deployed(player).find(unit => raceOf(unit) === scope.race) : undefined
        recruit(state, player, { type: 'PlayUnit', unitId: held.id, slot: empty, targetId: target?.id })
        finishChoices(state, player)
        continue
      }
      const weakest = deployed(player).sort((a, b) => strength(a) - strength(b))[0]
      recruit(state, player, { type: 'SellUnit', unitId: strength(held) > strength(weakest) ? weakest.id : held.id })
      continue
    }
    if (player.gold < economy.buy) break
    const best = player.shop.flatMap((offer, slot) => {
      if (!offer) return []
      const unit = units[offer.unitId]
      const copies = matches(player, unit.id).length
      const score = unit.attack + (offer.attackBonus ?? 0) + unit.health + (offer.healthBonus ?? 0) +
        (unit.keywords?.length ?? 0) * 1.5 + copies * 3 + (unit.effects ? 1.5 : 0)
      return [{ offer, slot, copies, score }]
    }).sort((a, b) => b.score - a.score)[0]
    const weakest = Math.min(...player.board.map(unit => unit ? strength(unit) : 0))
    if (best && (best.copies >= 2 || best.score > weakest)) {
      if (recruit(state, player, { type: 'BuyUnit', slot: best.slot, offerId: best.offer.id }) === null) continue
    }
    if (player.gold < economy.buy + economy.reroll) break
    recruit(state, player, { type: 'RerollShop' })
  }
}
