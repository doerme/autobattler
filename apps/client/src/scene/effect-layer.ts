import { MathUtils, Vector3 } from 'three'
import type { UnitEffect } from '@autobattler/protocol'
import { effectGainNodes, effectLook, effectTargetLook } from '../unit-effects'
import type { EffectLook } from '../unit-effects'
import { HERO_RECOVERY_MS, HERO_TRAVEL_MS, HERO_WINDUP_MS, impactLoss } from './battle-presentation'
import type { PlayerImpact } from './battle-presentation'
import { drawHeroEffects } from './hero-effects'
import type { HeroAttack } from './hero-models'
import { harborHero, heroIllustration } from '../harbor-content'

interface Point { x: number; y: number }
interface ScreenAnchor { foot: Point; head: Point }
export interface EffectAnchor { id: string; position: Vector3; height: number }

interface TargetFlash {
  anchor: EffectAnchor
  look: EffectLook
  gains: UnitEffect['targets'][number]
  label?: HTMLSpanElement
}

interface Flash {
  effect: UnitEffect
  look: ReturnType<typeof effectLook>
  targets: Map<string, TargetFlash>
  source?: EffectAnchor
  label?: HTMLSpanElement
  at: number
  duration: number
  clock: 'combat' | 'recruit'
  reduced: boolean
  count: number
}

const TAU = Math.PI * 2
const clamp01 = (value: number) => MathUtils.clamp(value, 0, 1)
const smooth = (value: number) => MathUtils.smoothstep(value, 0, 1)
const body = ({ foot, head }: ScreenAnchor) => ({ x: (foot.x + head.x) / 2, y: MathUtils.lerp(foot.y, head.y, 0.62) })

function polygon(ctx: CanvasRenderingContext2D, sides: number, radius: number, angle: number) {
  ctx.beginPath()
  for (let i = 0; i < sides; i += 1) {
    const theta = angle + TAU * i / sides
    ctx.lineTo(Math.cos(theta) * radius, Math.sin(theta) * radius)
  }
  ctx.closePath()
  ctx.stroke()
}

function spark(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number) {
  const step = Math.max(1, Math.round(radius / 2))
  const left = Math.round(x / step) * step - step
  const top = Math.round(y / step) * step - step
  ctx.fillRect(left, top, step * 2, step * 2)
  if (step > 1) {
    ctx.fillRect(left + step / 2, top - step, step, step * 4)
    ctx.fillRect(left - step, top + step / 2, step * 4, step)
  }
}

function cross(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number) {
  ctx.fillRect(x - radius, y - 0.6, radius * 2, 1.2)
  ctx.fillRect(x - 0.6, y - radius, 1.2, radius * 2)
}

function burst(ctx: CanvasRenderingContext2D, look: EffectLook, anchor: ScreenAnchor, radius: number,
  age: number, strength: number, golden = false) {
  const { foot, head } = anchor
  const { pattern, color } = look
  const power = strength * (1 - smooth((age - 0.32) / 0.68)) * (0.65 + 0.35 * smooth(age / 0.15))
  const ring = radius * MathUtils.lerp(0.49, 1.16, smooth(age))
  ctx.save()
  ctx.strokeStyle = ctx.fillStyle = color
  ctx.lineWidth = golden ? 2.1 : 1.5
  ctx.shadowColor = color
  ctx.shadowBlur = Math.min(radius * 0.16, 4)
  ctx.lineJoin = 'miter'
  ctx.globalAlpha = power * 0.8
  ctx.translate(foot.x, foot.y)
  if (pattern === 'hex') {
    ctx.scale(1, 0.51)
    polygon(ctx, 6, ring, age * 1.7)
    polygon(ctx, 6, ring * 0.70, -age * 1.3)
    ctx.scale(1, 1 / 0.51)
  } else {
    ctx.scale(1, 0.41)
    polygon(ctx, 8, ring, Math.PI / 8)
    if (pattern === 'flare' || pattern === 'spirit' || golden) {
      ctx.globalAlpha *= 0.57
      polygon(ctx, 8, ring * 1.2, Math.PI / 8 + age * 0.6)
    }
    ctx.scale(1, 1 / 0.41)
  }

  const lift = Math.max(radius * 0.65, foot.y - head.y)
  ctx.globalAlpha = power
  if (pattern === 'shield') {
    ctx.save()
    ctx.translate(0, -lift * 0.49)
    ctx.scale(1, 1.23)
    ctx.lineWidth = 2.4
    polygon(ctx, 6, radius * (0.63 + age * 0.31), Math.PI / 2)
    ctx.globalAlpha *= 0.45
    polygon(ctx, 6, radius * (0.75 + age * 0.34), Math.PI / 2)
    ctx.restore()
  } else if (pattern === 'spiral' || pattern === 'spirit') {
    for (const turn of [0, Math.PI]) {
      ctx.beginPath()
      for (let i = 0; i <= 20; i += 1) {
        const along = i / 20
        const angle = turn + along * TAU * 0.79 - age * TAU
        ctx.lineTo(Math.sin(angle) * ring * (1 - along * 0.45), -along * lift * (0.63 + age * 0.43))
      }
      ctx.stroke()
    }
  } else if (pattern === 'flare') {
    ctx.beginPath()
    for (let i = 0; i < 7; i += 1) {
      const angle = (i / 6 - 0.5) * Math.PI * 0.78
      ctx.moveTo(Math.sin(angle) * ring * 0.32, -Math.cos(angle) * lift * 0.26)
      ctx.lineTo(Math.sin(angle) * ring * 1.07, -Math.cos(angle) * lift * (0.73 + age * 0.25))
    }
    ctx.stroke()
  } else if (pattern === 'slash') {
    for (const offset of [-0.30, 0.08, 0.43]) {
      const y = -lift * (0.60 + offset + age * 0.18)
      ctx.lineWidth = offset === 0.08 ? 3 : 1.3
      ctx.beginPath()
      ctx.moveTo(-ring * 0.98, y + radius * 0.28)
      ctx.lineTo(ring * 0.12, y + radius * 0.14)
      ctx.lineTo(ring * 1.05, y - radius * 0.29)
      ctx.stroke()
    }
  }

  const count = golden ? 12 : 8
  const particle = pattern === 'bloom' ? cross : spark
  for (let i = 0; i < count; i += 1) {
    const angle = i * TAU / count + age * (pattern === 'spirit' ? 2.7 : 0.85)
    const spread = ring * (0.73 + (i % 3) * 0.16)
    const rise = lift * (age * (0.38 + (i % 3) * 0.27) + (i % 4) * 0.14)
    ctx.fillStyle = i % 3 === 0 ? '#fff8e5' : color
    particle(ctx, Math.cos(angle) * spread, Math.sin(angle) * spread * 0.39 - rise,
      Math.max(1.7, radius * (0.072 + (i % 3) * 0.023) * (1 - age * 0.42)))
  }
  ctx.restore()
}

function transfer(ctx: CanvasRenderingContext2D, source: Point, target: Point, look: EffectLook,
  radius: number, age: number, projectile: boolean) {
  const dx = target.x - source.x
  const dy = target.y - source.y
  if (Math.hypot(dx, dy) < radius * 0.75 || age > 0.52) return
  const arch = MathUtils.clamp(Math.abs(dx) * 0.16 + radius * 0.7, 10, radius * 2.2)
  const pointAt = (t: number) => ({ x: source.x + dx * t, y: source.y + dy * t - Math.sin(t * Math.PI) * arch })
  const head = clamp01(age / (projectile ? 0.34 : 0.26))
  const tail = Math.max(0, head - (projectile ? 0.36 : 0.57))
  const tip = pointAt(head)
  ctx.save()
  ctx.strokeStyle = ctx.shadowColor = look.color
  ctx.shadowBlur = 5
  ctx.globalAlpha = (projectile ? 0.95 : 0.69) * (1 - smooth((age - 0.33) / 0.19))
  ctx.lineCap = 'square'
  ctx.lineWidth = projectile ? 4 : 2
  ctx.beginPath()
  for (let i = 0; i <= 10; i += 1) {
    const point = pointAt(MathUtils.lerp(tail, head, i / 10))
    ctx.lineTo(point.x, point.y)
  }
  ctx.stroke()
  ctx.fillStyle = '#fff4db'
  spark(ctx, tip.x, tip.y, Math.max(3.4, radius * (projectile ? 0.20 : 0.13)))
  ctx.restore()
}

function bladeArc(ctx: CanvasRenderingContext2D, size: number, color: string) {
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.moveTo(-1.03 * size, 0.57 * size)
  ctx.lineTo(-0.4 * size, 0.43 * size)
  ctx.lineTo(0.33 * size, 0.12 * size)
  ctx.lineTo(0.75 * size, -0.27 * size)
  ctx.lineTo(0.98 * size, -0.68 * size)
  ctx.lineTo(0.87 * size, -0.12 * size)
  ctx.lineTo(0.49 * size, 0.33 * size)
  ctx.lineTo(-0.14 * size, 0.59 * size)
  ctx.closePath()
  ctx.fill()
}

export class EffectLayer {
  private readonly canvas = document.createElement('canvas')
  private readonly context = this.canvas.getContext('2d')
  private readonly labels = document.createElement('div')
  private readonly cutIn = document.createElement('div')
  private readonly cutInPortrait = document.createElement('img')
  private readonly cutInName = document.createElement('strong')
  private impactLabel?: HTMLSpanElement
  private readonly flashes: Flash[] = []
  private width = 0
  private height = 0
  private painted = false

  constructor(host: HTMLElement) {
    this.canvas.className = 'unit-effects-canvas'
    this.labels.className = 'unit-effects-labels'
    this.canvas.setAttribute('aria-hidden', 'true')
    this.labels.setAttribute('aria-hidden', 'true')
    this.cutIn.className = 'harbor-cut-in'
    this.cutIn.hidden = true
    this.cutIn.setAttribute('aria-hidden', 'true')
    this.cutInPortrait.alt = ''
    const caption = document.createElement('span')
    const title = document.createElement('small')
    title.textContent = '终场一击'
    caption.append(title, this.cutInName)
    this.cutIn.append(this.cutInPortrait, caption)
    host.append(this.canvas, this.labels, this.cutIn)
  }

  resize(width: number, height: number, ratio: number): void {
    this.width = width
    this.height = height
    this.canvas.width = Math.round(width * ratio)
    this.canvas.height = Math.round(height * ratio)
    this.context?.setTransform(ratio, 0, 0, ratio, 0, 0)
  }

  private makeLabel(text: string, color: string, target = false): HTMLSpanElement {
    const label = document.createElement('span')
    label.className = target ? 'unit-effect-tag unit-effect-gain' : 'unit-effect-tag'
    label.textContent = text
    label.style.setProperty('--effect-ink', color)
    label.hidden = true
    this.labels.append(label)
    return label
  }

  add(effect: UnitEffect, at: number, duration: number, clock: Flash['clock'], reduced: boolean,
    anchorFor: (id: string) => EffectAnchor | undefined): void {
    const source = anchorFor(effect.sourceId)
    const targets = effect.targets.flatMap(target => {
      const anchor = target.id === source?.id ? source : anchorFor(target.id)
      return anchor ? [{ target, anchor }] : []
    })
    if (!source && !targets.length) return
    const captainCue = clock === 'combat' && !!effect.heroId
    let flash = this.flashes.findLast(value => value.clock === clock && (captainCue ? value.at === at : Math.abs(value.at - at) < 100)
      && value.effect.sourceId === effect.sourceId && value.effect.unitId === effect.unitId && value.effect.heroId === effect.heroId
      && value.effect.golden === effect.golden && value.effect.trigger === effect.trigger && value.effect.outcome === effect.outcome
      && value.effect.crewSkill === effect.crewSkill)
    if (!flash) {
      const look = effectLook(effect)
      if (this.flashes.length === 48) this.remove(this.flashes.shift()!)
      flash = { effect, source, look, at, duration, clock, reduced, count: 0, targets: new Map() }
      this.flashes.push(flash)
    }
    flash.count += 1
    const label = `${flash.look.label}${!captainCue && flash.count > 1 ? ` ×${flash.count}` : ''}`
    if (!flash.label) flash.label = this.makeLabel(label, flash.look.color)
    else flash.label.textContent = label

    for (const { anchor, target } of targets) {
      const previous = flash.targets.get(target.id)
      const gains = previous ? {
        id: target.id,
        attackGain: (previous.gains.attackGain ?? 0) + (target.attackGain ?? 0),
        healthGain: (previous.gains.healthGain ?? 0) + (target.healthGain ?? 0),
        damageBonus: (previous.gains.damageBonus ?? 0) + (target.damageBonus ?? 0),
        damageReduction: (previous.gains.damageReduction ?? 0) + (target.damageReduction ?? 0),
        attackLoss: (previous.gains.attackLoss ?? 0) + (target.attackLoss ?? 0),
        initiativeGain: (previous.gains.initiativeGain ?? 0) + (target.initiativeGain ?? 0),
        keywords: [...new Set([...(previous.gains.keywords ?? []), ...(target.keywords ?? [])])],
      } : target
      const look = effectTargetLook(effect, gains, flash.look)
      const content = effectGainNodes(gains, effect)
      const targetLabel = previous?.label ?? (content.length ? this.makeLabel('', look.color, true) : undefined)
      if (targetLabel) {
        targetLabel.replaceChildren(...content)
        targetLabel.style.setProperty('--effect-ink', look.color)
      }
      flash.targets.set(target.id, { anchor, look, gains, label: targetLabel })
    }
  }

  draw(now: number, combatTime: number, scale: number, project: (anchor: EffectAnchor) => ScreenAnchor): void {
    const ctx = this.context
    this.cutIn.hidden = true
    if ((!this.flashes.length && !this.painted) || !this.width || !this.height) return
    ctx?.clearRect(0, 0, this.width, this.height)
    this.painted = false
    const radius = MathUtils.clamp(scale * 0.83, 11, 44)
    const sourceLanes = new Map<string, number>()
    const targetLanes = new Map<string, number>()
    for (let i = this.flashes.length - 1; i >= 0; i -= 1) {
      const flash = this.flashes[i]
      const elapsed = (flash.clock === 'combat' ? combatTime : now) - flash.at
      if (elapsed < 0) continue
      if (elapsed >= flash.duration) {
        this.remove(flash)
        this.flashes.splice(i, 1)
        continue
      }
      const progress = elapsed / flash.duration
      const age = flash.reduced ? 0.32 : progress
      const opacity = flash.reduced ? 1 : 1 - smooth((progress - 0.60) / 0.40)
      const source = flash.source && project(flash.source)
      const targets = [...flash.targets.values()]
      const first = targets[0]
      const focus = source ?? (first && project(first.anchor))
      const captainCue = flash.clock === 'combat' && !!flash.effect.heroId
      const drawBursts = captainCue ? undefined : ctx
      if (drawBursts && source) burst(drawBursts, flash.look, source, radius, age, 1, flash.effect.golden)
      if (flash.label && focus) {
        this.positionLabel(flash.label, flash.source?.id ?? first.anchor.id, focus.head, opacity, age, sourceLanes, false)
      }
      for (const target of targets) {
        const same = target.anchor.id === flash.source?.id
        const mark = same && source ? source : project(target.anchor)
        const projectile = flash.effect.outcome === 'damage' && flash.look.pattern === 'bolt'
        if (drawBursts && source && !same && !flash.reduced && (projectile || flash.effect.outcome === 'buff' || flash.effect.outcome === 'summon')) {
          transfer(drawBursts, body(source), body(mark), flash.look, radius, age, projectile)
        }
        const delay = projectile && !flash.reduced ? 0.28 : 0
        const highlightsGrant = captainCue && flash.effect.outcome === 'action' && !target.label
        if (ctx && age >= delay && (highlightsGrant || (drawBursts && (!same || target.look.pattern !== flash.look.pattern)))) {
          burst(ctx, target.look, mark, radius * (same ? 0.84 : 0.96), (age - delay) / (1 - delay), 0.88)
        }
        if (target.label) this.positionLabel(target.label, target.anchor.id, mark.head, opacity, age, targetLanes, true)
      }
      this.painted = true
    }
  }

  drawAttack(source: Point, target: Point, age: number, scale: number): void {
    const ctx = this.context
    if (!ctx) return
    const size = MathUtils.clamp(scale * 1.15, 24, 78)
    const direction = source.x > target.x ? -1 : 1
    ctx.save()
    ctx.translate(target.x, target.y + size * 0.12)
    ctx.scale(direction, 1)
    ctx.rotate(MathUtils.clamp((target.y - source.y) * direction / (size * 3), -0.36, 0.36))
    const opacity = smooth(age / 0.38) * (1 - smooth((age - 0.49) / 0.51))
    ctx.globalAlpha = opacity * 0.66
    bladeArc(ctx, size * (0.72 + age * 0.63), '#aa8cf5')
    ctx.globalAlpha = opacity
    bladeArc(ctx, size * (0.53 + age * 0.49), '#fff3ce')
    for (let i = 0; i < 9; i += 1) {
      const angle = i * 2.39996
      const spread = size * (0.33 + age * (0.32 + (i % 4) * 0.15))
      ctx.fillStyle = i % 3 ? '#f5c583' : '#f4f1ff'
      const chip = Math.max(1, size * 0.07 * (1 - age))
      spark(ctx, Math.cos(angle) * spread, Math.sin(angle) * spread * 0.72, chip)
    }
    ctx.restore()
    this.painted = true
  }

  private positionLabel(label: HTMLSpanElement, id: string, point: Point, opacity: number, age: number,
    lanes: Map<string, number>, target: boolean) {
    const lane = lanes.get(id) ?? 0
    lanes.set(id, lane + 1)
    label.hidden = lane > 1
    if (label.hidden) return
    const x = MathUtils.clamp(point.x, 50, this.width - 50)
    const offset = target ? 14 + lane * 22 : -10 - lane * 18
    const y = MathUtils.clamp(point.y + offset - age * 10, 12, this.height - 12)
    label.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-50%)`
    label.style.opacity = opacity.toFixed(2)
  }

  drawHeroStrike(source: Point, target: Point, attack: HeroAttack, elapsed: number, scale: number, impact: PlayerImpact, heroId?: string): void {
    if (elapsed < -(HERO_TRAVEL_MS + HERO_WINDUP_MS) || elapsed >= HERO_RECOVERY_MS) return
    if (heroId && elapsed < -HERO_TRAVEL_MS) this.showCutIn(heroId, (elapsed + HERO_TRAVEL_MS + HERO_WINDUP_MS) / HERO_WINDUP_MS)
    const size = MathUtils.clamp(scale * 0.81, 16, 40)
    if (this.context) {
      drawHeroEffects(this.context, source, target, attack, elapsed, size, !!impact.ghost)
      this.painted = true
    }
    if (elapsed >= 0) this.positionImpact({ x: target.x, y: target.y - size * 1.22 }, elapsed / HERO_RECOVERY_MS, impact)
  }

  private showCutIn(heroId: string, age: number): void {
    if (this.cutIn.dataset.heroId !== heroId) {
      this.cutIn.dataset.heroId = heroId
      this.cutInPortrait.src = heroIllustration(heroId) ?? ''
      this.cutInName.textContent = harborHero(heroId)?.name ?? ''
    }
    if (!this.cutInPortrait.getAttribute('src')) return
    this.cutIn.hidden = false
    this.cutIn.style.opacity = String(smooth(age / 0.22) * (1 - smooth((age - 0.77) / 0.23)))
    this.cutIn.style.setProperty('--cue-slide', `${-18 * (1 - smooth(age / 0.38))}px`)
  }

  private positionImpact(target: Point, progress: number, impact: PlayerImpact) {
    if (!this.impactLabel) {
      const label = this.makeLabel('', '#ffbdad')
      label.classList.add('player-impact-tag')
      if (impact.ghost) label.textContent = '幻影消散'
      else {
        const damage = document.createElement('strong')
        damage.textContent = impactLoss(impact)
        label.append(damage, `${impact.name}受到伤害`)
      }
      label.hidden = false
      this.impactLabel = label
    }
    const x = MathUtils.clamp(target.x, 86, this.width - 86)
    const y = MathUtils.clamp(target.y - 13 - smooth(progress) * 25, 32, this.height - 36)
    this.impactLabel.style.transform = `translate(${x}px,${y}px) translate(-50%,-50%)`
    this.impactLabel.style.opacity = String(1 - smooth((progress - 0.62) / 0.38))
  }

  clear(): void {
    for (const flash of this.flashes) this.remove(flash)
    this.flashes.length = 0
    this.impactLabel?.remove()
    this.impactLabel = undefined
    this.cutIn.hidden = true
    this.context?.clearRect(0, 0, this.width, this.height)
    this.painted = false
  }

  dispose(): void {
    this.clear()
    this.canvas.remove()
    this.labels.remove()
    this.cutIn.remove()
  }

  private remove(flash: Flash): void {
    flash.label?.remove()
    for (const target of flash.targets.values()) target.label?.remove()
  }
}
