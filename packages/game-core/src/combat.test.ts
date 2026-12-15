import assert from 'node:assert/strict'
import test from 'node:test'
import { units } from '@autobattler/content'
import { BOARD_SIZE, combatEventSchema } from '@autobattler/protocol'
import type { BattleView, CombatEvent, UnitEffect, UnitView } from '@autobattler/protocol'
import { simulateBattle } from './combat.ts'
import type { CombatOptions } from './combat.ts'
import { combatSideOptions } from './season3-combat-heroes.ts'
import { applyCommand, createMatch, snapshotFor } from './index.ts'

function unit(unitId: string, id: string, options: Partial<UnitView> = {}): UnitView {
  const definition = units[unitId]
  const golden = options.golden ?? false
  return {
    id, unitId, golden, attack: golden ? definition.goldenAttack ?? definition.attack * 2 : definition.attack,
    health: golden ? definition.goldenHealth ?? definition.health * 2 : definition.health,
    keywords: [...(golden ? definition.goldenKeywords ?? definition.keywords ?? [] : definition.keywords ?? [])], ...options,
  }
}

function idle(id: string, options: Partial<UnitView> = {}): UnitView {
  return unit('BG_GVG_027', id, { attack: 0, health: 100, ...options })
}

function battle(left: (UnitView | null)[], right: (UnitView | null)[], options: CombatOptions = {}, seed = 0, tier = 4): BattleView {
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
  const left = [unit('BG_LOOT_078', 'hydra', { attack: 6, health: 100 }), ...Array.from({ length: 5 }, (_, i) => idle(`left-${i}`))]
  const right = [idle('head'), null, unit('BG_BOT_312', 'menace'),
    unit('BG_EX1_556', 'taunt', { keywords: ['taunt'] }), null, unit('BG_EX1_556', 'golem'), idle('tail')]
  const before = structuredClone([left, right])
  const result = battle(left, right)
  const events = throughFirstStrike(result)
  assert.deepEqual(result, battle(left, right))
  assert.deepEqual([left, right], before)
  assert.deepEqual(eventsOf(events, 'Death').map(event => event.unitId), ['menace', 'taunt', 'golem'])
  assert.equal(events.filter(event => event.type !== 'Effect').findIndex(event => event.type === 'Summon'), 8)
  assert.deepEqual(events.slice(3, 6), [
    feedback('cleave', 'damage', 'hydra', 'BG_LOOT_078', [{ id: 'menace' }, { id: 'golem' }]),
    { type: 'Damage', unitId: 'menace', amount: 6, health: 0 },
    { type: 'Damage', unitId: 'golem', amount: 6, health: 0 },
  ])

  const slots = [...right].map(value => value?.id ?? null)
  const summoned = new Map<string, string>()
  for (const event of events) {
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
    ['head', 'BG_BOT_312t', 'BG_BOT_312t', 'BG_BOT_312t', 'BG_EX1_556t', 'BG_EX1_556t', 'tail'])
})

test('Reborn follows attached deathrattles and keeps only the golden minion’s base stats and keywords', () => {
  const result = battle([
    unit('BGS_034', 'warden', {
      golden: true, attack: 40, health: 7, keywords: ['reborn', 'taunt', 'poisonous'],
      deathrattles: [{ unitId: 'BG_EX1_556', golden: true }, { unitId: 'BG21_029', golden: false }],
    }),
  ], [idle('foe', { attack: 30, health: 100 }), idle('reserve')])
  const events = throughFirstStrike(result)
  const summons = eventsOf(events, 'Summon').map(event => event.unit)
  assert.deepEqual(summons.map(({ unitId, golden }) => ({ unitId, golden })), [
    { unitId: 'BG_EX1_556t', golden: true }, { unitId: 'BG_BRM_006t', golden: false },
    { unitId: 'BG_BRM_006t', golden: false }, { unitId: 'BGS_034', golden: true },
  ])
  assert.deepEqual(summons.at(-1), {
    id: summons.at(-1)!.id, unitId: 'BGS_034', attack: 4, health: 1, golden: true, keywords: ['shield'],
  })
  const summonsAndFeedback = events
    .filter(event => event.type === 'Summon' || (event.type === 'Effect' && event.effect.outcome === 'summon'))
    .map(event => event.type === 'Summon' ? event.unit.id : event)
  assert.deepEqual(summonsAndFeedback, [
    summons[0].id, feedback('deathrattle', 'summon', 'warden', 'BG_EX1_556', [{ id: summons[0].id }], true),
    summons[1].id, feedback('deathrattle', 'summon', 'warden', 'BG21_029', [{ id: summons[1].id }]),
    summons[2].id, feedback('deathrattle', 'summon', 'warden', 'BG21_029', [{ id: summons[2].id }]),
    summons[3].id, feedback('reborn', 'summon', 'warden', 'BGS_034', [{ id: summons[3].id }], true),
  ])
})

test('a naturally golden minion keeps its printed base attack on Reborn', () => {
  const events = throughFirstStrike(battle([idle('attacker', { attack: 10 }), idle('reserve')], [
    unit('BG23_353_Gt', 'monkey', { golden: true, attack: 9, health: 7, keywords: ['taunt', 'reborn'] }),
  ]))
  assert.deepEqual(eventsOf(events, 'Summon').map(({ unit: reborn }) => reborn), [{
    id: 'combat-1', unitId: 'BG23_353_Gt', attack: 6, health: 1, golden: true, keywords: ['taunt'],
  }])
})

test('Kangor restores the first two dead mechs at base stats, preserving golden status', () => {
  const result = battle([unit('BG_GVG_113', 'reaper', { attack: 20, health: 20 }), idle('ally-a'), idle('ally-b')], [
    idle('first-mech', { golden: true, attack: 10, health: 10 }),
    unit('BGS_012', 'kangor', { keywords: ['taunt'] }),
    idle('second-mech', { health: 10, deathrattles: [{ unitId: 'BG_EX1_556', golden: false }] }),
  ])
  const summons = eventsOf(throughFirstStrike(result), 'Summon').map(event => event.unit)
  assert.deepEqual(summons.map(({ unitId, attack, health, golden }) => ({ unitId, attack, health, golden })), [
    { unitId: 'BG_GVG_027', attack: 4, health: 4, golden: true }, { unitId: 'BG_GVG_027', attack: 2, health: 2, golden: false },
    { unitId: 'BG_EX1_556t', attack: 2, health: 1, golden: false },
  ])
  assert.ok(summons.every(summon => !summon.deathrattles))
})

test('Wildfire Elemental deals excess attack damage before deathrattle summons', () => {
  const left = [unit('BGS_126', 'wildfire'), idle('ally-a'), idle('ally-b')]
  const taunt = unit('BG_EX1_556', 'taunt', { keywords: ['taunt'] })
  const neighbor = idle('neighbor', { health: 4 })
  const events = throughFirstStrike(battle(left, [taunt, neighbor]))
  assert.deepEqual(events.slice(1, 7), [
    { type: 'Damage', unitId: 'taunt', amount: 7, health: 0 },
    { type: 'Damage', unitId: 'wildfire', amount: 2, health: 2 },
    feedback('afterAttack', 'damage', 'wildfire', 'BGS_126', [{ id: 'neighbor' }]),
    { type: 'Damage', unitId: 'neighbor', amount: 4, health: 0 },
    { type: 'Death', unitId: 'taunt' }, { type: 'Death', unitId: 'neighbor' },
  ])
  assert.equal(eventsOf(events, 'Summon')[0]?.unit.unitId, 'BG_EX1_556t')
  const exact = throughFirstStrike(battle(left, [{ ...taunt, health: 7 }, neighbor]))
  assert.deepEqual(eventsOf(exact, 'Damage').map(({ unitId }) => unitId), ['taunt', 'wildfire'])
})

test('Whelps alternate, keep the initial dragon count, and skip a Whelp that was killed', () => {
  const result = battle([
    unit('BGS_019', 'left-whelp'), unit('BGS_019', 'sniped', { health: 1 }), unit('BG25_040', 'dragon'),
  ], [unit('BGS_019', 'right-whelp', { health: 10 }), idle('sniped-mech', { health: 1 }), idle('reserve')], {}, 1)
  assert.deepEqual(result.events.slice(0, 6), [
    feedback('combatStart', 'damage', 'left-whelp', 'BGS_019', [{ id: 'sniped-mech' }]),
    { type: 'Damage', unitId: 'sniped-mech', amount: 3, health: 0 }, { type: 'Death', unitId: 'sniped-mech' },
    feedback('combatStart', 'damage', 'right-whelp', 'BGS_019', [{ id: 'sniped' }]),
    { type: 'Damage', unitId: 'sniped', amount: 1, health: 0 }, { type: 'Death', unitId: 'sniped' },
  ])
  assert.equal(result.events[6].type, 'Attack')

  const counted = battle([
    unit('BGS_019', 'left-whelp'), unit('BGS_019', 'second-whelp'), unit('BG25_040', 'sniped', { health: 1 }),
  ], [unit('BGS_019', 'right-whelp', { health: 10 }), idle('sniped-mech', { health: 1 }), idle('reserve')], {}, 13)
  const damage = eventsOf(counted.events.slice(0, counted.events.findIndex(event => event.type === 'Attack')), 'Damage')
  assert.deepEqual(damage.map(event => [event.unitId, event.amount]), [['sniped-mech', 3], ['sniped', 1], ['right-whelp', 3]])

  const rightStarts = battle([
    unit('BGS_019', 'whelp'), unit('BG25_040', 'dragon'),
  ], [unit('BGS_019', 'golden-whelp', { golden: true }), idle('reserve')], {}, 1000)
  assert.equal(eventsOf(rightStarts.events, 'Effect')[0]?.effect.sourceId, 'golden-whelp')
})

test('repeated damage resolves before Mackerel regains Divine Shield', () => {
  const result = battle([
    unit('BG_DAL_775', 'blaster', { golden: true, health: 0 }), idle('ally'),
  ], [unit('BG20_401', 'mackerel', { attack: 0, health: 20, keywords: ['shield'] }), idle('shielded', { keywords: ['shield'] })])
  assert.deepEqual(result.events.filter(event => 'unitId' in event && event.unitId === 'mackerel'), [
    { type: 'ShieldBroken', unitId: 'mackerel' }, { type: 'Damage', unitId: 'mackerel', amount: 3, health: 17 },
    { type: 'Update', unitId: 'mackerel', attack: 0, health: 17, keywords: ['shield'] },
  ])

  const cleave = battle([unit('BG_LOOT_078', 'hydra'), idle('ally-a'), idle('ally-b')], [
    unit('BG20_401', 'left-mackerel', { attack: 0, keywords: ['shield'] }),
    unit('BG20_401', 'right-mackerel', { attack: 0, keywords: ['shield', 'taunt'] }),
  ])
  const events = throughFirstStrike(cleave)
  assert.deepEqual(events.slice(1), [
    feedback('shield', 'action', 'right-mackerel', 'BG20_401', [{ id: 'right-mackerel' }]),
    { type: 'ShieldBroken', unitId: 'right-mackerel' },
    feedback('cleave', 'damage', 'hydra', 'BG_LOOT_078', [{ id: 'left-mackerel' }]),
    feedback('shield', 'action', 'left-mackerel', 'BG20_401', [{ id: 'left-mackerel' }]),
    { type: 'ShieldBroken', unitId: 'left-mackerel' },
    { type: 'Update', unitId: 'left-mackerel', attack: 0, health: 4, keywords: ['shield'] },
    feedback('onShieldLost', 'buff', 'left-mackerel', 'BG20_401', [{ id: 'left-mackerel', keywords: ['shield'] }]),
    { type: 'Update', unitId: 'right-mackerel', attack: 0, health: 4, keywords: ['taunt', 'shield'] },
    feedback('onShieldLost', 'buff', 'right-mackerel', 'BG20_401', [{ id: 'right-mackerel', keywords: ['shield'] }]),
  ])
})

test('losing Southsea Captain’s health aura clips excess current health', () => {
  const result = battle([
    unit('BG_LOOT_078', 'hydra', { attack: 3, health: 20 }), idle('ally-a'), idle('ally-b'), idle('ally-c'), idle('ally-d'),
  ], [unit('BGS_055', 'pirate', { health: 4, attack: 0 }), unit('BG_NEW1_027', 'captain', { golden: true, health: 3, keywords: ['taunt'] }),
    unit('BGS_055', 'other-pirate', { health: 6, attack: 0 }), unit('BGS_055', 'undamaged', { attack: 0 })])
  const changes = eventsOf(throughFirstStrike(result), 'Update')
  assert.ok(changes.some(event => event.unitId === 'pirate' && event.attack === 0 && event.health === 3))
  assert.ok(changes.some(event => event.unitId === 'other-pirate' && event.attack === 0 && event.health === 5))
  assert.ok(changes.some(event => event.unitId === 'undamaged' && event.attack === 0 && event.health === 2))
  assert.deepEqual(eventsOf(throughFirstStrike(result), 'Effect').filter(event => event.effect.trigger === 'aura'), [
    feedback('aura', 'buff', 'captain', 'BG_NEW1_027', ['pirate', 'other-pirate', 'undamaged']
      .map(id => ({ id, attackGain: 2, healthGain: 2 })), true),
  ])
})

test('an aura refresh reports both hero and minion contributions to each summoned minion', () => {
  const heroId = 'TB_BaconShop_HERO_52'
  const events = throughFirstStrike(battle([
    idle('attacker', { attack: 3 }), idle('ally-a'), idle('ally-b'), idle('ally-c'),
  ], [unit('BG21_029', 'imp', { attack: 0, keywords: ['taunt'] }), unit('BG21_039', 'kathranatir')], {
    right: { heroId, heroEffects: { aura: { target: 'all', attack: 3 } } },
  }))
  const summons = eventsOf(events, 'Summon')
  assert.equal(summons.length, 2)
  const heroAura = (ids: string[]) => {
    const event = feedback('aura', 'buff', 'hero-right', heroId, ids.map(id => ({ id, attackGain: 3 })))
    event.effect.heroId = heroId
    return event
  }
  const demonAura = (id: string) => feedback('aura', 'buff', 'kathranatir', 'BG21_039', [{ id, attackGain: 2 }])
  assert.deepEqual(eventsOf(events, 'Effect').filter(event => event.effect.trigger === 'aura'), [
    heroAura(['attacker', 'ally-a', 'ally-b', 'ally-c', 'imp', 'kathranatir']), demonAura('imp'),
    ...summons.flatMap(({ unit }) => [heroAura([unit.id]), demonAura(unit.id)]),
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

  const poisoned = battle([unit('BG_LOOT_078', 'hydra', { health: 1, keywords: ['poisonous'] }), idle('ally')], [
    idle('defender', { attack: 1, keywords: ['taunt'] }), idle('neighbor'),
  ])
  assert.deepEqual(eventsOf(poisoned.events, 'Damage'), [
    { type: 'Damage', unitId: 'defender', amount: 2, health: 0 },
    { type: 'Damage', unitId: 'hydra', amount: 1, health: 0 },
    { type: 'Damage', unitId: 'neighbor', amount: 2, health: 0 },
  ])
  assert.deepEqual(eventsOf(poisoned.events, 'Effect'), [
    feedback('poisonous', 'damage', 'hydra', 'BG_LOOT_078', [{ id: 'defender' }]),
    feedback('cleave', 'damage', 'hydra', 'BG_LOOT_078', [{ id: 'neighbor' }]),
    feedback('poisonous', 'damage', 'hydra', 'BG_LOOT_078', [{ id: 'neighbor' }]),
  ])
  assert.equal(poisoned.winner, 'left')

  const shielded = battle([unit('BG_EX1_170', 'cobra'), idle('reserve')], [idle('shielded', { keywords: ['shield'] })])
  assert.deepEqual(eventsOf(shielded.events, 'ShieldBroken'), [{ type: 'ShieldBroken', unitId: 'shielded' }])
  assert.deepEqual(eventsOf(shielded.events, 'Damage'), [{ type: 'Damage', unitId: 'shielded', amount: 2, health: 0 }])
  assert.deepEqual(eventsOf(shielded.events, 'Effect'), [
    feedback('shield', 'action', 'shielded', 'BG_GVG_027', [{ id: 'shielded' }]),
    feedback('poisonous', 'damage', 'cobra', 'BG_EX1_170', [{ id: 'shielded' }]),
  ])
})

test('a Whelp kill buffs Icesnarl before the victim’s deathrattle', () => {
  const result = battle([
    unit('BGS_019', 'whelp'), unit('BG20_HERO_100_Buddy', 'icesnarl'), unit('BG25_040', 'dragon'),
  ], [unit('BG_EX1_556', 'golem', { health: 2 })])
  assert.deepEqual(result.events.slice(0, 5), [
    feedback('combatStart', 'damage', 'whelp', 'BGS_019', [{ id: 'golem' }]),
    { type: 'Damage', unitId: 'golem', amount: 2, health: 0 },
    { type: 'Update', unitId: 'icesnarl', attack: 5, health: 3, keywords: [] },
    feedback('onAllyKill', 'buff', 'icesnarl', 'BG20_HERO_100_Buddy', [{ id: 'icesnarl', healthGain: 1 }]),
    { type: 'Death', unitId: 'golem' },
  ])
  assert.equal(eventsOf(result.events, 'Summon')[0]?.unit.unitId, 'BG_EX1_556t')
})

test('Crabby counts the entire unshielded Deadeye hit and doubles its golden bonus', () => {
  const state = createMatch(0, 0)
  const player = state.players[0]
  const heroId = 'BG22_HERO_000'
  player.heroOffers![0] = heroId
  assert.equal(applyCommand(state, 0, { type: 'ChooseHero', heroId }, 1), null)
  state.round = 7
  assert.equal(applyCommand(state, 0, { type: 'UseHeroPower' }, 2), null)
  const choice = snapshotFor(state, 0, 2).you.choice!
  assert.equal(applyCommand(state, 0, { type: 'ChooseOption', choiceId: choice.id, optionId: 'left' }, 3), null)
  const options = { left: combatSideOptions(state, player) }
  const crabbyId = 'BG22_HERO_000_Buddy'
  for (const golden of [false, true]) {
    const left = [idle('left'), null, unit(crabbyId, 'crabby', { golden, attack: 0 }), idle('right'), idle('reserve')]
    const target = { id: 'target' }
    const shot = feedback('heroPower', 'damage', 'hero-left', heroId, [target])
    shot.effect.heroId = heroId
    const gain = golden ? 14 : 7
    const buffs = [
      { type: 'Update', unitId: 'left', attack: gain, health: 100 + gain, keywords: [] },
      { type: 'Update', unitId: 'right', attack: gain, health: 100 + gain, keywords: [] },
      feedback('heroPower', 'buff', 'crabby', crabbyId, ['left', 'right'].map(id => ({ id, attackGain: gain, healthGain: gain })), golden),
    ]
    const survivor = idle('other-enemy')
    const opening = (foe: UnitView) => {
      const { events } = battle(left, [foe, survivor], options)
      const firstAttack = events.findIndex(event => event.type === 'Attack')
      return firstAttack < 0 ? events : events.slice(0, firstAttack)
    }
    assert.deepEqual(opening(idle('target', { health: 10 })), [
      shot, { type: 'Damage', unitId: 'target', amount: 7, health: 3 }, ...buffs,
    ])
    assert.deepEqual(opening(idle('target', { health: 2 })), [
      shot, { type: 'Damage', unitId: 'target', amount: 7, health: 0 }, ...buffs, { type: 'Death', unitId: 'target' },
    ])
    assert.deepEqual(opening(idle('target', { health: 2, keywords: ['shield'] })), [
      shot, feedback('shield', 'action', 'target', 'BG_GVG_027', [target]), { type: 'ShieldBroken', unitId: 'target' },
    ])
  }
})

test('deathrattle buffs group actual gains and skip redundant keywords', () => {
  const result = battle([
    unit('BG24_017', 'capped', { attack: Number.MAX_SAFE_INTEGER, health: Number.MAX_SAFE_INTEGER, keywords: ['shield'] }),
    unit('BG24_017', 'nearly-capped', { attack: Number.MAX_SAFE_INTEGER - 1 }),
    unit('BG24_017', 'amalgam'),
    idle('source', { health: 0, deathrattles: [
      { unitId: 'BGS_018', golden: true }, { unitId: 'BGS_040', golden: false }, { unitId: 'BGS_040', golden: false },
    ] }),
  ], [])
  assert.deepEqual(result.events, [
    { type: 'Death', unitId: 'source' },
    { type: 'Update', unitId: 'nearly-capped', attack: Number.MAX_SAFE_INTEGER, health: 15, keywords: [] },
    { type: 'Update', unitId: 'amalgam', attack: 15, health: 15, keywords: [] },
    feedback('deathrattle', 'buff', 'source', 'BGS_018', [
      { id: 'nearly-capped', attackGain: 1, healthGain: 10 }, { id: 'amalgam', attackGain: 10, healthGain: 10 },
    ], true),
    { type: 'Update', unitId: 'nearly-capped', attack: Number.MAX_SAFE_INTEGER, health: 15, keywords: ['shield'] },
    { type: 'Update', unitId: 'amalgam', attack: 15, health: 15, keywords: ['shield'] },
    feedback('deathrattle', 'buff', 'source', 'BGS_040', [
      { id: 'nearly-capped', keywords: ['shield'] }, { id: 'amalgam', keywords: ['shield'] },
    ]),
  ])
})

test('Soul Juggler deals damage after a dying Demon summons its Imps', () => {
  const events = throughFirstStrike(battle([
    idle('attacker', { attack: 2, health: 4 }), idle('ally-a'), idle('ally-b'),
  ], [unit('BG21_029', 'imp', { keywords: ['taunt'] }), unit('BGS_002', 'juggler')], {}, 1))
  const summons = eventsOf(events, 'Summon')
  assert.deepEqual(summons.map(({ unit }) => unit.unitId), ['BG_BRM_006t', 'BG_BRM_006t'])
  const death = events.findIndex(event => event.type === 'Death')
  assert.deepEqual(events.slice(death), [
    { type: 'Death', unitId: 'imp' },
    summons[0], feedback('deathrattle', 'summon', 'imp', 'BG21_029', [{ id: summons[0].unit.id }]),
    { type: 'Move', unitId: 'juggler', slot: 2 },
    summons[1], feedback('deathrattle', 'summon', 'imp', 'BG21_029', [{ id: summons[1].unit.id }]),
    feedback('onAllyDeath', 'damage', 'juggler', 'BGS_002', [{ id: 'ally-a' }]),
    { type: 'Damage', unitId: 'ally-a', amount: 3, health: 97 },
  ])
})

test('a full board suppresses feedback for extra summons that fail', () => {
  const result = battle([
    unit('BG_BOT_312', 'source', { health: 0 }), unit('BG25_354', 'titus'),
    ...Array.from({ length: 5 }, (_, i) => idle(`ally-${i}`)),
  ], [])
  const summons = eventsOf(result.events, 'Summon')
  assert.equal(summons.length, 1)
  assert.deepEqual(eventsOf(result.events, 'Effect'), [
    feedback('deathrattle', 'summon', 'source', 'BG_BOT_312', [{ id: summons[0].unit.id }]),
  ])
})

test('feedback does not consume the combat event cap or split a damage batch', () => {
  const result = battle([
    idle('source', { health: 0, deathrattles: Array.from({ length: 650 }, () => ({ unitId: 'BG_DAL_775', golden: true })) }),
    ...Array.from({ length: 6 }, (_, i) => idle(`ally-${i}`, { health: 3_000 })),
  ], Array.from({ length: 7 }, (_, i) => idle(`foe-${i}`, { health: 10_000 })))
  const damage = eventsOf(result.events, 'Damage')
  const effects = eventsOf(result.events, 'Effect')
  assert.equal(damage.length, 8_008)
  assert.equal(effects.length, 616)
  assert.deepEqual(effects.at(-1), feedback('deathrattle', 'damage', 'source', 'BG_DAL_775', [
    ...Array.from({ length: 6 }, (_, i) => ({ id: `ally-${i}` })),
    ...Array.from({ length: 7 }, (_, i) => ({ id: `foe-${i}` })),
  ], true))
  assert.deepEqual(result.events.at(-1), { type: 'Damage', unitId: 'foe-6', amount: 3, health: 8_152 })
  assert.equal(result.winner, 'draw')
  assert.equal(result.playerDamage, 0)
})

test('Season 3 attack reactions happen before retaliation and Straight Shot removes Reborn', () => {
  const results: NonNullable<CombatOptions['results']> = {}
  const result = battle([
    unit('BG25_016', 'straight-shot'), idle('reserve-a'), idle('reserve-b'),
  ], [
    unit('BG24_300', 'dozy', { keywords: ['taunt', 'reborn'] }), unit('BGS_110', 'arm', { attack: 0 }),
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
  const result = battle([unit('BG20_101', 'roadboar', { attack: 0, health: 6, keywords: ['shield'] }), idle('reserve')], [
    idle('enemy', { attack: 2 }),
  ], { results })
  assert.deepEqual(results.left?.mutations, [{ kind: 'addCard', unitId: 'BG20_GEM', combatResolved: true }])
  const effects = eventsOf(result.events, 'Effect')
  assert.equal(effects.filter(({ effect }) => effect.trigger === 'frenzy').length, 1)
  const lethal = battle([unit('BG20_101', 'roadboar', { attack: 0, health: 1 })], [idle('enemy', { attack: 2 })], { results })
  assert.deepEqual(results.left?.mutations, [])
  assert.ok(!eventsOf(lethal.events, 'Effect').some(({ effect }) => effect.trigger === 'frenzy'))
})

test('Avenge counts a simultaneous death wave, with permanent gains applied to original instances only', () => {
  const results: NonNullable<CombatOptions['results']> = {}
  const result = battle([
    unit('BG25_014', 'abomination', { attack: 0, health: 20 }),
    unit('BG25_001', 'a', { attack: 0, health: 0 }), unit('BG25_001', 'b', { attack: 0, health: 0 }),
  ], [], { results })
  assert.deepEqual(results.left, {
    ownDeaths: ['a', 'b'], enemyDeaths: [], friendlyDeaths: 2, lastFriendlyDeath: 'BG25_001',
    attacks: 0, summons: 2, statsGained: 2, deathrattles: 0, mutations: [
      { kind: 'buff', id: 'abomination', attack: 1, health: 1 }, { kind: 'buff', id: 'abomination', attack: 1, health: 1 },
    ],
  })
  assert.equal(eventsOf(result.events, 'Summon').length, 2)
  assert.equal(eventsOf(result.events, 'Effect').filter(({ effect }) => effect.trigger === 'avenge').length, 2)
})

test('Titus stacks additively and a Scallywag summon attacks before the next deathrattle summon', () => {
  const left = [
    unit('BGS_061', 'scally', { health: 0 }),
    unit('BG25_354', 'titus', { attack: 0 }), unit('BG25_354', 'gold-titus', { attack: 0, golden: true }),
  ]
  const right = [idle('enemy', { attack: 10, health: 30 })]
  const result = battle(left, right)
  assert.deepEqual(result, battle(left, right))
  const pirateIds = eventsOf(result.events, 'Summon').map(({ unit }) => unit.id)
  assert.equal(pirateIds.length, 4)
  const steps = result.events.filter(event => event.type === 'Summon' || event.type === 'Attack').slice(0, 8)
  assert.deepEqual(steps.map(event => event.type === 'Summon' ? event.unit.id : event.attackerId), pirateIds.flatMap(id => [id, id]))
})

test('Macaw triggers an allied Deathrattle without killing it and Omega Buster buffs Mechs for overflow', () => {
  const result = battle([
    unit('BGS_078', 'macaw', { health: 20 }), unit('BG21_025', 'omega', { attack: 0 }),
    idle('mech-a'), idle('mech-b'), idle('mech-c'), idle('mech-d'),
  ], [idle('enemy', { attack: 0, health: 100 })])
  const events = throughFirstStrike(result)
  assert.deepEqual(eventsOf(events, 'Death'), [])
  assert.deepEqual(eventsOf(events, 'Summon').map(event => event.unit.unitId), ['BG_BOT_312t'])
  assert.ok(eventsOf(events, 'Update').some(event => event.unitId === 'mech-a' && event.attack === 4 && event.health === 104))
})

test('Leapfrogger grants a golden attached Deathrattle and Blanchy keeps combat enchantments through Reborn', () => {
  const results: NonNullable<CombatOptions['results']> = {}
  const result = battle([
    unit('BG21_000', 'frog', { golden: true, health: 0 }),
    unit('BG24_005', 'blanchy', { attack: 0, keywords: ['reborn', 'shield', 'taunt'] }),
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
  const result = battle([idle('killer', { attack: 9 }), idle('reserve')], [unit('BG23_318', 'leeroy')], { results })
  assert.deepEqual(eventsOf(result.events, 'Death').map(event => event.unitId), ['leeroy', 'killer'])
  assert.deepEqual(results.left?.enemyDeaths, ['BG23_318'])
  assert.deepEqual(results.right?.enemyDeaths, ['BG_GVG_027'])
})

test('global bonuses apply once and golden Tarecgosa doubles and keeps combat enchantments', () => {
  const results: NonNullable<CombatOptions['results']> = {}
  const left = [unit('BG25_008', 'knight'), unit('BG21_015', 'tarec', { golden: true })]
  const right = [idle('enemy', { attack: 0 })]
  const result = battle(left, right, { results, left: {
    heroId: 'test-hero', targetId: 'tarec', undeadAttack: 3, eternalKnightDeaths: 4, portalClosed: true,
    heroEffects: { hooks: [{ trigger: 'combatStart', actions: [
      { kind: 'buff', target: 'leftmost', attack: 1, health: 1, permanent: true },
      { kind: 'buff', target: 'selected', attack: 2, health: 1, keywords: ['taunt'], deathrattle: { unitId: 'BG_EX1_556' } },
      { kind: 'summon', unitId: 'BG25_008', count: 1 },
    ] }] },
  } })
  assert.deepEqual([result.left[0]?.attack, result.left[0]?.health], [12, 7])
  assert.deepEqual([result.left[1]?.attack, result.left[1]?.health], [10, 10])
  assert.deepEqual([left[0].attack, left[0].health], [3, 1])
  const opening = result.events.slice(0, result.events.findIndex(event => event.type === 'Attack'))
  const updates = eventsOf(opening, 'Update')
  assert.deepEqual(updates.map(({ unitId, attack, health }) => [unitId, attack, health]), [['knight', 13, 8], ['tarec', 14, 12]])
  const deathrattles = Array.from({ length: 2 }, () => ({ unitId: 'BG_EX1_556', golden: false }))
  assert.deepEqual(updates[1].unit?.deathrattles, deathrattles)
  const summoned = eventsOf(opening, 'Summon')[0].unit
  assert.deepEqual([summoned.attack, summoned.health], [12, 7])
  assert.deepEqual(results.left?.mutations, [
    { kind: 'buff', id: 'knight', attack: 1, health: 1 },
    { kind: 'buff', id: 'tarec', attack: 4, health: 2, keywords: ['taunt'], deathrattles },
  ])
  assert.equal(eventsOf(opening, 'Effect').find(({ effect }) => effect.trigger === 'heroPower')?.effect.heroId, 'test-hero')
})

test('Combat hand grants respect capacity and use the same seeded minion for the summon and card', () => {
  const results: NonNullable<CombatOptions['results']> = {}
  const token = units['BGS_115']
  const left = [unit('BGS_121', 'djinni', { golden: true, health: 0 })]
  const result = battle(left, [], { results, recruitUnits: [token], left: { handLimit: 1 } })
  assert.deepEqual(results.left?.mutations, [{ kind: 'addCard', unitId: token.id, combatResolved: true }])
  assert.deepEqual(eventsOf(result.events, 'Summon').map(event => event.unit.unitId), [token.id, token.id])
})

test('Sneed’s Replicator uses the actual tier of golden minions and Undead Creations', () => {
  const deathrattles = [{ unitId: 'BG21_HERO_030p', golden: false }]
  const tierTwo = units.BG_EX1_556
  const tierThree = units.BG_BOT_312
  const golden = unit('TB_BaconShop_HERO_76_Buddy', 'air', { golden: true, health: 0, deathrattles })
  const creation = unit('BG25_HERO_100pt', 'creation', {
    health: 0, deathrattles, creation: { primary: 'BG26_RLK_824', secondary: 'BG25_004' },
  })
  for (const source of [golden, creation]) {
    const result = battle([source], [], { recruitUnits: [tierTwo, tierThree] })
    assert.deepEqual(eventsOf(result.events, 'Summon').map(({ unit }) => unit.unitId), [tierThree.id], source.unitId)
  }
})

test('Pashmar converts Avenge into a tier-appropriate Spellcraft hand grant', () => {
  const results: NonNullable<CombatOptions['results']> = {}
  const result = battle([
    unit('BG23_014', 'pashmar', { attack: 0 }), idle('a', { health: 0 }), idle('b', { health: 0 }), idle('c', { health: 0 }),
  ], [], { results, activeRaces: ['NAGA'] }, 0, 1)
  assert.deepEqual(results.left?.mutations, [{ kind: 'addCard', unitId: 'BG23_000t', combatResolved: true }])
  assert.equal(eventsOf(result.events, 'Effect').filter(({ effect }) => effect.trigger === 'avenge').length, 1)
})

test('Dual-type minions satisfy independent Undead and Mech effects and Cyborg Drake loses its shield aura immediately', () => {
  const result = battle([
    unit('BG25_043', 'cyborg', { attack: 0, keywords: ['shield', 'taunt'] }),
    unit('BG_ULD_217', 'mummy', { attack: 0, health: 0 }),
    unit('BGS_012', 'kangor', { attack: 0, health: 0 }),
  ], [idle('enemy', { attack: 1 })], { left: { undeadAttack: 3 } })
  const cyborg = eventsOf(result.events, 'Update').filter(event => event.unitId === 'cyborg')
  assert.deepEqual(cyborg.map(event => event.attack), [8, 0])
  const mummy = eventsOf(result.events, 'Summon').find(event => event.unit.unitId === 'BG_ULD_217')?.unit
  assert.equal(mummy?.attack, 4)
})

test('Teron waits for space and resummons an exact copy, while Ice Block consumes a lethal combat hit', () => {
  const results: NonNullable<CombatOptions['results']> = {}
  const target = unit('BG19_010', 'rat', { golden: true, attack: 21, health: 22, keywords: ['shield'] })
  const result = battle([target], [], {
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

test('Effigy summons from the same mana cost in the active combat pool', () => {
  const heroId = 'TB_BaconShop_HERO_21'
  const secret = 'TB_Bacon_Secrets_05'
  const source = unit('BG25_165', 'boombox', { health: 0 })
  const sameTier = units.BG25_043
  const sameCost = units.BG25_004
  const results: NonNullable<CombatOptions['results']> = {}
  const options = { left: { heroId, secrets: [secret] }, results, activeRaces: ['MECHANICAL', 'UNDEAD'] } as const
  const result = battle([source], [], { ...options, recruitUnits: [sameTier, sameCost] })
  assert.deepEqual(eventsOf(result.events, 'Summon').map(({ unit }) => unit.unitId), [sameCost.id])
  assert.deepEqual(results.left?.mutations, [{ kind: 'secret', unitId: secret, active: false }])

  const excluded = battle([source], [], { ...options, activeRaces: ['MECHANICAL'], recruitUnits: [sameTier, sameCost] })
  assert.deepEqual(eventsOf(excluded.events, 'Summon'), [])
  assert.deepEqual(results.left?.mutations, [])
})

test('Hero option variables and active tribes constrain combat reward selection', () => {
  const results: NonNullable<CombatOptions['results']> = {}
  const naga = units['BG23_000']
  const pirate = units['BGS_061']
  const result = battle([], [], {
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
