import { ACESFilmicToneMapping, OrthographicCamera, Scene, SRGBColorSpace, WebGLRenderer } from 'three'
import { createUnitLights } from './arena'
import { CharacterLibrary } from './characters'
import type { Character } from './characters'
import { heroCharacters } from './hero-models'

export interface RecruitModelSlot {
  id: string
  unitId: string
  golden: boolean
  hero?: true
  element: HTMLElement
}

interface Preview extends RecruitModelSlot {
  character: Character
}

// Share one transparent canvas across the bench. The DOM slots handle input.
export class RecruitModels {
  private readonly renderer: WebGLRenderer
  private readonly scene = new Scene()
  private readonly camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 20)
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
      if (!preview || preview.unitId !== slot.unitId || preview.hero !== slot.hero) {
        preview?.character.dispose()
        this.previews.delete(slot.id)
        try {
          const character = (slot.hero ? heroCharacters : this.assets).create(slot.unitId)
          if (!character) continue
          preview = { ...slot, character }
          this.previews.set(slot.id, preview)
        } catch (error) {
          console.warn(`Could not preview 3D unit ${slot.unitId}.`, error)
          continue
        }
      }
      preview.element = slot.element
      preview.character.setGolden(slot.golden)
    }
    this.syncVisibility()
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
      const { character } = preview
      const { min, max } = character.bounds
      const span = Math.hypot(max.x - min.x, max.z - min.z)
      const aspect = rect.width / rect.height
      const center = (max.y + min.y) / 2
      const halfHeight = Math.max((max.y - min.y + span * 0.30) * 0.60, span * 0.58 / aspect)
      this.camera.left = -halfHeight * aspect
      this.camera.right = halfHeight * aspect
      this.camera.top = halfHeight
      this.camera.bottom = -halfHeight
      this.camera.position.set(2.4, center + 1.7, 5.8)
      this.camera.lookAt(0, center, 0)
      this.camera.updateProjectionMatrix()

      const y = height - rect.bottom
      this.renderer.setViewport(rect.left, y, rect.width, rect.height)
      this.renderer.setScissor(rect.left, y, rect.width, rect.height)
      character.sample('idle', 0, this.reducedMotion.matches ? 0 : now / 1000 + rect.left * 0.015)
      character.model.rotation.y = preview.hero ? -0.16 + (this.reducedMotion.matches ? 0 : Math.sin(now / 1840 + rect.left / 230) * 0.25) : 0
      this.scene.add(character.model)
      this.renderer.render(this.scene, this.camera)
      this.scene.remove(character.model)
    }
  }
}
