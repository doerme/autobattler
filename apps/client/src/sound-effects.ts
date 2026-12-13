import type { CrewRole, VoyageAction } from '@autobattler/content'
import type { UnitEffect } from '@autobattler/protocol'
import { synthesize } from './sound-design.ts'
import type { Sound } from './sound-design.ts'

const attackSoundNames = new Set<Sound>(['hit', 'heavy', 'quick'])

export function attackSound(role: CrewRole | undefined): Sound {
  if (role === 'guard' || role === 'repair') return 'heavy'
  if (role === 'striker' || role === 'lookout') return 'quick'
  return 'hit'
}

export function tacticSound(action?: VoyageAction): Sound {
  if (action?.kind === 'equip') return 'equip'
  if (action?.kind === 'dispatch') return 'summon'
  return 'spell'
}

export function effectSound(effect: UnitEffect): Sound {
  switch (effect.trigger) {
    case 'combatStart': return 'prepare'
    case 'onAttacked': case 'shield': case 'heroImmune': return 'block'
    case 'heroPower': return 'power'
    case 'magnetic': return 'equip'
    case 'reborn': case 'onReborn': return 'summon'
    default: return effect.outcome === 'buff' ? 'buff' : effect.outcome === 'summon' ? 'summon' : 'spell'
  }
}

function isButton(sound: Sound) {
  return sound === 'click' || sound === 'confirm' || sound === 'cancel'
}

function priority(sound: Sound) {
  if (sound === 'captainHit') return 3
  if (attackSoundNames.has(sound) || sound === 'block') return 2
  return sound === 'rush' || sound === 'click' ? 0 : 1
}

export function createSoundPlayer(ctx: AudioContext) {
  const output = ctx.createGain()
  output.gain.value = 0.68
  // Limit only the effects bus, leaving headroom for the music crossfade.
  const limiter = ctx.createWaveShaper()
  limiter.curve = Float32Array.from({ length: 1025 }, (_, i) => 0.52 * Math.tanh((i / 512 - 1) / 0.52))
  output.connect(limiter).connect(ctx.destination)

  const buffers = new Map<string, AudioBuffer>()
  const variants = new Map<Sound, number>()
  const lastStart = new Map<Sound, number>()
  const voices = new Map<AudioBufferSourceNode, Sound>()

  function play(sound: Sound) {
    const now = ctx.currentTime
    if (!isButton(sound) && now - (lastStart.get(sound) ?? -1) < 0.08) return
    if (voices.size >= 8) {
      let victim: AudioBufferSourceNode | undefined
      let lowest = priority(sound)
      for (const [source, name] of voices) {
        if (priority(name) < lowest) {
          victim = source
          lowest = priority(name)
        }
      }
      if (!victim) return
      victim.stop()
      voices.delete(victim)
    }
    const variant = variants.get(sound) ?? 0
    if (isButton(sound) || sound === 'rush' || attackSoundNames.has(sound)) variants.set(sound, (variant + 1) % 3)
    const key = sound + variant
    let buffer = buffers.get(key)
    if (!buffer) {
      const samples = synthesize(sound, variant, ctx.sampleRate)
      buffer = ctx.createBuffer(1, samples.length, ctx.sampleRate)
      buffer.copyToChannel(samples, 0)
      buffers.set(key, buffer)
    }
    const source = ctx.createBufferSource()
    source.buffer = buffer
    source.connect(output)
    source.onended = () => voices.delete(source)
    source.start()
    voices.set(source, sound)
    lastStart.set(sound, now)
  }

  function stop(keepButtons = false) {
    for (const [source, sound] of voices) {
      if (keepButtons && isButton(sound)) continue
      source.stop()
      voices.delete(source)
    }
    lastStart.clear()
  }
  return { play, stop }
}
