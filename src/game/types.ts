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
  /** Fake turns (from match 3). Left out: every warning leads to a real turn. */
  fakeTurn?: FakeTurnConfig
  /** Mirrored sunglasses (from match 5). Left out: his back turned means he can't see. */
  sunglasses?: SunglassesConfig
}

/**
 * A fake turn: after the warning sign Hagy half-turns, then snaps back to not looking, without
 * ever seeing the pitch. The warning gives no hint which kind of turn is coming.
 */
export interface FakeTurnConfig {
  /** Chance that a warning leads to a fake turn instead of a real one (0 to 1). */
  chance: number
  /** The whole fake: the half-turn and the snap back. */
  duration: Ms
}

/**
 * Mirrored sunglasses (match 5): some back-turned spells end in a glint on his lenses, then a
 * short look behind him in them, without turning round; then his back is turned again.
 */
export interface SunglassesConfig {
  /** Chance that a back-turned spell ends in a glint and a look behind instead of the warning sign (0 to 1). */
  chance: number
  /** The glint: the warning sign for the look behind. */
  glint: Ms
  /** The look behind in the lenses: he sees the pitch. */
  look: Ms
}

/** One match's rules. */
export interface MatchConfig {
  /** Match clock: survive this long to finish. */
  length: Ms
  referee: RefereeConfig
  /** Opponents on the pitch that can be fouled (from match 2). Left out or 0: none. */
  opponents?: number
  /** Hagy's mom in the stands (from match 4). Left out: no mom. */
  mom?: MomConfig
  /**
   * Teammates on the pitch who can take a card for you (from match 5), up to `MAX_TEAMMATES`.
   * Left out or 0: no teammates and no blame.
   */
  teammates?: number
  /** The linesman on the sideline (from match 6). Left out: no linesman. */
  linesman?: LinesmanConfig
  /** Hagy's ears (from match 7): a shout held too long is heard. Left out: he only sees. */
  ears?: EarsConfig
  /** VAR (from match 8): after a quiet spell it replays the last seconds and can card you late. Left out: no VAR. */
  var?: VarConfig
  /** Time-wasting (endless only): too long quiet with his back turned is a card. Left out: no such rule. */
  timeWasting?: TimeWastingConfig
}

/**
 * Time-wasting (endless "extra time"): with nothing at stake but the clock, the safest play is to
 * stand innocent forever, so Hagy books you for a quiet spell. Quiet is time with no shout held
 * and no foul, counted only while his back is turned with no sign showing (`notLooking`), so
 * waiting out his look, a sign or a fake never counts.
 */
export interface TimeWastingConfig {
  /** Quiet time with his back turned before the card. */
  limit: Ms
}

/**
 * VAR (match 8): it keeps a rolling record of offences (fouls and long shouts). After `quiet` with
 * no chaos (no shout, no foul) and an offence in the last `window`, the VAR sign shows for `sign`:
 * chaos then cancels it. Otherwise the replay runs for `replay`, and then the offence it found is
 * carded like any catch.
 */
export interface VarConfig {
  /** Quiet time (no shout held, no foul) before the VAR sign shows. */
  quiet: Ms
  /** How far back the replay looks, from the moment the sign shows. */
  window: Ms
  /** The VAR sign: the time left to cancel it by causing chaos again. */
  sign: Ms
  /** The replay: too late to cancel; the card comes at its end. */
  replay: Ms
  /** A shout held longer than this is a long shout: an offence on the record. */
  longShout: Ms
}

/**
 * Hagy's ears (match 7): loudness is how long the shout has been held (no microphone). Held past
 * `limit`, he hears it and you are caught, whichever way he faces.
 */
export interface EarsConfig {
  /** The marked line on the loudness meter: the longest a shout can be held unheard. */
  limit: Ms
}

/** A watcher other than Hagy (mom, the linesman): their own look cycle, away, warning sign, watching. */
export interface WatcherConfig {
  /** Not watching the pitch. Random length each cycle. */
  away: MsRange
  /** Their warning sign before they look. */
  warning: Ms
  /** Watching the pitch. Random length each cycle. */
  watching: MsRange
}

/**
 * Hagy's mom in the stands (match 4): away is on her phone; her warning sign is the phone down
 * and her glasses on. If she sees you exposed while his back is turned she snitches, and he spins
 * round fast.
 */
export interface MomConfig extends WatcherConfig {
  /** How long Hagy takes to spin round once she snitches: the time left to look innocent. */
  spin: Ms
}

/**
 * The linesman (match 6): away is watching down the line; his warning sign is turning his head
 * to the pitch. If he sees you exposed while he watches he raises his flag and cards you himself,
 * whichever way Hagy faces.
 */
export interface LinesmanConfig extends WatcherConfig {
  /** How long his flag stays up after a catch; then he watches the line again. */
  flag: Ms
}

// ---------- State ----------

/**
 * Hagy's turn cycle, in order. `fakeTurn` (match 3) replaces `turning`, `watching` and
 * `turningBack` in some cycles: after it he is back to not looking. `spinning` (match 4) is the
 * fast turn when his mom snitches, with no warning sign; it leads into `watching`. `glint` and
 * `mirror` (match 5) come after some back-turned spells instead of the warning: his sunglasses
 * glint, then he looks behind him in them with his back still turned, then back to not looking.
 */
export type RefereePhase =
  | 'notLooking'
  | 'warning'
  | 'turning'
  | 'watching'
  | 'turningBack'
  | 'fakeTurn'
  | 'spinning'
  | 'glint'
  | 'mirror'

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

/** A watcher's cycle: `away`, `warning`, `watching`, and round again. */
export type WatcherPhase = 'away' | 'warning' | 'watching'

export interface WatcherState<P extends string = WatcherPhase> {
  phase: P
  /** Time spent in the current phase. */
  elapsed: Ms
  /** Length of the current phase (random phases are rolled on entry). */
  duration: Ms
}

/**
 * Mom's cycle: `away`, `warning`, `watching`, and round again. `snitching` (pointing and shouting
 * while Hagy spins round) replaces the rest of a watch when she catches you; then she is away.
 */
export type MomPhase = WatcherPhase | 'snitching'

export type MomState = WatcherState<MomPhase>

/**
 * The linesman's cycle, like mom's. `flagging` (flag raised: he carded you) replaces the rest of
 * a watch when he catches you; then he is away.
 */
export type LinesmanPhase = WatcherPhase | 'flagging'

export type LinesmanState = WatcherState<LinesmanPhase>

/** What VAR can find on the record (match 8): a foul, or a shout held past `VarConfig.longShout`. */
export type VarOffence = 'foul' | 'longShout'

/** One offence on VAR's record. */
export interface VarEntry {
  /** Match time it happened: the foul, or the end of the long shout. */
  at: Ms
  offence: VarOffence
}

/**
 * VAR's moment: `off` (counting the quiet), `sign` (the VAR sign showing; chaos cancels it),
 * `replay` (too late to cancel; the card comes at its end).
 */
export type VarPhase = 'off' | 'sign' | 'replay'

export interface VarState {
  phase: VarPhase
  /** Quiet time so far: since the last shout ended or the last foul. Only counted while `off`. */
  quiet: Ms
  /** Time spent in `sign` or `replay`; 0 while `off`. */
  elapsed: Ms
  /** Length of `sign` or `replay` (set on entry from the config); 0 while `off`. */
  duration: Ms
  /** Offences still inside the window, oldest first. */
  record: VarEntry[]
  /** The offence the sign and the replay are about (the latest in the window when the sign showed); `null` while `off`. */
  found: VarEntry | null
}

/** An opponent on the pitch. */
export interface OpponentState {
  /** Time left lying on the grass after a foul, as evidence; 0 when standing. */
  down: Ms
}

/** A teammate on the pitch (match 5). */
export interface TeammateState {
  /** The last card this teammate took for you; `null` before any. A red sends him off: no more blame on him. */
  card: Card | null
}

/**
 * Blame (match 5): after a catch the card waits for a short window, and tapping a teammate in it
 * gives him the card instead. A few uses per match.
 */
export interface BlameState {
  /** Blame uses left this match. */
  left: number
  /** The card waiting while the window is open; `null` when it is closed. */
  pending: Card | null
  /** Time left to blame a teammate for the pending card; 0 when closed. */
  window: Ms
}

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
  /** The opponents, one per `MatchConfig.opponents`, in pitch order (left to right). */
  opponents: OpponentState[]
  /** Hagy's mom in the stands; `null` when the match has none. */
  mom: MomState | null
  /** The linesman on the sideline; `null` when the match has none. */
  linesman: LinesmanState | null
  /** The teammates, one per `MatchConfig.teammates`, in pitch order (left to right). */
  teammates: TeammateState[]
  /** Blame uses and the open window; `null` when the match has no teammates. */
  blame: BlameState | null
  /** VAR's record and moment (match 8); `null` when the match has no VAR. */
  var: VarState | null
  /** Time-wasting (endless): quiet time with his back turned so far; `null` when the match has no such rule. */
  wasted: Ms | null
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
  /** Foul the opponent at this index (a tap on them, or keys `1`–`3`). */
  | { type: 'foul'; opponent: number }
  /** Blame the teammate at this index for the pending card (a tap on them, or keys `Q`/`W`). */
  | { type: 'blame'; teammate: number }

export type StepInput = readonly InputAction[]

// ---------- Events ----------

export type Card = 'yellow' | 'red'

/**
 * Why a watcher caught you (Hagy, or the linesman's flag), or why mom snitched: mid-shout, not in
 * the innocent pose, or a fouled opponent still down. `loud` is Hagy hearing a shout held past
 * the line (match 7), `var` is VAR's late card for an offence on the replay (match 8; what it
 * found is on the `var` event), and `wasting` is Hagy booking a quiet spell (endless): only
 * reasons for a catch, never for mom.
 */
export type CatchReason = 'shouting' | 'notInnocent' | 'evidence' | 'loud' | 'var' | 'wasting'

/** What happened during a step, for sound, effects and the HUD. */
export type GameEvent =
  | { type: 'warning' }
  /** His sunglasses glint (match 5): a look behind him is coming. */
  | { type: 'glint' }
  /**
   * A watcher caught you. With blame uses left (match 5) the card then waits for the blame window,
   * so it comes later, as a `card` or a `blame` event.
   */
  | { type: 'caught'; reason: CatchReason }
  | { type: 'banked'; points: number }
  | { type: 'foul'; opponent: number; points: number }
  /** Mom saw you and called Hagy: he spins round. Not a card yet. */
  | { type: 'snitch'; reason: CatchReason }
  /**
   * The linesman saw you and raised his flag (match 6). The `caught` event for his catch follows
   * in the same step, then the card as for any catch.
   */
  | { type: 'flag'; reason: CatchReason }
  /** The VAR sign shows (match 8): an offence is on the record. Chaos now cancels it. */
  | { type: 'varCheck' }
  /**
   * VAR's replay found this offence (match 8): the `caught` event (reason `var`) follows in the
   * same step, then the card as for any catch.
   */
  | { type: 'var'; offence: VarOffence }
  | { type: 'card'; card: Card }
  /** A teammate took the card for you (match 5). */
  | { type: 'blame'; teammate: number; card: Card }
  | { type: 'matchOver'; result: MatchResult }

export interface StepResult {
  state: GameState
  events: GameEvent[]
}
