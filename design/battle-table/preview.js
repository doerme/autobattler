const options = {
  table: '铜边斜面棋桌，上下英雄牌对齐各自阵容。攻击与受击位置用不同颜色描边。',
  tactics: '两位英雄并列，十四格数值对齐。棋子冲锋时，攻击和生命仍在原站位读取。',
  cinema: '场景插画铺满战区，英雄信息贴边，放大棋子并为攻击路径留出空间。',
}

const warbands = {
  enemy: [
    ['BG26_ICC_027', '旧翊', 13, 18],
    ['BG25_005', '冰肚', 20, 24],
    ['BG24_009', '墨弥', 11, 16],
    ['BG25_001', '不迟', 18, 22],
    ['BG26_GIL_616', '节青', 16, 19],
    ['BG_DMF_533', '焰杏', 15, 25],
    ['BG26_ICC_028', '星泽', 9, 13],
  ],
  own: [
    ['BG19_010', '枝铃', 21, 25],
    ['BG24_300', '珀宁', 24, 29],
    ['BG_GVG_113', '断衡', 14, 27],
    ['BGS_123', '羽禾', 16, 20],
    ['BGS_071', '小铆', 12, 17],
    ['BG_UNG_073', '沙沙', 10, 16],
    ['BGS_019', '小炭', 17, 21],
  ],
}

const preview = document.querySelector('.preview')
const tabs = [...document.querySelectorAll('[role="tab"]')]
const panels = [...document.querySelectorAll('[role="tabpanel"]')]
const eventText = document.querySelector('#event-text')
const speedButton = document.querySelector('#speed')
const replayButton = document.querySelector('#replay')
const skipButton = document.querySelector('#skip')
const prefersReducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
const direction = document.querySelector('#direction')
const damage = 14
let speed = 1
let playback
let impactTimer

function stats(attack, health) {
  const badges = document.createElement('span')
  badges.className = 'card-stats'
  badges.dataset.statLayout = 'compact'
  if (attack !== undefined) badges.append(stat('attack', '攻击力', attack))
  badges.append(stat('health', '生命值', health))
  return badges
}

function stat(key, label, value) {
  const badge = document.createElement('span')
  badge.className = `card-stat card-stat--${key}`
  badge.setAttribute('role', 'group')
  badge.setAttribute('aria-label', `${label} ${value}`)
  badge.innerHTML = '<span class="card-stat-badge"><span class="card-stat-icon" aria-hidden="true"></span><span class="card-stat-value" aria-hidden="true"></span></span>'
  badge.querySelector('.card-stat-value').textContent = value
  return badge
}

for (const [team, health, armor] of [['enemy', 19, 3], ['own', 24, 6]]) {
  const hero = document.querySelector(`.hero[data-team="${team}"] .hero-vitals`)
  const armorBadge = document.createElement('span')
  armorBadge.className = 'armor'
  armorBadge.textContent = `甲 ${armor}`
  armorBadge.setAttribute('aria-label', `护甲 ${armor}`)
  hero.append(stats(undefined, health), armorBadge)

  const line = document.querySelector(`.line[data-team="${team}"]`)
  warbands[team].forEach(([id, name, attack, health]) => {
    const unit = document.createElement('li')
    unit.className = 'unit'
    const figure = document.createElement('span')
    figure.className = 'figure'
    const image = new Image(240, 300)
    image.src = `../star-harbor-cards/portraits/${id}.jpg`
    image.alt = ''
    figure.append(image)
    const well = document.createElement('span')
    well.className = 'well'
    well.setAttribute('aria-hidden', 'true')
    const title = document.createElement('span')
    title.className = 'unit-title'
    title.textContent = name
    if (id === 'BG_GVG_113') unit.dataset.action = 'attacker'
    if (id === 'BG25_001') unit.dataset.action = 'target'
    if (id === 'BG25_005' || id === 'BG24_300') unit.dataset.golden = ''
    if (id === 'BGS_071') {
      unit.dataset.keyword = 'shield'
      const status = document.createElement('span')
      status.className = 'unit-status'
      status.textContent = '圣盾'
      title.append(status)
    }
    unit.append(figure, well, title, stats(attack, health))
    line.append(unit)
  })
}

const attacker = document.querySelector('[data-action="attacker"] .figure')
const defender = document.querySelector('[data-action="target"] .figure')
const defenderHealth = defender.closest('.unit').querySelector('.card-stat--health')
const initialHealth = Number(defenderHealth.querySelector('.card-stat-value').textContent)
const damageMarker = document.createElement('span')
damageMarker.className = 'damage'
damageMarker.textContent = `−${damage}`
damageMarker.setAttribute('aria-hidden', 'true')
defender.append(damageMarker)

function setBeat(beat) {
  const impact = beat === 'impact'
  preview.dataset.beat = beat
  const health = initialHealth - (impact ? damage : 0)
  defenderHealth.setAttribute('aria-label', `生命值 ${health}`)
  defenderHealth.querySelector('.card-stat-value').textContent = health
  damageMarker.hidden = !impact
  const message = impact ? `断衡命中不迟，造成 ${damage} 点伤害` : '断衡攻击不迟'
  if (eventText.textContent !== message) eventText.textContent = message
}

function finish() {
  clearTimeout(impactTimer)
  playback?.cancel()
  playback = undefined
  setBeat('impact')
  skipButton.disabled = true
}

function replay() {
  finish()
  setBeat('strike')
  skipButton.disabled = false
  const duration = 920 / speed
  if (prefersReducedMotion.matches) {
    impactTimer = setTimeout(finish, duration * .55)
    return
  }
  const from = attacker.getBoundingClientRect()
  const to = defender.getBoundingClientRect()
  const x = (to.left - from.left) * .88
  const y = (to.top - from.top) * .78
  playback = attacker.animate([
    { transform: 'translate(0, 0)', offset: 0 },
    { transform: 'translate(-4px, 6px) scale(.96)', offset: .24, easing: 'cubic-bezier(.46, 0, .8, .54)' },
    { transform: `translate(${x}px, ${y}px) scale(1.13)`, offset: .55, easing: 'cubic-bezier(.2, .65, .3, 1)' },
    { transform: 'translate(0, 0)', offset: 1 },
  ], { duration })
  impactTimer = setTimeout(() => setBeat('impact'), duration * .55)
  playback.onfinish = finish
}

function select(tab) {
  finish()
  const id = tab.getAttribute('aria-controls')
  for (const item of tabs) {
    item.setAttribute('aria-selected', String(item === tab))
    item.tabIndex = item === tab ? 0 : -1
  }
  preview.dataset.design = tab.dataset.design
  direction.textContent = options[tab.dataset.design]
  document.getElementById(id).append(preview)
  for (const panel of panels) panel.hidden = panel.id !== id
}

for (const [index, tab] of tabs.entries()) {
  tab.addEventListener('click', () => select(tab))
  tab.addEventListener('keydown', event => {
    const next = {
      ArrowLeft: (index + tabs.length - 1) % tabs.length,
      ArrowRight: (index + 1) % tabs.length,
      Home: 0,
      End: tabs.length - 1,
    }[event.key]
    if (next === undefined) return
    event.preventDefault()
    select(tabs[next])
    tabs[next].focus()
  })
}

speedButton.addEventListener('click', () => {
  speed = speed === 1 ? 2 : 1
  speedButton.textContent = `${speed}×`
  speedButton.setAttribute('aria-label', `切换倍速，当前${speed === 1 ? '一' : '两'}倍速`)
  if (!skipButton.disabled) replay()
})
replayButton.addEventListener('click', replay)
skipButton.addEventListener('click', finish)
prefersReducedMotion.addEventListener('change', finish)
select(tabs.find(tab => tab.getAttribute('aria-selected') === 'true'))
