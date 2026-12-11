import { describe, expect, it } from 'vitest'
import { createRng } from '../src/game/rng.ts'
import { createGame } from '../src/game/sim.ts'
import type { GameState, MatchConfig, RefereePhase } from '../src/game/types.ts'
import {
  TUTORIAL_TEXT,
  finishedTutorial,
  tutorialStep,
  tutorialView,
  wantsTutorial,
} from '../src/ui/tutorial.ts'

const MATCH: MatchConfig = {
  length: 60_000,
  referee: {
    notLooking: { min: 1000, max: 1000 },
    warning: 300,
    turning: 200,
    watching: { min: 3000, max: 3000 },
    turningBack: 200,
  },
}

const base = createGame(MATCH, createRng(1), { tutorial: true })

function at(
  tutorial: GameState['tutorial'],
  phase: RefereePhase = 'notLooking',
  player: GameState['player'] = { kind: 'idle' },
): GameState {
  return { ...base, tutorial, player, referee: { phase, elapsed: 0, duration: 100 } }
}

describe('wantsTutorial', () => {
  it('runs on match 1 until it has been seen', () => {
    expect(wantsTutorial(1, false)).toBe(true)
    expect(wantsTutorial(1, true)).toBe(false)
    expect(wantsTutorial(2, false)).toBe(false)
  })
})

describe('tutorialStep', () => {
  it('asks for the first shout', () => {
    expect(tutorialStep(base)).toBe('hold')
  })

  it('asks for a swipe while his first turn waits at the warning', () => {
    expect(tutorialStep(at('swipe', 'warning', { kind: 'shouting', held: 500, unbanked: 5 }))).toBe('swipe')
    expect(tutorialStep(at('swipe', 'warning'))).toBe('swipe')
  })

  it('shows nothing before the warning or once the player is innocent', () => {
    expect(tutorialStep(at('swipe', 'notLooking', { kind: 'shouting', held: 500, unbanked: 5 }))).toBeNull()
    expect(tutorialStep(at('swipe', 'warning', { kind: 'innocent', pose: 'shoe' }))).toBeNull()
  })

  it('says to wait during his first look', () => {
    expect(tutorialStep(at('look', 'turning'))).toBe('wait')
    expect(tutorialStep(at('look', 'watching', { kind: 'innocent', pose: 'stretch' }))).toBe('wait')
  })

  it('shows nothing when the tutorial is over, off, or the match has ended', () => {
    expect(tutorialStep(at(null, 'warning'))).toBeNull()
    expect(tutorialStep(createGame(MATCH, createRng(1)))).toBeNull()
    expect(tutorialStep({ ...base, result: 'survived' })).toBeNull()
  })
})

describe('tutorialView', () => {
  it("gives the step's words, or none", () => {
    expect(tutorialView(base)).toEqual({ step: 'hold', text: TUTORIAL_TEXT.hold })
    expect(tutorialView(at(null))).toEqual({ step: null, text: '' })
  })

  it('keeps every hint to three or four words', () => {
    for (const text of Object.values(TUTORIAL_TEXT)) {
      const words = text.trim().split(/\s+/).length
      expect(words).toBeGreaterThanOrEqual(3)
      expect(words).toBeLessThanOrEqual(4)
    }
  })
})

describe('finishedTutorial', () => {
  it('is true only on the step the gate clears', () => {
    expect(finishedTutorial(at('look'), at(null))).toBe(true)
    expect(finishedTutorial(at('swipe'), at('look'))).toBe(false)
    expect(finishedTutorial(at(null), at(null))).toBe(false)
  })
})
