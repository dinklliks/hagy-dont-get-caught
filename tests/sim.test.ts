import { describe, expect, it } from 'vitest'
import { shoutPoints } from '../src/game/player.ts'
import { createRng } from '../src/game/rng.ts'
import { createGame, isLooking, step } from '../src/game/sim.ts'
import { BLAME_USES, BLAME_WINDOW, CARD_GRACE, FOUL_EVIDENCE, FOUL_POINTS } from '../src/game/tuning.ts'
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

describe('fouls (match 2)', () => {
  /** MATCH's cycle with three opponents: the gaze lands at 1500. */
  const FOULS: MatchConfig = { ...MATCH, opponents: 3 }
  /** A long back-turned spell, so evidence can run out before the gaze lands at 5500. */
  const SLOW: MatchConfig = { ...FOULS, referee: { ...FOULS.referee, notLooking: { min: 5000, max: 5000 } } }
  const foul = (opponent: number): InputAction => ({ type: 'foul', opponent })
  const swipe: InputAction = { type: 'swipe', direction: 'up' }
  const fouls = (script: Record<Ms, InputAction[]>, until: Ms, config: MatchConfig = FOULS) =>
    play(script, until, config)

  it('puts the configured opponents on the pitch, standing; none without the option', () => {
    expect(createGame(FOULS, createRng(SEED)).opponents).toEqual([{ down: 0 }, { down: 0 }, { down: 0 }])
    expect(createGame(MATCH, createRng(SEED)).opponents).toEqual([])
  })

  it('scores at once and leaves the opponent down as evidence', () => {
    const { state, log } = fouls({ 100: [foul(1)] }, 110)
    expect(log).toEqual([{ at: 110, event: { type: 'foul', opponent: 1, points: FOUL_POINTS } }])
    expect(state.score).toBe(FOUL_POINTS)
    expect(state.opponents.map((o) => o.down)).toEqual([0, FOUL_EVIDENCE - DT, 0])
  })

  it('gets the opponent up after the evidence time', () => {
    expect(fouls({ 0: [foul(0)] }, FOUL_EVIDENCE - DT, SLOW).state.opponents[0].down).toBe(DT)
    expect(fouls({ 0: [foul(0)] }, FOUL_EVIDENCE, SLOW).state.opponents[0].down).toBe(0)
  })

  it('takes the player out of the innocent pose', () => {
    const { state } = fouls({ 0: [swipe], 100: [foul(2)] }, 110)
    expect(state.player).toEqual({ kind: 'idle' })
  })

  it('catches evidence still down when the gaze lands, even when innocent', () => {
    const { state, log } = fouls({ 0: [foul(0), swipe] }, WATCH_START)
    expect(ofType(log, 'caught')).toEqual([{ at: WATCH_START, event: { type: 'caught', reason: 'evidence' } }])
    expect(state.yellows).toBe(1)
  })

  it('gets every fouled opponent up on a catch, so the evidence gives only one card', () => {
    // The catch leaves the player idle, so they swipe again within the grace.
    const { state, log } = fouls({ 0: [foul(0), foul(2), swipe], 1600: [swipe] }, 4000)
    expect(ofType(log, 'caught')).toHaveLength(1)
    expect(state.opponents.every((o) => o.down === 0)).toBe(true)
    expect(state.yellows).toBe(1)
    expect(state.result).toBeNull()
  })

  it('names your own exposure first when you are also not innocent', () => {
    const { log } = fouls({ 0: [foul(1)] }, WATCH_START)
    expect(ofType(log, 'caught').map((e) => e.event)).toEqual([{ type: 'caught', reason: 'notInnocent' }])
  })

  it('is safe once the evidence is gone before he looks', () => {
    const { state, log } = fouls({ 0: [foul(0), foul(1), foul(2), swipe] }, 7000, SLOW)
    expect(ofType(log, 'foul')).toHaveLength(3)
    expect(ofType(log, 'caught')).toEqual([])
    expect(state.score).toBe(3 * FOUL_POINTS)
  })

  it('ignores a foul while shouting (one action at a time)', () => {
    const { state, log } = fouls({ 0: [{ type: 'shoutStart' }], 100: [foul(0)] }, 200)
    expect(ofType(log, 'foul')).toEqual([])
    expect(state.player.kind).toBe('shouting')
    expect(state.opponents[0].down).toBe(0)
  })

  it('ignores a foul on an opponent already down, or not on the pitch', () => {
    const { state, log } = fouls({ 0: [foul(0), swipe], 100: [foul(0), foul(3), foul(-1)] }, 200)
    expect(ofType(log, 'foul')).toHaveLength(1)
    expect(state.player.kind).toBe('innocent')
    expect(state.score).toBe(FOUL_POINTS)

    const none = play({ 0: [swipe], 100: [foul(0)] }, 200)
    expect(ofType(none.log, 'foul')).toEqual([])
    expect(none.state.player.kind).toBe('innocent')
  })
})

describe('fake turns (match 3)', () => {
  /** Every warning is a fake: warning at 1000, fake turn from 1300 to 1700, then round again. */
  const ALL_FAKE: MatchConfig = {
    ...MATCH,
    referee: { ...MATCH.referee, fakeTurn: { chance: 1, duration: 400 } },
  }

  it('warns as for a real turn but never catches, even mid-shout', () => {
    const { state, log } = play({ 0: [{ type: 'shoutStart' }] }, 20_000, ALL_FAKE)
    expect(ofType(log, 'warning').length).toBeGreaterThan(5)
    expect(ofType(log, 'caught')).toEqual([])
    expect(state.yellows).toBe(0)
    expect(state.player.kind).toBe('shouting')
  })

  it('leaves him not looking right after the fake', () => {
    const { state } = play({}, 1700, ALL_FAKE)
    expect(state.referee.phase).toBe('notLooking')
    expect(isLooking('fakeTurn')).toBe(false)
  })
})

describe('mom in the stands (match 4)', () => {
  /**
   * Hagy's back stays turned until 10,000. Mom is on her phone to 500, warns to 700, watches to
   * 1700, then away to 2200, warns to 2400, and so on. Her snitch spins him round in 300 ms.
   */
  const MOM_MATCH: MatchConfig = {
    ...MATCH,
    referee: { ...MATCH.referee, notLooking: { min: 10_000, max: 10_000 } },
    mom: { away: { min: 500, max: 500 }, warning: 200, watching: { min: 1000, max: 1000 }, spin: 300 },
  }
  const MOM_WATCH = 700
  const SPUN = MOM_WATCH + 300
  const swipe: InputAction = { type: 'swipe', direction: 'left' }

  it('puts mom on her phone at kick-off; none without the option', () => {
    expect(createGame(MOM_MATCH, createRng(SEED)).mom).toEqual({ phase: 'away', elapsed: 0, duration: 500 })
    expect(createGame(MATCH, createRng(SEED)).mom).toBeNull()
  })

  it('snitches when she sees you exposed, and Hagy spins round to watch', () => {
    const { state, log } = play({}, MOM_WATCH, MOM_MATCH)
    expect(log).toEqual([{ at: MOM_WATCH, event: { type: 'snitch', reason: 'notInnocent' } }])
    expect(state.referee).toEqual({ phase: 'spinning', elapsed: 0, duration: 300 })
    expect(state.mom).toEqual({ phase: 'snitching', elapsed: 0, duration: 300 })
    expect(state.yellows).toBe(0)
  })

  it('cards you when the spin lands and you are still exposed', () => {
    const { state, log } = play({}, SPUN, MOM_MATCH)
    expect(log).toEqual([
      { at: MOM_WATCH, event: { type: 'snitch', reason: 'notInnocent' } },
      { at: SPUN, event: { type: 'caught', reason: 'notInnocent' } },
      { at: SPUN, event: { type: 'card', card: 'yellow' } },
    ])
    expect(state.referee.phase).toBe('watching')
  })

  it('lets a swipe during the spin save you, banking the shout', () => {
    const { state, log } = play({ 0: [{ type: 'shoutStart' }], 800: [swipe] }, 3000, MOM_MATCH)
    expect(ofType(log, 'snitch').map((e) => e.event)).toEqual([{ type: 'snitch', reason: 'shouting' }])
    expect(ofType(log, 'banked').map((e) => e.at)).toEqual([810])
    expect(ofType(log, 'caught')).toEqual([])
    expect(state.score).toBeGreaterThan(0)
    expect(state.referee.phase).toBe('watching')
  })

  it('goes back to her phone after snitching, once per watch', () => {
    const { state, log } = play({ 800: [swipe] }, SPUN, MOM_MATCH)
    expect(ofType(log, 'snitch')).toHaveLength(1)
    expect(state.mom?.phase).toBe('away')
  })

  it('is safe while she is on her phone or showing her warning sign', () => {
    const { state, log } = play({ 0: [{ type: 'shoutStart' }], 600: [swipe] }, 5000, MOM_MATCH)
    expect(ofType(log, 'snitch')).toEqual([])
    expect(ofType(log, 'caught')).toEqual([])
    expect(state.score).toBeGreaterThan(0)
  })

  it('reports a fouled opponent still down, even when you look innocent', () => {
    const fouls: MatchConfig = { ...MOM_MATCH, opponents: 3 }
    const { log } = play({ 0: [{ type: 'foul', opponent: 0 }, swipe] }, SPUN, fouls)
    expect(ofType(log, 'snitch').map((e) => e.event)).toEqual([{ type: 'snitch', reason: 'evidence' }])
    expect(ofType(log, 'caught')).toEqual([{ at: SPUN, event: { type: 'caught', reason: 'evidence' } }])
  })

  it("doesn't snitch while Hagy is already warning, turning or watching", () => {
    // MATCH's cycle: warning at 1000, gaze lands at 1500. Mom watches from 1200.
    const early: MatchConfig = {
      ...MATCH,
      mom: { away: { min: 1100, max: 1100 }, warning: 100, watching: { min: 2000, max: 2000 }, spin: 300 },
    }
    const { log } = play({}, WATCH_START, early)
    expect(ofType(log, 'snitch')).toEqual([])
    expect(ofType(log, 'caught')).toEqual([{ at: WATCH_START, event: { type: 'caught', reason: 'notInnocent' } }])
  })

  it('turns a fake turn into a real spin', () => {
    // Fake turns from 10,300; mom watches from then on.
    const fakes: MatchConfig = {
      ...MOM_MATCH,
      referee: { ...MOM_MATCH.referee, fakeTurn: { chance: 1, duration: 400 } },
      mom: { away: { min: 10_350, max: 10_350 }, warning: 0, watching: { min: 5000, max: 5000 }, spin: 300 },
    }
    const { state, log } = play({ 0: [swipe], 10_300: [{ type: 'shoutStart' }] }, 10_360, fakes)
    expect(ofType(log, 'snitch')).toEqual([{ at: 10_350, event: { type: 'snitch', reason: 'shouting' } }])
    expect(state.referee.phase).toBe('spinning')
  })
})

describe('sunglasses (match 5)', () => {
  /** Every back-turned spell ends in a glint: glint at 1000, look behind 1200–1500, then round again. */
  const SHADES: MatchConfig = {
    ...MATCH,
    referee: { ...MATCH.referee, sunglasses: { chance: 1, glint: 200, look: 300 } },
  }
  const swipe: InputAction = { type: 'swipe', direction: 'up' }

  it('counts the look behind as looking, but not the glint', () => {
    expect(isLooking('mirror')).toBe(true)
    expect(isLooking('glint')).toBe(false)
  })

  it('glints, then catches a player who is not innocent during the look behind', () => {
    const { state, log } = play({}, 1200, SHADES)
    expect(log).toEqual([
      { at: 1000, event: { type: 'glint' } },
      { at: 1200, event: { type: 'caught', reason: 'notInnocent' } },
      { at: 1200, event: { type: 'card', card: 'yellow' } },
    ])
    expect(state.referee.phase).toBe('mirror')
  })

  it('lets a swipe during the glint save you, banking the shout, with his back turned again after', () => {
    const { state, log } = play({ 0: [{ type: 'shoutStart' }], 1100: [swipe] }, 1600, SHADES)
    expect(ofType(log, 'caught')).toEqual([])
    expect(ofType(log, 'banked').map((e) => e.at)).toEqual([1110])
    expect(ofType(log, 'warning')).toEqual([])
    expect(state.referee.phase).toBe('notLooking')
  })

  it('catches evidence in the look behind too', () => {
    const fouls: MatchConfig = { ...SHADES, opponents: 3 }
    const { log } = play({ 900: [{ type: 'foul', opponent: 0 }, swipe] }, 1200, fouls)
    expect(ofType(log, 'caught')).toEqual([{ at: 1200, event: { type: 'caught', reason: 'evidence' } }])
  })
})

describe('blame (match 5)', () => {
  /** MATCH's cycle with two teammates: caught at 1500 while idle, watching until 4500. */
  const BLAME: MatchConfig = { ...MATCH, teammates: 2 }
  const WINDOW_END = WATCH_START + BLAME_WINDOW
  const blame = (teammate: number): InputAction => ({ type: 'blame', teammate })

  /** Like `play`, from a given state. */
  function playFrom(start: GameState, config: MatchConfig, script: Record<Ms, InputAction[]>, until: Ms) {
    const rng = createRng(SEED)
    let state = start
    const log: { at: Ms; event: GameEvent }[] = []
    while (state.elapsed < until && state.result === null) {
      const result = step(state, config, script[state.elapsed] ?? [], DT, rng)
      state = result.state
      for (const event of result.events) log.push({ at: state.elapsed, event })
    }
    return { state, log }
  }

  it('puts the teammates on the pitch with every use left; none without the option', () => {
    const state = createGame(BLAME, createRng(SEED))
    expect(state.teammates).toEqual([{ card: null }, { card: null }])
    expect(state.blame).toEqual({ left: BLAME_USES, pending: null, window: 0 })
    expect(createGame(MATCH, createRng(SEED)).teammates).toEqual([])
    expect(createGame(MATCH, createRng(SEED)).blame).toBeNull()
  })

  it('holds the card for the blame window after a catch', () => {
    const { state, log } = play({}, WATCH_START, BLAME)
    expect(log).toEqual([
      { at: 1000, event: { type: 'warning' } },
      { at: WATCH_START, event: { type: 'caught', reason: 'notInnocent' } },
    ])
    expect(state.yellows).toBe(0)
    expect(state.player).toEqual({ kind: 'idle' })
    expect(state.blame).toEqual({ left: BLAME_USES, pending: 'yellow', window: BLAME_WINDOW })
  })

  it('gives the card to the teammate blamed in the window, using one blame', () => {
    const { state, log } = play({ 2000: [blame(1)] }, 2010, BLAME)
    expect(ofType(log, 'blame')).toEqual([{ at: 2010, event: { type: 'blame', teammate: 1, card: 'yellow' } }])
    expect(ofType(log, 'card')).toEqual([])
    expect(state.yellows).toBe(0)
    expect(state.teammates).toEqual([{ card: null }, { card: 'yellow' }])
    expect(state.blame).toEqual({ left: BLAME_USES - 1, pending: null, window: 0 })
    expect(state.grace).toBe(CARD_GRACE - DT)
  })

  it('gives you the card when the window runs out', () => {
    const { state, log } = play({}, WINDOW_END, BLAME)
    expect(ofType(log, 'card')).toEqual([{ at: WINDOW_END, event: { type: 'card', card: 'yellow' } }])
    expect(state.yellows).toBe(1)
    expect(state.blame).toEqual({ left: BLAME_USES, pending: null, window: 0 })
  })

  it('catches nobody while the window is open, and starts the grace when the card is given', () => {
    expect(MATCH.referee.watching.max).toBeGreaterThan(BLAME_WINDOW + CARD_GRACE)
    const { state, log } = play({}, WINDOW_END + CARD_GRACE, BLAME)
    expect(ofType(log, 'caught').map((e) => e.at)).toEqual([WATCH_START, WINDOW_END + CARD_GRACE])
    // The second catch would be the red: it waits for blame too.
    expect(state.blame?.pending).toBe('red')
    expect(state.result).toBeNull()
  })

  it('lets a teammate take the red, and the match goes on', () => {
    const second = WINDOW_END + CARD_GRACE
    const { state, log } = play({ [second + 100]: [blame(0)] }, second + 200, BLAME)
    expect(ofType(log, 'blame').map((e) => e.event)).toEqual([{ type: 'blame', teammate: 0, card: 'red' }])
    expect(state.teammates[0].card).toBe('red')
    expect(state.yellows).toBe(1)
    expect(state.result).toBeNull()
  })

  it('ignores blame with no window open, while shouting, or on a teammate not on the pitch', () => {
    expect(ofType(play({ 500: [blame(0)] }, 600, BLAME).log, 'blame')).toEqual([])
    const shouting = play({ 1600: [{ type: 'shoutStart' }, blame(0)] }, 1610, BLAME)
    expect(ofType(shouting.log, 'blame')).toEqual([])
    expect(shouting.state.blame?.pending).toBe('yellow')
    const missing = play({ 1600: [blame(2)], 1700: [blame(-1)] }, 1710, BLAME)
    expect(ofType(missing.log, 'blame')).toEqual([])
    expect(missing.state.blame?.left).toBe(BLAME_USES)
  })

  it("won't give a card to a teammate already sent off", () => {
    const open = play({}, WATCH_START, BLAME).state
    const start: GameState = { ...open, teammates: [{ card: 'red' }, { card: null }] }
    const { state, log } = playFrom(start, BLAME, { [WATCH_START]: [blame(0)], [WATCH_START + 10]: [blame(1)] }, 1600)
    expect(ofType(log, 'blame').map((e) => e.event)).toEqual([{ type: 'blame', teammate: 1, card: 'yellow' }])
    expect(state.teammates).toEqual([{ card: 'red' }, { card: 'yellow' }])
  })

  it('keeps the pose: a swipe in the window still counts after the blame', () => {
    const { state } = play({ 1600: [{ type: 'swipe', direction: 'down' }], 1700: [blame(0)] }, 4400, BLAME)
    expect(state.player).toEqual({ kind: 'innocent', pose: 'shoe' })
    expect(state.yellows).toBe(0)
    expect(state.blame?.left).toBe(BLAME_USES - 1)
  })

  it('cards you at once when the uses are gone, or every teammate is sent off', () => {
    const kickOff = createGame(BLAME, createRng(SEED))
    const used = playFrom({ ...kickOff, blame: { left: 0, pending: null, window: 0 } }, BLAME, {}, WATCH_START)
    expect(ofType(used.log, 'card')).toEqual([{ at: WATCH_START, event: { type: 'card', card: 'yellow' } }])
    const off = playFrom({ ...kickOff, teammates: [{ card: 'red' }, { card: 'red' }] }, BLAME, {}, WATCH_START)
    expect(ofType(off.log, 'card')).toEqual([{ at: WATCH_START, event: { type: 'card', card: 'yellow' } }])
  })

  it('gives you a card still waiting at the final whistle', () => {
    const short: MatchConfig = { ...BLAME, length: 2000 }
    const { state, log } = play({}, 2000, short)
    expect(log.slice(-2)).toEqual([
      { at: 2000, event: { type: 'card', card: 'yellow' } },
      { at: 2000, event: { type: 'matchOver', result: 'survived' } },
    ])
    expect(state.yellows).toBe(1)

    const kickOff = createGame(short, createRng(SEED))
    const red = playFrom({ ...kickOff, yellows: 1 }, short, {}, 2000)
    expect(red.log.slice(-2)).toEqual([
      { at: 2000, event: { type: 'card', card: 'red' } },
      { at: 2000, event: { type: 'matchOver', result: 'sentOff' } },
    ])
  })
})

describe('the linesman (match 6)', () => {
  /**
   * Hagy's back stays turned until 10,000. The linesman watches the line to 500, turns his head
   * to 700, watches the pitch to 1700, then away for 500, and so on. His flag stays up 400 ms.
   */
  const LINES_MATCH: MatchConfig = {
    ...MATCH,
    referee: { ...MATCH.referee, notLooking: { min: 10_000, max: 10_000 } },
    linesman: { away: { min: 500, max: 500 }, warning: 200, watching: { min: 1000, max: 1000 }, flag: 400 },
  }
  const LINES_WATCH = 700
  const swipe: InputAction = { type: 'swipe', direction: 'up' }

  it('puts the linesman on the line at kick-off; none without the option', () => {
    expect(createGame(LINES_MATCH, createRng(SEED)).linesman).toEqual({ phase: 'away', elapsed: 0, duration: 500 })
    expect(createGame(MATCH, createRng(SEED)).linesman).toBeNull()
  })

  it("cards you himself when he sees you exposed, with Hagy's back turned", () => {
    const { state, log } = play({}, LINES_WATCH, LINES_MATCH)
    expect(log).toEqual([
      { at: LINES_WATCH, event: { type: 'flag', reason: 'notInnocent' } },
      { at: LINES_WATCH, event: { type: 'caught', reason: 'notInnocent' } },
      { at: LINES_WATCH, event: { type: 'card', card: 'yellow' } },
    ])
    expect(state.yellows).toBe(1)
    expect(state.linesman).toEqual({ phase: 'flagging', elapsed: 0, duration: 400 })
    expect(state.referee.phase).toBe('notLooking')
  })

  it('lets a swipe during his warning save you, banking the shout', () => {
    const { state, log } = play({ 0: [{ type: 'shoutStart' }], 600: [swipe] }, 3000, LINES_MATCH)
    expect(ofType(log, 'flag')).toEqual([])
    expect(ofType(log, 'caught')).toEqual([])
    expect(ofType(log, 'banked').map((e) => e.at)).toEqual([610])
    expect(state.score).toBeGreaterThan(0)
  })

  it('catches a shout started while he watches', () => {
    const { log } = play({ 0: [swipe], 1000: [{ type: 'shoutStart' }] }, 1100, LINES_MATCH)
    expect(ofType(log, 'flag')).toEqual([{ at: 1010, event: { type: 'flag', reason: 'shouting' } }])
  })

  it('flags a fouled opponent still down, even when you look innocent', () => {
    const fouls: MatchConfig = { ...LINES_MATCH, opponents: 3 }
    const { log } = play({ 0: [{ type: 'foul', opponent: 0 }, swipe] }, LINES_WATCH, fouls)
    expect(ofType(log, 'flag').map((e) => e.event)).toEqual([{ type: 'flag', reason: 'evidence' }])
    expect(ofType(log, 'caught').map((e) => e.event)).toEqual([{ type: 'caught', reason: 'evidence' }])
  })

  it('puts his flag down after a card and watches the line again: one card per watch', () => {
    // Without the flag ending his watch, he would catch again when the grace runs out at 1700.
    const { state, log } = play({}, 3000, LINES_MATCH)
    expect(ofType(log, 'flag').map((e) => e.at)).toEqual([LINES_WATCH, 1800])
    expect(ofType(log, 'card').map((e) => e.event)).toEqual([
      { type: 'card', card: 'yellow' },
      { type: 'card', card: 'red' },
    ])
    expect(state.result).toBe('sentOff')
  })

  it('leaves the catch to Hagy when they both look in the same step', () => {
    const both: MatchConfig = {
      ...MATCH,
      linesman: { away: { min: 1300, max: 1300 }, warning: 200, watching: { min: 2000, max: 2000 }, flag: 400 },
    }
    const { state, log } = play({}, WATCH_START, both)
    expect(log).toEqual([
      { at: 1000, event: { type: 'warning' } },
      { at: WATCH_START, event: { type: 'caught', reason: 'notInnocent' } },
      { at: WATCH_START, event: { type: 'card', card: 'yellow' } },
    ])
    expect(state.linesman?.phase).toBe('watching')
  })

  it('holds his card for the blame window like any catch, so a teammate can take it', () => {
    const blaming: MatchConfig = { ...LINES_MATCH, teammates: 2 }
    const open = play({}, LINES_WATCH, blaming)
    expect(ofType(open.log, 'card')).toEqual([])
    expect(open.state.blame?.pending).toBe('yellow')
    expect(open.state.linesman?.phase).toBe('flagging')

    const { state, log } = play({ 800: [{ type: 'blame', teammate: 0 }] }, 810, blaming)
    expect(ofType(log, 'blame').map((e) => e.event)).toEqual([{ type: 'blame', teammate: 0, card: 'yellow' }])
    expect(state.yellows).toBe(0)
  })
})

describe("Hagy's ears (match 7)", () => {
  /** Hagy's back stays turned until 10,000; a shout held past 1000 ms is heard. */
  const EARS: MatchConfig = {
    ...MATCH,
    referee: { ...MATCH.referee, notLooking: { min: 10_000, max: 10_000 } },
    ears: { limit: 1000 },
  }
  const shout: InputAction = { type: 'shoutStart' }

  it('catches a shout held past the line with his back turned, losing its points', () => {
    const { state, log } = play({ 0: [shout] }, 1010, EARS)
    expect(log).toEqual([
      { at: 1010, event: { type: 'caught', reason: 'loud' } },
      { at: 1010, event: { type: 'card', card: 'yellow' } },
    ])
    expect(state.player).toEqual({ kind: 'idle' })
    expect(state.score).toBe(0)
    expect(state.referee.phase).toBe('notLooking')
  })

  it('banks a shout released on the line', () => {
    const { state, log } = play({ 0: [shout], 1000: [{ type: 'shoutEnd' }] }, 3000, EARS)
    expect(ofType(log, 'caught')).toEqual([])
    expect(ofType(log, 'banked').map((e) => e.event)).toEqual([
      { type: 'banked', points: Math.round(shoutPoints(1000)) },
    ])
    expect(state.score).toBe(Math.round(shoutPoints(1000)))
  })

  it("doesn't listen in a match without ears", () => {
    const deaf: MatchConfig = { ...EARS, ears: undefined }
    expect(ofType(play({ 0: [shout] }, 5000, deaf).log, 'caught')).toEqual([])
  })

  it('leaves the catch to his eyes when he also sees the shout', () => {
    const { log } = play({ 0: [shout] }, WATCH_START, { ...MATCH, ears: { limit: WATCH_START - DT } })
    expect(log).toEqual([
      { at: 1000, event: { type: 'warning' } },
      { at: WATCH_START, event: { type: 'caught', reason: 'shouting' } },
      { at: WATCH_START, event: { type: 'card', card: 'yellow' } },
    ])
  })

  it('is stopped by the grace after a card, then hears again', () => {
    const quick: MatchConfig = { ...EARS, ears: { limit: 100 } }
    const { state, log } = play({ 0: [shout], 110: [shout] }, 3000, quick)
    expect(ofType(log, 'caught').map((e) => e.at)).toEqual([110, 110 + CARD_GRACE])
    expect(ofType(log, 'card').map((e) => e.event)).toEqual([
      { type: 'card', card: 'yellow' },
      { type: 'card', card: 'red' },
    ])
    expect(state.result).toBe('sentOff')
  })

  it('holds the card for the blame window like any catch', () => {
    const { state, log } = play({ 0: [shout] }, 1010, { ...EARS, teammates: 2 })
    expect(ofType(log, 'card')).toEqual([])
    expect(state.blame?.pending).toBe('yellow')
  })

  it('catches before the linesman when both would in the same step: no flag', () => {
    const both: MatchConfig = {
      ...EARS,
      linesman: { away: { min: 500, max: 500 }, warning: 200, watching: { min: 1000, max: 1000 }, flag: 400 },
      ears: { limit: 690 },
    }
    const { state, log } = play({ 0: [shout] }, 700, both)
    expect(ofType(log, 'flag')).toEqual([])
    expect(ofType(log, 'caught')).toEqual([{ at: 700, event: { type: 'caught', reason: 'loud' } }])
    expect(state.linesman?.phase).toBe('watching')
  })
})

describe('VAR (match 8)', () => {
  /**
   * Hagy's back stays turned until 10,000. VAR: 1000 ms of quiet, then the sign for 500, the
   * replay for 300; it looks 2000 back, and a shout held past 400 is long.
   */
  const VAR_MATCH: MatchConfig = {
    ...MATCH,
    referee: { ...MATCH.referee, notLooking: { min: 10_000, max: 10_000 } },
    opponents: 1,
    var: { quiet: 1000, window: 2000, sign: 500, replay: 300, longShout: 400 },
  }
  const foul: InputAction = { type: 'foul', opponent: 0 }
  const shout: InputAction = { type: 'shoutStart' }
  const release: InputAction = { type: 'shoutEnd' }
  const swipe: InputAction = { type: 'swipe', direction: 'up' }
  const varEvents = (log: { at: Ms; event: GameEvent }[]) =>
    log.filter((e) => ['varCheck', 'var', 'caught', 'card'].includes(e.event.type))

  it('has no VAR in a match without it', () => {
    expect(createGame(MATCH, createRng(SEED)).var).toBeNull()
    expect(createGame(VAR_MATCH, createRng(SEED)).var).toMatchObject({ phase: 'off', record: [] })
  })

  it('draws no rng: Hagy and the watchers replay as without VAR', () => {
    const plain: MatchConfig = { ...MATCH, var: undefined }
    const withVar: MatchConfig = { ...MATCH, var: VAR_MATCH.var }
    expect(play({}, 20_000, withVar).log).toEqual(play({}, 20_000, plain).log)
  })

  it('cards a foul on the replay after a quiet spell, whatever the pose', () => {
    const { state, log } = play({ 0: [foul], 10: [swipe] }, 2000, VAR_MATCH)
    expect(varEvents(log)).toEqual([
      { at: 1000, event: { type: 'varCheck' } },
      { at: 1800, event: { type: 'var', offence: 'foul' } },
      { at: 1800, event: { type: 'caught', reason: 'var' } },
      { at: 1800, event: { type: 'card', card: 'yellow' } },
    ])
    expect(state.var).toMatchObject({ phase: 'off', record: [], found: null })
    expect(state.player).toEqual({ kind: 'idle' })
    expect(state.score).toBe(FOUL_POINTS)
    expect(state.yellows).toBe(1)
  })

  it('shows the sign and the replay in its state', () => {
    expect(play({ 0: [foul] }, 1200, VAR_MATCH).state.var).toMatchObject({
      phase: 'sign',
      found: { at: 0, offence: 'foul' },
    })
    expect(play({ 0: [foul] }, 1600, VAR_MATCH).state.var?.phase).toBe('replay')
  })

  it('cards a long shout, after its points were banked', () => {
    const { state, log } = play({ 0: [shout], 500: [swipe] }, 2500, VAR_MATCH)
    expect(varEvents(log)).toEqual([
      { at: 1500, event: { type: 'varCheck' } },
      { at: 2300, event: { type: 'var', offence: 'longShout' } },
      { at: 2300, event: { type: 'caught', reason: 'var' } },
      { at: 2300, event: { type: 'card', card: 'yellow' } },
    ])
    expect(state.score).toBe(Math.round(shoutPoints(500)))
  })

  it('lets a shout released on the long-shout line go', () => {
    expect(varEvents(play({ 0: [shout], 400: [release] }, 5000, VAR_MATCH).log)).toEqual([])
  })

  it('is cancelled by a shout or a foul while the sign shows', () => {
    const shouted = play({ 0: [foul], 1200: [shout], 1300: [release] }, 6000, VAR_MATCH)
    expect(varEvents(shouted.log)).toEqual([{ at: 1000, event: { type: 'varCheck' } }])

    // A second foul cancels this sign, then is found by the next one.
    const two: MatchConfig = { ...VAR_MATCH, opponents: 2 }
    const fouled = play({ 0: [foul], 1200: [{ type: 'foul', opponent: 1 }] }, 4000, two)
    expect(varEvents(fouled.log)).toEqual([
      { at: 1000, event: { type: 'varCheck' } },
      { at: 2200, event: { type: 'varCheck' } },
      { at: 3000, event: { type: 'var', offence: 'foul' } },
      { at: 3000, event: { type: 'caught', reason: 'var' } },
      { at: 3000, event: { type: 'card', card: 'yellow' } },
    ])
  })

  it("can't be cancelled once the replay runs: a shout then is lost with the card", () => {
    const { state, log } = play({ 0: [foul], 1600: [shout] }, 1800, VAR_MATCH)
    expect(ofType(log, 'caught')).toEqual([{ at: 1800, event: { type: 'caught', reason: 'var' } }])
    expect(ofType(log, 'banked')).toEqual([])
    expect(state.score).toBe(FOUL_POINTS)
  })

  it('holds its card for the blame window like any catch', () => {
    const { state, log } = play({ 0: [foul] }, 1800, { ...VAR_MATCH, teammates: 2 })
    expect(ofType(log, 'var')).toHaveLength(1)
    expect(ofType(log, 'card')).toEqual([])
    expect(state.blame?.pending).toBe('yellow')
  })

  it('leaves the catch to Hagy when his gaze lands as the replay ends, and forgets the foul', () => {
    // Watching starts at 1500, as the replay ends.
    const early: MatchConfig = {
      ...MATCH,
      opponents: 1,
      var: { quiet: 1000, window: 2000, sign: 200, replay: 300, longShout: 400 },
    }
    const { state, log } = play({ 0: [foul] }, WATCH_START, early)
    expect(varEvents(log)).toEqual([
      { at: 1000, event: { type: 'varCheck' } },
      { at: WATCH_START, event: { type: 'caught', reason: 'notInnocent' } },
      { at: WATCH_START, event: { type: 'card', card: 'yellow' } },
    ])
    expect(state.var).toMatchObject({ phase: 'off', record: [] })
  })

  it('clears its record on any catch, so a punished foul is not carded again', () => {
    // The ears catch the shout (from 10) at 620, after a foul at 0; VAR then has nothing to find.
    const eared: MatchConfig = { ...VAR_MATCH, ears: { limit: 600 } }
    const { log } = play({ 0: [foul], 10: [shout] }, 5000, eared)
    expect(varEvents(log)).toEqual([
      { at: 620, event: { type: 'caught', reason: 'loud' } },
      { at: 620, event: { type: 'card', card: 'yellow' } },
    ])
  })

  it('gives no card for a replay still running at the final whistle', () => {
    const { state, log } = play({ 0: [foul] }, 5000, { ...VAR_MATCH, length: 1700 })
    expect(ofType(log, 'caught')).toEqual([])
    expect(state.result).toBe('survived')
  })
})

describe('time-wasting (endless)', () => {
  /** Hagy's back stays turned until 10,000; 1000 ms of quiet with it turned is a card. */
  const WASTING: MatchConfig = {
    ...MATCH,
    referee: { ...MATCH.referee, notLooking: { min: 10_000, max: 10_000 } },
    timeWasting: { limit: 1000 },
  }
  const shout: InputAction = { type: 'shoutStart' }
  const release: InputAction = { type: 'shoutEnd' }
  const swipe: InputAction = { type: 'swipe', direction: 'up' }

  it('has no quiet clock in a match without the rule', () => {
    expect(createGame(MATCH, createRng(SEED)).wasted).toBeNull()
    expect(createGame(WASTING, createRng(SEED)).wasted).toBe(0)
    const plain: MatchConfig = { ...WASTING, timeWasting: undefined }
    expect(ofType(play({}, 9000, plain).log, 'caught')).toEqual([])
  })

  it('books a quiet spell with his back turned, whatever the pose, then again after the grace', () => {
    const { state, log } = play({ 0: [swipe] }, 5000, WASTING)
    expect(log).toEqual([
      { at: 1000, event: { type: 'caught', reason: 'wasting' } },
      { at: 1000, event: { type: 'card', card: 'yellow' } },
      { at: 1000 + CARD_GRACE, event: { type: 'caught', reason: 'wasting' } },
      { at: 1000 + CARD_GRACE, event: { type: 'card', card: 'red' } },
      { at: 1000 + CARD_GRACE, event: { type: 'matchOver', result: 'sentOff' } },
    ])
    expect(state.result).toBe('sentOff')
  })

  it('starts the quiet again on a shout, and counts nothing while it is held', () => {
    const { state, log } = play({ 900: [shout], 950: [release] }, 1900, WASTING)
    expect(ofType(log, 'caught')).toEqual([])
    expect(state.wasted).toBe(950)
    // Stops before 2950, where the quiet started again by that catch books the next card.
    expect(ofType(play({ 900: [shout], 950: [release] }, 2900, WASTING).log, 'caught').map((e) => e.at)).toEqual([
      1950,
    ])
  })

  it('starts the quiet again on a foul', () => {
    // Stops before 2500, where the quiet started again by that catch books the next card.
    const { log } = play({ 500: [{ type: 'foul', opponent: 0 }] }, 2400, { ...WASTING, opponents: 1 })
    expect(ofType(log, 'caught')).toEqual([{ at: 1500, event: { type: 'caught', reason: 'wasting' } }])
  })

  it("counts only while his back is turned with no sign: not his warning, turn or look", () => {
    // Quiet from 0 to 1000, nothing from the warning at 1000 to the turn back at 4700, then 500 more.
    const { log } = play({ 0: [swipe] }, 6000, { ...MATCH, timeWasting: { limit: 1500 } })
    expect(ofType(log, 'caught')).toEqual([{ at: 5200, event: { type: 'caught', reason: 'wasting' } }])
  })

  it('leaves the catch to his eyes when his gaze lands on the same step, and starts the quiet again', () => {
    const sudden: MatchConfig = {
      ...MATCH,
      referee: { ...MATCH.referee, warning: 0, turning: 0 },
      timeWasting: { limit: 1000 },
    }
    const { state, log } = play({}, 1000, sudden)
    expect(ofType(log, 'caught')).toEqual([{ at: 1000, event: { type: 'caught', reason: 'notInnocent' } }])
    expect(state.wasted).toBe(0)
  })

  it('holds the card for the blame window like any catch', () => {
    const { state, log } = play({}, 1000, { ...WASTING, teammates: 2 })
    expect(ofType(log, 'caught')).toEqual([{ at: 1000, event: { type: 'caught', reason: 'wasting' } }])
    expect(ofType(log, 'card')).toEqual([])
    expect(state.blame?.pending).toBe('yellow')
  })
})
