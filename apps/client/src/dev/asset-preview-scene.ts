import {
  ACESFilmicToneMapping, CylinderGeometry, Group, MathUtils, Mesh, MeshBasicMaterial, MeshStandardMaterial,
  OrthographicCamera, PlaneGeometry, Scene, SRGBColorSpace, Vector3, WebGLRenderer,
} from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { createUnitLights, makeContactShadow, makeRing } from '../scene/arena'
import { HERO_FOLLOW_THROUGH_MS, HERO_RECOVERY_MS, HERO_TRAVEL_MS, HERO_WINDUP_MS } from '../scene/battle-presentation.ts'
import { CharacterLibrary, disposeVisualResources } from '../scene/characters.ts'
import type { Character, Pose } from '../scene/characters.ts'
import { EffectLayer } from '../scene/effect-layer'
import type { EffectAnchor } from '../scene/effect-layer'
import { heroAttack, heroBlueprint } from '../scene/hero-models.ts'
import type { HeroAttack } from '../scene/hero-models.ts'
import { heroStrikeProgress } from '../scene/hero-stage.ts'
import { practiceUnitId, SOURCE, TARGET } from './asset-catalog.ts'
import type { EffectPreview, PreviewAsset } from './asset-catalog.ts'

const poseDuration: Record<Pose, number> = { idle: 1000, run: 650, attack: 780, hit: 450, block: 480, death: 820 }
const heroLead = HERO_WINDUP_MS + HERO_TRAVEL_MS
const unitEffectDuration = 960
const standRadius = 1.02
const standHeight = 0.075
const pairedOffset = 1.45
const unitEffectHitAt = 0.28 * unitEffectDuration

function stand(contact: ReturnType<typeof makeContactShadow>) {
  const group = new Group()
  const base = new Mesh(new CylinderGeometry(standRadius, standRadius * 1.10, 0.14, 64), new MeshStandardMaterial({
    color: 0x3d4345, metalness: 0.22, roughness: 0.86,
  }))
  base.position.y = -0.07
  base.receiveShadow = true
  const ring = makeRing(0.90, 0.918, 0xb19160, 0.84)
  ring.position.y = 0.004
  const shadow = new Mesh(new PlaneGeometry(1.64, 1.64), new MeshBasicMaterial({
    map: contact, transparent: true, opacity: 0.82, depthWrite: false,
  }))
  shadow.position.y = 0.008
  shadow.rotation.x = -Math.PI / 2
  group.add(base, ring, shadow)
  return group
}

export class AssetPreviewScene {
  private readonly renderer: WebGLRenderer
  private readonly scene = new Scene()
  private readonly lights = createUnitLights()
  private readonly camera = new OrthographicCamera(-2, 2, 2, -2, 0.1, 40)
  private readonly controls: OrbitControls
  private readonly minions: CharacterLibrary
  private readonly heroes: CharacterLibrary
  private readonly effects: EffectLayer
  private readonly sourceGroup: Group
  private readonly targetGroup: Group
  private readonly observer: ResizeObserver
  private readonly host: HTMLElement
  private readonly status: HTMLElement
  private readonly onPlayback: (playing: boolean) => void
  private readonly reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
  private readonly projected = new Vector3()
  private readonly sourceSocket = new Vector3()
  private readonly targetSocket = new Vector3()
  private source?: Character
  private target?: Character
  private sourceId?: string
  private heroProfile?: HeroAttack
  private pose: Pose = 'idle'
  private preview?: EffectPreview
  private speed = 1
  private time = 0
  private lastFrame = 0
  private playing = false
  private loop = false
  private frameId = 0
  private width = 0
  private height = 0

  constructor(host: HTMLElement, status: HTMLElement, onPlayback: (playing: boolean) => void) {
    this.host = host
    this.status = status
    this.onPlayback = onPlayback
    this.renderer = new WebGLRenderer({ antialias: true, alpha: true })
    this.renderer.outputColorSpace = SRGBColorSpace
    this.renderer.toneMapping = ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 1.05
    this.renderer.shadowMap.enabled = true
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.65))
    const canvas = this.renderer.domElement
    canvas.className = 'asset-model-canvas'
    canvas.setAttribute('aria-hidden', 'true')
    canvas.addEventListener('webglcontextlost', this.contextLost)
    canvas.addEventListener('webglcontextrestored', this.contextRestored)
    this.host.prepend(canvas)
    this.controls = new OrbitControls(this.camera, canvas)
    this.controls.enablePan = false
    this.controls.enableDamping = true
    this.controls.minPolarAngle = 0.30
    this.controls.maxPolarAngle = 1.55
    this.controls.minZoom = 0.65
    this.controls.maxZoom = 2.8
    this.minions = new CharacterLibrary()
    this.heroes = new CharacterLibrary(heroBlueprint)
    this.effects = new EffectLayer(this.host)
    const contact = makeContactShadow()
    this.sourceGroup = stand(contact)
    this.targetGroup = stand(contact)
    this.sourceGroup.visible = this.targetGroup.visible = false
    const key = this.lights[1]
    key.castShadow = true
    key.shadow.mapSize.set(1024, 1024)
    key.shadow.intensity = 0.66
    key.shadow.radius = 3
    key.shadow.bias = -0.00025
    key.shadow.normalBias = 0.014
    Object.assign(key.shadow.camera, { left: -3.3, right: 3.3, top: 3.45, bottom: -2.85, near: 1, far: 15 })
    key.shadow.camera.updateProjectionMatrix()
    this.scene.add(this.sourceGroup, this.targetGroup, ...this.lights)
    this.observer = new ResizeObserver(this.resize)
    this.observer.observe(this.host)
    this.resize()
    this.resetCamera()
    this.frameId = requestAnimationFrame(this.draw)
  }

  setAsset(asset: PreviewAsset, golden: boolean): boolean {
    this.clearEffect()
    if (this.sourceId !== asset.id) {
      this.source?.model.removeFromParent()
      this.source?.dispose()
      this.source = undefined
      this.sourceId = undefined
      this.sourceGroup.visible = false
      this.source = (asset.type === 'unit' ? this.minions : this.heroes).create(asset.id)
      if (this.source) {
        this.sourceGroup.add(this.source.model)
        this.source.model.position.y = standHeight
        this.sourceId = asset.id
      }
    }
    this.heroProfile = asset.type === 'hero' ? heroAttack(asset.id) : undefined
    this.source?.setGolden(golden)
    this.sourceGroup.visible = !!this.source
    this.pose = 'idle'
    this.setPlaying(!!this.source && !this.reducedMotion.matches)
    this.resetTime()
    this.resetCamera()
    return !!this.source
  }

  setPose(pose: Pose): void {
    if (this.preview) {
      this.clearEffect()
      this.resetCamera()
    }
    this.pose = pose
    this.replay()
  }

  setEffect(preview: EffectPreview): void {
    this.clearEffect()
    const paired = preview.type === 'hero' || preview.effect.targets.some(target => target.id === TARGET)
    if (paired) {
      if (preview.type === 'hero') {
        const id = this.sourceId === 'TB_BaconShop_HERO_01' ? 'BG25_HERO_105' : 'TB_BaconShop_HERO_01'
        this.target = this.heroes.create(id)
      } else {
        this.target = this.minions.create(preview.model?.unitId ?? practiceUnitId)
        this.target?.setGolden(!!preview.model?.golden)
      }
      if (this.target) {
        this.targetGroup.add(this.target.model)
        this.target.model.position.y = standHeight
        this.target.model.rotation.y = -0.55
      }
    }
    this.preview = preview
    this.targetGroup.visible = !!this.target
    this.targetGroup.position.x = pairedOffset
    this.sourceGroup.position.x = this.target ? -pairedOffset : 0
    this.frameCamera()
    this.replay()
  }

  setSpeed(value: number): void { this.speed = value }
  setLoop(value: boolean): void { this.loop = value }

  togglePlayback(): void {
    if (!this.playing && this.time >= this.duration) this.replay()
    else this.setPlaying(!this.playing)
  }

  replay(): void {
    this.setPlaying(true)
    this.resetTime()
  }

  resetCamera(): void {
    this.controls.enableDamping = false
    this.controls.update()
    this.camera.position.copy(this.controls.target).add(new Vector3(2.3, 3.3, 8))
    this.camera.zoom = 1
    this.frameCamera()
    this.controls.enableDamping = true
  }

  private frameCamera(): void {
    this.camera.position.sub(this.controls.target)
    this.controls.target.set(0, this.modelHeight * (this.target ? 0.52 : 0.44), 0)
    this.camera.position.add(this.controls.target)
    this.controls.update()
    this.fitCamera()
  }

  dispose(): void {
    cancelAnimationFrame(this.frameId)
    this.observer.disconnect()
    this.controls.dispose()
    this.clearEffect()
    this.effects.dispose()
    this.source?.model.removeFromParent()
    this.source?.dispose()
    this.heroes.dispose()
    this.minions.dispose()
    disposeVisualResources(this.sourceGroup, this.targetGroup)
    this.lights[1].shadow.dispose()
    const canvas = this.renderer.domElement
    canvas.removeEventListener('webglcontextlost', this.contextLost)
    canvas.removeEventListener('webglcontextrestored', this.contextRestored)
    this.renderer.dispose()
    this.renderer.forceContextLoss()
    canvas.remove()
  }

  private get duration(): number {
    if (this.preview?.type === 'hero') return heroLead + HERO_RECOVERY_MS
    if (this.preview) return unitEffectDuration
    return this.pose === 'idle' || this.pose === 'run' ? Infinity : poseDuration[this.pose]
  }

  private get modelHeight(): number {
    return Math.max(this.source?.bounds.max.y ?? 1, this.target?.bounds.max.y ?? 0)
  }

  private setPlaying(playing: boolean): void {
    this.playing = playing
    this.onPlayback(playing)
  }

  private clearEffect(): void {
    this.effects.clear()
    this.preview = undefined
    this.target?.model.removeFromParent()
    this.target?.dispose()
    this.target = undefined
    this.sourceGroup.position.x = 0
    this.targetGroup.visible = false
  }

  private resetTime(): void {
    this.time = 0
    this.effects.clear()
    if (this.preview?.type === 'unit') {
      this.effects.add(this.preview.effect, 0, unitEffectDuration, 'combat', false, this.effectAnchor)
    }
  }

  private readonly contextLost = (event: Event) => {
    event.preventDefault()
    this.status.textContent = '3D 渲染暂时中断，正在等待恢复。'
    this.status.hidden = false
  }

  private readonly contextRestored = () => { this.status.hidden = true }

  private readonly resize = () => {
    this.width = this.host.clientWidth
    this.height = this.host.clientHeight
    if (!this.width || !this.height) return
    this.renderer.setSize(this.width, this.height, false)
    this.effects.resize(this.width, this.height, this.renderer.getPixelRatio())
    this.fitCamera()
  }

  private fitCamera(): void {
    if (!this.width || !this.height) return
    const aspect = this.width / this.height
    const width = (figure: Character | undefined) => {
      const size = figure?.bounds.getSize(this.projected)
      return Math.max(standRadius * 2, size ? Math.hypot(size.x, size.z) : 2)
    }
    const objectWidth = this.target ? (pairedOffset + Math.max(width(this.source), width(this.target)) / 2) * 2 + 0.65
      : Math.max(2.6, width(this.source) + 0.65)
    const halfHeight = Math.max(this.modelHeight * 0.67 + 0.49, objectWidth / (2 * aspect))
    this.camera.left = -halfHeight * aspect
    this.camera.right = halfHeight * aspect
    this.camera.top = halfHeight
    this.camera.bottom = -halfHeight
    this.camera.updateProjectionMatrix()
  }

  private readonly effectAnchor = (id: string): EffectAnchor | undefined => {
    const actor = id === SOURCE ? this.source : this.target
    if (!actor) return undefined
    return { id, position: id === SOURCE ? this.sourceGroup.position : this.targetGroup.position, height: actor.bounds.max.y + standHeight }
  }

  private project(position: Vector3, lift = 0) {
    this.projected.copy(position)
    this.projected.y += lift
    this.projected.project(this.camera)
    return { x: (this.projected.x + 1) * this.width / 2, y: (1 - this.projected.y) * this.height / 2 }
  }

  private readonly projectEffect = ({ position, height }: EffectAnchor) => ({
    foot: this.project(position, standHeight), head: this.project(position, height),
  })

  private sample(seconds: number) {
    if (!this.source) return
    this.source.model.rotation.y = this.target ? 0.64 : 0
    if (!this.preview) {
      const phase = this.time / poseDuration[this.pose]
      this.source.sample(this.pose, this.pose === 'run' ? phase % 1 : Math.min(1, phase), seconds, this.heroProfile)
      return
    }
    const since = this.time - heroLead
    if (this.preview.type === 'hero') {
      this.source.sample(since < HERO_FOLLOW_THROUGH_MS ? 'attack' : 'idle', heroStrikeProgress(since), seconds, this.heroProfile)
      this.target?.sample(since >= 0 && since < 340 ? 'hit' : 'idle', MathUtils.clamp(since / 340, 0, 1), seconds)
      return
    }
    const { trigger, outcome } = this.preview.effect
    const sourcePose = trigger === 'shield' ? 'block' : trigger === 'onDamage' ? 'hit' : outcome === 'damage' ? 'attack' : 'idle'
    this.source.sample(sourcePose, Math.min(1, this.time / poseDuration[sourcePose]), seconds)
    const arrival = (this.time - 130) / 260
    if (this.target) {
      const hit = (this.time - unitEffectHitAt) / 250
      this.target.sample(outcome === 'damage' && hit >= 0 && hit < 1 ? 'hit' : 'idle', MathUtils.clamp(hit, 0, 1), seconds)
      this.target.model.visible = outcome !== 'summon' || arrival >= 0
      this.target.model.scale.setScalar(outcome === 'summon' ? 0.16 + 0.84 * MathUtils.smoothstep(arrival, 0, 1) : 1)
    }
  }

  private readonly draw = (now: number) => {
    this.frameId = requestAnimationFrame(this.draw)
    const delta = this.lastFrame ? Math.min(now - this.lastFrame, 80) : 0
    this.lastFrame = now
    if (this.playing) {
      this.time = Math.min(this.time + delta * this.speed, this.duration)
      if (this.time >= this.duration) {
        if (this.loop) this.resetTime()
        else this.setPlaying(false)
      }
    }
    if (!this.width || !this.height || this.renderer.getContext().isContextLost()) return
    this.controls.update()
    this.sample(this.time / 1000)
    this.renderer.render(this.scene, this.camera)

    const scale = this.height * this.camera.zoom / (this.camera.top - this.camera.bottom)
    this.effects.draw(now, this.time, scale, this.projectEffect)
    if (this.preview?.type !== 'hero' || !this.source || !this.target || !this.heroProfile) return
    const source = this.source.socket('cast', this.sourceSocket)
    const target = this.target.socket('impact', this.targetSocket)
    if (source && target && this.time < this.duration) {
      this.effects.drawHeroStrike(this.project(source), this.project(target), this.heroProfile, this.time - heroLead, scale,
        { near: false, seat: 1, name: '目标', amount: 8, health: 22 })
    } else if (this.time >= this.duration) this.effects.clear()
  }
}
