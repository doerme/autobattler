import { units } from '@autobattler/content'
import type { BattleView, CombatEvent, UnitView } from '@autobattler/protocol'

type Board = (UnitView | null)[]
type Side = 'left' | 'right'
type Crew = { unit: UnitView; slot: number; guarded: boolean }
const other = { left: 'right', right: 'left' } as const
const sides = ['left', 'right'] as const

function role(crew: Crew) {
  return units[crew.unit.unitId].voyage
}

function formation(board: Board): Crew[] {
  return board.flatMap((unit, slot) => unit ? [{ unit: { ...unit, keywords: [...unit.keywords] }, slot, guarded: false }] : [])
}

function chooseTarget(attacker: Crew, defenders: Crew[]): Crew {
  const ordered = [...defenders].sort((a, b) => Math.abs(a.slot - attacker.slot) - Math.abs(b.slot - attacker.slot) || a.slot - b.slot)
  const closest = ordered[0]
  return ordered.find(crew => role(crew).role === 'guard' && Math.abs(crew.slot - closest.slot) <= 1) ?? closest
}

export function simulateBattle(left: Board, right: Board, leftSeat: number, rightSeat: number, seed: number) {
  const line = { left: formation(left), right: formation(right) }
  const events: CombatEvent[] = []
  const living = (side: Side) => line[side].filter(crew => crew.unit.health > 0)
  const initiative = (side: Side) => line[side].reduce((sum, crew) => {
    const { role: job, strength } = role(crew)
    return sum + (job === 'lookout' ? strength : 0)
  }, 0)
  const leftPriority = initiative('left')
  const rightPriority = initiative('right')
  let turn: Side = leftPriority === rightPriority ? sides[seed & 1] : leftPriority > rightPriority ? 'left' : 'right'
  const lastSlot = { left: -1, right: -1 }

  for (const side of sides) {
    for (const crew of line[side]) {
      const { role: job, strength } = role(crew)
      if (job !== 'rigger') continue
      const nearby = line[side].filter(ally => Math.abs(ally.slot - crew.slot) === 1)
      if (nearby.length) events.push({
        type: 'Effect', effect: {
          trigger: 'combatStart', outcome: 'buff', sourceId: crew.unit.id, unitId: crew.unit.unitId, golden: false,
          targets: nearby.map(({ unit }) => ({ id: unit.id, attackGain: strength })),
        },
      })
      for (const ally of nearby) {
        const unit = ally.unit
        unit.attack += strength
        events.push({ type: 'Update', unitId: unit.id, attack: unit.attack, health: unit.health, keywords: unit.keywords })
      }
    }
  }

  function hit(target: Crew, value: number) {
    const { unit } = target
    const { role: job, strength } = role(target)
    const resistance = job === 'guard' && !target.guarded ? strength : 0
    target.guarded = true
    if (resistance) events.push({ type: 'Effect', effect: {
      trigger: 'onAttacked', outcome: 'action', sourceId: unit.id, unitId: unit.unitId, golden: false, targets: [{ id: unit.id }],
    } })
    const damage = Math.max(0, value - resistance)
    if (!damage) return
    unit.health = Math.max(0, unit.health - damage)
    events.push({ type: 'Damage', unitId: unit.id, amount: damage, health: unit.health })
    if (!unit.health) events.push({ type: 'Death', unitId: unit.id })
  }

  // Opposite crews exchange damage on each beat. The next attacker advances one berth.
  for (let beat = 0; beat < 56; beat += 1) {
    const allies = living(turn)
    const opponents = living(other[turn])
    if (!allies.length || !opponents.length) break
    const attacker = allies.find(crew => crew.slot > lastSlot[turn]) ?? allies[0]
    const target = chooseTarget(attacker, opponents)
    const { role: job, strength } = role(attacker)
    const counter = target.unit.attack
    events.push({ type: 'Attack', attackerId: attacker.unit.id, targetId: target.unit.id })
    hit(target, attacker.unit.attack + (job === 'striker' ? strength : 0))
    hit(attacker, counter)
    lastSlot[turn] = attacker.slot
    turn = other[turn]
  }

  const survivors = { left: living('left'), right: living('right') }
  const winner = survivors.left.length && !survivors.right.length ? 'left'
    : !survivors.left.length && survivors.right.length ? 'right' : 'draw'
  const playerDamage = winner === 'draw' ? 0 : 2 + Number(survivors[winner].length >= 4)
  const battle: BattleView = { left, right, leftSeat, rightSeat, ghostSeat: null, events, winner, playerDamage }
  return { battle, survivors }
}

export type Voyager = ReturnType<typeof simulateBattle>['survivors']['left'][number]
