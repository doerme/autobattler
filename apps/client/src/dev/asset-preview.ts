import { minionRaces } from '@autobattler/content'
import type { Race } from '@autobattler/content'
import { baseUnitStats, heroPowerLabel, raceNames, setUnitRace, unitRaceLabel } from '../presentation'
import { heroBlueprint } from '../scene/hero-models.ts'
import { modelGroups, unitBlueprint, unitModelId } from '../scene/models/index.ts'
import type { Pose } from '../scene/characters.ts'
import type { Motion } from '../scene/sculpt.ts'
import { effectLook, keywordNames } from '../unit-effects'
import { assetHasRace, catalog, effectPreviews, unitKeywords } from './asset-catalog.ts'
import type { EffectPreview, PreviewAsset } from './asset-catalog.ts'
import { AssetPreviewScene } from './asset-preview-scene'
import '../scene/effect-layer.css'
import '../race-colors.css'
import './asset-preview.css'

const poses: Record<Pose, string> = { idle: '待机', run: '移动', attack: '攻击', hit: '受击', block: '格挡', death: '死亡' }
const motions: Record<Motion, string> = {
  stride: '双足步行', prowl: '四足行走', slither: '滑行', hover: '悬浮', fly: '飞行', roll: '滚动',
  stalk: '匍匐', bound: '跳跃', plant: '根植',
}
const outcomes = { buff: '增益', summon: '召唤', damage: '伤害', action: '触发' }
const raceFilters = ['NONE', ...minionRaces, 'ALL'] as const
const modelFiles = new Map(Object.entries(modelGroups).flatMap(([file, definitions]) =>
  Object.keys(definitions).map(id => [id, file])))
const sources = import.meta.glob<string>([
  '../scene/models/*.ts', '../scene/hero-models.ts', '../scene/hero-effects.ts', '../unit-effects.ts',
  '../../../../packages/content/src/{heroes.ts,recruits.json,non-shop.json,season3-heroes.json,season3-recruits.json,season3-non-shop.json}',
], { query: '?raw', import: 'default' })

function element<T extends HTMLElement = HTMLElement>(id: string): T {
  return document.getElementById(id) as T
}

const dom = {
  units: element<HTMLButtonElement>('units-tab'), heroes: element<HTMLButtonElement>('heroes-tab'),
  search: element<HTMLInputElement>('asset-search'), race: element<HTMLSelectElement>('asset-race'),
  filter: element<HTMLSelectElement>('asset-filter'), list: element('asset-list'), count: element('asset-count'),
  catalogEmpty: element('catalog-empty'), name: element('selected-name'), subtitle: element('selected-subtitle'),
  variants: element('asset-variants'), normal: element<HTMLButtonElement>('normal-variant'), golden: element<HTMLButtonElement>('gold-variant'),
  stage: element('asset-stage'), stageStatus: element('stage-status'), resetView: element<HTMLButtonElement>('reset-view'),
  playback: element<HTMLButtonElement>('toggle-playback'), replay: element<HTMLButtonElement>('replay'),
  speed: element<HTMLSelectElement>('preview-speed'), loop: element<HTMLInputElement>('preview-loop'),
  poses: element('pose-buttons'),
  effects: element('effect-list'), effectCount: element('effect-count'), effectsEmpty: element('effects-empty'),
  motion: element('asset-motion'), keywordRow: element('keyword-row'), keywords: element('asset-keywords'),
  description: element('asset-description'), modelSource: element<HTMLButtonElement>('model-source'),
  effectSource: element<HTMLButtonElement>('effect-source'), dataSource: element<HTMLButtonElement>('data-source'),
  sourceDialog: element<HTMLDialogElement>('asset-source'), sourceTitle: element('asset-source-title'),
  sourceContent: element('asset-source-content'),
}

const defaults = { unit: catalog.unit.find(asset => asset.id === 'CFM_315') ?? catalog.unit[0], hero: catalog.hero[0] }
const query = new URLSearchParams(location.search)
const initialId = query.get('asset')?.toLowerCase()
let selected = [...catalog.unit, ...catalog.hero].find(asset => asset.id.toLowerCase() === initialId)
  ?? defaults[query.get('type') === 'hero' ? 'hero' : 'unit']
let golden = query.get('gold') === '1'
let activePose: Pose = 'idle'
let activeEffect: HTMLButtonElement | undefined
let scene: AssetPreviewScene | undefined
let modelAvailable = false
const poseButtons = new Map<Pose, HTMLButtonElement>()

function assetMeta(asset: PreviewAsset, withStats = false): string {
  const season = asset.seasonal ? '第 3 赛季' : ''
  if (asset.type === 'hero') {
    const races = asset.races.map(race => raceNames[race]).join(' / ')
    return [season, races, heroPowerLabel(asset), withStats && asset.health !== undefined && `${asset.health} 生命 / ${asset.armor ?? 0} 护甲`]
      .filter(Boolean).join(' · ')
  }
  const category = asset.buddy ? `伙伴 · ${asset.tier} 阶` : asset.token ? '衍生物' : `${asset.tier} 阶`
  const { attack, health } = baseUnitStats(asset, asset.nativeGolden || (withStats && golden))
  return [season, unitRaceLabel(asset), category, withStats && `${attack} 攻击 / ${health} 生命`]
    .filter(Boolean).join(' · ')
}

function updateUrl(): void {
  const url = new URL(location.href)
  url.searchParams.set('asset', selected.id)
  if (golden && selected.type === 'unit' && !selected.nativeGolden) url.searchParams.set('gold', '1')
  else url.searchParams.delete('gold')
  history.replaceState(null, '', url)
}

function updateFilters(): void {
  const units = selected.type === 'unit'
  dom.units.setAttribute('aria-pressed', String(units))
  dom.heroes.setAttribute('aria-pressed', String(!units))
  const options = units
    ? [['', '全部随从'], ['buddy', '伙伴'], ['token', '衍生物'], ['season3', '第 3 赛季']]
    : [['', '全部英雄'], ['active', '主动技能'], ['passive', '被动技能'], ['season3', '第 3 赛季']]
  dom.filter.replaceChildren(...options.map(([value, text]) => new Option(text, value)))
  const races = raceFilters.filter(race => catalog[selected.type].some(asset => assetHasRace(asset, race)))
  dom.race.replaceChildren(new Option('不限种族', ''), ...races.map(race =>
    new Option(!units && race === 'NONE' ? '无种族关联' : raceNames[race], race)))
  dom.search.value = ''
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
    const match = `${asset.name} ${asset.id} ${asset.type === 'unit' ? asset.sourceId ?? '' : ''}`.toLowerCase().includes(search)
    if (!match || (race && !assetHasRace(asset, race))) return false
    if (!filter) return true
    if (filter === 'season3') return asset.seasonal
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
    name.textContent = asset.name
    const detail = document.createElement('small')
    detail.textContent = `${asset.id} · ${assetMeta(asset)}`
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
  const previews = effectPreviews(selected, isGolden)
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

function renderSelection(): void {
  const asset = selected
  const unit = asset.type === 'unit'
  const isGolden = unit && (asset.nativeGolden || golden)
  dom.name.textContent = asset.name
  const id = document.createElement('code')
  id.textContent = asset.id
  dom.subtitle.replaceChildren(id, ` · ${assetMeta(asset, true)}`)
  dom.variants.hidden = !unit || !!asset.nativeGolden
  dom.normal.setAttribute('aria-pressed', String(!isGolden))
  dom.golden.setAttribute('aria-pressed', String(isGolden))
  dom.stage.toggleAttribute('data-golden', isGolden)
  if (unit) setUnitRace(dom.stage, asset)
  else {
    delete dom.stage.dataset.race
    delete dom.stage.dataset.secondRace
  }
  const blueprint = unit ? unitBlueprint(asset.id) : heroBlueprint(asset.id)
  dom.motion.textContent = blueprint ? motions[blueprint.motion] : '未绑定'
  const keywords = unit ? unitKeywords(asset, isGolden).map(keyword => keywordNames[keyword]) : []
  dom.keywordRow.hidden = !keywords.length
  dom.keywords.textContent = keywords.join('、')
  const description = unit ? (isGolden ? asset.goldenText ?? asset.text : asset.text) : asset.description
  dom.description.textContent = description
  dom.description.hidden = !description
  const modelFile = modelFiles.get(unitModelId(asset.id) ?? '')
  dom.modelSource.hidden = unit && !modelFile
  dom.modelSource.onclick = () => void showSource(unit ? `../scene/models/${modelFile}.ts` : '../scene/hero-models.ts')
  dom.effectSource.onclick = () => void showSource(unit ? '../unit-effects.ts' : '../scene/hero-effects.ts')
  const file = unit ? (asset.token || asset.buddy ? 'non-shop.json' : 'recruits.json') : asset.seasonal ? 'heroes.json' : 'heroes.ts'
  dom.dataSource.onclick = () => void showSource(`../../../../packages/content/src/${asset.seasonal ? 'season3-' : ''}${file}`)

  let message = ''
  try {
    modelAvailable = scene?.setAsset(asset, isGolden) ?? false
    if (!modelAvailable) message = scene ? `未找到 ${asset.id} 的 3D 模型。` : '当前浏览器无法启动 WebGL 预览。'
  } catch (error) {
    console.warn(`Could not preview ${asset.id}.`, error)
    modelAvailable = false
    message = `无法加载 ${asset.id} 的 3D 模型。`
  }
  dom.stageStatus.textContent = message
  dom.stageStatus.hidden = !message
  for (const control of [dom.playback, dom.replay, dom.speed, dom.loop, dom.resetView]) control.disabled = !modelAvailable
  activeEffect = undefined
  activePose = 'idle'
  updatePoseButtons()
  renderEffects(isGolden)
  renderCatalog()
  updateUrl()
}

try {
  scene = new AssetPreviewScene(dom.stage, dom.stageStatus, playing => {
    dom.playback.textContent = playing ? '暂停' : '播放'
  })
} catch (error) {
  console.warn('Could not start the 3D asset preview.', error)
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

dom.units.onclick = () => showCategory('unit')
dom.heroes.onclick = () => showCategory('hero')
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
