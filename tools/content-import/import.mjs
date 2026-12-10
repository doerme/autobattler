import assert from 'node:assert/strict'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'

const base = new URL('../../packages/content/', import.meta.url)
const source = JSON.parse(readFileSync(new URL('source/battlegrounds-48705-zhCN.json', base), 'utf8'))
const output = new URL('src/recruits.json', base)
const ids = new Set()
const byDbfId = new Set()
const byTier = Array(6).fill(0)
const visualsByRace = { BEAST: 'fox', MECHANICAL: 'robot' }
const supportedKeywords = new Map([['TAUNT', 'taunt'], ['DIVINE_SHIELD', 'shield']])

for (const row of source) {
  assert.equal(row.type, 'MINION', row.id)
  assert.equal(row.isBattlegroundsPoolMinion, true, row.id)
  assert.ok(typeof row.id === 'string' && !ids.has(row.id), `Invalid or repeated id ${row.id}`)
  assert.ok(Number.isInteger(row.dbfId) && !byDbfId.has(row.dbfId), `Invalid or repeated dbfId ${row.dbfId}`)
  assert.ok(Number.isInteger(row.techLevel) && row.techLevel >= 1 && row.techLevel <= 6, row.id)
  assert.ok(Number.isInteger(row.attack) && row.attack >= 0, row.id)
  assert.ok(Number.isInteger(row.health) && row.health > 0, row.id)
  ids.add(row.id)
  byDbfId.add(row.dbfId)
  byTier[row.techLevel - 1] += 1
}

const enabled = source.map(row => {
  const mechanics = row.mechanics ?? []
  const keywords = mechanics.flatMap(mechanic => supportedKeywords.has(mechanic) ? [supportedKeywords.get(mechanic)] : [])
  const sourceText = (row.text ?? '').replace(/<\/?b>/g, '').trim()
  const hasUnimplementedEffects = mechanics.some(mechanic => !supportedKeywords.has(mechanic)) ||
    (mechanics.length === 0 && sourceText.length > 0)
  const status = keywords.length > 0 ? '（其他效果尚未实装）' : '（效果尚未实装）'
  return {
    id: row.id,
    name: row.name,
    visual: visualsByRace[row.race] ?? 'knight',
    text: hasUnimplementedEffects ? `${sourceText}\n${status}` : sourceText,
    ...(keywords.length > 0 ? { keywords } : {}),
    sourceId: row.id, dbfId: row.dbfId,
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
