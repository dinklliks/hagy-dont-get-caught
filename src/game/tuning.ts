// Every timing and scoring number in one place, so balancing is edits here and in levels.ts.
// All times are in ms.

import type { Ms, RefereeConfig, RefereePhase } from './types.ts'

// ---------- Frame loop and pause ----------

/** Longest time one frame may advance the match, so a stall or background tab never jumps the clock. */
export const MAX_FRAME_STEP: Ms = 50
/** Resume countdown after a pause (3-2-1). */
export const RESUME_COUNTDOWN: Ms = 3000

// ---------- Input ----------

/**
 * How far a finger or mouse must travel (CSS px, not ms) to count as a swipe. A held shout
 * finger also swipes by leaving the shout button before this.
 */
export const SWIPE_DISTANCE = 30

// ---------- Match ----------

/** Default match clock; matches run 60–90 seconds. */
export const MATCH_LENGTH: Ms = 60_000
/** Yellows that make a red. */
export const YELLOWS_FOR_RED = 2
/**
 * After a card nobody can catch you for this long, so a player still exposed on the next
 * frame doesn't take a second yellow at once. Still watched when it runs out: caught again.
 */
export const CARD_GRACE: Ms = 1000

// ---------- Shout ----------

/** Points per second of shouting, before the multiplier. */
export const SHOUT_POINTS_PER_SECOND = 10
/** Multiplier at the start of a hold. */
export const SHOUT_MULTIPLIER_START = 1
/** Multiplier gained per second of holding. */
export const SHOUT_MULTIPLIER_PER_SECOND = 1
/** Multiplier cap. */
export const SHOUT_MULTIPLIER_MAX = 5

// ---------- Hagy's turn cycle ----------

/** The slowest, most obvious cycle (match 1). Levels start from this and speed it up. */
export const BASE_REFEREE: RefereeConfig = {
  notLooking: { min: 4000, max: 7000 },
  warning: 1500,
  turning: 400,
  watching: { min: 1500, max: 2500 },
  turningBack: 400,
}

/**
 * Phases in which Hagy sees the pitch. Only once his gaze has landed: the turn itself is
 * part of the reaction window after the warning sign. `mirror` is the look behind him in his
 * sunglasses (match 5); its glint is the reaction window.
 */
export const LOOKING_PHASES: readonly RefereePhase[] = ['watching', 'mirror']

// ---------- Later matches (fixed by the master plan) ----------

/** A fouled opponent stays down as evidence this long (match 2). */
export const FOUL_EVIDENCE: Ms = 3000
/** Points a foul scores at once (match 2). About a 2.5 s shout. */
export const FOUL_POINTS = 50
/** Most opponents a match can have: the pitch has room for this many, and keys `1`–`3` reach them. */
export const MAX_OPPONENTS = 3
/** Blame uses per match (match 5). */
export const BLAME_USES = 2
/**
 * After a catch the card waits this long for you to blame a teammate (match 5). Nobody can
 * catch you while it is open, and the grace starts when the card goes to you or him.
 */
export const BLAME_WINDOW: Ms = 1500
/** Most teammates a match can have: keys `Q` and `W` reach them. */
export const MAX_TEAMMATES = 2
/** Quiet time before the VAR sign shows (match 8). */
export const VAR_QUIET: Ms = 2500
/** How far back VAR replays (match 8), from the moment its sign shows. */
export const VAR_WINDOW: Ms = 5000
/**
 * How long the VAR sign shows before the replay (match 8): the time to cancel it with chaos.
 * Long enough that a player who went innocent for Hagy's look can start again once he turns back.
 */
export const VAR_SIGN: Ms = 2000
/** The replay moment before VAR's late card (match 8). Too late to cancel. */
export const VAR_REPLAY: Ms = 1500
/**
 * A shout held longer than this is a long shout that VAR cards on replay (match 8): a ×3
 * multiplier, under match 7's ears line, so it costs something when the ears are there too.
 */
export const VAR_LONG_SHOUT: Ms = 2000

// ---------- Endless "extra time" ----------

/** The endless run speeds up one stage every this long. */
export const ENDLESS_STAGE: Ms = 20_000
/** Each stage's times are this share of the stage before's (Hagy, mom and the linesman all speed up). */
export const ENDLESS_SPEEDUP = 0.92
/** The last, fastest stage (reached after 160 s): times are about half the cup final's. */
export const ENDLESS_LAST_STAGE = 8
/** No warning sign, glint or snitch spin gets shorter than this as the run speeds up: still time to react. */
export const ENDLESS_MIN_REACTION: Ms = 500
/**
 * Quiet time with Hagy's back turned before the time-wasting yellow, at the start of the run;
 * it shortens with the stages (about 4 s at the last). Longer than his longest back-turned spell,
 * so sitting out one spell is fine but not two.
 */
export const ENDLESS_TIME_WASTING: Ms = 8000
