import {
  DataTexture, LinearFilter, LinearMipmapLinearFilter, MathUtils, RepeatWrapping, RGBAFormat, SRGBColorSpace,
} from 'three'

const size = 256
const { clamp, lerp, smoothstep } = MathUtils

type Surface = (u: number, v: number) => { color: number; height: number; roughness: number; patina?: number }

function hash(x: number, y: number, seed: number): number {
  let value = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1274126177)
  value = Math.imul(value ^ (value >>> 13), 1274126177)
  return ((value ^ (value >>> 16)) >>> 0) / 4294967295
}

function noise(u: number, v: number, columns: number, rows = columns, seed = 0): number {
  const x = Math.floor(u * columns)
  const y = Math.floor(v * rows)
  const x1 = (x + 1) % columns
  const y1 = (y + 1) % rows
  const sx = smoothstep(u * columns - x, 0, 1)
  const sy = smoothstep(v * rows - y, 0, 1)
  return lerp(lerp(hash(x, y, seed), hash(x1, y, seed), sx), lerp(hash(x, y1, seed), hash(x1, y1, seed), sx), sy)
}

function texture(data: Uint8Array, period: number, color: boolean): DataTexture {
  const map = new DataTexture(data, size, size, RGBAFormat)
  if (color) map.colorSpace = SRGBColorSpace
  map.wrapS = map.wrapT = RepeatWrapping
  map.repeat.setScalar(1 / period)
  map.magFilter = LinearFilter
  map.minFilter = LinearMipmapLinearFilter
  map.generateMipmaps = true
  map.anisotropy = 4
  map.needsUpdate = true
  return map
}

function surface(period: number, sample: Surface, patinaColor = [0.94, 0.83, 0.75]) {
  const pigment = new Uint8Array(size * size * 4)
  const relief = new Uint8Array(pigment.length)
  const byte = (value: number) => Math.round(clamp(value, 0, 1) * 255)
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const { color, height, roughness, patina = 0 } = sample(x / size, y / size)
      const i = (y * size + x) * 4
      pigment[i] = byte(color * lerp(1, patinaColor[0], patina))
      pigment[i + 1] = byte(color * lerp(1, patinaColor[1], patina))
      pigment[i + 2] = byte(color * lerp(1, patinaColor[2], patina))
      pigment[i + 3] = relief[i + 3] = 255
      // Three.js reads red for bump height and green for roughness.
      relief[i] = byte(height)
      relief[i + 1] = byte(roughness)
    }
  }
  const map = texture(pigment, period, true)
  const bumpMap = texture(relief, period, false)
  return { map, bumpMap, roughnessMap: bumpMap }
}

function forgeMarks() {
  return Array.from({ length: 26 }, (_, i) => {
    const x = hash(i, 0, 11)
    const y = hash(i, 1, 11)
    const tilt = hash(i, 2, 11) * 2.9 - 1.45
    const length = 0.043 + hash(i, 3, 11) * 0.122
    const width = 0.0028 + hash(i, 4, 11) * 0.004
    return { x, y, dx: Math.cos(tilt), dy: Math.sin(tilt), length, width }
  })
}

export function characterSurfaces() {
  const marks = forgeMarks()
  const metal = surface(0.66, (u, v) => {
    const hammer = noise(u, v, 12, 13, 4)
    const pits = smoothstep(noise(u, v, 46, 47, 8), 0.71, 0.96)
    const oxide = smoothstep(noise(u, v, 5, 5, 9) * 0.73 + hammer * 0.27, 0.49, 0.85)
    let scratch = 0
    let lip = 0
    for (const { x, y, dx, dy, length, width } of marks) {
      const px = u - x - Math.round(u - x)
      const py = v - y - Math.round(v - y)
      const along = Math.abs(px * dx + py * dy)
      if (along >= length) continue
      const across = px * dy - py * dx
      const fade = 1 - smoothstep(along, length * 0.15, length)
      scratch = Math.max(scratch, fade * (1 - smoothstep(Math.abs(across), 0, width)))
      lip = Math.max(lip, fade * (1 - smoothstep(Math.abs(across - width * 1.52), 0, width)))
    }
    return {
      color: 0.77 + hammer * 0.20 - oxide * 0.15 - pits * 0.10 - scratch * 0.24 + lip * 0.19,
      height: 0.48 + (hammer - 0.5) * 0.38 - pits * 0.19 - scratch * 0.30 + lip * 0.075,
      roughness: 0.59 + oxide * 0.32 + hammer * 0.10 - lip * 0.25,
      patina: oxide,
    }
  })

  const cloth = surface(0.56, (u, v) => {
    const dye = noise(u, v, 6, 6, 15)
    const fibers = noise(u, v, 90, 22, 13)
    const weave = Math.cos(u * 2 * Math.PI * 48) * Math.cos(v * 2 * Math.PI * 47)
    const stains = smoothstep(dye * 0.76 + noise(u, v, 17, 15, 12) * 0.24, 0.56, 0.92)
    return {
      color: 0.88 + dye * 0.10 + (fibers - 0.5) * 0.12 + weave * 0.04 - stains * 0.23,
      height: 0.30 + 0.20 * dye + 0.29 * fibers + 0.13 * weave,
      roughness: 0.88 + dye * 0.12,
      patina: stains * 0.62,
    }
  })

  const leather = surface(0.58, (u, v) => {
    const worn = noise(u, v, 7, 5, 17)
    const pebble = noise(u, v, 32, 39, 18)
    const grain = noise(u, v, 77, 69, 19)
    return {
      color: 0.82 + worn * 0.18 + (pebble - 0.5) * 0.17 + (grain - 0.5) * 0.07,
      height: 0.32 + pebble * 0.26 + grain * 0.22,
      roughness: 0.73 + worn * 0.20 + pebble * 0.06,
      patina: (1 - worn) * 0.36,
    }
  }, [0.88, 0.84, 0.79])

  const hide = surface(0.73, (u, v) => {
    const mottling = noise(u, v, 8, 7, 21)
    const grain = noise(u, v, 34, 26, 22)
    const pores = smoothstep(noise(u, v, 79, 68, 23), 0.51, 0.94)
    return {
      color: 0.83 + mottling * 0.20 + (grain - 0.5) * 0.14 - pores * 0.09,
      height: 0.43 + grain * 0.26 - pores * 0.17,
      roughness: 0.74 + mottling * 0.15 + grain * 0.10,
      patina: (1 - mottling) * 0.43,
    }
  }, [0.86, 0.83, 0.77])
  return { metal, cloth, leather, hide }
}
