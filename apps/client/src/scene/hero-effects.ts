import type { AttackMark, HeroAttack } from './hero-models.ts'
import { HERO_RECOVERY_MS, HERO_TRAVEL_MS, HERO_WINDUP_MS } from './battle-presentation.ts'

type Point = { x: number; y: number }
type Vertex = readonly [number, number]
const TAU = Math.PI * 2
const clamp = (v: number) => Math.min(1, Math.max(0, v))

function line(ctx: CanvasRenderingContext2D, vertices: readonly Vertex[], close = false) {
  ctx.beginPath()
  vertices.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))
  if (close) ctx.closePath()
  ctx.stroke()
}

function ring(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry = rx, angle = 0) {
  ctx.beginPath()
  ctx.ellipse(x, y, rx, ry, angle, 0, TAU)
  ctx.stroke()
}

function polygon(ctx: CanvasRenderingContext2D, sides: number, r: number, angle = 0) {
  line(ctx, Array.from({ length: sides }, (_, i) => [Math.cos(angle + TAU * i / sides) * r, Math.sin(angle + TAU * i / sides) * r] as const), true)
}

function slash(ctx: CanvasRenderingContext2D, radius: number, angle: number) {
  ctx.beginPath()
  ctx.ellipse(-0.16, 0.06, radius, radius * 0.62, angle, -1.22, 1.21)
  ctx.stroke()
}

function mark(ctx: CanvasRenderingContext2D, kind: AttackMark, spin: number) {
  switch (kind) {
    case 'crack':
      line(ctx, [[-1, 0.36], [-0.58, -0.09], [-0.34, 0.19], [0.02, -0.35], [0.18, -0.09], [0.86, -0.42]])
      line(ctx, [[-0.34, 0.19], [-0.19, 0.55], [0.54, 0.24], [0.98, 0.37]])
      line(ctx, [[0.02, -0.35], [-0.18, -0.61], [0.29, -0.83]])
      break
    case 'arrow':
      line(ctx, [[-0.99, 0], [0.86, 0], [0.40, -0.26], [0.52, 0], [0.40, 0.26], [0.86, 0]])
      for (const side of [-1, 1]) line(ctx, [[-0.71, 0], [-0.97, side * 0.23], [-0.60, side * 0.17], [-0.37, side * 0.37]])
      break
    case 'tide':
      for (let i = 0; i < 3; i += 1) {
        ctx.beginPath()
        ctx.moveTo(-0.94, (i - 1) * 0.25)
        ctx.bezierCurveTo(-0.13, 0.67 - i * 0.22, 0.48, -0.94 + i * 0.28, 0.80 - i * 0.20, -0.19 + i * 0.27)
        ctx.stroke()
      }
      break
    case 'chain':
      for (let i = -2; i <= 2; i += 1) ring(ctx, i * 0.32, Math.sin(spin + i) * 0.15, 0.27, i % 2 ? 0.12 : 0.21, 0.30)
      break
    case 'star':
      for (const angle of [0, Math.PI / 2, Math.PI / 4, -Math.PI / 4]) {
        const r = angle === 0 || angle === Math.PI / 2 ? 0.82 : 0.41
        line(ctx, [[-Math.cos(angle) * r, -Math.sin(angle) * r], [Math.cos(angle) * r, Math.sin(angle) * r]])
      }
      ring(ctx, 0, 0, 0.47, 0.24, spin)
      break
    case 'shield':
      line(ctx, [[-0.59, -0.60], [0.38, -0.60], [0.67, 0.23], [0.04, 0.66], [-0.46, 0.30]], true)
      line(ctx, [[0.0, -0.47], [0.19, 0.38]])
      line(ctx, [[-0.34, -0.04], [0.39, -0.04]])
      break
    case 'weave':
      for (const sign of [-1, 1]) {
        const points: Vertex[] = []
        for (let i = 0; i <= 20; i += 1) points.push([i / 10 - 1, sign * Math.sin(i / 20 * 2 * Math.PI + spin) * 0.37])
        line(ctx, points)
      }
      ring(ctx, 0, 0, 0.19)
      break
    case 'crate':
      line(ctx, [[-0.69, -0.47], [0.48, -0.47], [0.74, -0.19], [0.74, 0.48], [-0.48, 0.48], [-0.69, 0.24]], true)
      line(ctx, [[-0.69, -0.47], [-0.48, -0.19], [0.74, -0.19]])
      line(ctx, [[-0.48, -0.19], [-0.48, 0.48]])
      line(ctx, [[-0.19, 0.14], [0.06, -0.03], [0.38, 0.14], [0.06, 0.35]], true)
      break
    case 'raven':
      line(ctx, [[-0.95, -0.35], [-0.53, -0.45], [-0.10, -0.07], [0.28, -0.16], [0.82, 0.0], [0.43, 0.20], [0.13, 0.14], [-0.41, 0.64], [-0.92, 0.58], [-0.61, 0.21]], true)
      break
    case 'weight':
      line(ctx, [[-0.92, -0.12], [-0.47, -0.12], [-0.38, -0.43], [0.42, -0.49], [0.68, 0], [0.43, 0.46], [-0.44, 0.46], [-0.55, 0.12], [-0.92, 0.12]], true)
      ring(ctx, 0.11, 0, 0.26)
      break
    case 'gate':
      for (const x of [-0.53, 0, 0.53]) {
        line(ctx, [[x - 0.24, 0.47], [x - 0.24, -0.21], [x, -0.51], [x + 0.24, -0.21], [x + 0.24, 0.47]])
        line(ctx, [[x - 0.14, 0.47], [x + 0.14, 0.47]])
      }
      break
    case 'crystal':
      line(ctx, [[-0.83, 0.29], [-0.43, -0.38], [-0.13, -0.18], [0.29, -0.76], [0.82, -0.13], [0.34, 0.60], [-0.23, 0.45]], true)
      line(ctx, [[-0.13, -0.18], [0.34, 0.6], [0.29, -0.76]])
      break
    case 'rock':
      polygon(ctx, 6, 0.68, spin)
      line(ctx, [[-0.47, -0.37], [0.05, -0.24], [-0.15, 0.13], [0.39, 0.30]])
      break
    case 'spear':
      line(ctx, [[-0.99, 0.07], [0.28, 0.05], [0.14, -0.31], [0.94, 0], [0.14, 0.31], [0.28, 0.05]])
      for (const x of [-0.82, -0.5, -0.22]) line(ctx, [[x - 0.14, -0.22], [x + 0.05, -0.13], [x + 0.14, 0.14], [x - 0.05, 0.085]], true)
      break
    case 'bell':
      for (const scale of [0.53, 0.77, 1]) slash(ctx, scale, 0.24)
      ring(ctx, -0.22, 0, 0.14)
      break
    case 'crucible':
      line(ctx, [[-0.63, -0.20], [0.61, -0.20], [0.43, 0.46], [-0.4, 0.46]], true)
      line(ctx, [[-0.35, -0.21], [-0.32, -0.64], [-0.02, -0.41], [0.17, -0.74], [0.36, -0.20]])
      line(ctx, [[0.15, -0.19], [-0.11, 0.09], [0.18, 0.18], [-0.04, 0.45]])
      break
    case 'sickle':
      slash(ctx, 0.85, -0.4)
      slash(ctx, 0.63, -0.2)
      for (const x of [-0.55, -0.35, -0.16, 0.08]) ring(ctx, x, -0.27 + Math.sin(x * 3) * 0.21, 0.111, 0.053, -0.7)
      break
    case 'frost':
      line(ctx, [[-1, 0.36], [-0.48, 0.16], [0.07, -0.29], [0.78, -0.38]])
      for (const x of [-0.52, -0.14, 0.29, 0.55]) line(ctx, [[x - 0.20, -0.44], [x, -0.18], [x - 0.18, 0.27], [x + 0.17, 0.56]])
      break
    case 'pillar':
      for (let i = 0; i < 4; i += 1) {
        const x = i * 0.42 - 0.63
        line(ctx, [[x - 0.16, 0.45], [x - 0.14, -0.06 - 0.17 * i], [x + 0.11, -0.17 - 0.16 * i], [x + 0.16, 0.45]], true)
      }
      break
    case 'dragon':
      ctx.beginPath()
      ctx.moveTo(-0.99, 0.24)
      ctx.bezierCurveTo(-0.53, -0.66, -0.22, 0.68, 0.27, 0.22)
      ctx.quadraticCurveTo(0.57, -0.35, 0.92, -0.22)
      ctx.stroke()
      line(ctx, [[0.27, 0.22], [0.39, -0.40], [0.54, -0.23], [0.63, -0.51], [0.73, -0.26], [0.95, -0.22], [0.67, 0.05]])
      ring(ctx, 0.72, -0.17, 0.051)
      break
    case 'spirit':
      for (const y of [-0.43, 0, 0.43]) {
        line(ctx, [[-0.89, y + 0.13], [-0.38, y - 0.14], [0.19, y - 0.05], [0.43, y - 0.23], [0.53, y - 0.04], [0.82, y + 0.04], [0.39, y + 0.13], [0.11, y + 0.06]])
      }
      break
    case 'coal':
      polygon(ctx, 7, 0.54, spin)
      line(ctx, [[-0.77, -0.50], [-0.97, -0.23], [-0.40, -0.12], [-0.72, 0.33], [-0.31, 0.47]])
      ring(ctx, 0.17, -0.09, 0.17, 0.12, -0.46)
      break
    case 'rings':
      ring(ctx, -0.27, 0, 0.53, 0.29, spin)
      ring(ctx, 0.24, 0, 0.53, 0.33, -spin)
      polygon(ctx, 4, 0.15)
      break
    case 'rain':
      for (const spread of [-0.65, -0.33, 0, 0.33, 0.65]) {
        line(ctx, [[-0.75, spread * 0.24], [0.70, spread], [0.49, spread + 0.16]])
      }
      break
  }
}

export function drawHeroEffects(ctx: CanvasRenderingContext2D, source: Point, target: Point,
  attack: HeroAttack, elapsed: number, size: number, ghost: boolean) {
  const fx = target.x - source.x
  const fy = target.y - source.y
  const length = Math.hypot(fx, fy) || 1
  const yaw = Math.atan2(fy, fx)
  const aim = { x: Math.cos(yaw), y: Math.sin(yaw) }
  const path = (t: number): Point => {
    const wave = attack.mark === 'raven' || attack.mark === 'dragon' ? Math.sin(t * 2 * Math.PI) * 0.21 : 0
    return {
      x: source.x + fx * t - aim.y * wave * length * Math.sin(t * Math.PI),
      y: source.y + fy * t - Math.sin(t * Math.PI) * Math.min(130, length * 0.27) * attack.arc + aim.x * wave * length * Math.sin(t * Math.PI),
    }
  }
  ctx.save()
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'
  ctx.strokeStyle = attack.ink
  if (elapsed < -HERO_TRAVEL_MS) {
    const charge = clamp((elapsed + HERO_TRAVEL_MS + HERO_WINDUP_MS) / HERO_WINDUP_MS)
    ctx.translate(source.x, source.y)
    ctx.globalAlpha = 0.17 + charge * 0.66
    ctx.lineWidth = 1.5
    ring(ctx, 0, 0, size * (1.1 - charge * 0.63), size * (0.55 - charge * 0.19), -yaw)
    ring(ctx, 0, 0, size * (0.29 + charge * 0.27))
    for (let i = 0; i < 6; i += 1) {
      const theta = TAU * i / 6 + charge * 1.65
      const radius = size * (1.20 - charge * 0.93)
      ctx.fillStyle = i % 2 ? attack.light : attack.ink
      ctx.fillRect(Math.cos(theta) * radius, Math.sin(theta) * radius * 0.68, 2 + charge, 2 + charge)
    }
  } else if (elapsed < 0) {
    const progress = clamp(1 + elapsed / HERO_TRAVEL_MS)
    const tip = path(progress)
    const tail = Math.max(0, progress - 0.38)
    const start = path(tail)
    const gradient = ctx.createLinearGradient(start.x, start.y, tip.x, tip.y)
    gradient.addColorStop(0, 'transparent')
    gradient.addColorStop(0.6, attack.ink)
    gradient.addColorStop(1, attack.light)
    for (const width of [7, 2]) {
      ctx.strokeStyle = gradient
      ctx.lineWidth = Math.max(1, size * width * 0.044)
      ctx.globalAlpha = width === 7 ? 0.35 : 0.94
      ctx.beginPath()
      ctx.moveTo(start.x, start.y)
      for (let i = 1; i <= 14; i += 1) {
        const point = path(tail + (progress - tail) * i / 14)
        ctx.lineTo(point.x, point.y)
      }
      ctx.stroke()
    }
    for (let i = 1; i <= 12; i += 1) {
      const point = path(Math.max(0, progress - i * 0.029))
      const flare = Math.sin(i * 5.71 + progress * 19) * size * (0.27 + i * 0.038)
      ctx.fillStyle = i % 3 ? attack.ink : attack.light
      ctx.globalAlpha = 0.87 - i * 0.055
      ctx.fillRect(point.x - aim.y * flare, point.y + aim.x * flare, 2.4, 2.4)
    }
    ctx.translate(tip.x, tip.y)
    const before = path(Math.max(0, progress - 0.03))
    const after = path(Math.min(1, progress + 0.03))
    const direction = Math.atan2(after.y - before.y, after.x - before.x)
    ctx.rotate(direction + (attack.mark === 'weight' || attack.mark === 'sickle' || attack.mark === 'coal' ? progress * TAU : 0))
    ctx.scale(size, size)
    ctx.globalAlpha = 0.98
    ctx.shadowBlur = 9
    ctx.shadowColor = attack.ink
    ctx.strokeStyle = attack.light
    ctx.lineWidth = 0.086
    mark(ctx, attack.mark, progress * 4)
  } else {
    const age = clamp(elapsed / HERO_RECOVERY_MS)
    const bloom = ctx.createRadialGradient(target.x, target.y, 0, target.x, target.y, size * (0.62 + age * 0.95))
    bloom.addColorStop(0, ghost ? '#bdf8ff' : attack.light)
    bloom.addColorStop(0.39, ghost ? '#70cfea' : attack.ink)
    bloom.addColorStop(1, 'transparent')
    ctx.globalAlpha = (1 - age) * (1 - age) * 0.71
    ctx.fillStyle = bloom
    const r = size * 1.67
    ctx.fillRect(target.x - r, target.y - r, r * 2, r * 2)
    ctx.translate(target.x, target.y)
    ctx.globalAlpha = (1 - age) * 0.81
    ctx.strokeStyle = ghost ? '#adf5ff' : attack.light
    ctx.lineWidth = 1.5
    ring(ctx, 0, 0, size * (0.42 + age * 1.62), size * (0.26 + age * 1.17), yaw / 2)
    ring(ctx, 0, 0, size * (0.25 + age * 1.04), size * (0.16 + age * 0.71), yaw / 2)
    for (let i = 0; i < 14; i += 1) {
      const theta = i * 2.39996
      const spread = size * (0.23 + age * (0.97 + (i % 4) * 0.22))
      const x = Math.cos(theta) * spread
      const y = Math.sin(theta) * spread - (ghost ? size * age * 0.63 : 0)
      const chip = Math.max(0.6, size * (1 - age) * (0.04 + (i % 3) * 0.024))
      ctx.save()
      ctx.translate(x, y)
      ctx.rotate(theta + age * 2)
      ctx.fillStyle = i % 3 ? attack.ink : attack.light
      ctx.beginPath()
      ctx.moveTo(chip * 2.3, 0)
      ctx.lineTo(-chip, chip * 0.72)
      ctx.lineTo(-chip * 0.54, -chip * 0.85)
      ctx.fill()
      ctx.restore()
    }
    ctx.globalAlpha = Math.max(0, 0.8 - age * 1.38)
    ctx.rotate(yaw * 0.33)
    ctx.scale(size * (0.57 + age * 0.74), size * (0.57 + age * 0.74))
    ctx.lineWidth = 0.08
    mark(ctx, attack.mark, age * 6)
  }
  ctx.restore()
}
