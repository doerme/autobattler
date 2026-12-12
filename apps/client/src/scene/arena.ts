import { BOARD_SIZE } from '@autobattler/protocol'
import {
  BufferGeometry, CanvasTexture, CircleGeometry, Color, CylinderGeometry, DirectionalLight,
  ExtrudeGeometry, Float32BufferAttribute, Group, HemisphereLight, InstancedMesh, MathUtils,
  Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, Path, PlaneGeometry, RingGeometry,
  Shape, ShapeGeometry, SRGBColorSpace, Vector2, Vector3,
} from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { createArenaReactions } from './arena-reactions'
import { createArenaScenery } from './arena-scenery'
import type { ArenaTheme } from './arena-themes'
import { arenaGroundHeight, createArenaTerrain, grassMaterial } from './arena-terrain'
import { Sculpt } from './sculpt'

export const SLOT_SPACING = 2.18
export const ROW_DEPTH = 2.13
export const PAD_Y = 0.265
export const NEAR_COLOR = 0x7adbf5
export const FAR_COLOR = 0xf79886

const DECK_Y = 0.043
const DECK_WIDTH = 17.04
const DECK_DEPTH = 7.43
const DECK_CORNER = 0.65
const HARBOR_FAR_ROW_DEPTH = 3.3

export function slotCenter(slot: number, friendly: boolean): Vector3 {
  return new Vector3((slot - (BOARD_SIZE - 1) / 2) * SLOT_SPACING, PAD_Y, friendly ? ROW_DEPTH : -ROW_DEPTH)
}

export function harborSlotCenter(slot: number, friendly: boolean): Vector3 {
  return slotCenter(slot, friendly).setZ(friendly ? ROW_DEPTH : -HARBOR_FAR_ROW_DEPTH)
}

function pavingTexture(machine: boolean): CanvasTexture | null {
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
  ctx.fillStyle = machine ? '#4e5459' : '#7b6a5f'
  ctx.fillRect(0, 0, canvas.width, canvas.height)

  const width = machine ? 128 : 171
  const height = machine ? 128 : 86
  // The texture adds bevels and seams while keeping the surface flat for the pads.
  for (let row = 0; row * height < canvas.height; row += 1) {
    const offset = machine ? 0 : (row % 2) * width / 2
    const y = row * height + 2
    for (let column = -1; column * width < canvas.width; column += 1) {
      const x = column * width + offset + 2
      const tone = (machine ? 190 : 206) + Math.round(random() * 26)
      const face = ctx.createLinearGradient(x, y, x + width, y + height)
      face.addColorStop(0, `rgb(${tone + 9} ${tone + 9} ${tone + 9})`)
      face.addColorStop(1, `rgb(${tone - 18} ${tone - 18} ${tone - 18})`)
      ctx.beginPath()
      ctx.roundRect(x, y, width - 4, height - 4, machine ? 7 : 3 + random() * 8)
      ctx.fillStyle = face
      ctx.fill()
      ctx.strokeStyle = '#ffffff63'
      ctx.lineWidth = 1.7
      ctx.stroke()

      if (machine) {
        ctx.strokeStyle = '#292a2c4d'
        ctx.strokeRect(x + 8, y + 8, width - 20, height - 20)
        for (const dx of [13, width - 17]) for (const dy of [13, height - 17]) {
          ctx.beginPath()
          ctx.arc(x + dx, y + dy, 3.7, 0, Math.PI * 2)
          ctx.fillStyle = '#5b5d61'
          ctx.fill()
          ctx.strokeStyle = '#ffffff75'
          ctx.stroke()
        }
        continue
      }
      ctx.save()
      ctx.clip()
      for (let i = 0; i < 9; i += 1) {
        const start = y + random() * (height + 10)
        ctx.beginPath()
        ctx.moveTo(x - 4, start)
        ctx.bezierCurveTo(x + width * 0.3, start - 14, x + width * 0.69, start + 12, x + width + 2, start - 17)
        ctx.strokeStyle = i % 2 ? '#fff1d34c' : '#71463122'
        ctx.lineWidth = 1 + random() * 3
        ctx.stroke()
      }
      ctx.restore()
    }
  }

  const image = ctx.getImageData(0, 0, canvas.width, canvas.height)
  for (let i = 0; i < image.data.length; i += 4) {
    const grain = (random() - 0.5) * (machine ? 13 : 29)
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

function rimModel(theme: ArenaTheme): Group {
  const rim = new Sculpt()
  const machine = theme.id === 'machine-city'
  const stone = theme.stone
  const recess = new Color(stone).multiplyScalar(0.47).getHex()
  const brass = theme.trim
  const edge = new Color(brass).lerp(new Color(0xffe1a4), 0.40).getHex()
  const crest = [[0, 0.19], [0.22, 0.09], [0.17, -0.08], [0, -0.20], [-0.17, -0.08], [-0.22, 0.09]] as const

  for (const side of [-1, 1]) {
    const facing = rim.group(rim.root, [0, 0, side * 3.84], [0, side === 1 ? 0 : Math.PI, 0])
    for (const x of [-7.36, -5.47, -3.28, -1.09, 1.09, 3.28, 5.47, 7.36]) {
      rim.bevel(facing, stone, [x, -0.43, -0.13], [0.78, 0.63, 0.37])
      rim.bevel(facing, brass, [x, -0.22, 0.065], [0.67, 0.073, 0.13], undefined, 'metal')
      rim.bevel(facing, recess, [x, -0.45, 0.066], [0.59, 0.31, 0.092])
      if (machine) {
        for (const notch of [-1, 0, 1]) {
          rim.bevel(facing, edge, [x + 0.13 * notch, -0.45, 0.131], [0.065, 0.175, 0.042], [0, 0, -0.29], 'metal')
        }
      } else {
        rim.relief(facing, edge, crest, 0.045, [x, -0.45, 0.137], undefined, 'metal')
        rim.facet(facing, recess, [x, -0.45, 0.177], [0.079, 0.113, 0.035])
      }
    }
    for (const x of [-1, 1]) {
      const corner = rim.group(rim.root, [x * 8.04, -0.37, side * 3.47], [0, Math.atan2(x, side), 0])
      rim.bevel(corner, stone, [0, -0.065, 0], [0.79, 0.72, 0.41])
      rim.bevel(corner, brass, [0, 0.20, 0.09], [0.77, 0.10, 0.34], undefined, 'metal')
      rim.relief(corner, edge, crest, 0.065, [0, -0.08, 0.23], undefined, 'metal')
    }
  }
  for (const side of [-1, 1]) {
    const facing = rim.group(rim.root, [side * 8.68, 0, 0], [0, side * Math.PI / 2, 0])
    for (const x of [-2, 0, 2]) {
      rim.bevel(facing, stone, [x, -0.39, -0.10], [0.83, 0.66, 0.36])
      rim.bevel(facing, brass, [x, -0.27, 0.07], [0.74, 0.067, 0.16], undefined, 'metal')
      rim.facet(facing, edge, [x, -0.47, 0.10], [0.16, 0.19, 0.087], undefined, 'metal')
    }
  }
  const masonry = new MeshStandardMaterial({ vertexColors: true, roughness: 0.9 })
  const metal = new MeshStandardMaterial({ vertexColors: true, roughness: 0.46, metalness: 0.56 })
  return rim.bake({ matte: masonry, metal })
}

function inlay(material: MeshBasicMaterial, theme: ArenaTheme): Mesh {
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
  const machine = theme.id === 'machine-city'
  const teeth = machine ? 10 : theme.id === 'desert' ? 12 : 8
  const emblem = Array.from({ length: teeth * 4 }, (_, i) => {
    const tooth = i % 4
    const radius = machine ? (tooth === 1 || tooth === 2 ? 0.97 : 0.79)
      : tooth === 2 ? 0.99 : 0.53
    const angle = i * Math.PI * 2 / (teeth * 4)
    return new Vector2(Math.cos(angle) * radius, Math.sin(angle) * radius)
  })
  path(emblem, 0.043)
  const lines = new BufferGeometry().setAttribute('position', new Float32BufferAttribute(vertices, 3))
  lines.setIndex(indices)
  const radii = machine ? [0.37, 0.64, 1.10] : [0.25, 0.52, 1.09]
  const pieces = [lines, ...radii.map(radius => new RingGeometry(radius, radius + 0.029, 64))]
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

function padRow(friendly: boolean, theme: ArenaTheme) {
  const row = new Group()
  const color = friendly ? NEAR_COLOR : FAR_COLOR
  const nodeColor = new Color(color)
  const machine = theme.id === 'machine-city'
  const segments = machine ? 8 : 16
  const stone = new MeshStandardMaterial({ color: theme.stone, roughness: 0.79, metalness: machine ? 0.44 : 0.12 })
  const brass = new MeshStandardMaterial({ color: theme.trim, metalness: machine ? 0.53 : 0.22, roughness: 0.56 })
  const coreColor = new Color(theme.stone).lerp(nodeColor, theme.id === 'desert' ? 0.075 : 0.16)
  const core = new MeshStandardMaterial({
    color: coreColor, roughness: 0.78, metalness: machine ? 0.36 : 0.14,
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
  pad(new CylinderGeometry(0.946, 1.02, 0.101, segments), stone, 0.10)
  pad(new CylinderGeometry(0.91, 0.96, 0.091, segments), brass, 0.178)

  const coreRadius = 0.82
  const rimRadius = 0.85
  const rimHeight = 0.085
  // The stone rim shares a boundary with the inset, so each part owns its surface at PAD_Y.
  const rimSide = new CylinderGeometry(rimRadius, 0.91, rimHeight, segments, 1, true).translate(0, -rimHeight / 2, 0)
  const rimTop = new RingGeometry(coreRadius, rimRadius, segments).rotateX(-Math.PI / 2)
  pad(mergeGeometries([rimSide, rimTop])!, stone, PAD_Y)
  rimSide.dispose()
  rimTop.dispose()
  pad(new CircleGeometry(coreRadius, segments).rotateX(-Math.PI / 2), core, PAD_Y)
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
  const ambient = new HemisphereLight(0xefe8d9, 0x564d40, 1.36)
  const key = new DirectionalLight(0xffe4c7, 2.76)
  key.position.set(-3.6, 6.5, 5)
  const cool = new DirectionalLight(0xb8d3e3, 0.86)
  cool.position.set(5, 3.2, 3)
  const rim = new DirectionalLight(0xc6d9eb, 0.98)
  rim.position.set(5, 4.8, -5.7)
  return [ambient, key, cool, rim] as const
}

export function createArena(theme: ArenaTheme) {
  const group = new Group()
  group.name = theme.name
  const machine = theme.id === 'machine-city'
  const meadow = theme.id === 'grassland'
  const stone = new MeshStandardMaterial({ color: theme.stone, roughness: 0.86, metalness: machine ? 0.4 : 0.05 })
  const edge = new MeshStandardMaterial({ color: theme.trim, roughness: 0.62, metalness: machine ? 0.64 : 0.15 })
  const base = new MeshStandardMaterial({ color: new Color(theme.stone).multiplyScalar(0.63), roughness: 0.89 })
  const surface = meadow ? grassMaterial(true) : new MeshStandardMaterial({
    color: machine ? 0x5d7179 : 0xcfaa7d, roughness: machine ? 0.68 : 0.89,
    metalness: machine ? 0.36 : 0.03, map: pavingTexture(machine),
  })
  const sigil = new MeshBasicMaterial({ color: theme.inlay, transparent: true, opacity: 0.77, depthWrite: false })
  const shadowMap = makeContactShadow()
  const terrain = createArenaTerrain(theme.id)
  const pads = [true, false].flatMap(friendly => Array.from({ length: BOARD_SIZE }, (_, slot) => slotCenter(slot, friendly)))
  const reactions = createArenaReactions(theme.id, (x, z) => {
    const pad = pads.find(center => (x - center.x) ** 2 + (z - center.z) ** 2 <= 0.87 ** 2)
    if (pad) return pad.y
    const dx = DECK_WIDTH / 2 - Math.abs(x)
    const dz = DECK_DEPTH / 2 - Math.abs(z)
    return dx >= 0 && dz >= 0 && dx + dz >= DECK_CORNER ? DECK_Y : arenaGroundHeight(theme.id, x, z)
  })
  const scenery = createArenaScenery(theme.id, shadowMap, reactions.gusts, DECK_Y, pads)
  const near = padRow(true, theme)
  const far = padRow(false, theme)
  const lights = createUnitLights()
  if (theme.id === 'desert') {
    lights[0].color.setHex(0xffe7cf)
    lights[1].color.setHex(0xffdcac)
  } else if (machine) {
    lights[0].color.setHex(0xc6deed)
    lights[1].color.setHex(0xe8edf4)
    lights[3].color.setHex(0x88c5e3)
  }

  const deck = slab(DECK_WIDTH, DECK_DEPTH, DECK_CORNER, DECK_Y, 0.16, 0.032)
  const position = deck.getAttribute('position')
  const uv = new Float32BufferAttribute(position.count * 2, 2)
  for (let i = 0; i < position.count; i += 1) {
    uv.setXY(i, position.getX(i) / 17.1 + 0.5, position.getZ(i) / 7.5 + 0.5)
  }
  deck.setAttribute('uv', uv)

  const deckShade = new PlaneGeometry(23.5, 10.8, 24, 12).rotateX(-Math.PI / 2)
  const shadePositions = deckShade.getAttribute('position')
  for (let i = 0; i < shadePositions.count; i += 1) {
    shadePositions.setY(i, arenaGroundHeight(theme.id, shadePositions.getX(i), shadePositions.getZ(i)) + 0.019)
  }
  const shadow = new Mesh(deckShade, new MeshBasicMaterial({
    color: 0x151616, map: shadowMap, transparent: true, opacity: 0.83, depthWrite: false,
  }))

  group.add(
    terrain.group, scenery.group, reactions.chips, shadow,
    new Mesh(slab(17.10, 7.46, 0.66, -0.23, 0.69, 0.08), base),
    new Mesh(slab(17.41, 7.76, 0.69, -0.105, 0.22, 0.035), stone),
    new Mesh(slab(17.37, 7.72, 0.64, -0.064, 0.074, 0.021), edge),
    new Mesh(deck, surface),
    rimModel(theme), inlay(sigil, theme), near.row, far.row, ...lights,
  )

  return {
    group,
    react: reactions.react,
    reactToEffect: reactions.reactToEffect,
    clearReactions: reactions.clearReactions,
    update(seconds: number, energy: number, reduced: boolean, reactionSeconds = seconds) {
      const impulse = reactions.update(reactionSeconds, seconds, reduced)
      const charge = Math.min(1, energy + impulse * 0.46)
      const wave = reduced ? 0.5 : 0.5 + Math.sin(seconds * 1.7) * 0.5
      near.light.opacity = MathUtils.lerp(0.52, 0.88, charge) + wave * 0.045
      far.light.opacity = MathUtils.lerp(0.45, 0.85, charge) + wave * 0.045
      near.core.emissiveIntensity = far.core.emissiveIntensity = MathUtils.lerp(0.032, 0.112, charge)
      sigil.opacity = 0.62 + charge * 0.20
      terrain.update(seconds, reduced)
      scenery.update?.(seconds, charge, reduced, impulse)
    },
  }
}

function harborPlate(width: number, depth: number, cut: number, rim = 0): ShapeGeometry {
  const shape = new Shape(outline(width, depth, cut))
  if (rim) shape.holes.push(new Path(outline(width - 2 * rim, depth - 2 * rim, cut - rim * 0.58).reverse()))
  return new ShapeGeometry(shape).rotateX(-Math.PI / 2)
}

export function createHarborArena(theme: ArenaTheme) {
  const group = new Group()
  group.name = theme.name
  const table = new Group()
  group.add(table)
  const reactions = createArenaReactions(theme.id, () => PAD_Y)
  const extraDepth = HARBOR_FAR_ROW_DEPTH - ROW_DEPTH
  const depth = DECK_DEPTH + extraDepth
  const deckZ = -extraDepth / 2
  const brass = new Color(theme.trim).lerp(new Color(0xf3cf8d), 0.42)
  const enamel = new Color(theme.stone).lerp(new Color(0x162135), 0.52)
  const tint = (color: Color | number, opacity: number) => new MeshBasicMaterial({ color, opacity, transparent: true, depthWrite: false })
  const plate = (geometry: BufferGeometry, material: MeshBasicMaterial, y: number, z: number, order: number) => {
    const mesh = new Mesh(geometry, material)
    mesh.position.set(0, y, z)
    mesh.renderOrder = order
    table.add(mesh)
  }
  const deck = tint(enamel, 0.74)
  plate(slab(DECK_WIDTH + 0.24, depth + 0.24, 0.74, DECK_Y, 0.17, 0.025), deck, 0, deckZ, -6)
  plate(harborPlate(DECK_WIDTH + 0.21, depth + 0.21, 0.73, 0.09), tint(brass, 0.77), DECK_Y + 0.01, deckZ, -5)
  plate(harborPlate(DECK_WIDTH - 0.28, depth - 0.28, 0.57, 0.03), tint(brass, 0.38), DECK_Y + 0.01, deckZ, -5)
  plate(new PlaneGeometry(DECK_WIDTH - 1.3, 0.035).rotateX(-Math.PI / 2), tint(brass, 0.44), DECK_Y + 0.01, deckZ, -5)
  plate(new CircleGeometry(0.2, 4).rotateX(-Math.PI / 2), tint(brass, 0.8), DECK_Y + 0.012, deckZ, -4)

  const seatFloor = harborPlate(1.79, 1.65, 0.24)
  const seatRim = harborPlate(1.79, 1.65, 0.24, 0.055)
  const seatInset = harborPlate(1.54, 1.4, 0.19, 0.026)
  const seatMark = new CircleGeometry(0.105, 4).rotateX(-Math.PI / 2)
  const transform = new Matrix4()
  const wells = [true, false].map(friendly => {
    const accent = new Color(friendly ? NEAR_COLOR : FAR_COLOR)
    const rim = tint(accent.clone().lerp(brass, 0.24), 0.74)
    const well = tint(enamel.clone().lerp(accent, 0.21), 0.64)
    const { z } = harborSlotCenter(0, friendly)
    plate(harborPlate(DECK_WIDTH - 0.78, 2.65, 0.39), tint(accent, 0.08), DECK_Y + 0.01, z, -4)
    const tiles = (geometry: BufferGeometry, material: MeshBasicMaterial, lift: number, order: number) => {
      const mesh = new InstancedMesh(geometry, material, BOARD_SIZE)
      for (let slot = 0; slot < BOARD_SIZE; slot += 1) {
        const { x, y, z } = harborSlotCenter(slot, friendly)
        mesh.setMatrixAt(slot, transform.makeTranslation(x, y + lift, z))
      }
      mesh.renderOrder = order
      table.add(mesh)
    }
    tiles(seatFloor, well, 0, -3)
    tiles(seatRim, rim, 0.006, -2)
    tiles(seatInset, tint(accent, 0.27), 0.008, -2)
    tiles(seatMark, tint(accent, 0.53), 0.01, -2)
    return well
  })
  group.add(reactions.chips, ...createUnitLights())
  return {
    group,
    table,
    react: reactions.react,
    reactToEffect: reactions.reactToEffect,
    clearReactions: reactions.clearReactions,
    update(seconds: number, energy: number, reduced: boolean, reactionSeconds = seconds) {
      const impulse = reactions.update(reactionSeconds, seconds, reduced)
      const glow = Math.min(1, energy + impulse * 0.34)
      for (const well of wells) well.opacity = 0.64 + glow * 0.14
    },
  }
}

export function makeRing(inner: number, outer: number, color: number, opacity = 1, segments = 48): Mesh<RingGeometry, MeshBasicMaterial> {
  const ring = new Mesh(
    new RingGeometry(inner, outer, segments),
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
