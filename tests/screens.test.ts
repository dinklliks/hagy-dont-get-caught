import { describe, expect, it } from 'vitest'
import { LEVELS } from '../src/game/levels.ts'
import { createRng } from '../src/game/rng.ts'
import { EMPTY_PROGRESS } from '../src/progress.ts'
import { callbackLine, introView, menuView, pickQuote, resultView, venueFor } from '../src/ui/screens.ts'

const MATCH_1 = LEVELS[0]

describe('pickQuote', () => {
  it('picks one of the quotes, or nothing when there are none', () => {
    const quotes = ['א', 'ב', 'ג']
    expect(quotes).toContain(pickQuote(quotes, createRng(3)))
    expect(pickQuote([], createRng(3))).toBe('')
  })
})

describe('venueFor', () => {
  it('reads the venue by match number, blank when missing', () => {
    expect(venueFor(1, [' הפארק ', 'השכונה'])).toBe('הפארק')
    expect(venueFor(2, ['הפארק', 'השכונה'])).toBe('השכונה')
    expect(venueFor(3, ['הפארק'])).toBe('')
  })
})

describe('introView', () => {
  it("shows the match, its venue, what's new and the star targets", () => {
    const view = introView(MATCH_1, { venues: ['הפארק'] }, 'שקט!')
    expect(view.label).toBe('משחק 1')
    expect(view.title).toBe(MATCH_1.title)
    expect(view.venue).toBe('הפארק')
    expect(view.newThing).toBe(MATCH_1.newThing)
    expect(view.targets).toContain(String(MATCH_1.stars.two))
    expect(view.targets).toContain(String(MATCH_1.stars.three))
    expect(view.quote).toBe('שקט!')
  })
})

describe('resultView', () => {
  it('fills the stars earned and offers the next match after surviving', () => {
    const view = resultView(MATCH_1, 'survived', MATCH_1.stars.two, true, '')
    expect(view.stars).toBe(2)
    expect(view.starSlots).toEqual([true, true, false])
    expect(view.canNext).toBe(true)
    expect(view.score).toContain(String(MATCH_1.stars.two))
  })

  it('offers no next match when there is none', () => {
    expect(resultView(MATCH_1, 'survived', 0, false, '').canNext).toBe(false)
  })

  it('gives a red no stars and only a retry', () => {
    const view = resultView(MATCH_1, 'sentOff', 9999, true, '')
    expect(view.stars).toBe(0)
    expect(view.starSlots).toEqual([false, false, false])
    expect(view.canNext).toBe(false)
    expect(view.title).not.toBe(resultView(MATCH_1, 'survived', 0, true, '').title)
  })
})

describe('callbackLine', () => {
  it("mentions the old game's yellows when there are any", () => {
    expect(callbackLine(143)).toContain('143')
    expect(callbackLine(1)).toContain('צהוב אחד')
    expect(callbackLine(0)).toBe('')
  })
})

describe('menuView', () => {
  it('shows the callback line and offers a reset only when something is saved', () => {
    expect(menuView(EMPTY_PROGRESS, 0)).toEqual({ callback: '', canReset: false })
    const view = menuView({ ...EMPTY_PROGRESS, stars: { 1: 2 } }, 7)
    expect(view.callback).toContain('7')
    expect(view.canReset).toBe(true)
  })
})
