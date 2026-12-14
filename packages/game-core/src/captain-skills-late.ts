import type { CaptainBattleSkillId } from '@autobattler/content'
import { isAlive, isRear, role } from './captain-battle.ts'
import type { CaptainContext, CaptainHit, CaptainSkillFactory, Crew, Exchange } from './captain-battle.ts'

function nextHitShield() {
  const ready = new Set<Crew>()
  return {
    grant(targets: Crew[]) {
      for (const target of targets) ready.add(target)
    },
    reduce({ victim }: CaptainHit) {
      if (ready.delete(victim)) return 2
    },
  }
}

function fallenAlly(ctx: CaptainContext, { attacker, target }: Exchange): Crew | undefined {
  if (target.unit.health === 0 && ctx.matches(target)) return target
  if (attacker.unit.health === 0 && ctx.matches(attacker)) return attacker
}

function guardsNeighbor(ctx: CaptainContext, guard: Crew, { closest, target }: Exchange): boolean {
  return target === guard && Math.abs(guard.slot - closest.slot) === 1 && ctx.matches(closest)
}

export const lateCaptainSkills = {
  // 并壳回击
  'harbor-captain-murloc-1': ctx => {
    const selected = ctx.selected!
    let neighbor: Crew | undefined
    return {
      start() {
        neighbor = ctx.at(selected.slot - 1)
        if (neighbor) ctx.buff(selected, [neighbor], 'combatStart', 0, 2)
      },
      counter({ target }) {
        if (target !== neighbor || !isAlive(selected)) return
        neighbor = undefined
        return 2
      },
    }
  },
  // 珠囊垫背
  'harbor-captain-murloc-3': ctx => {
    const selected = ctx.selected!
    const shield = nextHitShield()
    let neighbor: Crew | undefined
    return {
      start() {
        neighbor = ctx.at(selected.slot - 1)
        if (!neighbor) return
        shield.grant([neighbor])
        ctx.show(selected, 'combatStart', 'action', [neighbor])
      },
      reduce: shield.reduce,
      after(exchange) {
        if (neighbor && fallenAlly(ctx, exchange) === neighbor && isAlive(selected)) {
          ctx.buff(neighbor, [selected], 'onAllyDeath', 3, 0)
        }
      },
    }
  },
  // 接筒续送
  'harbor-captain-murloc-5': ctx => {
    const selected = ctx.selected!
    return {
      after(exchange) {
        if (fallenAlly(ctx, exchange) !== selected) return
        const carrier = ctx.at(selected.slot - 1) ?? ctx.at(selected.slot + 1)
        if (!carrier) return
        ctx.buff(selected, [carrier], 'deathrattle', 0, 2)
        ctx.settlement.cargoCarrierId = carrier.unit.id
      },
    }
  },
  // 壳墙连排
  'harbor-captain-murloc-6': ctx => {
    const shield = nextHitShield()
    return {
      start() {
        let longest: Crew[] = []
        let current: Crew[] = []
        for (const crew of ctx.allies().filter(ctx.matches)) {
          if (current.at(-1)?.slot !== crew.slot - 1) current = []
          current.push(crew)
          if (current.length > longest.length) longest = current
        }
        if (longest.length < 2) return
        const first = longest[0]
        const endpoints = [first, longest[longest.length - 1]]
        shield.grant(endpoints)
        ctx.show(first, 'combatStart', 'action', endpoints)
      },
      reduce: shield.reduce,
    }
  },

  // 后舱伏潮
  'harbor-captain-naga-2': ctx => {
    const selected = ctx.selected!
    let ready = false
    return {
      start() {
        if (!isRear(selected)) return
        ctx.buff(selected, [selected], 'combatStart', 0, 2)
        ready = true
      },
      counter({ target }) {
        if (target !== selected || !ready) return
        ready = false
        return 3
      },
    }
  },
  // 双舱回流
  'harbor-captain-naga-4': ctx => {
    const shield = nextHitShield()
    let seventh: Crew | undefined
    return {
      start() {
        const sixth = ctx.at(5)
        const rear = ctx.at(6)
        if (!sixth || !rear) return
        shield.grant([sixth])
        seventh = rear
        ctx.show(sixth, 'combatStart', 'action', [sixth, seventh])
      },
      reduce: shield.reduce,
      attack({ attacker, firstAttack }) {
        if (attacker === seventh && firstAttack) return 3
      },
    }
  },
  // 迎浪扎索
  'harbor-captain-naga-5': ctx => {
    const selected = ctx.selected!
    let intercepted = false
    let ready = false
    return {
      reduce({ blow, closest, victim }) {
        if (intercepted || blow !== 'intercept' || closest !== selected || !ctx.matches(victim)) return
        intercepted = true
        ready = true
        return 2
      },
      attack({ attacker, target }) {
        if (attacker !== selected || !ready) return
        ready = false
        ctx.weaken(selected, target, 'onAttack', 2)
      },
    }
  },
  // 深槽穿阵
  'harbor-captain-naga-9': ctx => ({
    bypass({ attacker, closest, guarded, firstAttack }) {
      if (attacker === ctx.selected && firstAttack && isRear(attacker) && closest !== guarded) return 3
    },
  }),

  // 借风齐发
  'harbor-captain-pirate-1': ctx => ({
    initiative: 1,
    after({ beat, attacker }) {
      if (beat !== 0) return
      const ally = ctx.allies().find(crew => crew.side === attacker.side && crew !== attacker && ctx.matches(crew))
      if (ally) ctx.buff(attacker, [ally], 'afterAttack', 2, 0)
    },
  }),
  // 抢风破阵
  'harbor-captain-pirate-3': ctx => {
    const selected = ctx.selected!
    return {
      attack({ beat, attacker }) {
        if (beat === 0 && attacker === selected) return 2
      },
      after({ beat, attacker, target }) {
        if (beat === 0 && attacker === selected && isAlive(target)) ctx.weaken(selected, target, 'afterAttack', 2)
      },
    }
  },
  // 同帆掩护
  'harbor-captain-pirate-4': ctx => {
    const selected = ctx.selected!
    let used = false
    return {
      start() {
        ctx.buff(selected, [selected], 'combatStart', 0, 1)
      },
      after({ attacker, target }) {
        if (used || target.unit.health !== 0 || attacker === selected || !ctx.matches(attacker) || !isAlive(selected)) return
        used = true
        ctx.buff(attacker, [selected], 'onAllyKill', 0, 3)
      },
    }
  },
  // 递帆加速
  'harbor-captain-pirate-8': ctx => {
    const selected = ctx.selected!
    let ready: Crew | undefined
    return {
      after({ attacker, firstAttack }) {
        if (!firstAttack || attacker !== selected || !isAlive(selected)) return
        ready = ctx.at(selected.slot - 1)
        if (ready) ctx.show(selected, 'afterAttack', 'action', [ready])
      },
      attack({ attacker }) {
        if (attacker !== ready) return
        ready = undefined
        return 3
      },
    }
  },

  // 晶轨迎击
  'harbor-captain-quilboar-2': ctx => {
    const selected = ctx.selected!
    let interceptBeat: number | undefined
    return {
      counter(exchange) {
        if (interceptBeat !== undefined || !guardsNeighbor(ctx, selected, exchange)) return
        interceptBeat = exchange.beat
        return 2
      },
      reduce({ beat, victim, blow }) {
        if (beat === interceptBeat && victim === selected && blow === 'intercept') return 2
      },
    }
  },
  // 加轨托底
  'harbor-captain-quilboar-3': ctx => {
    const selected = ctx.selected!
    return {
      start() {
        if (ctx.neighbors(selected).some(ally => role(ally).role === 'rigger')) {
          ctx.buff(selected, [selected], 'combatStart', 0, 2)
        }
      },
      attack({ attacker, target, firstAttack }) {
        if (attacker === selected && firstAttack && role(target).role === 'guard') return 2
      },
    }
  },
  // 阵墙传力
  'harbor-captain-quilboar-9': ctx => {
    const selected = ctx.selected!
    const shield = nextHitShield()
    let used = false
    return {
      reduce: shield.reduce,
      after({ attacker, target, targetHit, counterHit }) {
        const hit = target === selected ? targetHit : attacker === selected ? counterHit : undefined
        if (used || !hit?.crewReduction || !isAlive(selected)) return
        used = true
        const neighbors = ctx.neighbors(selected)
        if (!neighbors.length) return
        shield.grant(neighbors)
        ctx.show(selected, 'onDamage', 'action', neighbors)
      },
    }
  },

  // 冷灯接力
  'harbor-captain-undead-1': ctx => {
    let used = false
    return {
      after(exchange) {
        if (used) return
        const fallen = fallenAlly(ctx, exchange)
        if (!fallen) return
        used = true
        const rear = ctx.allies().findLast(crew => isRear(crew) && ctx.matches(crew))
        if (rear) ctx.buff(fallen, [rear], 'onAllyDeath', 3, isRear(fallen) ? 0 : 2)
      },
    }
  },
  // 替身护灯
  'harbor-captain-undead-2': ctx => {
    const selected = ctx.selected!
    let interceptBeat: number | undefined
    let ready: Crew | undefined
    return {
      counter(exchange) {
        if (interceptBeat !== undefined || !guardsNeighbor(ctx, selected, exchange)) return
        interceptBeat = exchange.beat
        ctx.buff(selected, [exchange.closest], 'onAttacked', 2, 0)
      },
      after({ beat, closest }) {
        if (beat === interceptBeat && !isAlive(selected) && isAlive(closest)) ready = closest
      },
      attack({ attacker }) {
        if (attacker !== ready) return
        ready = undefined
        return 2
      },
    }
  },
  // 遗灯分护
  'harbor-captain-undead-6': ctx => {
    const selected = ctx.selected!
    return {
      after(exchange) {
        if (fallenAlly(ctx, exchange) !== selected) return
        const ahead = ctx.at(selected.slot - 1)
        const behind = ctx.at(selected.slot + 1)
        if (ahead) ctx.buff(selected, [ahead], 'deathrattle', 2, 0)
        if (behind) ctx.buff(selected, [behind], 'deathrattle', 0, 3)
      },
    }
  },
  // 半灯守位
  'harbor-captain-undead-8': ctx => {
    const selected = ctx.selected!
    const shield = nextHitShield()
    let used = false
    return {
      initiative: 1,
      reduce: shield.reduce,
      after(exchange) {
        if (used || !isAlive(selected)) return
        const fallen = fallenAlly(ctx, exchange)
        if (!fallen || fallen === selected) return
        used = true
        const behind = ctx.at(selected.slot + 1)
        const targets = behind ? [selected, behind] : [selected]
        shield.grant(targets)
        ctx.show(fallen, 'onAllyDeath', 'action', targets)
      },
    }
  },
} satisfies Partial<Record<CaptainBattleSkillId, CaptainSkillFactory>>
