// Hagy's turn cycle: not looking, warning sign, turning, watching, turning back, and round again.
// From match 3 some warnings lead to a fake turn instead: a half-turn, then straight back to
// not looking. From match 4 his mom can make him spin round (`spinRound`), straight to watching.
// From match 5 some back-turned spells end in a glint on his sunglasses and a look behind him in
// them instead of the warning, then his back is turned again.
// Pure: state in, state out. Random phase lengths and fakes come from the injected rng.

import type { Ms, RefereeConfig, RefereePhase, RefereeState } from './types.ts'
import type { Rng } from './rng.ts'

/**
 * The real cycle, in order; after the last phase it starts again. `fakeTurn`, `spinning`,
 * `glint` and `mirror` are off this list.
 */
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
    case 'fakeTurn':
      return config.fakeTurn?.duration ?? 0
    case 'spinning':
      // Only entered through `spinRound`, which sets the mom config's spin length; a plain turn otherwise.
      return config.turning
    case 'glint':
      return config.sunglasses?.glint ?? 0
    case 'mirror':
      return config.sunglasses?.look ?? 0
  }
}

/**
 * The phase after `phase` in the real cycle; a fake turn goes back to not looking, a spin lands
 * on watching, a glint leads to the look behind and that look back to not looking.
 */
export function nextPhase(phase: RefereePhase): RefereePhase {
  if (phase === 'fakeTurn' || phase === 'mirror') return 'notLooking'
  if (phase === 'spinning') return 'watching'
  if (phase === 'glint') return 'mirror'
  return REFEREE_PHASES[(REFEREE_PHASES.indexOf(phase) + 1) % REFEREE_PHASES.length]
}

/**
 * The phase Hagy enters after `phase`: as `nextPhase`, except that a warning leads to a fake turn
 * with the config's chance, and a back-turned spell to a sunglasses glint with its chance. The
 * rng is only drawn for each when the config has it, so configs without them replay as before.
 */
export function phaseAfter(phase: RefereePhase, config: RefereeConfig, rng: Rng): RefereePhase {
  if (phase === 'warning' && config.fakeTurn && rng.chance(config.fakeTurn.chance)) return 'fakeTurn'
  if (phase === 'notLooking' && config.sunglasses && rng.chance(config.sunglasses.chance)) return 'glint'
  return nextPhase(phase)
}

/** Hagy at kick-off: back turned, with a fresh not-looking length. */
export function createReferee(config: RefereeConfig, rng: Rng): RefereeState {
  const shortestCycle =
    config.notLooking.min + config.warning + config.turning + config.watching.min + config.turningBack
  // A fake cycle with no length would loop for ever on one step.
  const shortestFake = config.fakeTurn ? config.notLooking.min + config.warning + config.fakeTurn.duration : Infinity
  const { sunglasses } = config
  const shortestGlint = sunglasses ? config.notLooking.min + sunglasses.glint + sunglasses.look : Infinity
  if (shortestCycle <= 0 || shortestFake <= 0 || shortestGlint <= 0) throw new Error('referee: cycle must take some time')
  return { phase: 'notLooking', elapsed: 0, duration: rollDuration('notLooking', config, rng) }
}

/**
 * Hagy spins round to the pitch at once, taking `duration` (his mom snitched, match 4). No
 * warning sign; the spin then lands on a normal watch and the cycle goes on from there.
 */
export function spinRound(duration: Ms): RefereeState {
  return { phase: 'spinning', elapsed: 0, duration }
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
    phase = phaseAfter(phase, config, rng)
    elapsed = 0
    duration = rollDuration(phase, config, rng)
    entered.push(phase)
  }

  // Only a held phase can reach its duration here.
  return { referee: { phase, elapsed: Math.min(elapsed + left, duration), duration }, entered }
}
