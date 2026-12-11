// Stars for a finished match. Pure. The score targets for each match live in levels.ts.

import type { MatchResult } from './types.ts'

/** 0 is a red (retry); surviving the clock gives 1 to 3. */
export type Stars = 0 | 1 | 2 | 3

export const MAX_STARS = 3

/** Banked points needed for the second and third star. Surviving alone is one star. */
export interface StarTargets {
  two: number
  three: number
}

/**
 * Stars for a match: none when sent off, whatever the score; otherwise one for surviving,
 * two at `targets.two` points and three at `targets.three` (a target reached exactly counts).
 */
export function starsFor(result: MatchResult, score: number, targets: StarTargets): Stars {
  if (result !== 'survived') return 0
  if (score >= targets.three) return 3
  if (score >= targets.two) return 2
  return 1
}
