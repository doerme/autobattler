import './style.css'
import { CONTENT_VERSION, economy, units } from '@autobattler/content'
import { BOARD_SIZE, PROTOCOL_VERSION, serverMessageSchema, sessionSchema } from '@autobattler/protocol'
import type { BattleView, Command, Session, Snapshot, UnitView } from '@autobattler/protocol'
import { BattleScene } from './scene'

function element<T extends HTMLElement = HTMLElement>(id: string): T {
  return document.getElementById(id) as T
}

const dom = {
  phase: element('phase'), timer: element('timer'), playback: element('playback'),
  speed: element<HTMLButtonElement>('speed'), skip: element<HTMLButtonElement>('skip'),
  scene: element('scene'), fallback: element('scene-fallback'), caption: element('stage-caption'), slots: element('slots'),
  connection: element('connection'), start: element<HTMLButtonElement>('start'), ready: element<HTMLButtonElement>('ready'),
  hint: element('turn-hint'), players: element('players'), alive: element('alive'), selection: element('selection'),
  bench: element('bench'), benchCount: element('bench-count'), tier: element('tier'), gold: element('gold'),
  reroll: element<HTMLButtonElement>('reroll'), upgrade: element<HTMLButtonElement>('upgrade'),
  freeze: element<HTMLButtonElement>('freeze'), shopItems: element('shop-items'), download: element<HTMLButtonElement>('download'),
  report: element('report'), notice: element('notice'),
}

const playerPreview = ['你', '铸匠布林', '巡林者维拉', '守夜人奥伦'].map((name, seat) => ({
  name, seat, health: economy.startingHealth, tier: 1, rank: null,
}))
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
let socket: WebSocket | undefined
let session = readSession()
let snapshot: Snapshot | undefined
let joined = false
let selectedId: string | undefined
let selectedDrag: string | undefined
let pending: string | undefined
let battlePhase: number | undefined
let speed = 1
let replayAvailable = false
let lastReportRound = 0
let pendingReport: { round: number; text: string } | undefined
let retryDelay = 500
let clockOffset = 0
let noticeTimer: number | undefined
let pendingTimer: number | undefined
let creating = false
let scene: BattleScene | undefined

try {
  scene = new BattleScene(dom.scene, onSlot)
  scene.setBoard(previewBoard)
} catch (error) {
  console.warn('3D scene unavailable.', error)
  dom.fallback.hidden = false
}

function readSession(): Session | undefined {
  try {
    const parsed = sessionSchema.safeParse(JSON.parse(sessionStorage.getItem(storageKey) ?? 'null'))
    return parsed.success ? parsed.data : undefined
  } catch {
    return undefined
  }
}

function saveSession(value?: Session) {
  session = value
  try {
    if (value) sessionStorage.setItem(storageKey, JSON.stringify(value))
    else sessionStorage.removeItem(storageKey)
  } catch {
    // The match still works when this browser disables storage.
  }
}

function notify(message: string) {
  dom.notice.textContent = message
  dom.notice.hidden = false
  window.clearTimeout(noticeTimer)
  noticeTimer = window.setTimeout(() => { dom.notice.hidden = true }, 3800)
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

function send(command: Command) {
  if (!snapshot || !joined || socket?.readyState !== WebSocket.OPEN || pending || snapshot.phase !== 'recruit') return
  pending = Array.from(crypto.getRandomValues(new Uint8Array(16)), byte => byte.toString(16).padStart(2, '0')).join('')
  socket.send(JSON.stringify({ type: 'Command', commandId: pending, phaseId: snapshot.phaseId, command }))
  pendingTimer = window.setTimeout(() => {
    clearPending()
    socket?.close()
  }, 5000)
  render()
}

async function startMatch() {
  if (creating) return
  creating = true
  render()
  try {
    const response = await fetch('/api/rooms', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}',
    })
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    const value = sessionSchema.parse(await response.json())
    clearPending()
    saveSession(value)
    snapshot = undefined
    selectedId = undefined
    battlePhase = undefined
    replayAvailable = false
    lastReportRound = 0
    pendingReport = undefined
    dom.report.textContent = '首场战斗结束后显示对局结果。'
    scene?.setBoard(Array<null>(BOARD_SIZE).fill(null))
    retryDelay = 500
    connect(value)
  } catch (error) {
    console.warn('Could not create a match.', error)
    notify('创建训练对局失败，请检查服务连接后重试。')
  } finally {
    creating = false
    render()
  }
}

function connect(value: Session) {
  socket?.close()
  joined = false
  connection('连接中')
  const endpoint = new URL(`/ws/${value.roomId}`, location.href)
  endpoint.protocol = endpoint.protocol === 'https:' ? 'wss:' : 'ws:'
  const ws = new WebSocket(endpoint)
  socket = ws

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
      notify(message.message)
      return
    }
    if (message.type === 'Receipt') {
      if (message.commandId === pending) clearPending()
      if (!message.accepted) notify(message.reason)
      render()
      return
    }
    if (message.contentVersion !== CONTENT_VERSION) {
      connection('请刷新以更新内容版本')
      return
    }
    clockOffset = message.serverTime - Date.now()
    retryDelay = 500
    joined = true
    connection('已连接', true)
    snapshot = message
    syncArena(message)
    render()
  })

  ws.addEventListener('close', event => {
    if (socket !== ws) return
    clearPending()
    joined = false
    if ([1008, 4001, 4003, 4004, 4401, 4404].includes(event.code)) {
      saveSession()
      snapshot = undefined
      selectedId = undefined
      pendingReport = undefined
      replayAvailable = false
      lastReportRound = 0
      dom.report.textContent = '首场战斗结束后显示对局结果。'
      scene?.setBoard(previewBoard)
      connection()
      notify('当前对局已关闭，可以重新开始训练。')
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
      if (snapshot?.phaseId !== state.phaseId) return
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
    const rank = state.players[state.you.seat].rank
    dom.report.textContent = rank === 1 ? '你夺得了第一名。' : `本局结束，你获得第 ${rank} 名。`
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
  return joined && !!snapshot && snapshot.phase === 'recruit' && snapshot.players[snapshot.you.seat].rank === null &&
    socket?.readyState === WebSocket.OPEN
}

function selectedSlot(): number | undefined {
  const slot = selectedId ? snapshot?.you.board.findIndex(unit => unit?.id === selectedId) : undefined
  return slot !== undefined && slot >= 0 ? slot : undefined
}

function onSlot(slot: number) {
  if (!canRecruit() || !snapshot || pending) return
  const slotUnit = snapshot.you.board[slot]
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
  if (!selectedDrag || !canRecruit() || pending) return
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

function renderPlayers(players: Snapshot['players']) {
  dom.players.replaceChildren(...players.map(player => {
    const row = document.createElement('li')
    row.className = 'player'
    row.classList.toggle('you', player.seat === 0)
    if (player.health === 0) row.classList.add('eliminated')
    const insignia = document.createElement('span')
    insignia.className = `insignia seat-${player.seat}`
    insignia.textContent = ['♜', '◆', '✦', '◇'][player.seat]
    insignia.setAttribute('aria-hidden', 'true')
    const info = document.createElement('div')
    const name = document.createElement('strong')
    name.textContent = player.name
    const tier = document.createElement('small')
    tier.textContent = player.rank ? `第 ${player.rank} 名` : tiers[player.tier - 1]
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
  const deadline = snapshot?.deadline ?? null
  dom.timer.hidden = deadline === null
  if (deadline === null) return
  const seconds = Math.max(0, Math.ceil((deadline - Date.now() - clockOffset) / 1000))
  const time = `0:${String(seconds).padStart(2, '0')}`
  if (dom.timer.textContent !== time) dom.timer.textContent = time
  dom.timer.classList.toggle('urgent', seconds <= 10 && snapshot?.phase === 'recruit')
}

function render() {
  const state = snapshot
  const player = state?.players[state.you.seat]
  const gold = state?.you.gold ?? economy.startingGold
  const active = canRecruit()
  const enabled = active && !pending
  const canReady = joined && state?.phase === 'recruit' && socket?.readyState === WebSocket.OPEN
  const fighting = state?.phase === 'combat'
  const finished = state?.phase === 'finished'
  const selected = state ? [...state.you.board, ...state.you.bench].find(unit => unit?.id === selectedId) ?? undefined : undefined
  if (!selected) selectedId = undefined
  scene?.setSelected(selectedSlot())

  dom.phase.textContent = state
    ? `第 ${state.round} 回合 · ${finished ? '结算完成' : fighting ? '战斗' : '招募'}`
    : '阵容预览'
  dom.phase.classList.toggle('combat', fighting)
  if (fighting && state.battle) {
    const battle = state.battle
    const left = state.players[battle.leftSeat].name
    const right = state.players[battle.rightSeat].name
    dom.caption.textContent = `${left} 对阵 ${right}${battle.ghostSeat === null ? '' : ' · 包含淘汰者幻影'}`
  } else {
    dom.caption.textContent = state ? (finished ? '' : '随从按站位轮流出手') : '选择「开始训练」加入对局'
  }
  dom.start.hidden = !!session && !finished
  dom.start.disabled = creating
  dom.start.firstChild!.textContent = finished ? '再来一局 ' : '开始训练 '
  dom.ready.hidden = !session || finished
  dom.ready.disabled = !canReady || !!pending
  dom.ready.firstChild!.textContent = player?.rank ? '开始下一场 ' : '结束招募 '
  dom.hint.textContent = finished ? `本局名次 · 第 ${player?.rank} 名` : !state ? '一人对战三名酒馆机器人' :
    fighting ? '战斗结算后自动进入下一回合' : player?.rank ? '你已淘汰，仍可观看余下战斗' : '完成摆位后即可开战'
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
  renderPlayers(state?.players ?? playerPreview)
  renderSlots(state?.you.board ?? previewBoard, enabled)
  renderShop(state?.you.shop, enabled, gold)
  renderBench(state?.you.bench ?? [], enabled)
  renderSelection(selected, enabled)
  updateTimer()
}

dom.scene.addEventListener('dragover', event => { if (selectedDrag) event.preventDefault() })
dom.scene.addEventListener('drop', event => {
  event.preventDefault()
  const slot = scene?.slotAt(event.clientX, event.clientY)
  if (slot !== undefined) dropOn(slot)
})
dom.start.addEventListener('click', () => { void startMatch() })
dom.ready.addEventListener('click', () => send({ type: 'Ready' }))
dom.reroll.addEventListener('click', () => send({ type: 'RerollShop' }))
dom.upgrade.addEventListener('click', () => send({ type: 'UpgradeTavern' }))
dom.freeze.addEventListener('click', () => send({ type: 'SetShopFrozen', frozen: !(snapshot?.you.frozen ?? false) }))
dom.speed.addEventListener('click', () => {
  speed = speed === 1 ? 2 : 1
  dom.speed.textContent = `${speed}×`
  scene?.setSpeed(speed)
})
dom.skip.addEventListener('click', () => scene?.skip())
dom.download.addEventListener('click', async () => {
  if (!session) return
  try {
    const response = await fetch(`/api/rooms/${session.roomId}/replay`, { headers: { Authorization: `Bearer ${session.token}` } })
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    const url = URL.createObjectURL(await response.blob())
    const link = document.createElement('a')
    link.download = `炉火战团-${session.roomId}.json`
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

render()
window.setInterval(updateTimer, 200)
if (session) connect(session)
