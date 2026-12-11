// Saved progress under `hagy:v1`, one JSON object: best stars per match, the best endless time
// and the match 1 tutorial flag. Unlocks aren't stored: a match is open once the one before it
// has a star, so they can't disagree with the stars.
// Forgiving: missing storage, a throwing storage or a value that isn't an object all read as
// "nothing saved", a bad field reads as that field's empty value, and saving keeps any other
// fields already in the object. The old game's `chagai:v1` is only ever read, never written.

import type { Stars } from './game/scoring.ts'
import { MAX_STARS } from './game/scoring.ts'
import type { Ms } from './game/types.ts'
import type { KeyValueStorage } from './storage.ts'

export const PROGRESS_KEY = 'hagy:v1'
/** The old yellow-card game's lifetime totals (`{ yellow, red, green }`). Read only. */
export const OLD_TOTALS_KEY = 'chagai:v1'

export interface Progress {
  /** Best stars per match number; a match never finished without a red has no entry. */
  stars: Readonly<Record<number, Stars>>
  /** Longest endless run, or `null` before the first one. */
  bestEndless: Ms | null
  /** The match 1 tutorial has been played through once. */
  tutorialSeen: boolean
}

export const EMPTY_PROGRESS: Progress = { stars: {}, bestEndless: null, tutorialSeen: false }

/** The saved object as stored, or `{}` when there is none or it can't be read. */
function readObject(storage: KeyValueStorage | undefined, key: string): Record<string, unknown> {
  try {
    const raw = storage?.getItem(key)
    if (!raw) return {}
    const saved: unknown = JSON.parse(raw)
    return isObject(saved) ? saved : {}
  } catch {
    return {}
  }
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function readStars(value: unknown): Record<number, Stars> {
  const stars: Record<number, Stars> = {}
  if (!isObject(value)) return stars
  for (const [key, count] of Object.entries(value)) {
    const number = Number(key)
    if (!Number.isInteger(number) || number < 1) continue
    if (typeof count !== 'number' || !Number.isInteger(count) || count < 1 || count > MAX_STARS) continue
    stars[number] = count as Stars
  }
  return stars
}

function readTime(value: unknown): Ms | null {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : null
}

export function loadProgress(storage: KeyValueStorage | undefined): Progress {
  const saved = readObject(storage, PROGRESS_KEY)
  return {
    stars: readStars(saved.stars),
    bestEndless: readTime(saved.bestEndless),
    tutorialSeen: saved.tutorialSeen === true,
  }
}

/** Writes `progress`, keeping any fields this version doesn't know. Failures are ignored. */
export function saveProgress(storage: KeyValueStorage | undefined, progress: Progress): void {
  try {
    const { stars, bestEndless, tutorialSeen } = progress
    const saved = { ...readObject(storage, PROGRESS_KEY), stars, bestEndless, tutorialSeen }
    storage?.setItem(PROGRESS_KEY, JSON.stringify(saved))
  } catch {
    // ignore: progress still holds for this visit
  }
}

/** Clears saved progress (stars, unlocks, best time and the tutorial flag) and returns it empty. */
export function resetProgress(storage: KeyValueStorage | undefined): Progress {
  try {
    storage?.removeItem(PROGRESS_KEY)
  } catch {
    // ignore
  }
  return EMPTY_PROGRESS
}

/** Progress with a finished match's stars, keeping the better of the old and new. A red (0) changes nothing. */
export function withStars(progress: Progress, number: number, stars: Stars): Progress {
  if (stars <= (progress.stars[number] ?? 0)) return progress
  return { ...progress, stars: { ...progress.stars, [number]: stars } }
}

/** Progress with an endless run's time, keeping the longer. */
export function withEndlessTime(progress: Progress, time: Ms): Progress {
  if (progress.bestEndless !== null && time <= progress.bestEndless) return progress
  return { ...progress, bestEndless: time }
}

/** Match 1 is always open; each later match opens once the one before it is survived. */
export function isUnlocked(progress: Progress, number: number): boolean {
  return number <= 1 || (progress.stars[number - 1] ?? 0) > 0
}

/** The last of `levels` (in match order) that is open; `undefined` only when `levels` is empty. */
export function latestUnlocked<T extends { number: number }>(progress: Progress, levels: readonly T[]): T | undefined {
  return levels.findLast((level) => isUnlocked(progress, level.number)) ?? levels[0]
}

/** Endless opens once the last campaign match is survived. */
export function isEndlessUnlocked(progress: Progress, campaignMatches: number): boolean {
  return (progress.stars[campaignMatches] ?? 0) > 0
}

/** Anything worth a reset: a star, an endless time or the tutorial seen. */
export function hasProgress(progress: Progress): boolean {
  return Object.keys(progress.stars).length > 0 || progress.bestEndless !== null || progress.tutorialSeen
}

/** The match 1 tutorial has been played through once. */
export function loadTutorialSeen(storage: KeyValueStorage | undefined): boolean {
  return loadProgress(storage).tutorialSeen
}

export function saveTutorialSeen(storage: KeyValueStorage | undefined): void {
  saveProgress(storage, { ...loadProgress(storage), tutorialSeen: true })
}

/** Yellows given in the old game, for the menu's callback line; 0 when there are none or they can't be read. */
export function loadOldYellows(storage: KeyValueStorage | undefined): number {
  const yellow = readObject(storage, OLD_TOTALS_KEY).yellow
  return typeof yellow === 'number' && Number.isInteger(yellow) && yellow > 0 ? yellow : 0
}
