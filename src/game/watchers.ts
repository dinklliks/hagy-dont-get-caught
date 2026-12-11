// Watchers other than Hagy, each with its own schedule and warning sign: away, warning, watching,
// and round again. Match 4 brings his mom in the stands (away is on her phone, the warning is
// phone down and glasses on). She doesn't card anyone: if she sees you exposed she snitches and
// Hagy spins round (sim.ts). Match 6 brings the linesman on the sideline (away is watching down
// the line, the warning is turning his head to the pitch). He cards you himself: if he sees you
// exposed he raises his flag (sim.ts). Match 8 brings VAR: not a look cycle but a record of
// offences and a quiet clock; after a quiet spell with an offence on the record its sign shows,
// then the replay, then a late card (sim.ts).
// Pure: state in, state out. Random phase lengths come from the injected rng.

import type {
  LinesmanConfig,
  LinesmanPhase,
  LinesmanState,
  MomConfig,
  MomPhase,
  MomState,
  Ms,
  RefereePhase,
  VarConfig,
  VarEntry,
  VarPhase,
  VarState,
  WatcherConfig,
  WatcherPhase,
  WatcherState,
} from './types.ts'
import type { Rng } from './rng.ts'

// ---------- Any watcher ----------

/**
 * A watcher's cycle, in order; after the last phase it starts again. A watcher's own extra phase
 * (mom snitching, the linesman flagging) is off this list: it is only entered from sim.ts, with
 * its length set then, and leads back to `away`.
 */
export const WATCHER_PHASES: readonly WatcherPhase[] = ['away', 'warning', 'watching']

export interface WatcherStepResult<P extends string> {
  watcher: WatcherState<P | WatcherPhase>
  /** Phases started during this step, in order. */
  entered: WatcherPhase[]
}

/** Length of `phase` for one cycle: the warning from config, the random ones rolled as whole ms. */
export function rollWatcherDuration(phase: WatcherPhase, config: WatcherConfig, rng: Rng): Ms {
  switch (phase) {
    case 'away':
      return rng.int(config.away.min, config.away.max)
    case 'warning':
      return config.warning
    case 'watching':
      return rng.int(config.watching.min, config.watching.max)
  }
}

/** The phase after `phase`: round the cycle; after a watcher's own extra phase, back to `away`. */
export function nextWatcherPhase(phase: string): WatcherPhase {
  const i = WATCHER_PHASES.indexOf(phase as WatcherPhase)
  return i < 0 ? 'away' : WATCHER_PHASES[(i + 1) % WATCHER_PHASES.length]
}

/** Whether a watcher sees the pitch in this phase: watching only. */
export function isWatcherLooking(phase: string): boolean {
  return phase === 'watching'
}

/** A watcher at kick-off: away, with a fresh away length. `who` names them in the error. */
export function createWatcher(config: WatcherConfig, rng: Rng, who = 'watcher'): WatcherState {
  if (config.away.min + config.warning + config.watching.min <= 0) throw new Error(`${who}: cycle must take some time`)
  return { phase: 'away', elapsed: 0, duration: rollWatcherDuration('away', config, rng) }
}

/**
 * Advance a watcher's cycle by `dt`. As with Hagy's, time left over at the end of a phase carries
 * into the next, and a phase ends when its elapsed time reaches its duration.
 */
export function stepWatcher<P extends string>(
  state: WatcherState<P>,
  config: WatcherConfig,
  dt: Ms,
  rng: Rng,
): WatcherStepResult<P> {
  let phase: P | WatcherPhase = state.phase
  let { elapsed, duration } = state
  const entered: WatcherPhase[] = []
  let left = dt

  while (left >= duration - elapsed) {
    left -= duration - elapsed
    const next = nextWatcherPhase(phase)
    phase = next
    elapsed = 0
    duration = rollWatcherDuration(next, config, rng)
    entered.push(next)
  }

  return { watcher: { phase, elapsed: elapsed + left, duration }, entered }
}

// ---------- Mom (match 4) ----------

/** Mom's cycle, in order; after the last phase it starts again. `snitching` is off this list. */
export const MOM_PHASES: readonly WatcherPhase[] = WATCHER_PHASES

/**
 * Hagy's phases in which mom will snitch: his back is turned and he isn't already on his way
 * round (during his warning he turns anyway; once he is turning or watching she leaves it to him).
 */
export const SNITCH_PHASES: readonly RefereePhase[] = ['notLooking', 'fakeTurn']

export interface MomStepResult {
  mom: MomState
  /** Phases started during this step, in order. */
  entered: MomPhase[]
}

/** The phase after `phase`: round the cycle; after snitching she goes back to her phone. */
export function nextMomPhase(phase: MomPhase): MomPhase {
  return nextWatcherPhase(phase)
}

/** Whether mom sees the pitch in this phase. */
export function isMomLooking(phase: MomPhase): boolean {
  return isWatcherLooking(phase)
}

/** Mom at kick-off: on her phone, with a fresh away length. */
export function createMom(config: MomConfig, rng: Rng): MomState {
  return createWatcher(config, rng, 'mom')
}

/** Advance mom's cycle by `dt` (see `stepWatcher`). */
export function stepMom(state: MomState, config: MomConfig, dt: Ms, rng: Rng): MomStepResult {
  const { watcher, entered } = stepWatcher(state, config, dt, rng)
  return { mom: watcher, entered }
}

/** Mom points and shouts for the length of Hagy's spin, then goes back to her phone. */
export function snitchingMom(config: MomConfig): MomState {
  return { phase: 'snitching', elapsed: 0, duration: config.spin }
}

// ---------- Linesman (match 6) ----------

export interface LinesmanStepResult {
  linesman: LinesmanState
  /** Phases started during this step, in order. */
  entered: LinesmanPhase[]
}

/** Whether the linesman sees the pitch in this phase (not while his flag is up). */
export function isLinesmanLooking(phase: LinesmanPhase): boolean {
  return isWatcherLooking(phase)
}

/** The linesman at kick-off: watching down the line, with a fresh away length. */
export function createLinesman(config: LinesmanConfig, rng: Rng): LinesmanState {
  return createWatcher(config, rng, 'linesman')
}

/** Advance the linesman's cycle by `dt` (see `stepWatcher`). */
export function stepLinesman(state: LinesmanState, config: LinesmanConfig, dt: Ms, rng: Rng): LinesmanStepResult {
  const { watcher, entered } = stepWatcher(state, config, dt, rng)
  return { linesman: watcher, entered }
}

/** The linesman holds his flag up for `flag` after carding you, then watches the line again. */
export function flaggingLinesman(config: LinesmanConfig): LinesmanState {
  return { phase: 'flagging', elapsed: 0, duration: config.flag }
}

// ---------- VAR (match 8) ----------

/** VAR at kick-off, or after any catch (the record has been punished): off, nothing on record. */
export function createVar(): VarState {
  return { phase: 'off', quiet: 0, elapsed: 0, duration: 0, record: [], found: null }
}

/** Put an offence on the record: a foul, or a long shout as it ends. Times only go forward. */
export function recordVar(state: VarState, entry: VarEntry): VarState {
  return { ...state, record: [...state.record, entry] }
}

/**
 * Chaos (a shout starting, a foul): the quiet starts again, and a VAR sign showing is cancelled.
 * The replay can't be cancelled.
 */
export function disturbVar(state: VarState): VarState {
  if (state.phase === 'replay') return state
  return { ...state, phase: 'off', quiet: 0, elapsed: 0, duration: 0, found: null }
}

/** The latest offence on `record` inside `window` before match time `at`, or `null`. */
export function latestOffence(record: readonly VarEntry[], at: Ms, window: Ms): VarEntry | null {
  for (let i = record.length - 1; i >= 0; i--) {
    const entry = record[i]
    if (entry.at > at) continue
    return at - entry.at < window ? entry : null
  }
  return null
}

export interface VarStepResult {
  var: VarState
  /** Phases started during this step, in order (`sign`, `replay`); the return to `off` after a replay isn't listed. */
  entered: VarPhase[]
  /** The offence a replay ending in this step found, to be carded; `null` if none ended. */
  verdict: VarEntry | null
}

/**
 * Advance VAR by `dt`, ending at match time `now`. `shouting` is whether the player shouts
 * through the step (after its actions): no quiet while shouting. While `off` the quiet grows;
 * the moment it reaches `config.quiet`, if the record has an offence within `config.window`
 * before that moment, the sign shows (the latest such offence is `found`); if not, the quiet
 * just goes on (nothing new reaches the record without chaos). After `config.sign` the replay
 * starts; after `config.replay` it gives its `verdict` and VAR starts again from nothing
 * (`createVar`), whether or not the card can be given. Leftover time carries across, as for
 * the watchers. The record keeps only what a later sign could still find.
 */
export function stepVar(state: VarState, config: VarConfig, dt: Ms, now: Ms, shouting: boolean): VarStepResult {
  let { phase, quiet, elapsed, duration, found } = state
  const entered: VarPhase[] = []
  let left = dt

  if (phase === 'off') {
    const need = config.quiet - quiet
    if (shouting) {
      quiet = 0
      left = 0
    } else if (need >= 0 && left >= need) {
      const hit = latestOffence(state.record, now - (left - need), config.window)
      if (hit !== null) {
        phase = 'sign'
        quiet = config.quiet
        elapsed = 0
        duration = config.sign
        found = hit
        left -= need
        entered.push('sign')
      } else {
        quiet += left
        left = 0
      }
    } else {
      quiet += left
      left = 0
    }
  }

  if (phase === 'sign') {
    if (left >= duration - elapsed) {
      left -= duration - elapsed
      phase = 'replay'
      elapsed = 0
      duration = config.replay
      entered.push('replay')
    } else {
      elapsed += left
      left = 0
    }
  }

  if (phase === 'replay') {
    if (left >= duration - elapsed) {
      const fresh = createVar()
      return { var: shouting ? fresh : { ...fresh, quiet: left - (duration - elapsed) }, entered, verdict: found }
    }
    elapsed += left
  }

  const record = state.record.filter((entry) => now - entry.at < config.window)
  return { var: { phase, quiet, elapsed, duration, record, found }, entered, verdict: null }
}
