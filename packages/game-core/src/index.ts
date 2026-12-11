import { CONTENT_VERSION, economy, heroAvailable, heroRoster, minionRaces, recruitUnits, season3Economy, season3HeroById, season3Heroes, season3RecruitUnits, shopUnitAvailable, units } from '@autobattler/content'
import type { MinionRace } from '@autobattler/content'
import { BOARD_SIZE, HERO_OPTIONS_PER_SEAT, HOST_SEAT, MAX_PLAYERS, PROTOCOL_VERSION } from '@autobattler/protocol'
import type { BattleView, Command, Snapshot, UnitView } from '@autobattler/protocol'
import { simulateBattle } from './combat.ts'
import type { CombatSideOptions, CombatSideResult } from './combat.ts'
import { auraStats } from './effects.ts'
import { battleSeed, nextInt, shopSeed } from './random.ts'
import {
  applyCombatMutations, beforeQuestCombat, benchPlayTargetsFor, buddyFor, endRecruitTurn, fillShop, finishShopOpening,
  heroPowerFor, prepareRecruitTurn, questViewsFor, recruit, recruitBot, recruitChoiceFor, recordSeasonCombat, refreshCostFor,
  resetRecruitEffects, returnPlayerUnits, settleQuestCombat,
  returnUnfrozenShop, seasonHeroOps, secretViewsFor, sellValueFor, shopActionsFor, shopViewsFor, spellViewsFor,
  startingHealth, startRecruitTurn,
} from './recruit.ts'
import type { OwnedUnit, Player } from './recruit.ts'
import { combatSideOptions } from './season3-combat-heroes.ts'
import { heroSkipsRecruit, seasonHeroCombatDone, seasonHeroGameStart, seasonHeroPlayerEliminated } from './season3-heroes.ts'

export { simulateBattle } from './combat.ts'
export const RULES_VERSION = '0.6.0'
const HERO_SELECT_MS = 30_000

interface Ghost {
  seat: number
  tier: number
  board: ReturnType<typeof boardView>
  combat?: CombatSideOptions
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
  activeRaces?: MinionRace[]
  battles: BattleView[]
  combatResults?: Record<number, CombatSideResult>
  ghost: Ghost | null
}

const botNames = ['铸匠布林', '巡林者维拉', '守夜人奥伦', '铁卫卡恩', '驯兽师米娅', '炼金师诺拉', '航海家雷恩']

export function recruitsFor(state: MatchState) {
  return state.activeRaces ? season3RecruitUnits.filter(unit => Object.hasOwn(state.pool, unit.id)) : recruitUnits
}

function view({ id, unitId, attack, health, golden, keywords, deathrattles, creation }: OwnedUnit): UnitView {
  return {
    id, unitId, attack, health, golden, keywords: [...keywords],
    ...(deathrattles?.length ? { deathrattles: deathrattles.map(effect => ({ ...effect })) } : {}),
    ...(creation && { creation: { ...creation } }),
  }
}

function boardView(board: Player['board']): (UnitView | null)[] {
  return board.map(unit => unit && view(unit))
}

function combatBoard(board: Player['board']): (UnitView | null)[] {
  return board.map(unit => unit && {
    ...view(unit), attack: Math.max(0, unit.attack - (unit.globalAttack ?? 0)),
    health: Math.max(1, unit.health - (unit.globalHealth ?? 0)),
  })
}

function startRecruit(state: MatchState, now: number) {
  state.phase = 'recruit'
  state.phaseId += 1
  state.deadline = now + economy.recruitMs
  state.battleStartedAt = null
  state.battles = []
  delete state.combatResults

  // Release every unfrozen shop's old offers before any hero draws from the pool.
  for (const player of state.players) if (player.rank === null) returnUnfrozenShop(state, player)
  for (const player of state.players) {
    player.ready = false
    if (player.rank !== null) {
      resetRecruitEffects(player)
      continue
    }
    prepareRecruitTurn(state, player)
    player.frozen = false
    if (state.round > 1 && player.upgradeCost !== null) player.upgradeCost = Math.max(0, player.upgradeCost - 1)
    startRecruitTurn(state, player)
  }
  for (const player of state.players) {
    if (player.rank !== null || (state.activeRaces && heroSkipsRecruit(state, player))) continue
    fillShop(state, player)
    if (state.activeRaces) finishShopOpening(state, player)
  }
}

function shuffle<T>(values: T[], random: number): T[] {
  for (let i = values.length - 1; i > 0; i -= 1) {
    const [j, next] = nextInt(random, i + 1)
    random = next
    const current = values[i]
    values[i] = values[j]
    values[j] = current
  }
  return values
}

export function createMatch(seed: number, now: number, humanSeats: readonly number[] = [HOST_SEAT],
  edition: 'season3' | 'legacy' = 'season3'): MatchState {
  const activeRaces = edition === 'season3' ? shuffle([...minionRaces], (seed ^ 0x68e31da4) >>> 0).slice(0, 5).sort() : undefined
  const roster = activeRaces ? season3Heroes.filter(hero => heroAvailable(hero, activeRaces)) : heroRoster
  const deck = shuffle(roster.map(hero => hero.id), (seed ^ 0xb5297a4d) >>> 0)
  if (new Set(deck).size !== deck.length || deck.length < MAX_PLAYERS * HERO_OPTIONS_PER_SEAT) {
    throw new Error('The hero roster must contain enough distinct heroes for all seats')
  }
  const rules = activeRaces ? season3Economy : economy
  const pool = activeRaces ? season3RecruitUnits.filter(unit => shopUnitAvailable(unit, activeRaces)) : recruitUnits
  const state: MatchState = {
    seed, random: shopSeed(seed), nextId: 0, round: 1, phase: 'heroSelect', phaseId: 1, deadline: now + HERO_SELECT_MS,
    battleStartedAt: null, battles: [], ghost: null,
    pool: Object.fromEntries(pool.map(unit => [unit.id, rules.copies[unit.tier - 1]])),
    ...(activeRaces && { activeRaces }),
    players: Array.from({ length: MAX_PLAYERS }, (_, seat): Player => {
      const kind = humanSeats.includes(seat) ? 'human' : 'ai'
      const name = seat === HOST_SEAT ? '房主' : kind === 'human' ? `玩家 ${seat + 1}` : botNames[seat - 1]
      const heroOffers = deck.slice(seat * HERO_OPTIONS_PER_SEAT, (seat + 1) * HERO_OPTIONS_PER_SEAT)
      return {
        name, seat, kind, ready: false, health: rules.startingHealth, gold: 0, tier: 1, upgradeCost: rules.upgrade[0],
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
    const seasonHero = state.activeRaces && season3HeroById[player.heroId]
    player.health = seasonHero ? seasonHero.health : startingHealth(player)
    if (seasonHero) {
      player.armor = seasonHero.armor
      player.season = { buddyCost: 9 + 2 * units[seasonHero.buddyId].tier, buddyBuys: 0 }
      if (seasonHero.id === 'TB_BaconShop_HERO_49' && player.upgradeCost !== null) player.upgradeCost += 1
    }
    delete player.heroOffers
  }
  if (state.activeRaces) for (const player of state.players) seasonHeroGameStart(state, player, seasonHeroOps(state, player))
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

type CombatPair = { left: Player } & ({ right: Player; ghost: false } | { right: Ghost; ghost: true })

function combatPairs(state: MatchState, remaining: Player[]): CombatPair[] {
  const ghost = remaining.length % 2 === 1 ? state.ghost : null
  // Keep the first player or ghost fixed and rotate the remaining seats around it.
  const rotating = ghost ? remaining : remaining.slice(1)
  const offset = (state.round - 1) % rotating.length
  const opponent = rotating[offset]
  const pairs: CombatPair[] = [ghost
    ? { left: opponent, right: ghost, ghost: true }
    : { left: remaining[0], right: opponent, ghost: false }]
  for (let distance = 1; distance * 2 < rotating.length; distance += 1) {
    const next = rotating[(offset + distance) % rotating.length]
    const previous = rotating[(offset + rotating.length - distance) % rotating.length]
    const [left, right] = next.seat < previous.seat ? [next, previous] : [previous, next]
    pairs.push({ left, right, ghost: false })
  }
  return pairs
}

export function combatOpponent(state: MatchState, seat: number): Player | Ghost | undefined {
  const remaining = state.players.filter(player => player.rank === null)
  if (remaining.length < 2) return undefined
  for (const { left, right, ghost } of combatPairs(state, remaining)) {
    if (left.seat === seat) return right
    if (!ghost && right.seat === seat) return left
  }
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

  const clearCap = state.round >= 8 && state.players.some(player => player.rank !== null)
  const combatResults: MatchState['combatResults'] = state.activeRaces ? (state.combatResults = {}) : undefined
  if (combatResults) for (const player of remaining) beforeQuestCombat(state, player)
  const battles = combatPairs(state, remaining).map(({ left, right, ghost }) => {
    const results: Partial<Record<'left' | 'right', CombatSideResult>> = {}
    const battle = simulateBattle(combatBoard(left.board), ghost ? right.board : combatBoard(right.board),
      left.seat, right.seat, ghost ? right.seat : null, left.tier, right.tier,
      battleSeed(state.seed, state.round, left.seat, right.seat, state.players.length),
      state.activeRaces ? {
        left: combatSideOptions(state, left), right: ghost ? right.combat : combatSideOptions(state, right),
        activeRaces: state.activeRaces, recruitUnits: recruitsFor(state), damageCap: clearCap ? Infinity : economy.damageCap, results,
      } : undefined)
    if (combatResults) {
      if (results.left) combatResults[left.seat] = results.left
      if (results.right && !ghost) combatResults[right.seat] = results.right
    }
    return battle
  })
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
  state.ghost = {
    seat: player.seat, tier: player.tier, board: combatBoard(player.board),
    ...(state.activeRaces && { combat: combatSideOptions(state, player) }),
  }
  if (state.activeRaces) {
    const warband = boardView(player.board).filter(unit => unit !== null)
    for (const ally of state.players) if (ally !== player && ally.rank === null) seasonHeroPlayerEliminated(ally, warband)
  }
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
    for (const seat of [battle.leftSeat, battle.rightSeat]) {
      const player = state.players[seat]
      const result = state.combatResults?.[seat]
      recordCombat(player, battle, result)
      if (!state.activeRaces || seat === battle.ghostSeat) continue
      const won = battle.winner === (battle.leftSeat === seat ? 'left' : 'right')
      const tied = battle.winner === 'draw'
      recordSeasonCombat(player, won ? 'win' : tied ? 'tie' : 'loss')
      if (result) {
        applyCombatMutations(state, player, result.mutations)
        settleQuestCombat(state, player, result)
        seasonHeroCombatDone(state, player, seasonHeroOps(state, player), result)
      }
    }
    if (battle.winner === 'draw') continue
    const loser = battle.winner === 'left' ? battle.rightSeat : battle.leftSeat
    if (loser !== battle.ghostSeat) {
      const player = state.players[loser]
      const blocked = Math.min(player.armor ?? 0, battle.playerDamage)
      if (player.armor !== undefined) player.armor -= blocked
      player.health = Math.max(0, player.health - (battle.playerDamage - blocked))
    }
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

export function recordCombat(player: Player, battle: BattleView, result?: CombatSideResult) {
  if (player.seat === battle.ghostSeat) return
  const side = player.seat === battle.leftSeat ? 'left' : player.seat === battle.rightSeat ? 'right' : null
  if (!side) return
  const opponent = side === 'left' ? battle.right : battle.left
  const warband = side === 'left' ? battle.left : battle.right
  player.lastCombat = {
    won: battle.winner === side, opponent: opponent.flatMap(unit => unit ? [unit.unitId] : []),
    ...(player.season && { result: battle.winner === 'draw' ? 'tie' : battle.winner === side ? 'win' : 'loss',
      died: result?.ownDeaths ?? [], opponentSeat: side === 'left' ? battle.rightSeat : battle.leftSeat,
      warband: warband.filter(unit => unit !== null) }),
  }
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
    if (recruitChoiceFor(player)) return '请先完成当前选择。'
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
  const heroPower = heroPowerFor(state, player, now)
  const shopActions = shopActionsFor(state, player, now)
  const benchPlayTargets = benchPlayTargetsFor(state, player)
  const choice = recruitChoiceFor(player)
  const buddy = buddyFor(state, player, now)
  const spells = spellViewsFor(state, player, now)
  const secrets = secretViewsFor(player)
  const quests = questViewsFor(player)
  const board = boardView(player.board)
  const bench = player.bench.map(unit => {
    const card = view(unit)
    if (state.activeRaces) card.sellValue = sellValueFor(player, unit)
    return card
  })
  if (state.activeRaces) player.board.forEach((unit, slot) => {
    if (unit) board[slot]!.sellValue = sellValueFor(player, unit)
  })
  const allies = board.filter(unit => unit !== null)
  for (const unit of allies) {
    const aura = auraStats(unit, allies)
    unit.attack += aura.attack
    unit.health += aura.health
  }
  return {
    type: 'Snapshot', phase: state.phase, phaseId: state.phaseId, round: state.round, deadline: state.deadline,
    battleStartedAt: state.battleStartedAt, serverTime: now,
    ...(state.activeRaces && { activeRaces: [...state.activeRaces] }),
    contentVersion: CONTENT_VERSION, rulesVersion: RULES_VERSION, protocolVersion: PROTOCOL_VERSION,
    players: state.players.map(({ seat, name, kind, ready, health, tier, rank, heroId, armor }) => ({
      seat, name, kind, ready, health, tier, rank,
      ...(armor !== undefined && { armor }),
      ...(selectingHero ? { heroLocked: !!heroId } : heroId ? { heroId } : {}),
    })),
    you: {
      seat: player.seat, gold: player.gold, upgradeCost: player.upgradeCost, frozen: player.frozen,
      shop: shopViewsFor(state, player), board, bench,
      ...(shopActions && { shopActions }),
      ...(benchPlayTargets && { benchPlayTargets }),
      ...(state.activeRaces && { refreshCost: refreshCostFor(player) }),
      ...(buddy && { buddy }), ...(spells?.length && { spells }),
      ...(secrets?.length && { secrets }),
      ...(quests?.length && { quests }),
      ...(choice && { choice: structuredClone(choice) }),
      ...(player.kind === 'human' && player.effects ? { effects: structuredClone(player.effects) } : {}),
      ...(selectingHero && player.heroOffers ? {
        heroSelection: { offers: [...player.heroOffers], ...(player.heroId && { selectedId: player.heroId }) },
      } : {}),
      ...(heroPower && { heroPower }),
    },
    battle: battleFor(state.battles, seat),
  }
}
