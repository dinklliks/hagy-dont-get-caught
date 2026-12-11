import { describe, expect, it } from 'vitest'
import { CAMPAIGN_MATCHES, LEVELS, levelByNumber, nextLevel } from '../src/game/levels.ts'
import { createRng } from '../src/game/rng.ts'
import { createGame } from '../src/game/sim.ts'
import { starsFor } from '../src/game/scoring.ts'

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
    }
  })

  it('finds matches by number and the one after', () => {
    expect(levelByNumber(1)).toBe(LEVELS[0])
    expect(levelByNumber(0)).toBeUndefined()
    expect(levelByNumber(LEVELS.length + 1)).toBeUndefined()
    expect(nextLevel(LEVELS[LEVELS.length - 1])).toBeUndefined()
    if (LEVELS.length > 1) expect(nextLevel(LEVELS[0])).toBe(LEVELS[1])
  })
})
