import type { CaptainBattleSkillId } from '@autobattler/content'
import { isAlive, isRear, role } from './captain-battle.ts'
import type { CaptainContext, CaptainHit, CaptainSkillFactory, Crew, ExchangeResult } from './captain-battle.ts'

function damageTaken(crew: Crew, { attacker, target, targetHit, counterHit }: ExchangeResult): number {
  if (crew === attacker) return counterHit.damage
  if (crew === target) return targetHit.damage
  return 0
}

function interceptsNeighbor(ctx: CaptainContext, { victim, closest, blow }: CaptainHit): boolean {
  return blow === 'intercept' && victim === ctx.selected && ctx.matches(closest) && Math.abs(victim.slot - closest.slot) === 1
}

export const earlyCaptainSkills = {
  // 并肩扑击
  'harbor-captain-beast-1': ctx => {
    const selected = ctx.selected!
    return {
      attack({ attacker, firstAttack }) {
        if (attacker === selected && firstAttack && ctx.neighbors(selected).length) return 2
      },
      reduce({ victim, blow, firstAttack }) {
        if (victim === selected && blow === 'counter' && firstAttack && ctx.at(selected.slot - 1) && ctx.at(selected.slot + 1)) return 2
      },
    }
  },

  // 林间支援
  'harbor-captain-beast-2': ctx => {
    const selected = ctx.selected!
    let used = false
    return {
      start() {
        ctx.buff(selected, [selected], 'combatStart', 0, 1)
      },
      after(exchange) {
        if (used || !isAlive(selected)) return
        const ahead = ctx.at(selected.slot - 1)
        if (!ahead || !damageTaken(ahead, exchange)) return
        used = true
        ctx.buff(selected, [ahead, selected], 'onDamage', 0, 2)
      },
    }
  },

  // 带伤反扑
  'harbor-captain-beast-8': ctx => {
    const selected = ctx.selected!
    return {
      after({ attacker, firstAttack }) {
        if (attacker !== selected || !firstAttack || !isAlive(selected)) return
        const behind = role(selected).role === 'repair' ? ctx.at(selected.slot + 1) : undefined
        ctx.buff(selected, behind ? [selected, behind] : [selected], 'afterAttack', 2, 0)
      },
    }
  },

  // 代付火印
  'harbor-captain-demon-1': ctx => {
    const selected = ctx.selected!
    let interceptBeat: number | undefined
    return {
      reduce(hit) {
        if (interceptBeat !== undefined || !interceptsNeighbor(ctx, hit)) return
        interceptBeat = hit.beat
        return 2
      },
      after({ beat, closest }) {
        if (beat === interceptBeat && isAlive(selected) && isAlive(closest)) {
          ctx.buff(selected, [closest], 'onAttacked', 2, 0)
        }
      },
    }
  },

  // 借火追收
  'harbor-captain-demon-5': ctx => {
    const selected = ctx.selected!
    let used = false
    return {
      after({ attacker, target }) {
        if (used || attacker !== selected || !isAlive(selected) || isAlive(target)) return
        used = true
        const ally = ctx.nearest(selected)
        if (ally) ctx.buff(selected, [ally], 'afterAttack', role(ally).role === 'purser' ? 1 : 0, 3)
      },
    }
  },

  // 拨火护账
  'harbor-captain-demon-7': ctx => {
    const selected = ctx.selected!
    let protectedCrew: Crew | undefined
    return {
      after({ attacker, firstAttack }) {
        if (attacker !== selected || !firstAttack || !isAlive(selected)) return
        protectedCrew = ctx.at(selected.slot - 1)
        if (!protectedCrew) return
        if (role(protectedCrew).role === 'purser') {
          ctx.buff(selected, [protectedCrew], 'afterAttack', 0, 2)
        } else {
          ctx.show(selected, 'afterAttack', 'action', [protectedCrew])
        }
      },
      reduce({ victim, blow }) {
        if (victim !== protectedCrew || blow !== 'counter') return
        protectedCrew = undefined
        return 3
      },
    }
  },

  // 封阵结契
  'harbor-captain-demon-9': ctx => {
    const selected = ctx.selected!
    return {
      start() {
        const neighbors = ctx.neighbors(selected)
        const guards = neighbors.filter(crew => role(crew).role === 'guard')
        const strikers = neighbors.filter(crew => role(crew).role === 'striker')
        if (guards.length) ctx.buff(selected, guards, 'combatStart', 0, strikers.length ? 3 : 2)
        if (strikers.length) ctx.buff(selected, strikers, 'combatStart', 2, guards.length ? 1 : 0)
      },
    }
  },

  // 首尾夹击
  'harbor-captain-dragon-4': ctx => {
    const selected = ctx.selected!
    return {
      after({ attacker, firstAttack }) {
        if (attacker !== selected || !firstAttack || selected.slot >= 3 || !isAlive(selected)) return
        const rear = ctx.allies().findLast(crew => ctx.matches(crew) && isRear(crew))
        if (rear) ctx.buff(selected, [rear], 'afterAttack', 2, 2)
      },
    }
  },

  // 双翼卸力
  'harbor-captain-dragon-6': ctx => {
    const selected = ctx.selected!
    const coveredWings = new Set<number>()
    let secondInterceptBeat: number | undefined
    return {
      reduce(hit) {
        if (!interceptsNeighbor(ctx, hit)) return
        const wing = hit.closest.slot - selected.slot
        if (coveredWings.has(wing)) return
        coveredWings.add(wing)
        if (coveredWings.size === 2) secondInterceptBeat = hit.beat
        return 2
      },
      after({ beat }) {
        if (beat === secondInterceptBeat && isAlive(selected)) {
          ctx.buff(selected, [selected], 'onAttacked', 0, 2)
        }
      },
    }
  },

  // 低空突袭
  'harbor-captain-dragon-8': ctx => {
    const selected = ctx.selected!
    return {
      initiative: 1,
      attack({ attacker, target, firstAttack }) {
        if (attacker === selected && firstAttack && target.slot === selected.slot) {
          ctx.weaken(selected, target, 'onAttack', 2)
        }
      },
    }
  },

  // 末翼卸冲
  'harbor-captain-dragon-9': ctx => {
    const selected = ctx.selected!
    let used = false
    return {
      reduce({ closest, victim, blow }) {
        if (used || blow === 'counter' || closest !== selected || !isRear(selected)) return
        // An off-race guard still intercepts the first attack aimed at the selected crew and spends the trigger.
        used = true
        if (ctx.matches(victim)) return 3
      },
    }
  },

  // 凝露回声
  'harbor-captain-elemental-3': ctx => {
    const selected = ctx.selected!
    let used = false
    let followUp: Crew | undefined
    return {
      after(exchange) {
        if (used || !isAlive(selected) || !damageTaken(selected, exchange)) return
        used = true
        followUp = ctx.at(selected.slot + 1)
        ctx.buff(selected, [selected], 'onDamage', 0, 2)
      },
      attack({ attacker }) {
        if (attacker !== followUp) return
        followUp = undefined
        return 2
      },
    }
  },

  // 双槽调律
  'harbor-captain-elemental-5': ctx => {
    const selected = ctx.selected!
    return {
      start() {
        const ahead = ctx.at(selected.slot - 1)
        const behind = ctx.at(selected.slot + 1)
        if (ahead) ctx.buff(selected, [ahead], 'combatStart', 0, 2)
        if (behind) ctx.buff(selected, [behind], 'combatStart', 2, 0)
        if (ahead && behind) ctx.buff(selected, [selected], 'combatStart', 0, 2)
      },
    }
  },

  // 接力护盾
  'harbor-captain-elemental-7': ctx => {
    const selected = ctx.selected!
    let protectedCrew: Crew | undefined
    return {
      after({ attacker, firstAttack }) {
        if (attacker !== selected || !firstAttack || !isAlive(selected)) return
        protectedCrew = ctx.neighbors(selected).toSorted((a, b) => a.unit.health - b.unit.health || a.slot - b.slot)[0]
        if (protectedCrew) ctx.show(selected, 'afterAttack', 'action', [protectedCrew])
      },
      reduce({ victim }) {
        if (victim !== protectedCrew) return
        protectedCrew = undefined
        return 2
      },
    }
  },

  // 补缝回响
  'harbor-captain-elemental-8': ctx => {
    const selected = ctx.selected!
    return {
      after({ attacker, firstAttack, counterHit }) {
        if (attacker !== selected || !firstAttack || !isAlive(selected) || !counterHit.damage) return
        const ally = ctx.nearest(selected)
        if (ally) ctx.buff(selected, [ally], 'afterAttack', 0, Math.min(3, counterHit.damage))
      },
    }
  },

  // 齿链接击
  'harbor-captain-mechanical-2': ctx => {
    const selected = ctx.selected!
    let followUp: { attacker: Crew; target: Crew } | undefined
    return {
      after({ attacker, target, firstAttack }) {
        if (attacker !== selected || !firstAttack || !isAlive(target)) return
        const behind = ctx.at(selected.slot + 1)
        if (!behind) return
        followUp = { attacker: behind, target }
        ctx.show(selected, 'afterAttack', 'action', [behind])
      },
      attack({ attacker, target }) {
        if (!followUp || attacker !== followUp.attacker) return
        const sameTarget = target === followUp.target
        followUp = undefined
        if (sameTarget) return 3
      },
    }
  },

  // 反冲校验
  'harbor-captain-mechanical-4': ctx => {
    const selected = ctx.selected!
    return {
      reduce({ victim, blow, firstAttack }) {
        if (victim === selected && blow === 'counter' && firstAttack) return 3
      },
      after({ attacker, firstAttack, counterHit }) {
        if (attacker === selected && firstAttack && counterHit.captainReduction > 0 && isAlive(selected)) {
          ctx.buff(selected, [selected], 'afterAttack', 2, 0)
        }
      },
    }
  },

  // 双端联动
  'harbor-captain-mechanical-6': ctx => {
    let front: Crew | undefined
    let rear: Crew | undefined
    return {
      start() {
        const machines = ctx.allies().filter(ctx.matches)
        const frontCrew = machines.find(crew => crew.slot < 3)
        const rearCrew = machines.find(isRear)
        if (!frontCrew || !rearCrew) return
        front = frontCrew
        rear = rearCrew
        ctx.show(front, 'combatStart', 'action', [front, rear])
      },
      reduce({ victim }) {
        if (victim !== front) return
        front = undefined
        return 2
      },
      attack({ attacker, firstAttack }) {
        if (attacker === rear && firstAttack) return 3
      },
    }
  },

  // 护架卸压
  'harbor-captain-mechanical-7': ctx => {
    let interceptBeat: number | undefined
    return {
      reduce(hit) {
        if (interceptBeat !== undefined || !interceptsNeighbor(ctx, hit)) return
        interceptBeat = hit.beat
        return 3
      },
      after({ beat, targetHit }) {
        if (beat === interceptBeat) ctx.settlement.repair = Math.min(2, targetHit.captainReduction)
      },
    }
  },
} satisfies Partial<Record<CaptainBattleSkillId, CaptainSkillFactory>>
