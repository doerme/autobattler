import { CONTENT_VERSION, economy, recruitUnits, units } from '@autobattler/content'
import { BOARD_SIZE, HOST_SEAT, MAX_PLAYERS, PROTOCOL_VERSION } from '@autobattler/protocol'
import type { BattleView, Command, PlayerKind, ShopOffer, Snapshot, UnitView } from '@autobattler/protocol'
import { simulateBattle } from './combat.ts'
import { battleSeed, nextInt, shopSeed } from './random.ts'

export { simulateBattle } from './combat.ts'
export const RULES_VERSION = '0.2.0'

interface OwnedUnit extends UnitView {
  copies: number
}

interface Player {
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
}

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

function view({ id, unitId, attack, health, golden, keywords }: OwnedUnit): UnitView {
  return { id, unitId, attack, health, golden, keywords: [...keywords] }
}

function boardView(board: Player['board']): (UnitView | null)[] {
  return board.map(unit => unit && view(unit))
}

function newUnit(state: MatchState, unitId: string, copies: number): OwnedUnit {
  const { attack, health, keywords = [] } = units[unitId]
  return { id: `unit-${++state.nextId}`, unitId, attack, health, golden: false, keywords: [...keywords], copies }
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

function returnShop(state: MatchState, player: Player) {
  for (const offer of player.shop) if (offer) state.pool[offer.unitId] += 1
  player.shop = []
}

function fillShop(state: MatchState, player: Player) {
  player.shop = Array.from({ length: economy.shopSize[player.tier - 1] }, (_, i) =>
    player.shop[i] ?? drawOffer(state, player.tier))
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
    if (player.rank !== null) continue
    if (!player.frozen) returnShop(state, player)
    player.frozen = false
    player.gold = Math.min(economy.goldCap, economy.startingGold + state.round - 1)
    if (state.round > 1 && player.upgradeCost !== null) player.upgradeCost = Math.max(0, player.upgradeCost - 1)
    for (const unit of [...player.board, ...player.bench]) {
      const effect = unit && units[unit.unitId].effect
      if (unit && effect?.kind === 'grow') unit.attack += effect.attack * (unit.golden ? 2 : 1)
    }
  }
  for (const player of state.players) if (player.rank === null) fillShop(state, player)
}

export function createMatch(seed: number, now: number, humanSeats: readonly number[] = [HOST_SEAT]): MatchState {
  const state: MatchState = {
    seed, random: shopSeed(seed), nextId: 0, round: 1, phase: 'recruit', phaseId: 0, deadline: null,
    battleStartedAt: null, battles: [], ghost: null,
    pool: Object.fromEntries(recruitUnits.map(unit => [unit.id, economy.copies[unit.tier - 1]])),
    players: Array.from({ length: MAX_PLAYERS }, (_, seat): Player => {
      const kind = humanSeats.includes(seat) ? 'human' : 'ai'
      const name = seat === HOST_SEAT ? '房主' : kind === 'human' ? `玩家 ${seat + 1}` : botNames[seat - 1]
      return {
        name, seat, kind, ready: false, health: economy.startingHealth, gold: 0, tier: 1, upgradeCost: economy.upgrade[0],
        rank: null, frozen: false, shop: [], bench: [], board: Array<null>(BOARD_SIZE).fill(null),
      }
    }),
  }
  startRecruit(state, now)
  return state
}

function takeUnit(player: Player, id: string): OwnedUnit | undefined {
  const slot = player.board.findIndex(unit => unit?.id === id)
  if (slot >= 0) {
    const unit = player.board[slot] ?? undefined
    player.board[slot] = null
    return unit
  }
  const index = player.bench.findIndex(unit => unit.id === id)
  return index < 0 ? undefined : player.bench.splice(index, 1)[0]
}

function matches(player: Player, unitId: string): OwnedUnit[] {
  return [...player.bench, ...player.board].filter(
    (unit): unit is OwnedUnit => !!unit && !unit.golden && unit.unitId === unitId)
}

function buy(state: MatchState, player: Player, slot: number, offerId: string): string | null {
  const offer = player.shop[slot]
  if (!offer || offer.id !== offerId) return '该商店位置已更新。'
  if (player.gold < economy.buy) return '金币不足。'
  const copies = matches(player, offer.unitId).slice(0, 2)
  const merges = copies.length === 2
  const benchRemoved = merges ? copies.filter(unit => player.bench.includes(unit)).length : 0
  if (player.bench.length - benchRemoved >= BOARD_SIZE) return '待命区已满。'

  const unit = newUnit(state, offer.unitId, 1)
  if (merges) {
    const base = units[unit.unitId]
    for (const duplicate of copies) {
      takeUnit(player, duplicate.id)
      unit.attack += duplicate.attack - base.attack
      unit.health += duplicate.health - base.health
      unit.keywords = [...new Set([...unit.keywords, ...duplicate.keywords])]
      unit.copies += duplicate.copies
    }
    unit.attack += base.attack
    unit.health += base.health
    unit.golden = true
  }
  player.gold -= economy.buy
  player.shop[slot] = null
  player.bench.push(unit)
  return null
}

const strength = (unit: UnitView) => unit.attack + unit.health + 1.5 * unit.keywords.length

function play(state: MatchState, player: Player, id: string, slot: number): string | null {
  const index = player.bench.findIndex(unit => unit.id === id)
  if (index < 0) return '待命区没有这名随从。'
  if (player.board[slot]) return '该站位已有随从。'
  const [unit] = player.bench.splice(index, 1)
  player.board[slot] = unit
  const effect = units[unit.unitId].effect
  const multiplier = unit.golden ? 2 : 1
  if (effect?.kind === 'recruitSummon') {
    for (let i = 0; i < effect.count * multiplier; i += 1) {
      const empty = player.board.indexOf(null)
      if (empty < 0) break
      player.board[empty] = newUnit(state, effect.unitId, 0)
    }
  }
  if (effect?.kind === 'buff') {
    const others = player.board.filter((ally): ally is OwnedUnit => !!ally && ally !== unit)
    let targets: OwnedUnit[]
    if (effect.target === 'adjacent') {
      targets = [player.board[slot - 1], player.board[slot + 1]].filter((ally): ally is OwnedUnit => !!ally)
    } else if (effect.target === 'mechanical') {
      targets = others.filter(ally => units[ally.unitId].race === 'MECHANICAL')
    } else {
      targets = others.filter(ally => units[ally.unitId].race === 'BEAST')
        .sort((a, b) => strength(b) - strength(a)).slice(0, 1)
    }
    for (const target of targets) {
      target.attack += effect.attack * multiplier
      target.health += effect.health * multiplier
      if (effect.keyword && !target.keywords.includes(effect.keyword)) target.keywords.push(effect.keyword)
    }
  }
  return null
}

function recruit(state: MatchState, player: Player, command: Exclude<Command, { type: 'Ready' }>): string | null {
  switch (command.type) {
    case 'BuyUnit': return buy(state, player, command.slot, command.offerId)
    case 'PlayUnit': return play(state, player, command.unitId, command.slot)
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
      if (unit.copies) state.pool[unit.unitId] += unit.copies
      player.gold += economy.sell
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

function recruitBot(state: MatchState, player: Player) {
  const deployed = player.board.filter(unit => unit !== null)
  const cost = player.upgradeCost
  if (cost !== null && cost <= player.gold && player.health > 8 &&
      deployed.length >= player.tier && (player.seat !== 1 || player.gold >= cost + economy.buy)) {
    recruit(state, player, { type: 'UpgradeTavern' })
  }
  for (let attempts = 0; attempts < 10; attempts += 1) {
    const held = player.bench[0]
    const empty = player.board.indexOf(null)
    if (held && empty >= 0) {
      recruit(state, player, { type: 'PlayUnit', unitId: held.id, slot: empty })
      continue
    }
    if (held && empty < 0) {
      const weakest = player.board.filter(unit => unit !== null).sort((a, b) => strength(a) - strength(b))[0]
      if (strength(held) > strength(weakest)) recruit(state, player, { type: 'SellUnit', unitId: weakest.id })
      else recruit(state, player, { type: 'SellUnit', unitId: held.id })
      continue
    }
    if (player.gold < economy.buy) break
    const best = player.shop.flatMap((offer, slot) => {
      if (!offer) return []
      const unit = units[offer.unitId]
      const copies = matches(player, unit.id).length
      return [{ offer, slot, copies, score: unit.attack + unit.health +
        (unit.keywords?.length ?? 0) * 1.5 + copies * 3 + (unit.effect ? 1.5 : 0) }]
    }).sort((a, b) => b.score - a.score)[0]
    const weakest = Math.min(...player.board.map(unit => unit ? strength(unit) : 0))
    if (best && (best.copies >= 2 || best.score > weakest)) {
      if (recruit(state, player, { type: 'BuyUnit', slot: best.slot, offerId: best.offer.id }) === null) continue
    }
    if (player.gold < economy.buy + economy.reroll) break
    recruit(state, player, { type: 'RerollShop' })
  }
}

function startCombat(state: MatchState, now: number) {
  const active = state.players.filter(player => player.rank === null)
  for (const player of active) if (player.kind === 'ai') recruitBot(state, player)

  function battle(left: Player, right: Pick<Player, 'seat' | 'tier'>, rightBoard: (UnitView | null)[], ghost = false) {
    return simulateBattle(boardView(left.board), rightBoard, left.seat, right.seat, ghost ? right.seat : null,
      left.tier, right.tier, battleSeed(state.seed, state.round, left.seat, right.seat, state.players.length))
  }

  const battles: BattleView[] = []
  if (active.length >= 2) {
    const ghost = active.length % 2 === 1 ? state.ghost : null
    // Keep the first player or ghost fixed and rotate the remaining seats around it.
    const rotating = ghost ? active : active.slice(1)
    const offset = (state.round - 1) % rotating.length
    const opponent = rotating[offset]
    const anchor = active[0]
    battles.push(ghost ? battle(opponent, ghost, ghost.board, true)
      : battle(anchor, opponent, boardView(opponent.board)))
    for (let distance = 1; distance * 2 < rotating.length; distance += 1) {
      const next = rotating[(offset + distance) % rotating.length]
      const previous = rotating[(offset + rotating.length - distance) % rotating.length]
      // Keep the legacy left/right order for the second four-seat pairing.
      const [left, right] = next.seat < previous.seat ? [next, previous] : [previous, next]
      battles.push(battle(left, right, boardView(right.board)))
    }
  }
  const attacks = Math.max(0, ...battles.map(value => value.events.filter(event => event.type === 'Attack').length))
  state.phase = 'combat'
  state.phaseId += 1
  state.battleStartedAt = now
  state.deadline = now + Math.min(economy.maxBattleMs, Math.max(3500, attacks * 640 + 1800))
  state.battles = battles
}

function eliminate(state: MatchState, player: Player, rank: number) {
  state.ghost = { seat: player.seat, tier: player.tier, board: boardView(player.board) }
  for (const unit of [...player.bench, ...player.board]) {
    if (unit?.copies) state.pool[unit.unitId] += unit.copies
  }
  returnShop(state, player)
  player.rank = rank
  player.board.fill(null)
  player.bench = []
  player.gold = 0
}

function finishCombat(state: MatchState, now: number) {
  const active = state.players.filter(player => player.rank === null)
  const before = new Map(active.map(player => [player.seat, player.health]))
  for (const battle of state.battles) {
    if (battle.winner === 'draw') continue
    const loser = battle.winner === 'left' ? battle.rightSeat : battle.leftSeat
    if (loser !== battle.ghostSeat) state.players[loser].health = Math.max(0, state.players[loser].health - battle.playerDamage)
  }

  const defeated = active.filter(player => player.health === 0).sort((a, b) =>
    before.get(a.seat)! - before.get(b.seat)! || b.seat - a.seat)
  defeated.forEach((player, i) => eliminate(state, player, active.length - i))

  const remaining = active.filter(player => player.rank === null)
  if (remaining.length <= 1 || state.round >= economy.maxRounds) {
    remaining.sort((a, b) => b.health - a.health || a.seat - b.seat)
      .forEach((player, i) => { player.rank = i + 1 })
    state.phase = 'finished'
    state.phaseId += 1
    state.battles = []
    state.deadline = null
    state.battleStartedAt = null
    return
  }
  state.round += 1
  startRecruit(state, now)
}

export function advanceMatch(state: MatchState, now: number): boolean {
  if (state.deadline === null || now < state.deadline) return false
  if (state.phase === 'recruit') startCombat(state, now)
  else finishCombat(state, now)
  return true
}

export function applyCommand(state: MatchState, seat: number, command: Command, now: number): string | null {
  if (state.phase !== 'recruit' || state.deadline === null || now >= state.deadline) return '招募阶段已结束。'
  const player = state.players[seat]
  if (!player) return '该席位已结束对局。'
  if (player.kind !== 'human') return '只有真人玩家可以操作。'
  if (player.rank !== null) {
    if (command.type === 'Ready' && seat === HOST_SEAT &&
        !state.players.some(other => other.kind === 'human' && other.rank === null)) {
      startCombat(state, now)
      return null
    }
    return '该席位已结束对局。'
  }
  if (command.type === 'Ready') {
    player.ready = true
    if (state.players.every(other => other.kind === 'ai' || other.rank !== null || other.ready)) startCombat(state, now)
    return null
  }
  if (player.ready) return '你已准备，无法继续招募。'
  if ('slot' in command && (!Number.isInteger(command.slot) || command.slot < 0 || command.slot >= BOARD_SIZE)) {
    return '无效的站位。'
  }
  return recruit(state, player, command)
}

export function battleFor(battles: readonly BattleView[], seat: number): BattleView | null {
  return battles.find(battle => battle.ghostSeat !== seat && (battle.leftSeat === seat || battle.rightSeat === seat))
    ?? battles[0] ?? null
}

export function snapshotFor(state: MatchState, seat: number, now: number): Snapshot {
  const player = state.players[seat]
  return {
    type: 'Snapshot', phase: state.phase, phaseId: state.phaseId, round: state.round, deadline: state.deadline,
    battleStartedAt: state.battleStartedAt, serverTime: now,
    contentVersion: CONTENT_VERSION, rulesVersion: RULES_VERSION, protocolVersion: PROTOCOL_VERSION,
    players: state.players.map(({ seat, name, kind, ready, health, tier, rank }) =>
      ({ seat, name, kind, ready, health, tier, rank })),
    you: {
      seat: player.seat, gold: player.gold, upgradeCost: player.upgradeCost, frozen: player.frozen,
      shop: player.shop.map(offer => offer && { ...offer }), board: boardView(player.board), bench: player.bench.map(view),
    },
    battle: battleFor(state.battles, seat),
  }
}
