import {
  DataTexture, DataUtils, EquirectangularReflectionMapping, HalfFloatType, LinearSRGBColorSpace,
  MeshBasicMaterial, MeshStandardMaterial, RGBAFormat, Vector3,
} from 'three'
import { characterSurfaces } from './character-surfaces.ts'

function studioEnvironment() {
  const width = 128
  const height = 64
  const pixels = new Uint16Array(width * height * 4)
  const key = new Vector3(-3, 5, 5).normalize()
  const fill = new Vector3(5, 2, 2).normalize()
  const rim = new Vector3(2, 3, -6).normalize()
  const ray = new Vector3()
  for (let y = 0; y < height; y += 1) {
    const latitude = ((y + 0.5) / height - 0.5) * Math.PI
    const horizon = Math.cos(latitude)
    for (let x = 0; x < width; x += 1) {
      const longitude = ((x + 0.5) / width - 0.5) * 2 * Math.PI
      ray.set(horizon * Math.cos(longitude), Math.sin(latitude), horizon * Math.sin(longitude))
      const sky = 0.078 + Math.max(0, ray.y) * 0.22
      const warm = Math.max(0, ray.dot(key)) ** 12 * 4.2
      const cool = Math.max(0, ray.dot(fill)) ** 17 * 1.6
      const back = Math.max(0, ray.dot(rim)) ** 18 * 2.3
      const index = (y * width + x) * 4
      pixels[index] = DataUtils.toHalfFloat(sky + warm + cool * 0.58 + back * 0.65)
      pixels[index + 1] = DataUtils.toHalfFloat(sky + warm * 0.87 + cool * 0.81 + back * 0.77)
      pixels[index + 2] = DataUtils.toHalfFloat(sky * 1.33 + warm * 0.70 + cool + back)
      pixels[index + 3] = DataUtils.toHalfFloat(1)
    }
  }
  const texture = new DataTexture(pixels, width, height, RGBAFormat, HalfFloatType)
  texture.mapping = EquirectangularReflectionMapping
  texture.colorSpace = LinearSRGBColorSpace
  texture.needsUpdate = true
  return texture
}

// Each library owns its materials. The texture data is immutable and can be uploaded in each renderer that uses it.
let shared: { surfaces: ReturnType<typeof characterSurfaces>; environment: DataTexture; users: number } | undefined

function createTextures() {
  const environment = studioEnvironment()
  return { surfaces: characterSurfaces(), environment, users: 0 }
}

export function characterMaterials() {
  const textures = (shared ??= createTextures())
  textures.users += 1
  const { surfaces: { metal, cloth, leather, hide }, environment } = textures
  const materials = {
    matte: new MeshStandardMaterial({ ...leather, vertexColors: true, roughness: 0.91, bumpScale: 0.18 }),
    cloth: new MeshStandardMaterial({ ...cloth, vertexColors: true, roughness: 1, bumpScale: 0.29 }),
    hide: new MeshStandardMaterial({ ...hide, vertexColors: true, roughness: 0.87, bumpScale: 0.24 }),
    metal: new MeshStandardMaterial({
      ...metal, vertexColors: true, roughness: 0.83, metalness: 0.57, bumpScale: 0.28,
      envMap: environment, envMapIntensity: 1.15,
    }),
    trim: new MeshStandardMaterial({
      ...metal, vertexColors: true, roughness: 0.71, metalness: 0.66, bumpScale: 0.24,
      envMap: environment, envMapIntensity: 1.23,
    }),
    glow: new MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
  }
  const gold = new MeshStandardMaterial({
    ...metal, color: 0xffc260, roughness: 0.64, metalness: 0.7, bumpScale: 0.23,
    envMap: environment, envMapIntensity: 1.36, emissive: 0x69380a, emissiveIntensity: 0.24,
  })
  let disposed = false
  return {
    materials, gold,
    dispose() {
      if (disposed) return
      disposed = true
      for (const material of Object.values(materials)) material.dispose()
      gold.dispose()
      textures.users -= 1
      if (textures.users !== 0) return
      for (const { map, bumpMap } of Object.values(textures.surfaces)) {
        map.dispose()
        bumpMap.dispose()
      }
      environment.dispose()
      shared = undefined
    },
  }
}
