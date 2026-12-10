import './style.css'
import { CONTENT_VERSION, economy, units } from '@autobattler/content'
import type { UnitDefinition } from '@autobattler/content'
import {
  BOARD_SIZE, HOST_SEAT, MAX_PLAYERS, PROTOCOL_VERSION, inviteLinkSchema, inviteSchema, serverMessageSchema, sessionSchema,
} from '@autobattler/protocol'
import type {
  BattleView, Command, CommandMessage, LobbyCommand, LobbySnapshot, Session, ShopOffer, Snapshot, UnitEffect, UnitView,
} from '@autobattler/protocol'
import { BattleScene, battleSides } from './scene'
import type { PlayerImpact } from './scene'
import { arenaForRound } from './scene/arena-themes'
import { RecruitModels } from './scene/recruit-models'
import type { RecruitModelSlot } from './scene/recruit-models'
import { effectGains, effectLook, effectTargetLook, keywordNames } from './unit-effects'

function element<T extends HTMLElement = HTMLElement>(id: string): T {
  return document.getElementById(id) as T
}

const dom = {
  layout: element('layout'), pageTitle: element('page-title'), pageDescription: element('page-description'),
  workspace: element('workspace'), sidebar: element('sidebar'),
  createRoom: element<HTMLButtonElement>('create-room'), createLabel: element('create-label'),
  roomError: element('room-error'), roomErrorMessage: element('room-error-message'),
  lobby: element('lobby'), lobbyTitle: element('lobby-title'), lobbySeats: element('lobby-seats'),
  lobbyCount: element('lobby-count'), lobbyHint: element('lobby-hint'),
  phase: element('phase'), timer: element('timer'), playback: element('playback'),
  speed: element<HTMLButtonElement>('speed'), skip: element<HTMLButtonElement>('skip'),
  stage: element('stage'), scene: element('scene'), fallback: element('scene-fallback'), caption: element('stage-caption'),
  battleImpactStatus: element('battle-impact-status'),
  slots: element('slots'), enemySlots: element('enemy-slots'),
  recruitTimer: element('recruit-timer'), recruitTime: element('recruit-time'),
  recruitProgress: element<HTMLProgressElement>('recruit-progress'),
  recruitEffectStatus: element('recruit-effect-status'),
  placement: element('placement'), placementHint: element('placement-hint'), cancelPlacement: element('cancel-placement'),
  choice: element('recruit-choice'), choiceTitle: element('choice-title'), choiceOptions: element('choice-options'),
  connection: element('connection'), start: element<HTMLButtonElement>('start'), ready: element<HTMLButtonElement>('ready'),
  turnAction: element('turn-action'), readyLabel: element('ready-label'),
  hint: element('turn-hint'), players: element('players'), alive: element('alive'),
  bench: element('bench'), benchCount: element('bench-count'), shop: element('shop'), tier: element('tier'), gold: element('gold'),
  tavernUpgrade: element('tavern-upgrade'),
  reroll: element<HTMLButtonElement>('reroll'), upgrade: element<HTMLButtonElement>('upgrade'),
  freeze: element<HTMLButtonElement>('freeze'), shopItems: element('shop-items'), download: element<HTMLButtonElement>('download'),
  unitPopover: element('unit-popover'), unitTitle: element('unit-popover-title'), unitMeta: element('unit-popover-meta'),
  unitStats: element('unit-popover-stats'), unitDetails: element('unit-popover-details'), unitHint: element('unit-popover-hint'),
  unitAction: element<HTMLButtonElement>('unit-popover-action'), unitSell: element<HTMLButtonElement>('unit-popover-sell'),
  unitClose: element<HTMLButtonElement>('unit-popover-close'),
  report: element('report'), notice: element('notice'), helpDialog: element<HTMLDialogElement>('help-dialog'),
}

const roles: Record<string, string> = { NONE: '中立', BEAST: '野兽', MECHANICAL: '机械', DEMON: '恶魔', DRAGON: '龙', MURLOC: '鱼人' }
const tiers = ['一阶', '二阶', '三阶', '四阶', '五阶', '六阶']
const previewUnits = ['ICC_038', 'CFM_315', 'BGS_027']
const previewBoard: (UnitView | null)[] = Array<null>(BOARD_SIZE).fill(null)
previewUnits.forEach((id, i) => {
  const unit = units[id]
  previewBoard[i * 2 + 1] = {
    id: `preview-${id}`, unitId: id, attack: unit.attack, health: unit.health, golden: false,
    keywords: unit.keywords ?? [],
  }
})

const storageKey = 'autobattler-training-v1'
const initialReport = '首场战斗结束后显示对局结果。'
const invitePrefix = '#invite='
const openedWithInvite = location.hash.startsWith(invitePrefix)
type RoomState = LobbySnapshot | Snapshot
type Selection = { area: 'shop' | 'bench' | 'board'; id: string }
let socket: WebSocket | undefined
let session = openedWithInvite ? undefined : readSession()
let roomState: RoomState | undefined
let joined = false
let selection: Selection | undefined
let selectedDrag: Selection | undefined
let showUnitPopover = false
let placement: { phaseId: number; slot: number } | undefined
let pending: { id: string; phaseId: number; accepted: boolean } | undefined
let battlePhase: number | undefined
let speed = 1
let replayAvailable = false
let pendingReport: string | undefined
let playerImpact: (PlayerImpact & { at: number }) | undefined
let tavernUpgradeTimer: number | undefined
let retryDelay = 500
let clockOffset = 0
let noticeTimer: number | undefined
let pendingTimer: number | undefined
let roomRequest: 'create' | 'join' | undefined
let scene: BattleScene | undefined
let recruitModels: RecruitModels | undefined
let recruitModelsUnavailable = false
let seenRecruitEffects = 0
let recruitEffectTimer: number | undefined
const recruitMarks = new Map<string, string>()
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
const invites = new Map<number, string>()

function readStoredSession(key: string): Session | undefined {
  try {
    const parsed = sessionSchema.safeParse(JSON.parse(sessionStorage.getItem(key) ?? 'null'))
    return parsed.success ? parsed.data : undefined
  } catch {
    return undefined
  }
}

function readSession(): Session | undefined {
  const active = readStoredSession(storageKey)
  const roomId = new URL(location.href).searchParams.get('room')
  if (roomId === null || roomId === active?.roomId) return active
  const stored = readStoredSession(`${storageKey}:${roomId}`)
  return stored?.roomId === roomId ? stored : undefined
}

function saveSession(value?: Session, activate = true) {
  try {
    if (value) {
      const serialized = JSON.stringify(value)
      sessionStorage.setItem(`${storageKey}:${value.roomId}`, serialized)
      if (activate) sessionStorage.setItem(storageKey, serialized)
    } else {
      sessionStorage.removeItem(storageKey)
      if (session) sessionStorage.removeItem(`${storageKey}:${session.roomId}`)
    }
  } catch {
    // The match still works when this browser disables storage.
  }
  if (activate) session = value
}

function showRoomInUrl(roomId: string, replace: boolean) {
  const url = new URL(location.href)
  if (url.searchParams.get('room') === roomId) return
  url.searchParams.set('room', roomId)
  if (replace) history.replaceState(history.state, '', url)
  else history.pushState(history.state, '', url)
}

function notify(message: string) {
  dom.notice.textContent = message
  dom.notice.hidden = false
  window.clearTimeout(noticeTimer)
  noticeTimer = window.setTimeout(() => { dom.notice.hidden = true }, 3800)
}

function showRoomError(message = '') {
  dom.roomErrorMessage.textContent = message
  dom.roomError.hidden = !message
}

function connection(message = '', isOnline = false) {
  dom.connection.textContent = message
  dom.connection.hidden = !message
  dom.connection.classList.toggle('online', isOnline)
}

function clearPending() {
  pending = undefined
  window.clearTimeout(pendingTimer)
}

function gameState() {
  return roomState?.type === 'Snapshot' ? roomState : undefined
}

function hasRecruitShop(state: Snapshot): boolean {
  return state.phase === 'recruit' && state.you.shop.length > 0
}

function ownPlayer(state: Snapshot) {
  return state.players.find(player => player.seat === state.you.seat)
}

function canInteract() {
  return joined && !roomRequest && !pending && socket?.readyState === WebSocket.OPEN
}

function send(command: Command | LobbyCommand) {
  const state = roomState
  const ws = socket
  if (!state || !ws || !canInteract()) return
  if (state.type === 'Snapshot') {
    if (state.phase !== 'recruit') return
    const choice = state.you.choice
    if (command.type === 'ChooseOption') {
      if (!choice || choice.id !== command.choiceId || !choice.options.some(option => option.id === command.optionId)) return
    } else if (choice) return
  }
  const phaseId = state.phaseId
  const commandId = Array.from(crypto.getRandomValues(new Uint8Array(16)), byte => byte.toString(16).padStart(2, '0')).join('')
  const message: CommandMessage = { type: 'Command', commandId, phaseId, command }
  ws.send(JSON.stringify(message))
  pending = { id: commandId, phaseId, accepted: false }
  pendingTimer = window.setTimeout(() => {
    clearPending()
    ws.close()
  }, 5000)
  render()
}

async function requestSession(path: string, body: unknown, fallback: string) {
  const response = await fetch(path, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  }).catch(() => {
    throw new Error(fallback)
  })
  const payload: unknown = await response.json().catch(() => undefined)
  if (!response.ok) {
    const message = payload && typeof payload === 'object' && 'message' in payload ? payload.message : undefined
    throw new Error(typeof message === 'string' && message ? message : fallback)
  }
  const result = sessionSchema.safeParse(payload)
  if (!result.success) throw new Error(fallback)
  return result.data
}

function resetRoom() {
  clearPending()
  roomState = undefined
  clearSelection()
  dom.unitPopover.hidden = true
  unitPopoverObserver.disconnect()
  recruitModels?.setSlots([])
  battlePhase = undefined
  replayAvailable = false
  pendingReport = undefined
  clearTavernUpgrade()
  clearBattleImpact()
  reorderPlayerRows([])
  seenRecruitEffects = 0
  clearRecruitFeedback()
  invites.clear()
  renderChoice(undefined)
  dom.report.textContent = initialReport
  scene?.clearEffects()
  scene?.setBoard(previewBoard)
}

function activateSession(value: Session) {
  saveSession(value)
  resetRoom()
  retryDelay = 500
  connect(value)
}

async function createRoom() {
  if (roomRequest) return
  roomRequest = 'create'
  showRoomError()
  render()
  const fallback = '创建房间失败，请稍后重试。'
  try {
    const value = await requestSession('/api/rooms', {}, fallback)
    showRoomInUrl(value.roomId, !session)
    activateSession(value)
  } catch (error) {
    showRoomError(error instanceof Error ? error.message : fallback)
  } finally {
    roomRequest = undefined
    render()
    void joinFromFragment()
  }
}

async function joinFromFragment() {
  if (roomRequest) return
  const url = new URL(location.href)
  const fragment = url.hash
  if (!fragment.startsWith(invitePrefix)) return

  roomRequest = 'join'
  showRoomError()
  render()
  const fallback = '暂时无法加入房间，请重新打开邀请链接。'
  try {
    let candidate: unknown
    try {
      candidate = JSON.parse(decodeURIComponent(fragment.slice(invitePrefix.length)))
    } catch {
      // An unreadable fragment fails the same validation as an invalid payload.
    }
    const result = inviteLinkSchema.safeParse(candidate)
    if (!result.success) {
      showRoomError('邀请链接格式无效，请向房主索取新的链接。')
      return
    }
    const { roomId, seat, token } = result.data
    const invite = inviteSchema.parse({ seat, token })
    const value = await requestSession(`/api/rooms/${roomId}/join`, invite, fallback)
    if (value.roomId !== roomId) throw new Error(fallback)
    if (location.hash === fragment) {
      activateSession(value)
    } else {
      saveSession(value, false)
    }
  } catch (error) {
    if (location.hash === fragment) showRoomError(error instanceof Error ? error.message : fallback)
  } finally {
    roomRequest = undefined
    if (location.hash === fragment) {
      const current = new URL(location.href)
      current.hash = ''
      if (session) current.searchParams.set('room', session.roomId)
      history.replaceState(history.state, '', current)
      if (!session) restoreRoomFromHistory(false)
    } else {
      void joinFromFragment()
    }
    render()
  }
}

function restoreRoomFromHistory(clearError = true) {
  const next = readSession()
  if (next?.roomId === session?.roomId && next?.token === session?.token) return
  if (clearError) showRoomError()
  if (next) activateSession(next)
  else {
    const ws = socket
    socket = undefined
    session = undefined
    joined = false
    ws?.close()
    resetRoom()
    connection()
  }
  render()
}

function connect(value: Session) {
  socket?.close()
  joined = false
  connection('连接中')
  const endpoint = new URL(`/ws/${value.roomId}`, location.href)
  endpoint.protocol = endpoint.protocol === 'https:' ? 'wss:' : 'ws:'
  const ws = new WebSocket(endpoint)
  socket = ws
  let serverError = ''

  ws.addEventListener('open', () => {
    if (socket !== ws) return
    ws.send(JSON.stringify({ type: 'Join', token: value.token, protocolVersion: PROTOCOL_VERSION }))
  })
  ws.addEventListener('message', event => {
    if (socket !== ws) return
    let packet: unknown
    try { packet = JSON.parse(event.data) } catch { return }
    const result = serverMessageSchema.safeParse(packet)
    if (!result.success) return
    const message = result.data
    if (message.type === 'Error') {
      serverError = message.message
      notify(message.message)
      if (pending) {
        clearPending()
        render()
      }
      return
    }
    if (message.type === 'Receipt') {
      if (message.commandId === pending?.id) {
        if (message.accepted) pending.accepted = true
        else clearPending()
      }
      if (!message.accepted) notify(message.reason)
      if (!pending) render()
      return
    }
    if (message.type === 'Invite') {
      if (roomState?.type !== 'Lobby' || roomState.you.seat !== HOST_SEAT) return
      if (!roomState.players.some(player => player.seat === message.seat && player.kind === 'human' && !player.joined)) return
      const url = new URL(location.href)
      url.searchParams.delete('room')
      url.hash = `invite=${encodeURIComponent(JSON.stringify({ roomId: value.roomId, seat: message.seat, token: message.token }))}`
      invites.set(message.seat, url.href)
      renderLobby(roomState)
      return
    }
    if (message.contentVersion !== CONTENT_VERSION) {
      connection('请刷新以更新内容版本')
      return
    }
    serverError = ''
    retryDelay = 500
    joined = true
    connection('已连接', true)
    const previous = roomState
    roomState = message
    if (pending && (pending.accepted || pending.phaseId !== message.phaseId)) clearPending()
    if (message.type === 'Snapshot') {
      invites.clear()
      clockOffset = message.serverTime - performance.now()
      dom.workspace.hidden = false
      startArena()
      syncArena(message, previous)
    }
    render()
  })

  ws.addEventListener('close', event => {
    if (socket !== ws) return
    const reason = event.reason || serverError
    clearPending()
    joined = false
    if ([1008, 4001, 4004, 4401, 4404].includes(event.code)) {
      saveSession()
      resetRoom()
      connection()
      showRoomError(reason || (event.code === 4401 ? '当前席位已失效，请向房主索取新的邀请。' : '当前房间已关闭。'))
    } else if (event.code === 4003) {
      connection('请刷新以更新游戏版本')
    } else {
      connection('正在重新连接')
      window.setTimeout(() => {
        if (socket === ws && session?.roomId === value.roomId) connect(value)
      }, retryDelay)
      retryDelay = Math.min(5000, retryDelay * 2)
    }
    render()
  })
}

function startArena() {
  if (scene || !dom.fallback.hidden) return
  try {
    scene = new BattleScene(dom.scene, onSlot, reducedMotion)
    scene.setBoard(previewBoard)
  } catch (error) {
    console.warn('3D scene unavailable.', error)
    dom.fallback.hidden = false
  }
}

function resultText(state: Snapshot, battle: BattleView): string {
  const { seat } = state.you
  const participants = [battle.leftSeat, battle.rightSeat]
  const names = (value: number) => state.players.find(player => player.seat === value)?.name ?? '对手'
  const prefix = `第 ${state.round} 回合 · `
  if (battle.winner === 'draw') return `${prefix}平局`
  const winner = battle.winner === 'left' ? battle.leftSeat : battle.rightSeat
  const loser = battle.winner === 'left' ? battle.rightSeat : battle.leftSeat
  const outcome = participants.includes(seat) && battle.ghostSeat !== seat
    ? (winner === seat ? `你战胜了${names(loser)}` : `${names(winner)}战胜了你`)
    : `${names(winner)}战胜了${names(loser)}`
  return `${prefix}${outcome}${loser === battle.ghostSeat ? '' : `，造成 ${battle.playerDamage} 点伤害`}。`
}

function clearTavernUpgrade() {
  window.clearTimeout(tavernUpgradeTimer)
  dom.tavernUpgrade.textContent = ''
}

function showTavernUpgrade(state: Snapshot, previous?: RoomState) {
  if (!hasRecruitShop(state) || previous?.type !== 'Snapshot' || previous.you.seat !== state.you.seat ||
      previous.phaseId !== state.phaseId) return
  const tier = ownPlayer(state)?.tier
  const priorTier = ownPlayer(previous)?.tier
  if (tier === undefined || priorTier === undefined || tier <= priorTier) return
  clearTavernUpgrade()
  const label = document.createElement('span')
  label.textContent = `酒馆升至${tiers[tier - 1]}`
  dom.tavernUpgrade.append(label)
  tavernUpgradeTimer = window.setTimeout(clearTavernUpgrade, 1550)
}

function clearBattleImpact() {
  playerImpact = undefined
  dom.battleImpactStatus.replaceChildren()
}

function battleDamage(state: Snapshot, battle: BattleView): PlayerImpact | undefined {
  if (battle.winner === 'draw' || !battle.playerDamage) return undefined
  const side = battle.winner === 'left' ? 'right' : 'left'
  const seat = side === 'left' ? battle.leftSeat : battle.rightSeat
  const loser = state.players.find(player => player.seat === seat)
  if (!loser || seat === battle.ghostSeat || !loser.health) return undefined
  const amount = Math.min(loser.health, battle.playerDamage)
  return {
    near: side === battleSides(battle, state.you.seat).near,
    seat, amount, health: loser.health - amount, name: seat === state.you.seat ? '你' : loser.name,
  }
}

function showBattleImpact(impact: PlayerImpact) {
  const label = document.createElement('p')
  label.className = 'battle-impact-label'
  label.textContent = `${impact.name}受到伤害　−${impact.amount}`
  label.dataset.side = impact.near ? 'near' : 'far'
  dom.battleImpactStatus.replaceChildren(label)
}

function renderRecruitMarks() {
  const cards = dom.workspace.querySelectorAll<HTMLElement>('[data-recruit-id]')
  for (const card of cards) {
    const color = recruitMarks.get(card.dataset.recruitId!)
    card.classList.toggle('recruit-effect-card', !!color)
    if (color) card.style.setProperty('--effect-ink', color)
    else card.style.removeProperty('--effect-ink')
  }
}

function clearRecruitFeedback() {
  window.clearTimeout(recruitEffectTimer)
  recruitMarks.clear()
  dom.recruitEffectStatus.textContent = ''
  delete dom.recruitEffectStatus.dataset.visible
  renderRecruitMarks()
}

function showRecruitFeedback(state: Snapshot, events: readonly UnitEffect[]) {
  if (!events.length) return
  recruitMarks.clear()
  const boardIds = new Set(state.you.board.flatMap(unit => unit ? [unit.id] : []))
  const names = new Map([...state.you.board, ...state.you.bench, ...state.you.shop]
    .flatMap(unit => unit ? [[unit.id, units[unit.unitId]?.name ?? '随从']] as const : []))
  const descriptions = new Set<string>()
  const visible = new Set<string>()
  let color: string | undefined
  for (const effect of events) {
    const look = effectLook(effect)
    const name = units[effect.unitId]?.name ?? '随从'
    const label = `${effect.golden ? '金色' : ''}${name} · ${look.label}`
    const targets = effect.targets.flatMap(target => {
      const targetName = names.get(target.id)
      const gains = effectGains(target)
      return targetName && (gains || effect.outcome === 'summon') ? [`${targetName}${gains ? ` ${gains}` : ''}`] : []
    })
    descriptions.add([label, ...targets].join('，'))
    const onBoard = boardIds.has(effect.sourceId) || effect.targets.some(target => boardIds.has(target.id))
    const offBoardTargets = effect.targets.some(target => names.has(target.id) && !boardIds.has(target.id))
    if (!scene || reducedMotion.matches || !onBoard || offBoardTargets) {
      const gains = new Set(effect.targets.map(effectGains).filter(Boolean))
      visible.add([label, gains.size === 1 ? [...gains][0] : ''].filter(Boolean).join(' · '))
      color ??= look.color
    }
    recruitMarks.set(effect.sourceId, look.color)
    for (const target of effect.targets) recruitMarks.set(target.id, effectTargetLook(effect, target, look).color)
  }
  const status = dom.recruitEffectStatus
  status.toggleAttribute('data-visible', visible.size > 0)
  if (color) status.style.setProperty('--effect-ink', color)
  status.textContent = (visible.size ? [...visible].slice(0, 2) : [...descriptions]).join('　/　')
  window.clearTimeout(recruitEffectTimer)
  recruitEffectTimer = window.setTimeout(clearRecruitFeedback, 1450)
}

function syncArena(state: Snapshot, previous?: RoomState) {
  if (previous?.phaseId !== state.phaseId) {
    clearSelection()
    clearRecruitFeedback()
    clearTavernUpgrade()
    clearBattleImpact()
  }
  const effects = state.you.effects
  const newEffects = effects && effects.revision > seenRecruitEffects ? effects.events : []
  if (effects) seenRecruitEffects = Math.max(seenRecruitEffects, effects.revision)
  if (state.phase === 'combat' && state.battle) {
    if (battlePhase === state.phaseId) return
    clearSelection()
    battlePhase = state.phaseId
    const battle = state.battle
    const impact = battleDamage(state, battle)
    pendingReport = resultText(state, battle)
    const reduced = reducedMotion.matches
    const finish = () => {
      if (gameState()?.phaseId !== state.phaseId || !pendingReport) return
      showBattleReport()
      render()
    }
    const hit = (damage: PlayerImpact, animate: boolean) => {
      if (gameState()?.phaseId !== state.phaseId) return
      playerImpact = { ...damage, at: performance.now() }
      if (!animate) showBattleImpact(damage)
      finish()
    }
    const elapsedMs = Math.max(0, state.serverTime - (state.battleStartedAt ?? state.serverTime))
    if (elapsedMs < 1050) showRecruitFeedback(state, newEffects)
    if (!scene) {
      if (impact) hit(impact, false)
      else finish()
    } else {
      scene.setSpeed(speed)
      scene.play(battle, state.you.seat, {
        elapsedMs, recruitEffects: effects?.events, impact, reduced, onImpact: hit,
        onFinish: finish,
      })
      if (reduced) scene.skip()
    }
    return
  }
  showBattleReport()
  scene?.setBoard(state.you.board, selectedSlot(), hasRecruitShop(state))
  if (state.phase === 'recruit' && previous) {
    scene?.showRecruitEffects(newEffects, reducedMotion.matches)
    showRecruitFeedback(state, newEffects)
    showTavernUpgrade(state, previous)
  }
  if (state.phase === 'finished') {
    const rank = ownPlayer(state)?.rank
    dom.report.textContent = rank === 1 ? '你夺得了第一名。' : rank ? `本局结束，你获得第 ${rank} 名。` : '本局结束。'
  }
}

function showBattleReport() {
  if (!pendingReport) return
  replayAvailable = true
  dom.report.textContent = pendingReport
  pendingReport = undefined
}

function canRecruit(): boolean {
  const state = gameState()
  const player = state && ownPlayer(state)
  return canInteract() && state?.phase === 'recruit' && !state.you.choice
    && player?.kind === 'human' && player.rank === null && !player.ready
}

function clearSelection() {
  selection = selectedDrag = placement = undefined
  showUnitPopover = false
}

function unitButton(row: HTMLElement, id: string) {
  return row.querySelector<HTMLButtonElement>(`[data-recruit-id="${CSS.escape(id)}"]`)
}

function selectionButton({ area, id }: Selection) {
  return unitButton(area === 'shop' ? dom.shopItems : area === 'bench' ? dom.bench : dom.slots, id)
}

function cancelSelection(restoreFocus = true) {
  const previous = selection
  clearSelection()
  render()
  if (previous && restoreFocus) selectionButton(previous)?.focus({ preventScroll: true })
}

function inspectUnit(area: Selection['area'], id: string) {
  if (showUnitPopover && selection?.area === area && selection.id === id) {
    cancelSelection()
    return
  }
  clearSelection()
  selection = { area, id }
  showUnitPopover = true
  render()
  if (dom.unitPopover.hidden) return
  dom.unitPopover.querySelector<HTMLButtonElement>('.unit-popover-actions button:not([hidden]):enabled')
    ?.focus({ preventScroll: true })
  if (!dom.unitPopover.contains(document.activeElement)) dom.unitClose.focus({ preventScroll: true })
}

function selectedSlot(): number | undefined {
  const id = selection?.area === 'board' ? selection.id : undefined
  const slot = id ? gameState()?.you.board.findIndex(unit => unit?.id === id) : undefined
  return slot !== undefined && slot >= 0 ? slot : undefined
}

function battlecryTargets(unit: UnitView, board: Snapshot['you']['board']): number[] {
  const battlecry = units[unit.unitId].effects?.battlecry
  const target = battlecry?.kind === 'buff' ? battlecry.target : undefined
  if (!target || typeof target !== 'object' || !('mode' in target) || target.mode !== 'chosen') return []
  return board.flatMap((other, slot) => other && other.id !== unit.id && units[other.unitId].race === target.race ? [slot] : [])
}

function canAttachMagnetic(unit: UnitView, target: UnitView | null): boolean {
  return !!target && unit.keywords.includes('magnetic') && units[target.unitId].race === 'MECHANICAL'
}

function playFromBench(state: Snapshot, unit: UnitView, slot: number) {
  const board = state.you.board
  const occupant = board[slot]
  if (placement) {
    if (!occupant || !battlecryTargets(unit, board).includes(slot)) {
      notify('请选择高亮的友方随从作为战吼目标。')
      return
    }
    const { slot: destination } = placement
    clearSelection()
    send({ type: 'PlayUnit', unitId: unit.id, slot: destination, targetId: occupant.id })
    return
  }
  if (occupant && !canAttachMagnetic(unit, occupant)) {
    render()
    notify(dom.placementHint.textContent)
    return
  }
  if (!occupant && battlecryTargets(unit, board).length) {
    placement = { phaseId: state.phaseId, slot }
    showUnitPopover = false
    render()
    dom.slots.querySelector<HTMLButtonElement>('.play-target:enabled')?.focus()
    return
  }
  clearSelection()
  send({ type: 'PlayUnit', unitId: unit.id, slot, ...(occupant ? { magnetic: true } : {}) })
}

function onSlot(slot?: number) {
  if (slot === undefined) {
    if (selection) cancelSelection(false)
    return
  }
  const state = gameState()
  if (!state || !canRecruit()) return
  const slotUnit = state.you.board[slot]
  const held = selection?.area === 'bench' ? state.you.bench.find(unit => unit.id === selection?.id) : undefined
  if (held) {
    playFromBench(state, held, slot)
    return
  }
  const from = selectedSlot()
  if (selection?.area === 'board' && from !== undefined && from !== slot) {
    const unitId = selection.id
    clearSelection()
    send({ type: 'MoveUnit', unitId, slot })
    return
  }
  if (slotUnit) inspectUnit('board', slotUnit.id)
  else if (selection) cancelSelection(false)
}

function setDrag(target: HTMLElement, area: 'bench' | 'board', unitId: string | undefined, enabled: boolean) {
  if (!unitId || !enabled) return
  target.draggable = true
  target.addEventListener('dragstart', event => {
    selectedDrag = { area, id: unitId }
    event.dataTransfer?.setData('text/plain', unitId)
    if (event.dataTransfer) event.dataTransfer.effectAllowed = 'move'
  })
  target.addEventListener('dragend', () => { selectedDrag = undefined })
}

function dropOn(slot: number) {
  if (!selectedDrag || !canRecruit()) return
  selection = selectedDrag
  selectedDrag = placement = undefined
  showUnitPopover = false
  onSlot(slot)
}

function stats(attack: number, health: number) {
  const line = document.createElement('span')
  line.className = 'stats'
  const power = document.createElement('span')
  power.className = 'attack'
  power.textContent = String(attack)
  power.setAttribute('aria-label', `${attack} 攻击`)
  const vitality = document.createElement('span')
  vitality.className = 'health'
  vitality.textContent = String(health)
  vitality.setAttribute('aria-label', `${health} 生命`)
  line.append(power, vitality)
  return line
}

function unitName(unit: Pick<UnitView, 'unitId' | 'golden'>): string {
  return `${unit.golden ? '金色 ' : ''}${units[unit.unitId].name}`
}

function unitDetails(unit: UnitView): string[] {
  const data = units[unit.unitId]
  const text = unit.golden ? data.goldenText ?? data.text : data.text
  const keywords = unit.keywords.map(keyword => keywordNames[keyword]).join('、')
  const deathrattles = unit.deathrattles?.map(unitName).join('、')
  return [text, keywords, deathrattles ? `亡语来源 · ${deathrattles}` : ''].filter(Boolean)
}

function makeLobbySeat(seat: number) {
  const template = element<HTMLTemplateElement>('lobby-seat-template')
  const row = template.content.firstElementChild!.cloneNode(true) as HTMLLIElement
  const name = seat === HOST_SEAT ? '房主' : `${seat + 1} 号席位`
  row.querySelector('.lobby-seat-name')!.textContent = name
  const kindGroup = row.querySelector('.seat-kind')!
  kindGroup.setAttribute('aria-label', `${name}类型`)
  const kinds = kindGroup.querySelectorAll<HTMLButtonElement>('button')
  kinds.forEach(button => {
    const kind = button.dataset.kind === 'human' ? 'human' : 'ai'
    button.addEventListener('click', () => {
      if (button.getAttribute('aria-pressed') !== 'true') send({ type: 'SetSeat', seat, kind })
    })
  })
  const invite = row.querySelector<HTMLButtonElement>('.invite-button')!
  invite.addEventListener('click', () => send({ type: 'CreateInvite', seat }))
  const share = row.querySelector<HTMLElement>('.invite-share')!
  const input = share.querySelector('input')!
  input.id = `invite-link-${seat}`
  share.querySelector('label')!.htmlFor = input.id
  input.addEventListener('click', () => input.select())
  const feedback = share.querySelector('.invite-feedback')!
  share.querySelector('button')!.addEventListener('click', async () => {
    const link = input.value
    try {
      await navigator.clipboard.writeText(link)
      if (!share.hidden && input.value === link) feedback.textContent = '链接已复制。'
    } catch {
      if (share.hidden || input.value !== link) return
      input.focus()
      input.select()
      feedback.textContent = '链接已选中，请用系统菜单或键盘快捷键复制。'
    }
  })
  return {
    row, invite, share, input, feedback, kinds,
    status: row.querySelector<HTMLElement>('.lobby-seat-status')!,
    own: row.querySelector<HTMLElement>('.own-seat')!,
    controls: row.querySelector<HTMLElement>('.lobby-seat-controls')!,
  }
}

const lobbySeats = Array.from({ length: MAX_PLAYERS }, (_, seat) => makeLobbySeat(seat))
dom.lobbySeats.append(...lobbySeats.map(seat => seat.row))

function renderLobby(state: LobbySnapshot) {
  const host = state.you.seat === HOST_SEAT
  const canManage = host && canInteract()
  const waiting = state.players.filter(player => player.kind === 'human' && !player.joined).length
  dom.lobbyTitle.textContent = '房间席位'
  dom.lobbyCount.textContent = `${state.players.length} 席`
  dom.lobbyHint.textContent = !host ? '等待房主开始对局。'
    : waiting ? '还有真人席位空着。请邀请玩家入座，或将空席位改为 AI。'
    : '其余席位可由 AI 补齐。邀请玩家时，先将对应席位设为真人。'
  dom.start.hidden = !host
  dom.start.disabled = !canManage || waiting > 0
  dom.lobbySeats.hidden = false

  for (const player of state.players) {
    const seat = lobbySeats[player.seat]
    const own = player.seat === state.you.seat
    const editable = host && player.seat !== HOST_SEAT
    const canInvite = editable && player.kind === 'human' && !player.joined
    if (!canInvite) invites.delete(player.seat)
    const link = invites.get(player.seat) ?? ''
    seat.row.classList.toggle('you', own)
    seat.own.hidden = !own
    seat.status.textContent = player.kind === 'ai' ? 'AI' : player.joined ? '真人 · 已入座' : '真人 · 等待入座'
    seat.status.classList.toggle('waiting', player.kind === 'human' && !player.joined)
    seat.controls.hidden = !editable
    seat.kinds.forEach(button => {
      button.setAttribute('aria-pressed', String(button.dataset.kind === player.kind))
      button.disabled = !canManage
      button.title = button.dataset.kind === 'ai' && player.kind === 'human'
        ? (player.joined ? '改为 AI 会移除这位玩家' : '改为 AI 会取消这个席位的邀请')
        : ''
    })
    seat.invite.hidden = !canInvite
    seat.invite.disabled = !canManage
    seat.invite.textContent = link ? '更新邀请' : '生成邀请'
    seat.invite.title = link ? '更新后，原链接会失效' : ''
    seat.share.hidden = !link
    if (seat.input.value !== link) {
      seat.input.value = link
      seat.feedback.textContent = ''
    }
  }
}

function makePlayerRow(seat: number) {
  const row = document.createElement('li')
  row.className = 'player'
  const insignia = document.createElement('span')
  insignia.className = `insignia seat-${seat}`
  insignia.textContent = String(seat + 1)
  insignia.setAttribute('aria-label', `${seat + 1} 号席`)
  const info = document.createElement('div')
  const name = document.createElement('strong')
  const nameText = document.createTextNode('')
  const ownLabel = document.createElement('span')
  ownLabel.className = 'player-you'
  ownLabel.textContent = ' · 你'
  name.append(nameText, ownLabel)
  const tier = document.createElement('small')
  info.append(name, tier)
  const health = document.createElement('span')
  health.className = 'player-health'
  const healthText = document.createTextNode('')
  const damage = document.createElement('span')
  damage.className = 'player-damage'
  damage.setAttribute('aria-hidden', 'true')
  damage.hidden = true
  health.append(healthText, damage)
  row.append(insignia, info, health)
  return { row, nameText, ownLabel, tier, health, healthText, damage, hit: undefined as typeof playerImpact }
}

const playerRows = Array.from({ length: MAX_PLAYERS }, (_, seat) => makePlayerRow(seat))
const playerMoves = new Map<HTMLLIElement, Animation>()

function reorderPlayerRows(rows: HTMLLIElement[]) {
  if (rows.length === dom.players.childElementCount && rows.every((row, i) => row === dom.players.children[i])) return

  // Read the on-screen positions before cancelling any slides that are still running.
  const before = reducedMotion.matches ? [] : rows.map(row =>
    row.parentElement === dom.players ? row.getBoundingClientRect() : undefined)
  for (const move of playerMoves.values()) move.cancel()
  playerMoves.clear()
  dom.players.replaceChildren(...rows)

  const offsets = before.map((start, i) => {
    if (!start) return
    const end = rows[i].getBoundingClientRect()
    return { x: start.left - end.left, y: start.top - end.top }
  })
  offsets.forEach((offset, i) => {
    if (!offset || (!offset.x && !offset.y)) return
    const row = rows[i]
    // Translate independently of the horizontal hit animation's transform.
    playerMoves.set(row, row.animate([
      { translate: `${offset.x}px ${offset.y}px` }, { translate: '0px 0px' },
    ], { duration: 420, easing: 'cubic-bezier(0.2, 0.75, 0.25, 1)' }))
  })
}

function renderPlayers(state: Snapshot) {
  const { players, you, phase } = state
  const now = performance.now()
  const standings = players.map(player => {
    // Combat snapshots still carry the pre-battle health until the next phase.
    const impact = phase === 'combat' && playerImpact?.seat === player.seat ? playerImpact : undefined
    return { player, impact, health: impact?.health ?? player.health }
  }).sort((a, b) => b.health - a.health || (a.player.rank ?? 0) - (b.player.rank ?? 0) || a.player.seat - b.player.seat)

  const rows = standings.map(({ player, impact, health }) => {
    const seat = playerRows[player.seat]
    const own = player.seat === you.seat
    const recruiting = phase === 'recruit' && player.kind === 'human'
    seat.row.classList.toggle('you', own)
    seat.row.classList.toggle('eliminated', health === 0)
    seat.nameText.data = player.seat === HOST_SEAT ? '房主' : player.name
    seat.ownLabel.hidden = !own
    const status = recruiting ? (player.ready ? '已准备' : '招募中') : player.kind === 'ai' ? 'AI' : '真人'
    seat.tier.textContent = player.rank ? `第 ${player.rank} 名` : `${tiers[player.tier - 1]} · ${status}`
    seat.tier.classList.toggle('player-ready', player.rank === null && recruiting && player.ready)
    seat.healthText.data = `♥ ${health}`
    seat.health.setAttribute('aria-label', `${health} 生命`)

    const hit = impact && now - impact.at < 1100 ? impact : undefined
    if (seat.hit !== hit) {
      seat.hit = hit
      seat.row.classList.toggle('player-hit', !!hit)
      seat.damage.hidden = !hit
      if (hit) {
        seat.row.style.setProperty('--hit-age', `${hit.at - now}ms`)
        seat.damage.textContent = `−${hit.amount}`
      }
    }
    return seat.row
  })
  reorderPlayerRows(rows)
  dom.alive.textContent = `${standings.filter(({ health }) => health > 0).length} 人存活`
}

function renderSlots(board: Snapshot['you']['board'], enabled: boolean, held: UnitView | undefined, targets: number[]) {
  const focusedSlot = Array.from(dom.slots.children).findIndex(child => child === document.activeElement)
  dom.slots.replaceChildren(...board.map((unit, slot) => {
    const button = document.createElement('button')
    button.type = 'button'
    button.className = 'slot'
    const target = targets.includes(slot)
    const position = `${slot + 1} 号位`
    const name = unit ? unitName(unit) : position
    button.disabled = !enabled || (!!placement && !target)
    button.classList.toggle('occupied', !!unit)
    button.classList.toggle('golden', unit?.golden === true)
    button.classList.toggle('placement-open', enabled && !!held && !placement && !unit)
    button.classList.toggle('placement-chosen', placement?.slot === slot)
    button.classList.toggle('play-target', enabled && target)
    if (unit) {
      button.dataset.recruitId = unit.id
      button.setAttribute('aria-controls', dom.unitPopover.id)
      button.setAttribute('aria-haspopup', 'dialog')
      button.setAttribute('aria-expanded', String(showUnitPopover && selection?.area === 'board' && selection.id === unit.id))
      button.setAttribute('aria-pressed', String(selection?.area === 'board' && selection.id === unit.id))
      const action = target ? (placement ? ' · 选为战吼目标' : ' · 磁力合体') : ''
      button.setAttribute('aria-label', `${position} · ${name}${action} · ${unit.attack} 攻击 · ${unit.health} 生命`)
      button.title = [name, ...unitDetails(unit)].join('\n')
    } else if (placement?.slot === slot) {
      button.setAttribute('aria-label', `${position} · 已选上阵站位`)
    }
    const label = document.createElement('span')
    label.textContent = unit ? units[unit.unitId].name : position
    button.append(label)
    if (unit) button.append(stats(unit.attack, unit.health))
    button.addEventListener('click', () => onSlot(slot))
    button.addEventListener('dragover', event => { if (selectedDrag) event.preventDefault() })
    button.addEventListener('drop', event => { event.preventDefault(); dropOn(slot) })
    setDrag(button, 'board', unit?.id, enabled && !placement)
    return button
  }))
  const focused = dom.slots.children[focusedSlot] as HTMLButtonElement | undefined
  if (focused && !focused.disabled) focused.focus({ preventScroll: true })
}

function renderPlacement(held: UnitView | undefined, board: Snapshot['you']['board'], targets: number[]) {
  dom.placement.hidden = !held || showUnitPopover
  if (!held) {
    dom.placementHint.textContent = ''
    return
  }
  const space = board.includes(null)
  let hint: string
  if (placement) hint = `已选 ${placement.slot + 1} 号位。选择高亮的友方随从作为战吼目标。`
  else if (targets.length && space) hint = '选择空站位上阵，或选择高亮的友方机械进行磁力合体。'
  else if (targets.length) hint = '选择高亮的友方机械进行磁力合体。'
  else if (space) hint = battlecryTargets(held, board).length ? '先选择空站位，再选择战吼目标。' : '选择空站位上阵。'
  else hint = '战场已满。请先腾出一个站位。'
  if (dom.placementHint.textContent !== hint) dom.placementHint.textContent = hint
}

function appendUnitCard(card: HTMLButtonElement, unit: UnitDefinition, attack: number, health: number) {
  card.className = 'offer'
  card.dataset.race = unit.race
  card.title = unit.text
  const role = document.createElement('small')
  role.textContent = [roles[unit.race] ?? unit.race, tiers[unit.tier - 1]].filter(Boolean).join(' · ')
  const name = document.createElement('strong')
  name.textContent = unit.name
  card.append(role, name)
  if (unit.text) {
    const description = document.createElement('span')
    description.className = 'offer-effect'
    description.textContent = unit.text
    card.append(description)
  }
  card.append(stats(attack, health))
}

function shopUnit(offer: ShopOffer): UnitView {
  const unit = units[offer.unitId]
  return {
    id: offer.id, unitId: offer.unitId, golden: false, keywords: unit.keywords ?? [],
    attack: unit.attack + (offer.attackBonus ?? 0), health: unit.health + (offer.healthBonus ?? 0),
  }
}

function restoreUnitFocus(row: HTMLElement, focusedId?: string) {
  if (focusedId) unitButton(row, focusedId)?.focus({ preventScroll: true })
}

function makeUnitSlot(unit: UnitView, area: 'shop' | 'bench', models: RecruitModelSlot[]) {
  const button = document.createElement('button')
  button.type = 'button'
  button.className = 'recruit-unit'
  button.classList.toggle('golden', unit.golden)
  button.dataset.recruitId = unit.id
  button.setAttribute('aria-controls', dom.unitPopover.id)
  button.setAttribute('aria-haspopup', 'dialog')
  const selected = selection?.area === area && selection.id === unit.id
  button.classList.toggle('selected', selected)
  button.setAttribute('aria-expanded', String(selected && showUnitPopover))
  const label = unitName(unit)
  button.setAttribute('aria-label', `${label} · ${unit.attack} 攻击 · ${unit.health} 生命`)
  const model = document.createElement('span')
  model.className = 'unit-model'
  model.setAttribute('aria-hidden', 'true')
  const name = document.createElement('span')
  name.className = 'recruit-unit-name'
  name.textContent = label
  button.append(model, name, stats(unit.attack, unit.health))
  button.addEventListener('click', () => inspectUnit(area, unit.id))
  models.push({ id: unit.id, unitId: unit.unitId, golden: unit.golden, element: model })
  return button
}

function renderShop(state: Snapshot | undefined, enabled: boolean, models: RecruitModelSlot[]) {
  if (!state || !hasRecruitShop(state)) {
    dom.shop.hidden = true
    dom.shopItems.replaceChildren()
    return
  }
  dom.shop.hidden = false
  const { frozen, gold, shop, upgradeCost } = state.you
  dom.tier.textContent = tiers[(ownPlayer(state)?.tier ?? 1) - 1]
  dom.gold.lastChild!.textContent = ` ${gold} 金币`
  dom.upgrade.textContent = upgradeCost === null ? '已满阶' : `升阶 ${upgradeCost}`
  dom.upgrade.disabled = !enabled || upgradeCost === null || gold < upgradeCost
  dom.reroll.disabled = !enabled || gold < economy.reroll
  dom.freeze.disabled = !enabled
  dom.freeze.textContent = frozen ? '解冻' : '冻结'
  dom.freeze.setAttribute('aria-pressed', String(frozen))

  dom.shopItems.style.setProperty('--offer-count', String(shop.length))
  const focusedId = (document.activeElement as HTMLElement | null)?.dataset.recruitId
  dom.shopItems.replaceChildren(...shop.map(offer => {
    if (offer) return makeUnitSlot(shopUnit(offer), 'shop', models)
    const empty = document.createElement('span')
    empty.className = 'recruit-unit empty-recruit-unit'
    empty.setAttribute('aria-hidden', 'true')
    return empty
  }))
  restoreUnitFocus(dom.shopItems, focusedId)
}

function renderEnemySlots(board?: Snapshot['you']['board']) {
  dom.enemySlots.hidden = !board
  dom.enemySlots.replaceChildren(...(board ?? []).map((unit, index) => {
    const slot = document.createElement('li')
    slot.className = 'slot'
    slot.classList.toggle('occupied', !!unit)
    slot.classList.toggle('golden', unit?.golden === true)
    const name = document.createElement('span')
    name.textContent = unit ? unitName(unit) : `${index + 1} 号位`
    if (unit) slot.title = [name.textContent, ...unitDetails(unit)].join('\n')
    slot.append(name)
    if (unit) slot.append(stats(unit.attack, unit.health))
    return slot
  }))
}

function renderChoice(choice: Snapshot['you']['choice']) {
  dom.choice.hidden = !choice
  if (!choice) {
    if (dom.choice.dataset.choiceId) {
      delete dom.choice.dataset.choiceId
      dom.choiceOptions.replaceChildren()
    }
    return
  }

  const isNew = dom.choice.dataset.choiceId !== choice.id
  if (isNew) {
    dom.choice.dataset.choiceId = choice.id
    dom.choiceTitle.textContent = choice.kind === 'discover' ? '发现一名随从' : '选择一项进化'
    dom.choiceOptions.replaceChildren(...choice.options.map(option => {
      const button = document.createElement('button')
      button.type = 'button'
      if ('unitId' in option) {
        const unit = units[option.unitId]
        appendUnitCard(button, unit, unit.attack, unit.health)
        button.setAttribute('aria-label', [unit.name, `${unit.attack} 攻击`, `${unit.health} 生命`, unit.text].filter(Boolean).join(' · '))
      } else {
        button.className = 'quiet adapt-option'
        button.textContent = option.label
      }
      button.addEventListener('click', () => send({ type: 'ChooseOption', choiceId: choice.id, optionId: option.id }))
      return button
    }))
  }
  const buttons = dom.choiceOptions.querySelectorAll<HTMLButtonElement>('button')
  const restoreFocus = buttons[0]?.disabled && document.activeElement === document.body
  const enabled = canInteract()
  buttons.forEach(button => { button.disabled = !enabled })
  if (enabled && !dom.helpDialog.open && (isNew || restoreFocus)) buttons[0]?.focus()
}

function renderBench(bench: UnitView[], enabled: boolean, models: RecruitModelSlot[]) {
  dom.benchCount.textContent = `${bench.length} / ${BOARD_SIZE}`
  const focusedId = (document.activeElement as HTMLElement | null)?.dataset.recruitId
  dom.bench.replaceChildren(...Array.from({ length: BOARD_SIZE }, (_, index) => {
    const unit = bench[index]
    if (!unit) {
      const empty = document.createElement('span')
      empty.className = 'recruit-unit empty-recruit-unit'
      empty.setAttribute('aria-hidden', 'true')
      return empty
    }
    const button = makeUnitSlot(unit, 'bench', models)
    setDrag(button, 'bench', unit.id, enabled)
    return button
  }))
  restoreUnitFocus(dom.bench, focusedId)
}

function syncRecruitModels(slots: RecruitModelSlot[]) {
  if (slots.length && !recruitModels && !recruitModelsUnavailable) {
    try {
      recruitModels = new RecruitModels(reducedMotion)
    } catch (error) {
      recruitModelsUnavailable = true
      console.warn('3D recruit models unavailable.', error)
    }
  }
  recruitModels?.setSlots(slots)
}

function positionUnitPopover() {
  if (!selection || dom.unitPopover.hidden) return
  const { clientWidth, clientHeight } = document.documentElement
  const button = selectionButton(selection)
  const inView = (rect: DOMRect) => rect.bottom > 0 && rect.top < clientHeight && rect.right > 0 && rect.left < clientWidth
  const model = selection.area === 'board' ? scene?.unitRect(selection.id) : undefined
  const anchor = model && inView(model) ? model : button?.getBoundingClientRect()
  if (!anchor) return
  const offscreen = !inView(anchor)
  dom.unitPopover.toggleAttribute('data-anchor-offscreen', offscreen)
  if (offscreen) return

  const { offsetWidth: width, offsetHeight: height } = dom.unitPopover
  const margin = 8
  const gap = 10
  const clamp = (value: number, max: number) => Math.max(margin, Math.min(value, max - margin))
  let side: 'right' | 'left' | 'above' | 'below'
  let left: number
  let top: number
  if (clientWidth - anchor.right >= width + gap + margin || anchor.left >= width + gap + margin) {
    side = clientWidth - anchor.right >= width + gap + margin ? 'right' : 'left'
    left = side === 'right' ? anchor.right + gap : anchor.left - width - gap
    top = clamp(anchor.top + (anchor.height - height) / 2, clientHeight - height)
    dom.unitPopover.style.setProperty('--pointer-offset', `${clamp(anchor.top + anchor.height / 2 - top, height)}px`)
  } else {
    const roomAbove = anchor.top
    const roomBelow = clientHeight - anchor.bottom
    side = roomBelow >= height + gap + margin || roomBelow >= roomAbove ? 'below' : 'above'
    top = clamp(side === 'below' ? anchor.bottom + gap : anchor.top - height - gap, clientHeight - height)
    left = clamp(anchor.left + (anchor.width - width) / 2, clientWidth - width)
    dom.unitPopover.style.setProperty('--pointer-offset', `${clamp(anchor.left + anchor.width / 2 - left, width)}px`)
  }
  dom.unitPopover.dataset.side = side
  dom.unitPopover.style.left = `${left}px`
  dom.unitPopover.style.top = `${top}px`
}

function renderUnitPopover(unit: UnitView | undefined, enabled: boolean, canPlace: boolean) {
  dom.unitPopover.hidden = !showUnitPopover || !selection || !unit
  if (dom.unitPopover.hidden || !selection || !unit) {
    unitPopoverObserver.disconnect()
    return
  }
  const definition = units[unit.unitId]
  const { area } = selection
  const gold = gameState()?.you.gold ?? 0
  dom.unitTitle.textContent = unitName(unit)
  dom.unitMeta.textContent = [roles[definition.race] ?? definition.race, tiers[definition.tier - 1]].filter(Boolean).join(' · ')
  dom.unitStats.replaceChildren(stats(unit.attack, unit.health))
  dom.unitDetails.replaceChildren(...unitDetails(unit).map(text => {
    const line = document.createElement('p')
    line.textContent = text
    return line
  }))
  dom.unitHint.textContent = area === 'shop' ? (enabled && gold < economy.buy ? '金币不足' : '')
    : area === 'bench' && enabled ? dom.placementHint.textContent : ''
  dom.unitAction.hidden = area === 'board'
  dom.unitAction.textContent = area === 'shop' ? `招募 · ${economy.buy} 金币` : '选择上阵位置'
  dom.unitAction.disabled = !enabled || (area === 'shop' ? gold < economy.buy : !canPlace)
  dom.unitSell.hidden = area === 'shop'
  dom.unitSell.textContent = `出售 · ${economy.sell} 金币`
  dom.unitSell.disabled = !enabled
  unitPopoverObserver.disconnect()
  unitPopoverObserver.observe(dom.unitPopover)
  unitPopoverObserver.observe(selection.area === 'board' ? dom.scene : selection.area === 'shop' ? dom.shop : dom.bench)
  positionUnitPopover()
}

const unitPopoverObserver = new ResizeObserver(positionUnitPopover)

function updateTimer() {
  const state = gameState()
  const deadline = state?.deadline ?? null
  const recruiting = state?.phase === 'recruit'
  dom.recruitTimer.hidden = deadline === null || !recruiting
  dom.timer.hidden = deadline === null || recruiting
  if (deadline === null) return
  const remaining = Math.max(0, deadline - performance.now() - clockOffset)
  const seconds = Math.ceil(remaining / 1000)
  const time = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
  const label = recruiting ? dom.recruitTime : dom.timer
  if (label.textContent !== time) label.textContent = time
  if (recruiting) {
    dom.recruitProgress.value = Math.min(1, remaining / economy.recruitMs)
    dom.recruitTimer.classList.toggle('urgent', seconds <= 10)
  }
}

function renderTurn(state: Snapshot) {
  const player = ownPlayer(state)
  const liveHumans = state.players.filter(other => other.kind === 'human' && other.rank === null)
  const stillIn = player?.kind === 'human' && player.rank === null
  const canAdvance = player?.kind === 'human' && player.rank !== null && state.you.seat === HOST_SEAT && !liveHumans.length
  const waiting = liveHumans.filter(other => !other.ready).length
  dom.ready.hidden = state.phase !== 'recruit' || (!stillIn && !canAdvance)
  dom.ready.disabled = !canInteract() || !!state.you.choice || (player?.ready === true && !canAdvance)
  dom.readyLabel.textContent = canAdvance ? '开始下一场' : player?.ready ? '已结束招募' : '结束招募'

  let hint: string
  if (state.phase === 'finished') hint = player?.rank ? `本局名次 · 第 ${player.rank} 名` : '本局结束'
  else if (state.phase === 'combat') hint = player?.rank ? '你已淘汰，仍可观看余下战斗。' : '战斗结束后自动进入下一回合。'
  else if (canAdvance) hint = '场上只剩 AI，你可以开始下一场战斗。'
  else if (!stillIn) hint = '你已淘汰，仍可观看余下战斗。'
  else if (state.you.choice) hint = '请先完成发现或进化，再继续招募。'
  else if (player.ready) hint = waiting ? `阵容已锁定，等待其余 ${waiting} 位真人结束招募。` : '阵容已锁定，等待开战。'
  else hint = '结束招募后将锁定阵容，倒计时归零时自动开战。'
  if (dom.hint.textContent !== hint) dom.hint.textContent = hint
}

function renderBattle(state?: Snapshot) {
  const player = state && ownPlayer(state)
  const enabled = canRecruit()
  const fighting = state?.phase === 'combat'
  const finished = state?.phase === 'finished'
  if (selection?.area === 'board' && (!joined || state?.phase !== 'recruit' || state.you.choice || player?.ready || player?.rank)) clearSelection()
  const battle = fighting ? state.battle : null
  const theme = arenaForRound(state?.round)
  const sides = battle && state ? battleSides(battle, state.you.seat) : undefined
  const board = battle && sides ? battle[sides.near] : state?.you.board ?? previewBoard
  const bench = state?.you.bench ?? []
  const id = selection?.id
  const offer = selection?.area === 'shop' && state && hasRecruitShop(state) ? state.you.shop.find(unit => unit?.id === id) : undefined
  const benchUnit = selection?.area === 'bench' ? bench.find(unit => unit.id === id) : undefined
  const boardUnit = selection?.area === 'board' ? board.find(unit => unit?.id === id) : undefined
  const selected = offer ? shopUnit(offer) : benchUnit ?? boardUnit ?? undefined
  if (selection && !selected) clearSelection()
  const held = enabled ? benchUnit : undefined
  const chosenTargets = placement && held ? battlecryTargets(held, board) : []
  if (placement && (placement.phaseId !== state?.phaseId || board[placement.slot] || !chosenTargets.length)) placement = undefined
  const targets = placement ? chosenTargets : held ? board.flatMap((unit, slot) => canAttachMagnetic(held, unit) ? [slot] : []) : []
  scene?.setSelected(placement?.slot ?? selectedSlot())
  scene?.setPlayTargets(enabled ? targets : [])
  scene?.setTheme(theme)
  if (dom.stage.dataset.arena !== theme.id) dom.stage.dataset.arena = theme.id
  dom.stage.toggleAttribute('data-combat', !!battle)

  dom.phase.textContent = state
    ? `第 ${state.round} 回合 · ${finished ? '结算完成' : fighting ? '战斗' : '招募'}`
    : '阵容预览'
  dom.phase.classList.toggle('combat', fighting)
  if (state && battle && sides) {
    const name = (seat: number) => seat === state.you.seat && battle.ghostSeat !== seat ? '你'
      : state.players.find(player => player.seat === seat)?.name ?? '对手'
    const nearSeat = sides.near === 'left' ? battle.leftSeat : battle.rightSeat
    const farSeat = sides.far === 'left' ? battle.leftSeat : battle.rightSeat
    dom.caption.textContent = `${theme.name} · ${name(nearSeat)} 对阵 ${name(farSeat)}${battle.ghostSeat === null ? '' : ' · 包含淘汰者幻影'}`
  } else {
    dom.caption.textContent = theme.name
  }
  dom.turnAction.hidden = !state
  if (state) {
    renderPlayers(state)
    renderTurn(state)
  }
  dom.playback.hidden = !battle || !scene || !pendingReport
  dom.download.hidden = !replayAvailable && !(state && (state.round > 1 || finished))
  renderPlacement(held, board, targets)
  renderSlots(board, enabled, held, targets)
  const models: RecruitModelSlot[] = []
  renderShop(state, enabled, models)
  renderEnemySlots(!scene && battle && sides ? battle[sides.far] : undefined)
  renderBench(bench, enabled, models)
  syncRecruitModels(models)
  renderChoice(state?.phase === 'recruit' ? state.you.choice : undefined)
  if (recruitMarks.size) renderRecruitMarks()
  updateTimer()
  renderUnitPopover(selected, enabled, board.includes(null) || targets.length > 0)
}

function render() {
  const state = gameState()
  const lobby = roomState?.type === 'Lobby' ? roomState : undefined
  const waitingForRoom = !roomState && (!!session || roomRequest === 'join')
  dom.lobby.hidden = !lobby && !waitingForRoom
  dom.workspace.hidden = !dom.lobby.hidden
  dom.sidebar.hidden = !state
  dom.layout.classList.toggle('preview', !state && dom.lobby.hidden)
  dom.pageTitle.textContent = dom.lobby.hidden ? '训练对局' : '对局大厅'
  dom.pageDescription.hidden = !dom.lobby.hidden
  dom.createRoom.hidden = !dom.lobby.hidden || (!!state && state.phase !== 'finished')
  dom.createRoom.disabled = !!roomRequest
  dom.createLabel.textContent = roomRequest === 'create' ? '正在创建' : '创建房间'

  if (lobby) renderLobby(lobby)
  else if (waitingForRoom) {
    dom.lobbyTitle.textContent = '加入房间'
    dom.lobbyCount.textContent = ''
    dom.lobbyHint.textContent = roomRequest === 'join' ? '正在确认邀请链接。' : '正在获取房间状态。'
    dom.lobbySeats.hidden = dom.start.hidden = true
  } else {
    startArena()
    renderBattle(state)
  }
}

dom.scene.addEventListener('dragover', event => { if (selectedDrag) event.preventDefault() })
dom.scene.addEventListener('drop', event => {
  event.preventDefault()
  const slot = scene?.slotAt(event.clientX, event.clientY)
  if (slot !== undefined) dropOn(slot)
})
dom.createRoom.addEventListener('click', () => { void createRoom() })
dom.start.addEventListener('click', () => send({ type: 'StartMatch' }))
element('dismiss-error').addEventListener('click', () => showRoomError())
dom.ready.addEventListener('click', () => send({ type: 'Ready' }))
dom.cancelPlacement.addEventListener('click', () => cancelSelection())
dom.unitClose.addEventListener('click', () => cancelSelection())
dom.unitAction.addEventListener('click', () => {
  const state = gameState()
  if (!selection || !state || !canRecruit()) return
  if (selection.area === 'shop') {
    const offerId = selection.id
    const slot = state.you.shop.findIndex(offer => offer?.id === offerId)
    if (slot >= 0 && state.you.gold >= economy.buy) send({ type: 'BuyUnit', slot, offerId })
  } else if (selection.area === 'bench') {
    showUnitPopover = false
    render()
    dom.slots.querySelector<HTMLButtonElement>('.placement-open:enabled, .play-target:enabled')?.focus()
  }
})
dom.unitSell.addEventListener('click', () => {
  if (selection && selection.area !== 'shop' && canRecruit()) send({ type: 'SellUnit', unitId: selection.id })
})
dom.reroll.addEventListener('click', () => send({ type: 'RerollShop' }))
dom.upgrade.addEventListener('click', () => send({ type: 'UpgradeTavern' }))
dom.freeze.addEventListener('click', () => send({ type: 'SetShopFrozen', frozen: !(gameState()?.you.frozen ?? false) }))
dom.speed.addEventListener('click', () => {
  speed = speed === 1 ? 2 : 1
  dom.speed.textContent = `${speed}×`
  scene?.setSpeed(speed)
})
dom.skip.addEventListener('click', () => scene?.skip())
dom.download.addEventListener('click', async () => {
  const value = session
  if (!value) return
  try {
    const response = await fetch(`/api/rooms/${value.roomId}/replay`, { headers: { Authorization: `Bearer ${value.token}` } })
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    const url = URL.createObjectURL(await response.blob())
    const link = document.createElement('a')
    link.download = `Yo 战棋-${value.roomId}.json`
    link.href = url
    link.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  } catch (error) {
    console.warn('Could not download replay.', error)
    notify('回放暂时无法下载，请重试。')
  }
})
element('help').addEventListener('click', () => dom.helpDialog.showModal())
document.addEventListener('keydown', event => {
  if (event.key !== 'Escape' || !selection || dom.helpDialog.open) return
  event.preventDefault()
  cancelSelection()
})
document.addEventListener('click', event => {
  if (!selection) return
  if (event.composedPath().some(node => node === dom.unitPopover || node === dom.scene || node === dom.slots ||
      node === dom.placement || (node instanceof HTMLButtonElement && node.dataset.recruitId))) return
  cancelSelection(false)
})
window.addEventListener('scroll', positionUnitPopover, { passive: true })
window.addEventListener('resize', positionUnitPopover)

window.addEventListener('hashchange', () => { void joinFromFragment() })
window.addEventListener('popstate', () => restoreRoomFromHistory())
if (session) {
  showRoomInUrl(session.roomId, true)
  saveSession(session)
  connect(session)
}
void joinFromFragment()
render()
window.setInterval(updateTimer, 200)
