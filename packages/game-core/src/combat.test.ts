import assert from 'node:assert/strict'
import test from 'node:test'
import { season3UnitId, units } from '@autobattler/content'
import { BOARD_SIZE, combatEventSchema } from '@autobattler/protocol'
import type { BattleView, CombatEvent, UnitEffect, UnitView } from '@autobattler/protocol'
import { simulateBattle } from './combat.ts'
import type { CombatOptions } from './combat.ts'

function unit(unitId: string, id: string, options: Partial<UnitView> = {}): UnitView {
  const definition = units[unitId]
  const golden = options.golden ?? false
  return {
    id, unitId, golden, attack: golden ? definition.goldenAttack ?? definition.attack * 2 : definition.attack,
    health: golden ? definition.goldenHealth ?? definition.health * 2 : definition.health,
    keywords: [...(golden ? definition.goldenKeywords ?? definition.keywords ?? [] : definition.keywords ?? [])], ...options,
  }
}

function seasonUnit(unitId: string, id: string, options?: Partial<UnitView>) {
  return unit(season3UnitId(unitId), id, options)
}

function idle(id: string, options: Partial<UnitView> = {}): UnitView {
  return unit('BGS_027', id, { attack: 0, health: 100, ...options })
}

function battle(left: (UnitView | null)[], right: (UnitView | null)[], seed = 0): BattleView {
  const board = (row: (UnitView | null)[]) => [...row, ...Array<null>(BOARD_SIZE - row.length).fill(null)]
  return simulateBattle(board(left), board(right), 0, 1, null, 1, 1, seed)
}

function seasonBattle(left: (UnitView | null)[], right: (UnitView | null)[], options: CombatOptions = {}, seed = 0, tier = 4) {
  const board = (row: (UnitView | null)[]) => [...row, ...Array<null>(BOARD_SIZE - row.length).fill(null)]
  const result = simulateBattle(board(left), board(right), 0, 1, null, tier, tier, seed, options)
  for (const event of result.events) combatEventSchema.parse(event)
  return result
}

function eventsOf<T extends CombatEvent['type']>(events: CombatEvent[], type: T): Extract<CombatEvent, { type: T }>[] {
  return events.filter((event): event is Extract<CombatEvent, { type: T }> => event.type === type)
}

function feedback(trigger: UnitEffect['trigger'], outcome: UnitEffect['outcome'], sourceId: string,
  unitId: string, targets: UnitEffect['targets'], golden = false): Extract<CombatEvent, { type: 'Effect' }> {
  return { type: 'Effect', effect: { trigger, outcome, sourceId, unitId, golden, targets } }
}

function throughFirstStrike({ events }: BattleView): CombatEvent[] {
  const firstAttack = events.findIndex(event => event.type === 'Attack')
  const nextAttack = events.findIndex((event, index) => index > firstAttack && event.type === 'Attack')
  return nextAttack < 0 ? events : events.slice(0, nextAttack)
}

test('cleave crosses gaps and simultaneous deathrattles insert in order on a full board', () => {
  const left = [unit('LOOT_078', 'hydra', { attack: 6, health: 100 }), ...Array.from({ length: 5 }, (_, i) => idle(`left-${i}`))]
  const right = [idle('head'), null, unit('BOT_312', 'menace'), unit('BOT_445', 'taunt', { keywords: ['taunt'] }),
    null, unit('EX1_556', 'golem'), idle('tail')]
  const before = structuredClone([left, right])
  const result = battle(left, right)
  const events = throughFirstStrike(result)
  assert.deepEqual(result, battle(left, right))
  assert.deepEqual([left, right], before)
  assert.deepEqual(eventsOf(events, 'Death').map(event => event.unitId), ['menace', 'taunt', 'golem'])
  assert.equal(events.filter(event => event.type !== 'Effect').findIndex(event => event.type === 'Summon'), 8)
  assert.deepEqual(events.slice(3, 6), [
    feedback('cleave', 'damage', 'hydra', 'LOOT_078', [{ id: 'menace' }, { id: 'golem' }]),
    { type: 'Damage', unitId: 'menace', amount: 6, health: 0 },
    { type: 'Damage', unitId: 'golem', amount: 6, health: 0 },
  ])

  const slots = [...right].map(value => value?.id ?? null)
  const summoned = new Map<string, string>()
  for (const raw of events) {
    const event = combatEventSchema.parse(raw)
    if (event.type === 'Death') slots[slots.indexOf(event.unitId)] = null
    if (event.type === 'Move') {
      assert.ok(slots.includes(event.unitId))
      assert.equal(slots[event.slot], null)
      slots[slots.indexOf(event.unitId)] = null
      slots[event.slot] = event.unitId
    }
    if (event.type === 'Summon') {
      assert.equal(event.side, 'right')
      assert.equal(slots[event.slot], null)
      slots[event.slot] = event.unit.id
      summoned.set(event.unit.id, event.unit.unitId)
    }
  }
  assert.ok(eventsOf(events, 'Move').length > 0)
  assert.deepEqual(slots.map(id => id && (summoned.get(id) ?? id)),
    ['head', 'BOT_312t', 'BOT_312t', 'BOT_312t', 'BOT_445t', 'skele21', 'tail'])
})

test('Reborn follows attached deathrattles and keeps only the golden minion’s base stats and keywords', () => {
  const result = battle([
    unit('BGS_034', 'warden', {
      golden: true, attack: 40, health: 7, keywords: ['reborn', 'taunt', 'poisonous'],
      deathrattles: [{ unitId: 'BOT_445', golden: true }, { unitId: 'UNG_999t2', golden: false }],
    }),
  ], [idle('foe', { attack: 30, health: 100 }), idle('reserve')])
  const events = throughFirstStrike(result)
  const summons = eventsOf(events, 'Summon').map(event => event.unit)
  assert.deepEqual(summons.map(({ unitId, golden }) => ({ unitId, golden })), [
    { unitId: 'BOT_445t', golden: true }, { unitId: 'UNG_999t2t1', golden: false },
    { unitId: 'UNG_999t2t1', golden: false }, { unitId: 'BGS_034', golden: true },
  ])
  assert.deepEqual(summons.at(-1), {
    id: summons.at(-1)!.id, unitId: 'BGS_034', attack: 4, health: 1, golden: true, keywords: ['shield'],
  })
  const summonsAndFeedback = events
    .filter(event => event.type === 'Summon' || (event.type === 'Effect' && event.effect.outcome === 'summon'))
    .map(event => event.type === 'Summon' ? event.unit.id : event)
  assert.deepEqual(summonsAndFeedback, [
    summons[0].id, feedback('deathrattle', 'summon', 'warden', 'BOT_445', [{ id: summons[0].id }], true),
    summons[1].id, summons[2].id,
    feedback('deathrattle', 'summon', 'warden', 'UNG_999t2', [{ id: summons[1].id }, { id: summons[2].id }]),
    summons[3].id, feedback('reborn', 'summon', 'warden', 'BGS_034', [{ id: summons[3].id }], true),
  ])
})

test('Khadgar copies inherit summon buffs and Reborn creates one minion', () => {
  const summons = battle([
    unit('TRL_232', 'direhorn'), unit('BGS_017', 'pack'), unit('DAL_575', 'khadgar', { golden: true }),
  ], [idle('taunt', { health: 1, keywords: ['taunt'] }), idle('reserve')])
  const events = throughFirstStrike(summons)
  const copies = eventsOf(events, 'Summon')
  const buffs = eventsOf(events, 'Update')
  assert.deepEqual(copies.map(event => [event.unit.unitId, event.unit.attack]),
    [['TRL_232t', 5], ['TRL_232t', 8], ['TRL_232t', 8]])
  assert.deepEqual(buffs.map(event => event.attack), [8, 11, 11])
  assert.deepEqual(eventsOf(events, 'Effect'), [
    ...copies.map(({ unit }) => feedback('onSummon', 'buff', 'pack', 'BGS_017', [{ id: unit.id, attackGain: 3 }])),
    feedback('overkill', 'summon', 'direhorn', 'TRL_232', [{ id: copies[0].unit.id }]),
    feedback('summonMultiplier', 'summon', 'khadgar', 'DAL_575', copies.slice(1).map(({ unit }) => ({ id: unit.id })), true),
  ])

  const stacked = throughFirstStrike(battle([
    unit('TRL_232', 'direhorn'), unit('DAL_575', 'first-khadgar'), unit('DAL_575', 'second-khadgar'),
  ], [idle('taunt', { health: 1, keywords: ['taunt'] }), idle('reserve')]))
  const targets = eventsOf(stacked, 'Summon').map(({ unit }) => ({ id: unit.id }))
  assert.equal(targets.length, 4)
  assert.deepEqual(eventsOf(stacked, 'Effect'), [
    feedback('overkill', 'summon', 'direhorn', 'TRL_232', [targets[0]]),
    feedback('summonMultiplier', 'summon', 'first-khadgar', 'DAL_575', [targets[1], targets[3]]),
    feedback('summonMultiplier', 'summon', 'second-khadgar', 'DAL_575', [targets[2]]),
  ])

  const reborn = battle([
    idle('killer', { attack: 10 }), idle('ally-a'), idle('ally-b'),
  ], [unit('BGS_034', 'warden', { keywords: ['reborn', 'taunt'] }), unit('DAL_575', 'khadgar', { golden: true })])
  assert.deepEqual(eventsOf(throughFirstStrike(reborn), 'Summon').map(event => event.unit.unitId), ['BGS_034'])
})

test('only the strongest Baron multiplies a deathrattle, including when Barons die together', () => {
  const result = battle([
    unit('LOOT_078', 'hydra', { attack: 20 }), idle('ally-a'), idle('ally-b'), idle('ally-c'),
  ], [unit('FP1_031', 'baron'), unit('BOT_445', 'taunt', { keywords: ['taunt'] }),
    unit('FP1_031', 'golden', { golden: true })])
  const events = throughFirstStrike(result)
  assert.deepEqual(eventsOf(events, 'Death').map(event => event.unitId), ['baron', 'taunt', 'golden'])
  assert.deepEqual(eventsOf(events, 'Summon').map(event => event.unit.unitId), ['BOT_445t', 'BOT_445t', 'BOT_445t'])
  assert.deepEqual(eventsOf(events, 'Effect').filter(event => event.effect.trigger === 'deathrattleMultiplier'), [
    feedback('deathrattleMultiplier', 'action', 'golden', 'FP1_031', [{ id: 'taunt' }], true),
  ])
})

test('Kangor restores the first two dead mechs at base stats, preserving golden status', () => {
  const result = battle([unit('GVG_113', 'reaper', { attack: 20, health: 20 }), idle('ally-a'), idle('ally-b')], [
    unit('BGS_027', 'first-mech', { golden: true, attack: 10, health: 10 }),
    unit('BGS_012', 'kangor', { keywords: ['taunt'] }),
    unit('BGS_027', 'second-mech', { attack: 0, health: 10, deathrattles: [{ unitId: 'BOT_445', golden: false }] }),
  ])
  const summons = eventsOf(throughFirstStrike(result), 'Summon').map(event => event.unit)
  assert.deepEqual(summons.map(({ unitId, attack, health, golden }) => ({ unitId, attack, health, golden })), [
    { unitId: 'BGS_027', attack: 2, health: 4, golden: true }, { unitId: 'BGS_027', attack: 1, health: 2, golden: false },
    { unitId: 'BOT_445t', attack: 1, health: 1, golden: false },
  ])
  assert.ok(summons.every(summon => !summon.deathrattles))
})

test('Herald chains strictly excess attack damage before deathrattle summons', () => {
  const result = battle([
    unit('BGS_032', 'herald', { health: 50 }), idle('ally-a'), idle('ally-b'), idle('ally-c'), idle('ally-d'),
  ], [unit('EX1_556', 'taunt', { keywords: ['taunt'] }), idle('second', { health: 2 }),
    idle('exact', { health: 3 }), idle('fourth', { health: 1 })])
  const events = throughFirstStrike(result)
  assert.deepEqual(eventsOf(events, 'Damage').map(event => [event.unitId, event.amount]),
    [['taunt', 5], ['herald', 2], ['second', 3], ['exact', 3]])
  assert.deepEqual(events.slice(3, 7), [
    feedback('overkill', 'damage', 'herald', 'BGS_032', [{ id: 'second' }]),
    { type: 'Damage', unitId: 'second', amount: 3, health: 0 },
    feedback('overkill', 'damage', 'herald', 'BGS_032', [{ id: 'exact' }]),
    { type: 'Damage', unitId: 'exact', amount: 3, health: 0 },
  ])
  assert.equal(eventsOf(events, 'Summon')[0]?.unit.unitId, 'skele21')

  const defense = battle([idle('attacker', { attack: 1, health: 1 }), idle('reserve')], [unit('BGS_032', 'herald')])
  assert.deepEqual(eventsOf(throughFirstStrike(defense), 'Damage').map(event => event.unitId), ['herald', 'attacker'])
})

test('Whelps alternate, keep the initial dragon count, and skip a Whelp that was killed', () => {
  const result = battle([
    unit('BGS_019', 'left-whelp'), unit('BGS_019', 'sniped', { health: 1 }), unit('BGS_039', 'dragon'),
  ], [unit('BGS_019', 'right-whelp', { health: 10 }), idle('sniped-mech', { health: 1 }), idle('reserve')], 20)
  assert.deepEqual(result.events.slice(0, 6), [
    feedback('combatStart', 'damage', 'left-whelp', 'BGS_019', [{ id: 'sniped-mech' }]),
    { type: 'Damage', unitId: 'sniped-mech', amount: 3, health: 0 }, { type: 'Death', unitId: 'sniped-mech' },
    feedback('combatStart', 'damage', 'right-whelp', 'BGS_019', [{ id: 'sniped' }]),
    { type: 'Damage', unitId: 'sniped', amount: 1, health: 0 }, { type: 'Death', unitId: 'sniped' },
  ])
  assert.equal(result.events[6].type, 'Attack')

  const counted = battle([
    unit('BGS_019', 'left-whelp'), unit('BGS_019', 'second-whelp'), unit('BGS_039', 'sniped', { health: 1 }),
  ], [unit('BGS_019', 'right-whelp', { health: 10 }), idle('sniped-mech', { health: 1 }), idle('reserve')], 1)
  const damage = eventsOf(counted.events.slice(0, counted.events.findIndex(event => event.type === 'Attack')), 'Damage')
  assert.deepEqual(damage.map(event => [event.unitId, event.amount]), [['sniped-mech', 3], ['sniped', 1], ['right-whelp', 3]])

  const changedCounts = battle([
    unit('BGS_019', 'whelp'), unit('BGS_039', 'dragon', { health: 1 }),
  ], [unit('BGS_019', 'golden-whelp', { golden: true }), idle('reserve')], 3)
  assert.equal(eventsOf(changedCounts.events, 'Attack')[0]?.attackerId, 'whelp')
})

test('repeated damage resolves before Mackerel regains Divine Shield', () => {
  const result = battle([
    unit('BOT_606', 'kaboom', { golden: true, attack: 50, health: 1 }), idle('ally-a'), idle('ally-b'),
  ], [unit('BGS_068', 'mackerel', { attack: 0, health: 20, keywords: ['shield'] }),
    idle('taunt', { attack: 1, health: 1, keywords: ['taunt'] })])
  assert.deepEqual(result.events.filter(event => 'unitId' in event && event.unitId === 'mackerel'), [
    { type: 'ShieldBroken', unitId: 'mackerel' }, { type: 'Damage', unitId: 'mackerel', amount: 4, health: 16 },
  ])

  const cleave = battle([unit('LOOT_078', 'hydra'), idle('ally-a'), idle('ally-b')], [
    unit('BGS_068', 'left-mackerel', { attack: 0, keywords: ['shield'] }),
    unit('BGS_068', 'right-mackerel', { attack: 0, keywords: ['shield', 'taunt'] }),
  ])
  const events = throughFirstStrike(cleave)
  assert.deepEqual(events.slice(1), [
    feedback('shield', 'action', 'right-mackerel', 'BGS_068', [{ id: 'right-mackerel' }]),
    { type: 'ShieldBroken', unitId: 'right-mackerel' },
    feedback('cleave', 'damage', 'hydra', 'LOOT_078', [{ id: 'left-mackerel' }]),
    feedback('shield', 'action', 'left-mackerel', 'BGS_068', [{ id: 'left-mackerel' }]),
    { type: 'ShieldBroken', unitId: 'left-mackerel' },
    { type: 'Update', unitId: 'left-mackerel', attack: 0, health: 4, keywords: ['shield'] },
    feedback('onShieldLost', 'buff', 'left-mackerel', 'BGS_068', [{ id: 'left-mackerel', keywords: ['shield'] }]),
    { type: 'Update', unitId: 'right-mackerel', attack: 0, health: 4, keywords: ['taunt', 'shield'] },
    feedback('onShieldLost', 'buff', 'right-mackerel', 'BGS_068', [{ id: 'right-mackerel', keywords: ['shield'] }]),
  ])
})

test('health auras clip excess current health when lost and Old Murk-Eye counts both sides', () => {
  const result = battle([
    unit('LOOT_078', 'hydra', { attack: 3, health: 20 }), idle('ally-a'), idle('ally-b'), idle('ally-c'), idle('ally-d'),
  ], [unit('BGS_001', 'demon', { health: 4, attack: 0 }), unit('GVG_021', 'malganis', { health: 3, keywords: ['taunt'] }),
    unit('BGS_001', 'other-demon', { health: 6, attack: 0 }), unit('BGS_001', 'undamaged', { attack: 0 })])
  const changes = eventsOf(throughFirstStrike(result), 'Update')
  assert.ok(changes.some(event => event.unitId === 'demon' && event.attack === 0 && event.health === 3))
  assert.ok(changes.some(event => event.unitId === 'other-demon' && event.attack === 0 && event.health === 5))
  assert.ok(changes.some(event => event.unitId === 'undamaged' && event.attack === 0 && event.health === 3))
  assert.deepEqual(eventsOf(throughFirstStrike(result), 'Effect').filter(event => event.effect.trigger === 'aura'), [
    feedback('aura', 'buff', 'malganis', 'GVG_021', ['demon', 'other-demon', 'undamaged']
      .map(id => ({ id, attackGain: 2, healthGain: 2 }))),
  ])

  const murkEye = battle([
    unit('EX1_062', 'murk-eye'), unit('UNG_073', 'left-murloc'), idle('ally'),
  ], [unit('EX1_506', 'right-murloc', { keywords: ['taunt'] })])
  assert.deepEqual(eventsOf(throughFirstStrike(murkEye), 'Update').filter(event => event.unitId === 'murk-eye')
    .map(event => event.attack), [4, 3])
  assert.deepEqual(eventsOf(throughFirstStrike(murkEye), 'Effect').filter(event => event.effect.trigger === 'aura'), [
    feedback('aura', 'buff', 'murk-eye', 'EX1_062', [{ id: 'murk-eye', attackGain: 2 }]),
  ])
})

test('an aura refresh reports each source’s new contribution to a summoned minion', () => {
  const events = throughFirstStrike(battle([
    idle('attacker', { attack: 3 }), idle('ally-a'), idle('ally-b'), idle('ally-c'),
  ], [unit('BRM_006', 'boss', { attack: 0, health: 8, keywords: ['taunt'] }),
    unit('EX1_185', 'overseer'), unit('GVG_021', 'malganis')]))
  const summon = eventsOf(events, 'Summon')[0]
  assert.ok(summon)
  assert.deepEqual(eventsOf(events, 'Effect').filter(event => event.effect.trigger === 'aura'), [
    feedback('aura', 'buff', 'overseer', 'EX1_185', [{ id: 'boss', attackGain: 1 }, { id: 'malganis', attackGain: 1 }]),
    feedback('aura', 'buff', 'malganis', 'GVG_021', [
      { id: 'boss', attackGain: 2, healthGain: 2 }, { id: 'overseer', attackGain: 2, healthGain: 2 },
    ]),
    feedback('aura', 'buff', 'overseer', 'EX1_185', [{ id: summon.unit.id, attackGain: 1 }]),
    feedback('aura', 'buff', 'malganis', 'GVG_021', [{ id: summon.unit.id, attackGain: 2, healthGain: 2 }]),
  ])
})

test('golden Zapp bypasses taunt and attacks four times', () => {
  const result = battle([unit('BGS_022', 'zapp', { golden: true }), idle('ally-a'), idle('ally-b')], [
    idle('taunt', { attack: 5, keywords: ['taunt'] }), idle('lowest', { attack: 1 }),
  ])
  assert.deepEqual(eventsOf(result.events, 'Attack').slice(0, 4).map(event => [event.attackerId, event.targetId]),
    Array.from({ length: 4 }, () => ['zapp', 'lowest']))
  const zappTurn = result.events.slice(0, result.events.findIndex(event => event.type === 'Attack' && event.attackerId !== 'zapp'))
  const targeting = feedback('attackTarget', 'action', 'zapp', 'BGS_022', [{ id: 'lowest' }], true)
  const extraSwing = feedback('windfury', 'action', 'zapp', 'BGS_022', [{ id: 'lowest' }], true)
  assert.deepEqual(eventsOf(zappTurn, 'Effect'), [targeting, extraSwing, targeting, extraSwing, targeting, extraSwing, targeting])
})

test('lethal hits still retaliate, and a mortally wounded poisonous attacker still cleaves', () => {
  const traded = battle([idle('attacker', { attack: 3, health: 2 })], [idle('defender', { attack: 2, health: 3 })])
  assert.deepEqual(traded.events, [
    { type: 'Attack', attackerId: 'attacker', targetId: 'defender' },
    { type: 'Damage', unitId: 'defender', amount: 3, health: 0 },
    { type: 'Damage', unitId: 'attacker', amount: 2, health: 0 },
    { type: 'Death', unitId: 'attacker' }, { type: 'Death', unitId: 'defender' },
  ])
  assert.equal(traded.winner, 'draw')

  const poisoned = battle([unit('LOOT_078', 'hydra', { health: 1, keywords: ['poisonous'] }), idle('ally')], [
    idle('defender', { attack: 1, keywords: ['taunt'] }), idle('neighbor'),
  ])
  assert.deepEqual(eventsOf(poisoned.events, 'Damage'), [
    { type: 'Damage', unitId: 'defender', amount: 2, health: 0 },
    { type: 'Damage', unitId: 'hydra', amount: 1, health: 0 },
    { type: 'Damage', unitId: 'neighbor', amount: 2, health: 0 },
  ])
  assert.deepEqual(eventsOf(poisoned.events, 'Effect'), [
    feedback('poisonous', 'damage', 'hydra', 'LOOT_078', [{ id: 'defender' }]),
    feedback('cleave', 'damage', 'hydra', 'LOOT_078', [{ id: 'neighbor' }]),
    feedback('poisonous', 'damage', 'hydra', 'LOOT_078', [{ id: 'neighbor' }]),
  ])
  assert.equal(poisoned.winner, 'left')

  const shielded = battle([unit('FP1_010', 'maexxna'), idle('reserve')], [idle('shielded', { keywords: ['shield'] })])
  assert.deepEqual(eventsOf(shielded.events, 'ShieldBroken'), [{ type: 'ShieldBroken', unitId: 'shielded' }])
  assert.deepEqual(eventsOf(shielded.events, 'Damage'), [{ type: 'Damage', unitId: 'shielded', amount: 2, health: 0 }])
  assert.deepEqual(eventsOf(shielded.events, 'Effect'), [
    feedback('shield', 'action', 'shielded', 'BGS_027', [{ id: 'shielded' }]),
    feedback('poisonous', 'damage', 'maexxna', 'FP1_010', [{ id: 'shielded' }]),
  ])
})

test('a whelp kill buffs Waxrider before the victim’s deathrattle', () => {
  const result = battle([
    unit('BGS_019', 'whelp'), unit('BGS_035', 'waxrider'), unit('BGS_039', 'dragon'),
  ], [unit('BOT_606', 'kaboom', { health: 2 })])
  assert.deepEqual(result.events.slice(0, 5), [
    feedback('combatStart', 'damage', 'whelp', 'BGS_019', [{ id: 'kaboom' }]),
    { type: 'Damage', unitId: 'kaboom', amount: 2, health: 0 },
    { type: 'Update', unitId: 'waxrider', attack: 3, health: 4, keywords: [] },
    feedback('onAllyKill', 'buff', 'waxrider', 'BGS_035', [{ id: 'waxrider', attackGain: 2, healthGain: 2 }]),
    { type: 'Death', unitId: 'kaboom' },
  ])
})

test('deathrattle buffs group actual gains and skip redundant keywords', () => {
  const result = battle([
    unit('BGS_039', 'capped', { attack: Number.MAX_SAFE_INTEGER, health: Number.MAX_SAFE_INTEGER, keywords: ['shield'] }),
    unit('BGS_039', 'nearly-capped', { attack: Number.MAX_SAFE_INTEGER - 1, keywords: [] }),
    unit('BGS_039', 'dragon', { keywords: [] }),
    idle('source', { health: 0, deathrattles: [
      { unitId: 'OG_256', golden: true }, { unitId: 'BGS_040', golden: false }, { unitId: 'BGS_040', golden: false },
    ] }),
  ], [])
  assert.deepEqual(result.events, [
    { type: 'Death', unitId: 'source' },
    { type: 'Update', unitId: 'nearly-capped', attack: Number.MAX_SAFE_INTEGER, health: 5, keywords: [] },
    { type: 'Update', unitId: 'dragon', attack: 4, health: 5, keywords: [] },
    feedback('deathrattle', 'buff', 'source', 'OG_256', [
      { id: 'nearly-capped', attackGain: 1, healthGain: 2 }, { id: 'dragon', attackGain: 2, healthGain: 2 },
    ], true),
    { type: 'Update', unitId: 'nearly-capped', attack: Number.MAX_SAFE_INTEGER, health: 5, keywords: ['shield'] },
    { type: 'Update', unitId: 'dragon', attack: 4, health: 5, keywords: ['shield'] },
    feedback('deathrattle', 'buff', 'source', 'BGS_040', [
      { id: 'nearly-capped', keywords: ['shield'] }, { id: 'dragon', keywords: ['shield'] },
    ]),
  ])
})

test('damage reactions report successful summons and ally death damage', () => {
  const events = throughFirstStrike(battle([
    unit('BGS_045', 'guardian'), idle('ally-a'), idle('ally-b'),
  ], [unit('BRM_006', 'imp-gang-boss', { health: 3, keywords: ['taunt'] }), unit('BGS_002', 'juggler')]))
  const summon = eventsOf(events, 'Summon')[0]
  assert.ok(summon)
  assert.deepEqual(events.slice(1, 4), [
    { type: 'Update', unitId: 'guardian', attack: 4, health: 4, keywords: [] },
    feedback('attackMultiplier', 'buff', 'guardian', 'BGS_045', [{ id: 'guardian', attackGain: 2 }]),
    { type: 'Damage', unitId: 'imp-gang-boss', amount: 4, health: 0 },
  ])
  const summonIndex = events.indexOf(summon)
  assert.deepEqual(events.slice(summonIndex, summonIndex + 5), [
    summon,
    feedback('onDamage', 'summon', 'imp-gang-boss', 'BRM_006', [{ id: summon.unit.id }]),
    { type: 'Death', unitId: 'imp-gang-boss' },
    feedback('onAllyDeath', 'damage', 'juggler', 'BGS_002', [{ id: 'guardian' }]),
    { type: 'Damage', unitId: 'guardian', amount: 3, health: 0 },
  ])
  assert.equal(summon.unit.unitId, 'BRM_006t')
})

test('a full board suppresses feedback for extra summons that fail', () => {
  const result = battle([
    idle('source', { health: 0, deathrattles: [{ unitId: 'BOT_445', golden: false }] }),
    unit('DAL_575', 'khadgar'), unit('FP1_031', 'baron'),
    ...Array.from({ length: 4 }, (_, i) => idle(`ally-${i}`)),
  ], [])
  const summons = eventsOf(result.events, 'Summon')
  assert.equal(summons.length, 1)
  assert.deepEqual(eventsOf(result.events, 'Effect'), [
    feedback('deathrattle', 'summon', 'source', 'BOT_445', [{ id: summons[0].unit.id }]),
  ])
})

test('feedback does not consume the combat event cap or split a damage batch', () => {
  const result = battle([
    idle('source', { health: 0, deathrattles: Array.from({ length: 650 }, () => ({ unitId: 'FP1_024', golden: true })) }),
    ...Array.from({ length: 6 }, (_, i) => idle(`ally-${i}`, { health: 3_000 })),
  ], Array.from({ length: 7 }, (_, i) => idle(`foe-${i}`, { health: 10_000 })))
  const damage = eventsOf(result.events, 'Damage')
  const effects = eventsOf(result.events, 'Effect')
  assert.equal(damage.length, 8_008)
  assert.equal(effects.length, 616)
  assert.deepEqual(effects.at(-1), feedback('deathrattle', 'damage', 'source', 'FP1_024', [
    ...Array.from({ length: 6 }, (_, i) => ({ id: `ally-${i}` })),
    ...Array.from({ length: 7 }, (_, i) => ({ id: `foe-${i}` })),
  ], true))
  assert.deepEqual(result.events.at(-1), { type: 'Damage', unitId: 'foe-6', amount: 1, health: 9_384 })
  assert.equal(result.winner, 'draw')
  assert.equal(result.playerDamage, 0)
})

test('Season 3 attack reactions happen before retaliation and Straight Shot removes Reborn', () => {
  const results: NonNullable<CombatOptions['results']> = {}
  const result = seasonBattle([
    seasonUnit('BG25_016', 'straight-shot'), idle('reserve-a'), idle('reserve-b'),
  ], [
    seasonUnit('BG24_300', 'dozy', { keywords: ['taunt', 'reborn'] }), seasonUnit('BGS_110', 'arm', { attack: 0 }),
  ], { results })
  const events = throughFirstStrike(result)
  assert.deepEqual(results.right?.mutations, [
    { kind: 'buff', id: 'dozy', attack: 1, health: 0 }, { kind: 'buff', id: 'dozy', attack: 2, health: 0 },
  ])
  assert.ok(eventsOf(events, 'ShieldBroken').some(event => event.unitId === 'straight-shot'))
  assert.ok(eventsOf(events, 'Update').some(event => event.unitId === 'dozy' && event.keywords.length === 0))
  assert.ok(eventsOf(events, 'Death').some(event => event.unitId === 'dozy'))
  assert.deepEqual(eventsOf(events, 'Summon'), [])
})

test('Frenzy requires surviving an unshielded hit and activates once', () => {
  const results: NonNullable<CombatOptions['results']> = {}
  const result = seasonBattle([seasonUnit('BG20_101', 'roadboar', { attack: 0, health: 6, keywords: ['shield'] }), idle('reserve')], [
    idle('enemy', { attack: 2 }),
  ], { results })
  assert.deepEqual(results.left?.mutations, [{ kind: 'addCard', unitId: 'BG20_GEM', combatResolved: true }])
  const effects = eventsOf(result.events, 'Effect')
  assert.equal(effects.filter(({ effect }) => effect.trigger === 'frenzy').length, 1)
  const lethal = seasonBattle([seasonUnit('BG20_101', 'roadboar', { attack: 0, health: 1 })], [idle('enemy', { attack: 2 })], { results })
  assert.deepEqual(results.left?.mutations, [])
  assert.ok(!eventsOf(lethal.events, 'Effect').some(({ effect }) => effect.trigger === 'frenzy'))
})

test('Avenge counts a simultaneous death wave, with permanent gains applied to original instances only', () => {
  const results: NonNullable<CombatOptions['results']> = {}
  const result = seasonBattle([
    seasonUnit('BG25_014', 'abomination', { attack: 0, health: 20 }),
    seasonUnit('BG25_001', 'a', { attack: 0, health: 0 }), seasonUnit('BG25_001', 'b', { attack: 0, health: 0 }),
  ], [], { results })
  assert.deepEqual(results.left, {
    ownDeaths: ['a', 'b'], enemyDeaths: [], friendlyDeaths: 2, lastFriendlyDeath: season3UnitId('BG25_001'),
    attacks: 0, summons: 2, statsGained: 2, deathrattles: 0, mutations: [
      { kind: 'buff', id: 'abomination', attack: 1, health: 1 }, { kind: 'buff', id: 'abomination', attack: 1, health: 1 },
    ],
  })
  assert.equal(eventsOf(result.events, 'Summon').length, 2)
  assert.equal(eventsOf(result.events, 'Effect').filter(({ effect }) => effect.trigger === 'avenge').length, 2)
})

test('Titus stacks additively and a Scallywag summon attacks before the next deathrattle summon', () => {
  const left = [
    seasonUnit('BGS_061', 'scally', { health: 0 }),
    seasonUnit('BG25_354', 'titus', { attack: 0 }), seasonUnit('BG25_354', 'gold-titus', { attack: 0, golden: true }),
  ]
  const right = [idle('enemy', { attack: 10, health: 30 })]
  const result = seasonBattle(left, right)
  assert.deepEqual(result, seasonBattle(left, right))
  const pirateIds = eventsOf(result.events, 'Summon').map(({ unit }) => unit.id)
  assert.equal(pirateIds.length, 4)
  const steps = result.events.filter(event => event.type === 'Summon' || event.type === 'Attack').slice(0, 8)
  assert.deepEqual(steps.map(event => event.type === 'Summon' ? event.unit.id : event.attackerId), pirateIds.flatMap(id => [id, id]))
})

test('Macaw triggers an allied Deathrattle without killing it and Omega Buster buffs Mechs for overflow', () => {
  const result = seasonBattle([
    seasonUnit('BGS_078', 'macaw', { health: 20 }), seasonUnit('BG21_025', 'omega', { attack: 0 }),
    idle('mech-a'), idle('mech-b'), idle('mech-c'), idle('mech-d'),
  ], [idle('enemy', { attack: 0, health: 100 })])
  const events = throughFirstStrike(result)
  assert.deepEqual(eventsOf(events, 'Death'), [])
  assert.deepEqual(eventsOf(events, 'Summon').map(event => event.unit.unitId), ['BG_BOT_312t'])
  assert.ok(eventsOf(events, 'Update').some(event => event.unitId === 'mech-a' && event.attack === 4 && event.health === 104))
})

test('Leapfrogger grants a golden attached Deathrattle and Blanchy keeps combat enchantments through Reborn', () => {
  const results: NonNullable<CombatOptions['results']> = {}
  const result = seasonBattle([
    seasonUnit('BG21_000', 'frog', { golden: true, health: 0 }),
    seasonUnit('BG24_005', 'blanchy', { attack: 0, keywords: ['reborn', 'shield', 'taunt'] }),
  ], [idle('enemy', { attack: 30 })], { results })
  const attachment = { unitId: 'BG21_000', golden: true }
  assert.ok(eventsOf(result.events, 'Update').some(event => event.unit?.deathrattles?.some(rattle => rattle.unitId === attachment.unitId)))
  const reborn = eventsOf(result.events, 'Summon')[0]?.unit
  assert.equal(reborn?.unitId, 'BG24_005')
  assert.equal(reborn?.attack, 2)
  assert.equal(reborn?.health, 5)
  assert.deepEqual(reborn?.keywords, ['taunt', 'shield'])
  assert.deepEqual(reborn?.deathrattles, [attachment])
  assert.deepEqual(results.left?.ownDeaths, ['frog', 'blanchy'])
  assert.equal(results.left?.friendlyDeaths, 3)
})

test('Leeroy destroys its credited killer and leaves unrelated damage sources alone', () => {
  const results: NonNullable<CombatOptions['results']> = {}
  const result = seasonBattle([idle('killer', { attack: 9 }), idle('reserve')], [seasonUnit('BG23_318', 'leeroy')], { results })
  assert.deepEqual(eventsOf(result.events, 'Death').map(event => event.unitId), ['leeroy', 'killer'])
  assert.deepEqual(results.left?.enemyDeaths, ['BG23_318'])
  assert.deepEqual(results.right?.enemyDeaths, ['BGS_027'])
})

test('Global stats appear in starting boards and summons independently of golden Tarecgosa mutations', () => {
  const results: NonNullable<CombatOptions['results']> = {}
  const left = [seasonUnit('BG25_008', 'knight'), seasonUnit('BG21_015', 'tarec', { golden: true })]
  const right = [idle('enemy', { attack: 0 })]
  const result = seasonBattle(left, right, { results, left: {
    heroId: 'test-hero', targetId: 'tarec', undeadAttack: 3, eternalKnightDeaths: 4,
    heroEffects: { hooks: [{ trigger: 'combatStart', actions: [
      { kind: 'buff', target: 'leftmost', attack: 1, health: 1, permanent: true },
      { kind: 'buff', target: 'selected', attack: 2, health: 1, keywords: ['taunt'] },
      { kind: 'summon', unitId: 'BG25_008', count: 1 },
    ] }] },
  } })
  assert.deepEqual([result.left[0]?.attack, result.left[0]?.health], [10, 5])
  assert.deepEqual([left[0].attack, left[0].health], [3, 1])
  const opening = result.events.slice(0, result.events.findIndex(event => event.type === 'Attack'))
  const updates = eventsOf(opening, 'Update')
  assert.deepEqual(updates.map(({ unitId, attack, health }) => [unitId, attack, health]), [['knight', 11, 6], ['tarec', 10, 9]])
  const summoned = eventsOf(opening, 'Summon')[0].unit
  assert.deepEqual([summoned.attack, summoned.health], [10, 5])
  assert.deepEqual(results.left?.mutations, [
    { kind: 'buff', id: 'knight', attack: 1, health: 1 },
    { kind: 'buff', id: 'tarec', attack: 4, health: 2, keywords: ['taunt'] },
  ])
  assert.equal(eventsOf(opening, 'Effect').find(({ effect }) => effect.trigger === 'heroPower')?.effect.heroId, 'test-hero')
})

test('Combat hand grants respect capacity and use the same seeded minion for the summon and card', () => {
  const results: NonNullable<CombatOptions['results']> = {}
  const token = units[season3UnitId('BGS_115')]
  const left = [seasonUnit('BGS_121', 'djinni', { golden: true, health: 0 })]
  const result = seasonBattle(left, [], { results, recruitUnits: [token], left: { handLimit: 1 } })
  assert.deepEqual(results.left?.mutations, [{ kind: 'addCard', unitId: token.id, combatResolved: true }])
  assert.deepEqual(eventsOf(result.events, 'Summon').map(event => event.unit.unitId), [token.id, token.id])
})

test('Pashmar converts Avenge into a tier-appropriate Spellcraft hand grant', () => {
  const results: NonNullable<CombatOptions['results']> = {}
  const result = seasonBattle([
    seasonUnit('BG23_014', 'pashmar', { attack: 0 }), idle('a', { health: 0 }), idle('b', { health: 0 }), idle('c', { health: 0 }),
  ], [], { results, activeRaces: ['NAGA'] }, 0, 1)
  assert.deepEqual(results.left?.mutations, [{ kind: 'addCard', unitId: 'BG23_000t', combatResolved: true }])
  assert.equal(eventsOf(result.events, 'Effect').filter(({ effect }) => effect.trigger === 'avenge').length, 1)
})

test('Dual-type minions satisfy independent Undead and Mech effects and Cyborg Drake loses its shield aura immediately', () => {
  const result = seasonBattle([
    seasonUnit('BG25_043', 'cyborg', { attack: 0, keywords: ['shield', 'taunt'] }),
    seasonUnit('BG_ULD_217', 'mummy', { attack: 0, health: 0 }),
    seasonUnit('BGS_012', 'kangor', { attack: 0, health: 0 }),
  ], [idle('enemy', { attack: 1 })], { left: { undeadAttack: 3 } })
  const cyborg = eventsOf(result.events, 'Update').filter(event => event.unitId === 'cyborg')
  assert.deepEqual(cyborg.map(event => event.attack), [8, 0])
  const mummy = eventsOf(result.events, 'Summon').find(event => event.unit.unitId === 'BG_ULD_217')?.unit
  assert.equal(mummy?.attack, 4)
})

test('Teron waits for space and resummons an exact copy, while Ice Block consumes a lethal combat hit', () => {
  const results: NonNullable<CombatOptions['results']> = {}
  const target = seasonUnit('BG19_010', 'rat', { golden: true, attack: 21, health: 22, keywords: ['shield'] })
  const result = seasonBattle([target], [], {
    results, damageCap: Infinity,
    left: { heroId: 'BG25_HERO_103', targetId: 'rat', heroEffects: { hooks: [{ trigger: 'combatStart',
      actions: [{ kind: 'destroy', target: 'selected', resummon: 'exact' }] }] } },
    right: { heroId: 'TB_BaconShop_HERO_21', effectiveHealth: 1, secrets: ['TB_Bacon_Secrets_12'] },
  })
  const spawned = eventsOf(result.events, 'Summon').map(event => event.unit)
  assert.deepEqual(spawned.map(unit => unit.unitId), ['BG19_010t', 'BG19_010'])
  assert.deepEqual(spawned[1], { ...target, id: spawned[1].id })
  assert.deepEqual(results.left?.ownDeaths, [target.id])
  assert.deepEqual(results.right?.mutations, [{ kind: 'secret', unitId: 'TB_Bacon_Secrets_12', active: false }])
  assert.equal(result.winner, 'left')
  assert.equal(result.playerDamage, 0)
})

test('Hero option variables and active tribes constrain combat reward selection', () => {
  const results: NonNullable<CombatOptions['results']> = {}
  const naga = units[season3UnitId('BG23_000')]
  const pirate = units[season3UnitId('BGS_061')]
  const result = seasonBattle([], [], {
    results, activeRaces: ['NAGA'], recruitUnits: [naga, pirate],
    left: { heroId: 'test-hero', variables: { tentacleSize: 3 }, heroEffects: { hooks: [{ trigger: 'combatStart', actions: [
      { kind: 'summon', pool: { tier: 'tavern' }, count: 1, addToHand: true },
      { kind: 'summon', unitId: 'BG23_HERO_201pt', count: 1, statBonus: { variable: 'tentacleSize' } },
    ] }] } },
  }, 0, 1)
  assert.deepEqual(results.left?.mutations, [{ kind: 'addCard', unitId: naga.id, combatResolved: true }])
  assert.deepEqual(eventsOf(result.events, 'Summon').map(({ unit }) => [unit.unitId, unit.attack, unit.health]), [
    [naga.id, naga.attack, naga.health], ['BG23_HERO_201pt', 5, 5],
  ])
})
