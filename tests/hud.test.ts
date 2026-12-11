import { describe, expect, it } from 'vitest'
import { createRng } from '../src/game/rng.ts'
import { createGame } from '../src/game/sim.ts'
import { BASE_REFEREE } from '../src/game/tuning.ts'
import type { GameState, MatchConfig } from '../src/game/types.ts'
import {
  EARS_MARK,
  LOW_TIME,
  WASTING_NEAR,
  blameSlots,
  cardSlots,
  earsView,
  formatClock,
  formatRunTime,
  hudView,
  wastingView,
} from '../src/ui/hud.ts'

const MATCH: MatchConfig = { length: 60_000, referee: BASE_REFEREE }
const kickOff = createGame(MATCH, createRng(1))

describe('formatClock', () => {
  it('shows m:ss, rounding up so 0:00 means the final whistle', () => {
    expect(formatClock(60_000)).toBe('1:00')
    expect(formatClock(59_001)).toBe('1:00')
    expect(formatClock(59_000)).toBe('0:59')
    expect(formatClock(5_500)).toBe('0:06')
    expect(formatClock(1)).toBe('0:01')
    expect(formatClock(0)).toBe('0:00')
    expect(formatClock(-20)).toBe('0:00')
    expect(formatClock(90_000)).toBe('1:30')
  })
})

describe('formatRunTime', () => {
  it('shows m:ss, rounding down so a run shows a minute only once it lasts one', () => {
    expect(formatRunTime(0)).toBe('0:00')
    expect(formatRunTime(999)).toBe('0:00')
    expect(formatRunTime(59_999)).toBe('0:59')
    expect(formatRunTime(60_000)).toBe('1:00')
    expect(formatRunTime(754_321)).toBe('12:34')
    expect(formatRunTime(-5)).toBe('0:00')
  })
})

describe('cardSlots', () => {
  it('fills a yellow, then the red', () => {
    expect(cardSlots(0)).toEqual(['empty', 'empty'])
    expect(cardSlots(1)).toEqual(['yellow', 'empty'])
    expect(cardSlots(2)).toEqual(['yellow', 'red'])
  })
})

describe('blameSlots', () => {
  it('lists the uses left first, then the used ones', () => {
    expect(blameSlots(2)).toEqual(['left', 'left'])
    expect(blameSlots(1)).toEqual(['left', 'used'])
    expect(blameSlots(0)).toEqual(['used', 'used'])
  })
})

describe('hudView', () => {
  it('shows score, time left and no multiplier at kick-off', () => {
    expect(hudView(kickOff, MATCH)).toEqual({
      score: '0',
      clock: '1:00',
      lowTime: false,
      cards: ['empty', 'empty'],
      blames: [],
      blameOpen: false,
      ears: null,
      wasting: null,
      multiplier: null,
      pending: null,
    })
  })

  it('shows the blame uses left, and lights them while the window is open (match 5)', () => {
    const blame = createGame({ ...MATCH, teammates: 2 }, createRng(1))
    expect(hudView(blame, MATCH)).toMatchObject({ blames: ['left', 'left'], blameOpen: false })
    const open: GameState = { ...blame, blame: { left: 1, pending: 'red', window: 500 } }
    expect(hudView(open, MATCH)).toMatchObject({ blames: ['left', 'used'], blameOpen: true })
  })

  it("shows the loudness meter only in a match with Hagy's ears (match 7)", () => {
    const ears: MatchConfig = { ...MATCH, ears: { limit: 1000 } }
    expect(hudView(kickOff, ears).ears).toEqual({ fill: 0, level: 'quiet' })
    const state: GameState = { ...kickOff, player: { kind: 'shouting', held: 500, unbanked: 6.25 } }
    expect(hudView(state, ears).ears).toEqual({ fill: 0.5 * EARS_MARK, level: 'quiet' })
    expect(hudView(state, MATCH).ears).toBeNull()
  })

  it('shows the time played, never urgent, in a match with no clock (endless)', () => {
    const endless: MatchConfig = { ...MATCH, length: Number.POSITIVE_INFINITY }
    const view = hudView({ ...kickOff, elapsed: 83_900 }, endless)
    expect(view.clock).toBe('1:23')
    expect(view.lowTime).toBe(false)
  })

  it('shows the time-wasting meter only with the time-wasting rule (endless)', () => {
    const wasting: MatchConfig = { ...MATCH, timeWasting: { limit: 4000 } }
    const state = createGame(wasting, createRng(1))
    expect(hudView(state, wasting).wasting).toEqual({ fill: 0, level: 'calm' })
    expect(hudView({ ...state, wasted: 1000 }, wasting).wasting).toEqual({ fill: 0.25, level: 'calm' })
    expect(hudView(state, MATCH).wasting).toBeNull()
    expect(hudView(kickOff, wasting).wasting).toBeNull()
  })

  it('turns the clock urgent in the last seconds', () => {
    expect(hudView({ ...kickOff, elapsed: MATCH.length - LOW_TIME - 1 }, MATCH).lowTime).toBe(false)
    expect(hudView({ ...kickOff, elapsed: MATCH.length - LOW_TIME }, MATCH).lowTime).toBe(true)
  })

  it('shows the multiplier and unbanked points while shouting', () => {
    const state: GameState = { ...kickOff, score: 42, player: { kind: 'shouting', held: 1500, unbanked: 26.9 } }
    const view = hudView(state, MATCH)
    expect(view.score).toBe('42')
    expect(view.multiplier).toBe('×2.5')
    expect(view.pending).toBe('+26')
  })
})

describe('earsView (match 7)', () => {
  const shouting = (held: number): GameState['player'] => ({ kind: 'shouting', held, unbanked: 0 })

  it('is empty and quiet when not shouting', () => {
    expect(earsView({ kind: 'idle' }, 1000)).toEqual({ fill: 0, level: 'quiet' })
    expect(earsView({ kind: 'innocent', pose: 'whistle' }, 1000)).toEqual({ fill: 0, level: 'quiet' })
  })

  it('fills with the hold, reaching the line at the limit', () => {
    expect(earsView(shouting(1000), 1000).fill).toBeCloseTo(EARS_MARK)
    expect(earsView(shouting(250), 1000).fill).toBeCloseTo(0.25 * EARS_MARK)
    expect(earsView(shouting(10_000), 1000).fill).toBe(1)
  })

  it('warns close to the line, and shows a shout past it', () => {
    expect(earsView(shouting(600), 1000).level).toBe('quiet')
    expect(earsView(shouting(700), 1000).level).toBe('near')
    expect(earsView(shouting(1000), 1000).level).toBe('near')
    expect(earsView(shouting(1001), 1000).level).toBe('over')
  })
})

describe('wastingView (endless)', () => {
  it('fills with the quiet and warns near the card', () => {
    expect(wastingView(0, 8000)).toEqual({ fill: 0, level: 'calm' })
    expect(wastingView(8000 * WASTING_NEAR - 1, 8000).level).toBe('calm')
    expect(wastingView(8000 * WASTING_NEAR, 8000).level).toBe('near')
    expect(wastingView(9000, 8000)).toEqual({ fill: 1, level: 'near' })
  })
})
