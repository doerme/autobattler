import assert from 'node:assert/strict'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { adaptSporesEffect, keywordOverrides, recruitEffects } from '../../packages/content/source/effects-48705.mjs'

const base = new URL('../../packages/content/', import.meta.url)
const readJson = path => JSON.parse(readFileSync(new URL(path, base), 'utf8'))
const roster = readJson('source/battlegrounds-48705-zhCN.json')
const supplement = readJson('source/supplement-48705-zhCN.json')
const races = ['NONE', 'BEAST', 'MECHANICAL', 'DEMON', 'DRAGON', 'MURLOC']
const visualsByRace = { BEAST: 'fox', MECHANICAL: 'robot' }
const keywordByTag = new Map([
  ['TAUNT', 'taunt'], ['DIVINE_SHIELD', 'shield'], ['POISONOUS', 'poisonous'],
  ['REBORN', 'reborn'], ['WINDFURY', 'windfury'], ['CHARGE', 'charge'],
  ['MODULAR', 'magnetic'],
])
const keywordLabels = {
  taunt: '嘲讽', shield: '圣盾', poisonous: '剧毒', reborn: '复生', windfury: '风怒',
  megaWindfury: '超级风怒', charge: '冲锋', magnetic: '磁力',
}
const has = (object, key) => Object.hasOwn(object, key)
const oneOf = (...options) => (value, at) => {
  assert.ok(options.includes(value), `${at} must be one of ${options.join(', ')}. Got ${value}.`)
}
const integer = minimum => (value, at) => {
  assert.ok(Number.isSafeInteger(value) && value >= minimum, `${at} must be an integer ≥ ${minimum}. Got ${value}.`)
}
const optional = check => (value, at) => {
  if (value !== undefined) check(value, at)
}
const shape = fields => (value, at) => {
  assert.ok(value && typeof value === 'object' && !Array.isArray(value), `${at} must be an object`)
  for (const key of Object.keys(value)) assert.ok(has(fields, key), `Unexpected field ${at}.${key}`)
  for (const [key, check] of Object.entries(fields)) check(value[key], `${at}.${key}`)
}
const effectValue = (value, at) => {
  if (Array.isArray(value)) assert.equal(value.length, 2, `${at} must be [normal, golden]`)
  for (const entry of Array.isArray(value) ? value : [value]) integer(1)(entry, at)
}
const race = oneOf(...races)
const keyword = oneOf(...Object.keys(keywordLabels))
const trueFlag = optional(oneOf(true))
const optionalValue = optional(effectValue)

const ids = new Set()
const dbfIds = new Set()
function validateSourceId(row) {
  assert.match(row.id, /^[A-Za-z0-9_]+$/)
  assert.ok(!ids.has(row.id), `Duplicate card ID ${row.id}`)
  integer(1)(row.dbfId, `${row.id}.dbfId`)
  assert.ok(!dbfIds.has(row.dbfId), `Duplicate dbfId ${row.dbfId}`)
  assert.ok(typeof row.name === 'string' && row.name.trim(), `Missing zhCN name for ${row.id}`)
  assert.ok(row.text === undefined || typeof row.text === 'string', `Invalid zhCN text for ${row.id}`)
  ids.add(row.id)
  dbfIds.add(row.dbfId)
}

function validateMinion(row) {
  validateSourceId(row)
  assert.equal(row.type, 'MINION', row.id)
  integer(0)(row.attack, `${row.id}.attack`)
  integer(1)(row.health, `${row.id}.health`)
  optional(integer(0))(row.cost, `${row.id}.cost`)
  race(row.race ?? 'NONE', `${row.id}.race`)
}

const byTier = Array(6).fill(0)
for (const row of roster) {
  validateMinion(row)
  assert.equal(row.isBattlegroundsPoolMinion, true, row.id)
  oneOf(1, 2, 3, 4, 5, 6)(row.techLevel, `${row.id}.techLevel`)
  byTier[row.techLevel - 1] += 1
}
assert.deepEqual(byTier, [14, 17, 19, 16, 15, 11], 'Unexpected 48705 shop roster')

for (const row of [
  ...supplement.tokens, ...supplement.premiums, ...supplement.compatiblePremiums,
  ...Object.values(supplement.premiumTokens), ...Object.values(supplement.premiumBaseAliases),
]) {
  validateMinion(row)
}
const adaptSpores = supplement.adaptSpores
validateSourceId(adaptSpores)
assert.equal(adaptSpores.id, 'UNG_999t2')
assert.equal(adaptSpores.type, 'SPELL', adaptSpores.id)

const minionsById = new Map([...roster, ...supplement.tokens].map(row => [row.id, row]))
const tokenIds = new Set(supplement.tokens.map(row => row.id))
const referencedTokens = new Set()
const referencedPremiumTokens = new Set()
const poolMatches = {
  twoMana: unit => unit.manaCost === 2,
  legendary: unit => unit.legendary === true,
  deathrattle: unit => unit.effects?.deathrattle !== undefined,
  demons: unit => unit.race === 'DEMON',
}

function buffTarget(value, at) {
  if (typeof value === 'string') return oneOf('self', 'subject', 'adjacent', 'allAllies', 'randomAlly', 'taunts')(value, at)
  if (value && has(value, 'oneEach')) {
    return shape({ oneEach: (values, label) => {
      assert.ok(Array.isArray(values) && values.length && new Set(values).size === values.length, `${label} must contain distinct races`)
      for (const entry of values) race(entry, label)
    } })(value, at)
  }
  shape({ race, mode: oneOf('all', 'random', 'chosen'), others: trueFlag })(value, at)
}

const buffFields = {
  kind: oneOf('buff'), target: buffTarget, attack: optionalValue, health: optionalValue, keyword: optional(keyword),
  scale: optional(oneOf('friendlyDragons', 'pastPogos', 'damageTaken', 'sourceAttack')),
  repeats: optionalValue,
}
const buffWith = fields => {
  const check = shape({ ...buffFields, ...fields })
  return (value, at) => {
    check(value, at)
    assert.ok(value.attack !== undefined || value.health !== undefined || value.keyword, `Empty buff at ${at}`)
  }
}
const buff = buffWith({})

function summonPool(value, at) {
  if (typeof value === 'string') return oneOf(...Object.keys(poolMatches), 'fallenMechs')(value, at)
  shape({ unitId: (id, label) => assert.ok(minionsById.has(id), `Unresolved minion ${id} at ${label}`), golden: trueFlag })(value, at)
  if (tokenIds.has(value.unitId)) referencedTokens.add(value.unitId)
  if (value.golden) {
    assert.ok(has(supplement.premiumTokens, value.unitId), `Missing premium token ${value.unitId} at ${at}`)
    referencedPremiumTokens.add(value.unitId)
  }
}

const summon = shape({
  kind: oneOf('summon'), count: effectValue, pool: summonPool,
  side: optional(oneOf('enemy')), keyword: optional(keyword), scale: optional(oneOf('sourceAttack')),
})
const damage = shape({
  kind: oneOf('damage'), target: oneOf('randomEnemy', 'all', 'firstEnemy'), amount: effectValue,
  scale: optional(oneOf('friendlyDragons')), repeats: optionalValue,
})
const actionKinds = validators => (value, at) => {
  assert.ok(value && has(validators, value.kind), `Unknown action ${value?.kind} at ${at}`)
  validators[value.kind](value, at)
}
const combatAction = actionKinds({ buff, summon, damage })
const choice = shape({ kind: oneOf('discover', 'adapt'), race, count: effectValue })
const battlecry = actionKinds({
  buff, summon, discover: choice, adapt: choice,
  heroDamage: shape({ kind: oneOf('heroDamage'), amount: effectValue }),
  copyOpponent: shape({ kind: oneOf('copyOpponent'), count: effectValue }),
})
const onPlayCondition = (value, at) => {
  if (typeof value === 'string') return oneOf('battlecry', 'deathrattle')(value, at)
  shape({ race })(value, at)
}
const validateEffects = shape({
  battlecry: optional(battlecry), deathrattle: optional(combatAction),
  turnStart: optional(buffWith({ afterWin: trueFlag })), turnEnd: optional(buff), combatStart: optional(damage),
  onPlay: optional(shape({ condition: onPlayCondition, buff, heroDamage: optionalValue })),
  onHeroDamage: optional(buff), onDamage: optional(summon),
  onAllyDeath: optional(shape({ race, action: combatAction })), onAllyKill: optional(shape({ race, buff })),
  onShieldLost: optional(buffWith({ othersOnly: trueFlag })), onSummon: optional(shape({ race, buff, combatOnly: trueFlag })),
  attackMultiplier: optionalValue, overkill: optional(actionKinds({ summon, damage })),
  cleave: trueFlag, attackTarget: optional(oneOf('lowestAttack')),
  aura: optional(shape({ race, attack: effectValue, health: optionalValue, scope: optional(oneOf('both')), perUnit: trueFlag, heroImmune: trueFlag })),
  multipliers: optional(shape({ summon: optionalValue, battlecry: optionalValue, deathrattle: optionalValue })),
  sell: optional(shape({ attack: effectValue, health: effectValue })), transformInBench: trueFlag,
})

function normalizeText(text = '') {
  return text
    .replace(/(<b>(?:嘲讽|圣盾|剧毒|复生|超级风怒|风怒|冲锋|磁力)<\/b>)[\r\n]+/g, '$1 ')
    .replace(/<\/?[bi]>|[\r\n]/g, '')
    .trim()
}

function keywords(row, override) {
  const result = override ?? [...new Set((row.mechanics ?? []).map(tag => keywordByTag.get(tag)).filter(Boolean))]
  assert.equal(new Set(result).size, result.length, `Duplicate keyword for ${row.id}`)
  for (const word of result) {
    keyword(word, `${row.id}.keywords`)
    assert.ok(normalizeText(row.text).includes(keywordLabels[word]), `Keyword ${word} missing from ${row.id} text`)
  }
  return result
}

function validateSourceMechanics(row, effects, words) {
  const tags = row.mechanics ?? []
  const effectCount = Object.keys(effects).length
  const covered = {
    AURA: effects.aura || effects.multipliers,
    BATTLECRY: effects.battlecry,
    DEATHRATTLE: effects.deathrattle,
    DISCOVER: effects.battlecry?.kind === 'discover',
    OVERKILL: effects.overkill,
    TRIGGER_VISUAL: effectCount > 0,
  }
  for (const [tag, field] of [['BATTLECRY', 'battlecry'], ['DEATHRATTLE', 'deathrattle'], ['OVERKILL', 'overkill']]) {
    assert.equal(tags.includes(tag), has(effects, field), `${row.id} has inconsistent ${tag} and ${field}`)
  }
  for (const tag of tags) {
    const word = keywordByTag.get(tag)
    if (word) {
      assert.ok(words.includes(word) || (word === 'windfury' && words.includes('megaWindfury')), `Missing ${word} on ${row.id}`)
      continue
    }
    assert.ok(has(covered, tag) && covered[tag], `Unimplemented mechanic ${tag} for ${row.id}`)
  }
  if (effectCount === 0) {
    let remaining = normalizeText(row.text)
    for (const word of words) remaining = remaining.replace(keywordLabels[word], '')
    assert.equal(remaining.replace(/[，。\s]/g, ''), '', `${row.id} text describes an unimplemented effect`)
  }
}

function assertCovered(rows, effects, name) {
  assert.deepEqual(Object.keys(effects).sort(), rows.map(row => row.id).sort(), `${name} effect entries and source IDs disagree`)
}
assertCovered(roster, recruitEffects, 'Shop roster')
const keywordList = (words, at) => {
  assert.ok(Array.isArray(words) && words.length, `${at} must contain keywords`)
  for (const word of words) keyword(word, at)
}
const validateOverride = shape({ keywords: optional(keywordList), goldenKeywords: optional(keywordList) })
for (const [id, override] of Object.entries(keywordOverrides)) {
  assert.ok(has(recruitEffects, id), `Unknown keyword override ${id}`)
  validateOverride(override, `${id}.override`)
}

function validatePremium(base, premium) {
  assert.equal(premium.name, base.name, `Incorrect premium name for ${base.id}`)
  assert.equal(premium.race, base.race, `Incorrect premium race for ${base.id}`)
  assert.equal(premium.techLevel, base.techLevel, `Incorrect premium tier for ${base.id}`)
  assert.equal(premium.attack, base.attack * 2, `Premium attack for ${base.id} must match the engine's doubling rule`)
  assert.equal(premium.health, base.health * 2, `Premium health for ${base.id} must match the engine's doubling rule`)
  if (base.battlegroundsPremiumDbfId) assert.equal(premium.dbfId, base.battlegroundsPremiumDbfId, `Incorrect premium ID for ${base.id}`)
  if (premium.battlegroundsNormalDbfId) {
    const normal = supplement.premiumBaseAliases[base.id] ?? base
    assert.equal(premium.battlegroundsNormalDbfId, normal.dbfId, `Incorrect premium backlink for ${base.id}`)
  }
}

const premiumsByDbfId = new Map(supplement.premiums.map(row => [row.dbfId, row]))
const compatibleByNormalId = new Map(supplement.compatiblePremiums.map(row => [row.battlegroundsNormalDbfId, row]))
assert.equal(premiumsByDbfId.size, roster.filter(row => row.battlegroundsPremiumDbfId).length, 'Unexpected number of 48705 premiums')
assert.equal(compatibleByNormalId.size, supplement.compatiblePremiums.length, 'Duplicate compatible premium backlink')
const fallbackIds = []

// Ghastcoiler's premium links back to the matching Rumble Run card in the same snapshot.
for (const [id, alias] of Object.entries(supplement.premiumBaseAliases)) {
  const row = minionsById.get(id)
  assert.ok(row?.battlegroundsPremiumDbfId, `Missing linked base card for alias ${id}`)
  for (const field of ['name', 'race', 'attack', 'health', 'text', 'mechanics', 'cost', 'techLevel', 'battlegroundsPremiumDbfId']) {
    assert.deepEqual(alias[field], row[field], `Premium base alias ${alias.id} differs from ${id} in ${field}`)
  }
}

function recruitPremium(row) {
  if (row.battlegroundsPremiumDbfId) {
    const premium = premiumsByDbfId.get(row.battlegroundsPremiumDbfId)
    assert.ok(premium, `Unresolved 48705 premium ${row.battlegroundsPremiumDbfId} for ${row.id}`)
    assert.ok(premium.battlegroundsNormalDbfId, `Missing 48705 premium backlink for ${row.id}`)
    return premium
  }
  // Later builds supply only compatible premiums for cards lacking a link in 48705.
  const compatible = compatibleByNormalId.get(row.dbfId)
  if (compatible) {
    assert.equal(normalizeText(compatible.text), normalizeText(row.text), `Compatible premium changed text for ${row.id}`)
    assert.deepEqual(compatible.mechanics, row.mechanics, `Compatible premium changed mechanics for ${row.id}`)
    return compatible
  }
  fallbackIds.push(row.id)
}

function hasGoldenEffect(value) {
  if (Array.isArray(value)) return value.length === 2 && value.every(Number.isInteger) && value[0] !== value[1]
  return value && typeof value === 'object' && (value.golden === true || Object.values(value).some(hasGoldenEffect))
}

function buildUnit(row, tier, effects = {}, words = keywords(row)) {
  const race = row.race ?? 'NONE'
  return {
    id: row.id,
    name: row.name,
    visual: visualsByRace[race] ?? 'knight',
    text: normalizeText(row.text),
    ...(words.length > 0 ? { keywords: words } : {}),
    sourceId: row.id, dbfId: row.dbfId,
    tier, race, attack: row.attack, health: row.health,
    ...(row.cost !== undefined ? { manaCost: row.cost } : {}),
    ...(row.elite === true || row.rarity === 'LEGENDARY' ? { legendary: true } : {}),
    ...(Object.keys(effects).length > 0 ? { effects } : {}),
  }
}

const recruits = roster.map(row => {
  const effects = recruitEffects[row.id]
  const override = keywordOverrides[row.id]
  const words = keywords(row, override?.keywords)
  validateEffects(effects, `${row.id}.effects`)
  validateSourceMechanics(row, effects, words)
  const unit = buildUnit(row, row.techLevel, effects, words)

  const premium = recruitPremium(row)
  if (premium) validatePremium(row, premium)
  const goldenText = normalizeText((premium ?? row).text)
  const goldenKeywords = keywords(premium ?? row, override?.goldenKeywords ?? override?.keywords)
  const keywordChange = JSON.stringify(words) !== JSON.stringify(goldenKeywords)
  if (premium) validateSourceMechanics(premium, effects, goldenKeywords)
  // Golden Murozond produces one golden result. The copy action uses the source's golden state.
  const goldenCopy = effects.battlecry?.kind === 'copyOpponent' && effects.battlecry.count === 1
  assert.ok(goldenText === unit.text || keywordChange || hasGoldenEffect(effects) || goldenCopy, `Unimplemented premium text for ${row.id}`)
  return { ...unit, goldenText, ...(keywordChange ? { goldenKeywords } : {}) }
})
assert.deepEqual(fallbackIds, ['BGS_068'], 'Unexpected recruit without an official premium')
assert.equal(compatibleByNormalId.size + fallbackIds.length + premiumsByDbfId.size, roster.length, 'Unused compatible premium')

const tokens = supplement.tokens.map(row => {
  const words = keywords(row)
  validateSourceMechanics(row, {}, words)
  const premium = supplement.premiumTokens[row.id]
  if (premium) {
    validatePremium(row, premium)
    assert.deepEqual(keywords(premium), words, `Premium token changed keywords for ${row.id}`)
    assert.equal(normalizeText(premium.text), normalizeText(row.text), `Premium token changed text for ${row.id}`)
  }
  return buildUnit(row, 1, {}, words)
})
validateEffects(adaptSporesEffect, `${adaptSpores.id}.effects`)
assert.equal(normalizeText(adaptSpores.text), '亡语：召唤两个1/1的植物。')
const plant = tokens.find(unit => unit.id === adaptSporesEffect.deathrattle.pool.unitId)
assert.ok(plant && plant.attack === 1 && plant.health === 1 && adaptSporesEffect.deathrattle.count === 2, 'Invalid Living Spores summon')
// The engine attaches this definition by ID as a deathrattle. Its card stats are placeholders.
tokens.push(buildUnit({ ...adaptSpores, attack: 0, health: 1 }, 1, adaptSporesEffect))

assert.deepEqual([...referencedTokens].sort(), [...tokenIds].sort(), 'Unused token')
assert.deepEqual([...referencedPremiumTokens].sort(), Object.keys(supplement.premiumTokens).sort(), 'Unused premium token')

// Combat random summons draw from the supplied tavern roster.
const poolSizes = Object.entries(poolMatches).map(([pool, matches]) => {
  const size = recruits.filter(matches).length
  assert.ok(size > 0, `Empty ${pool} summon pool`)
  return `${pool}=${size}`
})
const outputs = { 'src/recruits.json': recruits, 'src/non-shop.json': { tokens } }
const check = process.argv.includes('--check')
for (const [path, data] of Object.entries(outputs)) {
  const output = new URL(path, base)
  const serialized = `${JSON.stringify(data, null, 2)}\n`
  if (check) {
    assert.ok(existsSync(output) && readFileSync(output, 'utf8').replaceAll('\r\n', '\n') === serialized, `${path} is stale. Run pnpm content:import`)
  } else {
    writeFileSync(output, serialized)
  }
}
console.log(`Validated ${recruits.length} recruits (${byTier.join('/')} by tier), ${tokens.length - 1} tokens and one Adapt template.`)
console.log(`Premiums ${premiumsByDbfId.size} from 48705 and ${compatibleByNormalId.size} compatible later records. ${fallbackIds.join(', ')} uses doubled base stats.`)
console.log(`Combat summon pools ${poolSizes.join(', ')}.`)
