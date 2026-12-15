import {
  captainBattleSkills, contracts, economy, getContent, hasRace, heroes, raceNames, recruitUnits, tacticCards, units,
} from '@autobattler/content'
import type { ContractDefinition, HeroDefinition, UnitDefinition, VoyageAction } from '@autobattler/content'
import { BOARD_SIZE, HAND_SIZE } from '@autobattler/protocol'
import type { Keyword, RecruitCommand, ShopOffer, Snapshot, UnitView } from '@autobattler/protocol'
import type { MatchState } from './index.ts'
import type { CaptainOrder } from './captain-battle.ts'
import { nextInt } from './random.ts'

type HeldTactic = { id: string; spellId: string }
type VoyageView = NonNullable<Snapshot['you']['voyage']>

export interface Player {
  seat: number
  name: string
  kind: 'human' | 'ai'
  ready: boolean
  health: number
  gold: number
  tier: number
  rank: number | null
  heroId?: string
  heroOffers?: string[]
  usedPower: boolean
  captainOrder?: CaptainOrder
  recruitedPartner: boolean
  board: (UnitView | null)[]
  bench: UnitView[]
  spells: HeldTactic[]
  shop: (ShopOffer | null)[]
  contractId?: string
  cargo: number
  bonusSupply: number
  score: number
  completed: number
  delivered: number
  lastBattle?: Snapshot['you']['lastBattle']
  lastVoyage?: VoyageView['last']
}

function pick<T>(state: MatchState, options: readonly T[]): T {
  if (!options.length) throw new Error('No available voyage content')
  const [index, random] = nextInt(state.random, options.length)
  state.random = random
  return options[index]
}

function newId(state: MatchState): string {
  return 'v' + (++state.nextId)
}

function newUnit(state: MatchState, definition: UnitDefinition): UnitView {
  const { id, attack, health, keywords = [] } = definition
  return { id: newId(state), unitId: id, attack, health, golden: false, keywords: [...keywords] }
}

function handSize(player: Player): number {
  return player.bench.length + player.spells.length
}

export function roundContracts(state: MatchState): readonly ContractDefinition[] {
  return state.routes[state.round - 1].map(id => contracts[id])
}

export function captainFor(player: Player) {
  return heroes[player.heroId ?? '']
}

export function repairShip(player: Player, amount: number) {
  player.health = Math.min(captainFor(player).health, player.health + amount)
}

function addCargo(player: Player, amount: number) {
  player.cargo = Math.min(economy.cargoCap, player.cargo + amount)
}

function preferredRaces(state: MatchState, contract: ContractDefinition) {
  return contract.races.filter(race => state.activeRaces.includes(race))
}

function isAvailableAction(state: MatchState, action: VoyageAction): boolean {
  return action.kind !== 'dispatch' || action.race === 'NONE' || state.activeRaces.includes(action.race)
}

export function beginRecruit(state: MatchState, player: Player) {
  player.ready = false
  player.usedPower = false
  delete player.captainOrder
  player.contractId = undefined
  player.cargo = 1
  player.tier = Math.min(6, 1 + Math.max(Math.floor((state.round - 1) / 2), player.completed))
  player.gold = Math.min(economy.goldCap, economy.startingGold + Math.floor((state.round - 1) / 2) + player.bonusSupply)
  player.bonusSupply = 0
  player.shop = []
}

function fillShop(state: MatchState, player: Player, contract: ContractDefinition) {
  const preferred = preferredRaces(state, contract)
  const available = recruitUnits.filter(unit => unit.tier <= player.tier
    && (hasRace(unit, 'NONE') || state.activeRaces.some(race => hasRace(unit, race))))
  const favoured = available.filter(unit => preferred.some(race => hasRace(unit, race)))
  const common = available.filter(unit => hasRace(unit, 'NONE'))
  const tacticRaces = preferred.length ? preferred : state.activeRaces
  const tactics = Object.values(tacticCards).filter(card => card.tier <= player.tier
    && (card.race === 'NONE' || tacticRaces.includes(card.race))
    && isAvailableAction(state, card.action))
  const offered = new Set<string>()
  player.shop = Array.from({ length: economy.shopSize }, (_, slot) => {
    const candidates = slot < 2 ? favoured : slot === 2 ? common : available
    const distinct = candidates.filter(unit => !offered.has(unit.id))
    const definition = pick(state, distinct.length ? distinct : available.filter(unit => !offered.has(unit.id)))
    offered.add(definition.id)
    const tactic = slot % 2 === 1 && tactics.length > 0
    const cargo = tactic ? 0 : definition.tier >= 4 ? 2 : 1
    return {
      id: newId(state), unitId: definition.id, cost: economy.buy + Math.floor(definition.tier / 2),
      ...(tactic ? { tacticId: pick(state, tactics).id } : { cargo }),
    }
  })
}

export function contractChoice(state: MatchState, player: Player): Snapshot['you']['choice'] {
  if (state.phase !== 'recruit' || player.contractId) return undefined
  return {
    id: 'contracts-' + state.phaseId, kind: 'options', title: '选择本轮航运合约',
    options: roundContracts(state).map(contract => {
      const { id, name, text, points } = contract
      const preferred = preferredRaces(state, contract)
      const recruitment = preferred.length ? '优先招募 ' + preferred.map(race => raceNames[race]).join('、') : '从本局卡池招募'
      return { id, label: name + ' · ' + text + ' 完成 +' + points + ' 分 · ' + recruitment }
    }),
  }
}

export function chooseContract(state: MatchState, player: Player, contract: ContractDefinition) {
  player.contractId = contract.id
  fillShop(state, player, contract)
}

function openSlot(player: Player): number {
  if (player.contractId && contracts[player.contractId].kind === 'escort') {
    const rear = player.board.findIndex((unit, slot) => unit === null && slot >= BOARD_SIZE - 2)
    if (rear >= 0) return rear
  }
  return player.board.indexOf(null)
}

function mayBuy(player: Player, offer: ShopOffer, deploy: boolean, gold = player.gold): boolean {
  return gold >= (offer.cost ?? economy.buy)
    && handSize(player) + Number(!!offer.tacticId) + Number(!deploy) <= HAND_SIZE
}

function buy(state: MatchState, player: Player, slot: number, offerId: string, playSlot?: number): string | null {
  const offer = player.shop[slot]
  if (!offer || offer.id !== offerId) return '补给包已更换。'
  const deploy = playSlot !== undefined
  if (deploy && player.board[playSlot] !== null) return '请选择空舱位。'
  if (!mayBuy(player, offer, deploy)) return '补给不足或手牌已满。'
  player.gold -= offer.cost ?? economy.buy
  player.shop[slot] = null
  const unit = newUnit(state, units[offer.unitId])
  if (deploy) player.board[playSlot] = unit
  else player.bench.push(unit)
  addCargo(player, offer.cargo ?? 0)
  if (offer.tacticId) player.spells.push({ id: newId(state), spellId: offer.tacticId })
  return null
}

function boardTargets(player: Player, action: VoyageAction): UnitView[] {
  if (action.kind !== 'attack' && action.kind !== 'health' && action.kind !== 'equip') return []
  return player.board.filter((unit): unit is UnitView => unit !== null)
}

function needsTarget(action: VoyageAction) {
  return action.kind === 'attack' || action.kind === 'health' || action.kind === 'equip'
}

function powerTargets(player: Player, hero: HeroDefinition): UnitView[] {
  if (hero.target === 'none') return []
  return player.board.filter((unit): unit is UnitView =>
    unit !== null && (hero.race === 'NONE' || hasRace(units[unit.unitId], hero.race)))
}

function dispatch(state: MatchState, player: Player, race: Extract<VoyageAction, { kind: 'dispatch' }>['race']) {
  const candidates = getContent().tokens.filter(unit => !unit.attachment && hasRace(unit, race) && unit.tier <= player.tier)
  player.bench.push(newUnit(state, pick(state, candidates)))
}

function applyAction(state: MatchState, player: Player, action: VoyageAction, target?: UnitView) {
  switch (action.kind) {
    case 'cargo': addCargo(player, action.amount); break
    case 'repair': repairShip(player, action.amount); break
    case 'attack': target!.attack += action.amount; break
    case 'health': target!.health += action.amount; break
    case 'supply': player.gold = Math.min(economy.goldCap, player.gold + action.amount); break
    case 'dispatch': dispatch(state, player, action.race); break
    case 'equip':
      if (units[action.unitId].voyage.role === 'guard') target!.health += 4
      else target!.attack += 3
      break
  }
}

function usePower(player: Player, targetId?: string) {
  const hero = captainFor(player)
  if (hero.kind === 'passive') return '该船长技能会在战斗中自动触发。'
  if (player.usedPower || player.gold < hero.cost) return '本轮调度已使用或补给不足。'
  const target = powerTargets(player, hero).find(unit => unit.id === targetId)
  if (hero.target === 'board' && !target) return '请选择一名符合技能条件的已上场队员。'
  if (hero.target === 'none' && targetId !== undefined) return '该调度技能直接生效。'
  player.usedPower = true
  player.gold -= hero.cost
  player.captainOrder = { skill: hero.voyage.skill, ...(target && { targetId: target.id }) }
  return null
}

function castTactic(state: MatchState, player: Player, id: string, targetId?: string) {
  const index = player.spells.findIndex(spell => spell.id === id)
  if (index < 0) return '这张战术牌已不在手中。'
  const tactic = tacticCards[player.spells[index].spellId]
  const target = boardTargets(player, tactic.action).find(unit => unit.id === targetId)
  if (needsTarget(tactic.action) && !target) return '请选择一名已上场的队员。'
  if (!needsTarget(tactic.action) && targetId !== undefined) return '这张战术牌直接生效。'
  player.spells.splice(index, 1)
  applyAction(state, player, tactic.action, target)
  return null
}

function claimPartner(state: MatchState, player: Player) {
  if (player.completed < 2 || player.recruitedPartner || handSize(player) >= HAND_SIZE) {
    return '完成两份合约后可领取一次伙伴，领取时需要预留待命位置。'
  }
  player.recruitedPartner = true
  player.bench.push(newUnit(state, units[captainFor(player).buddyId]))
  return null
}

export function recruit(state: MatchState, player: Player, command: RecruitCommand): string | null {
  if (command.type === 'ChooseOption') {
    const choice = contractChoice(state, player)
    const contract = roundContracts(state).find(item => item.id === command.optionId)
    if (!choice || choice.id !== command.choiceId || !contract) return '该合约已失效。'
    chooseContract(state, player, contract)
    return null
  }
  if (!player.contractId) return '请先选择航运合约。'
  switch (command.type) {
    case 'BuyUnit': return buy(state, player, command.slot, command.offerId)
    case 'BuyAndPlayUnit':
      if (command.magnetic || command.targetId) return '补给包无需选择目标。'
      return buy(state, player, command.slot, command.offerId, command.playSlot)
    case 'RerollShop':
      if (player.gold < economy.reroll) return '补给不足。'
      player.gold -= economy.reroll
      fillShop(state, player, contracts[player.contractId])
      return null
    case 'PlayUnit': {
      const from = player.bench.findIndex(unit => unit.id === command.unitId)
      if (command.magnetic || command.targetId || from < 0 || player.board[command.slot] !== null) return '请选择待命队员与空舱位。'
      player.board[command.slot] = player.bench.splice(from, 1)[0]
      return null
    }
    case 'MoveUnit': {
      const from = player.board.findIndex(unit => unit?.id === command.unitId)
      if (from < 0) return '该队员已不在阵容中。'
      const unit = player.board[from]
      player.board[from] = player.board[command.slot]
      player.board[command.slot] = unit
      return null
    }
    case 'SellUnit': {
      const slot = player.board.findIndex(unit => unit?.id === command.unitId)
      const bench = player.bench.findIndex(unit => unit.id === command.unitId)
      if (slot < 0 && bench < 0) return '该队员已离船。'
      if (slot >= 0) player.board[slot] = null
      else player.bench.splice(bench, 1)
      player.gold = Math.min(economy.goldCap, player.gold + economy.sell)
      return null
    }
    case 'UseHeroPower':
      return command.secondTargetId ? '该调度技能只需要一名队员。' : usePower(player, command.targetId)
    case 'CastSpell': return castTactic(state, player, command.spellId, command.targetId)
    case 'BuyBuddy': return claimPartner(state, player)
    case 'UpgradeTavern': return '高阶补给包根据航程和已完成的合约自动解锁。'
    case 'SetShopFrozen': return '补给包在返港后重新开放。'
  }
}

function deployBench(player: Player) {
  for (let slot = openSlot(player); slot >= 0 && player.bench.length; slot = openSlot(player)) {
    player.board[slot] = player.bench.shift()!
  }
}

function arrangeBotBoard(player: Player) {
  const escort = contracts[player.contractId!].kind === 'escort'
  const slots = player.board.flatMap((unit, slot) => unit ? [slot] : [])
  const formation = player.board.filter(unit => unit !== null)
  if (escort) {
    const durability = (unit: UnitView) => unit.health + 3 * Number(unit.keywords.includes('shield'))
    formation.sort((a, b) => durability(a) - durability(b))
  }
  const frontCount = escort ? slots.filter(slot => slot < BOARD_SIZE - 2).length : slots.length
  const front = formation.splice(0, frontCount)
  front.sort((a, b) => b.attack - a.attack)
  const ordered = [...front, ...formation]
  slots.forEach((slot, i) => { player.board[slot] = ordered[i] })
}

function useBotPower(player: Player, hero: HeroDefinition) {
  if (hero.kind === 'passive' || player.usedPower || player.gold < hero.cost) return
  const { effect } = captainBattleSkills[hero.voyage.skill]
  const { trigger, action } = effect
  const formation = player.board.filter(unit => unit !== null)
  const matches = (unitId: string) => hero.race === 'NONE' || hasRace(units[unitId], hero.race)
  const matching = formation.filter(unit => matches(unit.unitId))
  if (!matching.length || (trigger === 'combatStart' && action.kind === 'summon' && formation.length === BOARD_SIZE)) return
  const canGetShield = (unit: UnitView) => unit.keywords.includes('shield') || formation.some(source => {
    const grant = units[source.unitId].skill?.action
    return grant?.kind === 'keyword' && grant.keyword === 'shield'
      && (!grant.race || hasRace(units[unit.unitId], grant.race)) && (grant.target !== 'self' || source === unit)
  })
  if (trigger === 'onShieldLost' && !matching.some(canGetShield)) return
  if (trigger === 'onSummon' && !formation.some(unit => {
    const summon = units[unit.unitId].skill?.action
    return (unit.keywords.includes('reborn') && matches(unit.unitId)) || (summon?.kind === 'summon' && matches(summon.unitId))
  })) return
  if (hero.target === 'none') {
    usePower(player)
    return
  }
  const neighbors = (unit: UnitView) => {
    const slot = player.board.indexOf(unit)
    return Number(!!player.board[slot - 1]) + Number(!!player.board[slot + 1])
  }
  const candidates = matching.filter(unit => {
    if (trigger === 'onShieldLost' && !canGetShield(unit)) return false
    if (action.kind === 'keyword' && action.target === 'self' && unit.keywords.includes(action.keyword)) return false
    return !('target' in action && action.target === 'adjacent') || neighbors(unit) > 0
  })
  const score = (unit: UnitView) => {
    if ('target' in action && action.target === 'adjacent') return 10 * neighbors(unit) + unit.health
    if (trigger === 'deathrattle') return -unit.health
    return unit.attack + unit.health
  }
  const target = candidates.sort((a, b) => score(b) - score(a))[0]
  if (target) usePower(player, target.id)
}

export function recruitBot(state: MatchState, player: Player) {
  const hero = captainFor(player)
  if (!player.contractId) {
    const options = roundContracts(state)
    const rear = player.board.slice(-2).filter(Boolean).length
    const preferred = options[rear > 0 || player.seat % 2 ? 1 : 0]
    const home = hero.race === 'NONE' ? undefined : options.find(contract => contract.races.some(race => race === hero.race))
    chooseContract(state, player, rear > 0 ? preferred : home ?? preferred)
  }
  claimPartner(state, player)
  deployBench(player)
  const strength = (unit: { attack: number; health: number; keywords?: readonly Keyword[] }, definition: UnitDefinition) =>
    unit.attack + unit.health + 2 * (unit.keywords?.length ?? 0)
    + 2 * Number(hero.race !== 'NONE' && hasRace(definition, hero.race))
  const offers = player.shop.flatMap((offer, slot) => offer ? [{ offer, slot, unit: units[offer.unitId] }] : [])
  offers.sort((a, b) => strength(b.unit, b.unit) - strength(a.unit, a.unit))
  for (const { slot, offer, unit } of offers) {
    let destination = openSlot(player)
    const budget = destination < 0 ? Math.min(economy.goldCap, player.gold + economy.sell) : player.gold
    if (!mayBuy(player, offer, true, budget)) continue
    if (destination < 0) {
      const weakest = player.board.flatMap((present, slot) => present && present.id !== player.captainOrder?.targetId
        ? [{ slot, score: strength(present, units[present.unitId]) }] : []).sort((a, b) => a.score - b.score)[0]
      if (!weakest || strength(unit, unit) <= weakest.score) continue
      destination = weakest.slot
      player.board[destination] = null
      player.gold = budget
    }
    buy(state, player, slot, offer.id, destination)
  }
  for (const spell of [...player.spells]) {
    const action = tacticCards[spell.spellId].action
    castTactic(state, player, spell.id, boardTargets(player, action)[0]?.id)
  }
  deployBench(player)
  arrangeBotBoard(player)
  useBotPower(player, hero)
}

export function shopActionsFor(player: Player, enabled: boolean): Snapshot['you']['shopActions'] {
  const playSlot = openSlot(player)
  return Object.fromEntries(player.shop.flatMap(offer => offer ? [[offer.id, {
    canBuy: enabled && mayBuy(player, offer, false),
    ...(enabled && playSlot >= 0 && mayBuy(player, offer, true) && { play: { kind: 'deploy' as const, slot: playSlot, targetIds: [] } }),
  }]] : []))
}

export function heroPowerFor(player: Player, enabled: boolean): Snapshot['you']['heroPower'] {
  const hero = captainFor(player)
  if (!hero) return
  if (hero.kind === 'passive') return { used: false, canUse: false, cost: 0, targetIds: [], passive: true }
  const targetIds = powerTargets(player, hero).map(unit => unit.id)
  return {
    used: player.usedPower, cost: hero.cost, targetIds,
    canUse: enabled && !player.usedPower && player.gold >= hero.cost && (hero.target === 'none' || targetIds.length > 0),
  }
}

export function spellViewsFor(player: Player, enabled: boolean): NonNullable<Snapshot['you']['spells']> {
  return player.spells.map(spell => {
    const tactic = tacticCards[spell.spellId]
    const targetIds = boardTargets(player, tactic.action).map(unit => unit.id)
    return { ...spell, name: tactic.name, text: tactic.text, targetIds,
      canCast: enabled && (!needsTarget(tactic.action) || targetIds.length > 0) }
  })
}

export function grantContractReward(state: MatchState, player: Player, kind: ContractDefinition['kind']): string {
  const all = getContent().rewards.filter(reward => reward.contractKind === kind && reward.tier <= player.tier
    && isAvailableAction(state, reward.action))
  const highest = Math.max(...all.map(reward => reward.tier))
  const reward = pick(state, all.filter(reward => reward.tier === highest))
  if (reward.action.kind === 'supply') player.bonusSupply += reward.action.amount
  else if (reward.action.kind === 'dispatch' && handSize(player) >= HAND_SIZE) {
    player.bonusSupply += 1
    return reward.name + '（待命区已满，折为 1 补给）'
  } else applyAction(state, player, reward.action)
  return reward.name
}
