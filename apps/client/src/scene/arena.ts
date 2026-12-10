import {
  BoxGeometry, BufferGeometry, CanvasTexture, CylinderGeometry,
  DirectionalLight, Group, HemisphereLight, InstancedMesh, Line, LineBasicMaterial,
  Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, RingGeometry,
  SRGBColorSpace, RepeatWrapping, Vector3,
} from 'three'
import { BOARD_SIZE } from '@autobattler/protocol'

export const SLOT_SPACING = 2.18
export const ROW_DEPTH = 2.13
export const PAD_Y = 0.265
export const NEAR_COLOR = 0x64c7b5
export const FAR_COLOR = 0xde9678

const TABLE_WIDTH = 16.62
const TABLE_DEPTH = 7.10

export function slotCenter(slot: number, friendly: boolean): Vector3 {
  return new Vector3((slot - (BOARD_SIZE - 1) / 2) * SLOT_SPACING, PAD_Y, friendly ? ROW_DEPTH : -ROW_DEPTH)
}

function slateTexture(): CanvasTexture | null {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 256
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  const image = ctx.createImageData(256, 256)
  let seed = 1059

  for (let y = 0; y < 256; y += 1) {
    for (let x = 0; x < 256; x += 1) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
      const noise = (seed / 0x100000000 - 0.5) * 22
      const cloud = 5 * Math.sin((x - 2 * y) * Math.PI / 128) + 4 * Math.cos((x + y) * Math.PI / 64)
      const vein = Math.sin((x + 3 * y) * Math.PI / 128 + Math.sin(y * Math.PI / 64))
      const tone = noise + cloud - Math.pow(Math.max(0, vein), 34) * 8
      const offset = (y * 256 + x) * 4
      image.data.set([163 + tone, 171 + tone, 171 + tone, 255], offset)
    }
  }
  ctx.putImageData(image, 0, 0)
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.wrapS = texture.wrapT = RepeatWrapping
  texture.repeat.set(5, 3)
  return texture
}

function block(
  group: Group, width: number, height: number, depth: number,
  x: number, y: number, z: number, material: MeshStandardMaterial,
): void {
  const mesh = new Mesh(new BoxGeometry(width, height, depth), material)
  mesh.position.set(x, y, z)
  group.add(mesh)
}

function engraving(group: Group, y: number, material: LineBasicMaterial, points: number[][]): void {
  const geometry = new BufferGeometry().setFromPoints(points.map(([x, z]) => new Vector3(x, y, z)))
  group.add(new Line(geometry, material))
}

function arcaneInlay(group: Group): void {
  const y = 0.048
  const amber = new LineBasicMaterial({ color: 0x8b6944, transparent: true, opacity: 0.91 })
  const pale = new LineBasicMaterial({ color: 0xa17d50, transparent: true, opacity: 0.63 })
  const insetX = TABLE_WIDTH / 2 - 0.30
  const insetZ = TABLE_DEPTH / 2 - 0.25
  engraving(group, y, amber, [
    [-insetX + 0.3, -insetZ], [insetX - 0.3, -insetZ], [insetX, -insetZ + 0.3],
    [insetX, insetZ - 0.3], [insetX - 0.3, insetZ], [-insetX + 0.3, insetZ],
    [-insetX, insetZ - 0.3], [-insetX, -insetZ + 0.3], [-insetX + 0.3, -insetZ],
  ])
  for (const sign of [-1, 1]) {
    for (const z of [-0.19, 0.19]) {
      engraving(group, y, amber, [[sign * 0.97, z], [sign * 6.80, z], [sign * 7.03, 0]])
    }
    for (const x of [1.45, 3.25, 5.05, 6.85]) {
      const p = x * sign
      engraving(group, y, pale, [[p - 0.12, 0], [p, -0.12], [p + 0.12, 0], [p, 0.12], [p - 0.12, 0]])
    }
  }
  for (const radius of [0.61, 0.87]) {
    const points = Array.from({ length: 49 }, (_, i) => {
      const angle = i * Math.PI / 24
      return [Math.cos(angle) * radius, Math.sin(angle) * radius]
    })
    engraving(group, y, amber, points)
  }
  engraving(group, y, pale, [[-0.79, 0], [0, -0.79], [0.79, 0], [0, 0.79], [-0.79, 0]])
  engraving(group, y, pale, [[-0.24, 0], [0, -0.24], [0.24, 0], [0, 0.24], [-0.24, 0]])
}

function padInstances(group: Group): void {
  const mount = new CylinderGeometry(0.96, 1.025, 0.10, 10)
  const bevel = new CylinderGeometry(0.88, 0.95, 0.12, 10)
  const plate = new CylinderGeometry(0.866, 0.866, 0.018, 10)
  const ring = new RingGeometry(0.74, 0.767, 40)
  ring.rotateX(-Math.PI / 2)
  const mountMaterial = new MeshStandardMaterial({ color: 0x20292b, metalness: 0.30, roughness: 0.53 })
  const transform = new Matrix4()

  for (const friendly of [true, false]) {
    const tint = friendly ? NEAR_COLOR : FAR_COLOR
    const bevelMaterial = new MeshStandardMaterial({
      color: friendly ? 0x4a7066 : 0x79564a, metalness: 0.42, roughness: 0.45,
    })
    const topMaterial = new MeshStandardMaterial({
      color: friendly ? 0x2f4744 : 0x50403d, metalness: 0.28, roughness: 0.78,
    })
    const ringMaterial = new MeshBasicMaterial({ color: tint, transparent: true, opacity: 0.58, depthWrite: false })
    const mounts = new InstancedMesh(mount, mountMaterial, BOARD_SIZE)
    const bevels = new InstancedMesh(bevel, bevelMaterial, BOARD_SIZE)
    const plates = new InstancedMesh(plate, topMaterial, BOARD_SIZE)
    const rings = new InstancedMesh(ring, ringMaterial, BOARD_SIZE)
    for (let slot = 0; slot < BOARD_SIZE; slot += 1) {
      const { x, z } = slotCenter(slot, friendly)
      mounts.setMatrixAt(slot, transform.makeTranslation(x, 0.101, z))
      bevels.setMatrixAt(slot, transform.makeTranslation(x, 0.195, z))
      plates.setMatrixAt(slot, transform.makeTranslation(x, 0.255, z))
      rings.setMatrixAt(slot, transform.makeTranslation(x, PAD_Y + 0.002, z))
    }
    group.add(mounts, bevels, plates, rings)
  }
}

export function createArena(): Group {
  const group = new Group()
  const trim = new MeshStandardMaterial({ color: 0x796044, metalness: 0.53, roughness: 0.41 })
  const frame = new MeshStandardMaterial({ color: 0x41352b, metalness: 0.19, roughness: 0.59 })
  const plinth = new MeshStandardMaterial({ color: 0x262424, metalness: 0.20, roughness: 0.62 })
  const floor = new Mesh(new PlaneGeometry(100, 100), new MeshStandardMaterial({ color: 0x202525, roughness: 0.96 }))
  floor.rotation.x = -Math.PI / 2
  floor.position.y = -0.67
  group.add(floor)

  const slate = slateTexture()
  const surface = new MeshStandardMaterial({ color: 0x555e60, roughness: 0.79, metalness: 0.15, map: slate })
  block(group, TABLE_WIDTH + 0.22, 0.36, TABLE_DEPTH + 0.22, 0, -0.35, 0, plinth)
  block(group, TABLE_WIDTH + 0.37, 0.10, TABLE_DEPTH + 0.37, 0, -0.16, 0, trim)
  block(group, TABLE_WIDTH + 0.42, 0.13, TABLE_DEPTH + 0.42, 0, -0.077, 0, frame)
  block(group, TABLE_WIDTH, 0.100, TABLE_DEPTH, 0, -0.006, 0, surface)

  const fixture = new CylinderGeometry(0.055, 0.067, 0.045, 8)
  const rivets = new InstancedMesh(fixture, trim, 16)
  const matrix = new Matrix4()
  let index = 0
  for (const x of [-7.93, -7.68, -5.04, -1.70, 1.70, 5.04, 7.68, 7.93]) {
    for (const sign of [-1, 1]) {
      rivets.setMatrixAt(index++, matrix.makeTranslation(x, 0.067, sign * 3.40))
    }
  }
  group.add(rivets)

  arcaneInlay(group)
  padInstances(group)

  const ambient = new HemisphereLight(0xe1eeed, 0x48362d, 1.76)
  const key = new DirectionalLight(0xfff0dc, 2.18)
  key.position.set(-3, 10, 5)
  const cool = new DirectionalLight(0x81d2cb, 0.88)
  cool.position.set(-7, 4, -3)
  const amber = new DirectionalLight(0xf8b27d, 1.16)
  amber.position.set(7, 6, -6)
  group.add(ambient, key, cool, amber)
  return group
}

export function makeRing(inner: number, outer: number, color: number, opacity = 1): Mesh<RingGeometry, MeshBasicMaterial> {
  const ring = new Mesh(
    new RingGeometry(inner, outer, 48),
    new MeshBasicMaterial({ color, opacity, transparent: true, depthWrite: false }),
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
