import { minionRaces } from '@autobattler/content'
import type { Race } from '@autobattler/content'
import { arenas } from '../scene/arena-themes.ts'
import { baseUnitStats, heroPowerLabel, raceNames, setUnitRace, unitRaceLabel } from '../presentation'
import { cardDesign, designName, harborHero, harborText, heroIllustration, unitPortrait } from '../harbor-content'
import { heroBlueprint, heroModelSource } from '../scene/hero-models.ts'
import { modelGroups, unitBlueprint, unitModelId } from '../scene/models/index.ts'
import type { Pose } from '../scene/characters.ts'
import type { Motion } from '../scene/sculpt.ts'
import { effectLook } from '../unit-effects'
import { keywordNames, unitKeywords } from '../unit-passives.ts'
import { arenaDemos, arenaPracticeUnitId, assetHasRace, catalog, effectPreviews, practiceUnitId } from './asset-catalog.ts'
import type { ArenaDemo, EffectPreview, PreviewAsset } from './asset-catalog.ts'
import { AssetPreviewScene } from './asset-preview-scene'
import '../scene/effect-layer.css'
import '../race-colors.css'
import './asset-preview.css'

const poses: Record<Pose, string> = { idle: '待机', run: '移动', attack: '攻击', hit: '受击', block: '格挡', death: '死亡' }
const motions: Record<Motion, string> = {
  stride: '双足步行', prowl: '四足行走', slither: '滑行', hover: '悬浮', fly: '飞行', roll: '滚动',
  stalk: '匍匐', bound: '跳跃', plant: '根植',
}
const outcomes = { buff: '增益', summon: '队员登场', damage: '伤害', action: '触发' }
const raceFilters = ['NONE', ...minionRaces, 'ALL'] as const
const modelFiles = new Map(Object.entries(modelGroups).flatMap(([file, definitions]) =>
  Object.keys(definitions).map(id => [id, file])))
const sources = import.meta.glob<string>([
  '../scene/models/*.ts', '../scene/hero-{identities,creatures,dragons,effects}.ts', '../unit-effects.ts',
  '../scene/arena{,-themes,-terrain,-scenery,-nature,-city,-erosion,-reactions}.ts',
  '../../../../packages/content/src/season3-{heroes,recruits,non-shop}.json',
], { query: '?raw', import: 'default' })

function element<T extends HTMLElement = HTMLElement>(id: string): T {
  return document.getElementById(id) as T
}

const dom = {
  units: element<HTMLButtonElement>('units-tab'), heroes: element<HTMLButtonElement>('heroes-tab'),
  arenas: element<HTMLButtonElement>('arenas-tab'), filters: element('asset-filters'),
  search: element<HTMLInputElement>('asset-search'), race: element<HTMLSelectElement>('asset-race'),
  filter: element<HTMLSelectElement>('asset-filter'), list: element('asset-list'), count: element('asset-count'),
  catalogEmpty: element('catalog-empty'), name: element('selected-name'), subtitle: element('selected-subtitle'),
  variants: element('asset-variants'), normal: element<HTMLButtonElement>('normal-variant'), golden: element<HTMLButtonElement>('gold-variant'),
  stage: element('asset-stage'), stageStatus: element('stage-status'), resetView: element<HTMLButtonElement>('reset-view'),
  playback: element<HTMLButtonElement>('toggle-playback'), replay: element<HTMLButtonElement>('replay'),
  speed: element<HTMLSelectElement>('preview-speed'), loop: element<HTMLInputElement>('preview-loop'),
  poses: element('pose-buttons'), demos: element('arena-demos'), demoEnvironment: element('demo-environment'),
  demoArena: element<HTMLSelectElement>('demo-arena'), effectsPanel: element('asset-effects'), infoTitle: element('info-title'),
  effects: element('effect-list'), effectCount: element('effect-count'), effectsEmpty: element('effects-empty'),
  detail: element('asset-detail'), detailLabel: element('asset-detail-label'), keywordRow: element('keyword-row'), keywords: element('asset-keywords'),
  description: element('asset-description'), sources: element('asset-sources'),
  sourceDialog: element<HTMLDialogElement>('asset-source'), sourceTitle: element('asset-source-title'),
  sourceContent: element('asset-source-content'),
}

const defaults = {
  unit: catalog.unit.find(asset => asset.id === arenaPracticeUnitId) ?? catalog.unit[0],
  hero: catalog.hero[0],
  arena: catalog.arena[0],
}
const query = new URLSearchParams(location.search)
const initialId = query.get('asset')?.toLowerCase()
const initialType = query.get('type')
let selected = [...catalog.unit, ...catalog.hero, ...catalog.arena].find(asset => asset.id.toLowerCase() === initialId)
  ?? defaults[initialType === 'hero' || initialType === 'arena' ? initialType : 'unit']
let demoArena = arenas.find(theme => theme.id === query.get('arena'))
let golden = query.get('gold') === '1'
let activePose: Pose = 'idle'
let activeDemo: ArenaDemo = 'ambient'
let activeEffect: HTMLButtonElement | undefined
let scene: AssetPreviewScene | undefined
let modelAvailable = false
const poseButtons = new Map<Pose, HTMLButtonElement>()
const demoButtons = new Map<ArenaDemo, HTMLButtonElement>()

function assetMeta(asset: PreviewAsset, withStats = false): string {
  if (asset.type === 'arena') return ''
  if (asset.type === 'hero') {
    const races = asset.requiredRaces?.map(race => raceNames[race]).join(' / ')
    return [races, heroPowerLabel(harborHero(asset.id) ?? asset), withStats && `${asset.health} 生命 / ${asset.armor} 护甲`]
      .filter(Boolean).join(' · ')
  }
  const category = asset.buddy ? `伙伴 · ${asset.tier} 阶` : asset.token ? '衍生物' : `${asset.tier} 阶`
  const { attack, health } = baseUnitStats(asset, asset.nativeGolden || (withStats && golden))
  return [unitRaceLabel(asset), category, withStats && `${attack} 攻击 / ${health} 生命`]
    .filter(Boolean).join(' · ')
}

function assetName(asset: PreviewAsset): string {
  if (asset.type === 'unit') return designName(asset.id)
  if (asset.type === 'hero') return harborHero(asset.id)?.name ?? asset.name
  return asset.name
}

function updateUrl(): void {
  const url = new URL(location.href)
  url.searchParams.set('asset', selected.id)
  if (golden && selected.type === 'unit' && !selected.nativeGolden) url.searchParams.set('gold', '1')
  else url.searchParams.delete('gold')
  if (demoArena && selected.type !== 'arena') url.searchParams.set('arena', demoArena.id)
  else url.searchParams.delete('arena')
  history.replaceState(null, '', url)
}

function updateFilters(): void {
  const type = selected.type
  const units = type === 'unit'
  dom.units.setAttribute('aria-pressed', String(units))
  dom.heroes.setAttribute('aria-pressed', String(type === 'hero'))
  dom.arenas.setAttribute('aria-pressed', String(type === 'arena'))
  dom.filters.hidden = type === 'arena'
  dom.search.value = ''
  if (type === 'arena') return
  const options = units
    ? [['', '全部队员'], ['buddy', '伙伴'], ['token', '衍生物']]
    : [['', '全部英雄'], ['active', '主动技能'], ['passive', '被动技能']]
  dom.filter.replaceChildren(...options.map(([value, text]) => new Option(text, value)))
  const races = raceFilters.filter(race => catalog[type].some(asset => assetHasRace(asset, race)))
  dom.race.replaceChildren(new Option('不限种族', ''), ...races.map(race =>
    new Option(!units && race === 'NONE' ? '无种族关联' : raceNames[race], race)))
}

function selectAsset(asset: PreviewAsset): void {
  selected = asset
  renderSelection()
  const button = dom.list.querySelector<HTMLButtonElement>('[aria-current="true"]')
  button?.focus({ preventScroll: true })
  button?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
}

function showCategory(type: PreviewAsset['type']): void {
  if (type === selected.type) return
  selected = defaults[type]
  updateFilters()
  renderSelection()
  dom.list.scrollTop = 0
}

function renderCatalog(): void {
  const search = dom.search.value.trim().toLowerCase()
  const race = dom.race.value as Race | ''
  const filter = dom.filter.value
  const assets = catalog[selected.type].filter(asset => {
    const match = `${assetName(asset)} ${asset.name} ${asset.id}`.toLowerCase().includes(search)
    if (asset.type === 'arena') return match
    if (!match || (race && !assetHasRace(asset, race))) return false
    if (!filter) return true
    if (asset.type === 'hero') return asset.kind === filter
    return filter === 'buddy' ? !!asset.buddy : asset.token
  })
  dom.count.textContent = `${assets.length} / ${catalog[selected.type].length}`
  dom.catalogEmpty.hidden = assets.length !== 0
  dom.list.replaceChildren(...assets.map(asset => {
    const item = document.createElement('li')
    const button = document.createElement('button')
    button.type = 'button'
    button.dataset.assetId = asset.id
    if (asset.type === 'unit') setUnitRace(button, asset)
    if (asset === selected) button.setAttribute('aria-current', 'true')
    const name = document.createElement('strong')
    name.textContent = assetName(asset)
    const detail = document.createElement('small')
    detail.textContent = asset.type === 'arena' ? asset.id : `${asset.id} · ${assetMeta(asset)}`
    button.append(name, detail)
    item.append(button)
    return item
  }))
}

function effectName(preview: EffectPreview): string {
  if (preview.type === 'hero') return '结算攻击'
  const { label } = effectLook(preview.effect)
  return preview.labelSuffix ? `${label} · ${preview.labelSuffix}` : label
}

function renderEffects(isGolden: boolean): void {
  const previews = selected.type === 'arena' ? [] : effectPreviews(selected, isGolden)
  dom.effectCount.textContent = String(previews.length)
  dom.effectsEmpty.hidden = previews.length > 0
  dom.effects.replaceChildren(...previews.map(preview => {
    const item = document.createElement('li')
    const button = document.createElement('button')
    button.type = 'button'
    button.disabled = !modelAvailable
    button.setAttribute('aria-pressed', 'false')
    const name = document.createElement('span')
    name.className = 'asset-effect-name'
    name.textContent = effectName(preview)
    const detail = document.createElement('small')
    detail.textContent = preview.type === 'hero' ? '蓄力 → 飞行 → 命中' : outcomes[preview.effect.outcome]
    if (preview.type === 'unit') button.style.setProperty('--effect-ink', effectLook(preview.effect).color)
    button.append(name, detail)
    button.onclick = () => {
      activeEffect?.setAttribute('aria-pressed', 'false')
      activeEffect = button
      button.setAttribute('aria-pressed', 'true')
      updatePoseButtons()
      scene?.setEffect(preview)
    }
    item.append(button)
    return item
  }))
}

function updatePoseButtons(): void {
  for (const [pose, button] of poseButtons) {
    button.disabled = !modelAvailable
    button.setAttribute('aria-pressed', String(!activeEffect && activePose === pose))
  }
}

function updateDemoButtons(): void {
  for (const [demo, button] of demoButtons) {
    button.disabled = !modelAvailable
    button.setAttribute('aria-pressed', String(activeDemo === demo))
  }
}

let sourceRequest = 0
async function showSource(file: string): Promise<void> {
  const request = ++sourceRequest
  const sourceRoot = '../../../../'
  dom.sourceTitle.textContent = file.startsWith(sourceRoot) ? file.slice(sourceRoot.length) : `apps/client/src/${file.slice(3)}`
  dom.sourceContent.textContent = '正在加载…'
  dom.sourceDialog.showModal()
  try {
    const text = await sources[file]?.()
    if (request === sourceRequest) dom.sourceContent.textContent = text ?? '找不到源文件。'
  } catch {
    if (request === sourceRequest) dom.sourceContent.textContent = '无法读取源文件。'
  }
}

function renderSources(entries: [label: string, file: string][]): void {
  dom.sources.replaceChildren(...entries.map(([label, file]) => {
    const button = document.createElement('button')
    button.type = 'button'
    button.textContent = label
    button.onclick = () => void showSource(file)
    return button
  }))
}

function renderInspector(asset: PreviewAsset, isGolden: boolean): void {
  const arena = asset.type === 'arena'
  dom.effectsPanel.hidden = arena
  dom.infoTitle.textContent = arena ? '场地信息' : '外观信息'
  dom.detailLabel.textContent = arena ? '演示队员' : '外观'
  if (arena) {
    const names = [arenaPracticeUnitId, practiceUnitId].map(designName)
    dom.detail.textContent = names.join('、')
    dom.keywordRow.hidden = true
    dom.description.textContent = asset.description
    dom.description.hidden = false
    const entries: [string, string][] = [
      ['场地源码', '../scene/arena.ts'], ['地形源码', '../scene/arena-terrain.ts'],
      ['布景源码', asset.id === 'machine-city' ? '../scene/arena-city.ts' : '../scene/arena-nature.ts'],
      ['交互源码', '../scene/arena-reactions.ts'],
    ]
    if (asset.id !== 'machine-city') entries.splice(3, 0, ['侵蚀算法', '../scene/arena-erosion.ts'])
    renderSources(entries)
    return
  }
  const unit = asset.type === 'unit'
  const blueprint = unit ? unitBlueprint(asset.id) : heroBlueprint(asset.id)
  const portrait = unit ? unitPortrait(asset.id) : heroIllustration(asset.id)
  dom.detail.textContent = portrait ? '手绘立绘' : blueprint ? motions[blueprint.motion] : '未绑定'
  const keywords = unit ? unitKeywords(asset, isGolden).map(keyword => keywordNames[keyword]) : []
  dom.keywordRow.hidden = !keywords.length
  dom.keywords.textContent = keywords.join('、')
  const design = unit ? cardDesign(asset.id) : undefined
  const rules = unit ? (isGolden ? asset.goldenText ?? asset.text : asset.text) : asset.description
  const description = design ? [isGolden ? design.gold.rules : design.normal.rules, design.intro].filter(Boolean).join('\n') : harborText(rules)
  dom.description.textContent = description
  dom.description.hidden = !description
  const modelFile = unit ? modelFiles.get(unitModelId(asset.id) ?? '') : heroModelSource(asset.id)
  const file = unit ? (asset.token || asset.buddy ? 'season3-non-shop.json' : 'season3-recruits.json') : 'season3-heroes.json'
  const entries: [string, string][] = [
    ['特效源码', unit ? '../unit-effects.ts' : '../scene/hero-effects.ts'],
    ['内容数据', `../../../../packages/content/src/${file}`],
  ]
  if (modelFile) entries.unshift(['模型源码', `../scene/${unit ? 'models/' : ''}${modelFile}.ts`])
  renderSources(entries)
}

function updateStageEnvironment(): void {
  const map = selected.type === 'arena' ? selected.id : demoArena?.id
  if (map) dom.stage.dataset.arena = map
  else delete dom.stage.dataset.arena
}

function renderSelection(): void {
  const asset = selected
  const isGolden = asset.type === 'unit' && (asset.nativeGolden || golden)
  dom.name.textContent = assetName(asset)
  const id = document.createElement('code')
  id.textContent = asset.id
  dom.subtitle.replaceChildren(id)
  if (asset.type !== 'arena') dom.subtitle.append(` · ${assetMeta(asset, true)}`)
  dom.variants.hidden = asset.type !== 'unit' || !!asset.nativeGolden
  dom.normal.setAttribute('aria-pressed', String(!isGolden))
  dom.golden.setAttribute('aria-pressed', String(isGolden))
  dom.stage.toggleAttribute('data-golden', isGolden)
  if (asset.type === 'unit') setUnitRace(dom.stage, asset)
  else {
    delete dom.stage.dataset.race
    delete dom.stage.dataset.secondRace
  }
  dom.poses.hidden = asset.type === 'arena'
  dom.demos.hidden = asset.type !== 'arena'
  dom.demoEnvironment.hidden = asset.type === 'arena'
  dom.demoArena.value = demoArena?.id ?? ''
  updateStageEnvironment()
  renderInspector(asset, isGolden)

  let message = ''
  try {
    modelAvailable = scene?.setAsset(asset, isGolden, demoArena) ?? false
    if (!modelAvailable) message = scene ? `未找到 ${asset.id} 的可预览外观。` : '当前浏览器无法启动 WebGL 预览。'
  } catch (error) {
    console.warn(`Could not preview ${asset.id}.`, error)
    modelAvailable = false
    message = `无法加载 ${asset.id} 的外观。`
  }
  dom.stageStatus.textContent = message
  dom.stageStatus.hidden = !message
  dom.stage.toggleAttribute('data-static', !modelAvailable)
  for (const control of [dom.playback, dom.replay, dom.speed, dom.loop, dom.resetView]) control.disabled = !modelAvailable
  dom.demoArena.disabled = !modelAvailable
  activeEffect = undefined
  activePose = 'idle'
  activeDemo = 'ambient'
  updatePoseButtons()
  updateDemoButtons()
  renderEffects(isGolden)
  renderCatalog()
  updateUrl()
}

try {
  scene = new AssetPreviewScene(dom.stage, dom.stageStatus, playing => {
    dom.playback.textContent = playing ? '暂停' : '播放'
  })
} catch (error) {
  console.warn('Could not start the asset preview.', error)
}

for (const [pose, label] of Object.entries(poses) as [Pose, string][]) {
  const button = document.createElement('button')
  button.type = 'button'
  button.textContent = label
  button.onclick = () => {
    activeEffect?.setAttribute('aria-pressed', 'false')
    activeEffect = undefined
    activePose = pose
    updatePoseButtons()
    scene?.setPose(pose)
  }
  poseButtons.set(pose, button)
  dom.poses.append(button)
}

for (const [demo, label] of Object.entries(arenaDemos) as [ArenaDemo, string][]) {
  const button = document.createElement('button')
  button.type = 'button'
  button.textContent = label
  button.onclick = () => {
    activeDemo = demo
    updateDemoButtons()
    scene?.setArenaDemo(demo)
  }
  demoButtons.set(demo, button)
  dom.demos.append(button)
}

dom.demoArena.replaceChildren(new Option('摄影棚', ''), ...arenas.map(theme => new Option(theme.name, theme.id)))
dom.demoArena.onchange = () => {
  demoArena = arenas.find(theme => theme.id === dom.demoArena.value)
  updateStageEnvironment()
  scene?.setEnvironment(demoArena)
  updateUrl()
}
dom.units.onclick = () => showCategory('unit')
dom.heroes.onclick = () => showCategory('hero')
dom.arenas.onclick = () => showCategory('arena')
dom.normal.onclick = () => {
  if (!golden) return
  golden = false
  renderSelection()
}
dom.golden.onclick = () => {
  if (golden) return
  golden = true
  renderSelection()
}
dom.search.oninput = renderCatalog
dom.race.onchange = renderCatalog
dom.filter.onchange = renderCatalog
dom.list.onclick = event => {
  const id = (event.target as HTMLElement).closest('button')?.dataset.assetId
  const asset = catalog[selected.type].find(asset => asset.id === id)
  if (asset && asset !== selected) selectAsset(asset)
}
dom.resetView.onclick = () => scene?.resetCamera()
dom.playback.onclick = () => scene?.togglePlayback()
dom.replay.onclick = () => scene?.replay()
dom.speed.onchange = () => scene?.setSpeed(Number(dom.speed.value))
dom.loop.onchange = () => scene?.setLoop(dom.loop.checked)

updateFilters()
renderSelection()

function dispose() {
  scene?.dispose()
  scene = undefined
}

window.addEventListener('pagehide', event => { if (!event.persisted) dispose() })
import.meta.hot?.dispose(dispose)
