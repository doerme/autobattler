import type { Command, LobbyCommand, Snapshot } from '@autobattler/protocol'

type Inventory = Pick<Snapshot['you'], 'shop' | 'bench'>

export function deployedCrew(command: Command | LobbyCommand, inventory: Inventory): string | undefined {
  if (command.type === 'BuyAndPlayUnit' && !command.magnetic) {
    const offer = inventory.shop[command.slot]
    if (offer?.id === command.offerId) return offer.unitId
  }
  if (command.type === 'PlayUnit' && !command.magnetic) {
    return inventory.bench.find(unit => unit.id === command.unitId)?.unitId
  }
}

export function crewVoiceUrl(unitId: string) {
  return new URL(`./assets/voices/${unitId}.mp3`, import.meta.url).href
}

export function createCrewVoices(ctx: AudioContext, musicLevel: GainNode, request = fetch) {
  const buffers = new Map<string, Promise<AudioBuffer>>()
  const playing = new Set<AudioBufferSourceNode>()
  let current: { source: AudioBufferSourceNode; volume: GainNode } | undefined
  let generation = 0

  function load(id: string) {
    const existing = buffers.get(id)
    if (existing) return existing
    const buffer = request(crewVoiceUrl(id)).then(async response => {
      if (!response.ok) throw new Error(`Voice request failed (${response.status})`)
      return ctx.decodeAudioData(await response.arrayBuffer())
    }).catch(error => {
      if (buffers.get(id) === buffer) buffers.delete(id)
      throw error
    })
    buffers.set(id, buffer)
    return buffer
  }

  function preload(ids: readonly string[]) {
    const visible = new Set(ids)
    for (const id of buffers.keys()) if (!visible.has(id)) buffers.delete(id)
    for (const id of visible) void load(id).catch(() => {})
  }

  function duck(speaking: boolean) {
    musicLevel.gain.setTargetAtTime(speaking ? 0.46 : 1, ctx.currentTime, speaking ? 0.025 : 0.09)
  }

  function stop() {
    generation++
    current = undefined
    for (const source of playing) source.stop()
    playing.clear()
    duck(false)
  }

  async function play(id: string) {
    const ticket = ++generation
    const requested = performance.now()
    const now = ctx.currentTime
    if (current) {
      current.volume.gain.setValueAtTime(1, now).linearRampToValueAtTime(0, now + 0.08)
      current.source.stop(now + 0.08)
      current = undefined
    }
    const buffer = await load(id).catch(() => undefined)
    if (!buffer || ticket !== generation || ctx.state !== 'running' || performance.now() - requested > 600) return
    const source = ctx.createBufferSource()
    const volume = ctx.createGain()
    source.buffer = buffer
    source.connect(volume).connect(ctx.destination)
    source.onended = () => {
      if (current?.source === source) current = undefined
      if (playing.delete(source) && !playing.size) duck(false)
    }
    current = { source, volume }
    playing.add(source)
    duck(true)
    source.start()
  }

  return { preload, play, stop }
}
