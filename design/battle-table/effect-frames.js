const frameVariants = [
  { id: 'outline', name: '整圈描边', detail: '连续亮线与内侧暗边' },
  { id: 'corners', name: '四角刻印' },
  { id: 'segments', name: '分段纹边', detail: '重复刻纹与分段轮廓' },
]
const allEffects = frameGroups.flatMap(group => group.effects)
const effectsById = new Map(allEffects.map(effect => [effect.id, effect]))
const variantsById = new Map(frameVariants.map(variant => [variant.id, variant]))
const positionLabels = { left: '左上角', center: '顶部居中', right: '右上角' }
const selectionKey = 'battle-effect-frames-v1'
const chosen = new Map()
try {
  const saved = JSON.parse(localStorage.getItem(selectionKey) ?? '{}')
  for (const effect of allEffects) {
    const id = saved?.[effect.id]
    if (variantsById.has(id)) chosen.set(effect.id, id)
  }
} catch {
  // Selection still works when browser storage is unavailable.
}

const farBoard = [
  ['BG26_CFM_636', ['stealth']], ['BGS_022', ['lowestAttack']], ['BG21_002', ['avenge']],
  ['BG26_GIL_616', ['deathrattle']], ['BGS_021', ['onSummon']], ['BGS_119', ['windfury']], ['BG24_009', []],
]
const nearBoard = [
  ['BG_BOT_911', ['taunt', 'shield']], ['BG25_001', ['reborn']], ['BG_EX1_170', ['poisonous']], null,
  ['BG25_016', ['shield', 'windfury', 'beforeAttack']], ['BG21_036', ['taunt', 'onStatGain']], ['BG_GVG_113', ['cleave']],
]
const lastingEffects = {
  shieldBroken: ['onSummon'], buff: ['combatStart'], damage: ['cleave'], megaWindfury: ['lowestAttack'],
  beforeAttacked: ['taunt'],
}

const get = id => document.getElementById(id)
const variantGroup = get('variants')
const effectList = get('effect-list')
const picker = get('effect-picker')
const effectButtons = new Map()
const dialog = get('selection-dialog')
let activeEffect = allEffects[0]

function element(tag, className, text) {
  const node = document.createElement(tag)
  if (className) node.className = className
  if (text !== undefined) node.textContent = text
  return node
}

function effectBadge(effect) {
  const badge = element('span', 'effect-mark', effect.mark)
  badge.style.setProperty('--ink', effect.color)
  badge.setAttribute('aria-hidden', 'true')
  return badge
}

function statBadges(attack, health) {
  const stats = element('span', 'card-stats')
  stats.dataset.statLayout = 'compact'
  for (const [key, label, value] of [['attack', '攻击力', attack], ['health', '生命值', health]]) {
    const stat = element('span', `card-stat card-stat--${key}`)
    stat.setAttribute('role', 'group')
    stat.setAttribute('aria-label', `${label} ${value}`)
    const badge = element('span', 'card-stat-badge')
    badge.setAttribute('aria-hidden', 'true')
    badge.append(element('span', 'card-stat-icon'), element('span', 'card-stat-value', value))
    stat.append(badge)
    stats.append(stat)
  }
  return stats
}

function cardPreview(cardId, effectIds, variantId, golden = false) {
  const [name, attack, health] = frameCards[cardId]
  const effects = effectIds.map(id => effectsById.get(id))
  const [primary] = effects
  const card = element('span', 'frame-card')
  card.setAttribute('role', 'group')
  card.setAttribute('aria-label', [golden ? `金色${name}` : name, ...effects.map(effect => effect.label)].join(' · '))
  const portrait = element('span', 'card-portrait')
  portrait.toggleAttribute('data-golden', golden)
  const image = new Image(240, 300)
  image.src = `../star-harbor-cards/portraits/${cardId}.jpg`
  image.alt = ''
  portrait.append(image)
  if (primary) {
    const edge = element('span', 'portrait-edge')
    edge.setAttribute('aria-hidden', 'true')
    portrait.dataset.variant = variantId
    portrait.dataset.edge = primary.edge
    portrait.style.setProperty('--ink', primary.color)
    const labels = element('span', 'frame-labels')
    labels.setAttribute('aria-hidden', 'true')
    for (const position of Object.keys(positionLabels)) {
      const marks = effects.filter(effect => effect.position === position)
      if (!marks.length) continue
      const column = element('span', 'frame-label-column')
      column.dataset.position = position
      const [first, ...rest] = marks
      if (first === primary) {
        const crest = element('span', 'frame-crest')
        crest.title = first.label
        crest.append(element('span', 'crest-shape'), element('span', 'crest-word', first.mark))
        column.append(crest)
      } else {
        const badge = effectBadge(first)
        badge.title = first.label
        column.append(badge)
      }
      if (rest.length) {
        const badge = effectBadge(rest[0])
        badge.textContent = `+${rest.length}`
        badge.title = rest.map(effect => effect.label).join('、')
        column.append(badge)
      }
      labels.append(column)
    }
    portrait.append(edge, labels)
  }
  if (golden) portrait.append(element('span', 'golden-mark', '金'))
  card.append(portrait, statBadges(golden ? attack * 2 : attack, golden ? health * 2 : health))
  return card
}

function renderBoard() {
  const variant = chosen.get(activeEffect.id)
  const previewVariant = variant ?? frameVariants[0].id
  for (const [rowId, lineup] of [['far-row', farBoard], ['near-row', nearBoard]]) {
    get(rowId).replaceChildren(...lineup.map(position => {
      const slot = element('li', 'battle-slot')
      if (position) {
        const [card, ids] = position
        slot.append(cardPreview(card, ids, chosen.get(ids[0]) ?? frameVariants[0].id))
      } else {
        const ids = [activeEffect.id, ...(lastingEffects[activeEffect.id] ?? [])]
        slot.dataset.active = ''
        slot.append(cardPreview(activeEffect.card, ids, previewVariant, activeEffect.golden))
      }
      return slot
    }))
  }
  const style = variantsById.get(previewVariant).name
  get('board-caption').textContent = `己方中央 · ${activeEffect.label} · ${style}（${variant ? '已选' : '预览'}）。同一位置有多个效果时用 +N 提示。`
}

function renderSelection() {
  get('progress').textContent = `${chosen.size}/${allEffects.length}`
  for (const [id, button] of effectButtons) button.toggleAttribute('data-chosen', chosen.has(id))
  for (const button of variantGroup.querySelectorAll('button')) {
    button.setAttribute('aria-pressed', String(chosen.get(activeEffect.id) === button.dataset.variant))
  }
  renderBoard()
}

function selectEffect(effect) {
  activeEffect = effect
  picker.value = effect.id
  for (const [id, button] of effectButtons) {
    if (id === effect.id) button.setAttribute('aria-current', 'true')
    else button.removeAttribute('aria-current')
  }
  get('effect-name').textContent = effect.label
  get('effect-description').textContent = `${positionLabels[effect.position]} · ${effect.description}`
  const mark = get('effect-mark')
  mark.textContent = effect.mark
  mark.style.setProperty('--ink', effect.color)
  variantGroup.replaceChildren(...frameVariants.map(variant => {
    const button = element('button', 'variant')
    button.type = 'button'
    button.dataset.variant = variant.id
    button.setAttribute('aria-label', `选择${effect.label}的${variant.name}`)
    const showcase = element('span', 'variant-showcase')
    const sample = cardPreview(effect.card, [effect.id], variant.id, effect.golden)
    sample.setAttribute('aria-hidden', 'true')
    showcase.append(sample)
    const title = element('span', 'variant-title')
    title.append(element('strong', '', variant.name), element('span', 'variant-check', '✓'))
    const detail = variant.id === 'corners' ? `加粗角标与「${effect.motif}」形徽记` : variant.detail
    button.append(showcase, title, element('span', 'variant-detail', detail))
    button.addEventListener('click', () => {
      chosen.set(effect.id, variant.id)
      try {
        localStorage.setItem(selectionKey, JSON.stringify(Object.fromEntries(chosen)))
      } catch {
        // Keep the in-page selection available for copying.
      }
      renderSelection()
    })
    return button
  }))
  renderSelection()
}

for (const { name, effects } of frameGroups) {
  const group = element('section', 'effect-group')
  group.append(element('h3', '', name))
  const options = element('optgroup')
  options.label = name
  for (const effect of effects) {
    const button = element('button', 'effect-button')
    button.type = 'button'
    button.append(effectBadge(effect), element('span', '', effect.label), element('span', 'chosen-dot'))
    button.addEventListener('click', () => selectEffect(effect))
    effectButtons.set(effect.id, button)
    group.append(button)
    const option = element('option', '', effect.label)
    option.value = effect.id
    options.append(option)
  }
  effectList.append(group)
  picker.append(options)
}

get('effect-count').textContent = `${allEffects.length} 种`
picker.addEventListener('change', () => selectEffect(effectsById.get(picker.value)))
get('gray-view').addEventListener('change', event => {
  document.querySelector('.frame-page').toggleAttribute('data-gray', event.target.checked)
})

function selectionEntries() {
  return allEffects.filter(effect => chosen.has(effect.id)).map(effect =>
    [effect, variantsById.get(chosen.get(effect.id)).name])
}

get('review').addEventListener('click', () => {
  const entries = selectionEntries()
  get('selection-list').replaceChildren(...entries.map(([effect, variant]) => {
    const item = element('li')
    item.append(effectBadge(effect), element('span', '', effect.label), element('strong', '', variant))
    return item
  }))
  get('empty-selection').hidden = entries.length > 0
  get('copy-selection').hidden = !entries.length
  get('copy-status').textContent = ''
  dialog.showModal()
})
get('copy-selection').addEventListener('click', async () => {
  const rows = selectionEntries().map(([effect, variant]) => `${effect.label}：${variant}`)
  try {
    await navigator.clipboard.writeText(rows.join('\n'))
    get('copy-status').textContent = '选择已复制'
  } catch {
    get('copy-status').textContent = '复制失败，可直接选中列表文字复制。'
  }
})

selectEffect(activeEffect)
