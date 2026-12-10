import { economy, units } from '@autobattler/content'
import type { VisualId } from '@autobattler/content'
import { BOARD_SIZE } from '@autobattler/protocol'
import type { BattleView, CombatEvent, UnitView } from '@autobattler/protocol'
import {
  ACESFilmicToneMapping, Box3, Color, Group, MathUtils, Mesh, MeshBasicMaterial, OctahedronGeometry,
  OrthographicCamera, Plane, PlaneGeometry, Raycaster, Scene, SRGBColorSpace,
  Vector2, Vector3, WebGLRenderer,
} from 'three'
import { createArena, FAR_COLOR, makeContactShadow, makeRing, NEAR_COLOR, PAD_Y, ROW_DEPTH, SLOT_SPACING, slotCenter } from './scene/arena'
import { Character, CharacterLibrary, disposeVisualResources } from './scene/characters'

type Attack = Extract<CombatEvent, { type: 'Attack' }>
type Outcome = Exclude<CombatEvent, Attack>

interface Cue {
  event: Outcome
  time: number
  beatMs: number
}

interface Playback {
  cues: Cue[]
  attacks: Array<Attack | undefined>
  cursor: number
  beatMs: number
  duration: number
  ownSide: 'left' | 'right'
  startedAt: number
  offset: number
  onFinish: () => void
}

interface Effect {
  kind: 'hit' | 'block' | 'death' | 'summon'
  at: number
  duration: number
}

interface Actor {
  unit: UnitView
  visual: VisualId
  slot: number
  friendly: boolean
  home: Vector3
  root: Group
  pivot: Group
  marker: Mesh
  character?: Character
  shield: ReturnType<typeof makeRing>
  pulse: ReturnType<typeof makeRing>
  label: HTMLElement
  attackLabel: HTMLElement
  healthLabel: HTMLElement
  reaction?: Effect
  retired?: Effect
  arrival?: Effect
}

const INTRO_MS = 420
const OUTRO_MS = 520
const STRIKE_MS = 640
const IMPACT = 0.43
const cueOffsets = { Damage: IMPACT, ShieldBroken: IMPACT, Death: 0.53, Summon: 0.67 } as const
const color = { hit: 0xf49d77, block: 0xa6e3db, death: 0xd57c58, summon: 0xf1cb86 }
const clamp01 = (value: number) => MathUtils.clamp(value, 0, 1)
const smooth = (value: number) => MathUtils.smoothstep(value, 0, 1)

function timeline(battle: BattleView, ownSeat: number, offset: number, onFinish: () => void): Playback {
  const attacks: Playback['attacks'] = []
  const outcomes: { beat: number; event: Outcome; offset: number }[] = []
  let cueOffset = 0
  for (const event of battle.events) {
    if (event.type === 'Attack') {
      attacks.push(event)
      cueOffset = 0
    } else {
      if (!attacks.length) attacks.push(undefined)
      cueOffset = Math.max(cueOffset, cueOffsets[event.type])
      outcomes.push({ beat: attacks.length - 1, event, offset: cueOffset })
    }
  }
  const budget = economy.maxBattleMs - INTRO_MS - OUTRO_MS - 510
  const beatMs = Math.min(STRIKE_MS, budget / Math.max(1, attacks.length))
  const cues = outcomes.map(({ beat, event, offset: within }) => ({
    time: INTRO_MS + (beat + within) * beatMs,
    beatMs,
    event,
  }))
  return {
    attacks, cues, cursor: 0, beatMs,
    duration: INTRO_MS + attacks.length * beatMs + OUTRO_MS,
    ownSide: ownSeat !== battle.ghostSeat && ownSeat === battle.rightSeat ? 'right' : 'left',
    startedAt: performance.now(), offset, onFinish,
  }
}

export class BattleScene {
  private readonly renderer: WebGLRenderer
  private readonly scene = new Scene()
  private readonly camera = new OrthographicCamera(-10, 10, 5, -5, 0.1, 120)
  private readonly arena: Group
  private readonly labels: HTMLDivElement
  private readonly selection = makeRing(0.795, 0.90, 0xf1d298, 0.91)
  private readonly assets = new CharacterLibrary()
  private readonly requested = new Set<VisualId>()
  private readonly actors = new Map<string, Actor>()
  private readonly retiring = new Map<string, Actor>()
  private readonly shadowGeometry = new PlaneGeometry(1.78, 1.47)
  private readonly shadowMaterial = new MeshBasicMaterial({
    color: 0x000000, map: makeContactShadow(), transparent: true, depthWrite: false, opacity: 0.73,
  })
  private readonly markerGeometry = new OctahedronGeometry(0.21)
  private readonly markerMaterial = new MeshBasicMaterial({ color: 0xd4ad72 })
  private readonly raycaster = new Raycaster()
  private readonly slotPlane = new Plane(new Vector3(0, 1, 0), -PAD_Y)
  private readonly hitPoint = new Vector3()
  private readonly hitBox = new Box3()
  private readonly projected = new Vector3()
  private readonly attackVector = new Vector3()
  private readonly observer: ResizeObserver
  private readonly host: HTMLElement
  private readonly onSlot: (slot: number) => void
  private width = 0
  private height = 0
  private speed = 1
  private frameId = 0
  private disposed = false
  private combat = false
  private playback?: Playback

  constructor(host: HTMLElement, onSlot: (slot: number) => void) {
    this.host = host
    this.onSlot = onSlot
    const canvas = document.createElement('canvas')
    this.renderer = new WebGLRenderer({ canvas, antialias: true, alpha: false })
    this.renderer.outputColorSpace = SRGBColorSpace
    this.renderer.toneMapping = ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 1.05
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.65))

    this.scene.background = new Color(0x181c1b)
    this.arena = createArena()
    this.scene.add(this.arena, this.selection)
    this.selection.visible = false
    this.camera.position.set(3.82, 14.2, 20)
    this.camera.lookAt(0, 0.30, 0)
    this.camera.updateMatrixWorld(true)

    canvas.className = 'battle-scene-canvas'
    canvas.setAttribute('aria-hidden', 'true')
    Object.assign(canvas.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', display: 'block' })
    this.labels = document.createElement('div')
    this.labels.className = 'battle-scene-labels'
    this.labels.setAttribute('aria-hidden', 'true')
    Object.assign(this.labels.style, { position: 'absolute', inset: '0', overflow: 'hidden', pointerEvents: 'none' })
    host.append(canvas, this.labels)
    canvas.addEventListener('click', this.click)
    this.observer = new ResizeObserver(() => this.resize())
    this.observer.observe(host)
    this.resize()
    this.frameId = requestAnimationFrame(this.frame)
  }

  setBoard(board: Array<UnitView | null>, selectedSlot?: number): void {
    if (this.disposed) return
    this.playback = undefined
    this.combat = false
    this.arrange(board, [])
    this.setSelected(selectedSlot)
  }

  setSelected(slot: number | undefined): void {
    if (this.disposed) return
    this.selection.visible = !this.combat && slot !== undefined && Number.isInteger(slot) && slot >= 0 && slot < BOARD_SIZE
    if (this.selection.visible && slot !== undefined) {
      this.selection.position.copy(slotCenter(slot, true))
      this.selection.position.y += 0.011
    }
  }

  play(battle: BattleView, ownSeat: number, options: { elapsedMs?: number; onFinish: () => void }): void {
    if (this.disposed) return
    this.combat = true
    this.setSelected(undefined)
    const elapsed = options.elapsedMs ?? 0
    const playback = timeline(battle, ownSeat, Number.isFinite(elapsed) ? Math.max(0, elapsed) : 0, options.onFinish)
    this.playback = playback
    const enemySide = playback.ownSide === 'left' ? 'right' : 'left'
    this.arrange(battle[playback.ownSide], battle[enemySide])
    this.advance(playback, Math.min(playback.offset, playback.duration))
  }

  setSpeed(speed: number): void {
    if (!Number.isFinite(speed) || speed <= 0 || speed === this.speed) return
    if (this.playback) {
      const now = performance.now()
      this.playback.offset = this.elapsed(this.playback, now)
      this.playback.startedAt = now
    }
    this.speed = speed
  }

  skip(): void {
    const playback = this.playback
    if (!playback) return
    this.advance(playback, playback.duration)
    this.draw(performance.now(), playback.duration)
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
      const home = actor.home
      this.hitBox.min.set(home.x - 0.55, home.y, home.z - 0.49)
      this.hitBox.max.set(home.x + 0.55, home.y + actor.character.height, home.z + 0.49)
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
    this.assets.dispose()
    disposeVisualResources(this.arena, this.selection)
    this.shadowGeometry.dispose()
    this.shadowMaterial.map?.dispose()
    this.shadowMaterial.dispose()
    this.markerGeometry.dispose()
    this.markerMaterial.dispose()
    this.renderer.domElement.removeEventListener('click', this.click)
    this.renderer.dispose()
    this.renderer.domElement.remove()
    this.labels.remove()
  }

  private readonly click = (event: MouseEvent) => {
    const slot = this.slotAt(event.clientX, event.clientY)
    if (slot !== undefined) this.onSlot(slot)
  }

  private resize(): void {
    const width = this.host.clientWidth
    const height = this.host.clientHeight
    if (width === this.width && height === this.height) return
    this.width = width
    this.height = height
    if (!width || !height) return
    const aspect = width / height
    const halfHeight = Math.max(4.10, 9.18 / aspect)
    this.camera.left = -halfHeight * aspect
    this.camera.right = halfHeight * aspect
    this.camera.top = halfHeight + 0.33
    this.camera.bottom = -halfHeight + 0.33
    this.camera.updateProjectionMatrix()
    this.renderer.setSize(width, height, false)
    this.labels.style.setProperty('--battle-scene-label-size', `${MathUtils.clamp(width / 41, 8, 11)}px`)
  }

  private arrange(own: Array<UnitView | null>, enemy: Array<UnitView | null>): void {
    for (const actor of this.retiring.values()) this.remove(actor)
    this.retiring.clear()
    const keep = new Set<string>()
    const place = (board: Array<UnitView | null>, friendly: boolean) => {
      for (let slot = 0; slot < BOARD_SIZE; slot += 1) {
        const unit = board[slot]
        if (!unit) continue
        const actor = this.upsert(unit, slot, friendly)
        actor.reaction = actor.arrival = actor.retired = undefined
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

  private upsert(unit: UnitView, slot: number, friendly: boolean): Actor {
    const visual = units[unit.unitId]?.visual ?? 'knight'
    let actor = this.actors.get(unit.id)
    if (!actor || actor.visual !== visual) {
      if (actor) this.remove(actor)
      actor = this.createActor(unit, visual, slot, friendly)
      this.actors.set(unit.id, actor)
    }
    actor.unit = unit
    actor.slot = slot
    actor.friendly = friendly
    actor.home.copy(slotCenter(slot, friendly))
    actor.root.position.copy(actor.home)
    actor.label.dataset.side = friendly ? 'friendly' : 'enemy'
    actor.label.dataset.slot = String(slot)
    this.stats(actor)
    return actor
  }

  private createActor(unit: UnitView, visual: VisualId, slot: number, friendly: boolean): Actor {
    const root = new Group()
    const pivot = new Group()
    const marker = new Mesh(this.markerGeometry, this.markerMaterial)
    marker.position.y = 0.25
    const shadow = new Mesh(this.shadowGeometry, this.shadowMaterial)
    shadow.rotation.x = -Math.PI / 2
    shadow.position.y = 0.007
    const shield = makeRing(0.61, 0.70, 0xadede1, 0.78)
    shield.position.y = 0.016
    const pulse = makeRing(0.52, 0.66, color.hit, 0)
    pulse.position.y = 0.024
    pulse.visible = false
    pivot.add(marker)
    root.add(shadow, shield, pulse, pivot)
    this.scene.add(root)

    const label = document.createElement('span')
    label.className = 'battle-scene-label'
    label.dataset.unitId = unit.id
    label.style.cssText = 'position:absolute;top:0;left:0;display:inline-flex;gap:.32em;align-items:center;padding:.18em .39em;'
      + 'border:1px solid var(--battle-scene-label-border,#625644);border-radius:4px;'
      + 'background:var(--battle-scene-label-background,#1c211fec);font:600 var(--battle-scene-label-size,11px)/1 system-ui,sans-serif;'
      + 'white-space:nowrap;font-variant-numeric:tabular-nums;'
    const attackLabel = document.createElement('span')
    attackLabel.className = 'battle-scene-attack'
    attackLabel.style.color = 'var(--battle-scene-label-attack,#f0cc91)'
    const healthLabel = document.createElement('span')
    healthLabel.className = 'battle-scene-health'
    healthLabel.style.color = 'var(--battle-scene-label-health,#d1e9df)'
    label.append(attackLabel, healthLabel)
    this.labels.append(label)

    const actor: Actor = { unit, visual, slot, friendly, home: slotCenter(slot, friendly), root, pivot, marker, shield, pulse, label, attackLabel, healthLabel }
    this.attachCharacter(actor)
    if (!actor.character && !this.requested.has(visual)) {
      this.requested.add(visual)
      void this.assets.load(visual).then(asset => {
        if (!asset || this.disposed) return
        for (const active of this.actors.values()) if (active.visual === visual) this.attachCharacter(active)
        for (const retiring of this.retiring.values()) if (retiring.visual === visual) this.attachCharacter(retiring)
      })
    }
    return actor
  }

  private attachCharacter(actor: Actor): void {
    const asset = this.assets.get(actor.visual)
    if (!asset || actor.character) return
    actor.character = new Character(asset)
    actor.pivot.add(actor.character.model)
    actor.marker.removeFromParent()
  }

  private stats(actor: Actor): void {
    actor.attackLabel.textContent = `${actor.unit.attack}\u202f⚔\uFE0E`
    actor.healthLabel.textContent = `${actor.unit.health}\u202f♥\uFE0E`
    actor.shield.visible = actor.unit.keywords.includes('shield')
    actor.label.style.setProperty('--battle-scene-label-border', actor.unit.golden ? '#ac854c' : actor.friendly ? '#4b7267' : '#8d604f')
  }

  private remove(actor: Actor): void {
    actor.character?.dispose()
    disposeVisualResources(actor.shield, actor.pulse)
    actor.label.remove()
    actor.root.removeFromParent()
  }

  private elapsed(playback: Playback, now: number): number {
    return playback.offset + Math.max(0, now - playback.startedAt) * this.speed
  }

  private advance(playback: Playback, elapsed: number): void {
    while (playback.cursor < playback.cues.length && playback.cues[playback.cursor].time <= elapsed) {
      const cue = playback.cues[playback.cursor++]
      this.clearRetiring(cue.time)
      this.apply(cue, playback.ownSide)
    }
    this.clearRetiring(elapsed)
  }

  private apply({ event, time, beatMs }: Cue, ownSide: Playback['ownSide']): void {
    if (event.type === 'Summon') {
      const actor = this.upsert(event.unit, event.slot, event.side === ownSide)
      actor.arrival = { kind: 'summon', at: time, duration: beatMs * 0.40 }
      return
    }
    const actor = this.actors.get(event.unitId)
    if (!actor) return
    switch (event.type) {
      case 'Damage':
        actor.unit = { ...actor.unit, health: event.health }
        actor.reaction = { kind: 'hit', at: time, duration: beatMs * 0.32 }
        this.stats(actor)
        break
      case 'ShieldBroken':
        actor.unit = { ...actor.unit, keywords: actor.unit.keywords.filter(keyword => keyword !== 'shield') }
        actor.reaction = { kind: 'block', at: time, duration: beatMs * 0.43 }
        this.stats(actor)
        break
      case 'Death':
        actor.retired = { kind: 'death', at: time, duration: beatMs * 0.55 }
        actor.label.hidden = true
        actor.shield.visible = false
        this.actors.delete(actor.unit.id)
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
    playback.onFinish()
  }

  private readonly frame = (now: number) => {
    if (this.disposed) return
    this.frameId = requestAnimationFrame(this.frame)
    const playback = this.playback
    const time = playback ? Math.min(this.elapsed(playback, now), playback.duration) : 0
    if (playback) this.advance(playback, time)
    this.draw(now, time)
    if (playback && time === playback.duration) this.finish(playback)
  }

  private draw(now: number, time: number): void {
    if (!this.width || !this.height || this.renderer.getContext().isContextLost()) return
    const playback = this.playback
    const beat = playback ? (time - INTRO_MS) / playback.beatMs : -1
    const index = Math.floor(beat)
    const attack = playback?.attacks[index]
    for (const actor of this.actors.values()) this.drawActor(actor, now, time, attack, beat - index)
    for (const actor of this.retiring.values()) this.drawActor(actor, now, time, attack, beat - index)
    this.renderer.render(this.scene, this.camera)
  }

  private drawActor(actor: Actor, now: number, time: number, attack?: Attack, phase = 0): void {
    const { root, pivot, home } = actor
    const idleSeconds = (now / 1000 + actor.slot * 0.36 + Number(actor.friendly) * 0.47)
    let pose: Parameters<Character['sample']>[0] = 'idle'
    let progress = 0
    let yaw = actor.friendly ? 0.45 : -0.31
    let tilt = 0
    let scale = actor.unit.golden ? 1.06 : 1
    root.position.copy(home)
    const target = attack && attack.attackerId === actor.unit.id
      ? this.actors.get(attack.targetId) ?? this.retiring.get(attack.targetId)
      : undefined
    if (target) {
      const forward = this.attackVector.subVectors(target.home, home)
      const distance = forward.length()
      const approach = Math.min(smooth(phase / 0.34), smooth((1 - phase) / 0.40))
      const aim = Math.min(smooth(phase / 0.18), smooth((1 - phase) / 0.23))
      const direction = Math.atan2(forward.x, forward.z)
      const delta = Math.atan2(Math.sin(direction - yaw), Math.cos(direction - yaw))
      yaw += delta * aim
      root.position.addScaledVector(forward, Math.max(0, distance - 1.12) / Math.max(1, distance) * approach)
      // Cut across the tabletop rather than holding the height of a distant pad.
      root.position.y -= 0.18 * Math.sin(approach * Math.PI / 2)
      if (phase >= 0.24 && phase <= 0.67) {
        pose = 'attack'
        progress = (phase - 0.24) / 0.43
      } else {
        pose = 'run'
        progress = (phase * 2.25) % 1
      }
    }

    const effect = actor.retired ?? actor.reaction ?? actor.arrival
    if (effect && time >= effect.at && time < effect.at + effect.duration) {
      const age = clamp01((time - effect.at) / effect.duration)
      this.pulse(actor, effect.kind, age)
      if (effect.kind === 'death') {
        pose = 'death'
        progress = clamp01(age / 0.79)
        if (actor.visual === 'fox') tilt = smooth(age / 0.52) * 1.38
        root.position.y -= smooth((age - 0.44) / 0.56) * 0.71
        scale *= 1 - smooth((age - 0.40) / 0.60) * 0.99
      } else if (effect.kind === 'summon') {
        scale *= 0.16 + 0.84 * smooth(age / 0.72)
        root.position.y += 0.28 * Math.sin(age * Math.PI)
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
    actor.character?.sample(pose, progress, idleSeconds)
    actor.marker.rotation.y = idleSeconds * 1.1
    if (!actor.retired) {
      const pos = this.projected.copy(root.position)
      pos.z += 0.81
      pos.y += 0.06
      pos.project(this.camera)
      const x = (pos.x + 1) * this.width / 2
      const y = (1 - pos.y) * this.height / 2
      actor.label.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-25%)`
    }
  }

  private pulse(actor: Actor, kind: Effect['kind'], progress: number): void {
    actor.pulse.visible = true
    actor.pulse.material.color.setHex(kind === 'summon' ? actor.friendly ? NEAR_COLOR : FAR_COLOR : color[kind])
    actor.pulse.material.opacity = (1 - progress) * (kind === 'block' ? 0.98 : 0.84)
    actor.pulse.scale.setScalar(0.65 + 1.42 * smooth(progress))
  }
}
