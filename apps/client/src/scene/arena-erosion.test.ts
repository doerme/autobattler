import assert from 'node:assert/strict'
import test from 'node:test'
import { Mesh, Raycaster, Vector3 } from 'three'
import { bakeArenaErosion, riverCenter, riverHalfWidth, terrainGrid } from './arena-erosion.ts'
import { arenaGroundHeight, createArenaTerrain } from './arena-terrain.ts'

const { width, depth, spacing, centerZ } = terrainGrid
const columns = width / spacing + 1
const rows = depth / spacing + 1

test('creek runoff deterministically scours the banks and leaves sediment downstream', () => {
  const { elevationChange, settledSediment } = bakeArenaErosion('grassland')
  const secondBake = bakeArenaErosion('grassland')
  assert.ok(settledSediment)
  assert.deepEqual(elevationChange, secondBake.elevationChange)
  assert.deepEqual(settledSediment, secondBake.settledSediment)

  let bankScoured = false
  let exposedDeposit = false
  let bedRaised = false
  for (let i = 0; i < elevationChange.length; i += 1) {
    const x = (i % columns) * spacing - width / 2
    const z = Math.floor(i / columns) * spacing - depth / 2 + centerZ
    const fromCreek = Math.abs(z - riverCenter(x))
    const change = elevationChange[i]
    if (fromCreek >= 3.6) assert.equal(change, 0)
    if (Math.abs(x) > 13) continue
    if (fromCreek > 1.5 && change < -0.08) bankScoured = true
    if (fromCreek > riverHalfWidth && change > 0.012) exposedDeposit = true
    if (fromCreek < 0.65 && change > 0.05 && settledSediment[i] > 0.05) bedRaised = true
  }
  assert.ok(bankScoured && exposedDeposit && bedRaised)
})

test('sand transport conserves volume, moves sand downwind and reduces slopes above repose', () => {
  const { heightAt, elevationChange } = bakeArenaErosion('desert')
  assert.deepEqual(elevationChange, bakeArenaErosion('desert').elevationChange)
  let volume = 0
  let downwindMoment = 0
  let originalExcess = 0
  let relaxedExcess = 0
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const x = column * spacing - width / 2
      const z = row * spacing - depth / 2 + centerZ
      const i = row * columns + column
      const change = elevationChange[i]
      volume += change * spacing ** 2
      downwindMoment += change * (0.30 * x + 0.70 * z) * spacing ** 2
      if (column === columns - 1 || row === rows - 1) continue
      const drop = heightAt(x, z) - heightAt(x, z + spacing)
      const originalDrop = drop - change + elevationChange[i + columns]
      originalExcess += Math.max(0, Math.abs(originalDrop) - 0.56 * spacing)
      relaxedExcess += Math.max(0, Math.abs(drop) - 0.56 * spacing)
    }
  }
  assert.ok(Math.abs(volume) < 0.001)
  assert.ok(downwindMoment > 1)
  assert.ok(relaxedExcess < originalExcess * 0.8)
})

test('the water plane overlaps both banks along its entire length', () => {
  const river = createArenaTerrain('grassland').group.getObjectByName('Meadow stream')
  assert.ok(river instanceof Mesh)
  const positions = river.geometry.getAttribute('position')
  for (let column = 0; column < columns; column += 1) {
    for (const i of [column, positions.count - columns + column]) {
      const x = positions.getX(i)
      const z = positions.getZ(i)
      assert.ok(arenaGroundHeight('grassland', x, z) > river.position.y + 0.01)
      if (column === columns - 1) continue
      const midX = (x + positions.getX(i + 1)) / 2
      const midZ = (z + positions.getZ(i + 1)) / 2
      assert.ok(arenaGroundHeight('grassland', midX, midZ) > river.position.y + 0.01)
    }
    const x = positions.getX(column)
    assert.ok(arenaGroundHeight('grassland', x, riverCenter(x)) < river.position.y - 0.1)
  }
})

test('the ground sampler matches the mesh under props and keeps the deck and hero centers on grade', () => {
  for (const [id, grade] of [['grassland', -0.12], ['desert', -0.40], ['machine-city', -0.77]] as const) {
    const terrain = createArenaTerrain(id).group.getObjectByName('Arena terrain')
    assert.ok(terrain instanceof Mesh)
    const ray = new Raycaster(new Vector3(), new Vector3(0, -1, 0))
    const centers = [[-7.15, 5.38], [7.15, -5.64]]
    const flat = [[0, 0], [-8.68, 3.84], [8.68, -3.84], ...centers]
    const samples = [...flat, [-5.27, -6.69], [12.14, -8.74], [10.27, 8.29]]
    if (id !== 'machine-city') {
      const positions = terrain.geometry.getAttribute('position')
      const erosion = terrain.geometry.getAttribute('elevationChange')
      for (const [x, z] of centers) {
        for (let i = 0; i < positions.count; i += 1) {
          if (Math.hypot(x - positions.getX(i), z - positions.getZ(i)) <= 1.25 + spacing * Math.SQRT2) {
            assert.equal(erosion.getX(i), 0)
          }
        }
        samples.push([x + 1.25, z], [x, z - 1.25])
      }
    }
    for (const [x, z] of flat) assert.ok(Math.abs(arenaGroundHeight(id, x, z) - grade) < 1e-7)
    for (const [x, z] of samples) {
      ray.ray.origin.set(x, 5, z)
      const [hit] = ray.intersectObject(terrain)
      assert.ok(hit && Math.abs(hit.point.y - arenaGroundHeight(id, x, z)) < 1e-6)
    }
  }
})
