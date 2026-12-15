import { minionRaces, units } from '@autobattler/content'
import type { MinionRace } from '@autobattler/content'
import { HOST_SEAT } from '@autobattler/protocol'
import type { Command, LobbyCommand, LobbySnapshot, Snapshot } from '@autobattler/protocol'
import { unitPortrait } from './harbor-content'
import { raceNames, unitCardText, unitName } from './presentation'

const races: Record<MinionRace, { example: string; style: string; tip: string }> = {
  BEAST: { example: 'BG_EX1_531', style: '靠亡语带来增援，也能在同伴阵亡后成长。', tip: '让亡语能带来增援的队员先出手，给增援留空位，把靠阵亡成长的队员放在后面。' },
  DEMON: { example: 'BG24_009', style: '吞食招募所里的队员来获得属性，部分效果会消耗英雄生命。', tip: '先看清卡牌扣的是金币还是生命。能强化招募所的队员，也能让吞食效果获得更多属性。' },
  DRAGON: { example: 'BGS_019', style: '用战斗开始效果和持续增益成长，不少效果会随己方龙裔数量提升。', tip: '搭配能强化其他龙裔的队员。留意「战斗开始时」与「回合结束时」的触发时机。' },
  ELEMENTAL: { example: 'BGS_120', style: '反复招募与遣返元灵，让新队员上场，触发其他元灵的成长效果。有些元灵还能让刷新变便宜。', tip: '先上能因元灵上场而成长的队员，再打出其他元灵。' },
  MECHANICAL: { example: 'BGS_071', style: '用圣盾抵挡伤害，靠机偶增援恢复圣盾，也能利用磁力合体。', tip: '让能重新获得圣盾的机偶先出手，再靠其他队员的亡语让机偶登场。普通磁力合体需要留一个空位。' },
  MURLOC: { example: 'BG_BT_010', style: '通过战吼强化一整排贝民，后期还可以用剧毒对付高生命敌人。', tip: '先摆好受益的贝民，再上场触发群体战吼。剧毒需要实际造成伤害，圣盾可挡住这一击。' },
  NAGA: { example: 'BG23_009', style: '塑造法术提供临时强化，部分潮鳞能把增益留下，或在施法时成长。', tip: '每轮检查待命区里的临时法术，在结束招募前选好目标并施放。' },
  PIRATE: { example: 'BGS_049', style: '擅长通过招募与遣返赚取金币，也有队员会在攻击或上场时互相强化。', tip: '先看队员的遣返收益，再决定要腾哪个位置。额外金币可以用来补队员或升阶。' },
  QUILBOAR: { example: 'BG20_100', style: '生成并施放「赤晶」，给队员永久增加攻击和生命。', tip: '把赤晶用在打算长期保留的队员身上，或交给能从赤晶获得额外收益的晶角。' },
  UNDEAD: { example: 'BG25_008', style: '复生让队员再战一次，也能和亡语、阵亡成长相配合。', tip: '留心哪些增益能跨回合保留，并为亡语带来的增援和复生队员留出位置。' },
}

const steps = [
  { id: 'hero', title: '锁定英雄', hint: '选一名候选英雄，查看技能后点「锁定英雄」。已进入招募时，可留到下局练习。' },
  { id: 'buy', title: '招募队员', hint: '在招募所点「招募」，把一名队员放入待命区。' },
  { id: 'play', title: '派队员上场', hint: '把待命区队员拖到空位，或点选队员后选择空位。' },
  { id: 'move', title: '调整站位', hint: '把已上阵的队员拖到另一个站位。点击队员可查看详情。' },
  { id: 'freeze', title: '冻结招募所', hint: '点「冻结」保留剩下的队员，下轮仍可招募。再点一次可解冻。' },
  { id: 'ready', title: '结束招募', hint: '检查上场阵容，点「结束招募」，进入自动战斗。' },
  { id: 'upgrade', title: '提升招募所阶数', hint: '攒够本轮金币后点「升阶」，解锁更高阶的队员。' },
  { id: 'refresh', title: '刷新招募所', hint: '点「刷新」，更换招募所提供的队员。' },
] as const

type Step = (typeof steps)[number]['id']
type PracticeHint = { text: string; target?: string }

const commandSteps: Partial<Record<(Command | LobbyCommand)['type'], readonly Step[]>> = {
  ChooseHero: ['hero'], BuyUnit: ['buy'], BuyAndPlayUnit: ['buy', 'play'], PlayUnit: ['play'], MoveUnit: ['move'],
  SetShopFrozen: ['freeze'], Ready: ['ready'], UpgradeTavern: ['upgrade'], RerollShop: ['refresh'],
}

const storageKey = 'star-harbor-guide-v1'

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
    const unit = units[lesson.example]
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
    if (!practice.enabled || (command.type === 'SetShopFrozen' && !command.frozen)) return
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
      ? { text: '英雄已锁定，等待招募开始。' }
      : { text: '选一名候选英雄，查看技能后点「锁定英雄」。', target: '#confirm-hero:enabled, .hero-cards:not(:has([aria-pressed="true"])) .hero-card:enabled' }
    if (state.phase === 'finished') return { text: '本局已结束，可在下一局继续练习。' }
    const player = state.players.find(({ seat }) => seat === state.you.seat)
    if (player?.rank) return { text: '你已出局，可在下一局继续练习。' }
    if (state.phase === 'combat') return { text: '队员会自动交战。战斗结束后继续练习。' }
    if (state.you.choice) return { text: '先完成当前选择，再继续练习。' }
    if (!canRecruit) return { text: player?.ready ? '阵容已锁定，等待开战。' : '可以操作时继续练习。' }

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
      freeze: state.you.frozen || !state.you.shop.some(Boolean) ? undefined : '#freeze:enabled',
      ready: hasBoardUnit && state.round === 1 ? ready : undefined,
      upgrade: '#upgrade:enabled', refresh: '#reroll:enabled',
    }
    for (const { id, hint } of steps) {
      const target = available[id]
      if (!practice.completed.has(id) && target && document.querySelector(target)) {
        const text = target === directPlay ? '点「招募并上场」，直接派一名新的队员上场。' : hint
        return { text, target }
      }
    }
    if (!practice.completed.has('ready') && hasBoardUnit) return { text: steps[5].hint, target: ready }
    return { text: '可以继续补强阵容。准备好后结束招募，下一轮接着练习。', target: ready }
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
