import { AnimationMixer, Box3, Group, InstancedMesh, Mesh, SkinnedMesh, Texture, Vector3 } from 'three'
import type { AnimationAction, AnimationClip, BufferGeometry, Material, Object3D, Skeleton } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js'
import { clone } from 'three/addons/utils/SkeletonUtils.js'
import type { VisualId } from '@autobattler/content'

type Pose = 'idle' | 'run' | 'attack' | 'hit' | 'block' | 'death'

const models: Record<VisualId, {
  height: number
  footprint: number
  clips: Partial<Record<Pose, string>> & { idle: string }
}> = {
  knight: {
    height: 1.79, footprint: 1.65,
    clips: {
      idle: 'Idle', run: 'Running_A', attack: '1H_Melee_Attack_Slice_Diagonal',
      hit: 'Hit_A', block: 'Block_Hit', death: 'Death_A',
    },
  },
  fox: { height: 1.30, footprint: 2.02, clips: { idle: 'Survey', run: 'Run', attack: 'Run' } },
  robot: { height: 1.81, footprint: 1.47, clips: { idle: 'Idle', run: 'Running', attack: 'Punch', death: 'Death' } },
}

const extraGear = new Set(['1H_Sword_Offhand', '2H_Sword', 'Badge_Shield', 'Round_Shield', 'Spike_Shield'])

interface CharacterAsset {
  root: Group
  clips: Partial<Record<Pose, AnimationClip>>
  scale: number
  offset: Vector3
  height: number
}

function prepareAsset(gltf: GLTF, visual: VisualId): CharacterAsset {
  const { scene: root, animations } = gltf
  const settings = models[visual]
  if (visual === 'knight') {
    root.traverse(object => {
      if (extraGear.has(object.name)) object.visible = false
    })
  }

  const clips: CharacterAsset['clips'] = {}
  for (const pose of Object.keys(settings.clips) as Pose[]) {
    clips[pose] = animations.find(clip => clip.name === settings.clips[pose])
  }

  // Measure the posed skin and visible equipment once, in the model's original units.
  const mixer = new AnimationMixer(root)
  if (clips.idle) mixer.clipAction(clips.idle).play()
  mixer.update(0)
  root.updateMatrixWorld(true)
  const bounds = new Box3()
  const part = new Box3()
  root.traverseVisible(object => {
    if (!(object instanceof Mesh)) return
    let box: Box3 | null
    if (object instanceof SkinnedMesh) {
      object.computeBoundingBox()
      box = object.boundingBox
      // A skinned mesh's idle bounds do not cover the full attack and death clips.
      object.frustumCulled = false
    } else {
      if (!object.geometry.boundingBox) object.geometry.computeBoundingBox()
      box = object.geometry.boundingBox
    }
    if (box) bounds.union(part.copy(box).applyMatrix4(object.matrixWorld))
  })
  mixer.stopAllAction()
  mixer.uncacheRoot(root)

  const size = bounds.getSize(new Vector3())
  if (bounds.isEmpty() || !Number.isFinite(size.lengthSq()) || size.y <= 0) {
    throw new Error(`Cannot measure ${visual}.glb`)
  }
  const scale = Math.min(settings.height / size.y, settings.footprint / Math.max(size.x, size.z))
  const offset = bounds.getCenter(new Vector3())
  offset.y = bounds.min.y
  return { root, clips, scale, offset, height: size.y * scale }
}

export class CharacterLibrary {
  private readonly loader = new GLTFLoader()
  private readonly pending = new Map<VisualId, Promise<CharacterAsset | undefined>>()
  private readonly loaded = new Map<VisualId, CharacterAsset>()
  private disposed = false

  get(visual: VisualId): CharacterAsset | undefined {
    return this.loaded.get(visual)
  }

  load(visual: VisualId): Promise<CharacterAsset | undefined> {
    const pending = this.pending.get(visual)
    if (pending) return pending

    const request = this.loader.loadAsync(`${import.meta.env.BASE_URL}models/${visual}.glb`)
      .then(gltf => {
        if (this.disposed) {
          disposeVisualResources(gltf.scene)
          return
        }
        try {
          const asset = prepareAsset(gltf, visual)
          this.loaded.set(visual, asset)
          return asset
        } catch (error) {
          disposeVisualResources(gltf.scene)
          throw error
        }
      })
      .catch(error => {
        if (!this.disposed) console.warn(`Could not load 3D unit ${visual}.`, error)
        return undefined
      })
    this.pending.set(visual, request)
    return request
  }

  dispose(): void {
    this.disposed = true
    disposeVisualResources(...Array.from(this.loaded.values(), asset => asset.root))
    this.loaded.clear()
    this.pending.clear()
  }
}

export class Character {
  readonly model = new Group()
  readonly height: number
  private readonly skin: Object3D
  private readonly mixer: AnimationMixer
  private readonly clips: CharacterAsset['clips']
  private action?: AnimationAction

  constructor(asset: CharacterAsset) {
    this.skin = clone(asset.root)
    const pivot = new Group()
    pivot.position.copy(asset.offset).negate()
    pivot.add(this.skin)
    this.model.add(pivot)
    this.model.scale.setScalar(asset.scale)

    this.height = asset.height
    this.clips = asset.clips
    this.mixer = new AnimationMixer(this.skin)
  }

  sample(pose: Pose, progress: number, idleSeconds: number): void {
    const requested = this.clips[pose]
    const clip = requested ?? this.clips.idle
    if (!clip || clip.duration <= 0) return
    const action = this.mixer.clipAction(clip)
    if (action !== this.action) {
      this.action?.stop()
      action.reset().play()
      this.action = action
    }
    // Sampling by timeline position also works after a seek or a delayed frame.
    action.time = pose === 'idle' || !requested
      ? idleSeconds % clip.duration
      : Math.min(1, Math.max(0, progress)) * clip.duration
    this.mixer.update(0)
  }

  dispose(): void {
    this.mixer.stopAllAction()
    this.mixer.uncacheRoot(this.skin)
    disposeSkeletons(this.skin)
  }
}

function disposeSkeletons(root: Object3D): void {
  const skeletons = new Set<Skeleton>()
  root.traverse(object => {
    if (object instanceof SkinnedMesh) skeletons.add(object.skeleton)
  })
  for (const skeleton of skeletons) skeleton.dispose()
}

export function disposeVisualResources(...roots: Object3D[]): void {
  const geometries = new Set<BufferGeometry>()
  const materials = new Set<Material>()
  const textures = new Set<Texture>()
  for (const root of roots) {
    disposeSkeletons(root)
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
