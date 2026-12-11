// The campaign's matches: each one's rules (clock, Hagy's timing) and star targets.
// Balancing is edits here and in tuning.ts. Matches 2–8 are added in their own tasks.
// Names of places come from content.ts (`venues`), not from here.

import type { StarTargets } from './scoring.ts'
import { BASE_REFEREE, MATCH_LENGTH } from './tuning.ts'
import type { MatchConfig } from './types.ts'

/** Matches in the full campaign (the master plan's 8), whether built yet or not. */
export const CAMPAIGN_MATCHES = 8

export interface Level {
  /** Match number, from 1. */
  number: number
  /** The match's name, shown on the intro and result screens. */
  title: string
  /** What this match brings, one line for the intro. */
  newThing: string
  config: MatchConfig
  stars: StarTargets
}

/**
 * Match 1, friendly in the park: shout and look innocent; Hagy is slow and every warning sign
 * shows. A steady player banks about 1,400 in 60 s (about six turn cycles of a 6–7 s shout);
 * the targets are first guesses for the tuning pass.
 */
const MATCH_1: Level = {
  number: 1,
  title: 'משחק ידידות',
  newThing: 'החזיקו כדי לצעוק "חאגאי", והחליקו כדי להיראות תמימים כשהוא מסתובב.',
  config: { length: MATCH_LENGTH, referee: BASE_REFEREE },
  stars: { two: 800, three: 1400 },
}

/** The matches built so far, in order. */
export const LEVELS: readonly Level[] = [MATCH_1]

/** The match with this number, or `undefined`. */
export function levelByNumber(number: number): Level | undefined {
  return LEVELS.find((level) => level.number === number)
}

/** The match after `level`, or `undefined` at the end of the built campaign. */
export function nextLevel(level: Level): Level | undefined {
  return levelByNumber(level.number + 1)
}
