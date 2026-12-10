import { CONTENT_VERSION, economy, heroRoster, recruitUnits } from '@autobattler/content'
import type { HeroId } from '@autobattler/content'
import { BOARD_SIZE, HERO_OPTIONS_PER_SEAT, HOST_SEAT, MAX_PLAYERS, PROTOCOL_VERSION } from '@autobattler/protocol'
import type { BattleView, Command, Snapshot, UnitView } from '@autobattler/protocol'
import { simulateBattle } from './combat.ts'
import { auraStats } from './effects.ts'
import { battleSeed, nextInt, shopSeed } from './random.ts'
import { endRecruitTurn, fillShop, heroPowerFor, prepareRecruitTurn, recruit, recruitBot, resetRecruitEffects, returnPlayerUnits, returnShop, shopActionsFor, startingHealth, startRecruitTurn } from './recruit.ts'
import type { OwnedUnit, Player } from './recruit.ts'

export { simulateBattle } from './combat.ts'
export const RULES_VERSION = '0.5.0'
const HERO_SELECT_MS = 30_000

interface Ghost {
  seat: number
  tier: number
  board: ReturnType<typeof boardView>
}

export interface MatchState {
  seed: number
  random: number
  nextId: number
  round: number
  phase: Snapshot['phase']
  phaseId: number
  deadline: number | null
  battleStartedAt: number | null
  players: Player[]
  pool: Record<string, number>
  battles: BattleView[]
  ghost: Ghost | null
}

const botNames = ['铸匠布林', '巡林者维拉', '守夜人奥伦', '铁卫卡恩', '驯兽师米娅', '炼金师诺拉', '航海家雷恩']

function view({ id, unitId, attack, health, golden, keywords, deathrattles }: OwnedUnit): UnitView {
  return {
    id, unitId, attack, health, golden, keywords: [...keywords],
    ...(deathrattles?.length ? { deathrattles: deathrattles.map(effect => ({ ...effect })) } : {}),
  }
}

function boardView(board: Player['board']): (UnitView | null)[] {
  return board.map(unit => unit && view(unit))
}

function startRecruit(state: MatchState, now: number) {
  state.phase = 'recruit'
  state.phaseId += 1
  state.deadline = now + economy.recruitMs
  state.battleStartedAt = null
  state.battles = []

  // Release old offers for every un-frozen shop before drawing any new ones.
  for (const player of state.players) {
    player.ready = false
    if (player.rank !== null) {
      resetRecruitEffects(player)
      continue
    }
    if (!player.frozen) returnShop(state, player)
    prepareRecruitTurn(state, player)
    player.frozen = false
    if (state.round > 1 && player.upgradeCost !== null) player.upgradeCost = Math.max(0, player.upgradeCost - 1)
    startRecruitTurn(state, player)
  }
  for (const player of state.players) if (player.rank === null) fillShop(state, player)
}

export function createMatch(seed: number, now: number, humanSeats: readonly number[] = [HOST_SEAT]): MatchState {
  const deck = heroRoster.map(hero => hero.id)
  if (new Set(deck).size !== deck.length || deck.length < MAX_PLAYERS * HERO_OPTIONS_PER_SEAT) {
    throw new Error('The hero roster must contain enough distinct heroes for all seats')
  }
  let heroRandom = (seed ^ 0xb5297a4d) >>> 0
  for (let i = deck.length - 1; i > 0; i -= 1) {
    const [j, next] = nextInt(heroRandom, i + 1)
    heroRandom = next
    const current = deck[i]
    deck[i] = deck[j]
    deck[j] = current
  }
  const state: MatchState = {
    seed, random: shopSeed(seed), nextId: 0, round: 1, phase: 'heroSelect', phaseId: 1, deadline: now + HERO_SELECT_MS,
    battleStartedAt: null, battles: [], ghost: null,
    pool: Object.fromEntries(recruitUnits.map(unit => [unit.id, economy.copies[unit.tier - 1]])),
    players: Array.from({ length: MAX_PLAYERS }, (_, seat): Player => {
      const kind = humanSeats.includes(seat) ? 'human' : 'ai'
      const name = seat === HOST_SEAT ? '房主' : kind === 'human' ? `玩家 ${seat + 1}` : botNames[seat - 1]
      const heroOffers = deck.slice(seat * HERO_OPTIONS_PER_SEAT, (seat + 1) * HERO_OPTIONS_PER_SEAT)
      return {
        name, seat, kind, ready: false, health: economy.startingHealth, gold: 0, tier: 1, upgradeCost: economy.upgrade[0],
        rank: null, frozen: false, shop: [], bench: [], board: Array<null>(BOARD_SIZE).fill(null),
        heroOffers, ...(kind === 'ai' && { heroId: heroOffers[0] }),
      }
    }),
  }
  if (state.players.every(player => player.heroId)) finishHeroSelection(state, now)
  return state
}

function finishHeroSelection(state: MatchState, now: number) {
  for (const player of state.players) {
    player.heroId ??= player.heroOffers![0]
    player.health = startingHealth(player)
    delete player.heroOffers
  }
  startRecruit(state, now)
}

function chooseHero(state: MatchState, player: Player, heroId: string, now: number) {
  if (player.heroId) return '你已锁定英雄。'
  const offered = player.heroOffers?.find(id => id === heroId)
  if (!offered) return '该英雄不在你的候选列表中。'
  player.heroId = offered
  if (state.players.every(other => other.heroId)) finishHeroSelection(state, now)
  return null
}

function eliminateDefeated(state: MatchState, active: Player[], before: Map<number, number>) {
  const defeated = active.filter(player => player.health === 0).sort((a, b) =>
    before.get(a.seat)! - before.get(b.seat)! || b.seat - a.seat)
  defeated.forEach((player, i) => eliminate(state, player, active.length - i))
  return active.filter(player => player.rank === null)
}

function startCombat(state: MatchState, now: number) {
  const active = state.players.filter(player => player.rank === null)
  const beforeRecruitEffects = new Map(active.map(player => [player.seat, player.health]))
  for (const player of active) if (player.kind === 'ai') recruitBot(state, player)
  for (const player of state.players) {
    if (player.rank === null && player.health > 0) endRecruitTurn(state, player)
    else resetRecruitEffects(player)
  }
  const remaining = eliminateDefeated(state, active, beforeRecruitEffects)
  if (remaining.length <= 1) {
    finishMatch(state, remaining)
    return
  }

  function battle(left: Player, right: Pick<Player, 'seat' | 'tier'>, rightBoard: (UnitView | null)[], ghost = false) {
    return simulateBattle(boardView(left.board), rightBoard, left.seat, right.seat, ghost ? right.seat : null,
      left.tier, right.tier, battleSeed(state.seed, state.round, left.seat, right.seat, state.players.length))
  }

  const ghost = remaining.length % 2 === 1 ? state.ghost : null
  // Keep the first player or ghost fixed and rotate the remaining seats around it.
  const rotating = ghost ? remaining : remaining.slice(1)
  const offset = (state.round - 1) % rotating.length
  const opponent = rotating[offset]
  const anchor = remaining[0]
  const battles = [ghost ? battle(opponent, ghost, ghost.board, true)
    : battle(anchor, opponent, boardView(opponent.board))]
  for (let distance = 1; distance * 2 < rotating.length; distance += 1) {
    const next = rotating[(offset + distance) % rotating.length]
    const previous = rotating[(offset + rotating.length - distance) % rotating.length]
    // Keep the legacy left/right order for the second four-seat pairing.
    const [left, right] = next.seat < previous.seat ? [next, previous] : [previous, next]
    battles.push(battle(left, right, boardView(right.board)))
  }
  const beats = Math.max(...battles.map(value => {
    const attacks = value.events.filter(event => event.type === 'Attack').length
    return attacks + Number(value.events.length > 0 && value.events[0].type !== 'Attack')
  }))
  state.phase = 'combat'
  state.phaseId += 1
  state.battleStartedAt = now
  state.deadline = now + Math.min(economy.maxBattleMs, Math.max(3500, beats * 640 + 1800))
  state.battles = battles
}

function eliminate(state: MatchState, player: Player, rank: number) {
  state.ghost = { seat: player.seat, tier: player.tier, board: boardView(player.board) }
  returnPlayerUnits(state, player)
  player.rank = rank
  player.board.fill(null)
  player.bench = []
  player.gold = 0
}

function finishMatch(state: MatchState, remaining: Player[]) {
  remaining.sort((a, b) => b.health - a.health || a.seat - b.seat)
    .forEach((player, i) => { player.rank = i + 1 })
  state.phase = 'finished'
  state.phaseId += 1
  state.battles = []
  state.deadline = null
  state.battleStartedAt = null
}

function finishCombat(state: MatchState, now: number) {
  const active = state.players.filter(player => player.rank === null)
  const before = new Map(active.map(player => [player.seat, player.health]))
  for (const battle of state.battles) {
    recordCombat(state.players[battle.leftSeat], battle)
    recordCombat(state.players[battle.rightSeat], battle)
    if (battle.winner === 'draw') continue
    const loser = battle.winner === 'left' ? battle.rightSeat : battle.leftSeat
    if (loser !== battle.ghostSeat) state.players[loser].health = Math.max(0, state.players[loser].health - battle.playerDamage)
  }

  const remaining = eliminateDefeated(state, active, before)
  if (remaining.length <= 1 || state.round >= economy.maxRounds) {
    finishMatch(state, remaining)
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

export function recordCombat(player: Player, battle: BattleView) {
  if (player.seat === battle.ghostSeat) return
  const side = player.seat === battle.leftSeat ? 'left' : player.seat === battle.rightSeat ? 'right' : null
  if (!side) return
  const opponent = side === 'left' ? battle.right : battle.left
  player.lastCombat = { won: battle.winner === side, opponent: opponent.flatMap(unit => unit ? [unit.unitId] : []) }
}

export function applyCommand(state: MatchState, seat: number, command: Command, now: number): string | null {
  const player = state.players[seat]
  if (!player) return '该席位已结束对局。'
  if (player.kind !== 'human') return '只有真人玩家可以操作。'
  if (state.phase === 'heroSelect') {
    if (state.deadline === null || now >= state.deadline) return '选英雄阶段已结束。'
    return command.type === 'ChooseHero' ? chooseHero(state, player, command.heroId, now) : '请先选择英雄。'
  }
  if (command.type === 'ChooseHero') return '选英雄阶段已结束。'
  if (state.phase !== 'recruit' || state.deadline === null || now >= state.deadline) return '招募阶段已结束。'
  if (player.rank !== null) {
    if (command.type === 'Ready' && seat === HOST_SEAT &&
        !state.players.some(other => other.kind === 'human' && other.rank === null)) {
      startCombat(state, now)
      return null
    }
    return '该席位已结束对局。'
  }
  if (command.type === 'Ready') {
    if (player.choice) return '请先完成当前选择。'
    player.ready = true
    if (state.players.every(other => other.kind === 'ai' || other.rank !== null || other.ready)) startCombat(state, now)
    else resetRecruitEffects(player)
    return null
  }
  if (player.ready) return '你已准备，无法继续招募。'
  if ('slot' in command && (!Number.isInteger(command.slot) || command.slot < 0 || command.slot >= BOARD_SIZE)) {
    return '无效的站位。'
  }
  const reason = recruit(state, player, command)
  if (reason === null && player.health === 0) {
    const active = state.players.filter(other => other.rank === null)
    eliminate(state, player, active.length)
    const remaining = active.filter(other => other.rank === null)
    if (remaining.length <= 1) finishMatch(state, remaining)
    else if (remaining.every(other => other.kind === 'ai' || other.ready)) startCombat(state, now)
  }
  return reason
}

export function battleFor(battles: readonly BattleView[], seat: number): BattleView | null {
  return battles.find(battle => battle.ghostSeat !== seat && (battle.leftSeat === seat || battle.rightSeat === seat))
    ?? battles[0] ?? null
}

export function snapshotFor(state: MatchState, seat: number, now: number): Snapshot {
  const player = state.players[seat]
  const selectingHero = state.phase === 'heroSelect'
  const heroPower = heroPowerFor(state, player)
  const shopActions = shopActionsFor(state, player, now)
  const board = boardView(player.board)
  const allies = board.filter(unit => unit !== null)
  for (const unit of allies) {
    const aura = auraStats(unit, allies)
    unit.attack += aura.attack
    unit.health += aura.health
  }
  return {
    type: 'Snapshot', phase: state.phase, phaseId: state.phaseId, round: state.round, deadline: state.deadline,
    battleStartedAt: state.battleStartedAt, serverTime: now,
    contentVersion: CONTENT_VERSION, rulesVersion: RULES_VERSION, protocolVersion: PROTOCOL_VERSION,
    players: state.players.map(({ seat, name, kind, ready, health, tier, rank, heroId }) => ({
      seat, name, kind, ready, health, tier, rank,
      ...(selectingHero ? { heroLocked: !!heroId } : heroId ? { heroId } : {}),
    })),
    you: {
      seat: player.seat, gold: player.gold, upgradeCost: player.upgradeCost, frozen: player.frozen,
      shop: player.shop.map(offer => offer && { ...offer }), board, bench: player.bench.map(view),
      ...(shopActions && { shopActions }),
      ...(player.choice ? { choice: structuredClone(player.choice.prompt) } : {}),
      ...(player.kind === 'human' && player.effects ? { effects: structuredClone(player.effects) } : {}),
      ...(selectingHero && player.heroOffers ? {
        heroSelection: { offers: [...player.heroOffers], ...(player.heroId && { selectedId: player.heroId }) },
      } : {}),
      ...(heroPower && { heroPower }),
    },
    battle: battleFor(state.battles, seat),
  }
}
