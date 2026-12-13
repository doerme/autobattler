import { heroRoster } from '@autobattler/content'
import {
  ACESFilmicToneMapping, CylinderGeometry, Fog, Group, MathUtils, Mesh, MeshBasicMaterial, MeshStandardMaterial,
  OrthographicCamera, PlaneGeometry, Scene, SRGBColorSpace, Vector3, WebGLRenderer,
} from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { createHarborArena, createUnitLights, makeContactShadow, makeRing, PAD_Y, slotCenter } from '../scene/arena'
import type { ArenaTheme } from '../scene/arena-themes'
import { HERO_FOLLOW_THROUGH_MS, HERO_RECOVERY_MS, HERO_TRAVEL_MS, HERO_WINDUP_MS } from '../scene/battle-presentation.ts'
import { CharacterLibrary, disposeVisualResources } from '../scene/characters.ts'
import type { Character, Pose } from '../scene/characters.ts'
import { EffectLayer } from '../scene/effect-layer'
import type { EffectAnchor } from '../scene/effect-layer'
import { heroAttack, heroBlueprint } from '../scene/hero-models.ts'
import type { HeroAttack } from '../scene/hero-models.ts'
import { heroStrikeProgress } from '../scene/hero-stage.ts'
import { heroIllustration, unitPortrait } from '../harbor-content'
import { PaintedFigure } from '../scene/painted-figure'
import { arenaDemoEffects, arenaPracticeUnitId, arenaSplashTargets, practiceUnitId, SOURCE, TARGET } from './asset-catalog.ts'
import type { ArenaDemo, EffectPreview, PreviewAsset } from './asset-catalog.ts'

const poseDuration: Record<Pose, number> = { idle: 1000, run: 650, attack: 780, hit: 450, block: 480, death: 820 }
const heroLead = HERO_WINDUP_MS + HERO_TRAVEL_MS
const heroEffectDuration = heroLead + HERO_RECOVERY_MS
const unitEffectDuration = 960
const standRadius = 1.02
const standHeight = 0.075
const pairedOffset = 1.45
const unitEffectHitAt = 0.28 * unitEffectDuration
const summonAt = 130
const arenaEffectTail = 400
const arenaRecoilTail = 540
const arenaDemoDuration = 1800
const walkDuration = 2800
const demoCastAt = 280
const walkStart = 180
const walkEnd = 1850
const deckFootY = 0.05
const walkFrom = slotCenter(2, true).setY(deckFootY).setZ(0.78)
const walkTo = slotCenter(4, true).setY(deckFootY).setZ(0.78)
const walkDirection = new Vector3(1, 0, 0)
const arenaSourceHome = slotCenter(3, true)
const arenaTargetHome = slotCenter(4, false)
const strikeWindupAt = 230
const strikeAt = 580
const combatDirection = new Vector3().subVectors(arenaTargetHome, arenaSourceHome).normalize()
type Figure = Character | PaintedFigure

function walkPosition(position: Vector3, time: number): Vector3 {
  return position.lerpVectors(walkFrom, walkTo, MathUtils.smoothstep(time, walkStart, walkEnd))
}

function strikePosition(position: Vector3, time: number): Vector3 {
  const approach = MathUtils.smoothstep(time, 280, strikeAt) * (1 - MathUtils.smoothstep(time, strikeAt + 80, 1230))
  position.lerpVectors(arenaSourceHome, arenaTargetHome, 0.68 * approach)
  position.y = MathUtils.lerp(PAD_Y, deckFootY, MathUtils.smoothstep(approach, 0, 0.38))
  return position
}

function stand(contact: ReturnType<typeof makeContactShadow>) {
  const group = new Group()
  const platform = new Group()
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
  platform.add(base, ring)
  group.add(platform, shadow)
  return { group, platform }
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
  private readonly platforms: readonly Group[]
  private readonly observer: ResizeObserver
  private readonly host: HTMLElement
  private readonly status: HTMLElement
  private readonly onPlayback: (playing: boolean) => void
  private readonly reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
  private readonly projected = new Vector3()
  private readonly sourceSocket = new Vector3()
  private readonly targetSocket = new Vector3()
  private arena?: ReturnType<typeof createHarborArena>
  private theme?: ArenaTheme
  private arenaDemo?: ArenaDemo
  private source?: Figure
  private target?: Figure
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
    const sourceStand = stand(contact)
    const targetStand = stand(contact)
    this.sourceGroup = sourceStand.group
    this.targetGroup = targetStand.group
    this.platforms = [sourceStand.platform, targetStand.platform]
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

  setAsset(asset: PreviewAsset, golden: boolean, theme?: ArenaTheme): boolean {
    this.clearEffect()
    this.arenaDemo = asset.type === 'arena' ? 'ambient' : undefined
    this.buildEnvironment(asset.type === 'arena' ? asset : theme)
    const id = asset.type === 'arena' ? arenaPracticeUnitId : asset.id
    if (this.sourceId !== id) {
      this.source?.model.removeFromParent()
      this.source?.dispose()
      this.source = undefined
      this.sourceId = undefined
      this.sourceGroup.visible = false
      this.source = this.createFigure(id, asset.type === 'hero')
      if (this.source) {
        this.sourceGroup.add(this.source.model)
        this.sourceId = id
      }
    }
    if (this.arenaDemo) this.attachTarget(this.createFigure(practiceUnitId))
    this.heroProfile = asset.type === 'hero' ? heroAttack(asset.id) : undefined
    this.source?.setGolden(golden)
    this.sourceGroup.visible = !!this.source
    this.pose = 'idle'
    const available = !!this.source && (!this.arenaDemo || !!this.target)
    this.setPlaying(available && !this.reducedMotion.matches)
    this.resetTime()
    this.resetCamera()
    return available
  }

  setEnvironment(theme?: ArenaTheme): void {
    if (this.theme?.id === theme?.id) return
    this.buildEnvironment(theme)
    this.resetTime()
    this.resetCamera()
  }

  setArenaDemo(demo: ArenaDemo): void {
    const reframe = this.arenaDemo === 'ambient' || demo === 'ambient'
    this.arenaDemo = demo
    this.replay()
    if (reframe) this.resetCamera()
    else this.frameCamera()
  }

  setPose(pose: Pose): void {
    const reframe = !!this.preview
    if (reframe) this.clearEffect()
    this.pose = pose
    this.replay()
    if (reframe) this.resetCamera()
  }

  setEffect(preview: EffectPreview): void {
    this.clearEffect()
    const paired = preview.type === 'hero' || preview.effect.targets.some(target => target.id === TARGET)
    if (paired) {
      if (preview.type === 'hero') {
        const id = heroRoster.find(hero => hero.id !== this.sourceId)!.id
        this.attachTarget(this.createFigure(id, true))
      } else {
        this.attachTarget(this.createFigure(preview.model?.unitId ?? practiceUnitId))
        this.target?.setGolden(!!preview.model?.golden)
      }
    }
    this.preview = preview
    this.replay()
    this.frameCamera()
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
    const offset = this.arenaDemo === 'ambient' ? new Vector3(4, 14, 20)
      : this.arena ? new Vector3(3, 7, 9) : new Vector3(2.3, 3.3, 8)
    this.camera.position.copy(this.controls.target).add(offset)
    this.camera.zoom = 1
    this.frameCamera()
    this.controls.enableDamping = true
  }

  private frameCamera(): void {
    this.camera.position.sub(this.controls.target)
    if (this.arenaDemo === 'ambient') {
      this.controls.target.set(0, 0.55, this.theme?.id === 'machine-city' ? -4.6 : -2.45)
    } else if (this.arena) {
      this.controls.target.copy(this.sourceGroup.position)
      if (this.target) this.controls.target.lerp(this.targetGroup.position, 0.5)
      if (this.arenaDemo) this.controls.target.set(this.arenaDemo === 'aoe' ? 1.45 : 0.60, PAD_Y, -0.18)
      this.controls.target.y += this.modelHeight * (this.target ? 0.46 : 0.44)
    } else this.controls.target.set(0, this.modelHeight * (this.target ? 0.52 : 0.44), 0)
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
    this.buildEnvironment()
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
    if (this.arenaDemo === 'ambient') return Infinity
    if (this.arenaDemo === 'walk') return walkDuration
    if (this.arenaDemo) return arenaDemoDuration
    const tail = this.arena ? arenaEffectTail : 0
    if (this.preview?.type === 'hero') return heroEffectDuration + tail
    if (this.preview) return unitEffectDuration + tail
    if (this.pose === 'idle' || this.pose === 'run') return Infinity
    const duration = poseDuration[this.pose]
    if (!this.arena) return duration
    if (this.pose === 'hit' || this.pose === 'block') return duration + arenaRecoilTail
    return duration + (this.pose === 'attack' ? tail : 0)
  }

  private get modelHeight(): number {
    return Math.max(this.source?.bounds.max.y ?? 1, this.target?.bounds.max.y ?? 0)
  }

  private get figureLift(): number { return this.arena ? 0 : standHeight }

  private createFigure(id: string, hero = false): Figure | undefined {
    const portrait = hero ? heroIllustration(id) : unitPortrait(id)
    return portrait ? new PaintedFigure(portrait, hero ? 2.57 : undefined) : (hero ? this.heroes : this.minions).create(id)
  }

  private buildEnvironment(theme?: ArenaTheme): void {
    if (theme?.id === this.theme?.id) return
    const next = theme && createHarborArena(theme)
    if (this.arena) {
      this.arena.clearReactions()
      this.arena.group.removeFromParent()
      disposeVisualResources(this.arena.group)
    }
    this.arena = next
    this.theme = theme
    this.scene.fog = theme ? new Fog(theme.fog, 26, 59) : null
    this.renderer.setClearColor(theme?.fog ?? 0x000000, 0)
    this.camera.far = theme ? 100 : 40
    for (const light of this.lights) light.visible = !theme
    for (const platform of this.platforms) platform.visible = !theme
    if (next) this.scene.add(next.group)
  }

  private attachTarget(target: Figure | undefined): void {
    this.target = target
    if (target) this.targetGroup.add(target.model)
  }

  private placeActors(): void {
    if (this.arena) {
      this.sourceGroup.position.copy(this.target && !this.arenaDemo ? slotCenter(2, true) : arenaSourceHome)
      this.targetGroup.position.copy(arenaTargetHome)
      if (this.arenaDemo === 'walk') walkPosition(this.sourceGroup.position, 0)
    } else {
      this.sourceGroup.position.set(this.target ? -pairedOffset : 0, 0, 0)
      this.targetGroup.position.set(pairedOffset, 0, 0)
    }
    if (this.source) this.source.model.position.y = this.figureLift
    if (this.target) this.target.model.position.y = this.figureLift
    this.targetGroup.visible = !!this.target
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
    this.placeActors()
    this.effects.clear()
    this.arena?.clearReactions()
    if (this.arenaDemo) {
      this.queueArenaDemo(this.arenaDemo)
    } else if (this.preview?.type === 'unit') {
      const { effect } = this.preview
      const targetAt = effect.outcome === 'damage' ? unitEffectHitAt : effect.outcome === 'summon' ? summonAt
        : effect.outcome === 'buff' ? 0.26 * unitEffectDuration : 0
      this.effects.add(effect, 0, unitEffectDuration, 'combat', false, this.effectAnchor)
      this.arena?.reactToEffect(effect, this.effectAnchor, 0, targetAt / 1000)
    } else if (this.arena && this.preview?.type === 'hero') {
      this.arena.react('attack', this.sourceGroup.position, HERO_WINDUP_MS / 1000,
        this.projected.subVectors(this.targetGroup.position, this.sourceGroup.position))
      if (this.target) this.arena.react('damage', this.targetGroup.position, heroLead / 1000)
    } else if (this.arena && this.pose === 'attack') {
      this.arena.react('attack', this.sourceGroup.position, poseDuration.attack * 0.44 / 1000)
    } else if (this.arena && (this.pose === 'hit' || this.pose === 'block')) {
      this.arena.react('damage', this.sourceGroup.position, 0.09)
    }
  }

  private queueArenaDemo(demo: ArenaDemo): void {
    if (!this.arena || demo === 'ambient') return
    if (demo === 'walk') {
      for (let step = walkStart + 110; step < walkEnd; step += 280) {
        this.arena.react('move', walkPosition(this.projected, step), step / 1000, walkDirection)
      }
      return
    }
    const effect = arenaDemoEffects[demo]
    const strike = demo === 'attack' || demo === 'aoe'
    const at = strike ? strikeAt : demoCastAt
    const targetAt = strike ? at : at + (demo === 'summon' ? summonAt : 0.26 * unitEffectDuration)
    this.effects.add(effect, at, unitEffectDuration, 'combat', false, this.effectAnchor)
    const cast = strike ? strikePosition(new Vector3(), at) : this.sourceGroup.position
    this.arena.reactToEffect(effect, id => id === SOURCE ? { position: cast } : this.effectAnchor(id), at / 1000, targetAt / 1000)
    if (strike) this.arena.react('attack', cast, at / 1000, combatDirection)
  }

  private readonly contextLost = (event: Event) => {
    event.preventDefault()
    this.renderer.domElement.hidden = true
    this.status.textContent = '画面渲染暂时中断，正在等待恢复。'
    this.status.hidden = false
  }

  private readonly contextRestored = () => {
    this.renderer.domElement.hidden = false
    this.status.hidden = true
  }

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
    let halfHeight: number
    if (this.arenaDemo === 'ambient') {
      const city = this.theme?.id === 'machine-city'
      halfHeight = city ? Math.max(9.3, 20 / aspect) : Math.max(7, 12.7 / aspect)
    } else if (this.arena) {
      const width = this.arenaDemo === 'aoe' ? 10.2 : this.arenaDemo ? 8.6 : this.target ? 8.3 : 4.4
      halfHeight = Math.max(this.modelHeight * 0.77 + 0.90, width / (2 * aspect))
    } else {
      const width = (figure: Figure | undefined) => {
        const size = figure?.bounds.getSize(this.projected)
        return Math.max(standRadius * 2, size ? Math.hypot(size.x, size.z) : 2)
      }
      const objectWidth = this.target ? (pairedOffset + Math.max(width(this.source), width(this.target)) / 2) * 2 + 0.65
        : Math.max(2.6, width(this.source) + 0.65)
      halfHeight = Math.max(this.modelHeight * 0.67 + 0.49, objectWidth / (2 * aspect))
    }
    this.camera.left = -halfHeight * aspect
    this.camera.right = halfHeight * aspect
    this.camera.top = halfHeight
    this.camera.bottom = -halfHeight
    this.camera.updateProjectionMatrix()
  }

  private readonly effectAnchor = (id: string): EffectAnchor | undefined => {
    if (id !== SOURCE && id !== TARGET) {
      const splash = this.arenaDemo === 'aoe' && arenaSplashTargets.find(target => target.id === id)
      return splash ? { id, position: slotCenter(splash.slot, false), height: 0.48 } : undefined
    }
    const actor = id === SOURCE ? this.source : this.target
    if (!actor) return undefined
    return { id, position: id === SOURCE ? this.sourceGroup.position : this.targetGroup.position, height: actor.bounds.max.y + this.figureLift }
  }

  private project(position: Vector3, lift = 0) {
    this.projected.copy(position)
    this.projected.y += lift
    this.projected.project(this.camera)
    return { x: (this.projected.x + 1) * this.width / 2, y: (1 - this.projected.y) * this.height / 2 }
  }

  private readonly projectEffect = ({ position, height }: EffectAnchor) => ({
    foot: this.project(position, this.arena ? 0.06 : standHeight), head: this.project(position, height),
  })

  private sample(seconds: number) {
    if (!this.source) return
    if (this.arenaDemo && this.target) {
      this.sampleArenaDemo(this.source, this.target, this.arenaDemo, seconds)
      return
    }
    const direction = this.projected.subVectors(this.targetGroup.position, this.sourceGroup.position)
    const facing = this.arena && this.target ? Math.atan2(direction.x, direction.z) : 0
    this.source.model.rotation.y = this.target ? (this.arena ? facing : 0.64) : 0
    if (this.target) this.target.model.rotation.y = this.arena ? facing + Math.PI : -0.55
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
    const arrival = (this.time - summonAt) / 260
    if (this.target) {
      const hit = (this.time - unitEffectHitAt) / 250
      this.target.sample(outcome === 'damage' && hit >= 0 && hit < 1 ? 'hit' : 'idle', MathUtils.clamp(hit, 0, 1), seconds)
      this.target.model.visible = outcome !== 'summon' || arrival >= 0
      this.target.model.scale.setScalar(outcome === 'summon' ? 0.16 + 0.84 * MathUtils.smoothstep(arrival, 0, 1) : 1)
      if (this.arena) this.targetGroup.visible = this.target.model.visible
    }
  }

  private sampleArenaDemo(source: Figure, target: Figure, demo: ArenaDemo, seconds: number): void {
    const walking = demo === 'walk' && this.time >= walkStart && this.time < walkEnd
    const striking = demo === 'attack' || demo === 'aoe'
    if (demo === 'walk') walkPosition(this.sourceGroup.position, this.time)
    if (striking) strikePosition(this.sourceGroup.position, this.time)
    const direction = this.projected.subVectors(this.targetGroup.position, this.sourceGroup.position)
    const facing = Math.atan2(direction.x, direction.z)
    source.model.rotation.y = demo === 'walk' ? Math.PI / 2 : facing
    target.model.rotation.y = facing + Math.PI

    const windup = (this.time - strikeWindupAt) / poseDuration.attack
    const hit = (this.time - strikeAt) / poseDuration.hit
    if (walking) source.sample('run', ((this.time - walkStart) / 560) % 1, seconds)
    else if (striking && windup >= 0 && windup < 1) source.sample('attack', windup, seconds)
    else source.sample('idle', 0, seconds)
    target.sample(striking && hit >= 0 && hit < 1 ? 'hit' : 'idle', MathUtils.clamp(hit, 0, 1), seconds)

    const arrival = (this.time - demoCastAt - summonAt) / 260
    target.model.visible = demo !== 'summon' || arrival >= 0
    target.model.scale.setScalar(demo === 'summon' ? 0.16 + 0.84 * MathUtils.smoothstep(arrival, 0, 1) : 1)
    this.targetGroup.visible = target.model.visible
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
    const seconds = this.time / 1000
    const reduced = this.reducedMotion.matches
    this.sample(reduced && this.arenaDemo === 'ambient' ? 0 : seconds)
    this.arena?.update(seconds, 0, reduced)
    this.renderer.render(this.scene, this.camera)

    const scale = this.height * this.camera.zoom / (this.camera.top - this.camera.bottom)
    this.effects.draw(now, this.time, scale, this.projectEffect)
    if (!reduced && (this.arenaDemo === 'attack' || this.arenaDemo === 'aoe') && this.time >= strikeAt - 120 && this.time < strikeAt + 200) {
      this.effects.drawAttack(this.project(arenaSourceHome, 0.84), this.project(this.targetGroup.position, 0.94),
        (this.time - strikeAt + 120) / 320, scale)
    }
    if (this.preview?.type !== 'hero' || !this.source || !this.target || !this.heroProfile) return
    const source = this.source.socket('cast', this.sourceSocket)
    const target = this.target.socket('impact', this.targetSocket)
    if (source && target && this.time < heroEffectDuration) {
      this.effects.drawHeroStrike(this.project(source), this.project(target), this.heroProfile, this.time - heroLead, scale,
        { near: false, seat: 1, name: '目标', amount: 8, health: 22 }, this.sourceId)
    } else if (this.time >= heroEffectDuration) this.effects.clear()
  }
}
