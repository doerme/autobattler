import { z } from 'zod'

export const PROTOCOL_VERSION = 1
export const BOARD_SIZE = 7

const id = z.string().min(1).max(100)
const index = z.number().int().min(0).max(BOARD_SIZE - 1)
const phaseId = z.number().int().positive()
const seed = z.number().int().min(0).max(0xffffffff)
export const createRoomSchema = z.strictObject({ seed: seed.optional() })
export const sessionSchema = z.strictObject({ roomId: z.uuid(), token: z.string().length(64) })

export const commandSchema = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('BuyUnit'), slot: index, offerId: id }),
  z.strictObject({ type: z.literal('PlayUnit'), unitId: id, slot: index }),
  z.strictObject({ type: z.literal('MoveUnit'), unitId: id, slot: index }),
  z.strictObject({ type: z.literal('SellUnit'), unitId: id }),
  z.strictObject({ type: z.literal('RerollShop') }),
  z.strictObject({ type: z.literal('UpgradeTavern') }),
  z.strictObject({ type: z.literal('SetShopFrozen'), frozen: z.boolean() }),
  z.strictObject({ type: z.literal('Ready') }),
])

const commandMessage = z.strictObject({
  type: z.literal('Command'), commandId: id, phaseId, command: commandSchema,
})

export const clientMessageSchema = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('Join'), token: z.string().length(64), protocolVersion: z.number().int() }),
  commandMessage,
])

export const keywordSchema = z.enum(['taunt', 'shield'])
const unitSchema = z.strictObject({
  id, unitId: id, attack: z.number().int().nonnegative(), health: z.number().int().nonnegative(),
  golden: z.boolean(), keywords: z.array(keywordSchema),
})
const board = z.array(unitSchema.nullable()).length(BOARD_SIZE)
const seat = z.number().int().min(0).max(3)

export const combatEventSchema = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('Attack'), attackerId: id, targetId: id }),
  z.strictObject({ type: z.literal('Damage'), unitId: id, amount: z.number().int().positive(), health: z.number().int().nonnegative() }),
  z.strictObject({ type: z.literal('ShieldBroken'), unitId: id }),
  z.strictObject({ type: z.literal('Death'), unitId: id }),
  z.strictObject({ type: z.literal('Summon'), side: z.enum(['left', 'right']), slot: index, unit: unitSchema }),
])

const battleSchema = z.strictObject({
  left: board, right: board,
  leftSeat: seat, rightSeat: seat,
  ghostSeat: seat.nullable(),
  winner: z.enum(['left', 'right', 'draw']),
  playerDamage: z.number().int().nonnegative(),
  events: z.array(combatEventSchema),
})

export const snapshotSchema = z.strictObject({
  type: z.literal('Snapshot'),
  phase: z.enum(['recruit', 'combat', 'finished']), phaseId, round: z.number().int().positive(),
  serverTime: z.number(), deadline: z.number().nullable(), battleStartedAt: z.number().nullable(),
  contentVersion: z.string(), rulesVersion: z.string(), protocolVersion: z.literal(PROTOCOL_VERSION),
  you: z.strictObject({
    seat, gold: z.number().int().nonnegative(), upgradeCost: z.number().int().nonnegative().nullable(),
    frozen: z.boolean(), shop: z.array(z.strictObject({ id, unitId: id }).nullable()),
    board, bench: z.array(unitSchema).max(BOARD_SIZE),
  }),
  players: z.array(z.strictObject({
    seat, name: z.string(), health: z.number().int().nonnegative(),
    tier: z.number().int().positive(), rank: z.number().int().positive().nullable(),
  })).length(4),
  battle: battleSchema.nullable(),
})

export const receiptSchema = z.discriminatedUnion('accepted', [
  z.strictObject({ type: z.literal('Receipt'), commandId: id, accepted: z.literal(true) }),
  z.strictObject({ type: z.literal('Receipt'), commandId: id, accepted: z.literal(false), reason: z.string() }),
])

export const serverMessageSchema = z.union([
  snapshotSchema, receiptSchema, z.strictObject({ type: z.literal('Error'), message: z.string() }),
])

export type Session = z.infer<typeof sessionSchema>
export type Command = z.infer<typeof commandSchema>
export type CommandMessage = z.infer<typeof commandMessage>
export type Receipt = z.infer<typeof receiptSchema>
export type Keyword = z.infer<typeof keywordSchema>
export type UnitView = z.infer<typeof unitSchema>
export type ShopOffer = NonNullable<z.infer<typeof snapshotSchema>['you']['shop'][number]>
export type CombatEvent = z.infer<typeof combatEventSchema>
export type BattleView = z.infer<typeof battleSchema>
export type Snapshot = z.infer<typeof snapshotSchema>
