import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import test from 'node:test'
import { getContent, parseContent, units } from '@autobattler/content'
import cast from '../../../packages/content/src/crew-voices.json' with { type: 'json' }
import { createCrewVoices, crewVoiceUrl, deployedCrew } from './crew-voices.ts'

test('each playable card has its own character, line and bundled recording', () => {
  const ids = Object.values(units).filter(unit => !unit.attachment).map(unit => unit.id).sort()
  assert.equal(ids.length, 349)
  assert.deepEqual(Object.keys(cast).sort(), ids)
  const files = readdirSync(new URL('./assets/voices/', import.meta.url)).filter(file => file.endsWith('.mp3'))
  assert.deepEqual(files.sort(), ids.map(id => `${id}.mp3`).sort())
  const lines = new Set<string>()
  const recordings = new Set<string>()
  for (const [id, row] of Object.entries(cast)) {
    assert.equal(units[id].name, row.name)
    assert.ok(units[id].assignment, id)
    assert.ok(Number.isInteger(row.speaker) && row.speaker >= 3 && row.speaker <= 102 && row.speed > 0, id)
    const words = row.text.replace(/[\s\p{P}]/gu, '')
    assert.ok(words && !lines.has(words), row.text)
    lines.add(words)
    const audio = readFileSync(new URL(crewVoiceUrl(id)))
    assert.ok(audio.length > 4000 && (audio.toString('ascii', 0, 3) === 'ID3' || audio[0] === 255), id)
    const hash = createHash('sha256').update(audio).digest('hex')
    assert.ok(!recordings.has(hash), id)
    recordings.add(hash)
  }
})

test('different titles cannot disguise a repeated crew or captain name', () => {
  const catalog = structuredClone(getContent())
  catalog.buddies[0].name = `新搭档·${catalog.heroes[0].name.split('·')[1]}`
  assert.throws(() => parseContent(catalog), /Duplicate character name/)
  catalog.buddies[0].name = '新搭档'
  assert.throws(() => parseContent(catalog), /Missing character name/)
})

test('only direct recruitment and deploying a held instance select a voice', () => {
  const inventory = {
    shop: [null, { id: 'offer', unitId: 'shop-card' }],
    bench: [{ id: 'instance', unitId: 'partner', keywords: [], attack: 2, health: 4, golden: false }],
  }
  const direct = { type: 'BuyAndPlayUnit', slot: 1, offerId: 'offer', playSlot: 4 } as const
  const held = { type: 'PlayUnit', unitId: 'instance', slot: 0 } as const
  assert.equal(deployedCrew(direct, inventory), 'shop-card')
  assert.equal(deployedCrew(held, inventory), 'partner')
  for (const command of [
    { ...direct, offerId: 'old' }, { ...direct, magnetic: true }, { ...held, magnetic: true },
    { ...held, unitId: 'missing' }, { ...held, type: 'MoveUnit' }, { type: 'BuyUnit', slot: 1, offerId: 'offer' },
    { type: 'SellUnit', unitId: 'instance' }, { type: 'BuyBuddy' }, { type: 'Ready' },
  ] as const) assert.equal(deployedCrew(command, inventory), undefined)
})

function fixture() {
  const loads: string[] = []
  const levels: number[] = []
  const fades: number[][] = []
  const sources: { stopAt?: number; onended(): void }[] = []
  let release!: (response: Response) => void
  const slow = new Promise<Response>(resolve => { release = resolve })
  const music = { gain: { setTargetAtTime(value: number) { levels.push(value) } } }
  const ctx = {
    state: 'running', currentTime: 3, decodeAudioData: async () => ({}),
    createGain: () => ({
      gain: {
        setValueAtTime() { return this },
        linearRampToValueAtTime(value: number, time: number) { fades.push([value, time]) },
      },
      connect() {},
    }),
    createBufferSource: () => ({
      onended() {}, stopAt: undefined as number | undefined,
      connect: (node: GainNode) => node,
      start() { sources.push(this) },
      stop(time = 0) { this.stopAt = time },
    }),
  }
  const player = createCrewVoices(ctx as unknown as AudioContext, music as unknown as GainNode, async url => {
    const id = new URL(String(url)).pathname.split('/').at(-1)!
    loads.push(id)
    if (id === 'slow.mp3') return slow
    if (id === 'missing.mp3') return new Response(null, { status: 404 })
    return new Response('audio')
  })
  return { player, ctx, sources, levels, fades, loads, release }
}

test('the newest speaker takes over in 80 ms and only the final end releases the music', async () => {
  const { player, sources, levels, fades, loads } = fixture()
  player.preload(['first', 'first', 'second'])
  await player.play('first')
  await player.play('second')
  assert.deepEqual(loads, ['first.mp3', 'second.mp3'])
  assert.deepEqual(fades, [[0, 3.08]])
  assert.equal(sources[0].stopAt, 3.08)
  sources[0].onended()
  assert.ok(levels.at(-1)! < 1)
  sources[1].onended()
  assert.equal(levels.at(-1), 1)
  player.preload(['second'])
  player.preload(['first'])
  assert.equal(loads.length, 3)
})

test('stop or a newer command invalidates pending speech, failed requests can retry', async () => {
  for (const interrupt of ['stop', 'replace', 'suspend']) {
    const { player, ctx, sources, release, levels, loads } = fixture()
    const delayed = player.play('slow')
    if (interrupt === 'stop') player.stop()
    if (interrupt === 'replace') await player.play('other')
    if (interrupt === 'suspend') ctx.state = 'suspended'
    release(new Response('audio'))
    await delayed
    assert.equal(sources.length, interrupt === 'replace' ? 1 : 0)
    player.stop()
    assert.ok(sources.every(source => source.stopAt === 0))
    assert.equal(levels.at(-1), 1)
    await player.play('missing')
    await player.play('missing')
    assert.equal(loads.filter(name => name === 'missing.mp3').length, 2)
  }
})
