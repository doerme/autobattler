import {
  Color, Group, MathUtils, Mesh, MeshStandardMaterial, PlaneGeometry,
} from 'three'
import type { ArenaId } from '@autobattler/protocol'

const riverLevel = -0.38

function riverCenter(x: number): number {
  return -8.9 + 1.25 * Math.sin(x * 0.25 + 0.8) + 0.42 * Math.sin(x * 0.62)
}

export function arenaGroundHeight(id: ArenaId, x: number, z: number): number {
  if (id === 'machine-city') return -0.77

  const distanceFromDeck = Math.hypot(Math.max(Math.abs(x) - 8.6, 0), Math.max(Math.abs(z) - 3.9, 0))
  const edge = MathUtils.smoothstep(distanceFromDeck, 0.3, 5.8)
  const aroundHeroes = Math.min(Math.hypot(x + 7.15, z - 5.38), Math.hypot(x - 7.15, z + 5.64))
  const relief = edge * MathUtils.smoothstep(aroundHeroes, 1.12, 2.4)
  if (id === 'desert') {
    const wind = 0.68 * z + 0.23 * x + Math.sin(0.30 * x) * 1.25
    const crest = 0.5 + Math.sin(wind) * 0.5
    const rise = 0.52 + 0.36 * Math.sin(0.29 * z - 0.17 * x)
    return -0.40 + relief * (0.21 * Math.sin(0.46 * x + 0.22 * z) + rise * crest ** 3 * 2.6)
  }

  const hills = 0.25 + 0.35 * Math.sin(z * 0.45 + x * 0.23) + 0.16 * Math.cos(x * 0.91 - z * 0.28)
  const bank = MathUtils.smoothstep(Math.abs(z - riverCenter(x)), 0.46, 1.98)
  return MathUtils.lerp(-0.90, -0.12 + relief * hills, bank)
}

const fieldNoise = /* glsl */ `
  varying vec2 groundPoint;

  float fieldHash(vec2 cell) {
    vec3 p = fract(vec3(cell.xyx) * 0.1031);
    p += dot(p, p.yzx + 31.32);
    return fract((p.x + p.y) * p.z);
  }

  float fieldNoise(vec2 p) {
    vec2 cell = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(fieldHash(cell), fieldHash(cell + vec2(1, 0)), f.x),
      mix(fieldHash(cell + vec2(0, 1)), fieldHash(cell + vec2(1, 1)), f.x), f.y);
  }
`

function groundMaterial(color: number, declarations: string, shading: string): MeshStandardMaterial {
  const material = new MeshStandardMaterial({ color, roughness: 0.92 })
  material.onBeforeCompile = shader => {
    shader.vertexShader = `varying vec2 groundPoint;\n${shader.vertexShader}`.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      groundPoint = position.xz;
    `)
    shader.fragmentShader = `${fieldNoise}\n${declarations}\n${shader.fragmentShader}`.replace('#include <color_fragment>', `
      #include <color_fragment>
      ${shading}
    `)
  }
  material.customProgramCacheKey = () => declarations + shading
  return material
}

export function grassMaterial(trimmed: boolean): MeshStandardMaterial {
  const material = groundMaterial(0x64864a, 'uniform float trimmed;', /* glsl */ `
    vec2 p = groundPoint;
    float tuft = fieldNoise(p * vec2(19.0, 8.0));
    float growth = fieldNoise(p * 0.47) * 0.66 + fieldNoise(p * 1.73) * 0.34;
    float fine = fieldNoise(p * vec2(48.0, 36.0));
    float bend = 0.22 * sin(p.x * 0.54) + 0.13 * sin(p.x * 1.3);
    float footpath = 1.0 - smoothstep(0.10, 0.81, abs(abs(p.y + bend) - 2.14));
    vec3 grass = mix(vec3(0.51, 0.70, 0.72), vec3(1.37, 1.22, 0.83), growth);
    grass *= mix(0.82, 1.13, tuft) + (fine - 0.5) * 0.18;
    vec3 worn = vec3(1.37, 1.05, 0.69) * mix(0.79, 1.21, tuft);
    diffuseColor.rgb *= mix(grass, worn, footpath * trimmed * 0.60);
  `)
  const compile = material.onBeforeCompile
  material.onBeforeCompile = (shader, renderer) => {
    compile(shader, renderer)
    shader.uniforms.trimmed = { value: Number(trimmed) }
  }
  return material
}

function sandMaterial(): MeshStandardMaterial {
  return groundMaterial(0xc08b57, '', /* glsl */ `
    vec2 p = groundPoint;
    float drift = fieldNoise(p * 0.35) * 0.72 + fieldNoise(p * 1.56) * 0.28;
    float wind = p.y + p.x * 0.37 + 0.32 * sin(p.x * 0.91 - p.y * 0.33);
    float ripple = sin(wind * 36.0 + drift * 4.0) * 0.5 + 0.5;
    float detail = 1.0 - smoothstep(0.4, 2.5, fwidth(wind) * 36.0);
    float grain = fieldNoise(p * 53.0) - 0.5;
    diffuseColor.rgb *= mix(vec3(0.78, 0.59, 0.56), vec3(1.32, 1.22, 1.02), drift)
      * (1.0 + (ripple - 0.5) * detail * 0.17 + grain * 0.17);
  `)
}

function streetMaterial(): MeshStandardMaterial {
  const material = groundMaterial(0x42505a, '', /* glsl */ `
    vec2 p = groundPoint;
    vec2 cell = p / vec2(2.32, 1.44);
    cell.x += mod(floor(cell.y), 2.0) * 0.5;
    vec2 edge = min(fract(cell), 1.0 - fract(cell));
    float joint = min(edge.x, edge.y);
    float panel = smoothstep(0.006, 0.025, joint);
    float bevel = 1.0 - smoothstep(0.017, 0.046, joint);
    float grain = fieldNoise(p * 18.0) * 0.12 + fieldNoise(p * 2.3) * 0.20;
    float wear = fieldHash(floor(cell)) * 0.31 + 0.74;
    float track = 1.0 - smoothstep(0.10, 0.55, abs(p.y - 5.6));
    diffuseColor.rgb *= mix(0.26, wear + grain + bevel * 0.21, panel) * (1.0 - track * 0.32);
  `)
  material.metalness = 0.26
  material.roughness = 0.79
  return material
}

function createRiver() {
  const geometry = new PlaneGeometry(72, 3.96, 144, 12).rotateX(-Math.PI / 2)
  const positions = geometry.getAttribute('position')
  for (let i = 0; i < positions.count; i += 1) {
    positions.setZ(i, positions.getZ(i) + riverCenter(positions.getX(i)))
  }

  const time = { value: 0 }
  const material = groundMaterial(0x498f8e, 'uniform float riverTime;', /* glsl */ `
    vec2 p = groundPoint;
    float center = -8.9 + 1.25 * sin(p.x * 0.25 + 0.8) + 0.42 * sin(p.x * 0.62);
    float shore = smoothstep(0.76, 1.70, abs(p.y - center));
    float ripple = sin(p.x * 4.3 - p.y * 19.0 + riverTime + sin(p.x * 3.8) * 1.7);
    float reedShadow = fieldNoise(vec2(p.x * 2.5, p.y * 4.0));
    float streak = smoothstep(0.65, 0.98, ripple) * smoothstep(0.49, 0.75, reedShadow);
    diffuseColor.rgb *= mix(vec3(0.76, 0.98, 1.16), vec3(1.47, 1.22, 0.67), shore)
      * (0.84 + ripple * 0.08 + streak * 0.54 + reedShadow * 0.18);
  `)
  material.roughness = 0.31
  material.metalness = 0.11
  material.emissive = new Color(0x183d3e)
  material.emissiveIntensity = 0.36
  const compile = material.onBeforeCompile
  material.onBeforeCompile = (shader, renderer) => {
    compile(shader, renderer)
    shader.uniforms.riverTime = time
  }
  const mesh = new Mesh(geometry, material)
  mesh.position.y = riverLevel
  mesh.name = 'Meadow stream'
  return { mesh, time }
}

export function createArenaTerrain(id: ArenaId) {
  const group = new Group()
  const geometry = new PlaneGeometry(72, 56, 144, 112).rotateX(-Math.PI / 2).translate(0, 0, -8)
  const positions = geometry.getAttribute('position')
  for (let i = 0; i < positions.count; i += 1) {
    positions.setY(i, arenaGroundHeight(id, positions.getX(i), positions.getZ(i)))
  }
  geometry.computeVertexNormals()
  const material = id === 'grassland' ? grassMaterial(false) : id === 'desert' ? sandMaterial() : streetMaterial()
  const floor = new Mesh(geometry, material)
  floor.name = 'Arena terrain'
  group.add(floor)

  const river = id === 'grassland' ? createRiver() : undefined
  if (river) group.add(river.mesh)
  return {
    group,
    update(seconds: number, reduced: boolean) {
      if (river) river.time.value = reduced ? 0 : seconds * 0.79
    },
  }
}
