import {
  BufferAttribute, Color, Group, Mesh, MeshStandardMaterial, PlaneGeometry,
} from 'three'
import type { ArenaId } from '@autobattler/protocol'
import { bakeArenaErosion, riverCenter, riverHalfWidth, riverLevel, terrainGrid } from './arena-erosion.ts'

type NaturalArena = Exclude<ArenaId, 'machine-city'>
const streetLevel = -0.77
const terrainBakes: Partial<Record<NaturalArena, ReturnType<typeof bakeArenaErosion>>> = {}

function terrainBake(id: NaturalArena) {
  return terrainBakes[id] ??= bakeArenaErosion(id)
}

export function arenaGroundHeight(id: ArenaId, x: number, z: number): number {
  return id === 'machine-city' ? streetLevel : terrainBake(id).heightAt(x, z)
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

function groundMaterial(color: number, declarations: string, shading: string, erosion?: NaturalArena): MeshStandardMaterial {
  const material = new MeshStandardMaterial({ color, roughness: 0.92 })
  material.onBeforeCompile = shader => {
    const erosionVarying = erosion ? 'varying float groundElevationChange;' : ''
    const sedimentVarying = erosion === 'grassland' ? 'varying float groundSediment;' : ''
    shader.vertexShader = `
      varying vec2 groundPoint;
      ${erosionVarying}
      ${sedimentVarying}
      ${erosion ? 'attribute float elevationChange;' : ''}
      ${sedimentVarying ? 'attribute float settledSediment;' : ''}
      ${shader.vertexShader}
    `.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      groundPoint = position.xz;
      ${erosion ? 'groundElevationChange = elevationChange;' : ''}
      ${sedimentVarying ? 'groundSediment = settledSediment;' : ''}
    `)
    shader.fragmentShader = `${fieldNoise}\n${erosionVarying}\n${sedimentVarying}\n${declarations}\n${shader.fragmentShader}`.replace('#include <color_fragment>', `
      #include <color_fragment>
      ${shading}
    `)
  }
  material.customProgramCacheKey = () => `${erosion ?? ''}${declarations}${shading}`
  return material
}

export function grassMaterial(trimmed: boolean): MeshStandardMaterial {
  return makeGrassMaterial(trimmed, false)
}

function makeGrassMaterial(trimmed: boolean, eroded: boolean): MeshStandardMaterial {
  const material = groundMaterial(0x64864a, 'uniform float trimmed;', /* glsl */ `
    vec2 p = groundPoint;
    float tuft = fieldNoise(p * vec2(19.0, 8.0));
    float growth = fieldNoise(p * 0.47) * 0.66 + fieldNoise(p * 1.73) * 0.34;
    float fine = fieldNoise(p * vec2(48.0, 36.0));
    float bend = 0.22 * sin(p.x * 0.54) + 0.13 * sin(p.x * 1.3);
    float footpath = 1.0 - smoothstep(0.10, 0.81, abs(abs(p.y + bend) - 2.14));
    vec3 grass = mix(vec3(0.51, 0.70, 0.72), vec3(1.37, 1.22, 0.83), growth);
    grass *= mix(0.82, 1.13, tuft) + (fine - 0.5) * 0.18;
    ${eroded ? /* glsl */ `
      float cut = smoothstep(0.022, 0.17, -groundElevationChange * mix(0.72, 1.33, tuft));
      float silt = smoothstep(0.008, 0.078, groundSediment * mix(0.62, 1.38, tuft));
      vec3 exposedSoil = mix(vec3(0.91, 0.40, 0.32), vec3(1.49, 0.71, 0.49), tuft);
      vec3 settledSilt = mix(vec3(1.53, 0.83, 0.58), vec3(2.04, 1.11, 0.72), fine);
      grass = mix(mix(grass, exposedSoil, cut * 0.86), settledSilt, silt * 0.80);
    ` : ''}
    vec3 worn = vec3(1.37, 1.05, 0.69) * mix(0.79, 1.21, tuft);
    diffuseColor.rgb *= mix(grass, worn, footpath * trimmed * 0.60);
  `, eroded ? 'grassland' : undefined)
  const compile = material.onBeforeCompile
  material.onBeforeCompile = (shader, renderer) => {
    compile(shader, renderer)
    shader.uniforms.trimmed = { value: Number(trimmed) }
  }
  return material
}

function sandMaterial(time: { value: number }): MeshStandardMaterial {
  const material = groundMaterial(0xc08b57, 'uniform float sandTime;', /* glsl */ `
    vec2 p = groundPoint;
    float drift = fieldNoise(p * 0.35) * 0.72 + fieldNoise(p * 1.56) * 0.28;
    float wind = p.y + p.x * 0.37 + 0.32 * sin(p.x * 0.91 - p.y * 0.33);
    float ripple = sin(wind * 36.0 + drift * 4.0) * 0.5 + 0.5;
    float detail = 1.0 - smoothstep(0.4, 2.5, fwidth(wind) * 36.0);
    float grain = fieldNoise(p * 53.0) - 0.5;
    float fresh = smoothstep(0.006, 0.19, groundElevationChange);
    float scoured = smoothstep(0.016, 0.23, -groundElevationChange);
    float crosswind = p.x - p.y * 0.43 + 0.12 * sin(wind * 1.9);
    float streak = fieldNoise(vec2(crosswind * 4.6, wind * 0.61 - sandTime));
    float airborne = smoothstep(0.54, 0.90, streak) * (0.04 + fresh * 0.16 + scoured * 0.06);
    vec3 sand = mix(vec3(0.78, 0.59, 0.56), vec3(1.32, 1.22, 1.02), drift)
      * (1.0 + (ripple - 0.5) * detail * 0.17 + grain * 0.17);
    sand *= mix(vec3(1.0), vec3(1.23, 1.18, 1.01), fresh) * mix(vec3(1.0), vec3(0.88, 0.71, 0.62), scoured);
    diffuseColor.rgb *= sand + vec3(1.04, 0.87, 0.63) * airborne;
  `, 'desert')
  const compile = material.onBeforeCompile
  material.onBeforeCompile = (shader, renderer) => {
    compile(shader, renderer)
    shader.uniforms.sandTime = time
  }
  return material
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

function createRiver(time: { value: number }) {
  const { width, spacing } = terrainGrid
  const geometry = new PlaneGeometry(width, riverHalfWidth * 2, width / spacing, 12).rotateX(-Math.PI / 2)
  const positions = geometry.getAttribute('position')
  for (let i = 0; i < positions.count; i += 1) {
    positions.setZ(i, positions.getZ(i) + riverCenter(positions.getX(i)))
  }

  const material = groundMaterial(0x498f8e, 'uniform float riverTime;\nvarying float riverSide;', /* glsl */ `
    vec2 p = groundPoint;
    float shore = smoothstep(0.34, 0.76, abs(riverSide));
    float ripple = sin(p.x * 4.3 - riverSide * 43.0 + riverTime + sin(p.x * 3.8) * 1.7);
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
    shader.vertexShader = `varying float riverSide;\n${shader.vertexShader}`.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      riverSide = 1.0 - 2.0 * uv.y;
    `)
    shader.uniforms.riverTime = time
  }
  const mesh = new Mesh(geometry, material)
  mesh.position.y = riverLevel
  mesh.name = 'Meadow stream'
  return mesh
}

export function createArenaTerrain(id: ArenaId) {
  const group = new Group()
  const erosion = id === 'machine-city' ? undefined : terrainBake(id)
  const { width, depth, spacing, centerZ } = terrainGrid
  const geometry = new PlaneGeometry(width, depth, width / spacing, depth / spacing)
    .rotateX(-Math.PI / 2).translate(0, 0, centerZ)
  const positions = geometry.getAttribute('position')
  for (let i = 0; i < positions.count; i += 1) {
    positions.setY(i, erosion?.heightAt(positions.getX(i), positions.getZ(i)) ?? streetLevel)
  }
  if (erosion) geometry.setAttribute('elevationChange', new BufferAttribute(erosion.elevationChange.slice(), 1))
  if (erosion?.settledSediment) geometry.setAttribute('settledSediment', new BufferAttribute(erosion.settledSediment.slice(), 1))
  geometry.computeVertexNormals()
  const time = { value: 0 }
  const material = id === 'grassland' ? makeGrassMaterial(false, true) : id === 'desert' ? sandMaterial(time) : streetMaterial()
  const floor = new Mesh(geometry, material)
  floor.name = 'Arena terrain'
  group.add(floor)

  if (id === 'grassland') group.add(createRiver(time))
  return {
    group,
    update(seconds: number, reduced: boolean) {
      if (erosion) time.value = reduced ? 0 : seconds * (id === 'grassland' ? 0.79 : 0.55)
    },
  }
}
