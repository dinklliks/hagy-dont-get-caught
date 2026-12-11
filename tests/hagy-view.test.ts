import { describe, expect, it } from 'vitest'
import { CONTENT } from '../src/content.ts'
import { createRng } from '../src/game/rng.ts'
import { createGame } from '../src/game/sim.ts'
import { BASE_REFEREE } from '../src/game/tuning.ts'
import type { GameState, RefereePhase } from '../src/game/types.ts'
import {
  ANGRY_FACE_TIME,
  MOOD_EFFECTS,
  loadPhoto,
  moodFor,
  photoUrl,
  type PhotoImage,
} from '../src/ui/hagy-view.ts'

const kickOff = createGame({ length: 60_000, referee: BASE_REFEREE }, createRng(1))

function at(phase: RefereePhase, elapsed = 10_000, extra: Partial<GameState> = {}): GameState {
  return { ...kickOff, elapsed, referee: { phase, elapsed: 0, duration: 1000 }, ...extra }
}

describe('moodFor', () => {
  it('is calm with his back turned and suspicious while turning to watch or watching', () => {
    expect(moodFor(at('notLooking'), null)).toBe('calm')
    expect(moodFor(at('warning'), null)).toBe('calm')
    expect(moodFor(at('turningBack'), null)).toBe('calm')
    expect(moodFor(at('turning'), null)).toBe('suspicious')
    expect(moodFor(at('watching'), null)).toBe('suspicious')
    expect(moodFor(at('fakeTurn'), null)).toBe('suspicious')
    expect(moodFor(at('spinning'), null)).toBe('suspicious')
  })

  it('is angry for a while after a card, whatever the phase', () => {
    expect(moodFor(at('watching', 10_000), 10_000)).toBe('angry')
    expect(moodFor(at('turningBack', 10_000 + ANGRY_FACE_TIME - 1), 10_000)).toBe('angry')
    expect(moodFor(at('notLooking', 10_000 + ANGRY_FACE_TIME), 10_000)).toBe('calm')
    expect(moodFor(at('watching', 10_000 + ANGRY_FACE_TIME), 10_000)).toBe('suspicious')
  })

  it('ignores a card from later in the clock (a new match)', () => {
    expect(moodFor(at('notLooking', 500), 10_000)).toBe('calm')
  })

  it('is furious once he has sent you off', () => {
    expect(moodFor(at('watching', 30_000, { result: 'sentOff', yellows: 2 }), 1000)).toBe('furious')
    expect(moodFor(at('notLooking', 60_000, { result: 'survived' }), null)).toBe('calm')
  })
})

describe('MOOD_EFFECTS', () => {
  it('draws nothing when calm and a squint when suspicious', () => {
    expect(MOOD_EFFECTS.calm).toEqual([])
    expect(MOOD_EFFECTS.suspicious).toEqual(['squint'])
  })

  it('gets angrier: furious has everything angry has, plus steam', () => {
    expect(MOOD_EFFECTS.angry).toEqual(expect.arrayContaining(['browsAngry', 'red', 'whistle']))
    expect(MOOD_EFFECTS.furious).toEqual(expect.arrayContaining([...MOOD_EFFECTS.angry, 'steam']))
    expect(MOOD_EFFECTS.angry).not.toContain('steam')
  })
})

describe('photoUrl', () => {
  it('draws the face when there is no photo path', () => {
    expect(photoUrl(null, '/')).toBeNull()
    expect(photoUrl('', '/')).toBeNull()
    expect(photoUrl('   ', '/')).toBeNull()
  })

  it('puts a public/ path under the base path', () => {
    expect(photoUrl('img/hagy.png', '/')).toBe('/img/hagy.png')
    expect(photoUrl('/img/hagy.png', '/hagy-dont-get-caught/')).toBe('/hagy-dont-get-caught/img/hagy.png')
    expect(photoUrl('img/hagy.png', '/classic')).toBe('/classic/img/hagy.png')
  })

  it('keeps a full URL as it is', () => {
    expect(photoUrl('https://example.com/h.png', '/x/')).toBe('https://example.com/h.png')
  })

  it('reads a path or null from the content file', () => {
    expect(CONTENT.hagyPhoto === null || typeof CONTENT.hagyPhoto === 'string').toBe(true)
  })
})

/** An image whose load result the test decides. */
function fakeImage() {
  const listeners: Record<string, (() => void)[]> = { load: [], error: [] }
  const img = {
    src: '',
    naturalWidth: 0,
    addEventListener(type: 'load' | 'error', listener: () => void) {
      listeners[type].push(listener)
    },
    fire(type: 'load' | 'error') {
      for (const l of listeners[type]) l()
    },
  }
  return img satisfies PhotoImage
}

describe('loadPhoto', () => {
  function start() {
    const img = fakeImage()
    const results: boolean[] = []
    loadPhoto(img, '/img/hagy.png', (ok) => results.push(ok))
    return { img, results }
  }

  it('sets the source and reports a picture that loaded', () => {
    const { img, results } = start()
    expect(img.src).toBe('/img/hagy.png')
    expect(results).toEqual([])
    img.naturalWidth = 400
    img.fire('load')
    expect(results).toEqual([true])
  })

  it('falls back when the file is missing or broken', () => {
    const { img, results } = start()
    img.fire('error')
    expect(results).toEqual([false])
  })

  it('falls back when it "loads" with no picture in it', () => {
    const { img, results } = start()
    img.fire('load')
    expect(results).toEqual([false])
  })

  it('answers only once', () => {
    const { img, results } = start()
    img.naturalWidth = 400
    img.fire('load')
    img.fire('error')
    img.fire('load')
    expect(results).toEqual([true])
  })
})
