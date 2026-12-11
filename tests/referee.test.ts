import { describe, expect, it } from 'vitest'
import { createReferee, nextPhase, REFEREE_PHASES, stepReferee } from '../src/game/referee.ts'
import { createRng } from '../src/game/rng.ts'
import { BASE_REFEREE } from '../src/game/tuning.ts'
import type { RefereeConfig, RefereePhase, RefereeState } from '../src/game/types.ts'

const SEED = 1234

/** Step 1 ms at a time and record each phase with how long it lasted. */
function trace(config: RefereeConfig, seed: number, totalMs: number) {
  const rng = createRng(seed)
  let referee = createReferee(config, rng)
  const phases: { phase: RefereePhase; length: number }[] = [{ phase: referee.phase, length: 0 }]
  for (let t = 0; t < totalMs; t++) {
    const result = stepReferee(referee, config, 1, rng)
    referee = result.referee
    phases[phases.length - 1].length++
    for (const phase of result.entered) phases.push({ phase, length: 0 })
  }
  // The last phase is cut off by the end of the trace.
  return phases.slice(0, -1)
}

describe('createReferee', () => {
  it('starts with his back turned and a not-looking length from the config range', () => {
    const referee = createReferee(BASE_REFEREE, createRng(SEED))
    expect(referee.phase).toBe('notLooking')
    expect(referee.elapsed).toBe(0)
    expect(Number.isInteger(referee.duration)).toBe(true)
    expect(referee.duration).toBeGreaterThanOrEqual(BASE_REFEREE.notLooking.min)
    expect(referee.duration).toBeLessThanOrEqual(BASE_REFEREE.notLooking.max)
  })

  it('rejects a cycle with no length', () => {
    const zero: RefereeConfig = {
      notLooking: { min: 0, max: 0 },
      warning: 0,
      turning: 0,
      watching: { min: 0, max: 0 },
      turningBack: 0,
    }
    expect(() => createReferee(zero, createRng(SEED))).toThrow()
  })
})

describe('stepReferee', () => {
  it('goes through the phases in order and loops', () => {
    expect(REFEREE_PHASES.map(nextPhase)).toEqual([
      'warning',
      'turning',
      'watching',
      'turningBack',
      'notLooking',
    ])
    const phases = trace(BASE_REFEREE, SEED, 60_000).map((p) => p.phase)
    expect(phases.length).toBeGreaterThan(10)
    phases.forEach((phase, i) => expect(phase).toBe(REFEREE_PHASES[i % REFEREE_PHASES.length]))
  })

  it('holds fixed phases for their exact length and random ones within range', () => {
    for (const { phase, length } of trace(BASE_REFEREE, SEED, 60_000)) {
      if (phase === 'notLooking' || phase === 'watching') {
        const range = BASE_REFEREE[phase]
        expect(length).toBeGreaterThanOrEqual(range.min)
        expect(length).toBeLessThanOrEqual(range.max)
      } else {
        expect(length).toBe(BASE_REFEREE[phase])
      }
    }
  })

  it('repeats exactly for the same seed and varies with another', () => {
    expect(trace(BASE_REFEREE, SEED, 30_000)).toEqual(trace(BASE_REFEREE, SEED, 30_000))
    expect(trace(BASE_REFEREE, SEED, 30_000)).not.toEqual(trace(BASE_REFEREE, SEED + 1, 30_000))
  })

  it('times a fixed cycle exactly, switching phase when its time is up', () => {
    const fixed: RefereeConfig = {
      notLooking: { min: 1000, max: 1000 },
      warning: 300,
      turning: 100,
      watching: { min: 500, max: 500 },
      turningBack: 100,
    }
    const rng = createRng(SEED)
    let referee = createReferee(fixed, rng)
    const at = (dt: number) => {
      const result = stepReferee(referee, fixed, dt, rng)
      referee = result.referee
      return result
    }

    expect(at(999).entered).toEqual([])
    expect(referee).toEqual({ phase: 'notLooking', elapsed: 999, duration: 1000 })
    expect(at(1).entered).toEqual(['warning'])
    expect(referee).toEqual({ phase: 'warning', elapsed: 0, duration: 300 })
    expect(at(300).entered).toEqual(['turning'])
    expect(at(100).entered).toEqual(['watching'])
    expect(at(499).entered).toEqual([])
    expect(at(1).entered).toEqual(['turningBack'])
    expect(at(100).entered).toEqual(['notLooking'])
    expect(referee).toEqual({ phase: 'notLooking', elapsed: 0, duration: 1000 })
  })

  it('carries leftover time so one big step lands where many small ones do', () => {
    const smallRng = createRng(SEED)
    let small: RefereeState = createReferee(BASE_REFEREE, smallRng)
    const smallEntered: RefereePhase[] = []
    for (let t = 0; t < 20_000; t += 16) {
      const result = stepReferee(small, BASE_REFEREE, Math.min(16, 20_000 - t), smallRng)
      small = result.referee
      smallEntered.push(...result.entered)
    }

    const bigRng = createRng(SEED)
    const big = stepReferee(createReferee(BASE_REFEREE, bigRng), BASE_REFEREE, 20_000, bigRng)

    expect(big.referee).toEqual(small)
    expect(big.entered).toEqual(smallEntered)
    expect(big.entered.length).toBeGreaterThan(REFEREE_PHASES.length)
  })

  it('passes straight through a zero-length phase', () => {
    const noTurn: RefereeConfig = { ...BASE_REFEREE, notLooking: { min: 100, max: 100 }, turning: 0 }
    const rng = createRng(SEED)
    let referee = createReferee(noTurn, rng)
    referee = stepReferee(referee, noTurn, 100, rng).referee
    const result = stepReferee(referee, noTurn, noTurn.warning, rng)
    expect(result.entered).toEqual(['turning', 'watching'])
    expect(result.referee.phase).toBe('watching')
    expect(result.referee.elapsed).toBe(0)
  })

  it('does not change the state it was given', () => {
    const rng = createRng(SEED)
    const referee = createReferee(BASE_REFEREE, rng)
    const copy = { ...referee }
    stepReferee(referee, BASE_REFEREE, 10_000, rng)
    expect(referee).toEqual(copy)
  })
})

describe('holding a phase (the match 1 tutorial)', () => {
  const FIXED: RefereeConfig = {
    notLooking: { min: 1000, max: 1000 },
    warning: 300,
    turning: 200,
    watching: { min: 3000, max: 3000 },
    turningBack: 200,
  }

  it('waits at the end of the held phase', () => {
    const rng = createRng(SEED)
    const { referee, entered } = stepReferee(createReferee(FIXED, rng), FIXED, 10_000, rng, 'warning')
    expect(entered).toEqual(['warning'])
    expect(referee).toEqual({ phase: 'warning', elapsed: 300, duration: 300 })
  })

  it('moves on at once when the hold is lifted', () => {
    const rng = createRng(SEED)
    const held = stepReferee(createReferee(FIXED, rng), FIXED, 10_000, rng, 'warning').referee
    const { referee, entered } = stepReferee(held, FIXED, 50, rng)
    expect(entered).toEqual(['turning'])
    expect(referee).toEqual({ phase: 'turning', elapsed: 50, duration: 200 })
  })

  it("doesn't change a step that never reaches the held phase's end", () => {
    const rng = createRng(SEED)
    const start = createReferee(FIXED, rng)
    expect(stepReferee(start, FIXED, 500, rng, 'warning')).toEqual(stepReferee(start, FIXED, 500, rng))
  })
})
