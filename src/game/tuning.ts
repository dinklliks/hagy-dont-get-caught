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
 * part of the reaction window after the warning sign.
 */
export const LOOKING_PHASES: readonly RefereePhase[] = ['watching']

// ---------- Later matches (fixed by the master plan) ----------

/** A fouled opponent stays down as evidence this long (match 2). */
export const FOUL_EVIDENCE: Ms = 3000
/** Blame uses per match (match 5). */
export const BLAME_USES = 2
/** Quiet time before the VAR sign shows (match 8). */
export const VAR_QUIET: Ms = 2500
/** How far back VAR replays (match 8). */
export const VAR_WINDOW: Ms = 5000
