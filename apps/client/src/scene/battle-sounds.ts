import { units } from '@autobattler/content'
import type { BattleView, CombatEvent } from '@autobattler/protocol'
import type { Sound } from '../sound-design.ts'
import { attackSound, effectSound } from '../sound-effects.ts'
import { IMPACT } from './battle-presentation.ts'

export const ATTACK_GUST_AT = 0.29

interface SoundCue {
  time: number
  sound: Sound
}

interface BattleTiming {
  intro: number
  beatMs: number
  attacks: readonly (Extract<CombatEvent, { type: 'Attack' }> | undefined)[]
  cues: readonly { time: number; event: CombatEvent }[]
  impactAt?: number
}

// Consume cues on the same frame clock as the scene. No wall-clock timers survive a skip.
export function battleSounds(battle: BattleView, timing: BattleTiming, offset: number,
  emit: (sound: Sound, ageMs: number) => void) {
  const sounds: SoundCue[] = []
  const attackers = new Map([...battle.left, ...battle.right].flatMap(unit => unit ? [[unit.id, unit.unitId] as const] : []))
  for (const { time, event } of timing.cues) {
    if (event.type === 'Summon') attackers.set(event.unit.id, event.unit.unitId)
    if (event.type === 'Effect') sounds.push({ time, sound: event.effect.heroId ? 'power' : effectSound(event.effect) })
    if (event.type === 'Death') sounds.push({ time, sound: 'death' })
    if (event.type === 'ShieldBroken') sounds.push({ time, sound: 'block' })
  }
  // Damage can occur twice (exchange) or never (full block) on a single attack.
  timing.attacks.forEach((attack, beat) => {
    if (!attack) return
    const role = units[attackers.get(attack.attackerId) ?? '']?.voyage.role
    const start = timing.intro + beat * timing.beatMs
    sounds.push({ time: start + ATTACK_GUST_AT * timing.beatMs, sound: 'rush' },
      { time: start + IMPACT * timing.beatMs, sound: attackSound(role) })
  })
  if (timing.impactAt !== undefined) sounds.push({ time: timing.impactAt, sound: 'captainHit' })
  sounds.sort((a, b) => a.time - b.time)

  let cursor = 0
  return (time: number, speed: number) => {
    while (cursor < sounds.length && sounds[cursor].time <= time) {
      const cue = sounds[cursor++]
      const age = (time - cue.time) / speed
      if (cue.time > offset && age < 100) emit(cue.sound, age)
    }
  }
}
