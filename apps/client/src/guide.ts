import { hasRace, minionRaces, recruitUnits } from '@autobattler/content'
import type { MinionRace } from '@autobattler/content'
import { HOST_SEAT } from '@autobattler/protocol'
import type { Command, LobbyCommand, LobbySnapshot, Snapshot } from '@autobattler/protocol'
import { unitPortrait } from './harbor-content'
import { raceNames, unitCardText, unitName } from './presentation'

const races: Record<MinionRace, { style: string; tip: string }> = {
  BEAST: { style: '拂树湾船队擅长运货、侦察和修理。', tip: '让驮手靠近护卫，修补工存活到返港才能修船。' },
  DEMON: { style: '赭岩渡船队靠账房和缆工调度补给。', tip: '账房返航后会追加补给，留意他面前的对位。' },
  DRAGON: { style: '双翼坡船队擅长争取先手和整备帆索。', tip: '引航员叠加先航值，把缆工放到两名队员中间。' },
  ELEMENTAL: { style: '回响坞船队可以在同一阵形兼顾整备、运货和修船。', tip: '让调律员贴邻最需要攻击增益的队员。' },
  MECHANICAL: { style: '铆灯城船队擅长修船和保护货舱。', tip: '使用护船员挡在维修工旁，留下维修人手返港。' },
  MURLOC: { style: '浅沙埠船队擅长增加交货上限。', tip: '浮筒搬运工存活后能多卸货，记得在出航前备足货箱。' },
  NAGA: { style: '沉弦湾船队由测汐、修补和护卫配合。', tip: '同一艘船的瞭望值相加，测汐员能帮助队伍先出手。' },
  PIRATE: { style: '盘风台船队适合快速补给和主动突击。', tip: '先让货商积累补给，再为前哨添置战术牌。' },
  QUILBOAR: { style: '赤晶关船队擅长护航和整备。', tip: '在第 6、7 号舱位安排耐久较高的队员完成护送。' },
  UNDEAD: { style: '长灯岸船队靠灯号交接维持补给和货运。', tip: '冷灯接力队员要活着返港才能多交货。' },
}

const steps = [
  { id: 'hero', title: '锁定船长', hint: '查看候选的技能，选择一名船长。' },
  { id: 'contract', title: '选择航运合约', hint: '查看交货和护送目标，选定本轮合约。' },
  { id: 'buy', title: '招募队员', hint: '点「招募」让队员进入待命区，同时获得货箱或战术牌。' },
  { id: 'play', title: '派队员上船', hint: '把待命队员拖到空舱位，或点选队员后选择空位。' },
  { id: 'move', title: '调整舱位', hint: '把已上阵的队员拖到另一个舱位。' },
  { id: 'ready', title: '出航', hint: '确认阵容和合约，点「出航」。' },
  { id: 'refresh', title: '请求补货', hint: '花 2 点补给更换当前补给包。' },
] as const

type Step = (typeof steps)[number]['id']
type PracticeHint = { text: string; target?: string }

const commandSteps: Partial<Record<(Command | LobbyCommand)['type'], readonly Step[]>> = {
  ChooseHero: ['hero'], ChooseOption: ['contract'], BuyUnit: ['buy'], BuyAndPlayUnit: ['buy', 'play'], PlayUnit: ['play'], MoveUnit: ['move'],
  Ready: ['ready'], RerollShop: ['refresh'],
}

const storageKey = 'star-harbor-voyage-guide-v1'

function readPractice(): { enabled: boolean; completed: Set<Step> } {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) ?? 'null')
    return {
      enabled: saved?.enabled === true,
      completed: new Set(steps.filter(({ id }) => Array.isArray(saved?.completed) && saved.completed.includes(id)).map(({ id }) => id)),
    }
  } catch {
    return { enabled: false, completed: new Set() }
  }
}

export function createGuide(dialog: HTMLDialogElement, renderGame: () => void, createRoom: () => void,
  pulseActionGuide: (box: HTMLElement) => void) {
  const raceList = dialog.querySelector('.guide-race-list')!
  const raceDetail = dialog.querySelector<HTMLElement>('.guide-race-detail')!
  const raceTitle = dialog.querySelector('#guide-race-title')!
  const raceStatus = dialog.querySelector<HTMLElement>('#guide-race-status')!
  const raceStyle = dialog.querySelector('#guide-race-style')!
  const raceTip = dialog.querySelector('#guide-race-tip')!
  const art = dialog.querySelector<HTMLImageElement>('#guide-example-art')!
  const exampleTier = dialog.querySelector('#guide-example-tier')!
  const exampleName = dialog.querySelector('#guide-example-name')!
  const exampleRules = dialog.querySelector('#guide-example-rules')!
  const practiceProgress = dialog.querySelector('#guide-practice-progress')!
  const practiceIntro = dialog.querySelector('#guide-practice-intro')!
  const stepList = dialog.querySelector('#guide-steps')!
  const start = dialog.querySelector<HTMLButtonElement>('#guide-start')!
  const stop = dialog.querySelector<HTMLButtonElement>('#guide-stop')!
  const headerButton = document.querySelector<HTMLButtonElement>('#help')!
  const homeButton = document.querySelector<HTMLButtonElement>('#home-guide')!
  const template = document.querySelector<HTMLTemplateElement>('#guide-coach-template')!
  const coach = template.content.firstElementChild!.cloneNode(true) as HTMLElement
  const coachProgress = coach.querySelector('#guide-coach-progress')!
  const coachHint = coach.querySelector('#guide-coach-hint')!
  const coachPause = coach.querySelector<HTMLButtonElement>('#guide-coach-pause')!
  const tabs = Array.from(dialog.querySelectorAll<HTMLButtonElement>('[role="tab"]'))
  let currentTab = tabs[0]
  let selectedRace: MinionRace = minionRaces[0]
  let activeRaces: readonly MinionRace[] = []
  let highlights: HTMLElement[] = []
  let canCreate = false
  const practice = readPractice()

  function savePractice() {
    try {
      localStorage.setItem(storageKey, JSON.stringify({ enabled: practice.enabled, completed: [...practice.completed] }))
    } catch {
      // Keep progress for the current page when storage is unavailable.
    }
  }

  function selectTab(tab: HTMLButtonElement) {
    currentTab = tab
    for (const button of tabs) {
      const selected = button === tab
      button.setAttribute('aria-selected', String(selected))
      button.tabIndex = selected ? 0 : -1
      document.getElementById(button.getAttribute('aria-controls')!)!.hidden = !selected
    }
  }

  for (const tab of tabs) {
    tab.addEventListener('click', () => selectTab(tab))
    tab.addEventListener('keydown', event => {
      const i = tabs.indexOf(tab)
      let next: HTMLButtonElement
      switch (event.key) {
        case 'ArrowLeft': next = tabs.at(i - 1)!; break
        case 'ArrowRight': next = tabs[(i + 1) % tabs.length]; break
        case 'Home': next = tabs[0]; break
        case 'End': next = tabs[tabs.length - 1]; break
        default: return
      }
      event.preventDefault()
      selectTab(next)
      next.focus()
    })
  }

  const raceButtons = minionRaces.map(race => {
    const button = document.createElement('button')
    button.type = 'button'
    button.className = 'guide-race-button'
    button.dataset.race = race
    button.setAttribute('aria-controls', raceDetail.id)
    const name = document.createElement('strong')
    name.textContent = raceNames[race]
    const status = document.createElement('small')
    button.append(name, status)
    button.addEventListener('click', () => selectRace(race))
    raceList.append(button)
    return { race, button, status }
  })

  function renderRaceStatus() {
    for (const { race, button, status } of raceButtons) {
      button.setAttribute('aria-pressed', String(race === selectedRace))
      status.textContent = !activeRaces.length ? '' : activeRaces.includes(race) ? '本局开放' : '本局未开放'
    }
    raceStatus.hidden = !activeRaces.length
    raceStatus.textContent = activeRaces.includes(selectedRace) ? '本局开放' : '本局未开放'
  }

  function selectRace(race: MinionRace) {
    selectedRace = race
    const lesson = races[race]
    const unit = recruitUnits.find(entry => hasRace(entry, race))!
    const portrait = unitPortrait(unit.id)
    raceDetail.dataset.race = race
    raceTitle.textContent = raceNames[race]
    raceStyle.textContent = lesson.style
    raceTip.textContent = lesson.tip
    art.hidden = !portrait
    if (portrait) art.src = portrait
    else art.removeAttribute('src')
    const view = { id: unit.id, unitId: unit.id, attack: unit.attack, health: unit.health, golden: false, keywords: unit.keywords ?? [] }
    exampleTier.textContent = `${unit.tier} 阶示例队员`
    exampleName.textContent = unitName(view)
    exampleRules.textContent = unitCardText(view).join(' ')
    renderRaceStatus()
  }

  function open(race?: MinionRace) {
    if (race) {
      selectRace(race)
      selectTab(tabs[1])
    } else if (!art.hasAttribute('src')) {
      selectRace(activeRaces[0] ?? selectedRace)
    }
    if (!dialog.open) dialog.showModal()
    currentTab.focus()
  }

  const stepRows = steps.map(({ id, title, hint }) => {
    const item = document.createElement('li')
    const heading = document.createElement('strong')
    heading.textContent = title
    const status = document.createElement('span')
    const instruction = document.createElement('p')
    instruction.textContent = hint
    item.append(heading, status, instruction)
    stepList.append(item)
    return { id, item, status }
  })

  function complete(ids: readonly Step[]) {
    const before = practice.completed.size
    for (const id of ids) practice.completed.add(id)
    if (practice.completed.size !== before) savePractice()
  }

  function record(command: Command | LobbyCommand) {
    if (!practice.enabled) return
    const ids = commandSteps[command.type]
    if (ids) complete(ids)
  }

  function getHint(state: LobbySnapshot | Snapshot, canRecruit: boolean): PracticeHint {
    if (practice.completed.size === steps.length) return { text: '操作练习已完成。' }
    if (state.type === 'Lobby') {
      if (state.you.seat !== HOST_SEAT) return { text: '等待房主开始对局。' }
      if (state.players.some(player => player.kind === 'human' && !player.joined)) {
        return { text: '等真人入座，或将空的真人席位切换为 AI。' }
      }
      return { text: '准备好后点「开始对局」。', target: '#start:enabled' }
    }
    if (state.phase === 'heroSelect') return state.you.heroSelection?.selectedId
      ? { text: '船长已锁定，等待招募开始。' }
      : { text: '选一名候选船长，查看技能后点「锁定船长」。', target: '#confirm-hero:enabled, .hero-cards:not(:has([aria-pressed="true"])) .hero-card:enabled' }
    if (state.phase === 'finished') return { text: '本局已结束，可在下一局继续练习。' }
    const player = state.players.find(({ seat }) => seat === state.you.seat)
    if (player?.rank) return { text: '你已出局，可在下一局继续练习。' }
    if (state.phase === 'combat') return { text: '队员会自动交战。战斗结束后继续练习。' }
    if (state.you.choice) return { text: '选择交货或护送合约。', target: '#choice-options button:enabled' }
    if (!canRecruit) return { text: player?.ready ? '船队已就绪，等待出航。' : '可以操作时继续练习。' }

    const ready = '#ready:enabled'
    if (document.querySelector('#placement[data-targeting]:not([hidden]), #hero-power-targets:not([hidden])')) {
      return { text: '点高亮的目标完成当前操作，也可以取消后继续练习。' }
    }
    const board = '#slots .board-seat.occupied:enabled'
    const bench = '#bench [data-recruit-id]:enabled'
    const drop = '#slots :is(.placement-open, .play-target):enabled'
    const moveFrom = '#slots .board-seat[aria-pressed="true"]'
    const directPlay = '#shop-items .shop-play:enabled'
    const hasBenchUnit = state.you.bench.length > 0
    const hasBoardUnit = state.you.board.some(Boolean)
    const play = document.querySelector(drop) ? drop : hasBenchUnit && state.you.board.includes(null) ? bench : directPlay
    const available: Partial<Record<Step, string>> = {
      buy: hasBenchUnit && !practice.completed.has('play') ? undefined : '#shop-items .shop-buy:enabled', play,
      move: document.querySelector(moveFrom) ? '#slots .board-seat:enabled:not([aria-pressed="true"])' : board,
      ready: hasBoardUnit && state.round === 1 ? ready : undefined,
      refresh: '#reroll:enabled',
    }
    for (const { id, hint } of steps) {
      const target = available[id]
      if (!practice.completed.has(id) && target && document.querySelector(target)) {
        const text = target === directPlay ? '点「招募并上场」，直接派一名新的队员上场。' : hint
        return { text, target }
      }
    }
    if (!practice.completed.has('ready') && hasBoardUnit) return { text: steps[5].hint, target: ready }
    return { text: '可以继续补强阵容。准备好后出航，下一轮接着练习。', target: ready }
  }

  function sync(state: LobbySnapshot | Snapshot | undefined, coachHost: HTMLElement | undefined, canRecruit: boolean, roomAvailable: boolean) {
    canCreate = roomAvailable
    const inMatch = state?.type === 'Snapshot'
    const nextRaces = inMatch ? state.activeRaces : []
    if (activeRaces.join() !== nextRaces.join()) {
      activeRaces = nextRaces
      renderRaceStatus()
    }
    const count = practice.completed.size
    const finished = count === steps.length
    const progress = `${count} / ${steps.length}`
    practiceProgress.textContent = `${progress} 项已完成`
    for (const { id, item, status } of stepRows) {
      const done = practice.completed.has(id)
      item.toggleAttribute('data-complete', done)
      status.textContent = done ? '已完成' : '待练习'
    }
    practiceIntro.textContent = canCreate
      ? '可以创建房间与 AI 对局。操作成功后会记录练习进度，完成顺序不限。'
      : '操作成功后会记录练习进度，完成顺序不限。查看引导时，对局仍会计时。'
    stop.hidden = !practice.enabled
    start.textContent = canCreate ? (finished ? '建房重新练习' : '建房开始练习')
      : finished ? '重新练习' : practice.enabled ? '继续练习' : '开启操作提示'

    for (const target of highlights) target.removeAttribute('data-guide-target')
    highlights = []
    const wasHidden = coach.hidden
    coach.hidden = !practice.enabled || !coachHost || !state
    if (coach.hidden || !coachHost || !state) return
    if (coach.parentElement !== coachHost) coachHost.append(coach)
    const { text, target } = getHint(state, canRecruit)
    if (coachProgress.textContent !== progress) coachProgress.textContent = progress
    const hintChanged = coachHint.textContent !== text
    if (hintChanged) coachHint.textContent = text
    if (wasHidden || hintChanged) pulseActionGuide(coach)
    if (target) {
      highlights = Array.from(document.querySelectorAll(target))
      for (const control of highlights) control.setAttribute('data-guide-target', '')
    }
  }

  function pause() {
    practice.enabled = false
    savePractice()
    renderGame()
  }

  start.addEventListener('click', () => {
    if (practice.completed.size === steps.length) practice.completed.clear()
    practice.enabled = true
    savePractice()
    dialog.close()
    if (canCreate) createRoom()
    else renderGame()
  })
  stop.addEventListener('click', () => {
    pause()
    start.focus()
  })
  coachPause.addEventListener('click', () => {
    pause()
    headerButton.focus({ preventScroll: true })
  })
  headerButton.addEventListener('click', () => open())
  homeButton.addEventListener('click', () => open())
  headerButton.disabled = homeButton.disabled = false
  return { open, record, sync }
}
