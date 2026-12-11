// One match, stepped frame by frame: input, fouls, blame, Hagy's turn cycle, his mom, the
// linesman, VAR, the catch rule (with Hagy's ears, VAR's late card and endless's time-wasting),
// cards and the clock.
// Pure: state in, state out, plus the events the step produced for sound, effects and the HUD.

import { advancePlayer, applyAction, canBlame, canFoul, exposure, isTooLoud } from './player.ts'
import { createReferee, spinRound, stepReferee } from './referee.ts'
import {
  createLinesman,
  createMom,
  createVar,
  disturbVar,
  flaggingLinesman,
  isLinesmanLooking,
  isMomLooking,
  SNITCH_PHASES,
  recordVar,
  snitchingMom,
  stepLinesman,
  stepMom,
  stepVar,
} from './watchers.ts'
import {
  BLAME_USES,
  BLAME_WINDOW,
  CARD_GRACE,
  FOUL_EVIDENCE,
  FOUL_POINTS,
  LOOKING_PHASES,
  YELLOWS_FOR_RED,
} from './tuning.ts'
import type {
  Card,
  CatchReason,
  GameEvent,
  GameState,
  InputAction,
  MatchConfig,
  Ms,
  OpponentState,
  RefereePhase,
  StepInput,
  StepResult,
  TeammateState,
  TutorialGate,
  VarEntry,
} from './types.ts'
import type { Rng } from './rng.ts'

/** Whether Hagy sees the pitch in this phase. */
export function isLooking(phase: RefereePhase): boolean {
  return LOOKING_PHASES.includes(phase)
}

export interface GameOptions {
  /** Run the match 1 tutorial: Hagy waits for the first shout, and his first turn for a swipe. */
  tutorial?: boolean
}

/** A match at kick-off. */
export function createGame(config: MatchConfig, rng: Rng, options: GameOptions = {}): GameState {
  const teammates = config.teammates ?? 0
  return {
    elapsed: 0,
    score: 0,
    yellows: 0,
    result: null,
    referee: createReferee(config.referee, rng),
    player: { kind: 'idle' },
    opponents: Array.from({ length: config.opponents ?? 0 }, () => ({ down: 0 })),
    // Only a match with mom draws her rng, so other matches replay as before.
    mom: config.mom ? createMom(config.mom, rng) : null,
    // The same for the linesman, drawn after mom.
    linesman: config.linesman ? createLinesman(config.linesman, rng) : null,
    teammates: Array.from({ length: teammates }, () => ({ card: null })),
    blame: teammates > 0 ? { left: BLAME_USES, pending: null, window: 0 } : null,
    // VAR draws no rng.
    var: config.var ? createVar() : null,
    wasted: config.timeWasting ? 0 : null,
    grace: 0,
    tutorial: options.tutorial ? 'shout' : null,
  }
}

/** The tutorial gate after Hagy enters `phase`: the first look starts on the turn and ends on the turn back. */
function passTutorial(gate: TutorialGate | null, phase: RefereePhase): TutorialGate | null {
  if (gate === 'swipe' && phase === 'turning') return 'look'
  if (gate === 'look' && phase === 'turningBack') return null
  return gate
}

/**
 * Why a looking watcher would catch you (Hagy and the linesman card it, mom snitches): your own
 * action first, then a fouled opponent still down.
 */
function catchReason(state: Pick<GameState, 'player' | 'opponents'>): CatchReason | null {
  return exposure(state.player) ?? (state.opponents.some((o) => o.down > 0) ? 'evidence' : null)
}

/** Whether this teammate can take a card for you: on the pitch and not sent off. */
function canTakeCard(teammate: TeammateState | undefined): boolean {
  return teammate !== undefined && teammate.card !== 'red'
}

/**
 * Advance the match by `dt`. Order within a step: the input actions (in order), then time
 * (shout, fouled opponents, grace, the blame window, Hagy, mom, the linesman, VAR), then the
 * catch rule (Hagy's eyes first, then his ears, then the linesman, then VAR), then mom's snitch,
 * then the clock.
 * A finished match doesn't change.
 *
 * Foul: scores `FOUL_POINTS` at once and leaves the player idle (out of the innocent pose); the
 * opponent stays down for `FOUL_EVIDENCE`. Ignored while shouting, on an opponent already down,
 * or on one that isn't on the pitch.
 *
 * Caught: Hagy looked at some point during the step (watching, or the look behind in his
 * sunglasses), no grace is left, no blame window is open, and the player isn't in the innocent
 * pose or an opponent is still down. A catch loses the unbanked shout, leaves the player idle,
 * gets every fouled opponent up (the foul has been punished), gives a yellow (the second is a
 * red, which ends the match) and starts the grace period.
 * Surviving the clock banks a shout still being held.
 *
 * Blame (match 5): with uses left and a teammate who can take it, a catch doesn't card you at
 * once; the card waits `BLAME_WINDOW`. A blame on a teammate then gives him the card (a use
 * gone, your yellows unchanged); when the window runs out, or at the final whistle, the card is
 * yours as above. Nobody can catch you while it is open, and the grace starts when the card is
 * given. Ignored while shouting, with no window open, or on a teammate not on the pitch or
 * already sent off. It doesn't change the player's pose.
 *
 * Linesman (match 6): the same catch rule with his look in place of Hagy's, whichever way Hagy
 * faces, checked when Hagy didn't catch you in the step (one catch per step). Everything after
 * the catch is the same as for Hagy's: the `caught` event, the card or the blame window, the
 * grace. A `flag` event comes just before his `caught`, and he holds his flag up for
 * `linesman.flag`, which ends his watch (one card per watch). Grace and an open blame window
 * stop him as they stop Hagy.
 *
 * Ears (match 7): a shout held past `ears.limit` is caught whichever way Hagy faces, with the
 * reason `loud`, checked when he didn't see you in the step. Everything after the catch is the
 * same as for his look (so the shout's points are lost); grace and an open blame window stop his
 * ears too. Releasing before the line, or a swipe, banks the shout as usual.
 *
 * VAR (match 8): a foul, and a shout held longer than `var.longShout` (on its release or swipe),
 * go on its record; a shout starting or a foul is chaos. After `var.quiet` with no chaos and an
 * offence on the record within `var.window`, the VAR sign shows (a `varCheck` event); chaos
 * while it shows cancels it (the record stays, but by the next sign that offence is out of the
 * window). After `var.sign` the replay runs; when it ends after `var.replay` it catches you,
 * checked last (after Hagy's eyes, his ears and the linesman), whatever your pose: a `var`
 * event with what it found, then `caught` with the reason `var`, then everything as for any
 * catch (the unbanked shout lost, player idle, opponents up, the card or the blame window, the
 * grace). If anyone else catches you in that step, or grace or an open blame window stops it,
 * the replay's card is dropped. Any catch clears the record (it has been punished) and starts
 * VAR again from nothing. A sign or replay still running at the final whistle gives no card.
 *
 * Time-wasting (endless): quiet time (no shout held, no foul since the last) counts while Hagy's
 * back is turned with no sign showing (`notLooking` at the start of the step); a shout or a foul
 * sets it back to 0. When it reaches `timeWasting.limit` it catches you, checked last (after VAR),
 * whatever your pose, with the reason `wasting`, then everything as for any catch. Any catch sets
 * it back to 0.
 *
 * Mom (match 4): she looked at some point during the step, you are exposed as for a catch, Hagy's
 * back is turned with no warning showing (`SNITCH_PHASES`), and he didn't just catch you. Then she
 * snitches: Hagy spins round at once and lands on a normal watch after `mom.spin`, so a swipe
 * before then still saves you; she points for the spin, then goes back to her phone. Grace
 * doesn't stop her, since it is shorter than his spin and watch.
 *
 * Tutorial: until the first shout Hagy's cycle doesn't move; then his first turn waits at the
 * end of the warning while the player isn't innocent. The match clock runs as usual.
 */
export function step(state: GameState, config: MatchConfig, input: StepInput, dt: Ms, rng: Rng): StepResult {
  if (state.result !== null) return { state, events: [] }

  const events: GameEvent[] = []
  let { score, yellows, player, opponents, mom, linesman, teammates, blame, grace, tutorial } = state
  let review = state.var
  let wasted = state.wasted
  let result: GameState['result'] = null

  /** The card is yours: a yellow, or the red that ends the match. */
  const book = (card: Card) => {
    yellows += 1
    grace = CARD_GRACE
    events.push({ type: 'card', card })
    if (card === 'red') result = 'sentOff'
  }

  /** The open blame window's card is yours after all. */
  const closeWindow = () => {
    if (blame === null || blame.pending === null) return
    const card = blame.pending
    blame = { ...blame, pending: null, window: 0 }
    book(card)
  }

  const act = (action: InputAction) => {
    if (action.type === 'blame') {
      const index = action.teammate
      if (blame === null || blame.pending === null || !canBlame(player) || !canTakeCard(teammates[index])) return
      const card = blame.pending
      teammates = teammates.map((t, i): TeammateState => (i === index ? { card } : t))
      blame = { left: blame.left - 1, pending: null, window: 0 }
      grace = CARD_GRACE
      events.push({ type: 'blame', teammate: index, card })
      return
    }
    if (action.type === 'foul') {
      const index = action.opponent
      if (!canFoul(player) || !(opponents[index]?.down === 0)) return
      player = applyAction(player, action).player
      opponents = opponents.map((o, i): OpponentState => (i === index ? { down: FOUL_EVIDENCE } : o))
      score += FOUL_POINTS
      events.push({ type: 'foul', opponent: index, points: FOUL_POINTS })
      if (review !== null) review = disturbVar(recordVar(review, { at: state.elapsed, offence: 'foul' }))
      if (wasted !== null) wasted = 0
      return
    }
    const before = player
    const applied = applyAction(player, action)
    player = applied.player
    if (tutorial === 'shout' && player.kind === 'shouting') tutorial = 'swipe'
    if (wasted !== null && player.kind === 'shouting') wasted = 0
    if (review !== null && config.var) {
      if (before.kind !== 'shouting' && player.kind === 'shouting') review = disturbVar(review)
      if (before.kind === 'shouting' && player.kind !== 'shouting' && before.held > config.var.longShout) {
        review = recordVar(review, { at: state.elapsed, offence: 'longShout' })
      }
    }
    if (applied.banked !== null) {
      score += applied.banked
      events.push({ type: 'banked', points: applied.banked })
    }
  }

  for (const action of input) act(action)

  // Time past the final whistle doesn't count.
  const time = Math.min(dt, config.length - state.elapsed)
  const elapsed = state.elapsed + time
  player = advancePlayer(player, time)
  if (opponents.some((o) => o.down > 0)) opponents = opponents.map((o) => ({ down: Math.max(0, o.down - time) }))
  grace = Math.max(0, grace - time)
  if (blame !== null && blame.pending !== null) {
    const window = Math.max(0, blame.window - time)
    if (window > 0) blame = { ...blame, window }
    else closeWindow()
  }
  const refereeTime = tutorial === 'shout' ? 0 : time
  const holdAt = tutorial === 'swipe' && player.kind !== 'innocent' ? 'warning' : undefined
  const stepped = stepReferee(state.referee, config.referee, refereeTime, rng, holdAt)
  let { referee } = stepped
  const { entered } = stepped
  for (const phase of entered) {
    if (phase === 'warning') events.push({ type: 'warning' })
    if (phase === 'glint') events.push({ type: 'glint' })
    tutorial = passTutorial(tutorial, phase)
  }

  // Mom's cycle moves in the same time as Hagy's.
  let momLooked = false
  if (mom !== null && config.mom) {
    const momStep = stepMom(mom, config.mom, time, rng)
    momLooked = isMomLooking(mom.phase) || momStep.entered.some(isMomLooking)
    mom = momStep.mom
  }

  // And the linesman's.
  let linesmanLooked = false
  if (linesman !== null && config.linesman) {
    const linesmanStep = stepLinesman(linesman, config.linesman, time, rng)
    linesmanLooked = isLinesmanLooking(linesman.phase) || linesmanStep.entered.some(isLinesmanLooking)
    linesman = linesmanStep.linesman
  }

  // And VAR's quiet clock, sign and replay.
  let verdict: VarEntry | null = null
  if (review !== null && config.var) {
    const varStep = stepVar(review, config.var, time, elapsed, player.kind === 'shouting')
    review = varStep.var
    verdict = varStep.verdict
    if (varStep.entered.includes('sign')) events.push({ type: 'varCheck' })
  }

  // And the time-wasting clock: only while his back is turned with no sign showing.
  if (wasted !== null) {
    if (player.kind === 'shouting') wasted = 0
    else if (state.referee.phase === 'notLooking') wasted += time
  }
  const wasting = wasted !== null && config.timeWasting !== undefined && wasted >= config.timeWasting.limit

  // The phase at the start and every phase entered cover the whole step.
  const looked = isLooking(state.referee.phase) || entered.some(isLooking)
  const heard = config.ears !== undefined && isTooLoud(player, config.ears.limit)
  const reason = catchReason({ player, opponents })
  const windowOpen = blame !== null && blame.pending !== null
  // Who catches you, if anyone: Hagy's eyes, then his ears, then the linesman, then VAR's
  // replay, then time-wasting (one catch per step).
  let catcher: { reason: CatchReason; by: 'hagy' | 'linesman' | 'var' } | null = null
  if (result === null && grace === 0 && !windowOpen) {
    if (looked && reason !== null) catcher = { reason, by: 'hagy' }
    else if (heard) catcher = { reason: 'loud', by: 'hagy' }
    else if (linesmanLooked && reason !== null) catcher = { reason, by: 'linesman' }
    else if (verdict !== null) catcher = { reason: 'var', by: 'var' }
    else if (wasting) catcher = { reason: 'wasting', by: 'hagy' }
  }
  const caught = catcher !== null
  if (catcher !== null) {
    if (catcher.by === 'linesman' && config.linesman) {
      linesman = flaggingLinesman(config.linesman)
      events.push({ type: 'flag', reason: catcher.reason })
    }
    if (catcher.by === 'var' && verdict !== null) events.push({ type: 'var', offence: verdict.offence })
    player = { kind: 'idle' }
    opponents = opponents.map(() => ({ down: 0 }))
    if (review !== null) review = createVar()
    if (wasted !== null) wasted = 0
    events.push({ type: 'caught', reason: catcher.reason })
    const card: Card = yellows + 1 >= YELLOWS_FOR_RED ? 'red' : 'yellow'
    if (blame !== null && blame.left > 0 && teammates.some(canTakeCard)) {
      blame = { ...blame, pending: card, window: BLAME_WINDOW }
    } else {
      book(card)
    }
  }

  if (
    !caught &&
    result === null &&
    momLooked &&
    reason !== null &&
    config.mom &&
    SNITCH_PHASES.includes(referee.phase)
  ) {
    referee = spinRound(config.mom.spin)
    mom = snitchingMom(config.mom)
    events.push({ type: 'snitch', reason })
  }

  if (result === null && elapsed >= config.length) {
    // A card still waiting for blame is yours at the final whistle.
    closeWindow()
    if (result === null) {
      act({ type: 'shoutEnd' })
      result = 'survived'
    }
  }
  if (result !== null) events.push({ type: 'matchOver', result })

  return {
    state: {
      elapsed,
      score,
      yellows,
      result,
      referee,
      player,
      opponents,
      mom,
      linesman,
      teammates,
      blame,
      var: review,
      wasted,
      grace,
      tutorial,
    },
    events,
  }
}
