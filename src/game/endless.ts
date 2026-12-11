// Endless "extra time": every trick of the campaign at once, getting faster, scored by how long
// you last. Pure. It starts from the cup final's rules (so all of Hagy's tricks come at random:
// fake turns and sunglasses glints by chance, mom and the linesman on their own random cycles,
// his ears and VAR), adds the time-wasting rule, and has no clock: the run ends with the red.
// Every `ENDLESS_STAGE` the watchers' times shrink, down to the last stage. The config is picked
// by match time on each step; phases already running keep the length they were rolled with.

import { CAMPAIGN_MATCHES, levelByNumber } from './levels.ts'
import type { Rng } from './rng.ts'
import { createGame } from './sim.ts'
import {
  ENDLESS_LAST_STAGE,
  ENDLESS_MIN_REACTION,
  ENDLESS_SPEEDUP,
  ENDLESS_STAGE,
  ENDLESS_TIME_WASTING,
} from './tuning.ts'
import type { GameState, MatchConfig, Ms, MsRange, WatcherConfig } from './types.ts'

/** Shown on the intro and the campaign row. */
export const ENDLESS_TITLE = 'הארכה'

/** What the run is, one line for the intro. */
export const ENDLESS_NEW_THING =
  'כל הטריקים ביחד, ומהר יותר ויותר. אין שעון: משחקים עד האדום. ואל תבזבזו זמן: שקט ארוך מדי כשחאגאי עם הגב זה צהוב.'

/** The cup final's rules, where extra time starts. */
const FINAL: MatchConfig = levelByNumber(CAMPAIGN_MATCHES)!.config

/** The speed stage at match time `elapsed`: 0 at kick-off, one more every `ENDLESS_STAGE`, up to the last. */
export function endlessStage(elapsed: Ms): number {
  return Math.min(ENDLESS_LAST_STAGE, Math.max(0, Math.floor(elapsed / ENDLESS_STAGE)))
}

/** How long times are at `stage`, as a share of the cup final's: 1 at stage 0, shrinking each stage. */
export function endlessPace(stage: number): number {
  return ENDLESS_SPEEDUP ** stage
}

/** `ms` at `pace`, in whole ms, never below `floor` (a time already under it stays as it was). */
function faster(ms: Ms, pace: number, floor: Ms = 0): Ms {
  return Math.max(Math.min(ms, floor), Math.round(ms * pace))
}

function fasterRange(range: MsRange, pace: number): MsRange {
  return { min: faster(range.min, pace), max: faster(range.max, pace) }
}

function fasterWatcher<C extends WatcherConfig>(watcher: C, pace: number): C {
  return {
    ...watcher,
    away: fasterRange(watcher.away, pace),
    warning: faster(watcher.warning, pace, ENDLESS_MIN_REACTION),
    watching: fasterRange(watcher.watching, pace),
  }
}

/**
 * The rules at `stage`: the cup final's with every watcher time (Hagy's, mom's, the linesman's)
 * at `endlessPace(stage)`, warning signs, the glint and mom's spin no shorter than
 * `ENDLESS_MIN_REACTION`, and the time-wasting limit shrinking at the same pace. The ears, VAR,
 * opponents and teammates stay as in the final. No clock (`length` is infinite).
 */
export function endlessConfigAt(stage: number): MatchConfig {
  const pace = endlessPace(stage)
  const { referee, mom, linesman } = FINAL
  return {
    ...FINAL,
    length: Number.POSITIVE_INFINITY,
    referee: {
      ...referee,
      notLooking: fasterRange(referee.notLooking, pace),
      warning: faster(referee.warning, pace, ENDLESS_MIN_REACTION),
      turning: faster(referee.turning, pace),
      watching: fasterRange(referee.watching, pace),
      turningBack: faster(referee.turningBack, pace),
      fakeTurn: referee.fakeTurn && { ...referee.fakeTurn, duration: faster(referee.fakeTurn.duration, pace) },
      sunglasses: referee.sunglasses && {
        ...referee.sunglasses,
        glint: faster(referee.sunglasses.glint, pace, ENDLESS_MIN_REACTION),
        look: faster(referee.sunglasses.look, pace),
      },
    },
    mom: mom && { ...fasterWatcher(mom, pace), spin: faster(mom.spin, pace, ENDLESS_MIN_REACTION) },
    linesman: linesman && { ...fasterWatcher(linesman, pace), flag: faster(linesman.flag, pace) },
    timeWasting: { limit: faster(ENDLESS_TIME_WASTING, pace) },
  }
}

/** One config per stage, built once, so each step reuses them. */
const STAGES: readonly MatchConfig[] = Array.from({ length: ENDLESS_LAST_STAGE + 1 }, (_, i) => endlessConfigAt(i))

/** The rules at match time `elapsed`: pass this to `step` and the HUD each frame. */
export function endlessConfig(elapsed: Ms): MatchConfig {
  return STAGES[endlessStage(elapsed)]
}

/** An endless run at kick-off. */
export function createEndless(rng: Rng): GameState {
  return createGame(endlessConfig(0), rng)
}
