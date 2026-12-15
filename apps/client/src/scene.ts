import './scene/battle-cinema.css'
import { units } from '@autobattler/content'
import { BOARD_SIZE } from '@autobattler/protocol'
import type { BattleView, CombatEvent, UnitEffect, UnitView } from '@autobattler/protocol'
import {
  ACESFilmicToneMapping, Box3, Color, Fog, Group, MathUtils, Mesh, MeshBasicMaterial, OctahedronGeometry,
  OrthographicCamera, Plane, PlaneGeometry, Raycaster, Scene, ShaderMaterial, SphereGeometry, SRGBColorSpace,
  Vector2, Vector3, WebGLRenderer,
} from 'three'
import { createHarborArena, FAR_COLOR, harborSlotCenter, makeContactShadow, makeRing, NEAR_COLOR, PAD_Y, ROW_DEPTH, SLOT_SPACING } from './scene/arena'
import type { ArenaReaction } from './scene/arena-reactions'
import type { ArenaTheme } from './scene/arena-themes'
import { Character, CharacterLibrary, disposeVisualResources } from './scene/characters'
import { EffectLayer } from './scene/effect-layer'
import type { EffectAnchor } from './scene/effect-layer'
import { setUnitRace, unitCardText, unitName } from './presentation'
import { battleSides, battleTiming, HERO_RECOVERY_MS, HERO_TRAVEL_MS, HERO_WINDUP_MS } from './scene/battle-presentation'
import type { HeroSides, PlayerImpact } from './scene/battle-presentation'
import { ATTACK_GUST_AT, IMPACT, battleSounds } from './scene/battle-sounds'
import type { Sound } from './sound-design'
import { HeroStage } from './scene/hero-stage'
import { PaintedFigure } from './scene/painted-figure'
import { unitPortrait } from './harbor-content'
import { createUnitStatBadges, initialUnitStats, renderUnitStatBadges, trackUnitStats } from './stat-display'
import type { DisplayUnitStats, UnitStatBadges } from './stat-display'
import { effectLook } from './unit-effects'
import { passiveBadges, passiveSummary, renderPassiveBadges, unitPassives } from './unit-passives'
import { combatPassiveStyles } from './combat-passive-styles'

export { battleSides } from './scene/battle-presentation'
export type { PlayerImpact } from './scene/battle-presentation'

type Attack = Extract<CombatEvent, { type: 'Attack' }>
type Outcome = Exclude<CombatEvent, Attack>

interface Cue {
  event: Outcome
  time: number
  beatMs: number
}

interface Playback {
  playSounds: ReturnType<typeof battleSounds>
  cues: Cue[]
  attacks: Array<Attack | undefined>
  cursor: number
  terrainThrough: number
  beatMs: number
  duration: number
  intro: number
  scale: number
  heroStrike: boolean
  heroCueStarted?: true
  lastHeroTime?: number
  impact?: PlayerImpact & { at: number }
  impactPlayed: boolean
  reduced: boolean
  ownSide: 'left' | 'right'
  startDelayMs: number
  startedAt?: number
  offset: number
  onImpact: (impact: PlayerImpact, animate: boolean) => void
  onFinish: () => void
}

interface Effect {
  kind: 'hit' | 'block' | 'death' | 'summon' | 'update'
  at: number
  duration: number
  amount?: number
}

interface Actor {
  unit: UnitView
  slot: number
  friendly: boolean
  home: Vector3
  root: Group
  pivot: Group
  marker?: Mesh
  character?: Character | PaintedFigure
  shadow: Mesh<PlaneGeometry, MeshBasicMaterial>
  shieldRing: ReturnType<typeof makeRing>
  shieldShell: Mesh<SphereGeometry, ShaderMaterial>
  gilding: ReturnType<typeof makeRing>
  pulse: ReturnType<typeof makeRing>
  label: HTMLElement
  badges: UnitStatBadges
  statValues: DisplayUnitStats
  passiveLabel: HTMLElement
  portrait?: HTMLElement
  damage?: HTMLElement
  reaction?: Effect
  retired?: Effect
  arrival?: Effect
  move?: { from: Vector3; at: number; duration: number }
}

const MAX_HERO_FRAME_MS = 80
const ATTACK_RETREAT_AT = 0.79
const ATTACK_PHASES = [0, ATTACK_GUST_AT, ATTACK_RETREAT_AT] as const
const BATTLE_PORTRAIT_SCALE = 1.24
const CINEMA_HALF_WIDTH = 8.8
const CINEMA_STAT_SPACE = 42
const cueOffsets: Record<Outcome['type'], number> = {
  Damage: IMPACT, ShieldBroken: IMPACT, Update: IMPACT, Death: 0.53, Move: 0.67, Summon: 0.67, Effect: IMPACT,
}
const triggerOffsets: Partial<Record<UnitEffect['trigger'], number>> = {
  combatStart: 0.13, attackTarget: 0.12, windfury: 0.16, cleave: 0.38,
  onAttack: 0.25, onAttacked: 0.36, frenzy: 0.49, afterAttack: 0.54, avenge: 0.58,
  deathrattle: 0.57, deathrattleMultiplier: 0.57, reborn: 0.67, onReborn: 0.68,
}
const combatEffectDuration = (beatMs: number) => MathUtils.clamp(beatMs * 1.08, 360, 690)
const color = { hit: 0xf49d77, block: 0xa6e3db, death: 0xd57c58, summon: 0xf1cb86, update: 0xb7d399 }
const clamp01 = (value: number) => MathUtils.clamp(value, 0, 1)
const smooth = (value: number) => MathUtils.smoothstep(value, 0, 1)

function timeline(battle: BattleView, ownSide: Playback['ownSide'], offset: number, options: {
  windowMs: number; startDelayMs: number; heroStrike: boolean; impact?: PlayerImpact; reduced: boolean;
  onSound: (sound: Sound, ageMs: number) => void
  onImpact: Playback['onImpact']; onFinish: Playback['onFinish']
}): Playback {
  const attacks: Playback['attacks'] = []
  const outcomes: { beat: number; event: Outcome; offset: number }[] = []
  let cueOffset = 0
  for (const event of battle.events) {
    if (event.type === 'Attack') {
      attacks.push(event)
      cueOffset = 0
    } else {
      if (!attacks.length) attacks.push(undefined)
      const effectOffset = event.type === 'Effect' ? triggerOffsets[event.effect.trigger] : undefined
      cueOffset = Math.max(cueOffset, effectOffset ?? cueOffsets[event.type])
      outcomes.push({ beat: attacks.length - 1, event, offset: cueOffset })
    }
  }
  const { intro, beatMs, impactAt, duration, scale } = battleTiming(attacks.length, options.windowMs, !!options.impact)
  const cues = outcomes.map(({ beat, event, offset: within }) => ({
    time: intro + (beat + within) * beatMs,
    beatMs,
    event,
  }))
  return {
    playSounds: battleSounds(battle, { attacks, cues, beatMs, intro,
      impactAt: options.impact && !options.impact.ghost ? impactAt : undefined,
    }, offset, options.onSound),
    attacks, cues, cursor: 0, terrainThrough: offset, beatMs, intro, scale, duration, heroStrike: options.heroStrike,
    impact: options.impact && { ...options.impact, at: impactAt },
    impactPlayed: false, reduced: options.reduced,
    ownSide,
    startDelayMs: options.startDelayMs, offset, onImpact: options.onImpact, onFinish: options.onFinish,
  }
}

export class BattleScene {
  private readonly renderer: WebGLRenderer
  private readonly scene = new Scene()
  private readonly camera = new OrthographicCamera(-10, 10, 5, -5, 0.1, 120)
  private readonly arena: ReturnType<typeof createHarborArena>
  private readonly labels: HTMLDivElement
  private readonly cinema = document.createElement('div')
  private readonly surface = document.createElement('div')
  private readonly divider = document.createElement('div')
  private readonly wells = [false, true].flatMap(friendly => Array.from({ length: BOARD_SIZE }, (_, slot) => {
    const element = document.createElement('span')
    element.className = 'cinema-well'
    element.dataset.side = friendly ? 'friendly' : 'enemy'
    return { element, home: harborSlotCenter(slot, friendly) }
  }))
  private readonly effects: EffectLayer
  private readonly heroes: HeroStage
  private resolvedStrike?: PlayerImpact
  private readonly selection = makeRing(0.795, 0.90, 0x9beaff, 0.91)
  private readonly goldRing = makeRing(0.735, 0.758, 0xf7c56c, 0.94)
  private readonly playTargets = Array.from({ length: BOARD_SIZE }, (_, slot) => {
    const ring = makeRing(0.79, 0.87, 0xa4e0bd, 0.93)
    ring.position.copy(harborSlotCenter(slot, true))
    ring.position.y += 0.012
    ring.visible = false
    return ring
  })
  private readonly assets = new CharacterLibrary()
  private readonly actors = new Map<string, Actor>()
  private readonly retiring = new Map<string, Actor>()
  private readonly shadowGeometry = new PlaneGeometry(1.78, 1.47)
  private readonly shadowMaterial = new MeshBasicMaterial({
    color: 0x000000, map: makeContactShadow(), transparent: true, depthWrite: false, opacity: 0.73,
  })
  private readonly markerGeometry = new OctahedronGeometry(0.21)
  private readonly markerMaterial = new MeshBasicMaterial({ color: NEAR_COLOR })
  private readonly shieldGeometry = new SphereGeometry(1, 40, 28)
  private readonly shieldMaterial = new ShaderMaterial({
    uniforms: { shieldColor: { value: new Color(0xffe2a0) } },
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    vertexShader: `
      varying vec3 viewNormal;

      void main() {
        viewNormal = normalMatrix * normal;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 shieldColor;
      varying vec3 viewNormal;

      void main() {
        float facing = clamp(normalize(viewNormal).z, 0.0, 1.0);
        float rim = pow(1.0 - facing, 1.6);
        gl_FragColor = vec4(shieldColor, mix(0.065, 0.72, rim));
        #include <colorspace_fragment>
      }
    `,
  })
  private readonly raycaster = new Raycaster()
  private readonly slotPlane = new Plane(new Vector3(0, 1, 0), -PAD_Y)
  private readonly hitPoint = new Vector3()
  private readonly hitBox = new Box3()
  private readonly projected = new Vector3()
  private readonly targetPosition = new Vector3()
  private readonly attackVector = new Vector3()
  private readonly terrainPosition = new Vector3()
  private readonly observer: ResizeObserver
  private readonly host: HTMLElement
  private readonly onSlot: (slot?: number) => void
  private readonly reducedMotion: MediaQueryList
  private width = 0
  private height = 0
  private portraitWidth = 0
  private speed = 1
  private frameId = 0
  private disposed = false
  private combat = false
  private playback?: Playback

  constructor(host: HTMLElement, theme: ArenaTheme, onSlot: (slot?: number) => void, reducedMotion: MediaQueryList) {
    this.host = host
    this.onSlot = onSlot
    this.reducedMotion = reducedMotion
    const canvas = document.createElement('canvas')
    this.renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true })
    this.renderer.outputColorSpace = SRGBColorSpace
    this.renderer.toneMapping = ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 1.05
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.65))

    this.arena = createHarborArena(theme)
    this.heroes = new HeroStage(theme)
    this.scene.fog = new Fog(theme.fog, 26, 59)
    this.renderer.setClearColor(theme.fog, 0)
    this.scene.add(this.arena.group, this.heroes.group, this.selection, ...this.playTargets)
    this.selection.visible = false
    this.camera.position.set(0, 22, 11)
    this.camera.lookAt(0, 0.30, 0)
    this.camera.updateMatrixWorld(true)

    canvas.className = 'battle-scene-canvas'
    canvas.setAttribute('aria-hidden', 'true')
    Object.assign(canvas.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', display: 'block' })
    this.labels = document.createElement('div')
    this.labels.className = 'battle-scene-labels'
    this.labels.setAttribute('aria-hidden', 'true')
    Object.assign(this.labels.style, { position: 'absolute', inset: '0', overflow: 'hidden', pointerEvents: 'none' })
    this.cinema.className = 'cinema-field'
    this.cinema.setAttribute('aria-hidden', 'true')
    this.cinema.hidden = true
    this.surface.className = 'cinema-surface'
    this.divider.className = 'cinema-divider'
    this.cinema.append(this.surface, this.divider, ...this.wells.map(({ element }) => element))
    host.append(this.cinema, canvas, this.labels)
    this.effects = new EffectLayer(host)
    canvas.addEventListener('click', this.click)
    this.observer = new ResizeObserver(() => this.resize())
    this.observer.observe(host)
    this.resize()
    this.frameId = requestAnimationFrame(this.frame)
  }

  setBoard(board: Array<UnitView | null>, selectedSlot?: number, offers: Array<UnitView | null> = [],
    unitStats?: ReadonlyMap<string, DisplayUnitStats>): void {
    if (this.disposed) return
    if (this.combat) {
      this.clearEffects()
      this.combat = false
      this.cinema.hidden = true
      this.arena.table.visible = this.heroes.group.visible = true
      this.frameCamera()
    }
    this.playback = undefined
    this.resolvedStrike = undefined
    this.arrange(board, offers, unitStats)
    this.setSelected(selectedSlot)
    this.setPlayTargets([])
  }

  setHeroes(heroes: HeroSides): void {
    const hadHeroes = this.heroes.visible
    this.heroes.set(heroes)
    if (hadHeroes !== this.heroes.visible) this.frameCamera()
  }

  setSelected(slot: number | undefined): void {
    if (this.disposed) return
    this.selection.visible = !this.combat && slot !== undefined && Number.isInteger(slot) && slot >= 0 && slot < BOARD_SIZE
    if (this.selection.visible && slot !== undefined) {
      this.selection.position.copy(harborSlotCenter(slot, true))
      this.selection.position.y += 0.011
    }
  }

  setPlayTargets(slots: readonly number[], hovered?: number): void {
    if (this.disposed) return
    this.playTargets.forEach((ring, index) => {
      ring.visible = !this.combat && slots.includes(index)
      ring.material.opacity = index === hovered ? 1 : 0.8
      ring.scale.setScalar(index === hovered ? 1.09 : 1)
    })
  }

  play(battle: BattleView, ownSeat: number, options: {
    onSound: (sound: Sound, ageMs: number) => void
    elapsedMs?: number; startDelayMs: number; windowMs: number; recruitEffects?: readonly UnitEffect[]; impact?: PlayerImpact; reduced: boolean;
    unitStats?: ReadonlyMap<string, DisplayUnitStats>;
    onImpact: Playback['onImpact']; onFinish: Playback['onFinish']
  }): void {
    if (this.disposed) return
    this.clearEffects()
    this.resolvedStrike = undefined
    if (!this.combat) {
      this.combat = true
      this.cinema.hidden = false
      this.arena.table.visible = this.heroes.group.visible = false
      this.frameCamera()
    }
    this.setSelected(undefined)
    this.setPlayTargets([])
    const elapsed = options.elapsedMs ?? 0
    const { near, far } = battleSides(battle, ownSeat)
    const playback = timeline(battle, near, Number.isFinite(elapsed) ? Math.max(0, elapsed) : 0,
      { ...options, heroStrike: !!options.impact && this.heroes.paired })
    this.playback = playback
    this.arrange(battle[near], battle[far], options.unitStats)
    if (options.recruitEffects && playback.offset < playback.intro + 680) {
      this.addRecruitEffects(options.recruitEffects, 55, 'combat', false)
    }
    this.advance(playback, Math.min(playback.offset, playback.duration), { animateStats: false })
  }

  showRecruitEffects(events: readonly UnitEffect[], reduced: boolean): void {
    if (!this.disposed) this.addRecruitEffects(events, performance.now(), 'recruit', reduced)
  }

  clearEffects(): void {
    this.effects.clear()
    this.arena.clearReactions()
  }

  private addRecruitEffects(events: readonly UnitEffect[], start: number, clock: 'combat' | 'recruit', reduced: boolean): void {
    const sourceTimes = new Map<string, number>()
    for (const event of events) {
      const delay = sourceTimes.get(event.sourceId) ?? Math.min(sourceTimes.size * 82, 270)
      sourceTimes.set(event.sourceId, delay)
      this.addArenaEffect(event, start + delay, clock === 'combat' ? 760 : 960, clock, reduced)
    }
  }

  setSpeed(speed: number): void {
    if (!Number.isFinite(speed) || speed <= 0 || speed === this.speed) return
    const playback = this.playback
    const now = performance.now()
    if (playback?.startedAt !== undefined && now >= playback.startedAt) {
      playback.offset = this.elapsed(playback, now)
      playback.startedAt = now
    }
    this.speed = speed
  }

  skip(): void {
    const playback = this.playback
    if (!playback) return
    this.clearEffects()
    playback.terrainThrough = playback.duration
    this.advance(playback, playback.duration, { skipEffects: true, animateStats: false })
    for (const actor of this.actors.values()) renderUnitStatBadges(actor.badges, actor.statValues, false)
    this.applyPlayerImpact(playback, false)
    this.draw(performance.now(), playback.duration, playback)
    this.finish(playback)
  }

  slotAt(clientX: number, clientY: number): number | undefined {
    if (this.combat || this.disposed) return
    const { left, top, width, height } = this.renderer.domElement.getBoundingClientRect()
    const x = clientX - left
    const y = clientY - top
    if (!width || !height || x < 0 || x > width || y < 0 || y > height) return
    this.raycaster.setFromCamera(new Vector2(x / width * 2 - 1, 1 - y / height * 2), this.camera)
    const ray = this.raycaster.ray
    const pad = ray.intersectPlane(this.slotPlane, this.hitPoint)
    let nearest = Infinity
    let result: number | undefined
    if (pad) {
      const slot = Math.round(pad.x / SLOT_SPACING + (BOARD_SIZE - 1) / 2)
      const dx = pad.x - (slot - (BOARD_SIZE - 1) / 2) * SLOT_SPACING
      if (slot >= 0 && slot < BOARD_SIZE && Math.hypot(dx, pad.z - ROW_DEPTH) <= 1.06) {
        result = slot
        nearest = ray.origin.distanceToSquared(pad)
      }
    }
    for (const actor of this.actors.values()) {
      if (!actor.friendly || !actor.character) continue
      actor.pivot.updateWorldMatrix(true, false)
      this.hitBox.copy(actor.character.bounds).expandByScalar(0.07).applyMatrix4(actor.pivot.matrixWorld)
      const hit = ray.intersectBox(this.hitBox, this.hitPoint)
      if (!hit) continue
      const distance = ray.origin.distanceToSquared(hit)
      if (distance < nearest) {
        nearest = distance
        result = actor.slot
      }
    }
    return result
  }

  seatRect(slot: number, friendly: boolean, unitId?: string): DOMRect {
    this.resize()
    const home = harborSlotCenter(slot, friendly)
    const actor = unitId ? this.actors.get(unitId) : undefined
    const height = actor ? this.actorHeight(actor) : 0
    const head = this.project(home, height, actor ? 0 : -0.86)
    const foot = this.project(home, 0, 0.94)
    const center = this.project(home)
    const next = this.project(harborSlotCenter(slot + 1, friendly))
    const width = Math.max(0, next.x - center.x - 4)
    return new DOMRect(center.x - width / 2, head.y, width, foot.y - head.y)
  }

  private actorHeight(actor: Actor): number {
    return (actor.character?.bounds.max.y ?? 0.62) * this.actorScale(actor)
  }

  private actorScale(actor: Actor): number {
    return actor.unit.golden && !(this.combat && actor.portrait) ? 1.06 : 1
  }

  unitRect(id: string): DOMRect | undefined {
    const actor = this.actors.get(id)
    if (this.combat || !actor) return undefined
    const rect = this.seatRect(actor.slot, actor.friendly, id)
    const { left, top } = this.host.getBoundingClientRect()
    return new DOMRect(left + rect.x, top + rect.y, rect.width, rect.height)
  }

  dispose(): void {
    if (this.disposed) return
    this.disposed = true
    this.playback = undefined
    cancelAnimationFrame(this.frameId)
    this.observer.disconnect()
    for (const actor of this.actors.values()) this.remove(actor)
    for (const actor of this.retiring.values()) this.remove(actor)
    this.actors.clear()
    this.retiring.clear()
    this.heroes.dispose()
    this.assets.dispose()
    disposeVisualResources(this.arena.group, this.selection, this.goldRing, ...this.playTargets)
    this.shadowGeometry.dispose()
    this.shadowMaterial.map?.dispose()
    this.shadowMaterial.dispose()
    this.markerGeometry.dispose()
    this.markerMaterial.dispose()
    this.shieldGeometry.dispose()
    this.shieldMaterial.dispose()
    this.renderer.domElement.removeEventListener('click', this.click)
    this.renderer.dispose()
    this.renderer.forceContextLoss()
    this.effects.dispose()
    this.renderer.domElement.remove()
    this.cinema.remove()
    this.labels.remove()
  }

  private readonly click = (event: MouseEvent) => {
    this.onSlot(this.slotAt(event.clientX, event.clientY))
  }

  resize(): void {
    const width = this.host.clientWidth
    const height = this.host.clientHeight
    const pixelRatio = Math.min(window.devicePixelRatio || 1, 1.65)
    const previousRatio = this.renderer.getPixelRatio()
    if (width === this.width && height === this.height && pixelRatio === previousRatio) return
    this.width = width
    this.height = height
    if (!width || !height) return
    this.frameCamera()
    if (pixelRatio !== previousRatio) this.renderer.setPixelRatio(pixelRatio)
    this.renderer.setSize(width, height, false)
    this.effects.resize(width, height, pixelRatio)
  }

  private frameCamera(): void {
    const { width, height } = this
    if (!width || !height) return
    const aspect = width / height
    if (this.combat) {
      const halfWidth = CINEMA_HALF_WIDTH * Math.max(1, width / 1120)
      const slotWidth = SLOT_SPACING * width / (2 * halfWidth)
      this.portraitWidth = Math.max(1, Math.min(98, slotWidth - 6, (height - CINEMA_STAT_SPACE - 50) * 0.4))
      const portraitHeight = this.portraitWidth * 1.25
      const farY = portraitHeight + 6
      const nearY = height - CINEMA_STAT_SPACE
      const far = harborSlotCenter(0, false).applyMatrix4(this.camera.matrixWorldInverse).y
      const near = harborSlotCenter(0, true).applyMatrix4(this.camera.matrixWorldInverse).y
      const viewHeight = height * (far - near) / Math.max(1, nearY - farY)
      this.camera.left = -halfWidth
      this.camera.right = halfWidth
      this.camera.top = far + farY / height * viewHeight
      this.camera.bottom = this.camera.top - viewHeight
      this.surface.style.insetBlock = `${farY - portraitHeight * 0.43}px ${CINEMA_STAT_SPACE - 5}px`
      this.divider.style.top = `${(farY + 32 + nearY - portraitHeight) / 2}px`
      this.host.style.setProperty('--cinema-portrait-width', `${this.portraitWidth}px`)
    } else {
      const halfHeight = Math.max(this.heroes.visible ? 7.1 : 4.4, 9.48 / aspect)
      this.camera.left = -halfHeight * aspect
      this.camera.right = halfHeight * aspect
      this.camera.top = halfHeight + 0.48
      this.camera.bottom = -halfHeight + 0.48
    }
    this.camera.updateProjectionMatrix()
    if (this.combat) {
      for (const { element, home } of this.wells) {
        const { x, y } = this.project(home)
        element.style.left = `${x}px`
        element.style.top = `${y}px`
      }
    }
    const slotWidth = (SLOT_SPACING - 0.13) * width / (this.camera.right - this.camera.left)
    this.labels.toggleAttribute('data-stacked-stats', !this.combat && slotWidth < 49)
    this.labels.style.setProperty('--battle-scene-label-width', `${slotWidth}px`)
    this.labels.style.setProperty('--battle-scene-label-size', `${MathUtils.clamp((slotWidth - 2) / 3.8, 10, this.combat ? 19 : 15)}px`)
  }

  private arrange(own: Array<UnitView | null>, enemy: Array<UnitView | null>,
    unitStats?: ReadonlyMap<string, DisplayUnitStats>): void {
    for (const actor of this.retiring.values()) this.remove(actor)
    this.retiring.clear()
    const keep = new Set<string>()
    const place = (board: Array<UnitView | null>, friendly: boolean) => {
      for (let slot = 0; slot < BOARD_SIZE; slot += 1) {
        const unit = board[slot]
        if (!unit) continue
        const actor = this.upsert(unit, slot, friendly, initialUnitStats(unit, unitStats?.get(unit.id)), false)
        actor.reaction = actor.arrival = actor.retired = undefined
        actor.move = undefined
        keep.add(unit.id)
      }
    }
    place(own, true)
    place(enemy, false)
    for (const [id, actor] of this.actors) {
      if (keep.has(id)) continue
      this.remove(actor)
      this.actors.delete(id)
    }
  }

  private upsert(unit: UnitView, slot: number, friendly: boolean, statValues = initialUnitStats(unit), animateStats = true): Actor {
    let actor = this.actors.get(unit.id)
    if (!actor || actor.unit.unitId !== unit.unitId) {
      if (actor) this.remove(actor)
      actor = this.createActor(unit, slot, friendly, statValues)
      this.actors.set(unit.id, actor)
    }
    actor.unit = unit
    actor.statValues = statValues
    actor.friendly = friendly
    actor.label.dataset.side = friendly ? 'friendly' : 'enemy'
    actor.label.hidden = !friendly && !this.combat
    if (actor.portrait) {
      actor.portrait.hidden = !this.combat
      if (actor.character) actor.character.model.visible = !this.combat
      if (this.combat) actor.portrait.append(actor.passiveLabel)
      else actor.label.append(actor.passiveLabel)
    }
    this.place(actor, slot)
    this.stats(actor, animateStats)
    return actor
  }

  private place(actor: Actor, slot: number): void {
    actor.slot = slot
    actor.home.copy(harborSlotCenter(slot, actor.friendly))
    actor.root.position.copy(actor.home)
    actor.label.dataset.slot = String(slot)
  }

  private createActor(unit: UnitView, slot: number, friendly: boolean, statValues: DisplayUnitStats): Actor {
    const root = new Group()
    const pivot = new Group()
    const image = unitPortrait(unit.unitId)
    let character: Character | PaintedFigure | undefined
    try {
      character = image ? new PaintedFigure(image) : this.assets.create(unit.unitId)
    } catch (error) {
      console.warn(`Could not build the battle figure for ${unit.unitId}.`, error)
    }
    const shieldShell = new Mesh(this.shieldGeometry, this.shieldMaterial)
    let marker: Mesh | undefined
    if (character) {
      pivot.add(character.model)
      character.bounds.getCenter(shieldShell.position)
      character.bounds.getSize(shieldShell.scale).multiplyScalar(0.56).addScalar(0.10)
    } else {
      marker = new Mesh(this.markerGeometry, this.markerMaterial)
      marker.position.y = 0.25
      pivot.add(marker)
      shieldShell.position.copy(marker.position)
      shieldShell.scale.setScalar(0.36)
    }
    pivot.add(shieldShell)
    const shadow = new Mesh(this.shadowGeometry, this.shadowMaterial)
    shadow.rotation.x = -Math.PI / 2
    shadow.position.y = 0.007
    if (character) {
      const size = character.bounds.getSize(this.targetPosition)
      shadow.scale.set(MathUtils.clamp(size.x * 0.66, 0.42, 1.15), MathUtils.clamp(size.z * 0.76, 0.48, 1.27), 1)
    }
    const shieldRing = makeRing(0.61, 0.70, 0xadede1, 0.78)
    shieldRing.position.y = 0.016
    const gilding = this.goldRing.clone()
    gilding.position.y = 0.018
    const pulse = makeRing(0.52, 0.66, color.hit, 0)
    pulse.position.y = 0.024
    pulse.visible = false
    root.add(shadow, shieldRing, gilding, pulse, pivot)
    this.scene.add(root)

    const label = document.createElement('span')
    label.className = 'battle-scene-label'
    label.dataset.unitId = unit.id
    const definition = units[unit.unitId]
    if (definition) setUnitRace(label, definition)
    const badges = createUnitStatBadges()
    const passiveLabel = passiveBadges([], true)
    label.append(badges.element, passiveLabel)
    this.labels.append(label)
    let portrait: HTMLElement | undefined
    let damage: HTMLElement | undefined
    if (image && character) {
      portrait = document.createElement('span')
      portrait.className = 'cinema-portrait'
      portrait.dataset.unitId = unit.id
      const art = new Image()
      art.alt = ''
      art.src = image
      damage = document.createElement('span')
      damage.className = 'cinema-damage'
      damage.hidden = true
      portrait.append(art, damage)
      this.labels.append(portrait)
    }

    return {
      unit, slot, friendly, home: harborSlotCenter(slot, friendly), root, pivot, marker, character, shadow,
      shieldRing, shieldShell, gilding, pulse,
      label, badges, passiveLabel, statValues, portrait, damage,
    }
  }

  private stats(actor: Actor, animate = true): void {
    const { keywords } = actor.unit
    actor.statValues = trackUnitStats(actor.unit, actor.statValues)
    renderUnitStatBadges(actor.badges, actor.statValues, animate)
    const illustrated = this.combat && actor.portrait
    actor.shadow.visible = !illustrated
    actor.shieldRing.visible = actor.shieldShell.visible = !illustrated && keywords.includes('shield')
    actor.gilding.visible = !illustrated && actor.unit.golden
    const passives = unitPassives(actor.unit, this.combat)
    renderPassiveBadges(actor.passiveLabel, passives, this.combat ? combatPassiveStyles : undefined)
    actor.label.title = [unitName(actor.unit), passiveSummary(passives), ...unitCardText(actor.unit)].filter(Boolean).join('\n')
    if (actor.portrait) {
      actor.portrait.title = actor.label.title
      actor.portrait.toggleAttribute('data-golden', actor.unit.golden)
    }
    actor.label.toggleAttribute('data-golden', actor.unit.golden)
    actor.character?.setGolden(actor.unit.golden)
  }

  private remove(actor: Actor): void {
    actor.character?.dispose()
    disposeVisualResources(actor.shieldRing, actor.pulse)
    actor.label.remove()
    actor.portrait?.remove()
    actor.root.removeFromParent()
  }

  private elapsed(playback: Playback, now: number): number {
    return playback.offset + Math.max(0, now - (playback.startedAt ?? now)) * this.speed
  }

  private frameTime(playback: Playback, now: number): number {
    const time = Math.min(this.elapsed(playback, now), playback.duration)
    if (!playback.heroStrike || !playback.impact) return time
    const start = playback.impact.at - (HERO_WINDUP_MS + HERO_TRAVEL_MS) * playback.scale
    if (time < start) return time

    // Preserve the hero windup and recovery even when frames arrive late.
    const limit = playback.lastHeroTime === undefined ? start
      : playback.lastHeroTime + MAX_HERO_FRAME_MS * this.speed * playback.scale
    const next = Math.min(time, limit)
    if (next < time) {
      playback.offset = next
      playback.startedAt = now
    }
    playback.lastHeroTime = next
    return next
  }

  private advance(playback: Playback, elapsed: number, { skipEffects = false, animateStats = true } = {}): void {
    const react = !skipEffects && !playback.reduced && !this.reducedMotion.matches
    while (playback.cursor < playback.cues.length && playback.cues[playback.cursor].time <= elapsed) {
      const cue = playback.cues[playback.cursor++]
      this.clearRetiring(cue.time)
      if (cue.event.type === 'Effect') {
        const duration = combatEffectDuration(cue.beatMs)
        if (!skipEffects && elapsed < cue.time + duration) {
          this.addArenaEffect(cue.event.effect, cue.time, duration, 'combat', !react)
        }
      } else {
        this.apply(cue, cue.event, playback.ownSide, animateStats, react && cue.time + 300 >= elapsed)
      }
    }
    this.clearRetiring(elapsed)
  }

  private apply({ time, beatMs }: Cue, event: Exclude<Outcome, { type: 'Effect' }>, ownSide: Playback['ownSide'],
    animateStats: boolean, react: boolean): void {
    if (event.type === 'Summon') {
      const actor = this.upsert(event.unit, event.slot, event.side === ownSide)
      actor.arrival = { kind: 'summon', at: time, duration: beatMs * 0.40 }
      if (react) this.arena.react('summon', actor.home, time / 1000)
      return
    }
    const actor = this.actors.get(event.unitId)
    if (!actor) return
    switch (event.type) {
      case 'Damage':
        if (react) this.reactAtActor('damage', actor, time)
        actor.unit = { ...actor.unit, health: event.health }
        actor.reaction = { kind: 'hit', at: time, duration: beatMs * 0.45, amount: animateStats ? event.amount : undefined }
        if (actor.damage && animateStats) actor.damage.textContent = `−${event.amount}`
        this.stats(actor, animateStats)
        break
      case 'ShieldBroken':
        if (react) this.reactAtActor('damage', actor, time)
        actor.unit = { ...actor.unit, keywords: actor.unit.keywords.filter(keyword => keyword !== 'shield') }
        actor.reaction = { kind: 'block', at: time, duration: beatMs * 0.43 }
        this.stats(actor, animateStats)
        break
      case 'Update': {
        const previous = actor.unit
        const updated = event.unit ?? { ...previous, attack: event.attack, health: event.health, keywords: event.keywords }
        const { attack, health, keywords } = updated
        const improved = attack > previous.attack || health > previous.health
          || keywords.some(keyword => !previous.keywords.includes(keyword)) || (updated.golden && !previous.golden)
        let current = actor
        if (updated.unitId !== previous.unitId) {
          current = this.upsert(updated, actor.slot, actor.friendly, actor.statValues, animateStats)
          current.move = actor.move
          current.arrival = actor.arrival
          current.reaction = actor.reaction
        } else {
          actor.unit = updated
          this.stats(actor, animateStats)
        }
        if ((improved || current !== actor) && current.reaction?.at !== time) {
          current.reaction = { kind: 'update', at: time, duration: beatMs * 0.45 }
        }
        break
      }
      case 'Move':
        actor.move = { from: this.positionAt(actor, time, new Vector3()), at: time, duration: beatMs * 0.23 }
        this.place(actor, event.slot)
        if (react) {
          const direction = this.attackVector.subVectors(actor.home, actor.move.from)
          this.arena.react('move', actor.move.from, time / 1000, direction)
          this.arena.react('move', actor.home, (time + actor.move.duration) / 1000, direction)
        }
        break
      case 'Death':
        actor.retired = { kind: 'death', at: time, duration: beatMs * 0.55 }
        actor.label.hidden = true
        actor.shieldRing.visible = actor.shieldShell.visible = false
        actor.gilding.visible = false
        this.actors.delete(actor.unit.id)
        const previous = this.retiring.get(actor.unit.id)
        if (previous) this.remove(previous)
        this.retiring.set(actor.unit.id, actor)
        break
    }
  }

  private clearRetiring(time: number): void {
    for (const [id, actor] of this.retiring) {
      const effect = actor.retired!
      if (time < effect.at + effect.duration) continue
      this.remove(actor)
      this.retiring.delete(id)
    }
  }

  private finish(playback: Playback): void {
    if (this.playback !== playback) return
    this.playback = undefined
    this.clearEffects()
    playback.onFinish()
  }

  private applyPlayerImpact(playback: Playback, animate: boolean): void {
    if (!playback.impact || playback.impactPlayed) return
    playback.impactPlayed = true
    if (playback.heroStrike) this.resolvedStrike = playback.impact
    playback.onImpact(playback.impact, animate)
  }

  private drawHeroStrike(playback: Playback, time: number): void {
    const impact = playback.impact
    if (!impact || !playback.heroStrike || playback.reduced || this.reducedMotion.matches) return
    const sinceImpact = (time - impact.at) / playback.scale
    if (sinceImpact < -(HERO_WINDUP_MS + HERO_TRAVEL_MS) || sinceImpact >= HERO_RECOVERY_MS) return
    const shot = this.heroes.strike(impact, this.projectHero, this.combat ? side => this.projectHeroHud(side) : undefined)
    const scale = this.width / (this.camera.right - this.camera.left)
    if (shot) this.effects.drawHeroStrike(shot.start, shot.end, shot.attack, sinceImpact, scale, impact, shot.heroId)
  }

  private positionAt(actor: Actor, time: number, output: Vector3): Vector3 {
    const move = actor.move
    return move ? output.lerpVectors(move.from, actor.home, smooth((time - move.at) / move.duration)) : output.copy(actor.home)
  }

  private addArenaEffect(effect: UnitEffect, at: number, duration: number, clock: 'combat' | 'recruit', reduced: boolean): void {
    this.effects.add(effect, at, duration, clock, reduced, this.effectAnchor)
    if (reduced || this.reducedMotion.matches) return
    const projectile = effect.outcome === 'damage' && effectLook(effect).pattern === 'bolt'
    const impactAt = at + (projectile ? duration * 0.28 : 0)
    const playback = this.playback
    const anchor = (id: string) => {
      const actor = this.actors.get(id)
      if (!actor || !playback || clock !== 'combat') return this.effectAnchor(id)
      return { position: this.terrainAnchor(playback, actor, id === effect.sourceId ? at : impactAt) }
    }
    this.arena.reactToEffect(effect, anchor, at / 1000, impactAt / 1000)
  }

  private reactAtActor(kind: ArenaReaction, actor: Actor, time: number): void {
    const playback = this.playback
    if (playback) this.arena.react(kind, this.terrainAnchor(playback, actor, time), time / 1000)
  }

  private terrainAnchor(playback: Playback, actor: Actor, time: number): Vector3 {
    const beat = (time - playback.intro) / playback.beatMs
    const attack = playback.attacks[Math.floor(beat)]
    const position = this.positionAt(actor, time, this.terrainPosition)
    if (attack?.attackerId === actor.unit.id) {
      const target = this.actors.get(attack.targetId) ?? this.retiring.get(attack.targetId)
      if (target) this.lunge(position, target, time, beat % 1)
    }
    return position
  }

  private reactToAttacks(playback: Playback, time: number): void {
    const previous = Math.max(playback.terrainThrough, time - 220)
    playback.terrainThrough = time
    if (time <= previous) return
    const first = Math.max(0, Math.floor((previous - playback.intro) / playback.beatMs))
    const last = Math.min(playback.attacks.length - 1, Math.floor((time - playback.intro) / playback.beatMs))
    for (let beat = first; beat <= last; beat += 1) {
      const attack = playback.attacks[beat]
      if (!attack) continue
      const attacker = this.actors.get(attack.attackerId) ?? this.retiring.get(attack.attackerId)
      const target = this.actors.get(attack.targetId) ?? this.retiring.get(attack.targetId)
      if (!attacker || !target) continue
      for (const phase of ATTACK_PHASES) {
        const at = playback.intro + (beat + phase) * playback.beatMs
        if (at <= previous || at > time) continue
        const from = this.positionAt(attacker, at, this.terrainPosition)
        const forward = this.lunge(from, target, at, phase)
        this.arena.react(phase === ATTACK_GUST_AT ? 'attack' : 'move', from, at / 1000,
          phase === ATTACK_RETREAT_AT ? forward.negate() : forward)
      }
    }
    const impact = playback.heroStrike ? playback.impact : undefined
    if (impact && previous < impact.at && impact.at <= time) {
      const target = this.heroes.effectAnchor(impact.near ? 'near' : 'far')
      if (target) this.arena.react('damage', target.position, impact.at / 1000)
    }
  }

  private readonly effectAnchor = (id: string): EffectAnchor | undefined => {
    const actor = this.actors.get(id) ?? this.retiring.get(id)
    if (!actor) {
      if (!this.playback || (id !== 'hero-left' && id !== 'hero-right')) return undefined
      const anchor = this.heroes.effectAnchor(id === `hero-${this.playback.ownSide}` ? 'near' : 'far')
      return anchor && { id, ...anchor }
    }
    const height = Math.max(0.62, actor.character?.bounds.max.y ?? 0.62) * this.actorScale(actor)
    return { id, position: actor.retired ? actor.root.position.clone() : actor.root.position, height }
  }

  private project(position: Vector3, lift = 0, depth = 0) {
    const projected = this.projected.copy(position)
    projected.y += lift
    projected.z += depth
    projected.project(this.camera)
    return { x: (projected.x + 1) * this.width / 2, y: (1 - projected.y) * this.height / 2 }
  }

  private readonly projectHero = (position: Vector3) => this.project(position)

  private projectHeroHud(side: 'near' | 'far') {
    const hud = this.host.parentElement?.querySelector(`.hero-hud[data-side='${side}']`)
    const field = this.host.getBoundingClientRect()
    const rect = hud?.getBoundingClientRect()
    return { x: rect ? rect.left - field.left + rect.width / 2 : field.width / 2, y: side === 'near' ? field.height - 12 : 12 }
  }

  private lunge(position: Vector3, target: Actor, time: number, phase: number): Vector3 {
    const forward = this.attackVector.subVectors(this.positionAt(target, time, this.targetPosition), position)
    const distance = forward.length()
    const approach = Math.min(smooth(phase / 0.34), smooth((1 - phase) / 0.40))
    position.addScaledVector(forward, Math.max(0, distance - 1.12) / Math.max(1, distance) * approach)
    // Cross the tabletop at ground level between the raised pads.
    position.y -= 0.18 * Math.sin(approach * Math.PI / 2)
    return forward
  }

  private readonly projectEffect = ({ id, position, height }: EffectAnchor) => {
    if (this.combat && (id === 'hero-left' || id === 'hero-right')) {
      const foot = this.projectHeroHud(id === `hero-${this.playback?.ownSide}` ? 'near' : 'far')
      return { foot, head: { ...foot, y: foot.y - 24 } }
    }
    const foot = this.project(position, 0.06)
    const actor = this.actors.get(id) ?? this.retiring.get(id)
    const head = this.combat && actor?.portrait ? { x: foot.x, y: foot.y - this.portraitWidth * 1.25 } : this.project(position, height)
    return { foot, head }
  }

  private readonly frame = (now: number) => {
    if (this.disposed) return
    this.frameId = requestAnimationFrame(this.frame)
    const playback = this.playback
    const time = playback ? this.frameTime(playback, now) : Infinity
    if (playback) {
      this.advance(playback, time)
      if (!playback.reduced && !this.reducedMotion.matches) playback.playSounds(time, this.speed)
    }
    this.draw(now, time, playback)
    if (playback) {
      if (playback.startedAt === undefined && this.width && this.height) {
        playback.startedAt = performance.now() + playback.startDelayMs
      }
      if (playback.impact && time >= playback.impact.at) {
        this.applyPlayerImpact(playback, time < playback.duration && !this.renderer.getContext().isContextLost())
      }
      if (time === playback.duration) this.finish(playback)
    }
  }

  private draw(now: number, time: number, playback?: Playback): void {
    if (!this.width || !this.height) return
    const beat = playback ? (time - playback.intro) / playback.beatMs : -1
    const index = Math.floor(beat)
    const attack = playback?.attacks[index]
    const phase = beat - index
    const reduced = this.reducedMotion.matches || playback?.reduced === true
    const heroImpact = playback?.heroStrike ? playback.impact : undefined
    const since = heroImpact ? (time - heroImpact.at) / playback!.scale : Infinity
    this.heroes.pose(now, heroImpact ?? this.resolvedStrike, since, reduced)
    if (heroImpact && playback && !reduced && !playback.heroCueStarted &&
        since > -(HERO_WINDUP_MS + HERO_TRAVEL_MS) && since < HERO_RECOVERY_MS) {
      this.effects.clear()
      playback.heroCueStarted = true
    }
    const strike = attack && !reduced ? 1 - smooth(Math.abs(phase - IMPACT) / 0.22) : 0
    if (reduced) this.arena.clearReactions()
    else if (playback) this.reactToAttacks(playback, time)
    this.arena.update(now / 1000, this.combat ? 0.43 + strike * 0.53 : 0, reduced, (playback ? time : now) / 1000)
    for (const actor of this.actors.values()) this.drawActor(actor, reduced ? 0 : now, time, attack, phase)
    for (const actor of this.retiring.values()) this.drawActor(actor, reduced ? 0 : now, time, attack, phase)
    if (!this.renderer.getContext().isContextLost()) this.renderer.render(this.scene, this.camera)
    this.effects.draw(now, time, this.width / (this.camera.right - this.camera.left) * 0.88, this.projectEffect)
    if (attack && !reduced && phase >= 0.24 && phase < 0.67) {
      const target = this.actors.get(attack.targetId) ?? this.retiring.get(attack.targetId)
      const source = this.actors.get(attack.attackerId)
      if (source && target) this.effects.drawAttack(
        this.projectAttack(source, source.home), this.projectAttack(target, target.root.position),
        (phase - 0.24) / 0.43, this.width / (this.camera.right - this.camera.left),
      )
    }
    if (playback) this.drawHeroStrike(playback, time)
  }

  private projectAttack(actor: Actor, position: Vector3) {
    if (!actor.portrait || !this.combat) return this.project(position, 0.9)
    const foot = this.project(position)
    return { x: foot.x, y: foot.y - this.portraitWidth * 0.62 }
  }

  private drawActor(actor: Actor, now: number, time: number, attack?: Attack, phase = 0): void {
    const { root, pivot } = actor
    const idleSeconds = (now / 1000 + actor.slot * 0.36 + Number(actor.friendly) * 0.47)
    let pose: Parameters<Character['sample']>[0] = 'idle'
    let progress = 0
    let yaw = actor.friendly ? 1.23 : -0.22
    let tilt = 0
    let retreating = false
    let scale = this.actorScale(actor)
    let opacity = 1
    this.positionAt(actor, time, root.position)
    const target = attack && attack.attackerId === actor.unit.id
      ? this.actors.get(attack.targetId) ?? this.retiring.get(attack.targetId)
      : undefined
    if (target) {
      const forward = this.lunge(root.position, target, time, phase)
      const aim = Math.min(smooth(phase / 0.18), smooth((1 - phase) / 0.23))
      const direction = Math.atan2(forward.x, forward.z)
      const delta = Math.atan2(Math.sin(direction - yaw), Math.cos(direction - yaw))
      yaw += delta * aim
      if (phase >= 0.24 && phase <= 0.67) {
        pose = 'attack'
        progress = (phase - 0.24) / 0.43
      } else {
        pose = 'run'
        retreating = phase > 0.67
        progress = (phase * 2.25) % 1
      }
    }

    const arriving = actor.arrival && time < actor.arrival.at + actor.arrival.duration
    const effect = actor.retired ?? (arriving ? actor.arrival : actor.reaction)
    if (effect && time >= effect.at && time < effect.at + effect.duration) {
      const age = clamp01((time - effect.at) / effect.duration)
      this.pulse(actor, effect.kind, age)
      if (effect.kind === 'death') {
        pose = 'death'
        progress = clamp01(age / 0.79)
        root.position.y -= smooth((age - 0.44) / 0.56) * 0.71
        scale *= 1 - smooth((age - 0.40) / 0.60) * 0.99
        opacity = 1 - progress * 0.66
      } else if (effect.kind === 'summon') {
        scale *= 0.16 + 0.84 * smooth(age / 0.72)
        opacity = smooth(age / 0.72)
        root.position.y += 0.28 * Math.sin(age * Math.PI)
      } else if (effect.kind === 'update') {
        scale *= 1 + 0.06 * Math.sin(age * Math.PI)
      } else if (pose !== 'attack') {
        pose = effect.kind
        progress = age
        tilt = -0.16 * Math.sin(age * Math.PI)
      }
    } else {
      actor.pulse.visible = false
    }

    pivot.rotation.set(tilt, yaw, 0, 'YXZ')
    pivot.scale.setScalar(scale)
    actor.shadow.rotation.z = yaw
    if (actor.character?.model.visible) actor.character.sample(pose, pose === 'run' && retreating ? 1 - progress : progress, idleSeconds)
    if (actor.marker) actor.marker.rotation.y = idleSeconds * 1.1
    if (this.combat && actor.portrait) {
      const { x, y } = this.project(root.position)
      const rotation = (pose === 'attack' ? -6 : pose === 'hit' ? 4 : 0) * Math.sin(progress * Math.PI)
      actor.portrait.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%) scale(${scale}) rotate(${rotation}deg)`
      actor.portrait.style.opacity = String(opacity)
      actor.portrait.toggleAttribute('data-attacking', !!target)
      actor.portrait.toggleAttribute('data-targeted', attack?.targetId === actor.unit.id)
      const hit = actor.reaction
      if (actor.damage) actor.damage.hidden = !hit?.amount || time < hit.at || time >= hit.at + hit.duration
    }
    if (!actor.retired) {
      // Keep both rows' stats readable while a model crosses the board to attack.
      const { x, y } = this.combat ? this.project(actor.home) : this.project(actor.home, 0.06, 0.81)
      actor.label.toggleAttribute('data-attacking', !!target && !actor.portrait)
      actor.label.toggleAttribute('data-targeted', attack?.targetId === actor.unit.id && !actor.portrait)
      actor.label.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,var(--battle-stat-offset, -25%))`
    }
  }

  private pulse(actor: Actor, kind: Effect['kind'], progress: number): void {
    actor.pulse.visible = true
    actor.pulse.material.color.setHex(kind === 'summon' ? actor.friendly ? NEAR_COLOR : FAR_COLOR : color[kind])
    actor.pulse.material.opacity = (1 - progress) * (kind === 'block' ? 0.98 : 0.84)
    actor.pulse.scale.setScalar(0.65 + 1.42 * smooth(progress))
  }
}
