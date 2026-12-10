import './style.css'
import { CONTENT_VERSION, economy, units } from '@autobattler/content'
import {
  BOARD_SIZE, HOST_SEAT, MAX_PLAYERS, PROTOCOL_VERSION, inviteLinkSchema, inviteSchema, serverMessageSchema, sessionSchema,
} from '@autobattler/protocol'
import type { BattleView, Command, CommandMessage, LobbyCommand, LobbySnapshot, Session, Snapshot, UnitView } from '@autobattler/protocol'
import { BattleScene } from './scene'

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
  scene: element('scene'), fallback: element('scene-fallback'), caption: element('stage-caption'), slots: element('slots'),
  connection: element('connection'), start: element<HTMLButtonElement>('start'), ready: element<HTMLButtonElement>('ready'),
  turnAction: element('turn-action'), readyLabel: element('ready-label'),
  hint: element('turn-hint'), players: element('players'), alive: element('alive'), selection: element('selection'),
  bench: element('bench'), benchCount: element('bench-count'), tier: element('tier'), gold: element('gold'),
  reroll: element<HTMLButtonElement>('reroll'), upgrade: element<HTMLButtonElement>('upgrade'),
  freeze: element<HTMLButtonElement>('freeze'), shopItems: element('shop-items'), download: element<HTMLButtonElement>('download'),
  report: element('report'), notice: element('notice'),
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
let socket: WebSocket | undefined
let session = openedWithInvite ? undefined : readSession()
let roomState: RoomState | undefined
let joined = false
let selectedId: string | undefined
let selectedDrag: string | undefined
let pending: { id: string; phaseId: number; accepted: boolean } | undefined
let battlePhase: number | undefined
let speed = 1
let replayAvailable = false
let lastReportRound = 0
let pendingReport: { round: number; text: string } | undefined
let retryDelay = 500
let clockOffset = 0
let noticeTimer: number | undefined
let pendingTimer: number | undefined
let roomRequest: 'create' | 'join' | undefined
let scene: BattleScene | undefined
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
  if (state.type === 'Snapshot' && state.phase !== 'recruit') return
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
  selectedId = selectedDrag = undefined
  battlePhase = undefined
  replayAvailable = false
  lastReportRound = 0
  pendingReport = undefined
  invites.clear()
  dom.report.textContent = initialReport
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
    roomState = message
    if (pending && (pending.accepted || pending.phaseId !== message.phaseId)) clearPending()
    if (message.type === 'Snapshot') {
      invites.clear()
      clockOffset = message.serverTime - Date.now()
      dom.workspace.hidden = false
      startArena()
      syncArena(message)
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
    scene = new BattleScene(dom.scene, onSlot)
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

function syncArena(state: Snapshot) {
  if (state.phase === 'combat' && state.battle) {
    if (battlePhase === state.phaseId) return
    selectedId = undefined
    battlePhase = state.phaseId
    const battle = state.battle
    pendingReport = { round: state.round, text: resultText(state, battle) }
    const finish = () => {
      if (gameState()?.phaseId !== state.phaseId) return
      showBattleReport()
      render()
    }
    if (!scene) finish()
    else {
      scene.setSpeed(speed)
      scene.play(battle, state.you.seat, {
        elapsedMs: Math.max(0, state.serverTime - (state.battleStartedAt ?? state.serverTime)),
        onFinish: finish,
      })
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) scene.skip()
    }
    return
  }
  showBattleReport()
  scene?.setBoard(state.you.board, selectedSlot())
  if (state.phase === 'finished') {
    const rank = ownPlayer(state)?.rank
    dom.report.textContent = rank === 1 ? '你夺得了第一名。' : rank ? `本局结束，你获得第 ${rank} 名。` : '本局结束。'
  }
}

function showBattleReport() {
  if (!pendingReport) return
  replayAvailable = true
  lastReportRound = pendingReport.round
  dom.report.textContent = pendingReport.text
  pendingReport = undefined
}

function canRecruit(): boolean {
  const state = gameState()
  const player = state && ownPlayer(state)
  return canInteract() && state?.phase === 'recruit' && player?.kind === 'human' && player.rank === null && !player.ready
}

function selectedSlot(): number | undefined {
  const slot = selectedId ? gameState()?.you.board.findIndex(unit => unit?.id === selectedId) : undefined
  return slot !== undefined && slot >= 0 ? slot : undefined
}

function onSlot(slot: number) {
  const state = gameState()
  if (!state || !canRecruit()) return
  const slotUnit = state.you.board[slot]
  const from = selectedSlot()
  if (selectedId && from !== slot) {
    if (from === undefined && slotUnit) {
      notify('选择一个空站位让待命随从上阵。')
      return
    }
    const command: Command = { type: from === undefined ? 'PlayUnit' : 'MoveUnit', unitId: selectedId, slot }
    selectedId = undefined
    send(command)
    return
  }
  selectedId = slotUnit?.id === selectedId ? undefined : slotUnit?.id
  render()
}

function setDrag(target: HTMLElement, unitId: string | undefined, enabled: boolean) {
  if (!unitId || !enabled) return
  target.draggable = true
  target.addEventListener('dragstart', event => {
    selectedDrag = unitId
    event.dataTransfer?.setData('text/plain', unitId)
    if (event.dataTransfer) event.dataTransfer.effectAllowed = 'move'
  })
  target.addEventListener('dragend', () => { selectedDrag = undefined })
}

function dropOn(slot: number) {
  if (!selectedDrag || !canRecruit()) return
  selectedId = selectedDrag
  selectedDrag = undefined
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

function renderPlayers(state: Snapshot) {
  const { players, you, phase } = state
  dom.players.replaceChildren(...players.map(player => {
    const row = document.createElement('li')
    row.className = 'player'
    row.classList.toggle('you', player.seat === you.seat)
    if (player.health === 0) row.classList.add('eliminated')
    const insignia = document.createElement('span')
    insignia.className = `insignia seat-${player.seat}`
    insignia.textContent = String(player.seat + 1)
    insignia.setAttribute('aria-label', `${player.seat + 1} 号席`)
    const info = document.createElement('div')
    const name = document.createElement('strong')
    name.textContent = player.seat === HOST_SEAT ? '房主' : player.name
    if (player.seat === you.seat) {
      const label = document.createElement('span')
      label.className = 'player-you'
      label.textContent = ' · 你'
      name.append(label)
    }
    const tier = document.createElement('small')
    if (player.rank) tier.textContent = `第 ${player.rank} 名`
    else {
      const status = player.kind === 'ai' ? 'AI' : phase === 'recruit' ? (player.ready ? '已准备' : '招募中') : '真人'
      tier.textContent = `${tiers[player.tier - 1]} · ${status}`
      tier.classList.toggle('player-ready', phase === 'recruit' && player.kind === 'human' && player.ready)
    }
    info.append(name, tier)
    const health = document.createElement('span')
    health.className = 'player-health'
    health.textContent = `♥ ${player.health}`
    health.setAttribute('aria-label', `${player.health} 生命`)
    row.append(insignia, info, health)
    return row
  }))
  dom.alive.textContent = `${players.filter(player => player.health > 0).length} 人存活`
}

function renderSlots(board: (UnitView | null)[], enabled: boolean) {
  dom.slots.replaceChildren(...board.map((unit, slot) => {
    const button = document.createElement('button')
    button.type = 'button'
    button.className = 'slot'
    button.disabled = !enabled
    const name = unit ? units[unit.unitId].name : `${slot + 1} 号位`
    button.classList.toggle('occupied', !!unit)
    button.classList.toggle('golden', unit?.golden === true)
    button.setAttribute('aria-pressed', String(!!unit && selectedId === unit.id))
    button.setAttribute('aria-label', name)
    const label = document.createElement('span')
    label.textContent = name
    button.append(label)
    if (unit) button.append(stats(unit.attack, unit.health))
    button.addEventListener('click', () => onSlot(slot))
    button.addEventListener('dragover', event => { if (selectedDrag) event.preventDefault() })
    button.addEventListener('drop', event => { event.preventDefault(); dropOn(slot) })
    setDrag(button, unit?.id, enabled)
    return button
  }))
}

function renderShop(shop: Snapshot['you']['shop'] | undefined, enabled: boolean, gold: number) {
  const list = shop ?? previewUnits.map(unitId => ({ unitId, id: `showcase-${unitId}` }))
  dom.shopItems.style.setProperty('--offer-count', String(list.length || 3))
  dom.shopItems.replaceChildren(...list.map((offer, slot) => {
    const card = document.createElement('button')
    card.type = 'button'
    card.className = 'offer'
    card.disabled = !offer || !enabled || gold < economy.buy
    if (!offer) {
      card.classList.add('empty-offer')
      card.textContent = '空位'
      return card
    }
    const unit = units[offer.unitId]
    card.classList.add(`portrait-${unit.visual}`)
    card.title = unit.text
    card.setAttribute('aria-label', `招募${unit.name} · ${economy.buy} 金币 · ${unit.text}`)
    const role = document.createElement('small')
    role.textContent = `${roles[unit.race] ?? unit.race} · ${tiers[unit.tier - 1]}`
    const name = document.createElement('strong')
    name.textContent = unit.name
    const description = document.createElement('span')
    description.className = 'offer-effect'
    description.textContent = unit.text
    const cost = document.createElement('span')
    cost.className = 'price'
    cost.textContent = `◈ ${economy.buy}`
    card.append(role, name, description, cost, stats(unit.attack, unit.health))
    card.addEventListener('click', () => send({ type: 'BuyUnit', slot, offerId: offer.id }))
    return card
  }))
}

function renderBench(bench: UnitView[], enabled: boolean) {
  dom.benchCount.textContent = `${bench.length} / ${BOARD_SIZE}`
  if (!bench.length) {
    const empty = document.createElement('p')
    empty.className = 'empty-bench'
    empty.textContent = '新招募的随从会出现在这里。'
    dom.bench.replaceChildren(empty)
    return
  }
  dom.bench.replaceChildren(...bench.map(unit => {
    const button = document.createElement('button')
    button.type = 'button'
    button.className = 'bench-unit'
    button.disabled = !enabled
    button.setAttribute('aria-pressed', String(selectedId === unit.id))
    const name = document.createElement('span')
    name.textContent = `${unit.golden ? '金色 ' : ''}${units[unit.unitId].name}`
    button.append(name, stats(unit.attack, unit.health))
    button.addEventListener('click', () => {
      selectedId = selectedId === unit.id ? undefined : unit.id
      render()
    })
    setDrag(button, unit.id, enabled)
    return button
  }))
}

function renderSelection(unit: UnitView | undefined, enabled: boolean) {
  dom.selection.hidden = !unit
  if (!unit) return
  const data = units[unit.unitId]
  const name = document.createElement('strong')
  name.textContent = `${unit.golden ? '金色 ' : ''}${data.name}`
  const description = document.createElement('p')
  description.textContent = data.text
  const sell = document.createElement('button')
  sell.type = 'button'
  sell.textContent = `出售 · ${economy.sell} 金币`
  sell.disabled = !enabled
  sell.addEventListener('click', () => send({ type: 'SellUnit', unitId: unit.id }))
  dom.selection.replaceChildren(name, description, sell)
}

function updateTimer() {
  const state = gameState()
  const deadline = state?.deadline ?? null
  dom.timer.hidden = deadline === null
  if (deadline === null) return
  const seconds = Math.max(0, Math.ceil((deadline - Date.now() - clockOffset) / 1000))
  const time = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
  if (dom.timer.textContent !== time) dom.timer.textContent = time
  dom.timer.classList.toggle('urgent', seconds <= 10 && state?.phase === 'recruit')
}

function renderTurn(state: Snapshot) {
  const player = ownPlayer(state)
  const liveHumans = state.players.filter(other => other.kind === 'human' && other.rank === null)
  const stillIn = player?.kind === 'human' && player.rank === null
  const canAdvance = player?.kind === 'human' && player.rank !== null && state.you.seat === HOST_SEAT && !liveHumans.length
  const waiting = liveHumans.filter(other => !other.ready).length
  dom.ready.hidden = state.phase !== 'recruit' || (!stillIn && !canAdvance)
  dom.ready.disabled = !canInteract() || (player?.ready === true && !canAdvance)
  dom.readyLabel.textContent = canAdvance ? '开始下一场' : player?.ready ? '已结束招募' : '结束招募'

  let hint: string
  if (state.phase === 'finished') hint = player?.rank ? `本局名次 · 第 ${player.rank} 名` : '本局结束'
  else if (state.phase === 'combat') hint = player?.rank ? '你已淘汰，仍可观看余下战斗。' : '战斗结束后自动进入下一回合。'
  else if (canAdvance) hint = '场上只剩 AI，你可以开始下一场战斗。'
  else if (!stillIn) hint = '你已淘汰，仍可观看余下战斗。'
  else if (player.ready) hint = waiting ? `阵容已锁定，等待其余 ${waiting} 位真人结束招募。` : '阵容已锁定，等待开战。'
  else hint = '结束招募后将锁定阵容，倒计时归零时自动开战。'
  if (dom.hint.textContent !== hint) dom.hint.textContent = hint
}

function renderBattle(state?: Snapshot) {
  const player = state && ownPlayer(state)
  const gold = state?.you.gold ?? economy.startingGold
  const enabled = canRecruit()
  const fighting = state?.phase === 'combat'
  const finished = state?.phase === 'finished'
  if (player?.ready || player?.rank || !state) selectedId = selectedDrag = undefined
  const selected = state && ([...state.you.board, ...state.you.bench].find(unit => unit?.id === selectedId) ?? undefined)
  if (!selected) selectedId = undefined
  scene?.setSelected(selectedSlot())

  dom.phase.textContent = state
    ? `第 ${state.round} 回合 · ${finished ? '结算完成' : fighting ? '战斗' : '招募'}`
    : '阵容预览'
  dom.phase.classList.toggle('combat', fighting)
  if (fighting && state.battle) {
    const battle = state.battle
    const name = (seat: number) => seat === state.you.seat && battle.ghostSeat !== seat ? '你'
      : state.players.find(player => player.seat === seat)?.name ?? '对手'
    const left = name(battle.leftSeat)
    const right = name(battle.rightSeat)
    dom.caption.textContent = `${left} 对阵 ${right}${battle.ghostSeat === null ? '' : ' · 包含淘汰者幻影'}`
  } else {
    dom.caption.textContent = ''
  }
  dom.turnAction.hidden = !state
  if (state) {
    renderPlayers(state)
    renderTurn(state)
  }
  dom.tier.textContent = tiers[(player?.tier ?? 1) - 1]
  dom.gold.lastChild!.textContent = ` ${gold} 金币`
  dom.upgrade.textContent = state?.you.upgradeCost === null ? '已满阶' : `升阶 ${state?.you.upgradeCost ?? economy.upgrade[0]}`
  dom.upgrade.disabled = !enabled || state?.you.upgradeCost === null || gold < (state?.you.upgradeCost ?? 0)
  dom.reroll.disabled = !enabled || gold < economy.reroll
  dom.freeze.disabled = !enabled
  const frozen = state?.you.frozen ?? false
  dom.freeze.textContent = frozen ? '解冻' : '冻结'
  dom.freeze.setAttribute('aria-pressed', String(frozen))
  dom.playback.hidden = !fighting || !scene || lastReportRound === state.round
  dom.download.hidden = !replayAvailable && !(state && (state.round > 1 || finished))
  renderSlots(state?.you.board ?? previewBoard, enabled)
  renderShop(state?.you.shop, enabled, gold)
  renderBench(state?.you.bench ?? [], enabled)
  renderSelection(selected, enabled)
  updateTimer()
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
element('help').addEventListener('click', () => element<HTMLDialogElement>('help-dialog').showModal())
document.addEventListener('keydown', event => {
  if (event.key !== 'Escape' || !selectedId) return
  selectedId = undefined
  render()
})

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
