import { minionRaces } from '@autobattler/protocol'
import { z } from 'zod'
import { captainBattleSkills } from './captain-battle-skills.ts'
import type { CaptainBattleSkillId } from './captain-battle-skills.ts'

export const CONTENT_VERSION = 'star-harbor-voyage-3'
export const crewRoles = ['carrier', 'guard', 'repair', 'lookout', 'striker', 'rigger', 'purser'] as const
export type CrewRole = (typeof crewRoles)[number]

const id = z.string().min(1)
const count = z.number().int().nonnegative()
const positive = z.number().int().positive()
const minionRace = z.enum(minionRaces)
const race = z.enum(['NONE', 'ALL', ...minionRaces])
const port = z.enum(['NONE', ...minionRaces])
const tier = positive.max(6)
const named = z.object({ id, name: z.string() })
const described = named.extend({ text: z.string() })
const voyageRole = z.strictObject({ role: z.enum(crewRoles), strength: positive })

const skillName = { name: z.string().min(1) }
const attackCondition = z.enum(['always', 'adjacent', 'alone', 'opening', 'sameBerth', 'stronger', 'rear', 'guard'])
const crewSkill = z.discriminatedUnion('kind', [
  z.strictObject({ ...skillName, kind: z.literal('buff'),
    when: z.enum(['start', 'afterAttack', 'afterWound', 'afterKill', 'death']),
    target: z.enum(['self', 'adjacent', 'ahead', 'behind', 'nearest', 'weakest', 'front', 'rear', 'adjacentRear']),
    attack: count, health: count,
  }),
  z.strictObject({ ...skillName, kind: z.literal('block'),
    when: z.enum(['hit', 'counter', 'attack', 'intercept']), amount: positive,
  }),
  z.strictObject({ ...skillName, kind: z.literal('strike'), condition: attackCondition, amount: positive }),
  z.strictObject({ ...skillName, kind: z.literal('weaken'), condition: attackCondition, amount: positive }),
  z.strictObject({ ...skillName, kind: z.literal('bypass'), condition: attackCondition, amount: count }),
])

const unit = described.extend({
  tier, attack: positive, health: positive, race, races: z.array(minionRace).optional(),
  assignment: z.string().min(1).optional(),
  voyage: voyageRole, buddy: z.literal(true).optional(), attachment: z.literal(true).optional(),
  skill: crewSkill.optional(),
})

const amountAction = z.strictObject({
  kind: z.enum(['cargo', 'repair', 'attack', 'health', 'supply']), amount: positive,
})
const tacticAction = z.union([
  amountAction,
  z.strictObject({ kind: z.literal('dispatch'), race: port }),
  z.strictObject({ kind: z.literal('equip'), unitId: id }),
])
const tactic = described.extend({ tier, race: port, action: tacticAction })
const captainBattleSkillId = z.enum(Object.keys(captainBattleSkills) as CaptainBattleSkillId[])
const heroVoyageAction = z.union([
  amountAction,
  z.strictObject({ kind: z.literal('battle'), skill: captainBattleSkillId }),
])
const hero = named.extend({
  health: positive, armor: count, race: port, buddyId: id, powerId: id, powerName: z.string(),
  description: z.string(), kind: z.literal('active'), cost: positive, target: z.enum(['none', 'board']),
  voyage: heroVoyageAction,
})
const contract = described.extend({
  kind: z.enum(['delivery', 'escort']), goal: positive, points: positive,
  races: z.tuple([minionRace, minionRace]),
})
const reward = described.extend({
  contractKind: z.enum(['delivery', 'escort']), tier, action: tacticAction,
})

const catalog = z.strictObject({
  version: z.literal(CONTENT_VERSION),
  recruits: z.array(unit).length(192),
  heroes: z.array(hero).length(92),
  buddies: z.array(unit).length(92),
  tokens: z.array(unit).length(67),
  spells: z.array(tactic).length(97),
  quests: z.array(contract).length(14),
  rewards: z.array(reward).length(32),
})

export type ContentCatalog = z.infer<typeof catalog>
export type CrewSkill = z.infer<typeof crewSkill>
export type VoyageAction = z.infer<typeof tacticAction>
export type HeroVoyageAction = z.infer<typeof heroVoyageAction>
export type ContractDefinition = z.infer<typeof contract>

export function parseContent(value: unknown): ContentCatalog {
  const content = catalog.parse(value)
  const units = [...content.recruits, ...content.buddies, ...content.tokens]
  for (const [name, entries] of Object.entries({ units, heroes: content.heroes, spells: content.spells, quests: content.quests, rewards: content.rewards })) {
    if (new Set(entries.map(entry => entry.id)).size !== entries.length) throw new Error('Duplicate content ID in ' + name)
  }
  const names = new Set<string>()
  for (const character of [...content.heroes, ...units.filter(unit => !unit.attachment)]) {
    const parts = character.name.split('·')
    if (parts.length !== 2 || !parts.every(part => part.trim())) throw new Error('Missing character name for ' + character.id)
    for (const name of parts[1].split('与')) {
      if (names.has(name)) throw new Error('Duplicate character name: ' + name)
      names.add(name)
    }
  }
  const assignedBattleSkills = new Set<CaptainBattleSkillId>()
  for (const hero of content.heroes) {
    if (hero.voyage.kind !== 'battle') continue
    const skillId = hero.voyage.skill
    if (skillId !== hero.id) throw new Error('Captain battle skill must match captain ID: ' + hero.id)
    const skill = captainBattleSkills[skillId]
    if (hero.race !== skill.race || hero.target !== skill.target || hero.cost !== 2) {
      throw new Error('Invalid captain battle skill configuration: ' + skillId)
    }
    assignedBattleSkills.add(skillId)
  }
  for (const skillId of captainBattleSkillId.options) {
    if (!assignedBattleSkills.has(skillId)) throw new Error('Unassigned captain battle skill: ' + skillId)
  }
  for (const unit of units) {
    const { skill } = unit
    if ((unit.race !== 'NONE' || unit.races?.length) && !unit.attachment && !skill) throw new Error('Missing crew skill for ' + unit.id)
    if (skill?.kind === 'buff' && ((!skill.attack && !skill.health) || (skill.when === 'death' && skill.target === 'self'))) {
      throw new Error('Invalid crew buff for ' + unit.id)
    }
    if (skill?.kind === 'block' && skill.when === 'intercept' && unit.voyage.role !== 'guard') {
      throw new Error('Only guards can have an intercept skill: ' + unit.id)
    }
  }
  const buddyIds = new Set(content.buddies.filter(unit => unit.buddy).map(buddy => buddy.id))
  const equipment = new Set(content.tokens.filter(unit => unit.attachment).map(unit => unit.id))
  const kinds = ['delivery', 'escort'] as const
  if (buddyIds.size !== content.heroes.length || new Set(content.heroes.map(hero => hero.buddyId)).size !== buddyIds.size ||
      content.heroes.some(hero => !buddyIds.has(hero.buddyId))) throw new Error('Each captain needs a distinct partner')
  if (equipment.size !== 2 || kinds.some(kind => content.quests.filter(contract => contract.kind === kind).length !== 7)) {
    throw new Error('The voyage catalog requires two equipment items and seven contracts of each kind')
  }
  for (const item of [...content.spells, ...content.rewards]) {
    if (item.action.kind === 'equip' && !equipment.has(item.action.unitId)) throw new Error('Unknown equipment ' + item.action.unitId)
  }
  return content
}
