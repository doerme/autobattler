import assert from 'node:assert/strict'
import test from 'node:test'
import { captainBattleSkills, contracts, economy, getContent, heroes, minionRaces, parseContent, raceNames, tacticCards, unitRaces, units } from '@autobattler/content'
import type { CaptainBattleSkillId, CrewRole } from '@autobattler/content'
import { ACTIVE_RACE_COUNT, HERO_OPTIONS_PER_SEAT, MAX_PLAYERS, snapshotSchema } from '@autobattler/protocol'
import { advanceMatch, applyCommand, createMatch, snapshotFor } from './index.ts'

test('the original catalog preserves the full roster and every crew belongs to the new namespace', () => {
  const { recruits, heroes, buddies, tokens, spells, quests, rewards } = getContent()
  assert.deepEqual([recruits.length, heroes.length, buddies.length, tokens.length, spells.length, quests.length, rewards.length],
    [192, 92, 92, 67, 97, 14, 32])
  assert.equal(tokens.filter(unit => unit.attachment).length, 2)
  for (const race of minionRaces) assert.equal(recruits.filter(unit => unit.race === race && !unit.races).length, 16)
  assert.equal(recruits.filter(unit => unit.race === 'NONE').length, 20)
  assert.equal(recruits.filter(unit => unit.races?.length === 2).length, 12)
  assert.ok(Object.keys(units).every(id => id.startsWith('harbor-')))
})

test('exactly the 38 planned captains have a two-supply battle skill under their own ID', () => {
  const captainNumbers = {
    beast: [1, 2, 8], demon: [1, 5, 7, 9], dragon: [4, 6, 8, 9], elemental: [3, 5, 7, 8],
    mechanical: [2, 4, 6, 7], murloc: [1, 3, 5, 6], naga: [2, 4, 5, 9], pirate: [1, 3, 4, 8],
    quilboar: [2, 3, 9], undead: [1, 2, 6, 8],
  }
  const targeting: Partial<Record<CaptainBattleSkillId, CrewRole | 'none'>> = {
    'harbor-captain-demon-1': 'guard', 'harbor-captain-demon-9': 'rigger',
    'harbor-captain-dragon-6': 'guard', 'harbor-captain-dragon-8': 'lookout',
    'harbor-captain-elemental-5': 'rigger', 'harbor-captain-elemental-8': 'repair',
    'harbor-captain-mechanical-6': 'none', 'harbor-captain-mechanical-7': 'guard',
    'harbor-captain-murloc-5': 'carrier', 'harbor-captain-murloc-6': 'none',
    'harbor-captain-naga-4': 'none', 'harbor-captain-pirate-1': 'none',
    'harbor-captain-quilboar-2': 'guard', 'harbor-captain-quilboar-9': 'guard',
    'harbor-captain-undead-1': 'none', 'harbor-captain-undead-2': 'guard',
    'harbor-captain-undead-6': 'purser', 'harbor-captain-undead-8': 'lookout',
  }
  const plannedIds = Object.entries(captainNumbers).flatMap(([race, numbers]) =>
    numbers.map(number => `harbor-captain-${race}-${number}`)).sort()
  const skillIds = (Object.keys(captainBattleSkills) as CaptainBattleSkillId[]).sort()
  assert.equal(skillIds.length, 38)
  assert.deepEqual(skillIds, plannedIds)

  const battleCaptains = parseContent(getContent()).heroes.filter(hero => hero.voyage.kind === 'battle')
  assert.deepEqual(battleCaptains.map(hero => hero.id).sort(), plannedIds)
  for (const id of skillIds) {
    const hero = heroes[id]
    const skill = captainBattleSkills[id]
    const restriction = targeting[id]
    assert.deepEqual(hero.voyage, { kind: 'battle', skill: id }, id)
    assert.equal(hero.race, skill.race, id)
    assert.equal(hero.target, skill.target, id)
    assert.equal(skill.target, restriction === 'none' ? 'none' : 'board', id)
    assert.equal(skill.role, restriction === 'none' ? undefined : restriction, id)
    assert.equal(hero.cost, 2, id)
    assert.equal(hero.powerName, skill.name, id)
    assert.equal(hero.description, skill.description, id)
  }
  assert.equal(new Set(Object.values(captainBattleSkills).map(skill => skill.name)).size, 38)
})

test('the catalog rejects invalid captain battle skill assignments', () => {
  const content = getContent()
  const hero = heroes['harbor-captain-dragon-6']
  const invalid = [
    ['unknown skill', { ...hero, voyage: { kind: 'battle', skill: 'harbor-captain-common-1' } }],
    ['wrong captain ID', { ...hero, voyage: { kind: 'battle', skill: 'harbor-captain-dragon-8' } }],
    ['incorrect targeting', { ...hero, target: 'none' }],
    ['incorrect supply cost', { ...hero, cost: 1 }],
  ] as const
  for (const [reason, replacement] of invalid) {
    assert.throws(() => parseContent({
      ...content,
      heroes: content.heroes.map(entry => entry.id === hero.id ? replacement : entry),
    }), reason)
  }
})

test('every race card has a named skill and cards of the same race have distinct rules', () => {
  const all = Object.values(units)
  const names = new Set<string>()
  for (const race of minionRaces) {
    const rules = new Set<string>()
    for (const unit of all.filter(unit => unit.race === race && !unit.races)) {
      assert.ok(unit.skill, unit.id)
      const { name, ...rule } = unit.skill
      assert.ok(!names.has(name), name)
      assert.ok(!rules.has(JSON.stringify(rule)), unit.id)
      names.add(name)
      rules.add(JSON.stringify(rule))
    }
    assert.equal(rules.size, 31)
  }
  const mixed = all.filter(unit => unit.races?.length === 2)
  for (const unit of mixed) {
    assert.ok(unit.skill, unit.id)
    assert.ok(!names.has(unit.skill.name), unit.skill.name)
    names.add(unit.skill.name)
  }
  assert.equal(names.size, 322)
})

test('each match drafts unique eligible captains and uses its five races for contract shops and rerolls', () => {
  const combinations = new Set<string>()
  let sawContractWithoutPreferredRaces = false
  for (let seed = 0; seed < 32; seed += 1) {
    const state = createMatch(seed, 0, [0, 1])
    const races = state.activeRaces
    const available = (race: typeof minionRaces[number] | 'NONE') => race === 'NONE' || races.includes(race)
    assert.equal(new Set(races).size, ACTIVE_RACE_COUNT)
    combinations.add([...races].sort().join(','))
    const offers = state.players.flatMap(player => player.heroOffers!)
    assert.equal(new Set(offers).size, MAX_PLAYERS * HERO_OPTIONS_PER_SEAT)
    assert.ok(offers.every(id => available(heroes[id].race)))
    assert.deepEqual(createMatch(seed, 1, [0, 1]).activeRaces, races)
    for (const seat of [0, 1]) assert.deepEqual(snapshotSchema.parse(snapshotFor(state, seat, 0)).activeRaces, races)

    assert.ok(advanceMatch(state, state.deadline!))
    const choice = snapshotFor(state, 0, 0).you.choice
    assert.ok(choice?.kind === 'options')
    for (const option of choice.options) {
      const recruit = structuredClone(state)
      const host = recruit.players[0]
      host.tier = 6
      const preferred = contracts[option.id].races.filter(available)
      sawContractWithoutPreferredRaces ||= !preferred.length
      assert.ok(option.label.includes(preferred.length
        ? '优先招募 ' + preferred.map(race => raceNames[race]).join('、')
        : '从本局卡池招募'))
      assert.equal(applyCommand(recruit, 0, { type: 'ChooseOption', choiceId: choice.id, optionId: option.id }, 0), null)
      const firstShop = host.shop
      assert.equal(applyCommand(recruit, 0, { type: 'RerollShop' }, 0), null)
      for (const shop of [firstShop, host.shop]) {
        assert.equal(shop.length, economy.shopSize)
        for (const [slot, offer] of shop.entries()) {
          assert.ok(offer)
          const unit = units[offer.unitId]
          const types = unitRaces(unit)
          assert.ok(unit.race === 'NONE' || types.some(available))
          if (slot < 2 && preferred.length) assert.ok(types.some(race => preferred.includes(race)))
          if (!offer.tacticId) continue
          const card = tacticCards[offer.tacticId]
          assert.ok(available(card.race))
          if (card.action.kind === 'dispatch') assert.ok(available(card.action.race))
        }
      }
    }
  }
  assert.ok(combinations.size > 1)
  assert.ok(sawContractWithoutPreferredRaces)
})

test('eight crews each meet seven distinct opponents and finish in score order', () => {
  for (const seed of [0, 17, 369]) {
    const state = createMatch(seed, 100, [])
    const seen = new Set<string>()
    assert.equal(snapshotSchema.parse(snapshotFor(state, 0, 100)).you.lastBattle, undefined)
    for (let round = 1; round <= economy.maxRounds; round += 1) {
      assert.equal(state.phase, 'recruit')
      assert.equal(state.round, round)
      assert.ok(advanceMatch(state, state.deadline!))
      assert.equal(state.phase, 'combat')
      assert.equal(state.battles.length, MAX_PLAYERS / 2)
      const battles = state.battles
      for (const { leftSeat, rightSeat } of battles) {
        const pairing = [leftSeat, rightSeat].sort().join(':')
        assert.ok(!seen.has(pairing))
        seen.add(pairing)
      }
      const restored = structuredClone(state)
      assert.equal(advanceMatch(state, state.deadline!), true)
      assert.equal(advanceMatch(restored, restored.deadline!), true)
      assert.deepEqual(restored, state)
      for (const player of state.players) {
        assert.ok(player.lastVoyage)
        assert.ok(player.health >= 4)
        const snapshot = snapshotSchema.parse(snapshotFor(state, player.seat, 100))
        assert.deepEqual(snapshot.activeRaces, state.activeRaces)
        const battle = battles.find(({ leftSeat, rightSeat }) => player.seat === leftSeat || player.seat === rightSeat)!
        const isLeft = player.seat === battle.leftSeat
        assert.deepEqual(snapshot.you.lastBattle, {
          round, opponentSeat: isLeft ? battle.rightSeat : battle.leftSeat,
          outcome: battle.winner === 'draw' ? 'draw' : battle.winner === (isLeft ? 'left' : 'right') ? 'win' : 'loss',
        })
        for (const unit of [...player.board, ...player.bench]) {
          if (!unit) continue
          const definition = units[unit.unitId]
          assert.ok(definition.race === 'NONE' || unitRaces(definition).some(race => state.activeRaces.includes(race)))
        }
      }
    }
    assert.equal(state.phase, 'finished')
    assert.equal(seen.size, 28)
    const standings = state.players.toSorted((a, b) => a.rank! - b.rank!)
    assert.deepEqual(standings.map(player => player.rank), [1, 2, 3, 4, 5, 6, 7, 8])
    assert.deepEqual(standings.map(player => player.score), standings.map(player => player.score).sort((a, b) => b - a))
  }
})

test('an escort scores only if the required rear berths survive the fight', () => {
  const state = createMatch(1, 0)
  const host = state.players[0]
  assert.equal(applyCommand(state, 0, { type: 'ChooseHero', heroId: host.heroOffers![0] }, 0), null)
  const choice = snapshotFor(state, 0, 1).you.choice!
  assert.equal(applyCommand(state, 0, { type: 'ChooseOption', choiceId: choice.id, optionId: choice.options[1].id }, 1), null)
  const offer = host.shop[0]!
  assert.equal(applyCommand(state, 0, { type: 'BuyAndPlayUnit', slot: 0, offerId: offer.id, playSlot: 6 }, 2), null)
  host.board[6]!.attack = 100
  host.board[6]!.health = 100
  assert.equal(applyCommand(state, 0, { type: 'Ready' }, 3), null)
  const incomplete = structuredClone(state)
  incomplete.survivors[0][0].slot = 4
  advanceMatch(state, state.deadline!)
  advanceMatch(incomplete, incomplete.deadline!)
  assert.equal(incomplete.players[0].lastVoyage?.completed, false)
  assert.equal(host.lastVoyage?.completed, true)
  assert.equal(host.completed, 1)
  assert.equal(host.tier, 2)
  assert.equal(host.score, host.lastVoyage!.delivered + 3)
  assert.equal(state.phase, 'recruit')
  assert.equal(host.shop.length, 0)
})

test('a timed round assigns a contract before resolving a disconnected human', () => {
  const state = createMatch(52, 0, [0, 1])
  assert.ok(advanceMatch(state, state.deadline!))
  assert.ok(advanceMatch(state, state.deadline!))
  assert.equal(state.phase, 'combat')
  assert.ok(state.players.every(player => player.contractId))
  assert.ok(advanceMatch(state, state.deadline!))
  assert.ok(state.players.every(player => player.lastVoyage?.round === 1))
})

test('the voyage snapshot keeps the outgoing cargo and returned ship condition after the round resets', () => {
  const state = createMatch(52, 0, [0, 1])
  assert.ok(advanceMatch(state, state.deadline!))
  assert.ok(advanceMatch(state, state.deadline!))
  const guard = getContent().recruits.find(unit => unit.voyage.role === 'guard')!
  const crew = { id: 'returning-guard', unitId: guard.id, attack: guard.attack, health: guard.health, golden: false, keywords: [] }
  for (const [health, survives, finalRound, delivered, damagedHoldLostCargo] of [
    [7, true, false, 1, false],
    [3, true, false, 0, true],
    [3, false, false, 0, false],
    [3, true, true, 0, true],
  ] as const) {
    const match = structuredClone(state)
    match.round = finalRound ? economy.maxRounds : 1
    match.players[0].health = health
    match.players[0].cargo = 6
    match.battles.forEach(battle => { battle.winner = 'draw' })
    match.survivors[0] = survives ? [{ unit: crew, slot: 0, guarded: false }] : []
    const now = match.deadline!
    assert.ok(advanceMatch(match, now))
    const snapshot = snapshotSchema.parse(snapshotFor(match, 0, now))
    const voyage = snapshot.you.voyage!
    assert.equal(voyage.cargo, finalRound ? 6 : 1)
    assert.equal(voyage.last?.round, finalRound ? economy.maxRounds : 1)
    assert.equal(voyage.last?.cargoLoaded, 6)
    assert.equal(voyage.last?.shipHealth, Math.max(4, health))
    assert.equal(voyage.last?.delivered, delivered)
    assert.equal(voyage.last?.damagedHoldLostCargo, damagedHoldLostCargo)
  }
})
