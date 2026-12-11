import {
  Box3, BufferGeometry, CatmullRomCurve3, Color, CylinderGeometry, Euler, ExtrudeGeometry,
  Float32BufferAttribute, Group, LatheGeometry, LineCurve3, MathUtils, Matrix4, Mesh, OctahedronGeometry,
  Quaternion, Shape, SphereGeometry, TorusGeometry, Uint16BufferAttribute, Vector2, Vector3,
} from 'three'
import type { Material } from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'

export type Point = readonly [number, number, number]
type Profile = readonly (readonly [number, number])[]
export type Finish = 'matte' | 'cloth' | 'hide' | 'metal' | 'trim' | 'glow'
export type JointRole = 'head' | 'jaw' | 'arm' | 'leg' | 'tail' | 'wing' | 'wheel' | 'crest' | 'orbit' | 'blade'
export type Motion = 'stride' | 'prowl' | 'slither' | 'hover' | 'fly' | 'roll' | 'stalk' | 'bound' | 'plant'

export interface Blueprint {
  height: number
  span?: number
  lift?: number
  motion: Motion
  build: (sculpt: Sculpt) => void
}

export interface JointSpec {
  role: JointRole
  side: number
}

interface Part {
  parent: Group
  geometry: BufferGeometry
  color: number
  finish: Finish
}

const origin: Point = [0, 0, 0]
const unitScale: Point = [1, 1, 1]
const spheres = new Map<number, BufferGeometry>()

function radialSegments(radius: number): number {
  if (radius >= 0.28) return 32
  if (radius >= 0.105) return 24
  if (radius >= 0.042) return 16
  return 12
}

function scaleUV(geometry: BufferGeometry, width: number, height: number, start = 0,
  end = geometry.getAttribute('uv').count): void {
  const uv = geometry.getAttribute('uv')
  for (let i = start; i < end; i += 1) uv.setXY(i, uv.getX(i) * width, uv.getY(i) * height)
}

function curvedTube(points: readonly Point[], radius: number | readonly number[]): BufferGeometry {
  const values = typeof radius === 'number' ? [radius, radius] : radius
  const radii = values.length === 1 ? [values[0], values[0]] : values
  const largest = Math.max(...radii)
  const sides = radialSegments(largest)
  const ringSize = sides + 1
  const circumference = 2 * Math.PI * largest
  const anchors = points.map(point => new Vector3(...point))
  const straight = anchors.length === 2
  const path = straight ? new LineCurve3(anchors[0], anchors[1]) : new CatmullRomCurve3(anchors)
  const length = path.getLength()
  const steps = straight ? radii.length - 1 : Math.max(4, Math.min(52, Math.max(
    Math.ceil(length * 13), (points.length - 1) * 3,
  )))
  const frames = path.computeFrenetFrames(steps, false)
  const vertices: number[] = []
  const indices: number[] = []
  const uvs: number[] = []
  const center = new Vector3()
  const radial = new Vector3()

  for (let row = 0; row <= steps; row += 1) {
    const t = row / steps
    const u = straight ? t : path.getUtoTmapping(t, t * length)
    path.getPoint(u, center)
    const at = (radii.length === anchors.length ? u : t) * (radii.length - 1)
    const from = Math.min(Math.floor(at), radii.length - 2)
    const r = Math.max(0.001, radii[from] + (radii[from + 1] - radii[from]) * (at - from))
    for (let side = 0; side <= sides; side += 1) {
      const angle = (side % sides) * (2 * Math.PI / sides)
      radial.copy(center)
        .addScaledVector(frames.normals[row], Math.cos(angle) * r)
        .addScaledVector(frames.binormals[row], Math.sin(angle) * r)
      vertices.push(radial.x, radial.y, radial.z)
      uvs.push(side / sides * circumference, t * length)
      if (row === 0 || side === sides) continue
      const previous = (row - 1) * ringSize + side
      const current = row * ringSize + side
      indices.push(previous, previous + 1, current, previous + 1, current + 1, current)
    }
  }

  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(vertices, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  // The duplicated UV seam still belongs to one continuous cylindrical surface.
  const surfaceNormals = geometry.getAttribute('normal')
  const seam = new Vector3()
  for (let row = 0; row <= steps; row += 1) {
    const first = row * ringSize
    const last = first + sides
    seam.fromBufferAttribute(surfaceNormals, first).add(radial.fromBufferAttribute(surfaceNormals, last)).normalize()
    surfaceNormals.setXYZ(first, seam.x, seam.y, seam.z)
    surfaceNormals.setXYZ(last, seam.x, seam.y, seam.z)
  }
  // Duplicate the end rings to keep the caps flat where they meet a smooth tube.
  const normals = Array.from(surfaceNormals.array)
  for (const end of [0, steps]) {
    const capStart = vertices.length / 3
    path.getPointAt(end / steps, center)
    const normal = frames.tangents[end].clone().multiplyScalar(end === 0 ? -1 : 1)
    const start = end * ringSize * 3
    const ring = vertices.slice(start, start + sides * 3)
    vertices.push(...ring, center.x, center.y, center.z)
    const radius = end === 0 ? radii[0] : radii[radii.length - 1]
    for (let side = 0; side <= sides; side += 1) normals.push(normal.x, normal.y, normal.z)
    for (let side = 0; side < sides; side += 1) {
      const angle = side / sides * 2 * Math.PI
      uvs.push(Math.cos(angle) * radius, Math.sin(angle) * radius)
      const current = capStart + side
      const next = capStart + (side + 1) % sides
      if (end === 0) indices.push(capStart + sides, next, current)
      else indices.push(capStart + sides, current, next)
    }
    uvs.push(0, 0)
  }
  geometry.setAttribute('normal', new Float32BufferAttribute(normals, 3))
  geometry.setAttribute('position', new Float32BufferAttribute(vertices, 3))
  geometry.setAttribute('uv', new Float32BufferAttribute(uvs, 2))
  geometry.setIndex(indices)
  return geometry
}

function ribbonGeometry(rows: readonly (readonly Point[])[], thickness: number): BufferGeometry {
  const width = rows[0]?.length ?? 0
  const height = rows.length
  if (width < 2 || height < 2 || rows.some(row => row.length !== width) || !Number.isFinite(thickness) || thickness <= 0) {
    throw new Error('A model ribbon needs a rectangular grid and positive thickness')
  }
  const count = width * height
  const grid = new Float32BufferAttribute(rows.flat(2), 3)
  const uv: number[] = []
  const distance = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
  const middle = Math.floor(width / 2)
  let v = 0
  for (let y = 0; y < height; y += 1) {
    if (y) v += distance(rows[y][middle], rows[y - 1][middle])
    const first = uv.length
    let u = 0
    for (let x = 0; x < width; x += 1) {
      if (x) u += distance(rows[y][x], rows[y][x - 1])
      uv.push(u, v)
    }
    for (let i = first; i < uv.length; i += 2) uv[i] -= u * 0.5
  }
  const uvs = [...uv, ...uv]
  const front: number[] = []
  for (let y = 1; y < height; y += 1) {
    for (let x = 1; x < width; x += 1) {
      const corner = (y - 1) * width + x - 1
      front.push(corner, corner + width, corner + 1, corner + 1, corner + width, corner + width + 1)
    }
  }

  const geometry = new BufferGeometry().setIndex(front).setAttribute('position', grid)
  geometry.computeVertexNormals()
  const normals = geometry.getAttribute('normal')
  const vertices: number[] = []
  for (const offset of [thickness / 2, -thickness / 2]) {
    for (let i = 0; i < count; i += 1) {
      vertices.push(grid.getX(i) + normals.getX(i) * offset,
        grid.getY(i) + normals.getY(i) * offset, grid.getZ(i) + normals.getZ(i) * offset)
    }
  }

  const indices = [...front]
  for (let i = 0; i < front.length; i += 3) indices.push(front[i] + count, front[i + 2] + count, front[i + 1] + count)
  const lastRow = (height - 1) * width
  const edge: number[] = []
  for (let x = width - 1; x > 0; x -= 1) edge.push(x)
  for (let y = 0; y < height - 1; y += 1) edge.push(y * width)
  for (let x = 0; x < width - 1; x += 1) edge.push(lastRow + x)
  for (let y = height - 1; y > 0; y -= 1) edge.push(y * width + width - 1)
  for (let i = 0; i < edge.length; i += 1) {
    const a = edge[i]
    const b = edge[(i + 1) % edge.length]
    const start = vertices.length / 3
    // Each rim face has its own vertices to preserve the edge of the material.
    for (const point of [a, a + count, b, b + count]) {
      vertices.push(vertices[point * 3], vertices[point * 3 + 1], vertices[point * 3 + 2])
    }
    const length = distance(rows[Math.floor(a / width)][a % width], rows[Math.floor(b / width)][b % width])
    uvs.push(0, 0, 0, thickness, length, 0, length, thickness)
    indices.push(start, start + 1, start + 2, start + 2, start + 1, start + 3)
  }

  geometry.setIndex(indices).setAttribute('position', new Float32BufferAttribute(vertices, 3))
  geometry.setAttribute('uv', new Float32BufferAttribute(uvs, 2))
  geometry.deleteAttribute('normal')
  geometry.computeVertexNormals()
  return geometry
}

export class Sculpt {
  readonly root = new Group()
  private readonly anchors = new Set([this.root])
  private readonly parts: Part[] = []
  private readonly position = new Vector3()
  private readonly rotation = new Quaternion()
  private readonly angles = new Euler()
  private readonly scale = new Vector3()
  private readonly transform = new Matrix4()

  group(parent: Group, position: Point = origin, rotation: Point = origin): Group {
    const group = new Group()
    group.position.set(...position)
    group.rotation.set(...rotation)
    parent.add(group)
    return group
  }

  joint(parent: Group, role: JointRole, position: Point, side = 0, rotation: Point = origin): Group {
    const joint = this.group(parent, position, rotation)
    joint.userData.joint = { role, side } satisfies JointSpec
    this.anchors.add(joint)
    return joint
  }

  socket(parent: Group, name: string, position: Point): void {
    const group = this.group(parent, position)
    group.name = name
    this.anchors.add(group)
  }

  ellipsoid(parent: Group, color: number, position: Point, radii: Point, rotation?: Point, finish?: Finish): void {
    const segments = radialSegments(Math.max(...radii))
    let sphere = spheres.get(segments)
    if (!sphere) {
      sphere = new SphereGeometry(1, segments, Math.round(segments * 0.66))
      spheres.set(segments, sphere)
    }
    const shape = sphere.clone()
    const equator = (radii[0] + radii[2]) * 0.5
    scaleUV(shape, 2 * Math.PI * equator, Math.PI * (radii[1] + equator) * 0.5)
    this.add(parent, shape, color, position, rotation, radii, finish)
  }

  bevel(parent: Group, color: number, position: Point, size: Point, rotation?: Point, finish?: Finish): void {
    const shortest = Math.min(...size)
    const segments = shortest >= 0.15 ? 2 : 1
    const forged = finish === 'metal' || finish === 'trim'
    const radius = forged ? Math.min(shortest * 0.19, 0.053) : Math.min(shortest * 0.28, 0.078)
    const shape = new RoundedBoxGeometry(...size, segments, radius)
    const [x, y, z] = size
    const faces = [[z, y], [z, y], [x, z], [x, z], [x, y], [x, y]]
    for (const [side, { start, count }] of shape.groups.entries()) {
      const [width, height] = faces[side]
      scaleUV(shape, width, height, start, start + count)
    }
    this.add(parent, shape, color, position, rotation, unitScale, finish, forged)
  }

  tube(parent: Group, color: number, points: readonly Point[], radius: number | readonly number[], finish?: Finish): void {
    this.add(parent, curvedTube(points, radius), color, origin, origin, unitScale, finish)
  }

  ribbon(parent: Group, color: number, rows: readonly (readonly Point[])[], finish?: Finish, thickness = 0.02): void {
    this.add(parent, ribbonGeometry(rows, thickness), color, origin, origin, unitScale, finish)
  }

  lathe(parent: Group, color: number, position: Point, profile: Profile, rotation?: Point, finish?: Finish): void {
    const radius = Math.max(...profile.map(([r]) => r))
    const points = profile.map(([r, y]) => new Vector2(r, y))
    const lengths = [0]
    for (let i = 1; i < points.length; i += 1) lengths.push(lengths[i - 1] + points[i].distanceTo(points[i - 1]))
    const shape = new LatheGeometry(points, radialSegments(radius))
    const uv = shape.getAttribute('uv')
    for (let i = 0; i < uv.count; i += 1) uv.setXY(i, uv.getX(i) * 2 * Math.PI * radius, lengths[i % points.length])
    this.add(parent, shape, color, position, rotation, unitScale, finish)
  }

  disc(parent: Group, color: number, position: Point, dimensions: Point, rotation?: Point, finish?: Finish): void {
    const [top, bottom, height] = dimensions
    const radius = Math.max(top, bottom)
    const segments = radialSegments(radius)
    const shape = new CylinderGeometry(top, bottom, height, segments)
    const uv = shape.getAttribute('uv')
    const sideEnd = (segments + 1) * 2
    scaleUV(shape, 2 * Math.PI * radius, Math.hypot(top - bottom, height), 0, sideEnd)
    const capSize = segments * 2 + 1
    const bottomStart = top > 0 ? sideEnd + capSize : sideEnd
    scaleUV(shape, 2 * top, 2 * top, sideEnd, bottomStart)
    scaleUV(shape, 2 * bottom, 2 * bottom, bottomStart, uv.count)
    this.add(parent, shape, color, position, rotation, unitScale, finish)
  }

  torus(parent: Group, color: number, position: Point, radius: number, tube: number, rotation?: Point, finish?: Finish): void {
    const shape = new TorusGeometry(radius, tube, tube >= 0.045 ? 12 : 8, radialSegments(radius) + 8)
    scaleUV(shape, 2 * Math.PI * radius, 2 * Math.PI * tube)
    this.add(parent, shape, color, position, rotation, unitScale, finish)
  }

  facet(parent: Group, color: number, position: Point, radii: Point, rotation?: Point, finish?: Finish): void {
    const shape = new OctahedronGeometry(1)
    scaleUV(shape, Math.PI * (radii[0] + radii[2]), Math.PI * radii[1])
    this.add(parent, shape, color, position, rotation, radii, finish)
  }

  relief(parent: Group, color: number, outline: Profile, depth: number, position: Point, rotation?: Point, finish?: Finish): void {
    const shape = new Shape(outline.map(([x, y]) => new Vector2(x, y)))
    const forged = finish === 'metal' || finish === 'trim'
    const edge = Math.min(depth * (forged ? 0.29 : 0.38), 0.022)
    const geometry = new ExtrudeGeometry(shape, {
      depth, bevelThickness: edge, bevelSize: edge, bevelSegments: forged ? 2 : 3,
    }).translate(0, 0, -depth / 2)
    this.add(parent, geometry, color, position, rotation, unitScale, finish)
  }

  bake(materials: Partial<Record<Finish, Material>>): Group {
    this.root.updateMatrixWorld(true)
    const batches = new Map<Group, Map<Finish, BufferGeometry[]>>()
    const bounds = new Box3()
    const transformed = new Box3()
    for (const { geometry, parent } of this.parts) {
      geometry.computeBoundingBox()
      bounds.union(transformed.copy(geometry.boundingBox!).applyMatrix4(parent.matrixWorld))
    }
    const height = Math.max(bounds.max.y - bounds.min.y, 0.001)
    const tint = new Color()
    for (const part of this.parts) {
      // Keep the moving joints and bake the decorative groups into their nearest joint.
      let anchor = part.parent
      while (!this.anchors.has(anchor)) anchor = anchor.parent as Group

      const geometry = part.geometry
      const material = materials[part.finish]
      if (material && 'map' in material && material.map) {
        const uv = geometry.getAttribute('uv')
        const { x, y, z } = transformed.copy(geometry.boundingBox!).applyMatrix4(part.parent.matrixWorld).getCenter(this.position)
        // Move adjacent pieces to different portions of the tile while keeping their UVs fixed to the model.
        const u = x * 0.73 + y * 0.29 - z * 0.53
        const v = z * 0.87 - x * 0.34 + y * 0.59
        for (let i = 0; i < uv.count; i += 1) uv.setXY(i, uv.getX(i) + u, uv.getY(i) + v)
      } else {
        geometry.deleteAttribute('uv')
      }
      if (anchor !== part.parent) {
        this.transform.copy(anchor.matrixWorld).invert().multiply(part.parent.matrixWorld)
        geometry.applyMatrix4(this.transform)
      }
      const position = geometry.getAttribute('position')
      const normal = geometry.getAttribute('normal')
      const edgeWear = geometry.getAttribute('edgeWear')
      const colors = new Uint16BufferAttribute(position.count * 3, 3, true)
      const matrix = anchor.matrixWorld.elements
      tint.setHex(part.color)
      for (let i = 0; i < position.count; i += 1) {
        const x = position.getX(i)
        const y = position.getY(i)
        const z = position.getZ(i)
        const elevation = MathUtils.clamp((matrix[1] * x + matrix[5] * y + matrix[9] * z + matrix[13] - bounds.min.y) / height, 0, 1)
        const up = matrix[1] * normal.getX(i) + matrix[5] * normal.getY(i) + matrix[9] * normal.getZ(i)
        const edge = edgeWear?.getX(i) ?? 0
        const shade = part.finish === 'glow' ? 0.94 + up * 0.05 : 0.72 + elevation * 0.32 + up * 0.14 + edge
        colors.setXYZ(i, Math.min(1, tint.r * shade), Math.min(1, tint.g * shade), Math.min(1, tint.b * shade))
      }
      geometry.setAttribute('color', colors)
      geometry.deleteAttribute('edgeWear')

      let finishes = batches.get(anchor)
      if (!finishes) batches.set(anchor, finishes = new Map())
      let geometries = finishes.get(part.finish)
      if (!geometries) finishes.set(part.finish, geometries = [])
      geometries.push(geometry)
    }
    for (const [anchor, finishes] of batches) {
      for (const [finish, geometries] of finishes) {
        const geometry = mergeGeometries(geometries)
        if (!geometry) throw new Error(`Cannot merge model geometry for ${finish}`)
        const material = materials[finish]
        if (!material) throw new Error(`Cannot find a material for ${finish}`)
        geometry.computeBoundingBox()
        anchor.add(new Mesh(geometry, material))
      }
    }
    this.parts.length = 0
    const staticGroups: Group[] = []
    this.root.traverse(object => {
      if (object instanceof Group && !this.anchors.has(object)) staticGroups.push(object)
    })
    for (const group of staticGroups.reverse()) if (!group.children.length) group.removeFromParent()
    return this.root
  }

  private add(
    parent: Group, geometry: BufferGeometry, color: number, position: Point,
    rotation: Point = origin, scale: Point = unitScale, finish: Finish = 'matte', wornEdges = false,
  ): void {
    if (finish === 'glow') geometry.deleteAttribute('uv')
    const indexed = geometry.index ? geometry : mergeVertices(geometry)
    if (wornEdges) {
      const normals = indexed.getAttribute('normal')
      const wear = new Float32BufferAttribute(normals.count, 1)
      for (let i = 0; i < normals.count; i += 1) {
        const corner = 1 - Math.max(Math.abs(normals.getX(i)), Math.abs(normals.getY(i)), Math.abs(normals.getZ(i)))
        wear.setX(i, corner * 0.52)
      }
      indexed.setAttribute('edgeWear', wear)
    }
    this.rotation.setFromEuler(this.angles.set(...rotation))
    this.transform.compose(this.position.set(...position), this.rotation, this.scale.set(...scale))
    indexed.applyMatrix4(this.transform)
    this.parts.push({ parent, geometry: indexed, color, finish })
  }
}
