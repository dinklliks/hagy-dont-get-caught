import { describe, expect, it } from 'vitest'
import { createRng } from '../src/game/rng.ts'
import type { LinesmanConfig, MomConfig, MomPhase, MomState, VarConfig, VarState } from '../src/game/types.ts'
import {
  MOM_PHASES,
  SNITCH_PHASES,
  WATCHER_PHASES,
  createLinesman,
  createMom,
  createVar,
  disturbVar,
  flaggingLinesman,
  isLinesmanLooking,
  isMomLooking,
  latestOffence,
  nextMomPhase,
  recordVar,
  snitchingMom,
  stepLinesman,
  stepMom,
  stepVar,
} from '../src/game/watchers.ts'

const SEED = 4321

const MOM: MomConfig = {
  away: { min: 3000, max: 6000 },
  warning: 1000,
  watching: { min: 1500, max: 2500 },
  spin: 600,
}

/** Step 1 ms at a time and record each phase with how long it lasted. */
function trace(config: MomConfig, seed: number, totalMs: number) {
  const rng = createRng(seed)
  let mom = createMom(config, rng)
  const phases: { phase: MomPhase; length: number }[] = [{ phase: mom.phase, length: 0 }]
  for (let t = 0; t < totalMs; t++) {
    const result = stepMom(mom, config, 1, rng)
    mom = result.mom
    phases[phases.length - 1].length++
    for (const phase of result.entered) phases.push({ phase, length: 0 })
  }
  return phases.slice(0, -1)
}

describe('createMom', () => {
  it('starts on her phone with an away length from the config range', () => {
    const mom = createMom(MOM, createRng(SEED))
    expect(mom.phase).toBe('away')
    expect(mom.elapsed).toBe(0)
    expect(Number.isInteger(mom.duration)).toBe(true)
    expect(mom.duration).toBeGreaterThanOrEqual(MOM.away.min)
    expect(mom.duration).toBeLessThanOrEqual(MOM.away.max)
  })

  it('rejects a cycle with no length', () => {
    const zero: MomConfig = { away: { min: 0, max: 0 }, warning: 0, watching: { min: 0, max: 0 }, spin: 600 }
    expect(() => createMom(zero, createRng(SEED))).toThrow()
  })
})

describe('stepMom', () => {
  it('goes away, warning, watching and round again, with lengths from the config', () => {
    expect(MOM_PHASES.map(nextMomPhase)).toEqual(['warning', 'watching', 'away'])
    const phases = trace(MOM, SEED, 60_000)
    expect(phases.length).toBeGreaterThan(10)
    phases.forEach(({ phase, length }, i) => {
      expect(phase).toBe(MOM_PHASES[i % MOM_PHASES.length])
      if (phase === 'warning') expect(length).toBe(MOM.warning)
      else {
        const range = phase === 'away' ? MOM.away : MOM.watching
        expect(length).toBeGreaterThanOrEqual(range.min)
        expect(length).toBeLessThanOrEqual(range.max)
      }
    })
  })

  it('carries leftover time so one big step lands where many small ones do', () => {
    const smallRng = createRng(SEED)
    let small: MomState = createMom(MOM, smallRng)
    const smallEntered: MomPhase[] = []
    for (let t = 0; t < 30_000; t += 16) {
      const result = stepMom(small, MOM, Math.min(16, 30_000 - t), smallRng)
      small = result.mom
      smallEntered.push(...result.entered)
    }
    const bigRng = createRng(SEED)
    const big = stepMom(createMom(MOM, bigRng), MOM, 30_000, bigRng)
    expect(big.mom).toEqual(small)
    expect(big.entered).toEqual(smallEntered)
  })

  it('points for the length of the spin, then goes back to her phone', () => {
    const rng = createRng(SEED)
    expect(snitchingMom(MOM)).toEqual({ phase: 'snitching', elapsed: 0, duration: MOM.spin })
    expect(stepMom(snitchingMom(MOM), MOM, MOM.spin - 1, rng).entered).toEqual([])
    const after = stepMom(snitchingMom(MOM), MOM, MOM.spin, rng)
    expect(after.entered).toEqual(['away'])
    expect(after.mom.phase).toBe('away')
  })
})

describe('who sees what', () => {
  it('has mom looking only while watching', () => {
    expect(isMomLooking('watching')).toBe(true)
    for (const phase of ['away', 'warning', 'snitching'] as const) expect(isMomLooking(phase)).toBe(false)
  })

  it('has her snitch only while his back is turned and no warning shows', () => {
    expect([...SNITCH_PHASES].sort()).toEqual(['fakeTurn', 'notLooking'])
  })
})

describe('the linesman (match 6)', () => {
  const LINESMAN: LinesmanConfig = {
    away: { min: 4000, max: 7000 },
    warning: 1000,
    watching: { min: 1200, max: 2000 },
    flag: 800,
  }

  it('watches down the line at kick-off, and rejects a cycle with no length', () => {
    const linesman = createLinesman(LINESMAN, createRng(SEED))
    expect(linesman.phase).toBe('away')
    expect(linesman.duration).toBeGreaterThanOrEqual(LINESMAN.away.min)
    expect(linesman.duration).toBeLessThanOrEqual(LINESMAN.away.max)
    const zero: LinesmanConfig = { away: { min: 0, max: 0 }, warning: 0, watching: { min: 0, max: 0 }, flag: 800 }
    expect(() => createLinesman(zero, createRng(SEED))).toThrow()
  })

  it("runs the same cycle as mom's, with lengths from his config", () => {
    expect(MOM_PHASES).toEqual(WATCHER_PHASES)
    const rng = createRng(SEED)
    let linesman = createLinesman(LINESMAN, rng)
    const phases: { phase: string; length: number }[] = [{ phase: linesman.phase, length: 0 }]
    for (let t = 0; t < 60_000; t++) {
      const result = stepLinesman(linesman, LINESMAN, 1, rng)
      linesman = result.linesman
      phases[phases.length - 1].length++
      for (const phase of result.entered) phases.push({ phase, length: 0 })
    }
    const done = phases.slice(0, -1)
    expect(done.length).toBeGreaterThan(10)
    done.forEach(({ phase, length }, i) => {
      expect(phase).toBe(WATCHER_PHASES[i % WATCHER_PHASES.length])
      if (phase === 'warning') expect(length).toBe(LINESMAN.warning)
      else {
        const range = phase === 'away' ? LINESMAN.away : LINESMAN.watching
        expect(length).toBeGreaterThanOrEqual(range.min)
        expect(length).toBeLessThanOrEqual(range.max)
      }
    })
  })

  it('holds his flag up for its length, then watches the line again', () => {
    const rng = createRng(SEED)
    expect(flaggingLinesman(LINESMAN)).toEqual({ phase: 'flagging', elapsed: 0, duration: LINESMAN.flag })
    expect(stepLinesman(flaggingLinesman(LINESMAN), LINESMAN, LINESMAN.flag - 1, rng).entered).toEqual([])
    const after = stepLinesman(flaggingLinesman(LINESMAN), LINESMAN, LINESMAN.flag, rng)
    expect(after.entered).toEqual(['away'])
    expect(after.linesman.phase).toBe('away')
  })

  it('looks only while watching, not with his flag up', () => {
    expect(isLinesmanLooking('watching')).toBe(true)
    for (const phase of ['away', 'warning', 'flagging'] as const) expect(isLinesmanLooking(phase)).toBe(false)
  })
})

describe('VAR (match 8)', () => {
  const VAR: VarConfig = { quiet: 1000, window: 2000, sign: 500, replay: 300, longShout: 400 }
  const foulAt = (at: number): VarState => recordVar(createVar(), { at, offence: 'foul' })

  /** Step `dt` at a time from match time `from` for `total`, never shouting; the phases entered and the verdicts, by time. */
  function run(state: VarState, from: number, total: number, dt = 10) {
    const log: { at: number; entered?: string; verdict?: string }[] = []
    let now = from
    for (let t = 0; t < total; t += dt) {
      now += dt
      const result = stepVar(state, VAR, dt, now, false)
      state = result.var
      for (const phase of result.entered) log.push({ at: now, entered: phase })
      if (result.verdict) log.push({ at: now, verdict: result.verdict.offence })
    }
    return { state, log }
  }

  it('starts off, with nothing on the record', () => {
    expect(createVar()).toEqual({ phase: 'off', quiet: 0, elapsed: 0, duration: 0, record: [], found: null })
  })

  it('shows the sign after the quiet with an offence on the record, then replays and gives its verdict', () => {
    const { state, log } = run(foulAt(0), 0, 3000)
    expect(log).toEqual([
      { at: 1000, entered: 'sign' },
      { at: 1500, entered: 'replay' },
      { at: 1800, verdict: 'foul' },
    ])
    // Then it starts again from nothing, so the same foul isn't carded twice.
    expect(state.phase).toBe('off')
    expect(state.record).toEqual([])
    expect(state.quiet).toBe(1200)
  })

  it('takes the same path in one big step as in many small ones', () => {
    const big = stepVar(foulAt(0), VAR, 1800, 1800, false)
    expect(big.entered).toEqual(['sign', 'replay'])
    expect(big.verdict).toEqual({ at: 0, offence: 'foul' })
    expect(big.var).toEqual(run(foulAt(0), 0, 1800).state)
  })

  it('stays off with nothing on the record, however long it is quiet', () => {
    const { state, log } = run(createVar(), 0, 5000)
    expect(log).toEqual([])
    expect(state.quiet).toBe(5000)
  })

  it('finds only offences within the window before the sign', () => {
    // At 1000 a foul at -1000 is exactly the window back: out.
    expect(run(foulAt(-1000), 0, 3000).log).toEqual([])
    expect(run(foulAt(-990), 0, 3000).log[0]).toEqual({ at: 1000, entered: 'sign' })
  })

  it('is about the latest offence in the window', () => {
    const both = recordVar(foulAt(-500), { at: 0, offence: 'longShout' })
    const signed = stepVar(both, VAR, 1000, 1000, false).var
    expect(signed).toMatchObject({ phase: 'sign', elapsed: 0, duration: VAR.sign })
    expect(signed.found).toEqual({ at: 0, offence: 'longShout' })
    expect(latestOffence(both.record, 1000, 2000)).toEqual({ at: 0, offence: 'longShout' })
    expect(latestOffence(both.record, -200, 2000)).toEqual({ at: -500, offence: 'foul' })
    expect(latestOffence([], 0, 2000)).toBeNull()
  })

  it('counts no quiet while shouting', () => {
    const shouting = stepVar(foulAt(0), VAR, 5000, 5000, true)
    expect(shouting.var.phase).toBe('off')
    expect(shouting.var.quiet).toBe(0)
    expect(shouting.entered).toEqual([])
  })

  it('is cancelled by chaos while the sign shows, but not once the replay runs', () => {
    const signed = stepVar(foulAt(0), VAR, 1200, 1200, false).var
    expect(signed.phase).toBe('sign')
    const cancelled = disturbVar(signed)
    expect(cancelled).toMatchObject({ phase: 'off', quiet: 0, elapsed: 0, duration: 0, found: null })
    // The record stays: chaos only pushes it out of the next window.
    expect(cancelled.record).toEqual([{ at: 0, offence: 'foul' }])
    // The next quiet spell ends after the foul is out of the window: no sign.
    expect(run(cancelled, 1200, 3000).log).toEqual([])

    const replaying = stepVar(foulAt(0), VAR, 1600, 1600, false).var
    expect(replaying).toMatchObject({ phase: 'replay', elapsed: 100, duration: VAR.replay })
    expect(disturbVar(replaying)).toBe(replaying)
  })

  it('keeps only what a later sign could still find', () => {
    const state = recordVar(foulAt(0), { at: 1500, offence: 'longShout' })
    expect(stepVar(state, VAR, 10, 2500, true).var.record).toEqual([{ at: 1500, offence: 'longShout' }])
  })
})
