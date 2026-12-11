import { heroRoster } from '@autobattler/content'
import { ACESFilmicToneMapping, Box3, DirectionalLight, OrthographicCamera, Scene, SRGBColorSpace, Vector3, WebGLRenderer } from 'three'
import { createUnitLights } from '../scene/arena.ts'
import { CharacterLibrary } from '../scene/characters.ts'
import { heroBlueprint } from '../scene/hero-models.ts'

const tileSize = 144
const columns = 8
const ids = heroRoster.map(hero => hero.id)
// Alternate close-up and full-figure rows so the same atlas serves both HUD and draft cards.
const rows = Math.ceil(ids.length / columns) * 2
const size = new Vector3()
const center = new Vector3()
const focus = new Vector3()
const facing = new Vector3(0.31, 0.18, 1).normalize().multiplyScalar(6)
const viewCenter = new Vector3()
const bounds = new Box3()
const atlas = document.querySelector('canvas')!
atlas.width = columns * tileSize
atlas.height = rows * tileSize
const tiles = atlas.getContext('2d')!
const scene = new Scene()
const camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 20)
const renderer = new WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true })
renderer.outputColorSpace = SRGBColorSpace
renderer.toneMapping = ACESFilmicToneMapping
renderer.toneMappingExposure = 1.10
renderer.setSize(tileSize, tileSize)
scene.add(...createUnitLights())
const portraitFill = new DirectionalLight(0xe4edff, 1.30)
portraitFill.position.set(1.2, 1.6, 5.6)
scene.add(portraitFill)

const library = new CharacterLibrary(heroBlueprint)
try {
  for (const [index, id] of ids.entries()) {
    const actor = library.create(id)
    if (!actor) throw new Error(`Missing hero model for ${id}`)
    actor.sample('idle', 0, 0)
    actor.model.rotation.y = -0.10
    scene.add(actor.model)
    bounds.setFromObject(actor.model, true).getSize(size)
    bounds.getCenter(center)
    camera.position.copy(center).add(facing)
    camera.lookAt(center)
    camera.updateMatrixWorld(true)
    bounds.applyMatrix4(camera.matrixWorldInverse).getCenter(viewCenter)
    const projected = bounds.getSize(new Vector3())
    center.addScaledVector(new Vector3().setFromMatrixColumn(camera.matrixWorld, 0), viewCenter.x)
    center.addScaledVector(new Vector3().setFromMatrixColumn(camera.matrixWorld, 1), viewCenter.y)
    const portrait = actor.model.getObjectByName('portrait')
    if (!portrait) throw new Error(`Missing portrait framing for ${id}`)
    for (const fullFigure of [false, true]) {
      if (fullFigure) focus.copy(center)
      else portrait.getWorldPosition(focus)

      camera.position.copy(focus).add(facing)
      camera.lookAt(focus)
      const half = fullFigure ? Math.max(projected.x, projected.y) * 0.53 : Math.max(size.y * 0.23, size.x * 0.22, 0.51)
      camera.left = camera.bottom = -half
      camera.right = camera.top = half
      camera.updateProjectionMatrix()
      renderer.render(scene, camera)
      const x = index % columns * tileSize
      const y = (Math.floor(index / columns) * 2 + Number(fullFigure)) * tileSize
      tiles.drawImage(renderer.domElement, x, y)
    }
    actor.model.removeFromParent()
    actor.dispose()
  }
} finally {
  library.dispose()
  renderer.dispose()
}

const blob = await new Promise<Blob | null>(resolve => atlas.toBlob(resolve, 'image/webp', 0.88))
if (blob?.type !== 'image/webp') throw new Error('Could not encode hero portraits as WebP')
const download = document.querySelector<HTMLAnchorElement>('#download')!
download.href = URL.createObjectURL(blob)
download.hidden = false
atlas.dataset.index = JSON.stringify({ columns, ids })
