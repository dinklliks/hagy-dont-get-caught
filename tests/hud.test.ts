import { describe, expect, it } from 'vitest'
import { createRng } from '../src/game/rng.ts'
import { createGame } from '../src/game/sim.ts'
import { BASE_REFEREE } from '../src/game/tuning.ts'
import type { GameState, MatchConfig } from '../src/game/types.ts'
import { LOW_TIME, cardSlots, formatClock, hudView } from '../src/ui/hud.ts'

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

describe('cardSlots', () => {
  it('fills a yellow, then the red', () => {
    expect(cardSlots(0)).toEqual(['empty', 'empty'])
    expect(cardSlots(1)).toEqual(['yellow', 'empty'])
    expect(cardSlots(2)).toEqual(['yellow', 'red'])
  })
})

describe('hudView', () => {
  it('shows score, time left and no multiplier at kick-off', () => {
    expect(hudView(kickOff, MATCH)).toEqual({
      score: '0',
      clock: '1:00',
      lowTime: false,
      cards: ['empty', 'empty'],
      multiplier: null,
      pending: null,
    })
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
