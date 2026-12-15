import { z } from 'zod'

export const PROTOCOL_VERSION = 15
export const BOARD_SIZE = 7
export const HAND_SIZE = 10
export const MAX_PLAYERS = 8
export const HERO_OPTIONS_PER_SEAT = 3
export const ACTIVE_RACE_COUNT = 5
export const HOST_SEAT = 0

export const arenaIds = ['grassland', 'desert', 'machine-city'] as const
export type ArenaId = (typeof arenaIds)[number]

export const minionRaces = [
  'BEAST', 'DEMON', 'DRAGON', 'ELEMENTAL', 'MECHANICAL', 'MURLOC', 'NAGA', 'PIRATE', 'QUILBOAR', 'UNDEAD',
] as const
const minionRace = z.enum(minionRaces)
export type MinionRace = (typeof minionRaces)[number]

const id = z.string().min(1).max(100)
const index = z.number().int().min(0).max(BOARD_SIZE - 1)
const phaseId = z.number().int().positive()
const seed = z.number().int().min(0).max(0xffffffff)
const seat = z.number().int().min(0).max(MAX_PLAYERS - 1)
const guestSeat = seat.min(HOST_SEAT + 1)
const playerKind = z.enum(['ai', 'human'])
const roomId = z.uuid()
const token = z.string().regex(/^[a-f0-9]{64}$/)
export const createRoomSchema = z.strictObject({ seed: seed.optional() })
export const sessionSchema = z.strictObject({ roomId, token })
export const inviteSchema = z.strictObject({ seat: guestSeat, token })
export const inviteLinkSchema = inviteSchema.extend({ roomId })

export const commandSchema = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('ChooseHero'), heroId: id }),
  z.strictObject({ type: z.literal('UseHeroPower'), targetId: id.optional(), secondTargetId: id.optional() }),
  z.strictObject({ type: z.literal('BuyBuddy') }),
  z.strictObject({ type: z.literal('CastSpell'), spellId: id, targetId: id.optional() }),
  z.strictObject({ type: z.literal('BuyUnit'), slot: index, offerId: id }),
  z.strictObject({
    type: z.literal('BuyAndPlayUnit'), slot: index, offerId: id, playSlot: index,
    targetId: id.optional(), magnetic: z.boolean().optional(),
  }),
  z.strictObject({ type: z.literal('PlayUnit'), unitId: id, slot: index, targetId: id.optional(), magnetic: z.boolean().optional() }),
  z.strictObject({ type: z.literal('MoveUnit'), unitId: id, slot: index }),
  z.strictObject({ type: z.literal('SellUnit'), unitId: id }),
  z.strictObject({ type: z.literal('RerollShop') }),
  z.strictObject({ type: z.literal('UpgradeTavern') }),
  z.strictObject({ type: z.literal('SetShopFrozen'), frozen: z.boolean() }),
  z.strictObject({ type: z.literal('ChooseOption'), choiceId: id, optionId: id }),
  z.strictObject({ type: z.literal('Ready') }),
])

const lobbyCommandSchema = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('SetSeat'), seat: guestSeat, kind: playerKind }),
  z.strictObject({ type: z.literal('CreateInvite'), seat: guestSeat }),
  z.strictObject({ type: z.literal('StartMatch') }),
])

const commandMessage = z.strictObject({
  type: z.literal('Command'), commandId: id, phaseId: z.number().int().nonnegative(),
  command: z.union([commandSchema, lobbyCommandSchema]),
})

export const clientMessageSchema = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('Join'), token, protocolVersion: z.number().int() }),
  commandMessage,
])

export const keywordSchema = z.enum([
  'taunt', 'shield', 'poisonous', 'reborn', 'windfury', 'megaWindfury', 'charge', 'magnetic', 'stealth', 'cleave',
])
const stat = z.number().int().nonnegative()
const unitSchema = z.strictObject({
  id, unitId: id, attack: stat, health: stat,
  golden: z.boolean(), keywords: z.array(keywordSchema), sellValue: stat.optional(),
  creation: z.strictObject({ primary: id, secondary: id }).optional(),
  deathrattles: z.array(z.strictObject({ unitId: id, golden: z.boolean() })).optional(),
})
const board = z.array(unitSchema.nullable()).length(BOARD_SIZE)

const shopPlaySchema = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('deploy'), slot: index, targetIds: z.array(id) }),
  z.strictObject({ kind: z.literal('magnetic'), slots: z.array(index) }),
])
const shopActionSchema = z.strictObject({ canBuy: z.boolean(), play: shopPlaySchema.optional() })

const textOption = z.strictObject({ id, label: z.string() })
const choiceSchema = z.discriminatedUnion('kind', [
  z.strictObject({ id, kind: z.literal('discover'), title: z.string().optional(), options: z.array(z.strictObject({ id, unitId: id })).min(1).max(3) }),
  z.strictObject({ id, kind: z.literal('options'), title: z.string().optional(), options: z.array(textOption).min(1).max(4) }),
])

const unitEffectSchema = z.strictObject({
  trigger: z.enum([
    'battlecry', 'deathrattle', 'combatStart', 'onSummon', 'onDamage', 'onAllyDeath', 'onAllyKill', 'onShieldLost',
    'reborn', 'cleave', 'windfury', 'poisonous', 'shield', 'attackTarget', 'aura', 'heroImmune',
    'onPlay', 'onHeroDamage', 'turnStart', 'turnEnd', 'discover', 'magnetic', 'sell', 'transform',
    'battlecryMultiplier', 'deathrattleMultiplier',
    'avenge', 'frenzy', 'onAttack', 'onAttacked', 'afterAttack', 'onReborn', 'spellcraft', 'onSpell',
    'onBuy', 'onRefresh', 'onUpgrade', 'onGain', 'onStatGain', 'buddy', 'heroPower',
  ]),
  outcome: z.enum(['buff', 'summon', 'damage', 'action']),
  sourceId: id, unitId: id, golden: z.boolean(), heroId: id.optional(), crewSkill: z.literal(true).optional(),
  targets: z.array(z.strictObject({
    id, attackGain: stat.optional(), healthGain: stat.optional(), keywords: z.array(keywordSchema).optional(),
    damageBonus: stat.optional(), damageReduction: stat.optional(), attackLoss: stat.optional(), initiativeGain: stat.optional(),
  })),
})
const recruitEffectsSchema = z.strictObject({ revision: z.number().int().positive(), events: z.array(unitEffectSchema) })

export const combatEventSchema = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('Attack'), attackerId: id, targetId: id }),
  z.strictObject({ type: z.literal('Damage'), unitId: id, amount: z.number().int().positive(), health: z.number().int().nonnegative() }),
  z.strictObject({ type: z.literal('ShieldBroken'), unitId: id }),
  z.strictObject({ type: z.literal('Update'), unitId: id, attack: stat, health: stat, keywords: z.array(keywordSchema), unit: unitSchema.optional() }),
  z.strictObject({ type: z.literal('Death'), unitId: id }),
  z.strictObject({ type: z.literal('Summon'), side: z.enum(['left', 'right']), slot: index, unit: unitSchema }),
  z.strictObject({ type: z.literal('Move'), unitId: id, slot: index }),
  z.strictObject({ type: z.literal('Effect'), effect: unitEffectSchema }),
])

const battleSchema = z.strictObject({
  left: board, right: board,
  leftSeat: seat, rightSeat: seat,
  ghostSeat: seat.nullable(),
  winner: z.enum(['left', 'right', 'draw']),
  playerDamage: z.number().int().nonnegative(),
  initiative: z.strictObject({ left: stat, right: stat }).optional(),
  events: z.array(combatEventSchema),
})

const lobbySnapshotSchema = z.strictObject({
  type: z.literal('Lobby'), phaseId: z.literal(0),
  protocolVersion: z.literal(PROTOCOL_VERSION), contentVersion: z.string(),
  you: z.strictObject({ seat }),
  players: z.array(z.strictObject({ seat, kind: playerKind, joined: z.boolean() })).length(MAX_PLAYERS),
})

export const snapshotSchema = z.strictObject({
  type: z.literal('Snapshot'),
  phase: z.enum(['heroSelect', 'recruit', 'combat', 'finished']), phaseId, round: z.number().int().positive(),
  serverTime: z.number(), deadline: z.number().nullable(), battleStartedAt: z.number().nullable(),
  contentVersion: z.string(), rulesVersion: z.string(), protocolVersion: z.literal(PROTOCOL_VERSION),
  arenaId: z.enum(arenaIds),
  activeRaces: z.array(minionRace).length(ACTIVE_RACE_COUNT).refine(races => new Set(races).size === races.length),
  you: z.strictObject({
    seat, gold: z.number().int().nonnegative(), upgradeCost: z.number().int().nonnegative().nullable(),
    frozen: z.boolean(), shop: z.array(z.strictObject({
      id, unitId: id, attackBonus: z.number().int().optional(), healthBonus: z.number().int().optional(),
      cost: stat.optional(), costType: z.enum(['gold', 'health']).optional(),
      keywords: z.array(keywordSchema).optional(), golden: z.boolean().optional(), frozen: z.boolean().optional(),
      ticket: z.boolean().optional(),
      cargo: stat.optional(), tacticId: id.optional(),
    }).nullable()),
    shopActions: z.record(id, shopActionSchema).optional(),
    benchPlayTargets: z.record(id, z.array(id)).optional(),
    board, bench: z.array(unitSchema).max(HAND_SIZE),
    refreshCost: stat.optional(),
    buddy: z.strictObject({ unitId: id, cost: stat, count: z.number().int().min(0).max(2), canBuy: z.boolean() }).optional(),
    spells: z.array(z.strictObject({ id, spellId: id, name: z.string(), text: z.string(), targetIds: z.array(id), canCast: z.boolean() })).optional(),
    secrets: z.array(z.strictObject({ id, name: z.string(), text: z.string() })).optional(),
    quests: z.array(z.strictObject({ id, name: z.string(), text: z.string(), progress: stat, goal: stat,
      reward: z.string(), rewardText: z.string() })).optional(),
    choice: choiceSchema.nullable().optional(),
    effects: recruitEffectsSchema.optional(),
    heroSelection: z.strictObject({ offers: z.array(id).length(HERO_OPTIONS_PER_SEAT), selectedId: id.optional() }).optional(),
    heroPower: z.strictObject({
      used: z.boolean(), canUse: z.boolean(), targetIds: z.array(id), maxTargets: z.literal(2).optional(),
      cost: stat.optional(), name: z.string().optional(), description: z.string().optional(), passive: z.literal(true).optional(),
    }).optional(),
    lastBattle: z.strictObject({
      round: z.number().int().positive(), opponentSeat: seat, outcome: z.enum(['win', 'loss', 'draw']),
    }).optional(),
    voyage: z.strictObject({
      contract: z.strictObject({ name: z.string(), description: z.string(), kind: z.enum(['delivery', 'escort']) }).optional(),
      cargo: stat,
      last: z.strictObject({
        round: stat, name: z.string(), delivered: stat, points: stat, completed: z.boolean(),
        cargoLoaded: stat, shipHealth: stat, damagedHoldLostCargo: z.boolean(),
        reward: z.string().optional(),
      }).optional(),
    }).optional(),
  }),
  players: z.array(z.strictObject({
    seat, name: z.string(), kind: playerKind, ready: z.boolean(), health: z.number().int().nonnegative(),
    tier: z.number().int().positive(), rank: z.number().int().min(1).max(MAX_PLAYERS).nullable(), armor: stat.optional(),
    heroId: id.optional(), heroLocked: z.boolean().optional(), score: stat.optional(),
  })).length(MAX_PLAYERS),
  battle: battleSchema.nullable(),
})

export const receiptSchema = z.discriminatedUnion('accepted', [
  z.strictObject({ type: z.literal('Receipt'), commandId: id, accepted: z.literal(true) }),
  z.strictObject({ type: z.literal('Receipt'), commandId: id, accepted: z.literal(false), reason: z.string() }),
])

const inviteMessageSchema = inviteSchema.extend({ type: z.literal('Invite') })
export const serverMessageSchema = z.union([
  lobbySnapshotSchema, snapshotSchema, inviteMessageSchema, receiptSchema,
  z.strictObject({ type: z.literal('Error'), message: z.string() }),
])

export type Session = z.infer<typeof sessionSchema>
export type PlayerKind = z.infer<typeof playerKind>
export type Invite = z.infer<typeof inviteSchema>
export type Command = z.infer<typeof commandSchema>
export type RecruitCommand = Exclude<Command, { type: 'ChooseHero' | 'Ready' }>
export type HeroPowerView = NonNullable<z.infer<typeof snapshotSchema>['you']['heroPower']>
export type LobbyCommand = z.infer<typeof lobbyCommandSchema>
export type CommandMessage = z.infer<typeof commandMessage>
export type Receipt = z.infer<typeof receiptSchema>
export type Keyword = z.infer<typeof keywordSchema>
export type UnitView = z.infer<typeof unitSchema>
export type ShopOffer = NonNullable<z.infer<typeof snapshotSchema>['you']['shop'][number]>
export type ShopPlay = z.infer<typeof shopPlaySchema>
export type RecruitChoice = z.infer<typeof choiceSchema>
export type RecruitEffects = z.infer<typeof recruitEffectsSchema>
export type UnitEffect = z.infer<typeof unitEffectSchema>
export type CombatEvent = z.infer<typeof combatEventSchema>
export type BattleView = z.infer<typeof battleSchema>
export type LobbySnapshot = z.infer<typeof lobbySnapshotSchema>
export type Snapshot = z.infer<typeof snapshotSchema>
export type ServerMessage = z.infer<typeof serverMessageSchema>
