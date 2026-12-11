import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import test from 'node:test'
import { units } from '@autobattler/content'
import { Mesh, MeshBasicMaterial, MeshStandardMaterial, Raycaster, Vector3 } from 'three'
import { CharacterLibrary } from './characters.ts'
import { blueprints, unitBlueprint } from './models/index.ts'
import { Sculpt } from './sculpt.ts'

test('custom minion meshes are distinct and every minion fits the board', () => {
  assert.equal(new Set([...blueprints.values()].map(model => model.build)).size, blueprints.size)
  assert.equal(unitBlueprint('BG_CFM_315'), blueprints.get('CFM_315'))
  assert.equal(unitBlueprint('BGS_034'), blueprints.get('BGS_034'))
  assert.equal(unitBlueprint('unknown-unit'), undefined)
  const library = new CharacterLibrary()
  const silhouettes = new Map<string, string>()
  try {
    for (const unit of Object.values(units)) {
      const character = library.create(unit.id)
      assert.ok(character, unit.id)
      const { min, max } = character.bounds
      assert.ok([...min, ...max].every(Number.isFinite), `${unit.id} has invalid bounds`)
      assert.ok(max.y > min.y && max.x > min.x && max.z > min.z, `${unit.id} has empty bounds`)
      assert.ok(Math.max(max.x - min.x, max.z - min.z) <= 2.4 && max.y <= 2.5, `${unit.id} exceeds board size`)

      let triangles = 0
      // Use positions and transforms so recolored copies still compare equal.
      const shape = createHash('sha256')
      character.model.updateMatrixWorld(true)
      character.model.traverse(object => {
        if (!(object instanceof Mesh)) return
        const { index, attributes } = object.geometry
        assert.ok(attributes.position.array.every(Number.isFinite), `${unit.id} has invalid vertices`)
        assert.ok(attributes.normal.array.every(Number.isFinite), `${unit.id} has invalid normals`)
        if (object.material instanceof MeshStandardMaterial && object.material.map) {
          assert.equal(attributes.uv.count, attributes.position.count, `${unit.id} has missing texture coordinates`)
          assert.ok(attributes.uv.array.every(Number.isFinite), `${unit.id} has invalid texture coordinates`)
        }
        triangles += (index?.count ?? attributes.position.count) / 3
        shape.update(Buffer.from(attributes.position.array.buffer, attributes.position.array.byteOffset, attributes.position.array.byteLength))
        shape.update(JSON.stringify(object.matrixWorld.elements))
      })
      const signature = shape.digest('hex')
      assert.equal(silhouettes.get(signature), undefined, `${unit.id} shares its geometry with ${silhouettes.get(signature)}`)
      silhouettes.set(signature, unit.id)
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
  const normal = library.create('BG21_022')
  const golden = library.create('BG21_022')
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

test('curved garment and wing panels render both surfaces and their closed rim', () => {
  const sculpt = new Sculpt()
  sculpt.ribbon(sculpt.root, 0x76a7bc, [
    [[-1, 1, 0], [0, 1, 0.2], [1, 1, 0]],
    [[-1, 0, 0], [0, 0, 0.25], [1, 0, 0]],
    [[-1, -1, 0], [0, -1, 0.2], [1, -1, 0]],
  ], 'matte', 0.08)
  const material = new MeshBasicMaterial({ vertexColors: true })
  const root = sculpt.bake({ matte: material, metal: material, trim: material, glow: material })
  const mesh = root.children[0] as Mesh
  const ray = new Raycaster()
  try {
    for (const [origin, direction] of [
      [new Vector3(0, 0, 2), new Vector3(0, 0, -1)],
      [new Vector3(0, 0, -2), new Vector3(0, 0, 1)],
      [new Vector3(2, 0, 0), new Vector3(-1, 0, 0)],
    ]) {
      ray.set(origin, direction)
      const [hit] = ray.intersectObject(mesh)
      assert.ok(hit?.face && hit.face.normal.dot(direction) < 0)
    }
    const color = mesh.geometry.getAttribute('color')
    assert.equal(color.normalized, true)
    assert.ok(color.getZ(0) > color.getX(0))
  } finally {
    mesh.geometry.dispose()
    material.dispose()
  }
})
