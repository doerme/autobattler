// Short mono samples, rendered once per variation at the game's audio rate.
export const soundLengths = {
  click: 80, confirm: 250, cancel: 150, rush: 180, hit: 220, heavy: 320, quick: 200,
  prepare: 450, block: 280, buff: 400, power: 550, spell: 450, equip: 450, summon: 450,
  death: 350, captainHit: 500,
} as const
export type Sound = keyof typeof soundLengths

export function synthesize(sound: Sound, variation: number, rate: number) {
  const samples = new Float32Array(Math.round(rate * soundLengths[sound] / 1000))
  const pitch = [1, 1.048, 0.957][variation]
  let seed = 9103 + variation * 137
  const tau = 2 * Math.PI

  // A struck resonator with an optional initial pitch drop.
  function tone(start: number, hz: number, level: number, decay: number, drop = 0, attack = 0.002) {
    const first = Math.round(start * rate)
    for (let i = first; i < samples.length; i++) {
      const t = (i - first) / rate
      const cycles = pitch * (hz * t + drop * 0.024 * (1 - Math.exp(-t / 0.024)))
      samples[i] += level * Math.sin(tau * cycles) * Math.min(1, t / attack) * Math.exp(-t / decay)
    }
  }

  // Band-limited noise with independent rise and fall for air, card and impact textures.
  function noise(start: number, low: number, high: number, level: number, decay: number, attack = 0.001) {
    const first = Math.round(start * rate)
    const fast = 1 - Math.exp(-tau * high / rate)
    const slow = 1 - Math.exp(-tau * low / rate)
    let top = 0, bottom = 0
    for (let i = first; i < samples.length; i++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
      const white = seed / 2147483648 - 1
      top += fast * (white - top)
      bottom += slow * (white - bottom)
      const t = (i - first) / rate
      samples[i] += level * (top - bottom) * Math.min(1, t / attack) * Math.exp(-Math.max(0, t - attack) / decay)
    }
  }

  function chime(start: number, hz: number, level: number, decay: number) {
    tone(start, hz, level, decay, 0, 0.008)
    tone(start, hz * 2.01, level * 0.38, decay * 0.65)
    tone(start, hz * 3.94, level * 0.13, decay * 0.4)
  }
  function metal(start: number, hz: number, level: number) {
    for (const ratio of [1, 1.47, 2.31, 3.75]) {
      tone(start, hz * ratio, level / ratio, 0.085 / Math.sqrt(ratio), 9)
    }
  }

  switch (sound) {
    case 'click':
      noise(0, 850, 6300, 0.24, 0.008)
      tone(0, 644, 0.13, 0.015, 150)
      tone(0.003, 1260, 0.07, 0.009)
      tone(0.012, 349, 0.08, 0.017, 73)
      break
    case 'confirm':
      noise(0, 600, 6200, 0.26, 0.015)
      metal(0, 587, 0.105)
      chime(0.018, 440, 0.105, 0.072)
      chime(0.047, 880, 0.08, 0.065)
      chime(0.075, 1175, 0.063, 0.055)
      break
    case 'cancel':
      chime(0, 659, 0.11, 0.031)
      chime(0.045, 440, 0.124, 0.038)
      break
    case 'rush':
      noise(0, 130, 1100, 0.39, 0.042, 0.046)
      noise(0.016, 780, 5700, 0.13, 0.027, 0.04)
      tone(0, 145, 0.072, 0.086, 230, 0.06)
      break
    case 'hit':
    case 'heavy':
    case 'quick': {
      const heavy = sound === 'heavy'
      const quick = sound === 'quick'
      const root = heavy ? 70 : quick ? 154 : 104
      noise(0, 330, quick ? 8400 : 3700, 0.55, quick ? 0.022 : 0.032)
      noise(0.009, 90, 1250, 0.54, 0.049)
      tone(0, root, heavy ? 0.34 : 0.27, heavy ? 0.095 : 0.056, 190)
      tone(0.004, root * 1.67, 0.14, 0.042, 92)
      if (heavy) {
        metal(0.013, 382, 0.15)
        noise(0.052, 150, 800, 0.32, 0.058)
        tone(0.055, 138, 0.11, 0.065, 17)
      } else if (!quick) {
        tone(0.008, 431, 0.125, 0.03, 43)
        noise(0.026, 820, 4300, 0.21, 0.019)
      }
      if (quick) {
        noise(0.012, 2800, 8000, 0.18, 0.031, 0.016)
        tone(0.007, 925, 0.08, 0.029, 490)
      }
      break
    }
    case 'prepare':
      for (let i = 0; i < 5; i++) {
        noise(i * 0.034, 470, 5300, 0.31, 0.009)
        tone(i * 0.034, 250 + i * 47, 0.115, 0.014, 110)
      }
      chime(0.07, 294, 0.112, 0.13)
      chime(0.14, 440, 0.098, 0.105)
      chime(0.21, 587, 0.09, 0.084)
      break
    case 'block':
      noise(0, 1400, 8900, 0.38, 0.018)
      metal(0, 778, 0.154)
      metal(0.009, 523, 0.083)
      tone(0.006, 179, 0.17, 0.048, 38)
      break
    case 'buff':
      for (const [i, hz] of [587, 740, 880, 1175].entries()) chime(i * 0.066, hz, 0.103, 0.072)
      break
    case 'power':
      noise(0, 270, 2700, 0.31, 0.057, 0.184)
      tone(0, 440, 0.17, 0.24, -310, 0.16)
      tone(0.176, 147, 0.185, 0.12, 65)
      for (const [i, hz] of [587, 880, 1175, 1760].entries()) chime(0.18 + i * 0.036, hz, 0.114, 0.105)
      break
    case 'spell':
    case 'summon':
    case 'equip':
      noise(0, 1400, 8000, 0.24, 0.019, 0.024)
      noise(0.045, 450, 4300, 0.38, 0.026, 0.014)
      tone(0.053, 222, 0.132, 0.034, 100)
      if (sound === 'equip') metal(0.096, 659, 0.138)
      if (sound === 'summon') {
        noise(0.063, 150, 1500, 0.35, 0.067, 0.105)
        tone(0.081, 294, 0.13, 0.18, -197, 0.072)
      }
      chime(0.096, sound === 'summon' ? 440 : 587, 0.11, 0.094)
      chime(0.163, sound === 'equip' ? 988 : 880, 0.094, 0.103)
      chime(0.232, 1175, 0.071, 0.082)
      break
    case 'death':
      tone(0, 67, 0.247, 0.105, 162)
      noise(0, 90, 1800, 0.54, 0.104)
      for (const [i, at] of [0, 0.023, 0.046, 0.091, 0.166].entries()) {
        noise(at, 800, 5650, 0.31 - i * 0.05, 0.017)
        tone(at, 507 - i * 66, 0.087, 0.024, 130)
      }
      break
    case 'captainHit':
      noise(0, 260, 4900, 0.59, 0.046)
      noise(0.014, 60, 980, 0.64, 0.122)
      tone(0, 57, 0.36, 0.166, 238)
      tone(0.006, 112, 0.172, 0.12, 82)
      tone(0.066, 82, 0.116, 0.123, 38)
      break
  }
  for (let i = 0; i < samples.length; i++) {
    samples[i] *= Math.min(1, (samples.length - 1 - i) / (rate * 0.012))
  }
  return samples
}
