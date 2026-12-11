// One match, stepped frame by frame: input, Hagy's turn cycle, the catch rule, cards and the clock.
// Pure: state in, state out, plus the events the step produced for sound, effects and the HUD.

import { advancePlayer, applyAction, exposure } from './player.ts'
import { createReferee, stepReferee } from './referee.ts'
import { CARD_GRACE, LOOKING_PHASES, YELLOWS_FOR_RED } from './tuning.ts'
import type {
  GameEvent,
  GameState,
  InputAction,
  MatchConfig,
  Ms,
  RefereePhase,
  StepInput,
  StepResult,
  TutorialGate,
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
  return {
    elapsed: 0,
    score: 0,
    yellows: 0,
    result: null,
    referee: createReferee(config.referee, rng),
    player: { kind: 'idle' },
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
 * Advance the match by `dt`. Order within a step: the input actions (in order), then time
 * (shout, Hagy, grace), then the catch rule, then the clock. A finished match doesn't change.
 *
 * Caught: Hagy looked at some point during the step, no grace is left, and
 * the player isn't in the innocent pose. A catch loses the unbanked shout, leaves the player
 * idle, gives a yellow (the second is a red, which ends the match) and starts the grace period.
 * Surviving the clock banks a shout still being held.
 *
 * Tutorial: until the first shout Hagy's cycle doesn't move; then his first turn waits at the
 * end of the warning while the player isn't innocent. The match clock runs as usual.
 */
export function step(state: GameState, config: MatchConfig, input: StepInput, dt: Ms, rng: Rng): StepResult {
  if (state.result !== null) return { state, events: [] }

  const events: GameEvent[] = []
  let { score, yellows, player, grace, tutorial } = state
  let result: GameState['result'] = null

  const act = (action: InputAction) => {
    const applied = applyAction(player, action)
    player = applied.player
    if (tutorial === 'shout' && player.kind === 'shouting') tutorial = 'swipe'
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
  grace = Math.max(0, grace - time)
  const refereeTime = tutorial === 'shout' ? 0 : time
  const holdAt = tutorial === 'swipe' && player.kind !== 'innocent' ? 'warning' : undefined
  const { referee, entered } = stepReferee(state.referee, config.referee, refereeTime, rng, holdAt)
  for (const phase of entered) {
    if (phase === 'warning') events.push({ type: 'warning' })
    tutorial = passTutorial(tutorial, phase)
  }

  // The phase at the start and every phase entered cover the whole step.
  const looked = isLooking(state.referee.phase) || entered.some(isLooking)
  const reason = exposure(player)
  if (looked && grace === 0 && reason !== null) {
    player = { kind: 'idle' }
    yellows += 1
    grace = CARD_GRACE
    const card = yellows >= YELLOWS_FOR_RED ? 'red' : 'yellow'
    events.push({ type: 'caught', reason }, { type: 'card', card })
    if (card === 'red') result = 'sentOff'
  }

  if (result === null && elapsed >= config.length) {
    act({ type: 'shoutEnd' })
    result = 'survived'
  }
  if (result !== null) events.push({ type: 'matchOver', result })

  return { state: { elapsed, score, yellows, result, referee, player, grace, tutorial }, events }
}
