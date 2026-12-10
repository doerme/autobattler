import {
  DataTexture, DataUtils, EquirectangularReflectionMapping, HalfFloatType, LinearSRGBColorSpace,
  MeshBasicMaterial, MeshStandardMaterial, RGBAFormat, Vector3,
} from 'three'

function studioEnvironment() {
  const width = 128
  const height = 64
  const pixels = new Uint16Array(width * height * 4)
  const key = new Vector3(-3, 4, 5).normalize()
  const fill = new Vector3(5, 2, 3).normalize()
  const rim = new Vector3(1, 3, -6).normalize()
  const ray = new Vector3()
  for (let y = 0; y < height; y += 1) {
    const latitude = ((y + 0.5) / height - 0.5) * Math.PI
    const horizon = Math.cos(latitude)
    for (let x = 0; x < width; x += 1) {
      const longitude = ((x + 0.5) / width - 0.5) * 2 * Math.PI
      ray.set(horizon * Math.cos(longitude), Math.sin(latitude), horizon * Math.sin(longitude))
      const sky = 0.055 + Math.max(0, ray.y) * 0.23
      const warm = Math.max(0, ray.dot(key)) ** 22 * 4.4
      const cool = Math.max(0, ray.dot(fill)) ** 12 * 1.5
      const back = Math.max(0, ray.dot(rim)) ** 30 * 2.8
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

export function characterMaterials() {
  const environment = studioEnvironment()
  const materials = {
    matte: new MeshStandardMaterial({ vertexColors: true, roughness: 0.77 }),
    metal: new MeshStandardMaterial({
      vertexColors: true, roughness: 0.38, metalness: 0.49, envMap: environment, envMapIntensity: 0.92,
    }),
    trim: new MeshStandardMaterial({
      vertexColors: true, roughness: 0.31, metalness: 0.56, envMap: environment, envMapIntensity: 1.02,
    }),
    glow: new MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
  }
  const gold = new MeshStandardMaterial({
    color: 0xffc569, roughness: 0.26, metalness: 0.68, envMap: environment, envMapIntensity: 1.17,
    emissive: 0x6b3509, emissiveIntensity: 0.31,
  })
  return { materials, gold, environment }
}
