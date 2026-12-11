import { describe, expect, it } from 'vitest'
import { CAMPAIGN_MATCHES, LEVELS, levelByNumber, nextLevel } from '../src/game/levels.ts'
import { createRng } from '../src/game/rng.ts'
import { createGame } from '../src/game/sim.ts'
import { starsFor } from '../src/game/scoring.ts'
import {
  MAX_OPPONENTS,
  MAX_TEAMMATES,
  SHOUT_MULTIPLIER_MAX,
  SHOUT_MULTIPLIER_PER_SECOND,
  SHOUT_MULTIPLIER_START,
  VAR_LONG_SHOUT,
  VAR_QUIET,
  VAR_REPLAY,
  VAR_SIGN,
  VAR_WINDOW,
} from '../src/game/tuning.ts'

const TARGETS = { two: 800, three: 1400 }

describe('starsFor', () => {
  it('gives no stars for a red, whatever the score', () => {
    expect(starsFor('sentOff', 0, TARGETS)).toBe(0)
    expect(starsFor('sentOff', 5000, TARGETS)).toBe(0)
  })

  it('gives one star for surviving, even with no points', () => {
    expect(starsFor('survived', 0, TARGETS)).toBe(1)
    expect(starsFor('survived', 799, TARGETS)).toBe(1)
  })

  it('gives two and three stars from their targets, a target reached exactly counting', () => {
    expect(starsFor('survived', 800, TARGETS)).toBe(2)
    expect(starsFor('survived', 1399, TARGETS)).toBe(2)
    expect(starsFor('survived', 1400, TARGETS)).toBe(3)
    expect(starsFor('survived', 99_999, TARGETS)).toBe(3)
  })
})

describe('levels', () => {
  it('numbers the matches from 1 in order, within the campaign', () => {
    expect(LEVELS.length).toBeGreaterThan(0)
    expect(LEVELS.length).toBeLessThanOrEqual(CAMPAIGN_MATCHES)
    LEVELS.forEach((level, i) => expect(level.number).toBe(i + 1))
  })

  it('has a 60–90 s clock, rising star targets and a playable referee for every match', () => {
    for (const level of LEVELS) {
      expect(level.config.length).toBeGreaterThanOrEqual(60_000)
      expect(level.config.length).toBeLessThanOrEqual(90_000)
      expect(level.stars.two).toBeGreaterThan(0)
      expect(level.stars.three).toBeGreaterThan(level.stars.two)
      expect(level.title.trim()).not.toBe('')
      expect(level.newThing.trim()).not.toBe('')
      expect(() => createGame(level.config, createRng(1))).not.toThrow()
      expect(level.config.opponents ?? 0).toBeLessThanOrEqual(MAX_OPPONENTS)
      expect(level.config.teammates ?? 0).toBeLessThanOrEqual(MAX_TEAMMATES)
    }
  })

  it('brings fouls in at match 2', () => {
    expect(levelByNumber(1)?.config.opponents ?? 0).toBe(0)
    expect(levelByNumber(2)?.config.opponents).toBeGreaterThan(0)
  })

  it('brings mom in at match 4, with a spin short enough to react to', () => {
    for (const n of [1, 2, 3]) expect(levelByNumber(n)?.config.mom).toBeUndefined()
    const mom = levelByNumber(4)?.config.mom
    expect(mom?.spin).toBeGreaterThan(0)
    expect(mom?.spin).toBeLessThan(levelByNumber(4)!.config.referee.warning)
    expect(mom?.warning).toBeGreaterThan(0)
  })

  it('brings sunglasses and blame in at match 5, with a glint long enough to react to', () => {
    for (const n of [1, 2, 3, 4]) {
      expect(levelByNumber(n)?.config.referee.sunglasses).toBeUndefined()
      expect(levelByNumber(n)?.config.teammates ?? 0).toBe(0)
    }
    const match5 = levelByNumber(5)!.config
    const sunglasses = match5.referee.sunglasses
    expect(sunglasses?.chance).toBeGreaterThan(0)
    expect(sunglasses?.chance).toBeLessThan(1)
    expect(sunglasses?.glint).toBeGreaterThanOrEqual(match5.mom?.spin ?? 0)
    expect(sunglasses?.look).toBeGreaterThan(0)
    expect(match5.teammates).toBe(MAX_TEAMMATES)
  })

  it('brings the linesman in at match 6, with a warning long enough to react to', () => {
    for (const n of [1, 2, 3, 4, 5]) expect(levelByNumber(n)?.config.linesman).toBeUndefined()
    const linesman = levelByNumber(6)?.config.linesman
    expect(linesman?.warning).toBeGreaterThanOrEqual(levelByNumber(6)!.config.mom?.spin ?? 0)
    expect(linesman?.watching.min).toBeGreaterThan(0)
    expect(linesman?.flag).toBeGreaterThan(0)
  })

  it("brings Hagy's ears in at match 7, with a line short of the multiplier cap", () => {
    for (const n of [1, 2, 3, 4, 5, 6]) expect(levelByNumber(n)?.config.ears).toBeUndefined()
    const ears = levelByNumber(7)?.config.ears
    expect(ears?.limit).toBeGreaterThan(0)
    // A line past the cap would cost nothing: the multiplier stops growing there anyway.
    expect(ears!.limit).toBeLessThan(((SHOUT_MULTIPLIER_MAX - SHOUT_MULTIPLIER_START) / SHOUT_MULTIPLIER_PER_SECOND) * 1000)
    // Everything from match 6 stays.
    expect(levelByNumber(7)?.config.linesman).toEqual(levelByNumber(6)?.config.linesman)
  })

  it('brings VAR in at match 8, with a long shout under the ears line and time to cancel', () => {
    for (const n of [1, 2, 3, 4, 5, 6, 7]) expect(levelByNumber(n)?.config.var).toBeUndefined()
    const match8 = levelByNumber(8)!.config
    const review = match8.var!
    expect(review).toEqual({
      quiet: VAR_QUIET,
      window: VAR_WINDOW,
      sign: VAR_SIGN,
      replay: VAR_REPLAY,
      longShout: VAR_LONG_SHOUT,
    })
    // The window reaches back past the quiet spell, so the last thing before it can be found.
    expect(review.window).toBeGreaterThan(review.quiet)
    expect(review.sign).toBeGreaterThan(0)
    // A long shout must be shorter than what the ears already catch, or VAR would add nothing.
    expect(review.longShout).toBeLessThan(match8.ears!.limit)
    // Everything from match 7 stays.
    expect(match8.ears).toEqual(levelByNumber(7)?.config.ears)
    expect(match8.linesman).toEqual(levelByNumber(7)?.config.linesman)
    expect(match8.teammates).toBe(levelByNumber(7)?.config.teammates)
  })

  it('brings fake turns in at match 3', () => {
    expect(levelByNumber(1)?.config.referee.fakeTurn).toBeUndefined()
    expect(levelByNumber(2)?.config.referee.fakeTurn).toBeUndefined()
    const fakeTurn = levelByNumber(3)?.config.referee.fakeTurn
    expect(fakeTurn?.chance).toBeGreaterThan(0)
    expect(fakeTurn?.chance).toBeLessThan(1)
    expect(fakeTurn?.duration).toBeGreaterThan(0)
  })

  it('finds matches by number and the one after', () => {
    expect(levelByNumber(1)).toBe(LEVELS[0])
    expect(levelByNumber(0)).toBeUndefined()
    expect(levelByNumber(LEVELS.length + 1)).toBeUndefined()
    expect(nextLevel(LEVELS[LEVELS.length - 1])).toBeUndefined()
    if (LEVELS.length > 1) expect(nextLevel(LEVELS[0])).toBe(LEVELS[1])
  })
})
