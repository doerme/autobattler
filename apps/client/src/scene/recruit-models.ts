import { ACESFilmicToneMapping, Box3, Matrix4, Mesh, OrthographicCamera, Scene, SRGBColorSpace, WebGLRenderer } from 'three'
import { createUnitLights } from './arena'
import { CharacterLibrary } from './characters'
import type { Character } from './characters'
import { heroBlueprints } from './hero-models'
import './recruit-models.css'

export interface RecruitModelSlot {
  id: string
  unitId: string
  golden: boolean
  hero?: true
  element: HTMLElement
}

interface Preview extends RecruitModelSlot {
  character: Character
  frame: Box3
}

const heroYaw = -0.13
const heroTurn = 0.22

function previewCamera(x: number, y: number) {
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 20)
  camera.position.set(x, y, 5.8)
  camera.lookAt(0, 0, 0)
  camera.updateMatrixWorld(true)
  return camera
}

// Share one transparent canvas across character previews. The DOM slots handle input.
export class RecruitModels {
  private readonly renderer: WebGLRenderer
  private readonly scene = new Scene()
  private readonly heroCamera = previewCamera(2.2, 1)
  private readonly unitCamera = previewCamera(1.9, 1.85)
  private readonly heroes = new CharacterLibrary(heroBlueprints)
  private readonly assets = new CharacterLibrary()
  private readonly previews = new Map<string, Preview>()
  private readonly reducedMotion: MediaQueryList
  private frameId = 0
  private width = 0
  private height = 0

  constructor(reducedMotion: MediaQueryList) {
    this.reducedMotion = reducedMotion
    this.renderer = new WebGLRenderer({ antialias: true, alpha: true })
    this.renderer.outputColorSpace = SRGBColorSpace
    this.renderer.toneMapping = ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 1.05
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5))
    this.renderer.autoClear = false
    this.scene.add(...createUnitLights())
    const canvas = this.renderer.domElement
    canvas.className = 'recruit-models'
    canvas.hidden = true
    canvas.setAttribute('aria-hidden', 'true')
    canvas.addEventListener('webglcontextlost', this.syncVisibility)
    canvas.addEventListener('webglcontextrestored', this.syncVisibility)
    document.body.append(canvas)
  }

  setSlots(slots: readonly RecruitModelSlot[]) {
    const next = new Set(slots.map(slot => slot.id))
    for (const [id, preview] of this.previews) {
      if (next.has(id)) continue
      preview.element.removeAttribute('data-model')
      preview.character.dispose()
      this.previews.delete(id)
    }
    for (const slot of slots) {
      let preview = this.previews.get(slot.id)
      if (preview && (preview.unitId !== slot.unitId || preview.hero !== slot.hero)) {
        preview.element.removeAttribute('data-model')
        preview.character.dispose()
        this.previews.delete(slot.id)
        preview = undefined
      }
      if (!preview) {
        try {
          const character = (slot.hero ? this.heroes : this.assets).create(slot.unitId)
          if (!character) continue
          preview = { ...slot, character, frame: this.modelFrame(character, slot.hero) }
          this.previews.set(slot.id, preview)
        } catch (error) {
          console.warn(`Could not preview 3D unit ${slot.unitId}.`, error)
          continue
        }
      }
      if (preview.element !== slot.element) preview.element.removeAttribute('data-model')
      preview.element = slot.element
      preview.character.setGolden(slot.golden)
    }
    this.syncVisibility()
  }

  private modelFrame(character: Character, hero?: true): Box3 {
    const frame = new Box3()
    const projected = new Box3()
    const matrix = new Matrix4()
    const view = (hero ? this.heroCamera : this.unitCamera).matrixWorldInverse
    const yaw = hero ? [heroYaw - heroTurn, heroYaw, heroYaw + heroTurn] : [0]
    for (const turn of yaw) {
      character.model.rotation.y = turn
      character.model.updateMatrixWorld(true)
      character.model.traverse(object => {
        if (!(object instanceof Mesh) || !object.geometry.boundingBox) return
        matrix.multiplyMatrices(view, object.matrixWorld)
        frame.union(projected.copy(object.geometry.boundingBox).applyMatrix4(matrix))
      })
    }
    return frame
  }

  private readonly syncVisibility = () => {
    const visible = this.previews.size > 0 && !this.renderer.getContext().isContextLost()
    for (const preview of this.previews.values()) preview.element.toggleAttribute('data-model', visible)
    this.renderer.domElement.hidden = !visible
    if (visible && !this.frameId) this.frameId = requestAnimationFrame(this.draw)
    if (!visible && this.frameId) {
      cancelAnimationFrame(this.frameId)
      this.frameId = 0
    }
  }

  private readonly draw = (now: number) => {
    this.frameId = requestAnimationFrame(this.draw)
    const width = document.documentElement.clientWidth
    const height = document.documentElement.clientHeight
    if (!width || !height) return
    const slots = [...this.previews.values()].map(preview => ({ preview, rect: preview.element.getBoundingClientRect() }))
    if (width !== this.width || height !== this.height) {
      this.width = width
      this.height = height
      this.renderer.setSize(width, height, false)
    }
    this.renderer.setScissorTest(false)
    this.renderer.clear()
    this.renderer.setScissorTest(true)

    for (const { preview, rect } of slots) {
      if (!rect.width || !rect.height || rect.right <= 0 || rect.left >= width || rect.bottom <= 0 || rect.top >= height) continue
      const { character, hero, frame: { min, max } } = preview
      const camera = hero ? this.heroCamera : this.unitCamera
      const aspect = rect.width / rect.height
      const centerX = (min.x + max.x) / 2
      const centerY = (min.y + max.y) / 2
      const padding = hero ? 0.07 : 0.105
      const halfHeight = Math.max(max.y - min.y + padding * 2, (max.x - min.x + padding * 2) / aspect) / 2
      camera.left = centerX - halfHeight * aspect
      camera.right = centerX + halfHeight * aspect
      camera.top = centerY + halfHeight
      camera.bottom = centerY - halfHeight
      camera.updateProjectionMatrix()

      const y = height - rect.bottom
      this.renderer.setViewport(rect.left, y, rect.width, rect.height)
      this.renderer.setScissor(rect.left, y, rect.width, rect.height)
      character.sample('idle', 0, this.reducedMotion.matches ? 0 : now / 1000 + rect.left * 0.015)
      character.model.rotation.y = hero ? heroYaw + (this.reducedMotion.matches ? 0 : Math.sin(now / 1840 + rect.left / 230) * heroTurn) : 0
      this.scene.add(character.model)
      this.renderer.render(this.scene, camera)
      this.scene.remove(character.model)
    }
  }
}
