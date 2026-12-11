import { Box3, CanvasTexture, Group, LinearFilter, LinearMipmapLinearFilter, Sprite, SpriteMaterial, SRGBColorSpace, Vector3 } from 'three'
import type { Pose } from './characters'

const width = 256
const height = 320
const textures = new Map<string, { texture: CanvasTexture; users: number }>()

function acquire(url: string) {
  const existing = textures.get(url)
  if (existing) {
    existing.users += 1
    return existing
  }
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')!
  const edge = new Path2D()
  edge.roundRect(7, 5, width - 14, height - 10, 24)
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.magFilter = LinearFilter
  texture.minFilter = LinearMipmapLinearFilter
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'

  const paint = (image?: HTMLImageElement) => {
    ctx.clearRect(0, 0, width, height)
    ctx.save()
    ctx.clip(edge)
    ctx.fillStyle = '#242d45'
    ctx.fillRect(0, 0, width, height)
    if (image) {
      ctx.drawImage(image, 0, 0, width, height)
    } else {
      ctx.fillStyle = '#b99165'
      ctx.beginPath()
      ctx.moveTo(128, 119)
      ctx.quadraticCurveTo(132, 155, 169, 160)
      ctx.quadraticCurveTo(132, 165, 128, 201)
      ctx.quadraticCurveTo(124, 165, 87, 160)
      ctx.quadraticCurveTo(124, 155, 128, 119)
      ctx.fill()
    }
    ctx.restore()
    ctx.strokeStyle = '#151b31'
    ctx.lineWidth = 8
    ctx.stroke(edge)
    ctx.strokeStyle = '#eac990'
    ctx.lineWidth = 2
    ctx.stroke(edge)
    texture.needsUpdate = true
  }
  paint()
  const entry = { texture, users: 1 }
  textures.set(url, entry)
  const image = new Image()
  image.onload = () => {
    if (textures.get(url) === entry) paint(image)
  }
  image.src = url
  return entry
}

export class PaintedFigure {
  readonly model = new Group()
  readonly bounds: Box3
  private readonly portrait: Sprite
  private readonly url: string
  private readonly size: number
  private fade = 1
  private disposed = false

  constructor(url: string, size = 1.82) {
    this.url = url
    this.size = size
    const span = size * 0.8
    this.bounds = new Box3(new Vector3(-span / 2, 0, -span * 0.40), new Vector3(span / 2, size, span * 0.40))
    const material = new SpriteMaterial({
      map: acquire(url).texture, transparent: true, alphaTest: 0.03, fog: false, toneMapped: false,
    })
    this.portrait = new Sprite(material)
    this.portrait.position.y = size / 2
    this.portrait.scale.set(span, size, 1)
    this.model.add(this.portrait)
  }

  setGolden(golden: boolean) {
    this.portrait.material.color.setHex(golden ? 0xffe3b0 : 0xffffff)
  }

  setFade(fade: number) {
    this.fade = fade
  }

  sample(pose: Pose, progress: number, idleSeconds: number, gesture?: { twist: number }) {
    const step = Math.sin(progress * Math.PI)
    const rise = pose === 'run' ? Math.abs(Math.sin(progress * Math.PI * 2)) * 0.075
      : pose === 'attack' ? step * 0.095 : pose === 'death' ? -progress * 0.16
        : Math.sin(idleSeconds * 3) * 0.025
    this.portrait.position.y = this.size / 2 + rise
    this.portrait.material.rotation = pose === 'attack' ? -step * (0.16 + (gesture?.twist ?? 0) * 0.06)
      : pose === 'hit' ? step * 0.13 : pose === 'death' ? -progress * 0.22 : 0
    this.portrait.material.opacity = this.fade * (pose === 'death' ? 1 - progress * 0.66 : 1)
  }

  socket(name: 'cast' | 'impact', target: Vector3): Vector3 {
    return this.model.localToWorld(target.set(0, this.size * (name === 'cast' ? 0.69 : 0.58), 0))
  }

  dispose() {
    if (this.disposed) return
    this.disposed = true
    this.portrait.material.dispose()
    this.model.removeFromParent()
    const entry = textures.get(this.url)!
    entry.users -= 1
    if (!entry.users) {
      textures.delete(this.url)
      entry.texture.dispose()
    }
  }
}
