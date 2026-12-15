import { CONTENT_VERSION, economy, hasRace, heroRoster, season3Spells, units, unitTier } from '@autobattler/content'
import type { MinionRace, UnitDefinition } from '@autobattler/content'
import {
  BOARD_SIZE, HAND_SIZE, HOST_SEAT, MAX_PLAYERS, PROTOCOL_VERSION, inviteLinkSchema, inviteSchema, serverMessageSchema, sessionSchema,
} from '@autobattler/protocol'
import type {
  BattleView, Command, CommandMessage, LobbyCommand, LobbySnapshot, Session, ShopOffer, ShopPlay, Snapshot, UnitEffect, UnitView,
} from '@autobattler/protocol'
import type { BattleScene } from './scene'
import { arenaThemes, arenas } from './scene/arena-themes'
import { battleImpact, battleSides, heroesOnBoard, impactLoss, resolvedBattleBoards } from './scene/battle-presentation'
import type { CombatHero, PlayerImpact } from './scene/battle-presentation'
import { createGuide } from './guide'
import { createGameAudio } from './music'
import { effectSound } from './sound-effects'
import { cardDesign, designName, harborHero as heroDefinition, harborText, heroIllustration, unitPortrait } from './harbor-content'
import { heroPowerIcon, heroPowerIconId, heroPowerPassiveLabel, setHeroPowerIcon } from './hero-power-icons'
import { createStatNumber, createUnitStatBadges, initialUnitStats, renderStatNumber, setStatChange, trackStat, trackUnitStats } from './stat-display'
import type { DisplayStat, DisplayUnitStats, StatLayout } from './stat-display'
import { effectGainNodes, effectGains, effectLook, effectTargetLook } from './unit-effects'
import { keywordNames, passiveBadges, passiveSummary, unitKeywords, unitPassives } from './unit-passives'
import { combatPassiveStyles } from './combat-passive-styles'
import { baseUnitStats, heroPowerLabel, icon, raceNames, setHeroPortrait, setUnitRace, unitCardText, unitName, unitRaceLabel } from './presentation'
import { readSafeArea, setupSafeArea } from './safe-area'
import { apiOrigin } from './api.ts'

setupSafeArea()

function element<T extends HTMLElement = HTMLElement>(id: string): T {
  return document.getElementById(id) as T
}

const dom = {
  home: element('home'), masthead: element('masthead'), mastheadSection: element('masthead-section'),
  mastheadActions: element('masthead-actions'), matchUtilities: element('match-utilities'), workspace: element('workspace'),
  createRoom: element<HTMLButtonElement>('create-room'), createLabel: element('create-label'),
  newRoom: element<HTMLButtonElement>('new-room'), newRoomLabel: element('new-room-label'),
  roomError: element('room-error'), roomErrorMessage: element('room-error-message'),
  lobby: element('lobby'), lobbyTitle: element('lobby-title'), lobbySeats: element('lobby-seats'),
  lobbyCount: element('lobby-count'), lobbyHint: element('lobby-hint'),
  inviteDialog: element<HTMLDialogElement>('invite-dialog'), inviteTitle: element('invite-title'),
  inviteLink: element<HTMLInputElement>('invite-link'), inviteFeedback: element('invite-feedback'),
  copyInvite: element<HTMLButtonElement>('copy-invite'), renewInvite: element<HTMLButtonElement>('renew-invite'),
  heroSelection: element('hero-selection'), heroTitle: element('hero-title'), heroInstructions: element('hero-instructions'),
  heroTimer: element('hero-timer'), heroCards: element('hero-cards'), heroStatus: element('hero-status'), heroSeats: element('hero-seats'),
  draftRaces: element('draft-races'), draftArenaMap: element('draft-arena-map'), matchRaces: element('match-races'),
  confirmHero: element<HTMLButtonElement>('confirm-hero'), confirmHeroLabel: element('confirm-hero-label'),
  heroPower: element('hero-power'), heroPowerName: element('hero-power-name'),
  heroPowerHealth: element('hero-power-health'), heroPowerArmor: element('hero-power-armor'), heroPowerSkill: element('hero-power-skill'),
  heroPowerDescription: element('hero-power-description'), heroPowerTargets: element('hero-power-targets'),
  heroTargetPrompt: element('hero-target-prompt'), heroTargetOptions: element('hero-target-options'),
  enemyHero: element('enemy-hero'), enemyHeroName: element('enemy-hero-name'), enemyHeroHealth: element('enemy-hero-health'),
  battleNearSide: element('battle-near-side'),
  enemyHeroArmor: element('enemy-hero-armor'), enemyHeroSkill: element('enemy-hero-skill'), enemyHeroDescription: element('enemy-hero-description'),
  useHeroPower: element<HTMLButtonElement>('use-hero-power'),
  heroPowerDetails: element<HTMLDetailsElement>('hero-power-details'), heroActionName: element('hero-action-name'),
  heroActionStatus: element('hero-action-status'), heroActionCost: element('hero-action-cost'), heroActionPrice: element('hero-action-price'),
  buddyControl: element('buddy-control'), buddyName: element('buddy-name'), buddyDescription: element('buddy-description'),
  buyBuddy: element<HTMLButtonElement>('buy-buddy'), spellHand: element('spell-hand'),
  questControl: element<HTMLDetailsElement>('quest-control'), questSummary: element('quest-summary'), questDescription: element('quest-description'),
  secretControl: element<HTMLDetailsElement>('secret-control'), secretSummary: element('secret-summary'), secretDescription: element('secret-description'),
  matchBar: element('match-bar'), matchHeading: element('match-heading'), matchRound: element('match-round'), round: element('round'), phase: element('phase'),
  timer: element('timer'), playback: element('playback'),
  speed: element<HTMLButtonElement>('speed'), skip: element<HTMLButtonElement>('skip'),
  stage: element('stage'), scene: element('scene'), fallback: element('scene-fallback'), caption: element('stage-caption'),
  matchArena: element('match-arena'), arenaTitle: element('arena-title'), arenaMap: element('arena-map'),
  arenaBar: element('arena-bar'), arenaHeading: element('arena-heading'), arenaLocation: element('arena-location'),
  battleOverlay: element('battle-overlay'), battleDock: element('battle-dock'),
  boardFrame: element('board-frame'), boardCount: element('board-count'),
  battleImpactStatus: element('battle-impact-status'),
  slots: element('slots'), enemySlots: element('enemy-slots'),
  recruitHero: element('recruit-hero'),
  recruitTimer: element('recruit-timer'), recruitTime: element('recruit-time'),
  recruitProgress: element<HTMLProgressElement>('recruit-progress'),
  recruitEffectStatus: element('recruit-effect-status'),
  placement: element('placement'), placementHint: element('placement-hint'), cancelPlacement: element('cancel-placement'),
  choice: element<HTMLDialogElement>('recruit-choice'), choiceTitle: element('choice-title'),
  choiceOptions: element('choice-options'), choiceTime: element('choice-time'),
  connection: element('connection'), start: element<HTMLButtonElement>('start'), ready: element<HTMLButtonElement>('ready'),
  recruitSummary: element('recruit-summary'), recruitStanding: element<HTMLButtonElement>('recruit-standing'),
  recruitRank: element('recruit-rank'), recruitVitals: element('recruit-vitals'),
  recruitLastBattle: element('recruit-last-battle'),
  recruitLastOutcome: element('recruit-last-outcome'), recruitLastOpponent: element('recruit-last-opponent'),
  readyLabel: element('ready-label'),
  hint: element('turn-hint'), players: element('players'), alive: element('alive'),
  reserves: element('reserves'), bench: element('bench'), benchCount: element('bench-count'), benchHint: element('bench-hint'),
  dragLabel: element('drag-label'),
  shop: element('shop'), shopTitle: element('shop-title'), tier: element('tier'), gold: element('gold-amount'),
  tavernUpgrade: element('tavern-upgrade'),
  reroll: element<HTMLButtonElement>('reroll'), rerollCost: element('reroll-cost'),
  upgrade: element<HTMLButtonElement>('upgrade'), upgradeLabel: element('upgrade-label'), upgradeCost: element('upgrade-cost'),
  freeze: element<HTMLButtonElement>('freeze'), freezeLabel: element('freeze-label'), shopItems: element('shop-items'), shopHint: element('shop-hint'),
  shopDetail: element<HTMLDialogElement>('shop-detail'), shopDetailTitle: element('shop-detail-title'),
  shopDetailArt: element('shop-detail-art'), shopDetailCopy: element('shop-detail-copy'),
  download: element<HTMLButtonElement>('download'),
  unitPopover: element('unit-popover'), unitTitle: element('unit-popover-title'), unitMeta: element('unit-popover-meta'),
  unitArt: element('unit-popover-art'), unitCover: element('unit-popover-cover'), unitDetails: element('unit-popover-details'), unitHint: element('unit-popover-hint'),
  unitAction: element<HTMLButtonElement>('unit-popover-action'), unitSell: element<HTMLButtonElement>('unit-popover-sell'),
  unitClose: element<HTMLButtonElement>('unit-popover-close'),
  reportPanel: element('report-panel'), reportOutcome: element('report-outcome'), report: element('report'),
  notice: element('notice'), help: element<HTMLButtonElement>('help'), helpDialog: element<HTMLDialogElement>('help-dialog'),
  music: element<HTMLButtonElement>('music-toggle'), effects: element<HTMLButtonElement>('effects-toggle'),
}

const guide = createGuide(dom.helpDialog, render, () => { void createRoom() }, pulseActionGuide)
const { syncMusic, playEffect, stopBattleSounds } = createGameAudio(dom.music, dom.effects)

if (import.meta.env.DEV) {
  const assetLink = document.createElement('a')
  assetLink.className = 'quiet asset-preview-link'
  assetLink.href = '/asset-preview.html'
  assetLink.textContent = '立绘与特效'
  dom.mastheadActions.prepend(assetLink)
}

const tiers = ['一阶', '二阶', '三阶', '四阶', '五阶', '六阶']

const storageKey = `autobattler-room-v${PROTOCOL_VERSION}`
const initialReport = '首场战斗结束后可在这里查看结果。'
const invitePrefix = '#invite='
const openedWithInvite = location.hash.startsWith(invitePrefix)
type RoomState = LobbySnapshot | Snapshot
type Selection = { area: 'bench' | 'board'; id: string }
type ShopPlacement = { area: 'shop'; phaseId: number; shopSlot: number; offerId: string }
type Placement = ShopPlacement | { area: 'bench'; phaseId: number; slot: number } | { area: 'spell'; phaseId: number; spellId: string }
type HeldSpell = NonNullable<Snapshot['you']['spells']>[number]
type BattleReport = { title: string; detail: string; tone: 'win' | 'loss' | 'draw' | 'neutral'; opponent?: string }
let socket: WebSocket | undefined
let session = openedWithInvite ? undefined : readSession()
let roomState: RoomState | undefined
let joined = false
let heroPreview: string | undefined
let powerTarget: { first?: string } | undefined
let selection: Selection | undefined
let dragPointer: { pointerId: number; x: number; y: number; unit: Selection; name: string } | undefined
let selectedDrag: Selection | undefined
let hoveredDropSlot: number | undefined
let suppressDragClick = false
let showUnitPopover = false
let placement: Placement | undefined
let pending: { id: string; phaseId: number; accepted: boolean; command: Command | LobbyCommand } | undefined
let battlePhase: number | undefined
let flatBattleBoards: ReturnType<typeof resolvedBattleBoards> | undefined
let speed = 1
let replayAvailable = false
let lastReport: BattleReport | undefined
let pendingReport: BattleReport | undefined
let afterBattle: Snapshot | undefined
let playerImpact: (PlayerImpact & { at: number }) | undefined
let tavernUpgradeTimer: number | undefined
let retryDelay = 500
let clockOffset = 0
let noticeTimer: number | undefined
let pendingTimer: number | undefined
let roomRequest: 'create' | 'join' | undefined
let scene: BattleScene | undefined
let arenaModule: Promise<typeof import('./scene')> | undefined
let sceneUnavailable = false
let seenRecruitEffects = 0
let recruitEffectTimer: number | undefined
let shopFocus: { slot: number; action: 'buy' | 'play' } | undefined
let inspectedOffer: string | undefined
let inviteSeat: number | undefined
const recruitMarks = new Map<string, string>()
let unitStatHistory = new Map<string, DisplayUnitStats>()
const playerHealth = new Map<number, DisplayStat>()
const playerMaxHealth = new Map<number, number>()
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
const landscapeRecruit = matchMedia('(orientation: landscape) and (max-height: 540px)')
const portraitTouch = matchMedia('(orientation: portrait) and (pointer: coarse)')
const invites = new Map<number, string>()

element('seat-total').textContent = String(MAX_PLAYERS)
element('hero-total').textContent = String(heroRoster.length)
element('arena-total').textContent = String(arenas.length)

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

function pulseActionGuide(box: HTMLElement) {
  if (reducedMotion.matches) return
  box.getAnimations().find(animation => animation.id === 'action-guide-pulse')?.cancel()
  box.animate([
    { outlineColor: 'transparent' },
    { outlineColor: 'var(--action-guide-accent, var(--gold))' },
    { outlineColor: 'transparent' },
  ], { id: 'action-guide-pulse', duration: 1200, iterations: 2, easing: 'ease-in-out' })
}

function notify(message: string) {
  dom.notice.textContent = message
  dom.notice.hidden = false
  pulseActionGuide(dom.notice)
  window.clearTimeout(noticeTimer)
  noticeTimer = window.setTimeout(() => { dom.notice.hidden = true }, 3800)
}

function showRoomError(message = '') {
  dom.roomErrorMessage.textContent = harborText(message)
  dom.roomError.hidden = !message
}

function connection(message = '', isOnline = false) {
  if (dom.connection.textContent !== message) dom.connection.textContent = message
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

function validTarget(ids: readonly string[], targetId?: string): boolean {
  return ids.length ? targetId !== undefined && ids.includes(targetId) : targetId === undefined
}

function send(command: Command | LobbyCommand) {
  const state = roomState
  const ws = socket
  if (!state || !ws || !canInteract()) return
  if (state.type === 'Snapshot' && state.phase === 'heroSelect') {
    const selection = state.you.heroSelection
    if (command.type !== 'ChooseHero' || !selection || selection.selectedId || !selection.offers.includes(command.heroId)) return
  } else if (state.type === 'Snapshot') {
    if (state.phase !== 'recruit' || command.type === 'ChooseHero') return
    const choice = state.you.choice
    if (command.type === 'ChooseOption') {
      if (!choice || choice.id !== command.choiceId || !choice.options.some(option => option.id === command.optionId)) return
    } else if (choice) return
    if (command.type === 'UseHeroPower') {
      const power = state.you.heroPower
      if (!power || !canUseHeroPower(state) || !validTarget(power.targetIds, command.targetId)) return
      if (power.maxTargets === 2) {
        if (!command.secondTargetId || command.secondTargetId === command.targetId || !power.targetIds.includes(command.secondTargetId)) return
      } else if (command.secondTargetId !== undefined) return
    }
    if (command.type === 'CastSpell') {
      const spell = state.you.spells?.find(spell => spell.id === command.spellId)
      if (!spell?.canCast || !validTarget(spell.targetIds, command.targetId)) return
    }
    if (command.type === 'BuyBuddy' && !state.you.buddy?.canBuy) return
  }
  const phaseId = state.phaseId
  const commandId = Array.from(crypto.getRandomValues(new Uint8Array(16)), byte => byte.toString(16).padStart(2, '0')).join('')
  const message: CommandMessage = { type: 'Command', commandId, phaseId, command }
  ws.send(JSON.stringify(message))
  pending = { id: commandId, phaseId, accepted: false, command }
  pendingTimer = window.setTimeout(() => {
    clearPending()
    ws.close()
  }, 5000)
  render()
}

async function requestSession(path: string, body: unknown, fallback: string) {
  const response = await fetch(new URL(path, apiOrigin), {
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
  stopBattleSounds()
  clearPending()
  roomState = undefined
  unitStatHistory.clear()
  playerHealth.clear()
  playerMaxHealth.clear()
  heroPreview = undefined
  powerTarget = undefined
  dom.buddyControl.querySelector('details')!.open = false
  clearSelection()
  dom.unitPopover.hidden = true
  unitPopoverObserver.disconnect()
  battlePhase = undefined
  flatBattleBoards = undefined
  delete dom.matchBar.dataset.phase
  replayAvailable = false
  pendingReport = undefined
  afterBattle = undefined
  clearTavernUpgrade()
  clearBattleImpact()
  reorderPlayerRows([])
  seenRecruitEffects = 0
  shopFocus = undefined
  dom.shopDetail.close()
  clearRecruitFeedback()
  invites.clear()
  dom.inviteDialog.close()
  renderChoice(undefined)
  renderReport()
  scene?.dispose()
  scene = undefined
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
  const endpoint = new URL(`/ws/${value.roomId}`, apiOrigin)
  endpoint.protocol = endpoint.protocol === 'https:' ? 'wss:' : 'ws:'
  endpoint.searchParams.set('shopTripleHints', '1')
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
      notify(harborText(message.message))
      if (pending) {
        clearPending()
        render()
      }
      return
    }
    if (message.type === 'Receipt') {
      if (message.commandId === pending?.id) {
        if (message.accepted && !pending.accepted) {
          pending.accepted = true
          const state = gameState()
          const command = pending.command
          if (state?.phase === 'recruit' && state.phaseId === pending.phaseId) {
            if (command.type === 'UseHeroPower') playEffect('power')
            if (command.type === 'CastSpell') playEffect('spell')
          }
          if (command.type !== 'Ready' || (state && ownPlayer(state)?.rank === null)) guide.record(command)
        } else if (!message.accepted) clearPending()
      }
      if (!message.accepted) notify(harborText(message.reason))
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
      if (!portraitTouch.matches) openInvite(message.seat)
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
    if (message.type === 'Snapshot') {
      invites.clear()
      clockOffset = message.serverTime - performance.now()
      const previous = gameState()
      if (previous?.phase === 'combat' && message.phaseId === previous.phaseId + 1 &&
          (message.phase === 'recruit' || message.phase === 'finished')) {
        if (pendingReport) {
          afterBattle = message
          return
        }
        if (previous.battle && battlePhase !== previous.phaseId) {
          pendingReport = battleReport(previous, previous.battle)
          showBattleReport()
        }
      }
    }
    void applyRoomState(message)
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

async function applyRoomState(state: RoomState) {
  const previous = roomState
  afterBattle = undefined
  roomState = state
  if (pending && (pending.accepted || pending.phaseId !== state.phaseId)) clearPending()
  if (state.type === 'Snapshot' && state.phase === 'recruit' && !scene && !sceneUnavailable) {
    void loadArena().catch(() => {})
  }
  if (state.type === 'Snapshot' && state.phase !== 'heroSelect') {
    updateStatHistory(state, previous?.phaseId === state.phaseId ? playerImpact : undefined)
    dom.workspace.hidden = false
    if (state.phase !== 'recruit') {
      dom.stage.hidden = false
      if (!scene && !sceneUnavailable) {
        try {
          const { BattleScene } = await loadArena()
          if (roomState !== state) return
          dom.scene.hidden = false
          scene = new BattleScene(dom.scene, arenaThemes[state.arenaId], () => {}, reducedMotion)
        } catch (error) {
          if (roomState !== state) return
          console.warn('Battle scene unavailable.', error)
          sceneUnavailable = true
        }
      }
    }
    syncArena(state, previous)
  }
  render()
}

function updateStatHistory(state: Snapshot, impact?: PlayerImpact) {
  const current = new Map<string, DisplayUnitStats>()
  const { board, bench, shop } = state.you
  for (const unit of [...board, ...bench, ...shop.map(offer => offer && shopUnit(offer))]) {
    if (unit) current.set(unit.id, trackUnitStats(unit, unitStatHistory.get(unit.id)))
  }
  unitStatHistory = current
  for (const player of state.players) {
    const health = impact?.seat === player.seat ? impact.health : player.health
    playerHealth.set(player.seat, trackStat(health, playerHealth.get(player.seat)))
  }
}

function loadArena() {
  return arenaModule ??= import('./scene')
}

function battleReport(state: Snapshot, battle: BattleView): BattleReport {
  const { seat } = state.you
  const participants = [battle.leftSeat, battle.rightSeat]
  const names = (value: number) => state.players.find(player => player.seat === value)?.name ?? '对手'
  const prefix = `第 ${state.round} 回合 · `
  const played = participants.includes(seat) && battle.ghostSeat !== seat
  const opponent = played ? names(seat === battle.leftSeat ? battle.rightSeat : battle.leftSeat) : undefined
  if (battle.winner === 'draw') return { title: '平局', detail: `${prefix}${names(battle.leftSeat)} 与 ${names(battle.rightSeat)} 战平。`, tone: 'draw', opponent }
  const winner = battle.winner === 'left' ? battle.leftSeat : battle.rightSeat
  const loser = battle.winner === 'left' ? battle.rightSeat : battle.leftSeat
  const outcome = played
    ? (winner === seat ? `你战胜了${names(loser)}` : `${names(winner)}战胜了你`)
    : `${names(winner)}战胜了${names(loser)}`
  const impact = battleImpact(state, battle)
  const damage = loser === battle.ghostSeat ? '' : `，造成 ${battle.playerDamage} 点伤害${impact?.armorLost ? `（护甲抵挡 ${impact.armorLost} 点）` : ''}`
  return {
    title: played ? (winner === seat ? '胜利' : '战败') : '战斗结束',
    detail: `${prefix}${outcome}${damage}。`,
    tone: played ? (winner === seat ? 'win' : 'loss') : 'neutral',
    opponent,
  }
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
  label.textContent = `招募所升至${tiers[tier - 1]}`
  dom.tavernUpgrade.append(label)
  tavernUpgradeTimer = window.setTimeout(clearTavernUpgrade, 1550)
}

function clearBattleImpact() {
  playerImpact = undefined
  dom.battleImpactStatus.replaceChildren()
}

function showBattleImpact(impact: PlayerImpact, animate: boolean) {
  const label = document.createElement('p')
  label.className = animate ? 'battle-impact-announcement' : 'battle-impact-label'
  if (impact.ghost) label.textContent = '幻影消散'
  else {
    const damage = document.createElement('span')
    setStatChange(damage, 'down')
    damage.textContent = impactLoss(impact)
    label.append(`${impact.name}受到伤害　`, damage)
  }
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
    .flatMap(unit => unit ? [[unit.id, designName(unit.unitId)]] as const : []))
  for (const spell of state.you.spells ?? []) names.set(spell.id, spell.name)
  const descriptions = new Set<string>()
  const visible = new Map<string, (HTMLElement | string)[]>()
  let color: string | undefined
  for (const effect of events) {
    const look = effectLook(effect)
    const name = heroDefinition(effect.heroId)?.name ?? (units[effect.unitId] ? designName(effect.unitId) : season3Spells[effect.unitId]?.name ?? names.get(effect.sourceId))
    const label = name ? `${effect.golden ? '金色' : ''}${name} · ${look.label}` : look.label
    const targets = effect.targets.flatMap(target => {
      const targetName = names.get(target.id)
      const gains = effectGains(target)
      return targetName && (gains || effect.outcome === 'summon') ? [`${targetName}${gains ? ` ${gains}` : ''}`] : []
    })
    descriptions.add([label, ...targets].join('，'))
    const onBoard = boardIds.has(effect.sourceId) || effect.targets.some(target => boardIds.has(target.id))
    const offBoardTargets = effect.targets.some(target => names.has(target.id) && !boardIds.has(target.id))
    if (state.phase === 'recruit' || !scene || reducedMotion.matches || !onBoard || offBoardTargets) {
      const gains = new Map(effect.targets.map(target => [effectGains(target), target] as const))
      gains.delete('')
      if (gains.size === 1) {
        const [text, gain] = [...gains][0]
        visible.set(`${label} · ${text}`, [label, ' · ', ...effectGainNodes(gain)])
      } else visible.set(label, [label])
      color ??= look.color
    }
    recruitMarks.set(effect.sourceId, look.color)
    for (const target of effect.targets) recruitMarks.set(target.id, effectTargetLook(effect, target, look).color)
  }
  const status = dom.recruitEffectStatus
  status.toggleAttribute('data-visible', visible.size > 0)
  if (color) status.style.setProperty('--effect-ink', color)
  if (visible.size) {
    status.replaceChildren(...[...visible.values()].slice(0, 2).flatMap((nodes, i) => i ? ['　/　', ...nodes] : nodes))
  } else status.textContent = [...descriptions].join('　/　')
  window.clearTimeout(recruitEffectTimer)
  recruitEffectTimer = window.setTimeout(clearRecruitFeedback, 1450)
}

function syncArena(state: Snapshot, previous?: RoomState) {
  if (previous?.phaseId !== state.phaseId) {
    clearSelection()
    powerTarget = undefined
    shopFocus = undefined
    clearRecruitFeedback()
    clearTavernUpgrade()
    clearBattleImpact()
    flatBattleBoards = undefined
  }
  const figures = heroesOnBoard(state)
  const recruiting = state.phase === 'recruit'
  if (!recruiting) scene?.setHeroes(figures)
  const effects = state.you.effects
  const newEffects = effects && effects.revision > seenRecruitEffects ? effects.events : []
  if (effects) seenRecruitEffects = Math.max(seenRecruitEffects, effects.revision)
  if (state.phase === 'combat' && state.battle) {
    if (battlePhase === state.phaseId) return
    clearSelection()
    battlePhase = state.phaseId
    const battle = state.battle
    const impact = battleImpact(state, battle)
    pendingReport = battleReport(state, battle)
    const reduced = reducedMotion.matches
    const finish = () => {
      if (gameState()?.phaseId !== state.phaseId || !pendingReport) return
      showBattleReport()
      if (afterBattle) void applyRoomState(afterBattle)
      else render()
    }
    const hit = (damage: PlayerImpact, animate: boolean) => {
      if (gameState()?.phaseId !== state.phaseId) return
      if (!damage.ghost) {
        playerImpact = { ...damage, at: performance.now() }
        playerHealth.set(damage.seat, trackStat(damage.health, playerHealth.get(damage.seat)))
      }
      showBattleImpact(damage, animate)
      render()
    }
    const battleStartedAt = state.battleStartedAt ?? state.serverTime
    const enteringFromRecruit = previous?.type === 'Snapshot' && previous.phase === 'recruit' && previous.round === state.round
    const opening = enteringFromRecruit || state.serverTime - battleStartedAt < economy.battleStartDelayMs
    const startDelayMs = opening ? economy.battleStartDelayMs : 0
    const elapsedMs = opening ? 0 : Math.max(0, performance.now() + clockOffset - battleStartedAt - economy.battleStartDelayMs)
    if (elapsedMs < 1050) showRecruitFeedback(state, newEffects)
    if (!scene) {
      flatBattleBoards = resolvedBattleBoards(battle)
      if (impact) hit(impact, false)
      finish()
    } else {
      scene.setSpeed(speed)
      scene.play(battle, state.you.seat, {
        elapsedMs, startDelayMs, windowMs: (state.deadline ?? 0) - battleStartedAt - economy.battleStartDelayMs,
        recruitEffects: effects?.events, impact, reduced, onImpact: hit, unitStats: unitStatHistory,
        onSound: playEffect, onFinish: finish,
      })
      if (reduced) scene.skip()
    }
    return
  }
  showBattleReport()
  if (!recruiting) scene?.setBoard(state.you.board, undefined, undefined, unitStatHistory)
  if (recruiting && previous) {
    for (const effect of newEffects) playEffect(effectSound(effect))
    showRecruitFeedback(state, newEffects)
    showTavernUpgrade(state, previous)
  }
  if (state.phase === 'finished') {
    const rank = ownPlayer(state)?.rank
    renderReport({ title: rank === 1 ? '夺得冠军' : rank ? `第 ${rank} 名` : '本局结束',
      detail: `第 ${state.round} 回合结束。`, tone: rank === 1 ? 'win' : 'neutral' })
  }
}

function renderReport(report?: BattleReport) {
  lastReport = report
  dom.reportPanel.dataset.outcome = report?.tone ?? 'empty'
  dom.reportOutcome.hidden = !report
  dom.reportOutcome.textContent = report?.title ?? ''
  dom.report.textContent = report?.detail ?? initialReport
}

function showBattleReport() {
  if (!pendingReport) return
  replayAvailable = true
  renderReport(pendingReport)
  pendingReport = undefined
}

function canRecruit(): boolean {
  const state = gameState()
  const player = state && ownPlayer(state)
  return canInteract() && state?.phase === 'recruit' && !state.you.choice
    && player?.kind === 'human' && player.rank === null && !player.ready
}

function canUseHeroPower(state: Snapshot): boolean {
  const power = state.you.heroPower
  return !!power?.canUse && !power.passive && canRecruit() && !placement
    && (state.deadline === null || state.deadline > performance.now() + clockOffset)
}

function clearSelection() {
  selection = placement = undefined
  showUnitPopover = false
  clearDrag()
}

function unitButton(row: HTMLElement, id: string) {
  return row.querySelector<HTMLButtonElement>(`[data-recruit-id="${CSS.escape(id)}"]`)
}

function selectionButton({ area, id }: Selection) {
  return unitButton(area === 'bench' ? dom.bench : dom.slots, id)
}

function cancelSelection(restoreFocus = true) {
  const previous = selection
  const offerId = placement?.area === 'shop' ? placement.offerId : undefined
  const spellId = placement?.area === 'spell' ? placement.spellId : undefined
  clearSelection()
  render()
  if (!restoreFocus) return
  if (previous) selectionButton(previous)?.focus({ preventScroll: true })
  if (offerId) dom.shopItems.querySelector<HTMLButtonElement>(`[data-recruit-id="${CSS.escape(offerId)}"] .shop-play:enabled`)
    ?.focus({ preventScroll: true })
  if (spellId) dom.spellHand.querySelector<HTMLButtonElement>(`[data-spell-id="${CSS.escape(spellId)}"]:enabled`)
    ?.focus({ preventScroll: true })
}

function inspectUnit(area: Selection['area'], id: string) {
  if (showUnitPopover && selection?.area === area && selection.id === id) {
    cancelSelection()
    return
  }
  clearSelection()
  powerTarget = undefined
  selection = { area, id }
  showUnitPopover = true
  render()
  if (dom.unitPopover.hidden) return
  dom.unitPopover.querySelector<HTMLButtonElement>('.unit-popover-actions button:not([hidden]):enabled')
    ?.focus({ preventScroll: true })
  if (!dom.unitPopover.contains(document.activeElement)) dom.unitClose.focus({ preventScroll: true })
}

function benchBattlecryTargets(state: Snapshot, unit: UnitView): readonly string[] {
  return state.you.benchPlayTargets?.[unit.id] ?? []
}

function canAttachMagnetic(state: Snapshot, unit: UnitView, target: UnitView | null): boolean {
  if (!target || !unit.keywords.includes('magnetic')) return false
  const isMechaDemon = /^BG25_807t[23]?$/.test(unit.unitId)
  if (!isMechaDemon && !state.you.board.includes(null)) return false
  const host = units[target.unitId]
  return hasRace(host, 'MECHANICAL') || (isMechaDemon && hasRace(host, 'DEMON'))
}

function shopPlay(state: Snapshot, action: ShopPlacement): ShopPlay | undefined {
  if (state.phaseId !== action.phaseId || state.you.shop[action.shopSlot]?.id !== action.offerId) return
  return state.you.shopActions?.[action.offerId]?.play
}

function focusPlayTarget() {
  const target = dom.slots.querySelector<HTMLButtonElement>('.play-target:enabled')
    ?? dom.shopItems.querySelector<HTMLButtonElement>('.shop-target:enabled')
    ?? dom.bench.querySelector<HTMLButtonElement>('.play-target:enabled')
  target?.focus({ preventScroll: true })
  target?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
}

function buyAndPlay(action: ShopPlacement, playSlot: number, options?: { targetId?: string; magnetic?: boolean }) {
  shopFocus = { slot: action.shopSlot, action: 'play' }
  clearSelection()
  send({ type: 'BuyAndPlayUnit', slot: action.shopSlot, offerId: action.offerId, playSlot, ...options })
}

function startShopPlay(shopSlot: number, offerId: string) {
  const state = gameState()
  if (!state || !canRecruit()) return
  const action: ShopPlacement = { area: 'shop', phaseId: state.phaseId, shopSlot, offerId }
  const play = shopPlay(state, action)
  if (!play) return
  powerTarget = undefined
  if (play.kind === 'deploy' && play.targetIds.length === 0) {
    buyAndPlay(action, play.slot)
    return
  }
  clearSelection()
  placement = action
  render()
  focusPlayTarget()
}

function playFromBench(state: Snapshot, unit: UnitView, slot: number) {
  const board = state.you.board
  const occupant = board[slot]
  if (occupant && !canAttachMagnetic(state, unit, occupant)) {
    render()
    notify(dom.placementHint.textContent)
    return
  }
  if (!occupant && benchBattlecryTargets(state, unit).length) {
    placement = { area: 'bench', phaseId: state.phaseId, slot }
    showUnitPopover = false
    render()
    focusPlayTarget()
    return
  }
  clearSelection()
  send({ type: 'PlayUnit', unitId: unit.id, slot, ...(occupant ? { magnetic: true } : {}) })
}

function selectRecruitTarget(id: string) {
  const state = gameState()
  if (!state || !placement || placement.phaseId !== state.phaseId || !canRecruit()) return
  switch (placement.area) {
    case 'spell': {
      const { spellId } = placement
      const spell = state.you.spells?.find(spell => spell.id === spellId)
      if (!spell?.canCast || !spell.targetIds.includes(id)) return
      clearSelection()
      send({ type: 'CastSpell', spellId: spell.id, targetId: id })
      break
    }
    case 'bench': {
      const unit = state.you.bench.find(unit => unit.id === selection?.id)
      const { slot } = placement
      if (!unit || state.you.board[slot] || !benchBattlecryTargets(state, unit).includes(id)) return
      clearSelection()
      send({ type: 'PlayUnit', unitId: unit.id, slot, targetId: id })
      break
    }
    case 'shop': {
      const play = shopPlay(state, placement)
      if (play?.kind === 'deploy' && play.targetIds.includes(id)) {
        buyAndPlay(placement, play.slot, { targetId: id })
      } else if (play?.kind === 'magnetic') {
        const slot = state.you.board.findIndex(unit => unit?.id === id)
        if (play.slots.includes(slot)) buyAndPlay(placement, slot, { magnetic: true })
      }
      break
    }
  }
}

function onSlot(slot: number) {
  const state = gameState()
  if (!state || !canRecruit()) return
  const slotUnit = state.you.board[slot]
  if (placement) {
    if (slotUnit) selectRecruitTarget(slotUnit.id)
    return
  }
  const held = selection?.area === 'bench' ? state.you.bench.find(unit => unit.id === selection?.id) : undefined
  if (held) {
    playFromBench(state, held, slot)
    return
  }
  if (slotUnit) inspectUnit('board', slotUnit.id)
  else if (selection) cancelSelection(false)
}

function setDrag(target: HTMLElement, area: 'bench' | 'board', unit: UnitView | null, enabled: boolean) {
  if (!unit || !enabled) return
  target.classList.add('drag-source')
  target.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0 || !canRecruit() || placement || powerTarget) return
    dragPointer = {
      pointerId: event.pointerId, x: event.clientX, y: event.clientY,
      unit: { area, id: unit.id }, name: unitName(unit),
    }
  })
}

function dragTargets(): number[] {
  const state = gameState()
  if (!selectedDrag || !state || !canRecruit()) return []
  const { board, bench } = state.you
  const { area, id } = selectedDrag
  if (area === 'board') {
    const from = board.findIndex(unit => unit?.id === id)
    return from < 0 ? [] : board.flatMap((_, slot) => slot === from ? [] : [slot])
  }
  const held = bench.find(unit => unit.id === id)
  return held ? board.flatMap((unit, slot) => !unit || canAttachMagnetic(state, held, unit) ? [slot] : []) : []
}

function highlightBoard() {
  const drag = dragTargets()
  for (const [slot, seat] of Array.from(dom.slots.children).entries()) {
    const allowed = drag.includes(slot)
    seat.classList.toggle('drop-target', allowed)
    seat.classList.toggle('drop-hover', allowed && hoveredDropSlot === slot)
  }
}

function clearDrag() {
  const pointerId = dragPointer?.pointerId
  const wasDragging = !!selectedDrag
  dragPointer = selectedDrag = hoveredDropSlot = undefined
  if (pointerId !== undefined && dom.workspace.hasPointerCapture(pointerId)) dom.workspace.releasePointerCapture(pointerId)
  dom.dragLabel.hidden = true
  if (wasDragging) highlightBoard()
}

function dropOn(slot?: number) {
  const state = gameState()
  const drag = selectedDrag
  if (!state || !drag || slot === undefined || !dragTargets().includes(slot)) {
    clearDrag()
    return
  }
  clearSelection()
  if (drag.area === 'board') {
    send({ type: 'MoveUnit', unitId: drag.id, slot })
    return
  }
  const unit = state.you.bench.find(unit => unit.id === drag.id)
  if (!unit) return
  selection = drag
  playFromBench(state, unit, slot)
}

function definitionStats(unit: UnitDefinition, layout: StatLayout = 'compact') {
  return createUnitStatBadges({ attack: { value: unit.attack }, health: { value: unit.health } }, layout).element
}

function unitStats(unit: UnitView, layout: StatLayout = 'compact', animate = true) {
  const tracked = animate ? unitStatHistory.get(unit.id) : undefined
  return createUnitStatBadges(initialUnitStats(unit, tracked), layout).element
}

function unitMeta(unit: UnitDefinition, tier = unit.tier): string {
  return [unitRaceLabel(unit), tiers[tier - 1], unit.buddy && '伙伴'].filter(Boolean).join(' · ')
}

function unitLabel(name: string, meta: string) {
  const label = document.createElement('span')
  label.className = 'recruit-unit-label'
  const title = document.createElement('span')
  title.className = 'recruit-unit-name'
  title.textContent = name
  label.append(title)
  if (meta) {
    const details = document.createElement('small')
    details.className = 'recruit-unit-meta'
    details.textContent = meta
    label.append(details)
  }
  return label
}

function unitDetails(unit: UnitView): string[] {
  const keywords = unit.keywords.map(keyword => keywordNames[keyword]).join('、')
  const deathrattles = unit.deathrattles?.map(unitName).join('、')
  return [...new Set([...unitCardText(unit), keywords, deathrattles ? `亡语来源 · ${deathrattles}` : ''].filter(Boolean))]
}

function renderActiveRaces(list: HTMLElement, races: readonly MinionRace[]) {
  const key = races.join('/')
  if (list.dataset.races === key) return
  list.dataset.races = key
  list.replaceChildren(...races.map(race => {
    const item = document.createElement('li')
    item.dataset.race = race
    const button = document.createElement('button')
    button.type = 'button'
    button.textContent = raceNames[race]
    button.setAttribute('aria-label', `查看${raceNames[race]}图鉴`)
    button.setAttribute('aria-haspopup', 'dialog')
    button.setAttribute('aria-controls', dom.helpDialog.id)
    button.addEventListener('click', () => guide.open(race))
    item.append(button)
    return item
  }))
}

function renderArmor(element: HTMLElement, armor?: number, loss = 0) {
  element.hidden = !armor && !loss
  if (element.hidden) return
  const number = element.lastChild ?? document.createTextNode('')
  if (!number.parentNode) element.append(icon('shield'), number)
  number.textContent = String(armor ?? 0)
  element.setAttribute('role', 'group')
  element.setAttribute('aria-label', `${armor ?? 0} 护甲`)
  setStatChange(element, loss ? 'down' : undefined)
}

function makeLobbySeat(seat: number) {
  const template = element<HTMLTemplateElement>('lobby-seat-template')
  const row = template.content.firstElementChild!.cloneNode(true) as HTMLLIElement
  const name = seat === HOST_SEAT ? '房主' : `${seat + 1} 号席位`
  const insignia = row.querySelector('.lobby-insignia')!
  insignia.classList.add(`seat-${seat}`)
  insignia.textContent = String(seat + 1).padStart(2, '0')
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
  invite.setAttribute('aria-haspopup', 'dialog')
  invite.setAttribute('aria-controls', dom.inviteDialog.id)
  invite.addEventListener('click', () => {
    if (invites.has(seat)) openInvite(seat)
    else send({ type: 'CreateInvite', seat })
  })
  return {
    row, invite, kinds,
    status: row.querySelector<HTMLElement>('.lobby-seat-status')!,
    own: row.querySelector<HTMLElement>('.own-seat')!,
    controls: row.querySelector<HTMLElement>('.lobby-seat-controls')!,
  }
}

const lobbySeats = Array.from({ length: MAX_PLAYERS }, (_, seat) => makeLobbySeat(seat))
dom.lobbySeats.append(...lobbySeats.map(seat => seat.row))

function openInvite(seat: number) {
  const link = invites.get(seat)
  if (!link) return
  inviteSeat = seat
  dom.inviteTitle.textContent = `${seat + 1} 号席位邀请`
  dom.inviteLink.value = link
  dom.inviteFeedback.textContent = ''
  dom.renewInvite.disabled = !canInteract()
  if (!dom.inviteDialog.open) dom.inviteDialog.showModal()
}

dom.inviteLink.addEventListener('click', () => dom.inviteLink.select())
dom.inviteDialog.addEventListener('close', () => {
  if (inviteSeat === undefined || portraitTouch.matches || dom.lobby.hidden || document.activeElement !== document.body) return
  lobbySeats[inviteSeat].invite.focus({ preventScroll: true })
})
dom.renewInvite.addEventListener('click', () => {
  if (inviteSeat !== undefined) send({ type: 'CreateInvite', seat: inviteSeat })
})
dom.copyInvite.addEventListener('click', async () => {
  const link = dom.inviteLink.value
  const stillOpen = () => dom.inviteDialog.open && dom.inviteLink.value === link
  try {
    await navigator.clipboard.writeText(link)
    if (stillOpen()) dom.inviteFeedback.textContent = '链接已复制。'
  } catch {
    if (!stillOpen()) return
    dom.inviteLink.focus()
    dom.inviteLink.select()
    dom.inviteFeedback.textContent = '链接已选中，请用系统菜单或键盘快捷键复制。'
  }
})

function renderLobby(state: LobbySnapshot) {
  const host = state.you.seat === HOST_SEAT
  const canManage = host && canInteract()
  const waiting = state.players.filter(player => player.kind === 'human' && !player.joined).length
  dom.lobbyTitle.textContent = '对局大厅'
  dom.lobbyCount.textContent = `${state.players.length - waiting} / ${MAX_PLAYERS} 就绪`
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
    seat.row.classList.toggle('awaiting', canInvite || (player.kind === 'human' && !player.joined))
    seat.own.hidden = !own
    seat.status.textContent = player.kind === 'ai' ? 'AI' : player.joined ? '已入座' : '等待入座'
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
    seat.invite.disabled = !canManage && !link
    seat.invite.textContent = '邀请'
    seat.invite.setAttribute('aria-label', `${player.seat + 1} 号席位 · ${link ? '查看邀请' : '生成邀请'}`)
  }
  if (dom.inviteDialog.open) {
    if (inviteSeat === undefined || !invites.has(inviteSeat)) dom.inviteDialog.close()
    else dom.renewInvite.disabled = !canManage
  }
}

function makePlayerRow(seat: number) {
  const row = document.createElement('li')
  row.className = 'player'
  const insignia = document.createElement('span')
  insignia.className = `insignia seat-${seat}`
  insignia.setAttribute('aria-hidden', 'true')
  const portrait = document.createElement('span')
  portrait.className = 'hero-portrait'
  insignia.append(portrait)
  const info = document.createElement('div')
  const name = document.createElement('strong')
  const position = document.createElement('span')
  position.className = 'player-position'
  const nameText = document.createTextNode('')
  const ownLabel = document.createElement('span')
  ownLabel.className = 'player-you'
  ownLabel.textContent = ' · 你'
  name.append(position, nameText, ownLabel)
  const tier = document.createElement('small')
  info.append(name, tier)
  const vital = document.createElement('span')
  vital.className = 'player-vitals'
  const health = document.createElement('span')
  health.className = 'player-health'
  health.setAttribute('role', 'group')
  const life = document.createElement('span')
  life.className = 'player-life'
  life.setAttribute('aria-hidden', 'true')
  const healthNumber = createStatNumber()
  const damage = document.createElement('span')
  damage.className = 'player-damage'
  damage.setAttribute('aria-hidden', 'true')
  damage.hidden = true
  health.append(icon('heart'), healthNumber, damage)
  const vitals = document.createElement('span')
  vitals.className = 'player-vital-values'
  const armor = document.createElement('span')
  armor.className = 'hero-armor'
  vitals.append(health, armor)
  vital.append(vitals, life)
  row.append(insignia, info, vital)
  return { row, portrait, position, nameText, ownLabel, tier, health, healthNumber, armor, life, damage, hit: undefined as typeof playerImpact }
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
    return { player, impact, armor: impact?.armor ?? player.armor, health: playerHealth.get(player.seat) ?? { value: player.health } }
  }).sort((a, b) => Number(b.health.value > 0) - Number(a.health.value > 0)
    || b.health.value + (b.armor ?? 0) - a.health.value - (a.armor ?? 0)
    || (a.player.rank ?? 0) - (b.player.rank ?? 0) || a.player.seat - b.player.seat)

  const rows = standings.map(({ player, impact, health, armor }, index) => {
    const seat = playerRows[player.seat]
    const own = player.seat === you.seat
    const recruiting = phase === 'recruit' && player.kind === 'human'
    seat.row.classList.toggle('you', own)
    seat.row.classList.toggle('eliminated', health.value === 0)
    seat.position.hidden = phase !== 'recruit'
    seat.position.textContent = `${player.rank ?? index + 1}.`
    if (own) {
      dom.recruitRank.textContent = String(player.rank ?? index + 1)
      dom.recruitVitals.textContent = `${health.value} 生命${armor ? ` · ${armor} 护甲` : ''}`
    }
    seat.nameText.data = player.seat === HOST_SEAT ? '房主' : player.name
    seat.ownLabel.hidden = !own
    const status = recruiting ? (player.ready ? '已准备' : '招募中') : player.kind === 'ai' ? 'AI' : '真人'
    const hero = heroDefinition(player.heroId)
    const standing = player.rank ? `第 ${player.rank} 名` : `${tiers[player.tier - 1]} · ${status}`
    const label = hero ? `${hero.name} · ${standing}` : standing
    seat.tier.textContent = label
    seat.tier.title = label
    seat.tier.classList.toggle('player-ready', player.rank === null && recruiting && player.ready)
    setHeroPortrait(seat.portrait, hero?.id)
    if (!hero) seat.portrait.textContent = String(player.seat + 1)
    else seat.portrait.textContent = ''
    renderStatNumber(seat.healthNumber, health)
    seat.health.setAttribute('aria-label', `${health.value} 生命`)
    renderArmor(seat.armor, armor, impact?.armorLost)
    const maxHealth = Math.max(playerMaxHealth.get(player.seat) ?? economy.startingHealth, health.value)
    playerMaxHealth.set(player.seat, maxHealth)
    seat.life.style.setProperty('--life', `${100 * health.value / maxHealth}%`)
    seat.row.toggleAttribute('data-critical', health.value > 0 && health.value <= maxHealth / 3)
    setStatChange(seat.health, health.change)

    const hit = impact && now - impact.at < 1100 ? impact : undefined
    if (seat.hit !== hit) {
      seat.hit = hit
      seat.row.classList.toggle('player-hit', !!hit)
      seat.damage.hidden = !hit
      if (hit) {
        seat.row.style.setProperty('--hit-age', `${hit.at - now}ms`)
        seat.damage.textContent = impactLoss(hit)
      }
    }
    return seat.row
  })
  reorderPlayerRows(rows)
  dom.alive.textContent = `${standings.filter(({ health }) => health.value > 0).length} 人存活`
}

function renderRecruitSummary(recruiting: boolean) {
  dom.recruitSummary.hidden = !recruiting
  if (!recruiting) return
  const report = lastReport?.opponent ? lastReport : undefined
  dom.recruitLastBattle.dataset.outcome = report?.tone ?? 'empty'
  dom.recruitLastOutcome.textContent = report?.title ?? '暂无战报'
  dom.recruitLastOpponent.hidden = !report
  dom.recruitLastOpponent.textContent = report?.opponent ?? ''
}

function renderSlots(board: Snapshot['you']['board'], enabled: boolean, held: UnitView | undefined, targets: ReadonlySet<string>,
  destination: number | undefined, magnetic: boolean) {
  const recruiting = gameState()?.phase === 'recruit'
  dom.slots.hidden = !!scene && !recruiting
  if (dom.slots.hidden) {
    dom.slots.replaceChildren()
    return
  }
  const focusedSlot = Array.from(dom.slots.children).findIndex(child => child === document.activeElement)
  dom.slots.replaceChildren(...board.map((unit, slot) => {
    const button = document.createElement('button')
    button.type = 'button'
    button.className = 'slot board-seat'
    button.dataset.boardSlot = String(slot)
    const target = !!unit && targets.has(unit.id)
    const position = `${slot + 1} 号位`
    button.disabled = !enabled || (placement ? !target : !!held && !!unit && !target)
    button.classList.toggle('occupied', !!unit)
    button.classList.toggle('golden', unit?.golden === true)
    button.classList.toggle('placement-open', enabled && !!held && !placement && !unit)
    button.classList.toggle('placement-chosen', destination === slot)
    button.classList.toggle('play-target', enabled && target)
    if (unit) {
      button.dataset.recruitId = unit.id
      if (!placement && !held) {
        const selected = selection?.area === 'board' && selection.id === unit.id
        button.setAttribute('aria-controls', dom.unitPopover.id)
        button.setAttribute('aria-haspopup', 'dialog')
        button.setAttribute('aria-expanded', String(showUnitPopover && selected))
        button.setAttribute('aria-pressed', String(selected))
      }
      if (placement && target) button.setAttribute('aria-describedby', dom.placementHint.id)
      const action = target ? (magnetic ? ' · 磁力合体' : placement?.area === 'spell' ? ' · 选为法术目标' : ' · 选为战吼目标') : ''
      const name = unitName(unit)
      const definition = units[unit.unitId]
      const meta = recruiting ? unitMeta(definition, unitTier(unit)) : ''
      const passives = unitPassives(unit, !recruiting)
      const summary = passiveSummary(passives)
      button.title = [name, meta, summary, ...unitCardText(unit)].filter(Boolean).join('\n')
      button.setAttribute('aria-label', [`${position} · ${name}${action}`, meta, `${unit.attack} 攻击`, `${unit.health} 生命`, summary].filter(Boolean).join(' · '))
      setUnitRace(button, definition)
      if (recruiting || !scene) button.append(unitModel(unit))
      button.append(unitLabel(name, meta), passiveBadges(passives, true, recruiting ? undefined : combatPassiveStyles), unitStats(unit, 'compact', recruiting))
    } else {
      const label = document.createElement('span')
      label.className = 'slot-position'
      label.textContent = position
      button.setAttribute('aria-label', `${position} · ${destination === slot ? '已选上场站位' : '空席位'}`)
      button.append(icon('plus'), label)
    }
    button.addEventListener('click', () => onSlot(slot))
    setDrag(button, 'board', unit, !button.disabled && !held && !placement)
    return button
  }))
  const focused = dom.slots.children[focusedSlot] as HTMLButtonElement | undefined
  if (focused && !focused.disabled) focused.focus({ preventScroll: true })
}

function renderPlacement(state: Snapshot, held: UnitView | undefined, board: Snapshot['you']['board'],
  targets: ReadonlySet<string>, shopChoice: ShopPlay | undefined, spell?: HeldSpell) {
  const wasHidden = dom.placement.hidden
  dom.placement.hidden = (!placement && !held) || showUnitPopover
  dom.placement.toggleAttribute('data-targeting', !!placement)
  let hint = ''
  if (placement?.area === 'shop' && shopChoice) {
    const offer = state.you.shop[placement.shopSlot]!
    const name = unitName(shopUnit(offer))
    hint = shopChoice.kind === 'magnetic' ? `为「${name}」选择高亮的队员，选定后招募并合体。`
      : `为「${name}」选择高亮的战吼目标，选定后招募并上场。`
  } else if (placement?.area === 'spell' && spell) {
    hint = `为「${harborText(spell.name)}」选择高亮的法术目标。`
  } else if (held) {
    const space = board.includes(null)
    if (placement?.area === 'bench') hint = `「${unitName(held)}」将上场到 ${placement.slot + 1} 号位，请选择高亮的战吼目标。`
    else if (targets.size && space) hint = '选择空席位上场，或选择高亮的队员进行磁力合体。'
    else if (targets.size) hint = '选择高亮的队员进行磁力合体。'
    else if (space) hint = benchBattlecryTargets(state, held).length ? '先选择空席位，再选择战吼目标。' : '选择空席位上场。'
    else hint = '阵容已满，请先腾出一个席位。'
  }
  const hintChanged = dom.placementHint.textContent !== hint
  if (hintChanged) dom.placementHint.textContent = hint
  if (!dom.placement.hidden && hint && (wasHidden || hintChanged)) pulseActionGuide(dom.placement)
}

function appendUnitCard(card: HTMLButtonElement, unit: UnitDefinition) {
  card.className = 'offer'
  setUnitRace(card, unit)
  const rule = cardDesign(unit.id)?.normal.rules ?? harborText(unit.text)
  const passives = unitPassives({ unitId: unit.id, keywords: unitKeywords(unit) })
  const summary = passiveSummary(passives)
  const cover = unitCover({ unitId: unit.id }, definitionStats(unit, 'cover'))
  card.title = [summary, rule].filter(Boolean).join('\n')
  const role = document.createElement('small')
  role.textContent = unitMeta(unit)
  const name = document.createElement('strong')
  name.textContent = designName(unit.id)
  card.setAttribute('aria-label', [name.textContent, `${unit.attack} 攻击`, `${unit.health} 生命`, summary, rule].filter(Boolean).join(' · '))
  card.append(cover, name, role, passiveBadges(passives))
  if (rule) {
    const description = document.createElement('span')
    description.className = 'offer-effect'
    description.textContent = rule
    card.append(description)
  }
}

function shopUnit(offer: ShopOffer): UnitView {
  const unit = units[offer.unitId]
  const golden = offer.golden ?? false
  const { attack, health } = baseUnitStats(unit, golden)
  return {
    id: offer.id, unitId: offer.unitId, golden,
    keywords: offer.keywords ?? [...unitKeywords(unit, golden)],
    attack: attack + (offer.attackBonus ?? 0), health: health + (offer.healthBonus ?? 0),
  }
}

function restoreUnitFocus(row: HTMLElement, focusedId?: string) {
  if (focusedId) unitButton(row, focusedId)?.focus({ preventScroll: true })
}

function unitModel(unit: Pick<UnitView, 'unitId'>) {
  const model = document.createElement('span')
  setUnitArt(model, unit.unitId)
  model.setAttribute('aria-hidden', 'true')
  return model
}

function unitCover(unit: Pick<UnitView, 'unitId'>, badges: HTMLElement) {
  const cover = document.createElement('span')
  cover.className = 'unit-cover'
  const model = unitModel(unit)
  cover.classList.toggle('card-stat-cover', model.hasAttribute('data-model'))
  cover.append(model, badges)
  return cover
}

function setUnitArt(element: HTMLElement, id: string) {
  element.classList.add('unit-model')
  const portrait = unitPortrait(id)
  element.toggleAttribute('data-model', !!portrait)
  if (portrait) element.style.setProperty('--unit-portrait', `url("${portrait}")`)
  else element.style.removeProperty('--unit-portrait')
}

function makeBenchSlot(unit: UnitView, target: boolean | undefined, recruiting: boolean) {
  const button = document.createElement('button')
  button.type = 'button'
  button.className = 'recruit-unit'
  button.classList.toggle('golden', unit.golden)
  const definition = units[unit.unitId]
  setUnitRace(button, definition)
  button.dataset.recruitId = unit.id
  const selected = selection?.area === 'bench' && selection.id === unit.id
  button.classList.toggle('selected', selected)
  if (target === undefined) {
    button.setAttribute('aria-controls', dom.unitPopover.id)
    button.setAttribute('aria-haspopup', 'dialog')
    button.setAttribute('aria-expanded', String(selected && showUnitPopover))
  } else {
    button.disabled = !target
    button.classList.toggle('play-target', target)
    if (target) button.setAttribute('aria-describedby', dom.placementHint.id)
  }
  const name = unitName(unit)
  const meta = recruiting ? unitMeta(definition, unitTier(unit)) : ''
  const passives = unitPassives(unit)
  const summary = passiveSummary(passives)
  button.title = [name, meta, summary, ...unitCardText(unit)].filter(Boolean).join('\n')
  button.setAttribute('aria-label', [name, meta, `${unit.attack} 攻击`, `${unit.health} 生命`, summary].filter(Boolean).join(' · '))
  button.append(unitModel(unit), unitLabel(name, meta), passiveBadges(passives, true), unitStats(unit))
  button.addEventListener('click', () => placement ? selectRecruitTarget(unit.id) : inspectUnit('bench', unit.id))
  return button
}

function renderShopDetail(unit: UnitView, meta: string, rules: string) {
  dom.shopDetailTitle.textContent = unitName(unit)
  dom.shopDetailArt.replaceChildren(unitCover(unit, unitStats(unit, 'cover')))
  const summary = document.createElement('p')
  summary.className = 'shop-detail-meta'
  summary.textContent = meta
  const text = document.createElement('p')
  text.className = 'shop-detail-rules'
  text.textContent = rules || '无额外效果'
  dom.shopDetailCopy.replaceChildren(summary, passiveBadges(unitPassives(unit)), text)
}

dom.shopDetail.addEventListener('close', () => {
  if (dom.shopDetail.open) return
  const id = inspectedOffer
  inspectedOffer = undefined
  if (id && landscapeRecruit.matches && document.activeElement === document.body) {
    dom.shopItems.querySelector<HTMLButtonElement>(`[data-recruit-id="${CSS.escape(id)}"] .shop-inspect`)?.focus({ preventScroll: true })
  }
})

function makeShopCard(offer: ShopOffer, slot: number, state: Snapshot, enabled: boolean, target: boolean) {
  const unit = shopUnit(offer)
  const availability = state.you.shopActions?.[offer.id]
  const card = document.createElement('article')
  const definition = units[unit.unitId]
  card.className = 'shop-card'
  card.dataset.shopSlot = String(slot)
  card.dataset.recruitId = offer.id
  setUnitRace(card, definition)
  card.classList.toggle('golden', unit.golden)
  card.toggleAttribute('data-frozen', offer.frozen === true)
  card.classList.toggle('selected', placement?.area === 'shop' && placement.offerId === offer.id)
  const identity = document.createElement('div')
  identity.className = 'shop-card-identity'
  const name = document.createElement('h3')
  name.textContent = unitName(unit)
  name.title = name.textContent
  const passives = unitPassives(unit)
  const badges = passiveBadges(passives)
  if (passives.length) badges.id = `shop-passives-${offer.id}`
  const meta = document.createElement('p')
  meta.className = 'shop-card-meta'
  meta.textContent = [unitMeta(definition), offer.ticket && '暗月奖券'].filter(Boolean).join(' · ')
  identity.append(name, badges, meta)
  const cover = unitCover(unit, unitStats(unit, 'cover'))
  const details = document.createElement('p')
  details.className = 'shop-card-details'
  details.setAttribute('aria-labelledby', `shop-name-${offer.id}`)
  name.id = `shop-name-${offer.id}`
  details.textContent = unitDetails(unit).join('\n')

  const actions = document.createElement('div')
  actions.className = 'shop-card-actions'
  const inspect = document.createElement('button')
  inspect.type = 'button'
  inspect.className = 'shop-inspect'
  inspect.setAttribute('aria-label', `查看${name.textContent}的队员详情`)
  inspect.setAttribute('aria-controls', dom.shopDetail.id)
  inspect.setAttribute('aria-haspopup', 'dialog')
  inspect.append(icon('help'))
  inspect.addEventListener('click', () => {
    inspectedOffer = offer.id
    renderShopDetail(unit, meta.textContent, details.textContent)
    dom.shopDetail.showModal()
  })
  card.append(cover, identity, details, inspect, actions)
  const descriptions = [badges.id]
  if (availability?.completesTriple) {
    card.setAttribute('data-completes-triple', '')
    const mark = document.createElement('span')
    mark.id = `shop-triple-${offer.id}`
    mark.className = 'shop-triple'
    mark.append(icon('spark'), '可三连')
    card.append(mark)
    descriptions.push(mark.id)
    inspect.setAttribute('aria-describedby', mark.id)
  }
  if (dom.shopDetail.open && inspectedOffer === offer.id) renderShopDetail(unit, meta.textContent, details.textContent)
  if (placement) {
    if (target) {
      const choose = document.createElement('button')
      choose.type = 'button'
      choose.className = 'quiet shop-target'
      choose.textContent = '选为目标'
      choose.setAttribute('aria-label', `选为目标 · ${unitName(unit)}`)
      choose.setAttribute('aria-describedby', [dom.placementHint.id, ...descriptions].filter(Boolean).join(' '))
      choose.addEventListener('click', () => selectRecruitTarget(offer.id))
      actions.append(choose)
      card.classList.add('targetable')
    }
    return card
  }

  const price = offer.cost ?? economy.buy
  const healthCost = offer.costType === 'health'
  const currency = healthCost ? '生命' : '金币'
  const player = ownPlayer(state)
  const affordable = healthCost ? !!player && player.health + (player.armor ?? 0) > price : state.you.gold >= price
  const canBuy = availability?.canBuy ?? affordable
  const cannotAfford = healthCost ? '生命不足' : '金币不足'
  const buy = document.createElement('button')
  buy.type = 'button'
  buy.className = 'quiet shop-buy'
  const cost = document.createElement('span')
  cost.className = 'shop-price'
  cost.dataset.costType = offer.costType ?? 'gold'
  cost.textContent = healthCost ? `${price} 生命` : String(price)
  buy.append('招募', cost)
  buy.setAttribute('aria-label', `招募${name.textContent} · ${price} ${currency}`)
  buy.disabled = !enabled || !canBuy
  if (enabled && buy.disabled) buy.title = affordable ? '当前无法招募' : cannotAfford
  buy.addEventListener('click', () => {
    if (document.activeElement === buy) shopFocus = { slot, action: 'buy' }
    clearSelection()
    send({ type: 'BuyUnit', slot, offerId: offer.id })
  })

  const play = document.createElement('button')
  play.type = 'button'
  play.className = 'primary shop-play'
  const playLabel = document.createElement('span')
  playLabel.className = 'shop-play-label'
  playLabel.textContent = '招募并上场'
  const shortLabel = document.createElement('span')
  shortLabel.className = 'shop-play-short'
  shortLabel.textContent = '招募上场'
  play.append(playLabel, shortLabel, icon('arrow'))
  play.setAttribute('aria-label', `招募并上场 · ${name.textContent} · ${price} ${currency}`)
  const description = descriptions.filter(Boolean).join(' ')
  if (description) {
    buy.setAttribute('aria-describedby', description)
    play.setAttribute('aria-describedby', description)
  }
  play.disabled = !enabled || !availability?.play
  if (enabled && play.disabled) play.title = affordable ? '当前无法招募并上场' : cannotAfford
  play.addEventListener('click', () => startShopPlay(slot, offer.id))
  actions.append(buy, play)
  return card
}

function renderShop(state: Snapshot, enabled: boolean, targets: ReadonlySet<string>) {
  dom.shop.hidden = !hasRecruitShop(state)
  if (dom.shop.hidden) {
    dom.shopDetail.close()
    dom.shopItems.replaceChildren()
    return
  }
  const { frozen, gold, shop, upgradeCost, refreshCost = economy.reroll } = state.you
  if (dom.shopDetail.open && (!landscapeRecruit.matches || !shop.some(offer => offer?.id === inspectedOffer))) dom.shopDetail.close()
  dom.tier.textContent = tiers[(ownPlayer(state)?.tier ?? 1) - 1]
  dom.gold.textContent = String(gold)
  dom.upgradeLabel.textContent = upgradeCost === null ? '已满阶' : '升阶'
  dom.upgradeCost.textContent = upgradeCost === null ? '' : String(upgradeCost)
  dom.upgradeCost.hidden = upgradeCost === null
  dom.upgrade.setAttribute('aria-label', upgradeCost === null ? '招募所已满阶' : `升阶 · ${upgradeCost} 金币`)
  dom.upgrade.disabled = !enabled || !!placement || upgradeCost === null || gold < upgradeCost
  dom.rerollCost.textContent = String(refreshCost)
  dom.reroll.setAttribute('aria-label', `刷新 · ${refreshCost} 金币`)
  dom.reroll.disabled = !enabled || !!placement || gold < refreshCost
  dom.freeze.disabled = !enabled || !!placement
  dom.freezeLabel.textContent = frozen ? '解冻' : '冻结'
  dom.freeze.setAttribute('aria-pressed', String(frozen))
  dom.shop.toggleAttribute('data-frozen', frozen)
  const hint = shop.every(offer => !offer) ? '当前没有可招募的队员'
    : shop.every(offer => !offer || (offer.costType !== 'health' && gold < (offer.cost ?? economy.buy))) ? '金币不足' : ''
  if (dom.shopHint.textContent !== hint) dom.shopHint.textContent = hint
  dom.shopHint.hidden = !hint

  const focused = document.activeElement
  const focusedId = focused?.closest<HTMLElement>('.shop-card')?.dataset.recruitId
  const focusSelector = focused?.matches('.shop-inspect') && landscapeRecruit.matches ? '.shop-inspect'
    : focused?.matches('.shop-target') ? '.shop-target:enabled'
      : focused?.matches('.shop-play') ? '.shop-play:enabled' : '.shop-buy:enabled'
  dom.shopItems.style.setProperty('--offers', String(shop.length))
  dom.shopItems.replaceChildren(...shop.map((offer, slot) => {
    if (offer) return makeShopCard(offer, slot, state, enabled, targets.has(offer.id))
    const seat = document.createElement('div')
    seat.className = 'shop-card shop-empty'
    const label = document.createElement('span')
    label.textContent = '已招募'
    seat.append(icon('shop'), label)
    return seat
  }))
  if (focusedId) {
    const id = CSS.escape(focusedId)
    dom.shopItems.querySelector<HTMLElement>(`[data-recruit-id="${id}"] ${focusSelector}`)?.focus({ preventScroll: true })
  }
  if (shopFocus && !pending) {
    const { slot, action } = shopFocus
    shopFocus = undefined
    if (document.activeElement === document.body) {
      const selector = `.shop-${action}:enabled`
      const next = dom.shopItems.querySelector<HTMLButtonElement>(`[data-shop-slot="${slot}"] ${selector}`)
        ?? dom.shopItems.querySelector<HTMLButtonElement>(selector)
        ?? dom.ready
      if (!next.disabled && !next.hidden) next.focus({ preventScroll: true })
    }
  }
}

function renderEnemySlots(board?: Snapshot['you']['board']) {
  dom.enemySlots.hidden = !board
  dom.enemySlots.replaceChildren(...(board ?? []).map(unit => {
    const slot = document.createElement('li')
    slot.className = 'slot'
    slot.classList.toggle('occupied', !!unit)
    slot.classList.toggle('golden', unit?.golden === true)
    if (unit) {
      setUnitRace(slot, units[unit.unitId])
      const name = document.createElement('span')
      name.className = 'recruit-unit-name'
      name.textContent = unitName(unit)
      const passives = unitPassives(unit, true)
      slot.title = [name.textContent, passiveSummary(passives), ...unitDetails(unit)].filter(Boolean).join('\n')
      slot.append(unitModel(unit), name, passiveBadges(passives, true, combatPassiveStyles), unitStats(unit, 'compact', false))
    }
    return slot
  }))
}

dom.choice.addEventListener('cancel', event => event.preventDefault())

function renderChoice(choice: Snapshot['you']['choice']) {
  if (!choice) {
    if (dom.choice.dataset.choiceId) {
      dom.choice.close()
      delete dom.choice.dataset.choiceId
      dom.choiceOptions.replaceChildren()
      dom.choice.after(dom.notice)
      if (gameState()?.phase === 'recruit' && document.activeElement === document.body) dom.shopTitle.focus({ preventScroll: true })
    }
    return
  }

  const isNew = dom.choice.dataset.choiceId !== choice.id
  if (isNew) {
    dom.choice.dataset.choiceId = choice.id
    dom.choiceTitle.textContent = harborText(choice.title ?? (choice.kind === 'discover' ? '发现一名队员' : '选择一项'))
    const choosingPower = choice.title === '选择英雄技能' || choice.title === '发现英雄技能'
    dom.choiceOptions.replaceChildren(...choice.options.map(option => {
      const button = document.createElement('button')
      button.type = 'button'
      if ('unitId' in option) {
        const unit = units[option.unitId]
        appendUnitCard(button, unit)
      } else {
        button.className = 'quiet choice-option'
        const hero = choosingPower ? heroDefinition(option.id) : undefined
        if (hero) {
          button.classList.add('hero-power-option')
          const copy = document.createElement('span')
          const name = document.createElement('strong')
          const description = document.createElement('span')
          name.textContent = heroPowerLabel(hero)
          description.textContent = hero.description
          copy.append(name, description)
          button.append(heroPowerIcon(hero.powerId, hero.kind === 'passive'), copy)
        } else button.textContent = harborText(option.label)
      }
      button.addEventListener('click', () => send({ type: 'ChooseOption', choiceId: choice.id, optionId: option.id }))
      return button
    }))
  }
  const buttons = dom.choiceOptions.querySelectorAll<HTMLButtonElement>('button')
  const restoreFocus = !dom.choiceOptions.contains(document.activeElement) && !dom.helpDialog.open
  const enabled = canInteract()
  buttons.forEach(button => { button.disabled = !enabled })
  if (portraitTouch.matches) return
  const opening = !dom.choice.open
  if (opening) {
    dom.choiceOptions.before(dom.notice)
    dom.choice.showModal()
  }
  if (enabled && (opening || restoreFocus)) buttons[0]?.focus({ preventScroll: true })
  else if (!enabled && (isNew || opening || document.activeElement === document.body)) dom.choiceTitle.focus({ preventScroll: true })
}

function renderBench(state: Snapshot, enabled: boolean, targets: ReadonlySet<string>) {
  const { bench, spells } = state.you
  const spellCount = spells?.length ?? 0
  const count = bench.length + spellCount
  dom.benchCount.textContent = `${count} / ${HAND_SIZE}`
  dom.benchCount.setAttribute('aria-label', `手牌 ${count} / ${HAND_SIZE}`)
  dom.benchHint.textContent = count === HAND_SIZE ? '手牌已满'
    : enabled && bench.length ? '拖动或点选队员上阵' : ''
  const focusedId = (document.activeElement as HTMLElement | null)?.dataset.recruitId
  const minionSlots = Math.max(bench.length, HAND_SIZE - spellCount)
  dom.bench.replaceChildren(...Array.from({ length: minionSlots }, (_, index) => {
    const unit = bench[index]
    if (!unit) {
      const empty = document.createElement('span')
      empty.className = 'recruit-unit empty-recruit-unit'
      empty.setAttribute('aria-hidden', 'true')
      empty.append(icon('plus'))
      return empty
    }
    const button = makeBenchSlot(unit, placement ? targets.has(unit.id) : undefined, state.phase === 'recruit')
    setDrag(button, 'bench', unit, enabled && !placement)
    return button
  }))
  restoreUnitFocus(dom.bench, focusedId)
}

function startSpell(spell: HeldSpell) {
  const state = gameState()
  if (!state || !canRecruit() || !spell.canCast) return
  const alreadySelected = placement?.area === 'spell' && placement.spellId === spell.id
  clearSelection()
  powerTarget = undefined
  if (!alreadySelected && !spell.targetIds.length) {
    send({ type: 'CastSpell', spellId: spell.id })
    return
  }
  if (!alreadySelected) placement = { area: 'spell', phaseId: state.phaseId, spellId: spell.id }
  render()
  if (!alreadySelected) focusPlayTarget()
}

function renderSpells(spells: readonly HeldSpell[], enabled: boolean, recruiting: boolean) {
  dom.spellHand.hidden = spells.length === 0
  const focused = (document.activeElement as HTMLElement | null)?.dataset.spellId
  dom.spellHand.replaceChildren(...spells.map(spell => {
    const button = document.createElement('button')
    button.type = 'button'
    button.className = 'quiet spell-card'
    button.dataset.recruitId = button.dataset.spellId = spell.id
    button.disabled = !enabled || !spell.canCast
    if (spell.targetIds.length) {
      button.setAttribute('aria-pressed', String(placement?.area === 'spell' && placement.spellId === spell.id))
      button.setAttribute('aria-controls', dom.placement.id)
    }
    const name = document.createElement('strong')
    name.textContent = harborText(spell.name)
    button.append(name)
    if (recruiting) {
      const tier = season3Spells[spell.spellId]?.prizeTier
      const meta = document.createElement('small')
      meta.textContent = tier === undefined ? '法术' : `法术 · ${tiers[tier - 1]}`
      button.append(meta)
    }
    const text = document.createElement('small')
    text.textContent = harborText(spell.text)
    button.append(text)
    button.addEventListener('click', () => startSpell(spell))
    return button
  }))
  restoreUnitFocus(dom.spellHand, focused)
}

function positionUnitPopover() {
  if (!selection || dom.unitPopover.hidden) return
  const { clientWidth, clientHeight } = document.documentElement
  const safe = readSafeArea()
  const viewport = {
    left: safe.left,
    right: clientWidth - safe.right,
    top: safe.top,
    bottom: clientHeight - safe.bottom,
  }
  const button = selectionButton(selection)
  const inView = (rect: DOMRect) => rect.bottom > viewport.top && rect.top < viewport.bottom
    && rect.right > viewport.left && rect.left < viewport.right
  const anchor = button?.getBoundingClientRect()
  if (!anchor) return
  const offscreen = !inView(anchor)
  dom.unitPopover.toggleAttribute('data-anchor-offscreen', offscreen)
  if (offscreen) return

  const { offsetWidth: width, offsetHeight: height } = dom.unitPopover
  const margin = 8
  const gap = 10
  const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(value, max))
  const clampPointer = (value: number, size: number) => clamp(value, margin, size - margin)
  const minLeft = viewport.left + margin
  const maxLeft = viewport.right - width - margin
  const minTop = viewport.top + margin
  const maxTop = viewport.bottom - height - margin
  let side: 'right' | 'left' | 'above' | 'below'
  let left: number
  let top: number
  const roomRight = viewport.right - anchor.right
  const roomLeft = anchor.left - viewport.left
  if (roomRight >= width + gap + margin || roomLeft >= width + gap + margin) {
    side = roomRight >= width + gap + margin ? 'right' : 'left'
    left = side === 'right' ? anchor.right + gap : anchor.left - width - gap
    top = clamp(anchor.top + (anchor.height - height) / 2, minTop, maxTop)
    dom.unitPopover.style.setProperty('--pointer-offset', `${clampPointer(anchor.top + anchor.height / 2 - top, height)}px`)
  } else {
    const roomAbove = anchor.top - viewport.top
    const roomBelow = viewport.bottom - anchor.bottom
    side = roomBelow >= height + gap + margin || roomBelow >= roomAbove ? 'below' : 'above'
    top = clamp(side === 'below' ? anchor.bottom + gap : anchor.top - height - gap, minTop, maxTop)
    left = clamp(anchor.left + (anchor.width - width) / 2, minLeft, maxLeft)
    dom.unitPopover.style.setProperty('--pointer-offset', `${clampPointer(anchor.left + anchor.width / 2 - left, width)}px`)
  }
  dom.unitPopover.dataset.side = side
  dom.unitPopover.style.left = `${left}px`
  dom.unitPopover.style.top = `${top}px`
}

function renderUnitPopover(unit: UnitView | undefined, enabled: boolean, canPlace: boolean) {
  const wasHidden = dom.unitPopover.hidden
  dom.unitPopover.hidden = !showUnitPopover || !selection || !unit
  if (dom.unitPopover.hidden || !selection || !unit) {
    unitPopoverObserver.disconnect()
    return
  }
  const definition = units[unit.unitId]
  const { area } = selection
  dom.unitTitle.textContent = unitName(unit)
  dom.unitMeta.textContent = unitMeta(definition, unitTier(unit))
  setUnitArt(dom.unitArt, unit.unitId)
  dom.unitCover.classList.toggle('card-stat-cover', dom.unitArt.hasAttribute('data-model'))
  dom.unitCover.replaceChildren(dom.unitArt, unitStats(unit, 'cover'))
  const design = cardDesign(unit.unitId)
  const rules = [design?.skill, ...unitDetails(unit)].filter(Boolean)
  dom.unitDetails.replaceChildren(passiveBadges(unitPassives(unit)), ...rules.map(text => {
    const line = document.createElement('p')
    line.textContent = text ?? ''
    return line
  }))
  if (design?.intro) {
    const intro = document.createElement('p')
    intro.className = 'unit-flavor'
    intro.textContent = design.intro
    dom.unitDetails.append(intro)
  }
  const hint = area === 'bench' && enabled ? dom.placementHint.textContent : ''
  const hintChanged = dom.unitHint.textContent !== hint
  if (hintChanged) dom.unitHint.textContent = hint
  if (hint && (wasHidden || hintChanged)) pulseActionGuide(dom.unitPopover)
  dom.unitAction.hidden = area === 'board'
  dom.unitAction.disabled = !enabled || !canPlace
  dom.unitSell.textContent = `遣返 · ${unit.sellValue ?? economy.sell} 金币`
  dom.unitSell.disabled = !enabled
  unitPopoverObserver.disconnect()
  unitPopoverObserver.observe(dom.unitPopover)
  unitPopoverObserver.observe(area === 'board' ? dom.slots : dom.bench)
  positionUnitPopover()
}

const unitPopoverObserver = new ResizeObserver(positionUnitPopover)

function updateTimer() {
  const state = gameState()
  const deadline = state?.deadline ?? null
  const selecting = state?.phase === 'heroSelect'
  const recruiting = state?.phase === 'recruit'
  dom.recruitTimer.hidden = deadline === null || !recruiting
  dom.choiceTime.hidden = dom.recruitTimer.hidden
  dom.timer.hidden = deadline === null || state?.phase !== 'combat'
  if (deadline === null) return
  const remaining = Math.max(0, deadline - performance.now() - clockOffset)
  const seconds = Math.ceil(remaining / 1000)
  const time = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
  const label = selecting ? dom.heroTimer : recruiting ? dom.recruitTime : dom.timer
  if (label.textContent !== time) label.textContent = time
  if (selecting) {
    dom.heroTimer.classList.toggle('urgent', seconds <= 10)
    dom.confirmHero.disabled = !heroPreview || !!state.you.heroSelection?.selectedId || !canInteract() || remaining === 0
  }
  if (recruiting) {
    const progress = Math.min(1, remaining / economy.recruitMs)
    if (dom.choice.open && dom.choiceTime.textContent !== time) dom.choiceTime.textContent = time
    dom.choiceTime.classList.toggle('urgent', seconds <= 10)
    dom.recruitProgress.value = progress
    dom.recruitTimer.style.setProperty('--remaining', `${progress * 100}%`)
    dom.recruitTimer.classList.toggle('urgent', seconds <= 10)
    if (remaining === 0 && !dom.useHeroPower.hidden && !dom.useHeroPower.disabled) {
      renderHeroPower(state, heroesOnBoard(state))
    }
  }
}

function renderHeroSelection(state: Snapshot, entering: boolean) {
  const selection = state.you.heroSelection
  const locked = heroDefinition(selection?.selectedId)
  const focused = (document.activeElement as HTMLElement | null)?.dataset.heroId
  dom.heroInstructions.textContent = locked ? `你已锁定${locked.name}。` : `从你的 ${selection?.offers.length ?? 3} 名候选中选择一名英雄。`
  dom.heroSelection.dataset.arena = state.arenaId
  dom.draftArenaMap.textContent = `本局战场 · ${arenaThemes[state.arenaId].name}`
  renderActiveRaces(dom.draftRaces, state.activeRaces)
  dom.heroCards.replaceChildren(...(selection?.offers ?? []).flatMap(id => {
    const hero = heroDefinition(id)
    if (!hero) return []
    const card = document.createElement('button')
    card.type = 'button'
    card.className = 'hero-card'
    card.dataset.heroId = hero.id
    card.setAttribute('aria-pressed', String(hero.id === (locked?.id ?? heroPreview)))
    card.disabled = !!locked || !canInteract()
    const name = document.createElement('strong')
    name.textContent = hero.name
    const kind = document.createElement('span')
    kind.className = 'hero-card-kind'
    kind.append(heroPowerIcon(hero.powerId, hero.kind === 'passive'), heroPowerLabel(hero))
    const description = document.createElement('span')
    description.className = 'hero-card-description'
    description.textContent = hero.description
    const illustration = heroIllustration(hero.id)
    if (illustration) card.style.setProperty('--hero-card-art', `url("${illustration}")`)
    else {
      const portrait = document.createElement('span')
      portrait.className = 'hero-card-fallback hero-portrait'
      portrait.setAttribute('aria-hidden', 'true')
      setHeroPortrait(portrait, hero.id, true)
      card.append(portrait)
    }
    const copy = document.createElement('span')
    copy.className = 'hero-card-copy'
    const vitals = document.createElement('span')
    vitals.className = 'hero-card-vitals'
    const health = document.createElement('span')
    health.append(icon('heart'), `${hero.health} 生命`)
    vitals.append(health)
    if (hero.armor) {
      const armor = document.createElement('span')
      armor.append(icon('shield'), `${hero.armor} 护甲`)
      vitals.append(armor)
    }
    copy.append(name, vitals, kind, description)
    const mark = icon('check')
    mark.classList.add('hero-selected')
    card.append(copy, mark)
    card.addEventListener('click', () => {
      heroPreview = hero.id
      render()
    })
    return [card]
  }))
  const candidate = heroDefinition(heroPreview)
  dom.confirmHeroLabel.textContent = locked ? '已锁定' : candidate ? `锁定${candidate.name}` : '锁定英雄'
  const waiting = state.players.filter(player => !player.heroLocked).length
  const status = locked ? (waiting ? `等待其余 ${waiting} 位玩家选择。` : '所有英雄已锁定，即将开始招募。') : '超时将自动锁定第一名候选。'
  if (dom.heroStatus.textContent !== status) dom.heroStatus.textContent = status
  dom.heroSeats.replaceChildren(...state.players.map(player => {
    const item = document.createElement('li')
    item.classList.toggle('locked', !!player.heroLocked)
    item.classList.toggle('you', player.seat === state.you.seat)
    const name = document.createElement('strong')
    name.textContent = player.seat === state.you.seat ? `${player.name} · 你` : player.name
    const seatStatus = document.createElement('small')
    seatStatus.textContent = player.heroLocked ? '已锁定' : '选择中'
    item.append(icon(player.heroLocked ? 'check' : 'clock'), name, seatStatus)
    return item
  }))
  const card = focused && dom.heroCards.querySelector<HTMLButtonElement>(`[data-hero-id="${CSS.escape(focused)}"]:enabled`)
  if (card) card.focus({ preventScroll: true })
  else if (entering) dom.heroTitle.focus({ preventScroll: true })
  updateTimer()
}

const heroHud = {
  near: {
    panel: dom.heroPower, name: dom.heroPowerName, health: dom.heroPowerHealth, healthNumber: createStatNumber(),
    armor: dom.heroPowerArmor, skill: dom.heroPowerSkill, description: dom.heroPowerDescription,
  },
  far: {
    panel: dom.enemyHero, name: dom.enemyHeroName, health: dom.enemyHeroHealth, healthNumber: createStatNumber(),
    armor: dom.enemyHeroArmor, skill: dom.enemyHeroSkill, description: dom.enemyHeroDescription,
  },
}

function renderHeroIdentity(view: CombatHero | undefined, domSide: keyof typeof heroHud, power?: Snapshot['you']['heroPower']) {
  const hud = heroHud[domSide]
  const hero = heroDefinition(view?.id)
  hud.panel.hidden = !view || !hero
  if (!view || !hero) return
  const health = playerHealth.get(view.seat) ?? { value: view.health }
  setHeroPortrait(hud.panel.querySelector<HTMLElement>('.hero-portrait')!, view.id)
  hud.panel.toggleAttribute('data-defeated', !view.ghost && health.value === 0)
  hud.name.textContent = hero.name
  if (view.ghost) hud.health.textContent = '幻影'
  else {
    if (hud.healthNumber.parentNode !== hud.health) hud.health.replaceChildren(icon('heart'), hud.healthNumber)
    renderStatNumber(hud.healthNumber, health)
  }
  hud.health.setAttribute('role', 'group')
  hud.health.setAttribute('aria-label', view.ghost ? '幻影' : `${health.value} 生命`)
  setStatChange(hud.health, view.ghost ? undefined : health.change)
  const impact = !view.ghost && playerImpact?.seat === view.seat ? playerImpact : undefined
  renderArmor(hud.armor, view.ghost ? undefined : impact?.armor ?? view.armor, impact?.armorLost)
  const name = harborText(power?.name ?? hero.powerName)
  hud.skill.title = name
  const id = heroPowerIconId(hero.powerId, power?.name)
  const passive = power ? power.passive === true : hero.kind === 'passive'
  const cost = passive ? undefined : power?.cost ?? (hero.kind === 'active' ? hero.cost : undefined)
  const showAction = !!power && !passive
  const summaryIcon = hud.skill.querySelector<HTMLElement>('.hero-power-icon')!
  summaryIcon.hidden = showAction
  if (!showAction) setHeroPowerIcon(summaryIcon, id, passive)
  const summaryName = hud.skill.querySelector<HTMLElement>('.hero-power-summary-name')!
  const summaryStatus = hud.skill.querySelector<HTMLElement>('.hero-power-summary-status')!
  summaryName.textContent = showAction ? '说明' : name
  summaryStatus.textContent = passive ? heroPowerPassiveLabel(id) : cost === undefined ? '' : `${cost} 金币`
  summaryStatus.hidden = showAction || !summaryStatus.textContent
  hud.description.textContent = harborText(power?.description ?? hero.description)
  return { id, name, cost }
}

function renderHeroPower(state: Snapshot, figures: ReturnType<typeof heroesOnBoard>) {
  const power = state.phase === 'recruit' ? state.you.heroPower : undefined
  dom.battleNearSide.textContent = figures.near?.seat === state.you.seat && !figures.near.ghost ? '你' : '观战方'
  const skill = renderHeroIdentity(figures.near, 'near', power)
  renderHeroIdentity(figures.far, 'far')
  const available = canUseHeroPower(state)
  const button = dom.useHeroPower
  const buttonIcon = button.querySelector<HTMLElement>('.hero-power-icon')!
  if (!available || !power?.targetIds.length || buttonIcon.dataset.powerIcon !== skill?.id) powerTarget = undefined
  if (powerTarget?.first && (power?.maxTargets !== 2 || !power.targetIds.includes(powerTarget.first))) powerTarget = {}
  button.hidden = !skill || !power || !!power.passive
  button.disabled = !available
  if (skill && power && !power.passive) {
    const { id, name, cost } = skill
    let status = '暂不可用'
    if (power.used) status = '技能已用'
    else if (powerTarget) status = '取消选择目标'
    else if (available) status = power.targetIds.length ? '选择目标' : '使用技能'
    else if (cost !== undefined && state.you.gold < cost && canRecruit()) status = '金币不足'
    button.dataset.state = powerTarget ? 'targeting' : available ? 'ready' : 'unavailable'
    setHeroPowerIcon(buttonIcon, id, false)
    dom.heroActionName.textContent = name
    dom.heroActionStatus.textContent = status
    dom.heroActionCost.hidden = cost === undefined
    dom.heroActionPrice.textContent = cost === undefined ? '' : String(cost)
    button.setAttribute('aria-label', cost === undefined ? `${name}，${status}` : `${name}，${status}，${cost} 金币`)
  } else delete button.dataset.state
  if (!button.hidden && power?.targetIds.length) {
    button.setAttribute('aria-expanded', String(!!powerTarget))
    button.setAttribute('aria-controls', dom.heroPowerTargets.id)
  } else {
    button.removeAttribute('aria-expanded')
    button.removeAttribute('aria-controls')
  }
  const quests = state.phase === 'recruit' ? state.you.quests ?? [] : []
  const secrets = state.phase === 'recruit' ? state.you.secrets ?? [] : []
  dom.questControl.hidden = !quests.length
  dom.secretControl.hidden = !secrets.length
  if (quests.length) {
    dom.questSummary.textContent = quests.length === 1 ? `任务 ${quests[0].progress}/${quests[0].goal}` : `任务 ×${quests.length}`
    dom.questDescription.textContent = quests.map(quest => harborText(`${quest.name} ${quest.progress}/${quest.goal}\n${quest.text}\n${quest.reward} · ${quest.rewardText}`)).join('\n\n')
  } else dom.questControl.open = false
  if (secrets.length) {
    dom.secretSummary.textContent = `奥秘 ×${secrets.length}`
    dom.secretDescription.textContent = secrets.map(secret => harborText(`${secret.name} · ${secret.text}`)).join('\n\n')
  } else dom.secretControl.open = false
  const wasHidden = dom.heroPowerTargets.hidden
  dom.heroPowerTargets.hidden = !powerTarget
  if (!powerTarget || !power) {
    dom.heroTargetOptions.replaceChildren()
    return
  }

  const targets = new Map<string, { label: string; unit: UnitView }>()
  const addTarget = (unit: UnitView | null, slot: number, area: string) => {
    if (unit) targets.set(unit.id, { label: `${area} ${slot + 1} · ${unitName(unit)}`, unit })
  }
  state.you.board.forEach((unit, slot) => addTarget(unit, slot, '站位'))
  state.you.bench.forEach((unit, slot) => addTarget(unit, slot, '待命'))
  state.you.shop.forEach((offer, slot) => addTarget(offer && shopUnit(offer), slot, '招募所'))
  const first = powerTarget.first
  const needsTwo = power.maxTargets === 2
  const hint = !needsTwo ? '请选择一个目标。' : first
    ? `已选${targets.get(first)?.label ?? '第一个目标'}，请选择第二个目标。` : '请选择第一个目标。'
  const hintChanged = dom.heroTargetPrompt.textContent !== hint
  if (hintChanged) dom.heroTargetPrompt.textContent = hint
  if (wasHidden || hintChanged) pulseActionGuide(dom.heroPowerTargets)
  const focused = (document.activeElement as HTMLElement | null)?.dataset.heroTarget
  dom.heroTargetOptions.replaceChildren(...power.targetIds.map(id => {
    const button = document.createElement('button')
    button.type = 'button'
    button.className = 'quiet'
    button.dataset.heroTarget = id
    button.disabled = id === first
    const target = targets.get(id)
    if (target) {
      const { unit, label } = target
      button.append(label, ' ', unitStats(unit))
      button.setAttribute('aria-label', `${label} · ${unit.attack} 攻击 · ${unit.health} 生命`)
    } else button.textContent = '选择目标'
    button.addEventListener('click', () => {
      if (!powerTarget || !canUseHeroPower(state)) return
      if (needsTwo && !first) {
        powerTarget.first = id
        renderHeroPower(state, figures)
        dom.heroTargetOptions.querySelector<HTMLButtonElement>('button:enabled')?.focus()
      } else {
        send({ type: 'UseHeroPower', targetId: first ?? id, ...(first && { secondTargetId: id }) })
      }
    })
    return button
  }))
  if (focused) dom.heroTargetOptions.querySelector<HTMLButtonElement>(`[data-hero-target="${CSS.escape(focused)}"]:enabled`)?.focus({ preventScroll: true })
}

function renderBuddy(state: Snapshot, enabled: boolean) {
  const buddy = state.phase === 'recruit' ? state.you.buddy : undefined
  const unit = buddy && units[buddy.unitId]
  dom.buddyControl.hidden = !buddy || !unit
  if (!buddy || !unit) return
  const taken = buddy.count >= 2
  const count = buddy.count + 1
  const buddyLabel = designName(unit.id)
  dom.buddyName.textContent = buddyLabel
  dom.buddyDescription.replaceChildren(unitMeta(unit), definitionStats(unit), cardDesign(unit.id)?.normal.rules ?? harborText(unit.text))
  dom.buyBuddy.disabled = taken || !enabled || !buddy.canBuy || !!placement
  dom.buyBuddy.textContent = taken ? '伙伴已招募' : `招募伙伴${count === 2 ? ' ×2' : ''} · ${buddy.cost} 金币`
  dom.buyBuddy.setAttribute('aria-label', taken ? `${buddyLabel} · 伙伴已招募` : `招募${buddyLabel} ×${count} · ${buddy.cost} 金币`)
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
  dom.round.textContent = state.phase === 'combat' ? String(state.round) : String(state.round).padStart(2, '0')
  dom.phase.textContent = state.phase === 'finished' ? '对局结算' : state.phase === 'combat' ? '战斗阶段' : '招募阶段'
  dom.matchBar.dataset.phase = state.phase

  let hint: string
  if (state.phase === 'finished') hint = player?.rank === 1 ? '夺得冠军' : player?.rank ? `本局获得第 ${player.rank} 名` : '本局结束'
  else if (state.phase === 'combat') hint = player?.rank ? '你已淘汰，仍可观看余下战斗。' : '战斗结束后自动进入下一回合。'
  else if (canAdvance) hint = '场上只剩 AI，你可以开始下一场战斗。'
  else if (!stillIn) hint = '你已淘汰，仍可观看余下战斗。'
  else if (state.you.choice) hint = '请完成当前选择，再继续招募。'
  else if (player.ready) hint = waiting ? `阵容已锁定，等待其余 ${waiting} 位真人结束招募。` : '阵容已锁定，等待开战。'
  else hint = ''
  if (dom.hint.textContent !== hint) dom.hint.textContent = hint
  dom.hint.hidden = !hint
}

function renderBattle(state: Snapshot) {
  const player = ownPlayer(state)
  const enabled = canRecruit()
  const recruiting = state.phase === 'recruit'
  const fighting = state.phase === 'combat'
  const finished = state.phase === 'finished'
  const enteringPhase = dom.matchBar.dataset.phase !== state.phase
  if (!enabled) clearDrag()
  if ((placement || selection?.area === 'board') && (!joined || !recruiting || state.you.choice || player?.ready || player?.rank)) clearSelection()
  const battle = fighting ? state.battle : null
  const figures = heroesOnBoard(state)
  const theme = arenaThemes[state.arenaId]
  const sides = battle ? battleSides(battle, state.you.seat) : undefined
  const board = battle && sides ? (flatBattleBoards ?? battle)[sides.near] : state.you.board
  const bench = state.you.bench
  const id = selection?.id
  const benchUnit = selection?.area === 'bench' ? bench.find(unit => unit.id === id) : undefined
  const boardUnit = selection?.area === 'board' ? board.find(unit => unit?.id === id) : undefined
  const selected = benchUnit ?? boardUnit ?? undefined
  if (selection && !selected) clearSelection()
  const held = enabled ? benchUnit : undefined
  const shopChoice = enabled && placement?.area === 'shop' ? shopPlay(state, placement) : undefined
  const spellId = placement?.area === 'spell' ? placement.spellId : undefined
  const spell = enabled ? state.you.spells?.find(spell => spell.id === spellId && spell.canCast) : undefined
  const chosenTargets = shopChoice?.kind === 'magnetic' ? shopChoice.slots.flatMap(slot => board[slot]?.id ?? [])
    : shopChoice?.targetIds ?? spell?.targetIds ?? (placement?.area === 'bench' && held ? benchBattlecryTargets(state, held) : [])
  if (placement && (placement.phaseId !== state.phaseId || !chosenTargets.length ||
      (placement.area === 'bench' && board[placement.slot]))) placement = undefined
  const magneticTargets = held ? board.flatMap(unit => unit && canAttachMagnetic(state, held, unit) ? [unit.id] : []) : []
  const targets = new Set(placement ? chosenTargets : magneticTargets)
  const destination = placement?.area === 'bench' ? placement.slot : placement && shopChoice?.kind === 'deploy' ? shopChoice.slot : undefined
  dom.matchArena.dataset.arena = theme.id
  dom.boardFrame.toggleAttribute('data-recruit', recruiting)
  dom.stage.hidden = recruiting
  dom.stage.toggleAttribute('data-combat', fighting)
  dom.stage.toggleAttribute('data-flat', !scene)
  dom.scene.hidden = !scene && !recruiting
  dom.fallback.hidden = !!scene
  dom.arenaBar.hidden = fighting
  dom.battleOverlay.hidden = !fighting
  dom.battleDock.hidden = !fighting
  if (fighting && dom.matchRound.parentElement !== dom.battleOverlay) {
    dom.battleOverlay.append(dom.arenaLocation, dom.matchRound)
    dom.matchUtilities.before(dom.matchRaces)
    dom.battleDock.before(dom.recruitEffectStatus)
    dom.enemyHeroDescription.tabIndex = dom.heroPowerDescription.tabIndex = 0
  } else if (!fighting && dom.matchRound.parentElement === dom.battleOverlay) {
    dom.recruitTimer.before(dom.matchRaces)
    dom.arenaHeading.after(dom.arenaLocation)
    dom.matchHeading.prepend(dom.matchRound)
    dom.boardFrame.append(dom.recruitEffectStatus)
    dom.enemyHeroDescription.removeAttribute('tabindex')
    dom.heroPowerDescription.removeAttribute('tabindex')
  }
  dom.recruitHero.hidden = !recruiting || !figures.near
  const heroHost = recruiting ? dom.recruitHero : dom.stage
  if (dom.heroPower.parentElement !== heroHost) {
    dom.heroPower.querySelectorAll('details').forEach(details => { details.open = false })
    if (recruiting) dom.recruitHero.append(dom.heroPower)
    else dom.battleImpactStatus.before(dom.heroPower)
  }
  const flatCombat = !!battle && !scene
  if (flatCombat && dom.slots.parentElement !== dom.stage) {
    dom.heroPower.before(dom.enemySlots, dom.slots)
  } else if (!flatCombat && dom.slots.parentElement === dom.stage) {
    dom.stage.after(dom.enemySlots, dom.slots)
  }

  dom.arenaTitle.textContent = recruiting ? '上场阵容' : '战场'
  dom.arenaMap.textContent = theme.name
  dom.boardCount.hidden = !recruiting
  dom.boardCount.textContent = `${board.filter(Boolean).length} / ${BOARD_SIZE}`
  if (battle && sides) {
    const name = (seat: number) => seat === state.you.seat && battle.ghostSeat !== seat ? '你'
      : state.players.find(player => player.seat === seat)?.name ?? '对手'
    const nearSeat = sides.near === 'left' ? battle.leftSeat : battle.rightSeat
    const farSeat = sides.far === 'left' ? battle.leftSeat : battle.rightSeat
    dom.caption.textContent = `${name(nearSeat)} 对阵 ${name(farSeat)}${battle.ghostSeat === null ? '' : ' · 含淘汰者幻影'}`
  } else {
    dom.caption.textContent = ''
  }
  renderPlayers(state)
  renderRecruitSummary(recruiting)
  renderTurn(state)
  renderHeroPower(state, figures)
  renderBuddy(state, enabled)
  renderActiveRaces(dom.matchRaces, state.activeRaces)
  dom.playback.hidden = !battle || !scene || !pendingReport
  dom.download.hidden = !replayAvailable && state.round <= 1 && !finished
  renderPlacement(state, held, board, targets, shopChoice, spell)
  renderShop(state, enabled, targets)
  renderSlots(board, enabled, held, targets, destination, !placement || shopChoice?.kind === 'magnetic')
  renderEnemySlots(flatCombat && sides ? (flatBattleBoards ?? battle)[sides.far] : undefined)
  const spells = state.you.spells ?? []
  dom.reserves.hidden = !recruiting && !bench.length && !spells.length
  renderBench(state, enabled, targets)
  renderSpells(spells, enabled, recruiting)
  highlightBoard()
  renderChoice(recruiting ? state.you.choice : undefined)
  if (recruitMarks.size) renderRecruitMarks()
  updateTimer()
  renderUnitPopover(selected, enabled, board.includes(null) || targets.size > 0)
  if (enteringPhase && battle) scene?.resize()
  if (enteringPhase && (document.activeElement === document.body || finished)) {
    dom.phase.focus({ preventScroll: true })
  }
}

function render() {
  const state = gameState()
  syncMusic(state?.phase === 'combat' || state?.phase === 'recruit' ? state.phase : 'home', state?.round)
  const lobby = roomState?.type === 'Lobby' ? roomState : undefined
  const waitingForRoom = !roomState && (!!session || roomRequest === 'join')
  const selecting = state?.phase === 'heroSelect'
  const enteringLobby = !!lobby && (dom.lobby.hidden || dom.lobbySeats.hidden)
  const enteringSelection = selecting && dom.heroSelection.hidden
  const leavingSelection = !selecting && !dom.heroSelection.hidden
  const inMatch = !!state && !selecting
  dom.lobby.hidden = !lobby && !waitingForRoom
  if (!lobby && dom.inviteDialog.open) dom.inviteDialog.close()
  dom.heroSelection.hidden = !selecting
  dom.home.hidden = !dom.lobby.hidden || !!state
  dom.workspace.hidden = !inMatch
  dom.masthead.hidden = inMatch
  document.body.classList.toggle('in-match', inMatch)
  document.body.classList.toggle('recruiting', state?.phase === 'recruit')
  const utilityHost = inMatch ? dom.matchUtilities : dom.mastheadActions
  if (dom.help.parentElement !== utilityHost) utilityHost.append(dom.connection, dom.music, dom.effects, dom.help)
  dom.mastheadSection.textContent = !dom.lobby.hidden ? '对局大厅' : selecting ? '选择英雄' : '港口大厅'
  dom.createRoom.disabled = dom.newRoom.disabled = !!roomRequest
  dom.createLabel.textContent = roomRequest === 'create' ? '正在创建' : '创建房间'
  dom.newRoom.hidden = state?.phase !== 'finished'
  dom.newRoomLabel.textContent = roomRequest === 'create' ? '正在创建' : '创建新房间'

  if (lobby) {
    renderLobby(lobby)
    if (enteringLobby && document.activeElement === document.body) dom.lobbyTitle.focus({ preventScroll: true })
  } else if (waitingForRoom) {
    dom.lobbyTitle.textContent = '加入房间'
    dom.lobbyCount.textContent = ''
    dom.lobbyHint.textContent = roomRequest === 'join' ? '正在确认邀请链接。' : '正在获取房间状态。'
    dom.lobbySeats.hidden = dom.start.hidden = true
  } else if (selecting) {
    dom.unitPopover.hidden = true
    renderHeroSelection(state, enteringSelection)
  } else if (state) {
    heroPreview = undefined
    renderBattle(state)
    if (leavingSelection && !dom.heroPower.hidden && document.activeElement === document.body) dom.heroPower.focus({ preventScroll: true })
  } else {
    dom.unitPopover.hidden = true
  }
  const coachAnchor = lobby ? dom.lobby.querySelector<HTMLElement>('.lobby-bar')! : selecting ? dom.heroSelection.querySelector<HTMLElement>('.hero-context')!
    : inMatch ? dom.matchUtilities : undefined
  guide.sync(roomState, coachAnchor, canRecruit(), !dom.home.hidden && !roomRequest)
}

function dragSlot(x: number, y: number): number | undefined {
  const seat = document.elementFromPoint(x, y)?.closest<HTMLElement>('.board-seat')
  return seat ? Number(seat.dataset.boardSlot) : undefined
}

window.addEventListener('pointerdown', event => {
  if (!event.isPrimary) return
  clearDrag()
  suppressDragClick = false
}, { capture: true })
window.addEventListener('pointermove', event => {
  const pointer = dragPointer
  if (pointer?.pointerId !== event.pointerId) return
  const { clientX: x, clientY: y } = event
  if (!selectedDrag) {
    if (Math.hypot(x - pointer.x, y - pointer.y) < 6) return
    selectedDrag = pointer.unit
    suppressDragClick = true
    dom.workspace.setPointerCapture(event.pointerId)
    showUnitPopover = false
    dom.unitPopover.hidden = true
    dom.dragLabel.textContent = pointer.name
    dom.dragLabel.hidden = false
    highlightBoard()
  }
  dom.dragLabel.style.transform = `translate(${x + 12}px, ${y + 12}px)`
  const slot = dragSlot(x, y)
  const target = slot !== undefined && dragTargets().includes(slot) ? slot : undefined
  if (target !== hoveredDropSlot) {
    hoveredDropSlot = target
    highlightBoard()
  }
})
window.addEventListener('pointerup', event => {
  if (dragPointer?.pointerId !== event.pointerId) return
  if (!selectedDrag) {
    clearDrag()
    return
  }
  dropOn(dragSlot(event.clientX, event.clientY))
})
window.addEventListener('pointercancel', event => {
  if (dragPointer?.pointerId === event.pointerId) clearDrag()
})
dom.workspace.addEventListener('lostpointercapture', event => {
  if (event.target === dom.workspace && dragPointer?.pointerId === event.pointerId) clearDrag()
})
window.addEventListener('blur', clearDrag)
window.addEventListener('click', event => {
  if (!suppressDragClick || event.detail === 0) return
  event.stopPropagation()
  event.preventDefault()
  suppressDragClick = false
}, { capture: true })
dom.createRoom.addEventListener('click', () => { void createRoom() })
dom.newRoom.addEventListener('click', () => { void createRoom() })
dom.start.addEventListener('click', () => send({ type: 'StartMatch' }))
dom.confirmHero.addEventListener('click', () => {
  if (heroPreview) send({ type: 'ChooseHero', heroId: heroPreview })
})
dom.useHeroPower.addEventListener('click', () => {
  const state = gameState()
  const power = state?.you.heroPower
  if (!state || !power || !canUseHeroPower(state)) return
  dom.heroPowerDetails.open = false
  if (!power.targetIds.length) {
    send({ type: 'UseHeroPower' })
    return
  }
  clearSelection()
  powerTarget = powerTarget ? undefined : {}
  if (powerTarget) dom.heroPower.querySelectorAll('details').forEach(details => { details.open = false })
  render()
  if (powerTarget) dom.heroTargetOptions.querySelector<HTMLButtonElement>('button:enabled')?.focus()
})
dom.heroPowerDetails.addEventListener('toggle', () => {
  if (!dom.heroPowerDetails.open || !powerTarget) return
  powerTarget = undefined
  render()
})
dom.buyBuddy.addEventListener('click', () => {
  clearSelection()
  powerTarget = undefined
  send({ type: 'BuyBuddy' })
})
element('dismiss-error').addEventListener('click', () => showRoomError())
dom.ready.addEventListener('click', () => send({ type: 'Ready' }))
dom.recruitStanding.addEventListener('click', () => {
  const state = gameState()
  if (!state) return
  const row = playerRows[state.you.seat].row
  row.tabIndex = -1
  row.focus({ preventScroll: true })
  row.scrollIntoView({ block: 'nearest' })
})
dom.cancelPlacement.addEventListener('click', () => cancelSelection())
dom.unitClose.addEventListener('click', () => cancelSelection())
dom.unitAction.addEventListener('click', () => {
  if (selection?.area !== 'bench' || !canRecruit()) return
  showUnitPopover = false
  render()
  dom.slots.querySelector<HTMLButtonElement>('.placement-open:enabled, .play-target:enabled')?.focus()
})
dom.unitSell.addEventListener('click', () => {
  if (selection && canRecruit()) send({ type: 'SellUnit', unitId: selection.id })
})
dom.reroll.addEventListener('click', () => send({ type: 'RerollShop' }))
dom.upgrade.addEventListener('click', () => send({ type: 'UpgradeTavern' }))
dom.freeze.addEventListener('click', () => send({ type: 'SetShopFrozen', frozen: !(gameState()?.you.frozen ?? false) }))
dom.speed.addEventListener('click', () => {
  speed = speed === 1 ? 2 : 1
  dom.speed.textContent = `${speed}×`
  dom.speed.setAttribute('aria-label', `切换播放速度，当前 ${speed} 倍速`)
  scene?.setSpeed(speed)
})
dom.skip.addEventListener('click', () => {
  if (document.activeElement === dom.skip) dom.phase.focus({ preventScroll: true })
  stopBattleSounds()
  scene?.skip()
})
dom.download.addEventListener('click', async () => {
  const value = session
  if (!value) return
  try {
    const response = await fetch(new URL(`/api/rooms/${value.roomId}/replay`, apiOrigin), {
      headers: { Authorization: `Bearer ${value.token}` },
    })
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    const url = URL.createObjectURL(await response.blob())
    const link = document.createElement('a')
    link.download = `星渡港-${value.roomId}.json`
    link.href = url
    link.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  } catch (error) {
    console.warn('Could not download replay.', error)
    notify('回放暂时无法下载，请重试。')
  }
})
document.addEventListener('keydown', event => {
  if (portraitTouch.matches || event.key !== 'Escape' || dom.helpDialog.open || dom.shopDetail.open || dom.choice.open) return
  if (powerTarget) {
    event.preventDefault()
    playEffect('cancel')
    powerTarget = undefined
    render()
    dom.useHeroPower.focus()
    return
  }
  if (dragPointer) clearDrag()
  if (!selection && !placement) return
  event.preventDefault()
  playEffect('cancel')
  cancelSelection()
})
document.addEventListener('click', event => {
  if (portraitTouch.matches || dom.helpDialog.open || (!selection && !placement)) return
  if (event.composedPath().some(node => node === dom.music || node === dom.effects || node === dom.useHeroPower || node === dom.unitPopover || node === dom.slots || node === dom.shopItems ||
      node === dom.spellHand || node === dom.placement || node === dom.helpDialog || node === dom.shopDetail || node === dom.choice ||
      (node instanceof HTMLElement && node.classList.contains('guide-coach')) || (node instanceof HTMLButtonElement && node.dataset.recruitId))) return
  cancelSelection(false)
})
window.addEventListener('scroll', positionUnitPopover, { passive: true })
window.addEventListener('resize', positionUnitPopover)

function focusLandscapePrompt() {
  if (!portraitTouch.matches) return
  clearDrag()
  if (dom.helpDialog.open) dom.helpDialog.close()
  if (dom.inviteDialog.open) dom.inviteDialog.close()
  if (dom.shopDetail.open) dom.shopDetail.close()
  if (dom.choice.open) dom.choice.close()
  element('landscape-title').focus({ preventScroll: true })
}

portraitTouch.addEventListener('change', event => {
  if (event.matches) focusLandscapePrompt()
  else render()
})
focusLandscapePrompt()
window.addEventListener('hashchange', () => { void joinFromFragment() })
window.addEventListener('popstate', () => restoreRoomFromHistory())
if (session) {
  showRoomInUrl(session.roomId, true)
  saveSession(session)
  connect(session)
}
void joinFromFragment()
landscapeRecruit.addEventListener('change', render)
reducedMotion.addEventListener('change', event => {
  if (event.matches) {
    stopBattleSounds()
    scene?.skip()
  }
})
renderReport()
render()
window.setInterval(updateTimer, 200)
