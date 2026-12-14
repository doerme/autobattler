import home from './assets/music/home.mp3'
import recruit from './assets/music/recruit.mp3'
import combat from './assets/music/combat.mp3'
import { createCrewVoices } from './crew-voices'
import { createSoundPlayer } from './sound-effects'
import type { Sound } from './sound-design'

const tracks = { home, recruit, combat }
type Track = keyof typeof tracks
const muteKey = 'autobattler-music-muted'
const effectsKey = 'autobattler-effects-muted'

function buttonSound(button: Element): Sound {
  if (button.matches('#create-room, #new-room, #start, #confirm-hero, #ready, #guide-start')) return 'confirm'
  if (button.matches('form[method="dialog"] button[type="submit"], #unit-popover-close, #cancel-placement, #dismiss-error, #guide-coach-pause, #guide-stop, #use-hero-power[data-state="targeting"]')) return 'cancel'
  return 'click'
}

export function createGameAudio(musicButton: HTMLButtonElement, effectsButton: HTMLButtonElement) {
  const buffers = new Map<Track, Promise<AudioBuffer>>()
  let context: AudioContext | undefined
  let musicBus: GainNode | undefined
  let effects: ReturnType<typeof createSoundPlayer> | undefined
  let voices: ReturnType<typeof createCrewVoices> | undefined
  let recruits: string[] = []
  let playing: { track: Track; source: AudioBufferSourceNode; gain: GainNode } | undefined
  let track: Track = 'home'
  let round = 1
  let muted = false
  let effectsMuted = false
  let audibleSince = 0
  try {
    muted = localStorage.getItem(muteKey) === 'true'
    // Respect an existing mute until the player sets separate preferences.
    effectsMuted = (localStorage.getItem(effectsKey) ?? String(muted)) === 'true'
  } catch {
    // The toggle still works for this page when storage is blocked.
  }

  function updateButton(button: HTMLButtonElement, off: boolean) {
    button.disabled = false
    button.setAttribute('aria-pressed', String(!off))
    button.title = (off ? '开启' : '关闭') + button.getAttribute('aria-label')
  }

  function load(ctx: AudioContext, name: Track) {
    const cached = buffers.get(name)
    if (cached) return cached
    const buffer = fetch(tracks[name]).then(async response => {
      if (!response.ok) throw new Error(`Music request failed (${response.status})`)
      return ctx.decodeAudioData(await response.arrayBuffer())
    }).catch(error => {
      buffers.delete(name)
      throw error
    })
    buffers.set(name, buffer)
    return buffer
  }

  async function play(ctx: AudioContext, name: Track) {
    const buffer = await load(ctx, name)
    // A slow download can finish after a skip, reconnect or mute.
    if (!musicBus || name !== track || muted || document.hidden || playing?.track === name) return
    const now = ctx.currentTime
    if (playing) {
      const level = playing.gain.gain
      const volume = level.value
      level.cancelScheduledValues(now)
      level.setValueAtTime(volume, now).linearRampToValueAtTime(0, now + 0.7)
      playing.source.stop(now + 0.7)
    }
    const source = ctx.createBufferSource()
    source.buffer = buffer
    source.loop = true
    const gain = ctx.createGain()
    gain.gain.setValueAtTime(0, now).linearRampToValueAtTime(1, now + 0.45)
    source.connect(gain).connect(musicBus)
    // Both gameplay loops have four eight-bar phrases.
    const phrase = name === 'home' ? 0 : (round - 1) % 4
    source.start(now, phrase * buffer.duration / 4)
    playing = { track: name, source, gain }
    if (name === 'recruit') {
      buffers.delete('home')
      void load(ctx, 'combat').catch(() => {}) // Retry on departure if preloading failed.
    }
  }

  async function sync(requested: Track) {
    if (!context) return
    if (musicBus) musicBus.gain.value = muted ? 0 : 0.5
    if (effectsMuted || document.hidden) effects?.stop()
    if (effectsMuted || document.hidden || requested !== 'recruit') voices?.stop()
    else voices?.preload(recruits)
    if ((muted && effectsMuted) || document.hidden) {
      await context.suspend()
      return
    }
    await context.resume()
    if (!muted && requested === track && playing?.track !== requested) await play(context, requested)
  }

  function refresh() {
    const requested = track
    void sync(requested).catch(error => {
      if (requested !== track || muted) return
      console.warn('Background music unavailable.', error)
      muted = true
      updateButton(musicButton, muted)
      if (musicBus) musicBus.gain.value = 0
    })
  }

  function unlock() {
    if (document.hidden || (muted && effectsMuted) || context?.state === 'running') return
    try {
      if (!context) {
        context = new AudioContext({ sampleRate: 32000 })
        musicBus = context.createGain()
        const musicLevel = context.createGain()
        musicBus.connect(musicLevel).connect(context.destination)
        voices = createCrewVoices(context, musicLevel)
        effects = createSoundPlayer(context)
      }
    } catch {
      musicButton.hidden = effectsButton.hidden = true
      muted = effectsMuted = true
      return
    }
    refresh()
  }

  function toggle(button: HTMLButtonElement) {
    if (button === musicButton) muted = !muted
    else {
      effectsMuted = !effectsMuted
      audibleSince = performance.now()
    }
    updateButton(button, button === musicButton ? muted : effectsMuted)
    try {
      localStorage.setItem(muteKey, String(muted))
      localStorage.setItem(effectsKey, String(effectsMuted))
    } catch {
      // Keep the in-memory preference.
    }
    if (context) refresh()
    else unlock()
    if (button === effectsButton && !effectsMuted) effects?.play('click')
  }
  function playEffect(sound: Sound, ageMs = 0) {
    if (effectsMuted || document.hidden || context?.state !== 'running') return
    if (performance.now() - ageMs >= audibleSince) effects?.play(sound)
  }
  function setRecruitVoices(ids?: string[]) {
    recruits = ids ?? []
    if (!ids) voices?.stop()
    voices?.preload(effectsMuted || document.hidden ? [] : recruits)
  }
  function playCrewVoice(id: string) {
    if (track === 'recruit' && !effectsMuted && !document.hidden && context?.state === 'running') void voices?.play(id)
  }
  updateButton(musicButton, muted)
  updateButton(effectsButton, effectsMuted)
  musicButton.addEventListener('click', () => toggle(musicButton))
  effectsButton.addEventListener('click', () => toggle(effectsButton))
  // Window capture has already suppressed synthetic clicks following a drag.
  document.addEventListener('click', event => {
    if (!event.isTrusted || event.defaultPrevented || document.hidden) return
    const button = event.target instanceof Element ? event.target.closest('button, summary') : null
    if (button === musicButton || button === effectsButton) return
    unlock()
    if (button && !effectsMuted && !button.matches(':disabled, [aria-disabled="true"]')) effects?.play(buttonSound(button))
  }, true)
  document.addEventListener('keydown', event => {
    if (event.target !== musicButton && event.target !== effectsButton) unlock()
  }, true)
  document.addEventListener('pointerup', event => {
    if (event.isTrusted && event.target !== musicButton && event.target !== effectsButton) unlock()
  }, true)
  document.addEventListener('cancel', event => {
    if (event.target instanceof HTMLDialogElement) playEffect('cancel')
  }, true)
  document.addEventListener('visibilitychange', () => {
    audibleSince = performance.now()
    refresh()
  })

  function syncMusic(next: Track, nextRound = 1) {
    round = nextRound
    if (next === track) return
    if (track === 'combat') effects?.stop(true)
    track = next
    refresh()
  }
  return { syncMusic, playEffect, setRecruitVoices, playCrewVoice, stopBattleSounds: () => effects?.stop(true) }
}
