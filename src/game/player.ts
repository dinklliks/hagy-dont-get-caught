// The player: shout, innocent pose, foul, blame, how loud a shout is, and the one-action-at-a-time rule.
// Pure: state in, state out. Catching, cards, the fouled opponents and the blamed teammates live in sim.ts.

import {
  SHOUT_MULTIPLIER_MAX,
  SHOUT_MULTIPLIER_PER_SECOND,
  SHOUT_MULTIPLIER_START,
  SHOUT_POINTS_PER_SECOND,
} from './tuning.ts'
import type { CatchReason, InnocentPose, InputAction, Ms, PlayerState, SwipeDirection } from './types.ts'

export interface ActionResult {
  player: PlayerState
  /** Points banked by this action (a shout ending), or `null` if nothing was banked. */
  banked: number | null
}

/** Shout multiplier after holding for `held`. */
export function shoutMultiplier(held: Ms): number {
  return Math.min(SHOUT_MULTIPLIER_START + (SHOUT_MULTIPLIER_PER_SECOND * held) / 1000, SHOUT_MULTIPLIER_MAX)
}

/**
 * Points built up by a shout held for `held`: points per second times the multiplier,
 * summed over the hold. Worked out exactly, so it doesn't depend on frame size.
 */
export function shoutPoints(held: Ms): number {
  const seconds = held / 1000
  const rate = SHOUT_MULTIPLIER_PER_SECOND
  const toCap = rate > 0 ? Math.max(0, (SHOUT_MULTIPLIER_MAX - SHOUT_MULTIPLIER_START) / rate) : Infinity
  const growing = Math.min(seconds, toCap)
  const capped = seconds - growing
  return (
    SHOUT_POINTS_PER_SECOND *
    (SHOUT_MULTIPLIER_START * growing + (rate * growing * growing) / 2 + SHOUT_MULTIPLIER_MAX * capped)
  )
}

/** The innocent animation for a swipe: up stretch, down shoe, sideways whistle. */
export function poseFor(direction: SwipeDirection): InnocentPose {
  switch (direction) {
    case 'up':
      return 'stretch'
    case 'down':
      return 'shoe'
    case 'left':
    case 'right':
      return 'whistle'
  }
}

/** Ends a shout and banks its points, rounded to whole points. */
function bank(player: PlayerState): number | null {
  return player.kind === 'shouting' ? Math.round(player.unbanked) : null
}

/** Whether a foul can be made now. One action at a time: not while shouting. */
export function canFoul(player: PlayerState): boolean {
  return player.kind !== 'shouting'
}

/** Whether a teammate can be blamed now. One action at a time: not while shouting. */
export function canBlame(player: PlayerState): boolean {
  return player.kind !== 'shouting'
}

/**
 * Apply one input action. One action at a time: a swipe always wins and ends a shout
 * (banking it); a second shout start or a stray shout end is ignored. A foul is ignored
 * while shouting; otherwise it ends the innocent pose (sim.ts checks the opponent and scores it).
 * Blame never changes the player: pointing at a teammate keeps whatever pose you are in
 * (sim.ts checks the window and hands him the card).
 */
export function applyAction(player: PlayerState, action: InputAction): ActionResult {
  switch (action.type) {
    case 'shoutStart':
      if (player.kind === 'shouting') return { player, banked: null }
      return { player: { kind: 'shouting', held: 0, unbanked: 0 }, banked: null }
    case 'shoutEnd':
      if (player.kind !== 'shouting') return { player, banked: null }
      return { player: { kind: 'idle' }, banked: bank(player) }
    case 'swipe':
      return { player: { kind: 'innocent', pose: poseFor(action.direction) }, banked: bank(player) }
    case 'foul':
      return { player: canFoul(player) ? { kind: 'idle' } : player, banked: null }
    case 'blame':
      return { player, banked: null }
  }
}

/** Advance time: a shout keeps building. Other states don't change with time. */
export function advancePlayer(player: PlayerState, dt: Ms): PlayerState {
  if (player.kind !== 'shouting') return player
  const held = player.held + dt
  return { kind: 'shouting', held, unbanked: shoutPoints(held) }
}

/** Why a looking watcher would catch this player, or `null` if they look innocent. */
export function exposure(player: PlayerState): CatchReason | null {
  switch (player.kind) {
    case 'innocent':
      return null
    case 'shouting':
      return 'shouting'
    case 'idle':
      return 'notInnocent'
  }
}

/**
 * Whether Hagy hears this player (match 7): a shout held past `limit`, the marked line on the
 * loudness meter. Loudness is only the length of the hold.
 */
export function isTooLoud(player: PlayerState, limit: Ms): boolean {
  return player.kind === 'shouting' && player.held > limit
}
