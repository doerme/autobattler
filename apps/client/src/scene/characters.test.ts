import assert from 'node:assert/strict'
import test from 'node:test'
import { units } from '@autobattler/content'
import { Mesh } from 'three'
import { CharacterLibrary } from './characters.ts'
import { blueprints } from './models/index.ts'

test('each available minion has a detailed, fitted character mesh', () => {
  assert.deepEqual([...blueprints.keys()].sort(), Object.keys(units).sort())
  assert.equal(new Set([...blueprints.values()].map(model => model.build)).size, blueprints.size)
  const library = new CharacterLibrary()
  try {
    for (const unit of Object.values(units)) {
      const character = library.create(unit.id)
      assert.ok(character, unit.id)
      const { min, max } = character.bounds
      assert.ok([...min, ...max].every(Number.isFinite), `${unit.id} has invalid bounds`)
      assert.ok(max.y > min.y && max.x > min.x && max.z > min.z, `${unit.id} has empty bounds`)

      let triangles = 0
      character.model.traverse(object => {
        if (!(object instanceof Mesh)) return
        const { index, attributes } = object.geometry
        assert.ok(attributes.position.array.every(Number.isFinite), `${unit.id} has invalid vertices`)
        assert.ok(attributes.normal.array.every(Number.isFinite), `${unit.id} has invalid normals`)
        triangles += (index?.count ?? attributes.position.count) / 3
      })
      assert.ok(triangles >= 2_000, `${unit.id} has only ${triangles} triangles`)
      character.sample('attack', 0.44, 0)
      character.model.updateMatrixWorld(true)
      character.model.traverse(object => {
        assert.ok(object.matrixWorld.elements.every(Number.isFinite), `${unit.id} has an invalid attack pose`)
      })
      character.dispose()
    }
  } finally {
    library.dispose()
  }
})

test('normal and golden characters share meshes but have independent poses and finishes', () => {
  const library = new CharacterLibrary()
  const normal = library.create('BGS_006')
  const golden = library.create('BGS_006')
  assert.ok(normal && golden)
  const meshes = (character: typeof normal) => {
    const parts: Mesh[] = []
    character.model.traverse(object => { if (object instanceof Mesh) parts.push(object) })
    return parts
  }
  try {
    const normalParts = meshes(normal)
    const goldenParts = meshes(golden)
    const originalFinishes = normalParts.map(part => part.material)
    goldenParts.forEach((part, index) => assert.equal(part.geometry, normalParts[index].geometry))

    golden.setGolden(true)
    assert.ok(goldenParts.some((part, index) => part.material !== originalFinishes[index]))
    normalParts.forEach((part, index) => assert.equal(part.material, originalFinishes[index]))
    golden.setGolden(false)
    goldenParts.forEach((part, index) => assert.equal(part.material, originalFinishes[index]))

    normal.model.updateMatrixWorld(true)
    const before = normalParts.map(part => part.matrixWorld.clone())
    golden.sample('attack', 0.44, 0)
    golden.model.updateMatrixWorld(true)
    normal.model.updateMatrixWorld(true)
    assert.ok(goldenParts.some((part, index) => !part.matrixWorld.equals(before[index])))
    assert.ok(normalParts.every((part, index) => part.matrixWorld.equals(before[index])))
  } finally {
    normal.dispose()
    golden.dispose()
    library.dispose()
  }
})
