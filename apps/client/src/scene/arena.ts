import { BOARD_SIZE } from '@autobattler/protocol'
import {
  BufferGeometry, CanvasTexture, Color, CylinderGeometry, DirectionalLight,
  ExtrudeGeometry, Float32BufferAttribute, Group, HemisphereLight, InstancedMesh, MathUtils,
  Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, RingGeometry,
  Shape, SRGBColorSpace, Vector2, Vector3,
} from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { createArenaScenery } from './arena-scenery'
import type { ArenaTheme } from './arena-themes'
import { Sculpt } from './sculpt'

export const SLOT_SPACING = 2.18
export const ROW_DEPTH = 2.13
export const PAD_Y = 0.265
export const NEAR_COLOR = 0x7adbf5
export const FAR_COLOR = 0xf79886

const DECK_Y = 0.043

export function slotCenter(slot: number, friendly: boolean): Vector3 {
  return new Vector3((slot - (BOARD_SIZE - 1) / 2) * SLOT_SPACING, PAD_Y, friendly ? ROW_DEPTH : -ROW_DEPTH)
}

function stoneTexture(): CanvasTexture | null {
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = 512
  const ctx = canvas.getContext('2d')
  if (!ctx) return null

  let seed = 1059
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 0x100000000
  }
  ctx.fillStyle = '#222831'
  ctx.fillRect(0, 0, canvas.width, canvas.height)

  // Stagger the joints and bevel the tile faces in the texture to keep the playable surface flat.
  for (let row = 0; row < 7; row += 1) {
    const offset = (row % 2) * 64
    const y = row * 76 + 2
    for (let column = -1; column < 8; column += 1) {
      const x = column * 128 + offset + 2
      const tone = 67 + Math.round(random() * 14)
      const face = ctx.createLinearGradient(x, y, x + 115, y + 72)
      face.addColorStop(0, `rgb(${tone + 5} ${tone + 13} ${tone + 19})`)
      face.addColorStop(1, `rgb(${tone - 8} ${tone - 1} ${tone + 6})`)
      ctx.beginPath()
      ctx.roundRect(x, y, 124, 72, 5 + random() * 3)
      ctx.fillStyle = face
      ctx.fill()
      ctx.strokeStyle = '#b8c4ca24'
      ctx.lineWidth = 2
      ctx.stroke()

      ctx.save()
      ctx.clip()
      for (let i = 0; i < 6; i += 1) {
        const start = y + random() * 81
        ctx.beginPath()
        ctx.moveTo(x - 4, start)
        ctx.bezierCurveTo(x + 51, start - 19, x + 49, start + 18, x + 130, start - 29)
        ctx.strokeStyle = i % 2 ? '#c3c2a90b' : '#10172117'
        ctx.lineWidth = 1 + random() * 4
        ctx.stroke()
      }
      ctx.restore()
    }
  }

  const image = ctx.getImageData(0, 0, canvas.width, canvas.height)
  for (let i = 0; i < image.data.length; i += 4) {
    const grain = (random() - 0.5) * 18
    image.data[i] += grain
    image.data[i + 1] += grain
    image.data[i + 2] += grain
  }
  ctx.putImageData(image, 0, 0)
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 4
  return texture
}

function outline(width: number, depth: number, cut: number): Vector2[] {
  const x = width / 2
  const z = depth / 2
  return [
    new Vector2(-x + cut, -z), new Vector2(x - cut, -z), new Vector2(x, -z + cut), new Vector2(x, z - cut),
    new Vector2(x - cut, z), new Vector2(-x + cut, z), new Vector2(-x, z - cut), new Vector2(-x, -z + cut),
  ]
}

function slab(width: number, depth: number, cut: number, top: number, height: number, bevel: number): ExtrudeGeometry {
  return new ExtrudeGeometry(new Shape(outline(width, depth, cut)), {
    depth: height - bevel * 2, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2,
  }).rotateX(-Math.PI / 2).translate(0, top - height + bevel, 0)
}

function rimModel(): Group {
  const rim = new Sculpt()
  const basalt = 0x313c4b
  const recess = 0x1e2530
  const brass = 0x997449
  const edge = 0xcba673
  const crest = [[0, 0.19], [0.22, 0.09], [0.17, -0.08], [0, -0.20], [-0.17, -0.08], [-0.22, 0.09]] as const

  for (const side of [-1, 1]) {
    const facing = rim.group(rim.root, [0, 0, side * 3.84], [0, side === 1 ? 0 : Math.PI, 0])
    for (const x of [-7.36, -5.47, -3.28, -1.09, 1.09, 3.28, 5.47, 7.36]) {
      rim.bevel(facing, basalt, [x, -0.43, -0.13], [0.78, 0.63, 0.37])
      rim.bevel(facing, brass, [x, -0.22, 0.065], [0.67, 0.073, 0.13], undefined, 'metal')
      rim.bevel(facing, recess, [x, -0.45, 0.066], [0.59, 0.31, 0.092])
      rim.relief(facing, edge, crest, 0.045, [x, -0.45, 0.137], undefined, 'metal')
      rim.facet(facing, recess, [x, -0.45, 0.177], [0.079, 0.113, 0.035])
    }
    for (const x of [-1, 1]) {
      const corner = rim.group(rim.root, [x * 8.04, -0.37, side * 3.47], [0, Math.atan2(x, side), 0])
      rim.bevel(corner, basalt, [0, -0.065, 0], [0.79, 0.72, 0.41])
      rim.bevel(corner, brass, [0, 0.20, 0.09], [0.77, 0.10, 0.34], undefined, 'metal')
      rim.relief(corner, edge, crest, 0.065, [0, -0.08, 0.23], undefined, 'metal')
    }
  }
  for (const side of [-1, 1]) {
    const facing = rim.group(rim.root, [side * 8.68, 0, 0], [0, side * Math.PI / 2, 0])
    for (const x of [-2, 0, 2]) {
      rim.bevel(facing, basalt, [x, -0.39, -0.10], [0.83, 0.66, 0.36])
      rim.bevel(facing, brass, [x, -0.27, 0.07], [0.74, 0.067, 0.16], undefined, 'metal')
      rim.facet(facing, edge, [x, -0.47, 0.10], [0.16, 0.19, 0.087], undefined, 'metal')
    }
  }
  const stone = new MeshStandardMaterial({ vertexColors: true, roughness: 0.9 })
  const metal = new MeshStandardMaterial({ vertexColors: true, roughness: 0.46, metalness: 0.56 })
  return rim.bake({ matte: stone, metal, trim: metal, glow: stone })
}

function inlay(material: MeshBasicMaterial): Mesh {
  const vertices: number[] = []
  const indices: number[] = []
  const path = (points: Vector2[], width: number) => {
    for (let i = 0; i < points.length; i += 1) {
      const a = points[i]
      const b = points[(i + 1) % points.length]
      const { x, y } = new Vector2(a.y - b.y, b.x - a.x).setLength(width / 2)
      const start = vertices.length / 3
      vertices.push(a.x - x, a.y - y, 0, b.x - x, b.y - y, 0, b.x + x, b.y + y, 0, a.x + x, a.y + y, 0)
      indices.push(start, start + 1, start + 2, start, start + 2, start + 3)
    }
  }
  path(outline(16.89, 7.24, 0.61), 0.037)
  path(outline(16.71, 7.06, 0.56), 0.015)
  for (const sign of [-1, 1]) {
    path([new Vector2(sign * 1.29, 0), new Vector2(sign * 1.54, -0.20), new Vector2(sign * 8, -0.20),
      new Vector2(sign * 8.29, 0), new Vector2(sign * 8, 0.20), new Vector2(sign * 1.54, 0.20)], 0.024)
    for (const x of [1.86, 2.44, 3.60, 4.76, 5.92, 7.08, 7.66]) {
      const p = x * sign
      path([new Vector2(p - 0.14, 0), new Vector2(p, -0.093), new Vector2(p + 0.14, 0), new Vector2(p, 0.093)], 0.018)
    }
  }
  for (const rotation of [0, Math.PI / 4]) {
    const star = Array.from({ length: 8 }, (_, i) => {
      const radius = i % 2 ? 0.28 : rotation === 0 ? 1.06 : 0.76
      const angle = i * Math.PI / 4 + rotation
      return new Vector2(Math.cos(angle) * radius, Math.sin(angle) * radius)
    })
    path(star, 0.025)
  }
  const lines = new BufferGeometry().setAttribute('position', new Float32BufferAttribute(vertices, 3))
  lines.setIndex(indices)
  const pieces = [lines, ...[0.52, 0.83, 1.14].map(radius => new RingGeometry(radius, radius + 0.021, 64))]
  for (const piece of pieces) {
    piece.deleteAttribute('normal')
    piece.deleteAttribute('uv')
  }
  const geometry = mergeGeometries(pieces)!.rotateX(-Math.PI / 2)
  for (const piece of pieces) piece.dispose()
  const mesh = new Mesh(geometry, material)
  mesh.position.y = DECK_Y + 0.006
  return mesh
}

function padRow(friendly: boolean) {
  const row = new Group()
  const color = friendly ? NEAR_COLOR : FAR_COLOR
  const nodeColor = new Color(color)
  const stone = new MeshStandardMaterial({ color: 0x222b34, roughness: 0.79, metalness: 0.18 })
  const brass = new MeshStandardMaterial({ color: 0x917049, metalness: 0.55, roughness: 0.48 })
  const core = new MeshStandardMaterial({
    color: friendly ? 0x3a6571 : 0x734939, roughness: 0.78, metalness: 0.25,
    emissive: color, emissiveIntensity: 0.063,
  })
  const light = new MeshBasicMaterial({ color: nodeColor, transparent: true, opacity: 0.62, depthWrite: false })
  const ring = new RingGeometry(0.686, 0.713, 32).rotateX(-Math.PI / 2)
  const pad = (geometry: BufferGeometry, material: MeshStandardMaterial | MeshBasicMaterial, y: number) => {
    const instances = new InstancedMesh(geometry, material, BOARD_SIZE)
    const transform = new Matrix4()
    for (let i = 0; i < BOARD_SIZE; i += 1) {
      const { x, z } = slotCenter(i, friendly)
      instances.setMatrixAt(i, transform.makeTranslation(x, y, z))
    }
    row.add(instances)
  }
  pad(new CylinderGeometry(0.946, 1.02, 0.101, 12), stone, 0.10)
  pad(new CylinderGeometry(0.91, 0.96, 0.091, 12), brass, 0.178)
  pad(new CylinderGeometry(0.85, 0.91, 0.085, 12), stone, 0.2225)
  pad(new CylinderGeometry(0.82, 0.85, 0.027, 12), core, PAD_Y - 0.0135)
  pad(ring, light, PAD_Y + 0.002)

  const mark = new Shape()
  mark.moveTo(-0.087, -0.19)
  mark.lineTo(0.087, -0.19)
  mark.lineTo(0.06, 0.19)
  mark.lineTo(-0.06, 0.19)
  mark.closePath()
  const rune = new ExtrudeGeometry(mark, { depth: 0.008, bevelEnabled: false }).rotateX(-Math.PI / 2)
  const marks = new InstancedMesh(rune, light, BOARD_SIZE * 4)
  const transform = new Matrix4()
  for (let slot = 0; slot < BOARD_SIZE; slot += 1) {
    const { x, z } = slotCenter(slot, friendly)
    for (let segment = 0; segment < 4; segment += 1) {
      const angle = Math.PI / 4 + segment * Math.PI / 2
      transform.makeRotationY(angle).setPosition(x + Math.sin(angle) * 0.788, PAD_Y + 0.003, z + Math.cos(angle) * 0.788)
      marks.setMatrixAt(slot * 4 + segment, transform)
    }
  }
  row.add(marks)
  return { row, light, core }
}

export function createUnitLights() {
  const ambient = new HemisphereLight(0xe4eeff, 0x302855, 1.76)
  const key = new DirectionalLight(0xfff4ea, 2.18)
  key.position.set(-3, 10, 5)
  const cool = new DirectionalLight(0x75d5ff, 0.88)
  cool.position.set(-7, 4, -3)
  const rim = new DirectionalLight(0xa498ff, 1.16)
  rim.position.set(7, 6, -6)
  return [ambient, key, cool, rim] as const
}

export function createArena() {
  const group = new Group()
  const edge = new MeshStandardMaterial({ color: 0xaa845a, roughness: 0.45, metalness: 0.57 })
  const bronze = new MeshStandardMaterial({ color: 0x564235, roughness: 0.62, metalness: 0.49 })
  const basalt = new MeshStandardMaterial({ color: 0x293441, roughness: 0.85, metalness: 0.12 })
  const surface = new MeshStandardMaterial({ color: 0xffffff, roughness: 0.89, map: stoneTexture() })
  const sigil = new MeshBasicMaterial({ color: 0xb39b72, transparent: true, opacity: 0.77, depthWrite: false })
  const scenery = createArenaScenery()
  scenery.group.position.y = DECK_Y
  const near = padRow(true)
  const far = padRow(false)
  const lights = createUnitLights()
  const rim = lights[3]
  const rimFill = new Color(0xdde8ff)
  const inlayBronze = new Color(0xb39b72)

  const shadow = new Mesh(new PlaneGeometry(23.5, 12.5), new MeshBasicMaterial({
    color: 0x030509, map: makeContactShadow(), transparent: true, depthWrite: false, opacity: 0.71,
  }))
  shadow.rotation.x = -Math.PI / 2
  shadow.position.y = -1.2

  const deck = slab(17.04, 7.43, 0.65, DECK_Y, 0.16, 0.032)
  const position = deck.getAttribute('position')
  const uv = new Float32BufferAttribute(position.count * 2, 2)
  for (let i = 0; i < position.count; i += 1) {
    uv.setXY(i, position.getX(i) / 17.1 + 0.5, position.getZ(i) / 7.5 + 0.5)
  }
  deck.setAttribute('uv', uv)

  group.add(
    shadow,
    new Mesh(slab(16.07, 6.64, 0.77, -0.66, 0.37, 0.10), basalt),
    new Mesh(slab(16.96, 7.22, 0.76, -0.61, 0.14, 0.029), bronze),
    new Mesh(slab(17.10, 7.46, 0.66, -0.33, 0.32, 0.081), basalt),
    new Mesh(slab(17.32, 7.68, 0.69, -0.22, 0.16, 0.038), edge),
    new Mesh(slab(17.41, 7.76, 0.69, -0.105, 0.13, 0.038), bronze),
    new Mesh(slab(17.37, 7.72, 0.64, -0.064, 0.081, 0.021), edge),
    new Mesh(deck, surface),
    rimModel(), inlay(sigil), near.row, far.row, scenery.group, ...lights,
  )

  const setTheme = (theme: ArenaTheme) => {
    surface.color.setHex(theme.stone)
    rim.color.setHex(theme.accent).lerp(rimFill, 0.44)
    sigil.color.copy(inlayBronze).lerp(rim.color, 0.27)
    scenery.setTheme(theme.accent)
  }
  return {
    group,
    farRow: far.row,
    setTheme,
    update(seconds: number, energy: number, reduced: boolean) {
      const wave = reduced ? 0.5 : 0.5 + Math.sin(seconds * 1.7) * 0.5
      near.light.opacity = MathUtils.lerp(0.52, 0.88, energy) + wave * 0.045
      far.light.opacity = MathUtils.lerp(0.45, 0.85, energy) + wave * 0.045
      near.core.emissiveIntensity = far.core.emissiveIntensity = MathUtils.lerp(0.032, 0.112, energy)
      sigil.opacity = 0.62 + energy * 0.20
      scenery.update(seconds, energy, reduced)
    },
  }
}

export function makeRing(inner: number, outer: number, color: number, opacity = 1): Mesh<RingGeometry, MeshBasicMaterial> {
  const ring = new Mesh(
    new RingGeometry(inner, outer, 48),
    new MeshBasicMaterial({ color, opacity, transparent: true, depthWrite: false, toneMapped: false }),
  )
  ring.rotation.x = -Math.PI / 2
  return ring
}

export function makeContactShadow(): CanvasTexture | null {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 64
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32)
  gradient.addColorStop(0, 'rgba(0, 0, 0, .80)')
  gradient.addColorStop(0.43, 'rgba(0, 0, 0, .57)')
  gradient.addColorStop(1, 'rgba(0, 0, 0, 0)')
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, 64, 64)
  return new CanvasTexture(canvas)
}
