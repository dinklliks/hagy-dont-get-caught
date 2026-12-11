// Shared game types: state, inputs and events. Pure data, no logic.
// Later matches (fouls, watchers, blame, VAR) extend these unions in their own tasks.

/** Milliseconds. Every time in the game is in ms. */
export type Ms = number

/** A random length between `min` and `max`. */
export interface MsRange {
  min: Ms
  max: Ms
}

// ---------- Config ----------

/** How long each phase of Hagy's turn cycle lasts. Comes from a match's level config. */
export interface RefereeConfig {
  /** Back turned: free to cause chaos. Random length each cycle. */
  notLooking: MsRange
  /** Warning sign showing (head twitch, crowd hush, hand to pocket). */
  warning: Ms
  /** Spinning round to face the pitch. */
  turning: Ms
  /** Looking at the pitch. Random length each cycle. */
  watching: MsRange
  /** Turning away again. */
  turningBack: Ms
}

/** One match's rules. */
export interface MatchConfig {
  /** Match clock: survive this long to finish. */
  length: Ms
  referee: RefereeConfig
}

// ---------- State ----------

/** Hagy's turn cycle, in order. */
export type RefereePhase = 'notLooking' | 'warning' | 'turning' | 'watching' | 'turningBack'

export interface RefereeState {
  phase: RefereePhase
  /** Time spent in the current phase. */
  elapsed: Ms
  /** Length of the current phase (random phases are rolled on entry). */
  duration: Ms
}

export type SwipeDirection = 'up' | 'down' | 'left' | 'right'

/** The innocent animation, picked by swipe direction: up stretch, down shoe, sideways whistle. */
export type InnocentPose = 'stretch' | 'shoe' | 'whistle'

/** One action at a time. */
export type PlayerState =
  | { kind: 'idle' }
  | {
      kind: 'shouting'
      /** How long the shout has been held. */
      held: Ms
      /** Points built up so far; banked on release, lost if caught. */
      unbanked: number
    }
  | { kind: 'innocent'; pose: InnocentPose }

/** How a match ended: survived the clock, or sent off with a red. */
export type MatchResult = 'survived' | 'sentOff'

/**
 * Match 1's tutorial, while it lasts: what Hagy is waiting for.
 * `shout`: his cycle doesn't start until the first shout.
 * `swipe`: his first turn waits at the end of the warning until the player looks innocent.
 * `look`: his first look (turning and watching), with no waiting; only the hint uses it.
 */
export type TutorialGate = 'shout' | 'swipe' | 'look'

export interface GameState {
  /** Match time played so far. */
  elapsed: Ms
  /** Banked points. */
  score: number
  /** Yellows this match; the second is a red. */
  yellows: number
  /** `null` while the match is running. */
  result: MatchResult | null
  referee: RefereeState
  player: PlayerState
  /** Time left after a card during which nobody can catch you again. */
  grace: Ms
  /** The tutorial step Hagy waits on; `null` when there is no tutorial or it is over. */
  tutorial: TutorialGate | null
}

// ---------- Input ----------

/** What the player did since the last step, in order. */
export type InputAction =
  | { type: 'shoutStart' }
  | { type: 'shoutEnd' }
  | { type: 'swipe'; direction: SwipeDirection }

export type StepInput = readonly InputAction[]

// ---------- Events ----------

export type Card = 'yellow' | 'red'

/** Why a watcher caught you. */
export type CatchReason = 'shouting' | 'notInnocent'

/** What happened during a step, for sound, effects and the HUD. */
export type GameEvent =
  | { type: 'warning' }
  | { type: 'caught'; reason: CatchReason }
  | { type: 'banked'; points: number }
  | { type: 'card'; card: Card }
  | { type: 'matchOver'; result: MatchResult }

export interface StepResult {
  state: GameState
  events: GameEvent[]
}
