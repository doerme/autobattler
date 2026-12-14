import { CONTENT_VERSION, contracts, economy, heroRoster, heroes, minionRaces, units } from '@autobattler/content'
import { ACTIVE_RACE_COUNT, arenaIds, BOARD_SIZE, HAND_SIZE, HERO_OPTIONS_PER_SEAT, HOST_SEAT, MAX_PLAYERS, PROTOCOL_VERSION } from '@autobattler/protocol'
import type { ArenaId, BattleView, Command, MinionRace, Snapshot } from '@autobattler/protocol'
import { simulateBattle } from './combat.ts'
import type { Voyager } from './combat.ts'
import type { CaptainSettlement } from './captain-battle.ts'
import { battleSeed, nextInt, shopSeed } from './random.ts'
import {
  beginRecruit, captainFor, chooseContract, contractChoice, grantContractReward, heroPowerFor, recruit, recruitBot,
  repairShip, roundContracts, shopActionsFor, spellViewsFor,
} from './recruit.ts'
import type { Player } from './recruit.ts'

export { simulateBattle } from './combat.ts'
export const RULES_VERSION = 'harbor-voyage-4'
const HERO_SELECT_MS = 30_000
const botNames = ['铆灯工坊', '栎湾货队', '长灯值班船', '晶关护航队', '浅沙商会', '回响摆渡队', '盘风邮船']

export interface MatchState {
  readonly seed: number
  readonly arenaId: ArenaId
  readonly activeRaces: readonly MinionRace[]
  random: number
  nextId: number
  round: number
  phase: Snapshot['phase']
  phaseId: number
  deadline: number | null
  battleStartedAt: number | null
  players: Player[]
  routes: [string, string][]
  battles: BattleView[]
  survivors: Record<number, Voyager[]>
  captainSettlement: Record<number, CaptainSettlement>
}

function shuffle<T>(values: T[], random: number): T[] {
  for (let i = values.length - 1; i > 0; i -= 1) {
    const [j, next] = nextInt(random, i + 1)
    random = next
    const value = values[i]
    values[i] = values[j]
    values[j] = value
  }
  return values
}

export function arenaForSeed(seed: number): ArenaId {
  return arenaIds[nextInt((Math.imul(seed, 0x85ebca6b) ^ 0xc2b2ae35) >>> 0, arenaIds.length)[0]]
}

export function isUntimedRecruit(state: MatchState): boolean {
  return state.phase === 'recruit' && state.players.filter(player => player.kind === 'human').length === 1
}

function startRecruit(state: MatchState, now: number) {
  state.phase = 'recruit'
  state.phaseId += 1
  state.deadline = isUntimedRecruit(state) ? null : now + economy.recruitMs
  state.battleStartedAt = null
  state.battles = []
  state.survivors = {}
  state.captainSettlement = {}
  for (const player of state.players) beginRecruit(state, player)
}

export function createMatch(seed: number, now: number, humanSeats: readonly number[] = [HOST_SEAT]): MatchState {
  const activeRaces = shuffle([...minionRaces], (seed ^ 0x9e3779b9) >>> 0).slice(0, ACTIVE_RACE_COUNT)
  const eligibleHeroes = heroRoster.filter(hero => hero.race === 'NONE' || activeRaces.includes(hero.race))
  const deck = shuffle(eligibleHeroes.map(hero => hero.id), (seed ^ 0xb5297a4d) >>> 0)
  const deliveries = Object.values(contracts).filter(contract => contract.kind === 'delivery')
  const escorts = Object.values(contracts).filter(contract => contract.kind === 'escort')
  const players = Array.from({ length: MAX_PLAYERS }, (_, seat): Player => {
    const kind = humanSeats.includes(seat) ? 'human' : 'ai'
    const heroOffers = deck.slice(seat * HERO_OPTIONS_PER_SEAT, (seat + 1) * HERO_OPTIONS_PER_SEAT)
    return {
      seat, kind, name: seat === HOST_SEAT ? '房主' : kind === 'human' ? '玩家 ' + (seat + 1) : botNames[seat - 1],
      ready: false, health: economy.startingHealth, gold: 0, tier: 1, rank: null,
      usedPower: false, recruitedPartner: false, board: Array<null>(BOARD_SIZE).fill(null),
      bench: [], spells: [], shop: [], cargo: 0, bonusSupply: 0, score: 0, completed: 0, delivered: 0, heroOffers,
      ...(kind === 'ai' && { heroId: heroOffers[0] }),
    }
  })
  const state: MatchState = {
    seed, arenaId: arenaForSeed(seed), activeRaces, random: shopSeed(seed), nextId: 0, round: 1,
    phase: 'heroSelect', phaseId: 1, deadline: now + HERO_SELECT_MS, battleStartedAt: null, players,
    routes: deliveries.map((contract, i) => [contract.id, escorts[i].id]), battles: [], survivors: {}, captainSettlement: {},
  }
  if (players.every(player => player.heroId)) finishHeroSelection(state, now)
  return state
}

function finishHeroSelection(state: MatchState, now: number) {
  for (const player of state.players) {
    player.heroId ??= player.heroOffers![0]
    player.health = heroes[player.heroId].health
    delete player.heroOffers
  }
  startRecruit(state, now)
}

function chooseHero(state: MatchState, player: Player, heroId: string, now: number): string | null {
  if (player.heroId) return '你已锁定船长。'
  if (!player.heroOffers?.includes(heroId)) return '该船长不在你的候选列表中。'
  player.heroId = heroId
  if (state.players.every(other => other.heroId)) finishHeroSelection(state, now)
  return null
}

function roundPairings(state: MatchState): [Player, Player][] {
  const [first, ...rotating] = state.players
  const offset = state.round - 1
  const pair: [Player, Player][] = [[first, rotating[offset % rotating.length]]]
  for (let distance = 1; distance * 2 < rotating.length; distance += 1) {
    pair.push([rotating[(offset + distance) % rotating.length],
      rotating[(offset + rotating.length - distance) % rotating.length]])
  }
  return pair
}

function startCombat(state: MatchState, now: number) {
  for (const player of state.players) {
    if (player.kind === 'ai') recruitBot(state, player)
    else if (!player.contractId) chooseContract(state, player, roundContracts(state)[0])
  }
  state.battles = roundPairings(state).map(([left, right]) => {
    const { battle, survivors, settlement } = simulateBattle(left.board, right.board, left.seat, right.seat,
      battleSeed(state.seed, state.round, left.seat, right.seat, MAX_PLAYERS),
      { left: left.captainOrder, right: right.captainOrder })
    state.survivors[left.seat] = survivors.left
    state.survivors[right.seat] = survivors.right
    state.captainSettlement[left.seat] = settlement.left
    state.captainSettlement[right.seat] = settlement.right
    return battle
  })
  const beats = Math.max(...state.battles.map(({ events }) =>
    events.filter(event => event.type === 'Attack').length + Number(events.length > 0 && events[0].type !== 'Attack')))
  state.phase = 'combat'
  state.phaseId += 1
  state.battleStartedAt = now
  state.deadline = now + economy.battleStartDelayMs + Math.min(economy.maxBattleMs, Math.max(3500, beats * 640 + 1800))
}

function scoreVoyage(state: MatchState, player: Player) {
  const survivors = state.survivors[player.seat] ?? []
  const contract = contracts[player.contractId!]
  const captain = state.captainSettlement[player.seat]
  if (captain?.repair) repairShip(player, captain.repair)
  const capacity = survivors.reduce((sum, { unit }) => {
    const { role, strength } = units[unit.unitId].voyage
    if (role === 'repair') repairShip(player, strength)
    if (role === 'purser') player.bonusSupply += strength
    return sum + 1 + (role === 'carrier' ? strength : 0) + Number(unit.id === captain?.cargoCarrierId)
  }, 0)
  const deliverable = Math.min(player.cargo, capacity)
  const damagedHoldLostCargo = player.health <= 4 && deliverable > 0
  const delivered = deliverable - Number(damagedHoldLostCargo)
  const rearGuards = survivors.filter(crew => crew.slot >= BOARD_SIZE - 2).length
  const completed = contract.kind === 'delivery' ? delivered >= contract.goal : rearGuards >= contract.goal
  const points = delivered + (completed ? contract.points : 0)
  player.delivered += delivered
  player.score += points
  player.health = Math.max(4, player.health)
  if (completed) player.completed += 1
  player.lastVoyage = {
    round: state.round, name: contract.name, delivered, points, completed,
    cargoLoaded: player.cargo, shipHealth: player.health, damagedHoldLostCargo,
    ...(completed && { reward: grantContractReward(state, player, contract.kind) }),
  }
}

function finishCombat(state: MatchState, now: number) {
  for (const battle of state.battles) {
    const left = state.players[battle.leftSeat]
    const right = state.players[battle.rightSeat]
    for (const [side, player, opponent] of [['left', left, right], ['right', right, left]] as const) {
      player.lastBattle = {
        round: state.round, opponentSeat: opponent.seat,
        outcome: battle.winner === 'draw' ? 'draw' : battle.winner === side ? 'win' : 'loss',
      }
    }
    if (battle.winner === 'draw') continue
    const loser = battle.winner === 'left' ? right : left
    loser.health = Math.max(0, loser.health - battle.playerDamage)
  }
  for (const player of state.players) scoreVoyage(state, player)
  if (state.round >= economy.maxRounds) {
    state.players.toSorted((a, b) => b.score - a.score || b.completed - a.completed ||
      b.delivered - a.delivered || b.health - a.health || a.seat - b.seat)
      .forEach((player, i) => { player.rank = i + 1 })
    state.phase = 'finished'
    state.phaseId += 1
    state.battles = []
    state.survivors = {}
    state.captainSettlement = {}
    state.deadline = null
    state.battleStartedAt = null
    return
  }
  state.round += 1
  startRecruit(state, now)
}

export function advanceMatch(state: MatchState, now: number): boolean {
  if (state.deadline === null || now < state.deadline) return false
  if (state.phase === 'heroSelect') finishHeroSelection(state, now)
  else if (state.phase === 'recruit') startCombat(state, now)
  else if (state.phase === 'combat') finishCombat(state, now)
  else return false
  return true
}

export function applyCommand(state: MatchState, seat: number, command: Command, now: number): string | null {
  const player = state.players[seat]
  if (!player || player.kind !== 'human') return '只有真人玩家可以操作。'
  if (state.phase === 'heroSelect') {
    if (state.deadline === null || now >= state.deadline) return '选船长阶段已结束。'
    return command.type === 'ChooseHero' ? chooseHero(state, player, command.heroId, now) : '请先选择船长。'
  }
  if (command.type === 'ChooseHero') return '选船长阶段已结束。'
  if (state.phase !== 'recruit' || (state.deadline !== null && now >= state.deadline)) return '准备阶段已结束。'
  if (player.ready) return '船队已准备出航。'
  if (command.type === 'Ready') {
    if (!player.contractId) return '请先选择航运合约。'
    player.ready = true
    if (state.players.every(other => other.kind === 'ai' || other.ready)) startCombat(state, now)
    return null
  }
  if (('slot' in command && !validSlot(command.slot)) || ('playSlot' in command && !validSlot(command.playSlot))) return '无效的舱位。'
  return recruit(state, player, command)
}

function validSlot(slot: number) {
  return Number.isInteger(slot) && slot >= 0 && slot < BOARD_SIZE
}

export function battleFor(battles: readonly BattleView[], seat: number): BattleView | null {
  return battles.find(battle => battle.leftSeat === seat || battle.rightSeat === seat) ?? null
}

function publicUnit(unit: NonNullable<Player['board'][number]>) {
  return { ...unit, keywords: [...unit.keywords], sellValue: economy.sell }
}

export function snapshotFor(state: MatchState, seat: number, now: number): Snapshot {
  const player = state.players[seat]
  const selecting = state.phase === 'heroSelect'
  const mayRecruit = state.phase === 'recruit' && !!player.contractId && !player.ready && player.kind === 'human'
    && (state.deadline === null || now < state.deadline)
  const captain = captainFor(player)
  const choice = contractChoice(state, player)
  const contract = player.contractId ? contracts[player.contractId] : undefined
  return {
    type: 'Snapshot', phase: state.phase, phaseId: state.phaseId, round: state.round, deadline: state.deadline,
    battleStartedAt: state.battleStartedAt, serverTime: now, arenaId: state.arenaId,
    activeRaces: [...state.activeRaces], contentVersion: CONTENT_VERSION, rulesVersion: RULES_VERSION, protocolVersion: PROTOCOL_VERSION,
    players: state.players.map(({ seat, name, kind, ready, health, tier, rank, heroId, score }) => ({
      seat, name, kind, ready, health, tier, rank, score,
      ...(selecting ? { heroLocked: !!heroId } : { heroId }),
    })),
    you: {
      seat, gold: player.gold, upgradeCost: null, frozen: false,
      shop: player.shop.map(offer => offer && { ...offer }), board: player.board.map(unit => unit && publicUnit(unit)),
      bench: player.bench.map(publicUnit), shopActions: shopActionsFor(player, mayRecruit), refreshCost: economy.reroll,
      ...(captain && !selecting && { buddy: {
        unitId: captain.buddyId, count: player.recruitedPartner ? 2 : 0, cost: 0,
        canBuy: mayRecruit && player.completed >= 2 && !player.recruitedPartner && player.bench.length + player.spells.length < HAND_SIZE,
      } }),
      spells: spellViewsFor(player, mayRecruit),
      choice,
      ...(selecting && player.heroOffers ? {
        heroSelection: { offers: [...player.heroOffers], ...(player.heroId && { selectedId: player.heroId }) },
      } : {}),
      heroPower: heroPowerFor(player, mayRecruit),
      ...(player.lastBattle && { lastBattle: { ...player.lastBattle } }),
      voyage: {
        cargo: player.cargo,
        ...(contract && { contract: { name: contract.name, description: contract.text, kind: contract.kind } }),
        ...(player.lastVoyage && { last: { ...player.lastVoyage } }),
      },
    },
    battle: battleFor(state.battles, seat),
  }
}
