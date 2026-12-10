import {
  Box3, Group, InstancedMesh, MathUtils, Mesh, MeshBasicMaterial, MeshStandardMaterial, Texture, Vector3,
} from 'three'
import type { BufferGeometry, Material, Object3D } from 'three'
import { blueprints } from './models/index.ts'
import { Sculpt } from './sculpt.ts'
import type { Blueprint, Finish, JointSpec, Motion, Point } from './sculpt.ts'

type Pose = 'idle' | 'run' | 'attack' | 'hit' | 'block' | 'death'

interface CharacterAsset {
  root: Group
  bounds: Box3
  motion: Motion
  users: number
}

interface Joint extends JointSpec {
  group: Group
  rest: Point
}

const CACHE_SIZE = 24
const wave = (phase: number) => Math.sin(Math.PI * 2 * phase)
const smooth = MathUtils.smoothstep
const movement: Record<Motion, { breathing: number; step: number; bend: number; swing: number }> = {
  stride: { breathing: 0.015, step: 0.073, bend: 0.13, swing: 0.40 },
  prowl: { breathing: 0.021, step: 0.085, bend: 0.17, swing: 0.50 },
  slither: { breathing: 0.025, step: 0.040, bend: 0.10, swing: 0.20 },
  hover: { breathing: 0.065, step: 0.064, bend: 0.21, swing: 0.42 },
  fly: { breathing: 0.059, step: 0.137, bend: 0.24, swing: 0.45 },
  roll: { breathing: 0.007, step: 0.028, bend: 0.08, swing: 0.31 },
  stalk: { breathing: 0.021, step: 0.057, bend: 0.16, swing: 0.47 },
  bound: { breathing: 0.022, step: 0.22, bend: 0.20, swing: 0.58 },
  plant: { breathing: 0.018, step: 0.043, bend: 0.15, swing: 0.36 },
}

function prepareAsset(blueprint: Blueprint, materials: Record<Finish, Material>): CharacterAsset {
  const sculpt = new Sculpt()
  blueprint.build(sculpt)
  const root = sculpt.bake(materials)
  const bounds = new Box3().setFromObject(root)
  const size = bounds.getSize(new Vector3())
  if (bounds.isEmpty() || !Number.isFinite(size.lengthSq()) || size.y <= 0) {
    throw new Error('Cannot fit the character model to the board')
  }
  const offset = bounds.getCenter(new Vector3())
  offset.y = bounds.min.y
  offset.negate()
  const scale = Math.min(blueprint.height / size.y, (blueprint.span ?? 1.84) / Math.max(size.x, size.z))
  const lift = blueprint.lift ?? 0
  root.position.copy(offset).multiplyScalar(scale)
  root.position.y += lift
  root.scale.setScalar(scale)
  bounds.translate(offset)
  bounds.min.multiplyScalar(scale).y += lift
  bounds.max.multiplyScalar(scale).y += lift
  return { root, bounds, motion: blueprint.motion, users: 0 }
}

function freeGeometry(root: Object3D): void {
  root.traverse(object => {
    if (object instanceof Mesh) object.geometry.dispose()
  })
}

export class CharacterLibrary {
  private readonly materials: Record<Finish, Material> = {
    matte: new MeshStandardMaterial({ vertexColors: true, roughness: 0.72 }),
    metal: new MeshStandardMaterial({ vertexColors: true, roughness: 0.37, metalness: 0.32 }),
    trim: new MeshStandardMaterial({ vertexColors: true, roughness: 0.43, metalness: 0.35 }),
    glow: new MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
  }
  private readonly gold = new MeshStandardMaterial({
    color: 0xffc766, roughness: 0.34, metalness: 0.40, emissive: 0x553000, emissiveIntensity: 0.28,
  })
  private readonly assets = new Map<string, CharacterAsset>()
  private readonly models: ReadonlyMap<string, Blueprint>

  constructor(models: ReadonlyMap<string, Blueprint> = blueprints) {
    this.models = models
  }

  create(unitId: string): Character | undefined {
    const blueprint = this.models.get(unitId)
    if (!blueprint) return undefined

    const asset = this.assets.get(unitId) ?? prepareAsset(blueprint, this.materials)
    // Update insertion order so eviction starts with the least recently used model.
    this.assets.delete(unitId)
    this.assets.set(unitId, asset)
    asset.users += 1
    this.evict()
    return new Character(asset, this.materials.trim, this.gold, () => {
      asset.users -= 1
      this.evict()
    })
  }

  dispose(): void {
    for (const asset of this.assets.values()) freeGeometry(asset.root)
    this.assets.clear()
    for (const material of Object.values(this.materials)) material.dispose()
    this.gold.dispose()
  }

  private evict(): void {
    if (this.assets.size <= CACHE_SIZE) return
    for (const [id, asset] of this.assets) {
      if (asset.users) continue
      freeGeometry(asset.root)
      this.assets.delete(id)
      if (this.assets.size <= CACHE_SIZE) break
    }
  }
}

export class Character {
  readonly model = new Group()
  readonly bounds: Box3
  private readonly rig = new Group()
  private readonly joints: Joint[] = []
  private readonly ornaments: Mesh[] = []
  private readonly sockets = new Map<string, Object3D>()
  private readonly motion: Motion
  private readonly trim: Material
  private readonly gold: Material
  private release?: () => void
  private golden = false

  constructor(asset: CharacterAsset, trim: Material, gold: Material, release: () => void) {
    this.bounds = asset.bounds
    this.motion = asset.motion
    this.trim = trim
    this.gold = gold
    this.release = release
    const skin = asset.root.clone()
    skin.traverse(object => {
      if (object.name === 'cast' || object.name === 'impact') this.sockets.set(object.name, object)
      if (object instanceof Mesh && object.material === trim) this.ornaments.push(object)
      const joint = object.userData.joint as JointSpec | undefined
      if (joint && object instanceof Group) {
        const { x, y, z } = object.rotation
        this.joints.push({ ...joint, group: object, rest: [x, y, z] })
      }
    })

    this.rig.add(skin)
    this.model.add(this.rig)
  }

  setGolden(golden: boolean): void {
    if (golden === this.golden) return
    this.golden = golden
    for (const ornament of this.ornaments) ornament.material = golden ? this.gold : this.trim
  }

  socket(name: 'cast' | 'impact', target: Vector3): Vector3 | undefined {
    return this.sockets.get(name)?.getWorldPosition(target)
  }

  sample(pose: Pose, progress: number, idleSeconds: number, gesture?: { lift: number; cross: number; twist: number }): void {
    const { breathing, step, bend, swing } = movement[this.motion]
    const running = pose === 'run'
    const attacking = pose === 'attack'
    const life = wave(idleSeconds * 0.74)
    const cycle = wave(progress)
    const run = running ? cycle : 0
    const windup = attacking ? smooth(progress, 0, 0.16) * (1 - smooth(progress, 0.16, 0.42)) : 0
    const strike = attacking ? smooth(progress, 0.15, 0.44) * (1 - smooth(progress, 0.55, 0.94)) : 0
    const impact = pose === 'hit' || pose === 'block' ? Math.sin(progress * Math.PI) : 0
    const collapse = pose === 'death' ? smooth(progress, 0, 1) : 0
    const bounce = running ? step * (this.motion === 'bound' ? 0.5 - 0.5 * Math.cos(progress * Math.PI * 2) : Math.abs(cycle)) : 0
    const slide = this.motion === 'slither' ? 0.10 : 0.026

    this.rig.position.set(run * slide, life * breathing + bounce - collapse * 0.10, strike * 0.14 - windup * 0.09)
    this.rig.rotation.set(
      bend * (Number(running) * 0.45 + strike) - windup * 0.14 - impact * 0.12 + collapse * 0.31,
      run * slide,
      life * 0.018 + run * slide - strike * 0.065 + collapse * 1.14,
    )
    if (gesture) this.rig.rotation.y += (strike - windup) * gesture.twist

    for (const { group, role, rest, side } of this.joints) {
      const sign = side || 1
      const stride = wave(progress + (sign < 0 ? 0.5 : 0) + (group.position.z < -0.17 ? 0.5 : 0))
      const gait = running ? stride : 0
      let [x, y, z] = rest

      switch (role) {
        case 'head':
          x += life * 0.042 - gait * 0.106 + windup * 0.20 - strike * 0.23 + collapse * 0.23
          y += wave(idleSeconds * 0.43) * 0.08 + run * slide
          break
        case 'jaw':
          x += 0.012 + (life + 1) * 0.021 + windup * 0.39 + strike * 0.25 + collapse * 0.31
          break
        case 'arm':
          x -= gait * swing + strike * (sign > 0 ? 1.01 : 0.54) - windup * 0.40 + collapse * 0.27
          z += sign * (life * 0.034 + windup * 0.22 + impact * 0.16)
          if (gesture && sign > 0) {
            x -= (strike + windup * 0.7) * gesture.lift
            z += (strike - windup) * gesture.cross
          }
          break
        case 'leg':
          x += gait * swing - strike * sign * 0.09 + collapse * 0.24
          z += sign * (collapse * 0.25 + (this.motion === 'stalk' ? gait * 0.16 : 0))
          break
        case 'tail':
          x += life * 0.04 - strike * 0.22
          y += wave(idleSeconds * 0.93) * 0.13 + run * 0.27 + strike * 0.31
          break
        case 'wing': {
          const flap = this.motion === 'fly' ? wave(idleSeconds * (running ? 3.8 : 2.15)) : life * 0.38
          z += sign * (flap * 0.35 + windup * 0.24 - strike * 0.27 - collapse * 0.28)
          y += sign * (run * 0.08 - windup * 0.12)
          break
        }
        case 'wheel':
          x += running ? progress * Math.PI * 4 : 0
          break
        case 'blade':
          z += idleSeconds * sign * 7 + strike * sign * 3.8
          break
        case 'crest':
          x += life * 0.11 + strike * 0.18
          z += (life * 0.073 + impact * 0.12) * sign
          break
        case 'orbit':
          y += idleSeconds * sign * 0.72 + strike * 0.61
          z += life * 0.12
          break
      }
      group.rotation.set(x, y, z)
    }
  }

  dispose(): void {
    this.release?.()
    this.release = undefined
  }
}

export function disposeVisualResources(...roots: Object3D[]): void {
  const geometries = new Set<BufferGeometry>()
  const materials = new Set<Material>()
  const textures = new Set<Texture>()
  for (const root of roots) {
    root.traverse(object => {
      if (object instanceof InstancedMesh) object.dispose()
      if (!('geometry' in object && 'material' in object)) return
      const renderable = object as Mesh
      geometries.add(renderable.geometry)
      for (const material of Array.isArray(renderable.material) ? renderable.material : [renderable.material]) {
        materials.add(material)
        for (const value of Object.values(material)) {
          if (value instanceof Texture) textures.add(value)
        }
      }
    })
  }
  for (const geometry of geometries) geometry.dispose()
  for (const material of materials) material.dispose()
  for (const texture of textures) texture.dispose()
}
