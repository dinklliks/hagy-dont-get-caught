import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  LATE_PLAY,
  MUTE_KEY,
  SLOT_GENERIC,
  createAudio,
  genericUrl,
  loadMuted,
  resolveSlot,
  saveMuted,
  slotsForStep,
  voiceUrl,
} from '../src/audio.ts'
import type { AudioHost, ClipStatus, SoundEngine, SoundSlot, VoicePack } from '../src/audio.ts'
import { CONTENT } from '../src/content.ts'
import { createRng } from '../src/game/rng.ts'
import { createGame } from '../src/game/sim.ts'
import { BASE_REFEREE } from '../src/game/tuning.ts'
import type { GameState } from '../src/game/types.ts'
import type { KeyValueStorage } from '../src/storage.ts'

function memoryStorage(initial: Record<string, string> = {}): KeyValueStorage & { data: Map<string, string> } {
  const data = new Map(Object.entries(initial))
  return {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
    removeItem: (key) => void data.delete(key),
  }
}

const brokenStorage: KeyValueStorage = {
  getItem: () => {
    throw new Error('denied')
  },
  setItem: () => {
    throw new Error('quota')
  },
  removeItem: () => {},
}

describe('mute setting', () => {
  it('defaults to unmuted, with or without storage', () => {
    expect(loadMuted(memoryStorage())).toBe(false)
    expect(loadMuted(undefined)).toBe(false)
  })

  it('round-trips under hagy:muted', () => {
    const storage = memoryStorage()
    expect(MUTE_KEY).toBe('hagy:muted')
    saveMuted(true, storage)
    expect(storage.data.get(MUTE_KEY)).toBe('true')
    expect(loadMuted(storage)).toBe(true)
    saveMuted(false, storage)
    expect(loadMuted(storage)).toBe(false)
  })

  it('treats junk as unmuted and leaves the old game alone', () => {
    expect(loadMuted(memoryStorage({ [MUTE_KEY]: 'yes' }))).toBe(false)
    expect(loadMuted(memoryStorage({ 'chagai:muted': 'true' }))).toBe(false)
  })

  it('survives storage that throws or is missing', () => {
    expect(loadMuted(brokenStorage)).toBe(false)
    expect(() => saveMuted(true, brokenStorage)).not.toThrow()
    expect(() => saveMuted(true, undefined)).not.toThrow()
  })
})

describe('URLs', () => {
  it('builds generic and voice URLs under the base path', () => {
    expect(genericUrl('whistle-short', '/')).toBe('/sounds/generic/whistle-short.wav')
    expect(genericUrl('crowd-ooh', '/hagy-dont-get-caught/')).toBe('/hagy-dont-get-caught/sounds/generic/crowd-ooh.wav')
    expect(voiceUrl('shout-dani.m4a', '/x')).toBe('/x/sounds/voices/shout-dani.m4a')
    expect(voiceUrl(' /mom.mp3 ', '/')).toBe('/sounds/voices/mom.mp3')
  })
})

describe('resolveSlot', () => {
  const pack: VoicePack = { caught: 'hagy-caught.m4a', shout: 'shout.m4a' }
  const status =
    (value: ClipStatus | undefined) =>
    (_file: string): ClipStatus | undefined =>
      value

  it('plays the voice clip when it is ready or still loading', () => {
    expect(resolveSlot('caught', pack, status('ready'))).toEqual({ kind: 'voice', file: 'hagy-caught.m4a' })
    expect(resolveSlot('caught', pack, status('loading'))).toEqual({ kind: 'voice', file: 'hagy-caught.m4a' })
  })

  it('falls back to the generic sound when the clip failed or was never loaded', () => {
    expect(resolveSlot('caught', pack, status('failed'))).toEqual({ kind: 'generic', name: 'crowd-ooh' })
    expect(resolveSlot('caught', pack, status(undefined))).toEqual({ kind: 'generic', name: 'crowd-ooh' })
  })

  it('uses the generic sound for a slot with no clip, and silence when it has none', () => {
    expect(resolveSlot('whistle', pack, status('ready'))).toEqual({ kind: 'generic', name: 'whistle-short' })
    expect(resolveSlot('red-card', {}, status('ready'))).toEqual({ kind: 'generic', name: 'whistle-long' })
    expect(resolveSlot('shout', pack, status('failed'))).toBeNull()
    expect(resolveSlot('crowd-hush', {}, status('ready'))).toBeNull()
  })

  it('ignores a blank file name', () => {
    expect(resolveSlot('whistle', { whistle: '  ' }, status('ready'))).toEqual({
      kind: 'generic',
      name: 'whistle-short',
    })
  })
})

describe('slotsForStep', () => {
  const idle = createGame({ length: 60_000, referee: BASE_REFEREE }, createRng(1))
  const shouting: GameState = { ...idle, player: { kind: 'shouting', held: 0, unbanked: 0 } }

  it('sounds a shout when the player starts shouting, not while holding', () => {
    expect(slotsForStep(idle, shouting, [])).toEqual(['shout'])
    expect(slotsForStep(shouting, shouting, [])).toEqual([])
  })

  it('maps events to slots in order', () => {
    expect(slotsForStep(idle, idle, [{ type: 'warning' }])).toEqual(['crowd-hush'])
    expect(
      slotsForStep(idle, idle, [
        { type: 'caught', reason: 'shouting' },
        { type: 'card', card: 'yellow' },
      ]),
    ).toEqual(['caught', 'whistle'])
    expect(
      slotsForStep(idle, idle, [
        { type: 'caught', reason: 'notInnocent' },
        { type: 'card', card: 'red' },
        { type: 'matchOver', result: 'sentOff' },
      ]),
    ).toEqual(['caught', 'red-card'])
    expect(slotsForStep(idle, idle, [{ type: 'matchOver', result: 'survived' }])).toEqual(['final-whistle'])
    expect(slotsForStep(idle, idle, [{ type: 'foul', opponent: 0, points: 50 }])).toEqual(['foul'])
    expect(slotsForStep(idle, idle, [{ type: 'snitch', reason: 'shouting' }])).toEqual(['mom'])
    expect(slotsForStep(idle, idle, [{ type: 'glint' }])).toEqual(['glint'])
    expect(slotsForStep(idle, idle, [{ type: 'blame', teammate: 1, card: 'yellow' }])).toEqual(['blame'])
    expect(
      slotsForStep(idle, idle, [
        { type: 'flag', reason: 'notInnocent' },
        { type: 'caught', reason: 'notInnocent' },
        { type: 'card', card: 'yellow' },
      ]),
    ).toEqual(['flag', 'caught', 'whistle'])
    expect(
      slotsForStep(idle, idle, [
        { type: 'caught', reason: 'loud' },
        { type: 'card', card: 'yellow' },
      ]),
    ).toEqual(['heard', 'caught', 'whistle'])
    expect(slotsForStep(idle, idle, [{ type: 'varCheck' }])).toEqual(['var'])
    // VAR's late card sounds as any catch: no 'heard', even for a long shout.
    expect(
      slotsForStep(idle, idle, [
        { type: 'var', offence: 'longShout' },
        { type: 'caught', reason: 'var' },
        { type: 'card', card: 'yellow' },
      ]),
    ).toEqual(['caught', 'whistle'])
  })

  it('only sounds a bank that scored', () => {
    expect(slotsForStep(shouting, idle, [{ type: 'banked', points: 12 }])).toEqual(['banked'])
    expect(slotsForStep(shouting, idle, [{ type: 'banked', points: 0 }])).toEqual([])
  })
})

describe('content voices', () => {
  it('only names known slots', () => {
    for (const slot of Object.keys(CONTENT.voices)) expect(Object.keys(SLOT_GENERIC)).toContain(slot)
  })
})

// ---------- createAudio with a fake browser ----------

const encode = (text: string) => new TextEncoder().encode(text).buffer as ArrayBuffer
const flush = () => new Promise<void>((resolve) => setTimeout(resolve, 0))

/** A fake host: `files` is what the server answers (missing means 404); decoding fails on HTML. */
function fakeHost(files: Record<string, string>, storage: KeyValueStorage | undefined) {
  const played: string[] = []
  const muteCalls: boolean[] = []
  let gesture: (() => void) | undefined
  let time = 0
  const decodeGates: Promise<void>[] = []
  const engine: SoundEngine = {
    async decode(data) {
      await Promise.all(decodeGates)
      const text = new TextDecoder().decode(data)
      if (text.startsWith('<!doctype html>')) throw new Error('not audio')
      return text
    },
    play: (buffer) => void played.push(String(buffer)),
    setMuted: (muted) => void muteCalls.push(muted),
  }
  const host: AudioHost = {
    base: '/',
    storage,
    fetch: async (url) => {
      const body = files[url]
      return { ok: body !== undefined, status: body === undefined ? 404 : 200, arrayBuffer: async () => encode(body ?? '') }
    },
    createEngine: () => engine,
    onFirstGesture: (callback) => void (gesture = callback),
    ignoreSilentSwitch: () => {},
    now: () => time,
  }
  return {
    host,
    played,
    muteCalls,
    tap: () => gesture?.(),
    advance: (ms: number) => void (time += ms),
    holdDecoding: (gate: Promise<void>) => void decodeGates.push(gate),
  }
}

const GENERIC_FILES = {
  '/sounds/generic/whistle-short.wav': 'whistle-short',
  '/sounds/generic/whistle-long.wav': 'whistle-long',
  '/sounds/generic/crowd-ooh.wav': 'crowd-ooh',
}
const HTML_PAGE = '<!doctype html><html lang="he"></html>'

describe('createAudio', () => {
  beforeEach(() => void vi.spyOn(console, 'warn').mockImplementation(() => {}))
  afterEach(() => void vi.restoreAllMocks())

  async function started(files: Record<string, string> = GENERIC_FILES, storage?: KeyValueStorage) {
    const fake = fakeHost(files, storage ?? memoryStorage())
    const audio = createAudio(fake.host)
    audio.start()
    return { ...fake, audio }
  }

  it('plays nothing before the first gesture, then the generic sound', async () => {
    const { audio, played, tap } = await started()
    await flush()
    audio.play('whistle')
    expect(played).toEqual([])
    tap()
    await flush()
    audio.play('whistle')
    audio.play('shout')
    expect(played).toEqual(['whistle-short'])
  })

  it('plays a voice clip when the pack has one', async () => {
    const { audio, played, tap } = await started({ ...GENERIC_FILES, '/sounds/voices/caught.m4a': 'hagy says caught' })
    tap()
    audio.loadVoices({ caught: 'caught.m4a' })
    await flush()
    audio.play('caught')
    audio.play('whistle')
    expect(played).toEqual(['hagy says caught', 'whistle-short'])
  })

  it('falls back to the generic sound when a voice clip is missing (404)', async () => {
    const { audio, played, tap } = await started()
    tap()
    audio.loadVoices({ caught: 'missing.m4a' })
    await flush()
    audio.play('caught')
    expect(played).toEqual(['crowd-ooh'])
  })

  it('falls back when the server answers a missing clip with the HTML page', async () => {
    const { audio, played, tap } = await started({ ...GENERIC_FILES, '/sounds/voices/missing.m4a': HTML_PAGE })
    audio.loadVoices({ caught: 'missing.m4a', shout: 'missing.m4a' })
    tap()
    await flush()
    audio.play('caught')
    audio.play('shout')
    expect(played).toEqual(['crowd-ooh'])
  })

  it('plays a sound asked for while decoding once ready, unless too late', async () => {
    let release = () => {}
    const fake = fakeHost({ ...GENERIC_FILES, '/sounds/voices/caught.m4a': HTML_PAGE }, memoryStorage())
    fake.holdDecoding(new Promise<void>((resolve) => (release = resolve)))
    const audio = createAudio(fake.host)
    audio.start()
    audio.loadVoices({ caught: 'caught.m4a' })
    fake.tap()
    audio.play('whistle') // still decoding, and ready too late: dropped
    fake.advance(LATE_PLAY / 2)
    audio.play('caught') // the voice is still decoding; it then fails, so the generic sound plays
    fake.advance(LATE_PLAY / 2 + 1)
    release()
    await flush()
    expect(fake.played).toEqual(['crowd-ooh'])
  })

  it('starts muted from the saved setting and saves changes', async () => {
    const storage = memoryStorage({ [MUTE_KEY]: 'true' })
    const { audio, played, muteCalls, tap } = await started(GENERIC_FILES, storage)
    expect(audio.isMuted()).toBe(true)
    tap()
    await flush()
    expect(muteCalls).toEqual([true])
    audio.play('whistle')
    expect(played).toEqual([])
    audio.setMuted(false)
    expect(storage.getItem(MUTE_KEY)).toBe('false')
    expect(muteCalls).toEqual([true, false])
    audio.play('whistle')
    expect(played).toEqual(['whistle-short'])
  })

  it('works with no storage and with storage that throws', async () => {
    for (const storage of [undefined, brokenStorage]) {
      const fake = fakeHost(GENERIC_FILES, storage)
      const audio = createAudio(fake.host)
      expect(audio.isMuted()).toBe(false)
      expect(() => audio.setMuted(true)).not.toThrow()
      expect(audio.isMuted()).toBe(true)
    }
  })

  it('plays nothing when the browser has no Web Audio', async () => {
    const fake = fakeHost(GENERIC_FILES, memoryStorage())
    const audio = createAudio({ ...fake.host, createEngine: () => undefined })
    audio.start()
    fake.tap()
    await flush()
    const slots: SoundSlot[] = ['whistle', 'caught']
    for (const slot of slots) expect(() => audio.play(slot)).not.toThrow()
    expect(fake.played).toEqual([])
  })
})
