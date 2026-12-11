// Hagy's turn cycle: not looking, warning sign, turning, watching, turning back, and round again.
// Pure: state in, state out. Random phase lengths come from the injected rng.

import type { Ms, RefereeConfig, RefereePhase, RefereeState } from './types.ts'
import type { Rng } from './rng.ts'

/** The cycle, in order; after the last phase it starts again. */
export const REFEREE_PHASES: readonly RefereePhase[] = [
  'notLooking',
  'warning',
  'turning',
  'watching',
  'turningBack',
]

export interface RefereeStepResult {
  referee: RefereeState
  /** Phases started during this step, in order (a long step can pass through several). */
  entered: RefereePhase[]
}

/** Length of `phase` for one cycle: fixed phases from config, random ones rolled as whole ms. */
export function rollDuration(phase: RefereePhase, config: RefereeConfig, rng: Rng): Ms {
  switch (phase) {
    case 'notLooking':
      return rng.int(config.notLooking.min, config.notLooking.max)
    case 'warning':
      return config.warning
    case 'turning':
      return config.turning
    case 'watching':
      return rng.int(config.watching.min, config.watching.max)
    case 'turningBack':
      return config.turningBack
  }
}

/** The phase after `phase`. */
export function nextPhase(phase: RefereePhase): RefereePhase {
  return REFEREE_PHASES[(REFEREE_PHASES.indexOf(phase) + 1) % REFEREE_PHASES.length]
}

/** Hagy at kick-off: back turned, with a fresh not-looking length. */
export function createReferee(config: RefereeConfig, rng: Rng): RefereeState {
  const shortestCycle =
    config.notLooking.min + config.warning + config.turning + config.watching.min + config.turningBack
  if (shortestCycle <= 0) throw new Error('referee: cycle must take some time')
  return { phase: 'notLooking', elapsed: 0, duration: rollDuration('notLooking', config, rng) }
}

/**
 * Advance the cycle by `dt`. Time left over at the end of a phase carries into the next,
 * so stepping in one big chunk or many small ones lands in the same place.
 * A phase ends when its elapsed time reaches its duration.
 *
 * `holdAt` (the match 1 tutorial): the cycle doesn't leave this phase but waits at its end,
 * so the next step without the hold moves on at once.
 */
export function stepReferee(
  state: RefereeState,
  config: RefereeConfig,
  dt: Ms,
  rng: Rng,
  holdAt?: RefereePhase,
): RefereeStepResult {
  let { phase, elapsed, duration } = state
  const entered: RefereePhase[] = []
  let left = dt

  while (phase !== holdAt && left >= duration - elapsed) {
    left -= duration - elapsed
    phase = nextPhase(phase)
    elapsed = 0
    duration = rollDuration(phase, config, rng)
    entered.push(phase)
  }

  // Only a held phase can reach its duration here.
  return { referee: { phase, elapsed: Math.min(elapsed + left, duration), duration }, entered }
}
