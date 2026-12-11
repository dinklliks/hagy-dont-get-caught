import { describe, expect, it } from 'vitest'
import { createEndless, endlessConfig, endlessConfigAt, endlessPace, endlessStage } from '../src/game/endless.ts'
import { CAMPAIGN_MATCHES, levelByNumber } from '../src/game/levels.ts'
import { createRng } from '../src/game/rng.ts'
import { step } from '../src/game/sim.ts'
import {
  ENDLESS_LAST_STAGE,
  ENDLESS_MIN_REACTION,
  ENDLESS_STAGE,
  ENDLESS_TIME_WASTING,
} from '../src/game/tuning.ts'
import type { CatchReason, GameState, StepInput } from '../src/game/types.ts'

const FINAL = levelByNumber(CAMPAIGN_MATCHES)!.config
const stages = Array.from({ length: ENDLESS_LAST_STAGE + 1 }, (_, i) => endlessConfigAt(i))

/** Play an endless run in 50 ms steps, with `input` at kick-off only, until the red (or `limit`). */
function run(input: StepInput, limit = 600_000): { state: GameState; reasons: CatchReason[] } {
  const rng = createRng(7)
  let state = createEndless(rng)
  const reasons: CatchReason[] = []
  let first = true
  while (state.result === null && state.elapsed < limit) {
    const result = step(state, endlessConfig(state.elapsed), first ? input : [], 50, rng)
    first = false
    state = result.state
    for (const event of result.events) if (event.type === 'caught') reasons.push(event.reason)
  }
  return { state, reasons }
}

describe('endless stages', () => {
  it('speeds up one stage every ENDLESS_STAGE, up to the last', () => {
    expect(endlessStage(0)).toBe(0)
    expect(endlessStage(ENDLESS_STAGE - 1)).toBe(0)
    expect(endlessStage(ENDLESS_STAGE)).toBe(1)
    expect(endlessStage(ENDLESS_STAGE * ENDLESS_LAST_STAGE)).toBe(ENDLESS_LAST_STAGE)
    expect(endlessStage(ENDLESS_STAGE * 1000)).toBe(ENDLESS_LAST_STAGE)
    expect(endlessPace(0)).toBe(1)
    expect(endlessPace(1)).toBeLessThan(1)
  })

  it("starts from the cup final's rules, with no clock and the time-wasting rule", () => {
    const start = endlessConfigAt(0)
    expect(start.length).toBe(Number.POSITIVE_INFINITY)
    expect(start.referee).toEqual(FINAL.referee)
    expect(start.mom).toEqual(FINAL.mom)
    expect(start.linesman).toEqual(FINAL.linesman)
    expect(start.ears).toEqual(FINAL.ears)
    expect(start.var).toEqual(FINAL.var)
    expect(start.opponents).toBe(FINAL.opponents)
    expect(start.teammates).toBe(FINAL.teammates)
    expect(start.timeWasting).toEqual({ limit: ENDLESS_TIME_WASTING })
  })

  it('has every trick of the campaign in it', () => {
    const start = endlessConfigAt(0)
    expect(start.referee.fakeTurn).toBeDefined()
    expect(start.referee.sunglasses).toBeDefined()
    expect(start.mom).toBeDefined()
    expect(start.linesman).toBeDefined()
    expect(start.ears).toBeDefined()
    expect(start.var).toBeDefined()
    expect(start.opponents).toBeGreaterThan(0)
    expect(start.teammates).toBeGreaterThan(0)
  })

  it('shortens the watchers and the time-wasting limit each stage', () => {
    for (let i = 1; i < stages.length; i++) {
      const [before, after] = [stages[i - 1], stages[i]]
      expect(after.referee.notLooking.max).toBeLessThan(before.referee.notLooking.max)
      expect(after.referee.watching.max).toBeLessThan(before.referee.watching.max)
      expect(after.mom!.away.max).toBeLessThan(before.mom!.away.max)
      expect(after.linesman!.away.max).toBeLessThan(before.linesman!.away.max)
      expect(after.timeWasting!.limit).toBeLessThan(before.timeWasting!.limit)
    }
    const last = stages[ENDLESS_LAST_STAGE]
    expect(last.referee.notLooking.max).toBe(Math.round(FINAL.referee.notLooking.max * endlessPace(ENDLESS_LAST_STAGE)))
  })

  it('never makes a warning sign, the glint or the spin shorter than the reaction floor', () => {
    for (const config of stages) {
      expect(config.referee.warning).toBeGreaterThanOrEqual(ENDLESS_MIN_REACTION)
      expect(config.referee.sunglasses!.glint).toBeGreaterThanOrEqual(ENDLESS_MIN_REACTION)
      expect(config.mom!.warning).toBeGreaterThanOrEqual(ENDLESS_MIN_REACTION)
      expect(config.mom!.spin).toBeGreaterThanOrEqual(ENDLESS_MIN_REACTION)
      expect(config.linesman!.warning).toBeGreaterThanOrEqual(ENDLESS_MIN_REACTION)
    }
  })

  it('keeps the time-wasting limit longer than his longest back-turned spell, so one quiet spell is fine', () => {
    for (const config of stages) expect(config.timeWasting!.limit).toBeGreaterThan(config.referee.notLooking.max)
  })

  it('gives the same rules object for the whole of a stage', () => {
    expect(endlessConfig(0)).toBe(endlessConfig(ENDLESS_STAGE - 1))
    expect(endlessConfig(ENDLESS_STAGE)).not.toBe(endlessConfig(0))
    expect(endlessConfig(ENDLESS_STAGE * 99)).toBe(endlessConfig(ENDLESS_STAGE * ENDLESS_LAST_STAGE))
  })
})

describe('an endless run', () => {
  it('kicks off with every watcher, blame, VAR and the quiet clock', () => {
    const state = createEndless(createRng(1))
    expect(state.opponents).toHaveLength(FINAL.opponents!)
    expect(state.teammates).toHaveLength(FINAL.teammates!)
    expect(state.mom).not.toBeNull()
    expect(state.linesman).not.toBeNull()
    expect(state.blame).not.toBeNull()
    expect(state.var).not.toBeNull()
    expect(state.wasted).toBe(0)
    expect(state.tutorial).toBeNull()
  })

  it('only ends with the red', () => {
    const { state } = run([])
    expect(state.result).toBe('sentOff')
  })

  it('books a player who only stands innocent for time-wasting', () => {
    const { state, reasons } = run([{ type: 'swipe', direction: 'up' }])
    expect(reasons[0]).toBe('wasting')
    expect(state.result).toBe('sentOff')
  })

  it('keeps running past the last stage with the rules swapping under it', () => {
    const rng = createRng(3)
    let state: GameState = { ...createEndless(rng), elapsed: ENDLESS_STAGE * (ENDLESS_LAST_STAGE + 2) }
    // Sent off or not, the clock never ends it as survived.
    for (let i = 0; i < 200 && state.result === null; i++) {
      state = step(state, endlessConfig(state.elapsed), [], 50, rng).state
    }
    expect(state.result).not.toBe('survived')
    expect(state.elapsed).toBeGreaterThan(ENDLESS_STAGE * (ENDLESS_LAST_STAGE + 2))
  })
})
