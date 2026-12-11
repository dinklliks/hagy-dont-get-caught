import { describe, expect, it } from 'vitest'
import { shoutPoints } from '../src/game/player.ts'
import { createRng } from '../src/game/rng.ts'
import { createGame, isLooking, step } from '../src/game/sim.ts'
import { CARD_GRACE } from '../src/game/tuning.ts'
import type { GameEvent, GameState, InputAction, MatchConfig, Ms } from '../src/game/types.ts'

const SEED = 99

/**
 * A fixed cycle so times are exact: warning at 1000, turning at 1300,
 * watching from 1500 to 4500, turning back to 4700, then round again.
 */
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
const WATCH_START = 1500

const DT = 10

/** Play in DT steps until `until` (or the match ends). `script` maps a step's start time to its input. */
function play(
  script: Record<Ms, InputAction[]>,
  until: Ms,
  config: MatchConfig = MATCH,
  tutorial = false,
): { state: GameState; log: { at: Ms; event: GameEvent }[] } {
  const rng = createRng(SEED)
  let state = createGame(config, rng, { tutorial })
  const log: { at: Ms; event: GameEvent }[] = []
  while (state.elapsed < until && state.result === null) {
    const result = step(state, config, script[state.elapsed] ?? [], DT, rng)
    state = result.state
    for (const event of result.events) log.push({ at: state.elapsed, event })
  }
  return { state, log }
}

const ofType = (log: { at: Ms; event: GameEvent }[], type: GameEvent['type']) =>
  log.filter((entry) => entry.event.type === type)

describe('createGame', () => {
  it('kicks off at zero, idle, with Hagy not looking', () => {
    const state = createGame(MATCH, createRng(SEED))
    expect(state).toMatchObject({ elapsed: 0, score: 0, yellows: 0, result: null, grace: 0 })
    expect(state.player).toEqual({ kind: 'idle' })
    expect(state.referee.phase).toBe('notLooking')
    expect(state.tutorial).toBeNull()
  })

  it('starts the tutorial waiting for the first shout when asked', () => {
    expect(createGame(MATCH, createRng(SEED), { tutorial: true }).tutorial).toBe('shout')
  })
})

describe('looking', () => {
  it('counts only watching, not the turn', () => {
    expect(isLooking('watching')).toBe(true)
    for (const phase of ['notLooking', 'warning', 'turning', 'turningBack'] as const) {
      expect(isLooking(phase)).toBe(false)
    }
  })

  it('sends a warning event when the warning sign starts', () => {
    const { log } = play({}, 1400)
    expect(log).toEqual([{ at: 1000, event: { type: 'warning' } }])
  })
})

describe('the catch rule', () => {
  it('catches a player who is not looking innocent when the gaze lands', () => {
    const { state, log } = play({}, WATCH_START)
    expect(log).toEqual([
      { at: 1000, event: { type: 'warning' } },
      { at: WATCH_START, event: { type: 'caught', reason: 'notInnocent' } },
      { at: WATCH_START, event: { type: 'card', card: 'yellow' } },
    ])
    expect(state.yellows).toBe(1)
    expect(state.result).toBeNull()
  })

  it('catches a shout when the gaze lands and loses its unbanked points', () => {
    const { state, log } = play({ 500: [{ type: 'shoutStart' }] }, WATCH_START)
    expect(ofType(log, 'caught').map((e) => e.event)).toEqual([{ type: 'caught', reason: 'shouting' }])
    expect(ofType(log, 'banked')).toEqual([])
    expect(state.score).toBe(0)
    expect(state.player).toEqual({ kind: 'idle' })
  })

  it('lets you shout through the warning and the turn', () => {
    const { state, log } = play({ 500: [{ type: 'shoutStart' }] }, WATCH_START - DT)
    expect(ofType(log, 'caught')).toEqual([])
    expect(state.player.kind).toBe('shouting')
  })

  it('never catches the innocent pose', () => {
    const { state, log } = play({ 0: [{ type: 'swipe', direction: 'up' }] }, 6000)
    expect(ofType(log, 'caught')).toEqual([])
    expect(state.player).toEqual({ kind: 'innocent', pose: 'stretch' })
  })

  it('catches a shout started while he is watching', () => {
    const { log } = play(
      { 0: [{ type: 'swipe', direction: 'left' }], 2000: [{ type: 'shoutStart' }] },
      2010,
    )
    expect(ofType(log, 'caught')).toEqual([{ at: 2010, event: { type: 'caught', reason: 'shouting' } }])
  })

  it('counts a look that starts and ends inside one step', () => {
    const blink: MatchConfig = { ...MATCH, referee: { ...MATCH.referee, watching: { min: 20, max: 20 } } }
    const rng = createRng(SEED)
    const { state, events } = step(createGame(blink, rng), blink, [], 1600, rng)
    expect(state.referee.phase).toBe('turningBack')
    expect(events).toContainEqual({ type: 'caught', reason: 'notInnocent' })
  })
})

describe('one action at a time', () => {
  it('a swipe ends a shout, banks it and dodges the gaze', () => {
    const { state, log } = play(
      { 500: [{ type: 'shoutStart' }], 1490: [{ type: 'swipe', direction: 'down' }] },
      2000,
    )
    const points = Math.round(shoutPoints(1490 - 500))
    expect(ofType(log, 'caught')).toEqual([])
    expect(ofType(log, 'banked')).toEqual([{ at: 1500, event: { type: 'banked', points } }])
    expect(state.score).toBe(points)
    expect(state.player).toEqual({ kind: 'innocent', pose: 'shoe' })
  })

  it('ignores the release of a shout a swipe already ended', () => {
    const { state, log } = play(
      {
        500: [{ type: 'shoutStart' }],
        1490: [{ type: 'swipe', direction: 'down' }],
        1800: [{ type: 'shoutEnd' }],
      },
      2000,
    )
    expect(ofType(log, 'banked')).toHaveLength(1)
    expect(ofType(log, 'caught')).toEqual([])
    expect(state.player).toEqual({ kind: 'innocent', pose: 'shoe' })
  })

  it('a swipe in the same step as a shout start wins', () => {
    const { state, log } = play(
      { [WATCH_START - DT]: [{ type: 'shoutStart' }, { type: 'swipe', direction: 'right' }] },
      2000,
    )
    expect(ofType(log, 'caught')).toEqual([])
    expect(state.player).toEqual({ kind: 'innocent', pose: 'whistle' })
  })

  it('banks a shout released before the gaze lands', () => {
    const { state, log } = play({ 0: [{ type: 'shoutStart' }], 900: [{ type: 'shoutEnd' }] }, 1000)
    expect(ofType(log, 'banked')).toEqual([
      { at: 910, event: { type: 'banked', points: Math.round(shoutPoints(900)) } },
    ])
    expect(state.score).toBe(Math.round(shoutPoints(900)))
  })
})

describe('cards', () => {
  it('gives no second card during the grace period', () => {
    expect(MATCH.referee.watching.min).toBeGreaterThan(CARD_GRACE)
    const { state } = play({}, WATCH_START + CARD_GRACE - DT)
    expect(state.yellows).toBe(1)
    expect(state.grace).toBe(DT)
  })

  it('shows red for a second catch after the grace, ending the match', () => {
    const { state, log } = play({}, 10_000)
    expect(state.elapsed).toBe(WATCH_START + CARD_GRACE)
    expect(state.yellows).toBe(2)
    expect(state.result).toBe('sentOff')
    expect(log.slice(-3)).toEqual([
      { at: WATCH_START + CARD_GRACE, event: { type: 'caught', reason: 'notInnocent' } },
      { at: WATCH_START + CARD_GRACE, event: { type: 'card', card: 'red' } },
      { at: WATCH_START + CARD_GRACE, event: { type: 'matchOver', result: 'sentOff' } },
    ])
  })

  it('lets you get innocent during the grace period and play on', () => {
    const { state } = play({ 2000: [{ type: 'swipe', direction: 'up' }] }, 6000)
    expect(state.yellows).toBe(1)
    expect(state.result).toBeNull()
  })

  it('freezes a finished match', () => {
    const { state } = play({}, 10_000)
    const rng = createRng(SEED)
    expect(step(state, MATCH, [{ type: 'shoutStart' }], 1000, rng)).toEqual({ state, events: [] })
  })
})

describe('match clock', () => {
  const SHORT: MatchConfig = { ...MATCH, length: 900 }

  it('ends the match on the final whistle, not past it', () => {
    const rng = createRng(SEED)
    let state = createGame(SHORT, rng)
    state = step(state, SHORT, [], 880, rng).state
    const { state: end, events } = step(state, SHORT, [], 50, rng)
    expect(end.elapsed).toBe(900)
    expect(end.result).toBe('survived')
    expect(events).toEqual([{ type: 'matchOver', result: 'survived' }])
  })

  it('banks a shout still held at the final whistle', () => {
    const { state, log } = play({ 400: [{ type: 'shoutStart' }] }, 10_000, SHORT)
    const points = Math.round(shoutPoints(500))
    expect(log).toEqual([
      { at: 900, event: { type: 'banked', points } },
      { at: 900, event: { type: 'matchOver', result: 'survived' } },
    ])
    expect(state.score).toBe(points)
    expect(state.player).toEqual({ kind: 'idle' })
  })
})

describe('match 1 tutorial', () => {
  const shout: InputAction = { type: 'shoutStart' }
  const swipe: InputAction = { type: 'swipe', direction: 'up' }
  const tutorial = (script: Record<Ms, InputAction[]>, until: Ms) => play(script, until, MATCH, true)

  it("doesn't start Hagy's cycle before the first shout, but the clock runs", () => {
    const { state, log } = tutorial({ 100: [swipe] }, 5000)
    expect(state.elapsed).toBe(5000)
    expect(state.referee).toMatchObject({ phase: 'notLooking', elapsed: 0 })
    expect(state.tutorial).toBe('shout')
    expect(log).toEqual([])
  })

  it('starts the cycle on the first shout', () => {
    const { state, log } = tutorial({ 2000: [shout] }, 3100)
    expect(log).toEqual([{ at: 3000, event: { type: 'warning' } }])
    expect(state.tutorial).toBe('swipe')
  })

  it('counts a tap that starts and ends a shout in one step', () => {
    const { state } = tutorial({ 2000: [shout, { type: 'shoutEnd' }] }, 2010)
    expect(state.player).toEqual({ kind: 'idle' })
    expect(state.tutorial).toBe('swipe')
  })

  it('holds the first turn at the end of the warning until the player looks innocent', () => {
    const { state, log } = tutorial({ 0: [shout] }, 10_000)
    expect(state.referee.phase).toBe('warning')
    expect(state.referee.elapsed).toBe(state.referee.duration)
    expect(ofType(log, 'caught')).toEqual([])
    expect(state.player.kind).toBe('shouting')
    expect(state.tutorial).toBe('swipe')
  })

  it('turns at once on the swipe, and the first look ends the tutorial', () => {
    const { state, log } = tutorial({ 0: [shout], 5000: [swipe] }, 9000)
    expect(ofType(log, 'caught')).toEqual([])
    expect(ofType(log, 'banked').map((e) => e.at)).toEqual([5010])
    expect(state.tutorial).toBeNull()

    const watched = tutorial({ 0: [shout], 5000: [swipe] }, 5300).state
    expect(watched.referee.phase).toBe('watching')
    expect(watched.tutorial).toBe('look')
  })

  it("doesn't wait when the player is already innocent at the warning", () => {
    const { state } = tutorial({ 0: [shout], 500: [swipe] }, 1400)
    expect(state.referee.phase).toBe('turning')
    expect(state.tutorial).toBe('look')
  })

  it('still catches a shout during the first look', () => {
    const { log } = tutorial({ 0: [shout], 500: [swipe], 2000: [shout] }, 2010)
    expect(ofType(log, 'caught')).toEqual([{ at: 2010, event: { type: 'caught', reason: 'shouting' } }])
  })

  it('runs the cycle as normal after the first look', () => {
    // First look ends at 4700; the second warning is at 5700, the gaze lands at 6200.
    const { state, log } = tutorial({ 0: [shout], 500: [swipe], 5000: [shout] }, 6210)
    expect(state.tutorial).toBeNull()
    expect(ofType(log, 'caught')).toEqual([{ at: 6200, event: { type: 'caught', reason: 'shouting' } }])
  })
})
