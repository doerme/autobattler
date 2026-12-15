import { keywordSchema, minionRaces } from '@autobattler/protocol'
import { z } from 'zod'

export const CONTENT_VERSION = '26.0.4.173781'

const id = z.string().min(1)
const count = z.number().int().nonnegative()
const tierCosts = z.array(count).length(6)
const minionRace = z.enum(minionRaces)
const race = z.enum(['NONE', 'ALL', ...minionRaces])
const named = z.object({ id, name: z.string() })
const card = named.extend({ text: z.string() })

// Preserve card metadata and the effect definitions consumed by the rules engine.
const unit = card.loose().extend({
  tier: count, attack: count, health: count, race,
  races: z.array(race).optional(), requiredRaces: z.array(minionRace).optional(), poolRaces: z.array(minionRace).optional(),
  goldenAttack: count.optional(), goldenHealth: count.optional(), goldenTier: count.optional(), goldenText: z.string().optional(),
  keywords: z.array(keywordSchema).optional(), goldenKeywords: z.array(keywordSchema).optional(),
  nativeGolden: z.literal(true).optional(), buddy: z.literal(true).optional(), attachment: z.literal(true).optional(),
  legendary: z.literal(true).optional(), prizeTier: count.optional(), manaCost: count.optional(), dbfId: count.optional(),
  recruitEffects: z.unknown().optional(), combatEffects: z.unknown().optional(),
})
const power = z.looseObject({ powerId: id, powerName: z.string(), description: z.string() })
const passivePower = power.extend({ kind: z.literal('passive') })
const activePower = power.extend({ kind: z.literal('active'), cost: count, target: z.enum(['none', 'board', 'shop', 'owned', 'any']) })
const heroFields = {
  ...named.shape, health: count, armor: count, buddyId: id, highRankArmor: count.optional(), unlockTier: count.optional(),
  requiredRaces: z.array(minionRace).optional(), excludedRaces: z.array(minionRace).optional(),
}
const hero = z.discriminatedUnion('kind', [passivePower.extend(heroFields), activePower.extend(heroFields)])

const catalog = z.strictObject({
  version: z.literal(CONTENT_VERSION),
  recruits: z.array(unit).nonempty(),
  heroes: z.array(hero).nonempty(),
  buddies: z.array(unit).nonempty(),
  tokens: z.array(unit).nonempty(),
  spells: z.array(card.loose().extend({
    prizeTier: count.optional(), action: z.unknown().optional(), target: z.unknown().optional(), spellcraft: z.boolean().optional(),
  })).nonempty(),
  heroPowers: z.array(z.discriminatedUnion('kind', [passivePower, activePower])),
  quests: z.array(card.loose().extend({ goal: count })).nonempty(),
  rewards: z.array(card.loose().extend({ difficulty: count, availability: count.optional() })).nonempty(),
  buddyRules: z.looseObject({
    initialCosts: tierCosts, resetCosts: tierCosts, winOrTieDiscount: count, lossDiscount: count,
    sharedDiscovery: z.looseObject({ excludedBuddyIds: z.array(id) }),
  }),
  copiesByTier: z.array(count).length(6),
  upgradeCosts: z.array(count).length(5),
  undeadCreation: z.looseObject({ primary: z.array(id), secondary: z.array(id), festergutExcluded: z.array(id) }),
})

export type ContentCatalog = z.infer<typeof catalog>

export function parseContent(value: unknown): ContentCatalog {
  const content = catalog.parse(value)
  const units = [...content.recruits, ...content.buddies, ...content.tokens]
  for (const [name, entries] of Object.entries({ units, heroes: content.heroes, spells: content.spells, quests: content.quests, rewards: content.rewards })) {
    if (new Set(entries.map(entry => entry.id)).size !== entries.length) throw new Error(`Duplicate content ID in ${name}`)
  }
  const buddyIds = new Set(content.buddies.map(buddy => buddy.id))
  for (const buddyId of [...content.heroes.map(hero => hero.buddyId), ...content.buddyRules.sharedDiscovery.excludedBuddyIds]) {
    if (!buddyIds.has(buddyId)) throw new Error(`Missing content buddy ${buddyId}`)
  }
  const unitIds = new Set(units.map(unit => unit.id))
  const { primary, secondary, festergutExcluded } = content.undeadCreation
  for (const component of [...primary, ...secondary, ...festergutExcluded]) {
    if (!unitIds.has(component)) throw new Error(`Missing content unit ${component}`)
  }
  return content
}
