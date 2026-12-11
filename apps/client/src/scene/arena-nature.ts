import {
  BufferGeometry, Color, CylinderGeometry, DoubleSide, Float32BufferAttribute, IcosahedronGeometry,
  InstancedMesh, Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D, PlaneGeometry,
  Uint16BufferAttribute, Vector3,
} from 'three'
import type { Group, Material, Texture } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { ARENA_PULSE_LIMIT } from './arena-reactions.ts'
import type { ArenaGustUniforms } from './arena-reactions.ts'
import { Sculpt } from './sculpt.ts'
import type { Point } from './sculpt.ts'

type GroundHeight = (x: number, z: number) => number
type Random = () => number
type Patch = readonly [x: number, z: number, radiusX: number, radiusZ: number, count: number]
type Shadow = readonly [x: number, z: number, width: number, depth: number]
type Mesa = readonly [x: number, z: number, radiusX: number, radiusZ: number, height: number, yaw: number]
type Tree = readonly [x: number, z: number, size: number, yaw: number, species: 'oak' | 'birch']

interface Instance {
  position: Point
  scale: Point
  rotation: Point
  color?: number
}

const turn = 2 * Math.PI
const meadowGrass = [0x49673a, 0x5b793e, 0x6c8a49, 0x82934b]
const deckGrassColors = [0x4b6b34, 0x648343, 0x7f984a, 0x8fa452]
const meadowStone = [0x768176, 0x8a8c7d, 0xa2a08a, 0x67736c]
const desertGrass = [0xa48653, 0xb3a06a, 0x978752, 0xc5aa70]
const desertStone = [0xb88961, 0xcda275, 0xaa7454, 0xd5b286]
const maxPlantLean = 0.88
const plantDrop = 0.23

const plantWind = /* glsl */ `
  attribute float plantHeight;
  uniform float arenaTime;
  uniform float arenaWind;
  uniform int arenaPulseCount;
  uniform vec4 arenaPulses[${ARENA_PULSE_LIMIT}];
  uniform vec4 arenaPulseDirections[${ARENA_PULSE_LIMIT}];

  vec2 plantLean(vec2 root) {
    float breeze = sin(dot(root, vec2(0.58, 0.32)) - arenaTime * 1.35);
    float flutter = sin(dot(root, vec2(-1.19, 1.63)) + arenaTime * 3.95);
    vec2 lean = (vec2(0.91, 0.41) * (0.075 + 0.10 * breeze) + vec2(-0.41, 0.91) * (0.045 * flutter)) * arenaWind;
    for (int i = 0; i < arenaPulseCount; i++) {
      vec4 pulse = arenaPulses[i];
      if (pulse.w == 0.0 || pulse.z <= 0.0) continue;
      vec2 delta = root - pulse.xy;
      float distanceSquared = dot(delta, delta);
      if (distanceSquared >= pulse.z * pulse.z) continue;

      float distanceToPulse = sqrt(distanceSquared);
      float reach = distanceToPulse / pulse.z;
      vec4 motion = arenaPulseDirections[i];
      // Delay the initial bend by distance, then let the blades spring partway back.
      float phase = motion.z - 0.38 * reach;
      float push = smoothstep(0.0, 0.11, phase) * (1.0 - smoothstep(0.15, 0.46, phase));
      float rebound = smoothstep(0.30, 0.47, phase) * (1.0 - smoothstep(0.49, 0.76, phase));
      float fade = (1.0 - smoothstep(0.70, 1.0, reach)) * (1.0 - smoothstep(0.72, 1.0, motion.z));
      vec2 away = delta / max(distanceToPulse, 0.06);
      vec2 direction = dot(motion.xy, motion.xy) > 0.0 ? mix(away, motion.xy, 0.82) : away;
      lean += direction * (1.35 * pulse.w * fade * (push - 0.24 * rebound));
    }
    return lean;
  }
`

function plantMaterial(gusts: ArenaGustUniforms): MeshStandardMaterial {
  const material = new MeshStandardMaterial({ vertexColors: true, roughness: 0.97, side: DoubleSide })
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, gusts)
    shader.vertexShader = `${plantWind}\n${shader.vertexShader}`
      .replace('#include <beginnormal_vertex>', /* glsl */ `
        #include <beginnormal_vertex>
        vec3 plantOffset = vec3(0.0);
        if (position.y > 0.0 && (arenaWind > 0.0 || arenaPulseCount > 0)) {
          vec3 worldRoot = modelMatrix[3].xyz;
          mat3 plantAxes = mat3(modelMatrix);
          #ifdef USE_INSTANCING
            worldRoot = (modelMatrix * instanceMatrix[3]).xyz;
            plantAxes *= mat3(instanceMatrix);
          #endif
          vec2 lean = plantLean(worldRoot.xz);
          lean *= min(1.0, ${maxPlantLean} / max(length(lean), 0.0001));
          vec3 worldBend = vec3(lean.x, -${plantDrop} * dot(lean, lean), lean.y);
          vec3 localBend = inverse(plantAxes) * worldBend * (plantHeight * length(plantAxes[1]));
          float heightFraction = position.y / plantHeight;
          plantOffset = localBend * (heightFraction * heightFraction);

          // Transform the normal by the inverse transpose of the bend's derivative.
          float slope = 2.0 * heightFraction / plantHeight;
          objectNormal.y -= slope * dot(localBend, objectNormal) / max(1.0 + slope * localBend.y, 0.25);
        }
      `)
      .replace('#include <begin_vertex>', /* glsl */ `
        #include <begin_vertex>
        transformed += plantOffset;
      `)
  }
  material.customProgramCacheKey = () => `arena-plant-motion-${ARENA_PULSE_LIMIT}`
  return material
}

function seededRandom(seed: number): Random {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 0x100000000
  }
}

function pick(colors: readonly number[], random: Random): number {
  return colors[Math.floor(random() * colors.length)]
}

function scatter(patches: readonly Patch[], groundHeight: GroundHeight, random: Random, meadow: boolean): Point[] {
  const points: Point[] = []
  for (const [cx, cz, radiusX, radiusZ, count] of patches) {
    for (let i = 0; i < count; i += 1) {
      const angle = random() * turn
      const r = Math.sqrt(random())
      const x = cx + Math.cos(angle) * r * radiusX
      const z = cz + Math.sin(angle) * r * radiusZ
      // Leave room for the blades' spread and for both pedestal footprints.
      if (Math.abs(x) < 9.14 && Math.abs(z) < 4.34) continue
      if (Math.hypot(x + 7.15, z - 5.38) < 1.65 || Math.hypot(x - 7.15, z + 5.64) < 1.78) continue
      const y = groundHeight(x, z)
      if (meadow && y < -0.34) continue
      points.push([x, y, z])
    }
  }
  return points
}

function addInstances(group: Group, name: string, geometry: BufferGeometry, material: Material, items: Instance[]): void {
  if (!items.length) {
    geometry.dispose()
    return
  }
  const mesh = new InstancedMesh(geometry, material, items.length)
  mesh.name = name
  const transform = new Object3D()
  const color = new Color()
  for (const [index, item] of items.entries()) {
    transform.position.set(...item.position)
    transform.scale.set(...item.scale)
    transform.rotation.set(...item.rotation)
    transform.updateMatrix()
    mesh.setMatrixAt(index, transform.matrix)
    if (item.color !== undefined) mesh.setColorAt(index, color.setHex(item.color))
  }
  mesh.computeBoundingSphere()
  if (geometry.hasAttribute('plantHeight')) {
    if (!geometry.boundingBox) geometry.computeBoundingBox()
    const maxHeight = geometry.boundingBox!.max.y * Math.max(...items.map(item => item.scale[1]))
    mesh.boundingSphere!.radius += maxHeight * Math.hypot(maxPlantLean, plantDrop * maxPlantLean ** 2)
  }
  group.add(mesh)
}

function facetedShape(detail: number, relief: number, smoothing = 0): BufferGeometry {
  const geometry = new IcosahedronGeometry(1, detail)
  const positions = geometry.getAttribute('position')
  const smoothNormals = geometry.getAttribute('normal')
  const colors: number[] = []
  for (let i = 0; i < positions.count; i += 1) {
    const x = positions.getX(i), y = positions.getY(i), z = positions.getZ(i)
    const grain = 0.6 * Math.sin(7 * x + 4 * y - 6 * z) + 0.4 * Math.cos(4 * x - 6 * y + 5 * z)
    const radius = 1 + grain * relief
    positions.setXYZ(i, x * radius + 0.12 * y, y * radius, z * radius)
    const shade = 0.82 + 0.22 * y + 0.08 * grain
    colors.push(shade, shade, shade)
  }
  geometry.deleteAttribute('normal')
  geometry.computeVertexNormals()
  if (smoothing) {
    const normals = geometry.getAttribute('normal')
    const face = new Vector3()
    const round = new Vector3()
    for (let i = 0; i < positions.count; i += 1) {
      face.fromBufferAttribute(normals, i).lerp(round.fromBufferAttribute(smoothNormals, i), smoothing).normalize()
      normals.setXYZ(i, face.x, face.y, face.z)
    }
  }
  return geometry.setAttribute('color', new Float32BufferAttribute(colors, 3))
}

function grassGeometry(random: Random, style: 'meadow' | 'deck' | 'dry'): BufferGeometry {
  const positions: number[] = [], colors: number[] = [], heights: number[] = [], indices: number[] = []
  const dry = style === 'dry'
  const deck = style === 'deck'
  const blades = dry ? 8 : 9
  const rootSpread = deck ? 0.05 : dry ? 0.06 : 0.10
  const baseWidth = deck ? 0.043 : dry ? 0.011 : 0.021
  for (let i = 0; i < blades; i += 1) {
    const angle = (i + random() * 0.7) * turn / blades
    const dx = Math.cos(angle), dz = Math.sin(angle)
    const root = random() * rootSpread
    const height = 0.15 + random() * (dry ? 0.27 : 0.20)
    const bend = (dry ? 0.11 : 0.06) + random() * (deck ? 0.09 : 0.13)
    const width = baseWidth + random() * (deck ? 0.017 : 0.012)
    const start = positions.length / 3
    for (const [t, spread, shade] of [[0, 0.58, 0.52], [0.53, 1, 0.86]]) {
      const center = root + bend * t * t
      for (const side of [-1, 0, 1]) {
        const ridge = (1 - Math.abs(side)) * width * spread * 0.25
        positions.push(dx * (center + ridge) - dz * side * width * spread, height * t,
          dz * (center + ridge) + dx * side * width * spread)
        colors.push(shade + ridge * 4, shade, shade * (dry ? 0.94 : 0.90))
        heights.push(height)
      }
    }
    positions.push(dx * (root + bend), height, dz * (root + bend))
    colors.push(1.18, 1.15, 1.02)
    heights.push(height)
    for (const offset of [0, 1]) {
      const a = start + offset
      indices.push(a, a + 3, a + 1, a + 1, a + 3, a + 4)
    }
    indices.push(start + 3, start + 6, start + 4, start + 4, start + 6, start + 5)
  }
  const geometry = new BufferGeometry().setIndex(indices)
    .setAttribute('position', new Float32BufferAttribute(positions, 3))
    .setAttribute('color', new Float32BufferAttribute(colors, 3))
    .setAttribute('plantHeight', new Float32BufferAttribute(heights, 1))
  geometry.computeVertexNormals()
  return geometry
}

function plants(points: Point[], random: Random, min: number, max: number, palette?: readonly number[]): Instance[] {
  return points.map(([x, y, z]) => {
    const size = min + (max - min) * random()
    const height = z >= 4.34 ? size * 0.82 : size
    return {
      position: [x, y - 0.035, z], scale: [size, height, size], rotation: [0, random() * turn, 0],
      color: palette && pick(palette, random),
    }
  })
}

function deckGrass(geometry: BufferGeometry, deckY: number, pads: readonly Vector3[]): Instance[] {
  const random = seededRandom(74321)
  const positions = geometry.getAttribute('position')
  const heights = geometry.getAttribute('plantHeight')
  const bladeHeight = Math.max(...heights.array)
  const bladeExtents = Array.from({ length: positions.count }, (_, i) => ({
    spread: Math.hypot(positions.getX(i), positions.getZ(i)),
    bend: positions.getY(i) ** 2 / heights.getX(i) * maxPlantLean,
  }))

  const grass: Instance[] = []
  function plant(x: number, z: number, size: number): void {
    const width = (0.44 + random() * 0.20) * size
    const height = Math.min((0.50 + random() * 0.17) * size, 0.20 / bladeHeight)
    const yaw = random() * turn
    const color = pick(deckGrassColors, random)
    const reach = Math.max(...bladeExtents.map(({ spread, bend }) => spread * width + bend * height))
    const absX = Math.abs(x), absZ = Math.abs(z)
    // Keep even fully bent tips clear of the inset border, lane, emblem and pads.
    if (absX + reach > 8.30 || absZ + reach > 3.47 || absX + absZ + reach * Math.SQRT2 > 11.25) return
    if (absZ < 0.24 + reach || Math.hypot(x, z) < 1.135 + reach) return
    if (pads.some(pad => Math.hypot(pad.x - x, pad.z - z) < 1.04 + reach)) return
    grass.push({
      position: [x, deckY - 0.006, z], scale: [width, height, width],
      rotation: [0, yaw, 0], color,
    })
  }

  for (const side of [-1, 1]) {
    // Smaller clumps frame the emblem and pick up ripples from the center of the lane.
    const aroundEmblem = [[0.84, 1.04], [-0.90, 0.99], [1.21, 0.60], [-1.23, 0.55], [0.99, 1.30], [-0.99, 1.30]]
    for (const [x, z] of aroundEmblem) plant(x, side * z, 0.64)

    const row = pads.filter(pad => side * pad.z > 0).sort((a, b) => a.x - b.x)
    for (const pad of row) {
      // Set the nearest clumps within reach of the minions' shorter movement gusts.
      const x = pad.x + (random() - 0.5) * 0.15
      const z = pad.z - side * (1.28 + random() * 0.035)
      plant(x, z, 0.66)
      plant(x + (random() < 0.5 ? -0.24 : 0.24), z + side * 0.05, 0.59)
    }
    for (let i = 1; i < row.length; i += 1) {
      const left = row[i - 1], right = row[i]
      const x = (left.x + right.x) / 2 + (random() - 0.5) * 0.18
      const z = (left.z + right.z) / 2 - side * (1.49 + random() * 0.13)
      plant(x, z, 1)
      if (random() < 0.8) plant(x + 0.25, z - side * 0.12, 0.73)
    }

    for (const x of [-1, 1]) {
      plant(x * 7.45, side * 0.82, 0.9)
      plant(x * 7.74, side * 0.64, 0.69)
    }

    for (let x = -7.75; x < 7.9; x += 0.59 + random() * 0.41) {
      plant(x, side * (3.13 + random() * 0.10), 0.75)
    }
    for (const z of [0.66, 1.24, 1.92, 2.58]) {
      const x = side * (7.80 + (random() - 0.5) * 0.18)
      plant(x, z + (random() - 0.5) * 0.18, 0.85)
      plant(x, -z + (random() - 0.5) * 0.18, 0.85)
    }
  }
  return grass
}

function pebble([x, y, z]: Point, width: number, random: Random, palette: readonly number[]): Instance {
  return {
    position: [x, y + 0.035 * width, z],
    scale: [width, width * (0.42 + random() * 0.24), width * (0.64 + random() * 0.28)],
    rotation: [(random() - 0.5) * 0.32, random() * turn, (random() - 0.5) * 0.45],
    color: pick(palette, random),
  }
}

function flowerGeometry(petalColor: number, material: Material): BufferGeometry {
  const sculpt = new Sculpt()
  const { root } = sculpt
  const head: Point = [0.045, 0.31, 0.012]
  sculpt.tube(root, 0x587846, [[0, 0, 0], [0.0225, 0.155, 0.006], head], [0.012, 0.010, 0.007])
  for (const [y, yaw] of [[0.08, 0.44], [0.16, 2.97]]) {
    const leaf = sculpt.group(root, [y * 0.14, y, y * 0.038], [0, yaw, 0])
    sculpt.ribbon(leaf, 0x6a8b4e, [
      [[-0.006, 0, 0], [0.006, 0, 0]],
      [[-0.026, 0.035, 0.049], [0.024, 0.047, 0.048]],
      [[-0.002, 0.062, 0.108], [0.002, 0.061, 0.108]],
    ], 'matte', 0.006)
  }
  for (let i = 0; i < 5; i += 1) {
    const petal = sculpt.group(root, head, [0, i * turn / 5, 0])
    sculpt.ribbon(petal, petalColor, [
      [[-0.009, 0.001, 0.013], [0.009, 0.001, 0.013]],
      [[-0.026, 0.008, 0.052], [0.026, 0.014, 0.052]],
      [[-0.010, 0.020, 0.084], [0.010, 0.021, 0.083]],
    ], 'matte', 0.006)
  }
  sculpt.facet(root, 0xe5b348, [head[0], head[1] + 0.012, head[2]], [0.027, 0.015, 0.027])
  const geometry = (sculpt.bake({ matte: material }).children[0] as Mesh).geometry
  geometry.computeBoundingBox()
  const heights = new Float32Array(geometry.getAttribute('position').count).fill(geometry.boundingBox!.max.y)
  return geometry.setAttribute('plantHeight', new Float32BufferAttribute(heights, 1))
}

const oakLimbs = [
  [[-0.07, 0.72, 0.03], [-0.39, 1.13, 0.12], [-0.83, 1.52, 0.14]],
  [[-0.02, 0.97, 0.01], [0.39, 1.25, 0.21], [0.78, 1.58, 0.31]],
  [[0.02, 1.14, -0.04], [-0.21, 1.50, -0.39], [-0.37, 1.81, -0.62]],
  [[0.15, 1.52, -0.07], [0.42, 1.75, -0.27], [0.66, 1.98, -0.43]],
] as const
const birchLimbs = [
  [[0.05, 0.87, 0.01], [-0.16, 1.25, 0.11], [-0.43, 1.65, 0.15]],
  [[0.12, 1.15, -0.01], [0.36, 1.57, 0.16], [0.52, 1.96, 0.23]],
  [[0.20, 1.51, -0.05], [0.04, 1.96, -0.17], [-0.19, 2.27, -0.33]],
] as const

function growTree(sculpt: Sculpt, crowns: Instance[], groundHeight: GroundHeight, random: Random,
  [x, z, size, yaw, species]: Tree): void {
  const y = groundHeight(x, z)
  const birch = species === 'birch'
  const tree = sculpt.group(sculpt.root, [x, y, z], [0, yaw, 0])
  tree.scale.setScalar(size)
  tree.updateMatrix()
  const world = new Vector3()
  const foliage = birch ? [0x607f3f, 0x73934a, 0x7b9b52, 0x91a758] : [0x47763e, 0x568244, 0x648f47, 0x78984c, 0x88a555]
  const bark = birch ? 0xb5a38b : 0x6f533c
  const rootBark = birch ? 0x89725d : 0x634a35
  const crown = (at: Point, scale: Point, color: number) => {
    world.set(...at).applyMatrix4(tree.matrix)
    crowns.push({
      position: [world.x, world.y, world.z], scale: [scale[0] * size, scale[1] * size, scale[2] * size],
      rotation: [(random() - 0.5) * 0.6, random() * turn, (random() - 0.5) * 0.6], color,
    })
  }

  if (birch) {
    sculpt.tube(tree, bark, [[0, -0.19, 0], [-0.026, 0.32, 0.013], [0.055, 0.89, 0.015],
      [0.21, 1.57, -0.055], [0.24, 2.51, -0.12]], [0.135, 0.105, 0.075, 0.047, 0.012])
    // Short raised seams catch the light on the pale bark.
    sculpt.tube(tree, rootBark, [[-0.088, 0.45, 0.062], [-0.037, 0.46, 0.104], [0.019, 0.48, 0.103]], [0.005, 0.012, 0.004])
    sculpt.tube(tree, rootBark, [[0.027, 0.76, 0.10], [0.078, 0.78, 0.086], [0.106, 0.80, 0.065]], [0.004, 0.009, 0.003])
  } else {
    sculpt.tube(tree, bark, [[0, -0.23, 0], [0.015, 0.25, 0.025], [-0.086, 0.74, 0.014],
      [0.049, 1.24, -0.018], [0.25, 1.97, -0.15]], [0.22, 0.153, 0.12, 0.092, 0.022])
  }
  const rootCount = birch ? 3 : 5
  for (let i = 0; i < rootCount; i += 1) {
    const angle = (i + random() * 0.6) * turn / rootCount
    const reach = (birch ? 0.25 : 0.38) + random() * 0.21
    const dx = Math.cos(angle) * reach, dz = Math.sin(angle) * reach
    world.set(dx, 0, dz).applyMatrix4(tree.matrix)
    const end = (groundHeight(world.x, world.z) - y) / size - 0.07
    sculpt.tube(tree, rootBark, [[dx * 0.17, 0.12, dz * 0.17], [dx * 0.56, 0.065 + end * 0.55, dz * 0.56],
      [dx, end, dz]], [birch ? 0.066 : 0.091, 0.047, 0.012])
  }

  for (const [index, [a, b, c]] of (birch ? birchLimbs : oakLimbs).entries()) {
    sculpt.tube(tree, bark, [a, b, c], [(birch ? 0.058 : 0.082) - index * 0.011, 0.048 - index * 0.007, 0.012])
    sculpt.tube(tree, bark, [b, [c[0] * 0.72, c[1] + 0.12, c[2] + 0.21]], [0.03, 0.008])
    crown([c[0], c[1] + 0.16, c[2]],
      [(birch ? 0.43 : 0.55) + random() * 0.12, 0.39 + random() * 0.10, birch ? 0.40 : 0.53], foliage[index])
    crown([c[0] * 1.34, c[1] + 0.15, c[2] * 1.33], [0.31, 0.27, 0.29], pick(foliage, random))
    crown([c[0] * 0.76, c[1] + 0.40, c[2] + 0.08], [0.43, 0.29, 0.38], foliage[index + 1])
  }
  if (birch) {
    crown([0.22, 2.44, -0.12], [0.48, 0.50, 0.42], foliage[2])
    crown([0.35, 2.70, -0.02], [0.33, 0.35, 0.31], foliage[3])
  } else {
    crown([0.15, 2.05, -0.13], [0.72, 0.51, 0.60], foliage[2])
    crown([-0.26, 2.24, 0.01], [0.54, 0.36, 0.46], foliage[3])
    crown([0.26, 2.39, 0.06], [0.36, 0.27, 0.36], foliage[4])
  }
}

function grassland(groundHeight: GroundHeight, material: MeshStandardMaterial, vegetation: MeshStandardMaterial,
  shadows: Shadow[], deckY: number, pads: readonly Vector3[]): Group {
  const random = seededRandom(24079)
  const sculpt = new Sculpt()
  const crowns: Instance[] = []
  // The smaller trees sit along the dry bank behind the board.
  const trees: Tree[] = [
    [-9.51, -5.11, 1.02, 0.30, 'oak'], [-9.93, -2.72, 0.74, -1.24, 'birch'],
    [-4.16, -5.47, 0.77, 0.93, 'oak'], [-0.12, -5.83, 0.66, -0.80, 'birch'],
    [0.80, -5.48, 0.52, -2.16, 'birch'], [10.08, -3.00, 0.86, 1.96, 'oak'],
  ]
  for (const tree of trees) {
    const [x, z, size] = tree
    growTree(sculpt, crowns, groundHeight, random, tree)
    shadows.push([x, z, size * 2.00, size * 1.62])
  }
  const group = sculpt.bake({ matte: material })
  addInstances(group, 'Leaf crowns', facetedShape(1, 0.15, 0.62), material, crowns)

  const grassPatches: Patch[] = [
    [-9.63, -5.25, 1.66, 1.22, 23], [-10.23, -1.86, 1.09, 2.47, 26], [-6.62, -5.30, 1.39, 0.81, 16],
    [-3.57, -5.60, 1.54, 0.93, 22], [-0.38, -6.21, 1.41, 0.76, 18], [2.94, -5.45, 1.17, 0.80, 18],
    [5.00, -6.43, 1.23, 0.88, 13], [9.88, -4.37, 1.22, 1.36, 24], [9.98, 0.26, 1.05, 2.79, 27],
    [-10.18, 4.46, 1.05, 1.43, 20], [-4.35, 5.34, 1.64, 0.64, 17], [-1.26, 5.72, 1.42, 0.74, 20],
    [2.86, 5.10, 1.73, 0.61, 21], [6.12, 5.63, 1.67, 0.88, 19], [9.88, 4.48, 1.25, 1.31, 16],
  ]
  const deckBlades = grassGeometry(seededRandom(28781), 'deck')
  addInstances(group, 'Deck grass', deckBlades, vegetation, deckGrass(deckBlades, deckY, pads))
  addInstances(group, 'Meadow grass', grassGeometry(random, 'meadow'), vegetation,
    plants(scatter(grassPatches, groundHeight, random, true), random, 0.65, 1.35, meadowGrass))

  const flowers: Patch[] = [
    [-9.62, -3.63, 0.53, 0.79, 13], [-6.48, -5.02, 0.84, 0.44, 9], [-3.49, -5.16, 0.64, 0.51, 9],
    [2.90, -5.31, 0.68, 0.43, 8], [9.83, -2.19, 0.54, 0.75, 9], [-4.24, 5.39, 0.65, 0.49, 10],
    [-1.54, 5.77, 0.74, 0.51, 9], [3.03, 5.03, 0.76, 0.44, 11], [7.07, 6.05, 0.70, 0.57, 8],
  ]
  addInstances(group, 'Ivory wildflowers', flowerGeometry(0xece2bd, vegetation), vegetation,
    plants(scatter(flowers.filter((_, i) => i % 2 === 0), groundHeight, random, true), random, 0.77, 1.26))
  addInstances(group, 'Violet wildflowers', flowerGeometry(0xa98bc1, vegetation), vegetation,
    plants(scatter(flowers.filter((_, i) => i % 2 === 1), groundHeight, random, true), random, 0.72, 1.25))

  const rocks = scatter(grassPatches, groundHeight, random, true)
    .filter((_, i) => i % 5 === 0).map(point => pebble(point, 0.08 + random() * 0.14, random, meadowStone))
  for (const [x, z, size] of [
    [-9.14, -5.25, 0.71], [-8.45, -5.79, 0.39], [-5.95, -6.96, 0.76], [-5.27, -6.69, 0.34],
    [-1.54, -6.62, 0.54], [4.22, -5.63, 0.53], [9.77, -4.29, 0.62], [10.62, -3.75, 0.40],
    [-10.31, 2.71, 0.48], [-9.78, 5.36, 0.47], [-2.47, 5.63, 0.33], [4.14, 5.46, 0.34], [9.78, 3.99, 0.50],
  ]) {
    rocks.push(pebble([x, groundHeight(x, z), z], size, random, meadowStone))
    shadows.push([x, z, size * 2.55, size * 2.10])
  }
  addInstances(group, 'Meadow rocks', facetedShape(1, 0.23), material, rocks)
  return group
}

const strata = [
  [0.00, 1.09, 0xa66a4b], [0.15, 1.00, 0xc3845a], [0.29, 0.88, 0xbf8056],
  [0.31, 0.86, 0x955834], [0.35, 0.93, 0xd79a66], [0.52, 0.85, 0xc3895c],
  [0.54, 0.82, 0xa36a47], [0.59, 0.77, 0xe0a775], [0.73, 0.69, 0xca8e60],
  [0.75, 0.67, 0xa96f4c], [0.80, 0.74, 0xe0a778], [0.95, 0.70, 0xd49a6d], [1.00, 0.62, 0xefbb89],
] as const

function sandstone([x, z, radiusX, radiusZ, height, yaw]: Mesa, groundHeight: GroundHeight, random: Random): BufferGeometry {
  const positions: number[] = [], colors: number[] = [], indices: number[] = []
  const foot = groundHeight(x, z)
  const sides = 11
  const outline = Array.from({ length: sides }, (_, side) => {
    const angle = yaw + (side + (random() - 0.5) * 0.47) * turn / sides
    const radius = 0.78 + random() * 0.36 - (side % 4 === 1 ? 0.14 : 0)
    return [Math.cos(angle) * radius, Math.sin(angle) * radius, random() * 2 - 1] as const
  })
  const lean = (random() - 0.5) * radiusX * 0.45
  const tint = new Color()
  for (const [row, [level, radius, hex]] of strata.entries()) {
    tint.setHex(hex)
    for (const [side, [dx, dz, roughness]] of outline.entries()) {
      const chipped = radius + Math.sin(side * 2.7 + row * 0.43) * 0.047
      const px = x + dx * radiusX * chipped + lean * level
      const pz = z + dz * radiusZ * chipped - level * level * radiusZ * 0.13
      const y = row === 0 ? Math.min(foot - 0.17, groundHeight(px, pz) - 0.16)
        : foot + height * (level + roughness * (0.075 - 0.025 * level))
      positions.push(px, y, pz)
      const shade = 0.94 + roughness * 0.17
      colors.push(tint.r * shade, tint.g * shade, tint.b * shade)
      if (!row) continue
      const low = (row - 1) * sides + side
      const next = (row - 1) * sides + (side + 1) % sides
      indices.push(low, low + sides, next, next, low + sides, next + sides)
    }
  }
  const top = positions.length / 3
  positions.push(x + lean * 0.80, foot + height - 0.035, z - radiusZ * 0.07)
  colors.push(tint.r, tint.g, tint.b)
  for (let side = 0; side < sides; side += 1) {
    indices.push(top, top - sides + (side + 1) % sides, top - sides + side)
  }
  const geometry = new BufferGeometry().setIndex(indices)
    .setAttribute('position', new Float32BufferAttribute(positions, 3))
    .setAttribute('color', new Uint16BufferAttribute(colors.map(channel => Math.round(channel * 65535)), 3, true))
  geometry.computeVertexNormals()
  return geometry
}

function brokenShaft(height: number, radius: number, phase: number): BufferGeometry {
  const geometry = new CylinderGeometry(radius * 0.88, radius, height, 40).translate(0, height / 2, 0)
  const position = geometry.getAttribute('position')
  const normal = geometry.getAttribute('normal')
  const sandstone = new Color(0xc69767)
  const fracture = new Color(0xe2bb8d)
  const colors: number[] = []
  for (let i = 0; i < position.count; i += 1) {
    const x = position.getX(i), y = position.getY(i), z = position.getZ(i)
    const angle = Math.atan2(z, x)
    const center = Math.hypot(x, z) < 0.001
    const groove = 0.94 + 0.06 * Math.cos(angle * 10)
    const broken = center ? -0.031 : 0.09 * Math.sin(angle + phase) + 0.065 * Math.cos(angle * 3 + phase)
    position.setXYZ(i, x * groove, y > 0.01 ? y + broken : y, z * groove)
    const tint = normal.getY(i) > 0.5 ? fracture : sandstone
    const shade = 0.53 + 0.47 * groove + y * 0.045
    colors.push(tint.r * shade, tint.g * shade, tint.b * shade)
  }
  geometry.deleteAttribute('uv')
  geometry.clearGroups()
  geometry.computeVertexNormals()
  return geometry.setAttribute('color', new Uint16BufferAttribute(colors.map(channel => Math.round(channel * 65535)), 3, true))
}

function sandstoneRuin(sculpt: Sculpt, groundHeight: GroundHeight, shadows: Shadow[]): BufferGeometry[] {
  const x = -4.54, z = -5.91
  const ruin = sculpt.group(sculpt.root, [x, groundHeight(x, z), z], [0, 0.19, 0])
  ruin.updateMatrix()
  shadows.push([x, z, 3.62, 2.19])
  sculpt.bevel(ruin, 0xa77c56, [0, -0.16, -0.04], [2.86, 0.54, 1.43])
  for (const [dx, size, tint] of [[-0.94, 0.81, 0xc09a70], [-0.06, 0.91, 0xd3ab7e], [0.84, 0.83, 0xc39a70]]) {
    sculpt.bevel(ruin, tint, [dx, 0.138, -0.085], [size, 0.15, 1.22])
  }
  sculpt.bevel(ruin, 0xb98e64, [-0.09, 0.01, 0.68], [1.27, 0.19, 0.40])
  sculpt.bevel(ruin, 0xd8b284, [-0.12, 0.092, 0.56], [1.12, 0.11, 0.30])

  const shafts: BufferGeometry[] = []
  for (const [dx, dz, height, radius, tilt] of [[-0.91, -0.085, 1.28, 0.226, -0.045],
    [0.9, -0.22, 0.82, 0.208, 0.078], [0.19, -0.52, 0.30, 0.182, -0.10]]) {
    const column = sculpt.group(ruin, [dx, 0.188, dz], [tilt * 0.4, 0, tilt])
    column.updateMatrix()
    sculpt.bevel(column, 0xbf966b, [0, 0.056, 0], [radius * 2.82, 0.12, radius * 2.82])
    sculpt.lathe(column, 0xd5ae80, [0, 0, 0], [
      [0, 0.11], [radius * 1.22, 0.11], [radius * 1.25, 0.156], [radius * 1.08, 0.193], [radius * 0.97, 0.245],
    ])
    shafts.push(brokenShaft(height, radius, dx * 2.6).translate(0, 0.225, 0)
      .applyMatrix4(column.matrix).applyMatrix4(ruin.matrix))
  }

  sculpt.bevel(ruin, 0xbb8b61, [-0.04, 0.187, 0.541], [0.61, 0.096, 0.033])
  for (const dx of [-0.20, 0, 0.20]) {
    sculpt.facet(ruin, 0xdab682, [dx - 0.04, 0.192, 0.563], [0.029, 0.029, 0.015], [0, 0, Math.PI / 4])
  }
  // The side wall ends at an exposed joint and a snapped shaft lies beside the steps.
  sculpt.bevel(ruin, 0xac825e, [-1.21, 0.35, -0.62], [0.66, 0.29, 0.43], [0, 0.08, 0])
  sculpt.bevel(ruin, 0xc4996c, [-1.35, 0.57, -0.63], [0.41, 0.22, 0.39], [0.06, -0.06, -0.12])
  sculpt.bevel(ruin, 0xcb9e71, [-1.62, 0.082, 0.15], [0.35, 0.19, 0.28], [0.26, 0.50, -0.15])
  sculpt.bevel(ruin, 0xad8359, [1.29, 0.088, 0.28], [0.29, 0.22, 0.35], [0.22, 0.42, -0.21])
  sculpt.bevel(ruin, 0xd4ad80, [0.06, 0.095, 0.92], [0.25, 0.16, 0.28], [-0.20, -0.32, 0.26])
  shafts.push(brokenShaft(0.64, 0.188, 2.1).rotateZ(-1.43).rotateY(0.64)
    .translate(0.71, 0.13, 0.75).applyMatrix4(ruin.matrix))
  return shafts
}

function desert(groundHeight: GroundHeight, material: MeshStandardMaterial, vegetation: MeshStandardMaterial,
  shadows: Shadow[]): Group {
  const random = seededRandom(58361)
  const sculpt = new Sculpt()
  const stone = sandstoneRuin(sculpt, groundHeight, shadows)
  const mesas: Mesa[] = [
    [-9.38, -5.71, 1.56, 1.21, 2.11, 0.14], [-10.10, -4.24, 1.10, 0.88, 1.16, -0.24],
    [-7.95, -6.70, 0.71, 0.78, 1.57, 0.31], [1.00, -6.52, 1.65, 1.07, 1.46, 0.49],
    [2.73, -7.39, 0.72, 0.82, 1.82, 1.19], [10.60, -6.12, 1.83, 1.37, 2.46, -0.13],
    [9.96, -2.91, 0.97, 0.85, 1.14, 0.68],
  ]
  for (const mesa of mesas) {
    const [x, z, radiusX, radiusZ] = mesa
    stone.push(sandstone(mesa, groundHeight, random))
    shadows.push([x, z, radiusX * 2.29, radiusZ * 2.37])
  }
  const stoneMaterial = new MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.94 })
  const group = sculpt.bake({ matte: stoneMaterial })
  const cliffs = group.children[0] as Mesh
  stone.push(cliffs.geometry)
  cliffs.geometry = mergeGeometries(stone)!
  cliffs.name = 'Sandstone mesas and ruins'
  for (const geometry of stone) geometry.dispose()

  const scrub: Patch[] = [
    [-9.28, -4.96, 1.24, 0.72, 14], [-10.48, -2.92, 0.76, 0.93, 11], [-7.49, -5.81, 0.88, 0.61, 10],
    [-5.68, -4.98, 0.76, 0.58, 10], [-3.19, -5.30, 0.82, 0.69, 12], [-0.16, -6.48, 1.55, 0.74, 14],
    [3.78, -6.49, 0.94, 0.68, 11], [9.95, -5.81, 0.83, 0.74, 8], [9.95, -1.01, 0.74, 0.92, 12],
    [-10.22, 3.72, 0.86, 1.43, 10], [-4.84, 5.54, 0.94, 0.64, 11], [-0.78, 5.68, 1.41, 0.68, 12],
    [3.92, 5.48, 1.20, 0.69, 12], [8.94, 5.41, 0.97, 0.65, 7], [9.97, 3.08, 1.03, 1.14, 9],
  ]
  addInstances(group, 'Desert grasses', grassGeometry(random, 'dry'), vegetation,
    plants(scatter(scrub, groundHeight, random, false), random, 0.60, 1.44, desertGrass))

  const debris: Patch[] = [
    [-9.84, -5.29, 1.34, 1.01, 18], [-6.11, -5.78, 0.78, 0.80, 11], [-3.31, -5.20, 0.85, 0.69, 14],
    [0.88, -6.45, 1.75, 0.83, 17], [9.94, -3.02, 0.94, 1.28, 13], [10.37, -6.09, 1.24, 1.15, 14],
    [-10.11, 2.87, 0.75, 1.01, 11], [-4.96, 5.24, 1.01, 0.68, 9], [1.88, 5.30, 1.38, 0.75, 10],
    [8.94, 5.20, 1.02, 0.60, 9],
  ]
  const pebbles = scatter(debris, groundHeight, random, false)
    .map(point => pebble(point, 0.065 + random() ** 2 * 0.30, random, desertStone))
  for (const [x, z, size] of [[-9.73, 3.46, 0.49], [-4.85, 5.65, 0.39], [-1.11, 5.28, 0.24], [8.63, 4.99, 0.41]]) {
    pebbles.push(pebble([x, groundHeight(x, z), z], size, random, desertStone))
    shadows.push([x, z, size * 2.55, size * 2.10])
  }
  addInstances(group, 'Desert scree', facetedShape(0, 0.25), material, pebbles)
  return group
}

function addContactShadows(group: Group, groundHeight: GroundHeight, map: Texture, shadows: Shadow[], desert: boolean): void {
  const patches = shadows.map(([x, z, width, depth]) => {
    const geometry = new PlaneGeometry(width, depth, 6, 6).rotateX(-Math.PI / 2).translate(x, 0, z)
    const positions = geometry.getAttribute('position')
    for (let i = 0; i < positions.count; i += 1) {
      positions.setY(i, groundHeight(positions.getX(i), positions.getZ(i)) + 0.024)
    }
    return geometry
  })
  const mesh = new Mesh(mergeGeometries(patches)!, new MeshBasicMaterial({
    map, color: desert ? 0x2f2017 : 0x172319, transparent: true, opacity: 0.55, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2,
  }))
  mesh.name = 'Terrain contact shadows'
  group.add(mesh)
  for (const patch of patches) patch.dispose()
}

export function createNatureScenery(id: 'grassland' | 'desert', groundHeight: GroundHeight, shadowMap: Texture | null,
  gusts: ArenaGustUniforms, deckY: number, pads: readonly Vector3[]): Group {
  const material = new MeshStandardMaterial({ vertexColors: true, roughness: 0.92 })
  const vegetation = plantMaterial(gusts)
  const shadows: Shadow[] = []
  const group = id === 'grassland'
    ? grassland(groundHeight, material, vegetation, shadows, deckY, pads)
    : desert(groundHeight, material, vegetation, shadows)
  group.name = id === 'grassland' ? 'Grassland scenery' : 'Desert scenery'
  if (shadowMap) addContactShadows(group, groundHeight, shadowMap, shadows, id === 'desert')
  group.traverse(object => {
    if (object instanceof Mesh) object.raycast = () => {}
  })
  return group
}
