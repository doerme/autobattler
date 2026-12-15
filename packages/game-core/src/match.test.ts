import assert from 'node:assert/strict'
import test from 'node:test'
import { captainBattleSkills, contracts, economy, getContent, heroes, minionRaces, parseContent, raceNames, tacticCards, unitRaces, units } from '@autobattler/content'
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

test('every captain has a named power, with passive and targeted or untargeted active choices', () => {
  const captains = parseContent(getContent()).heroes
  assert.deepEqual(Object.keys(captainBattleSkills).sort(), captains.map(hero => hero.id).sort())
  for (const hero of captains) {
    const skill = captainBattleSkills[hero.id]
    assert.equal(hero.powerName, skill.name, hero.id)
    assert.equal(hero.description, skill.description, hero.id)
  }
  assert.equal(new Set(captains.map(hero => hero.powerName)).size, 92)
  assert.ok(captains.some(hero => hero.kind === 'passive'))
  assert.ok(captains.some(hero => hero.kind === 'active' && hero.target === 'board'))
  assert.ok(captains.some(hero => hero.kind === 'active' && hero.target === 'none'))
})

test('the catalog rejects invalid captain battle skill assignments', () => {
  const content = getContent()
  const hero = heroes['harbor-captain-dragon-6']
  const invalid = [
    ['unknown skill', { ...hero, voyage: { kind: 'battle', skill: 'harbor-captain-unknown' } }],
    ['wrong captain ID', { ...hero, voyage: { kind: 'battle', skill: 'harbor-captain-dragon-8' } }],
    ['incorrect targeting', { ...hero, target: hero.target === 'none' ? 'board' : 'none' }],
    ['incorrect supply cost', { ...hero, cost: hero.cost + 1 }],
  ] as const
  for (const [reason, replacement] of invalid) {
    assert.throws(() => parseContent({
      ...content,
      heroes: content.heroes.map(entry => entry.id === hero.id ? replacement : entry),
    }), reason)
  }
})

test('all playable crew have a named skill and valid battle keywords', () => {
  const playable = Object.values(units).filter(unit => !unit.attachment)
  for (const unit of playable) {
    assert.ok(unit.skill?.name, unit.id)
    if (unit.voyage.role === 'guard') assert.ok(unit.keywords?.includes('taunt'), unit.id)
  }
  assert.equal(new Set(playable.map(unit => unit.skill!.name)).size, 349)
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
    match.survivors[0] = survives ? [{ unit: crew, slot: 0 }] : []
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
