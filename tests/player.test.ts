import { describe, expect, it } from 'vitest'
import {
  advancePlayer,
  applyAction,
  exposure,
  poseFor,
  shoutMultiplier,
  shoutPoints,
} from '../src/game/player.ts'
import {
  SHOUT_MULTIPLIER_MAX,
  SHOUT_MULTIPLIER_PER_SECOND,
  SHOUT_MULTIPLIER_START,
  SHOUT_POINTS_PER_SECOND,
} from '../src/game/tuning.ts'
import type { PlayerState } from '../src/game/types.ts'

const idle: PlayerState = { kind: 'idle' }
const shouting = (held: number): PlayerState => ({ kind: 'shouting', held, unbanked: shoutPoints(held) })

/** Seconds of holding until the multiplier hits its cap. */
const TO_CAP = (SHOUT_MULTIPLIER_MAX - SHOUT_MULTIPLIER_START) / SHOUT_MULTIPLIER_PER_SECOND

describe('shout scoring', () => {
  it('grows the multiplier with the hold, up to the cap', () => {
    expect(shoutMultiplier(0)).toBe(SHOUT_MULTIPLIER_START)
    expect(shoutMultiplier(1000)).toBe(SHOUT_MULTIPLIER_START + SHOUT_MULTIPLIER_PER_SECOND)
    expect(shoutMultiplier(TO_CAP * 1000)).toBe(SHOUT_MULTIPLIER_MAX)
    expect(shoutMultiplier(TO_CAP * 1000 + 60_000)).toBe(SHOUT_MULTIPLIER_MAX)
  })

  it('builds points as rate times multiplier over the hold', () => {
    expect(shoutPoints(0)).toBe(0)
    const oneSecond =
      SHOUT_POINTS_PER_SECOND * (SHOUT_MULTIPLIER_START + SHOUT_MULTIPLIER_PER_SECOND / 2)
    expect(shoutPoints(1000)).toBeCloseTo(oneSecond)
    // Past the cap every second is worth the capped rate.
    const capped = TO_CAP * 1000
    expect(shoutPoints(capped + 1000) - shoutPoints(capped)).toBeCloseTo(
      SHOUT_POINTS_PER_SECOND * SHOUT_MULTIPLIER_MAX,
    )
    // A longer hold is always worth more per second.
    expect(shoutPoints(4000) / 4).toBeGreaterThan(shoutPoints(1000))
  })

  it('builds the same points however the time is stepped', () => {
    let small = applyAction(idle, { type: 'shoutStart' }).player
    for (let i = 0; i < 375; i++) small = advancePlayer(small, 16)
    const big = advancePlayer(applyAction(idle, { type: 'shoutStart' }).player, 375 * 16)
    expect(small.kind).toBe('shouting')
    if (small.kind !== 'shouting' || big.kind !== 'shouting') return
    expect(small.held).toBe(big.held)
    expect(small.unbanked).toBeCloseTo(big.unbanked)
  })

  it('leaves idle and innocent players alone as time passes', () => {
    const innocent: PlayerState = { kind: 'innocent', pose: 'shoe' }
    expect(advancePlayer(idle, 500)).toBe(idle)
    expect(advancePlayer(innocent, 500)).toBe(innocent)
  })
})

describe('applyAction', () => {
  it('starts a shout from idle or innocent, and ignores a second start', () => {
    expect(applyAction(idle, { type: 'shoutStart' })).toEqual({ player: shouting(0), banked: null })
    expect(applyAction({ kind: 'innocent', pose: 'whistle' }, { type: 'shoutStart' }).player).toEqual(
      shouting(0),
    )
    const held = shouting(1200)
    expect(applyAction(held, { type: 'shoutStart' })).toEqual({ player: held, banked: null })
  })

  it('banks the shout on release, rounded to whole points', () => {
    const held = shouting(1234)
    expect(applyAction(held, { type: 'shoutEnd' })).toEqual({
      player: idle,
      banked: Math.round(shoutPoints(1234)),
    })
  })

  it('ignores a release with no shout going', () => {
    const innocent: PlayerState = { kind: 'innocent', pose: 'stretch' }
    expect(applyAction(idle, { type: 'shoutEnd' })).toEqual({ player: idle, banked: null })
    expect(applyAction(innocent, { type: 'shoutEnd' })).toEqual({ player: innocent, banked: null })
  })

  it('lets a swipe win over a shout: it ends and banks it, then looks innocent', () => {
    expect(applyAction(shouting(2000), { type: 'swipe', direction: 'up' })).toEqual({
      player: { kind: 'innocent', pose: 'stretch' },
      banked: Math.round(shoutPoints(2000)),
    })
    expect(applyAction(idle, { type: 'swipe', direction: 'down' })).toEqual({
      player: { kind: 'innocent', pose: 'shoe' },
      banked: null,
    })
  })

  it('picks the pose by swipe direction', () => {
    expect(poseFor('up')).toBe('stretch')
    expect(poseFor('down')).toBe('shoe')
    expect(poseFor('left')).toBe('whistle')
    expect(poseFor('right')).toBe('whistle')
  })
})

describe('exposure', () => {
  it('is safe only in the innocent pose', () => {
    expect(exposure({ kind: 'innocent', pose: 'whistle' })).toBeNull()
    expect(exposure(shouting(10))).toBe('shouting')
    expect(exposure(idle)).toBe('notInnocent')
  })
})
