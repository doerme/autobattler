import assert from 'node:assert/strict'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'

const base = new URL('../../packages/content/', import.meta.url)
const source = JSON.parse(readFileSync(new URL('source/battlegrounds-48705-zhCN.json', base), 'utf8'))
const selection = JSON.parse(readFileSync(new URL('source/prototype-units.json', base), 'utf8'))
const output = new URL('src/recruits.json', base)
const byId = new Map()
const byDbfId = new Set()
const byTier = Array(6).fill(0)

for (const row of source) {
  assert.equal(row.type, 'MINION', row.id)
  assert.equal(row.isBattlegroundsPoolMinion, true, row.id)
  assert.ok(typeof row.id === 'string' && !byId.has(row.id), `Invalid or repeated id ${row.id}`)
  assert.ok(Number.isInteger(row.dbfId) && !byDbfId.has(row.dbfId), `Invalid or repeated dbfId ${row.dbfId}`)
  assert.ok(Number.isInteger(row.techLevel) && row.techLevel >= 1 && row.techLevel <= 6, row.id)
  assert.ok(Number.isInteger(row.attack) && row.attack >= 0, row.id)
  assert.ok(Number.isInteger(row.health) && row.health > 0, row.id)
  byId.set(row.id, row)
  byDbfId.add(row.dbfId)
  byTier[row.techLevel - 1] += 1
}

const ids = new Set()
const enabled = selection.map(({ sourceId, ...unit }) => {
  const row = byId.get(sourceId)
  assert.ok(row && row.techLevel <= 4, `Invalid prototype source ${sourceId}`)
  assert.ok(!ids.has(unit.id), `Repeated prototype id ${unit.id}`)
  assert.ok(['knight', 'fox', 'robot'].includes(unit.visual), `Unknown visual ${unit.visual}`)
  ids.add(unit.id)
  return {
    ...unit, sourceId, dbfId: row.dbfId,
    tier: row.techLevel, race: row.race ?? 'NONE', attack: row.attack, health: row.health,
  }
})
const serialized = `${JSON.stringify(enabled, null, 2)}\n`
if (process.argv.includes('--check')) {
  assert.equal(readFileSync(output, 'utf8').replaceAll('\r\n', '\n'), serialized, 'Run pnpm content:import')
} else {
  mkdirSync(new URL('src/', base), { recursive: true })
  writeFileSync(output, serialized)
}

const missingPremium = source.filter(row => row.battlegroundsPremiumDbfId && !byDbfId.has(row.battlegroundsPremiumDbfId)).length
console.log(`Validated ${source.length} rows (${byTier.join('/')} by tier). ${enabled.length} recruits enabled. ${missingPremium} premium references need separate definitions.`)
