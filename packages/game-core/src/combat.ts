import { economy, units } from '@autobattler/content'
import { BOARD_SIZE } from '@autobattler/protocol'
import type { BattleView, CombatEvent, UnitView } from '@autobattler/protocol'
import { nextInt } from './random.ts'

type Side = 'left' | 'right'
type Board = (UnitView | null)[]

export function simulateBattle(
  left: Board, right: Board, leftSeat: number, rightSeat: number, ghostSeat: number | null,
  leftTier: number, rightTier: number, seed: number,
): BattleView {
  const boards = { left: structuredClone(left), right: structuredClone(right) }
  const events: CombatEvent[] = []
  const alive = (side: Side) => boards[side].filter(unit => unit !== null)
  const cursor = { left: 0, right: 0 }
  let random = seed
  let tokenId = 0
  const choose = (count: number): number => {
    const [index, next] = nextInt(random, count)
    random = next
    return index
  }

  function hit(target: UnitView, amount: number) {
    if (amount <= 0) return
    if (target.keywords.includes('shield')) {
      target.keywords = target.keywords.filter(keyword => keyword !== 'shield')
      events.push({ type: 'ShieldBroken', unitId: target.id })
      return
    }
    target.health = Math.max(0, target.health - amount)
    events.push({ type: 'Damage', unitId: target.id, amount, health: target.health })
  }

  function resolveDeaths() {
    const dead: { side: Side; slot: number; unit: UnitView }[] = []
    for (const side of ['left', 'right'] as const) {
      boards[side].forEach((unit, slot) => {
        if (unit?.health !== 0) return
        dead.push({ side, slot, unit })
        boards[side][slot] = null
        events.push({ type: 'Death', unitId: unit.id })
      })
    }
    for (const { side, slot, unit } of dead) {
      const effect = units[unit.unitId].effect
      if (effect?.kind !== 'deathSummon') continue
      const token = units[effect.unitId]
      for (let i = 0; i < effect.count * (unit.golden ? 2 : 1); i += 1) {
        let empty = slot
        while (boards[side][empty] && (empty + 1) % BOARD_SIZE !== slot) empty = (empty + 1) % BOARD_SIZE
        if (boards[side][empty]) break
        const summoned: UnitView = {
          id: `combat-${++tokenId}`, unitId: token.id, attack: token.attack, health: token.health,
          golden: false, keywords: token.keywords ?? [],
        }
        boards[side][empty] = summoned
        events.push({ type: 'Summon', side, slot: empty, unit: structuredClone(summoned) })
      }
    }
  }

  const initialLeftCount = alive('left').length
  const initialRightCount = alive('right').length
  let next: Side = initialLeftCount === initialRightCount
    ? (choose(2) === 0 ? 'left' : 'right')
    : (initialLeftCount > initialRightCount ? 'left' : 'right')

  for (let turn = 0; turn < 160; turn += 1) {
    const side: Side = next
    const other: Side = side === 'left' ? 'right' : 'left'
    const foes = alive(other)
    const allies = alive(side)
    if (!foes.length || !allies.length || ![...foes, ...allies].some(unit => unit.attack > 0)) break
    next = other
    for (let offset = 0; offset < BOARD_SIZE; offset += 1) {
      const slot = (cursor[side] + offset) % BOARD_SIZE
      const attacker = boards[side][slot]
      if (!attacker || attacker.attack <= 0) continue
      const taunts = foes.filter(unit => unit.keywords.includes('taunt'))
      const options = taunts.length ? taunts : foes
      const target = options[choose(options.length)]
      cursor[side] = (slot + 1) % BOARD_SIZE
      events.push({ type: 'Attack', attackerId: attacker.id, targetId: target.id })
      hit(target, attacker.attack)
      hit(attacker, target.attack)
      resolveDeaths()
      break
    }
  }

  const remaining = { left: alive('left'), right: alive('right') }
  let winner: BattleView['winner'] = 'draw'
  if (remaining.left.length && !remaining.right.length) winner = 'left'
  if (remaining.right.length && !remaining.left.length) winner = 'right'
  const playerDamage = winner === 'draw' ? 0 : Math.min(
    economy.damageCap, (winner === 'left' ? leftTier : rightTier) +
    remaining[winner].reduce((sum, unit) => sum + units[unit.unitId].tier, 0),
  )
  return { left, right, leftSeat, rightSeat, ghostSeat, winner, playerDamage, events }
}
