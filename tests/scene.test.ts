import { describe, expect, it } from 'vitest'
import { createRng } from '../src/game/rng.ts'
import { createGame } from '../src/game/sim.ts'
import { BASE_REFEREE } from '../src/game/tuning.ts'
import type { GameState, PlayerState, RefereePhase } from '../src/game/types.ts'
import { WARNING_SIGNS, facingFor, sceneView } from '../src/ui/scene.ts'

const kickOff = createGame({ length: 60_000, referee: BASE_REFEREE }, createRng(1))

function inPhase(phase: RefereePhase, player: PlayerState = { kind: 'idle' }): GameState {
  return { ...kickOff, referee: { phase, elapsed: 0, duration: 1000 }, player }
}

describe('facingFor', () => {
  it('has his back to the pitch until the turn, and faces it while watching', () => {
    expect(facingFor('notLooking')).toBe('away')
    expect(facingFor('warning')).toBe('away')
    expect(facingFor('turning')).toBe('turning')
    expect(facingFor('watching')).toBe('pitch')
    expect(facingFor('turningBack')).toBe('turning')
  })
})

describe('sceneView', () => {
  it('shows every warning sign during the warning only', () => {
    expect(sceneView(inPhase('warning')).warning).toEqual(WARNING_SIGNS)
    for (const phase of ['notLooking', 'turning', 'watching', 'turningBack'] as const) {
      expect(sceneView(inPhase(phase)).warning).toEqual([])
    }
  })

  it('marks him looking only while watching, as the catch rule does', () => {
    expect(sceneView(inPhase('watching')).looking).toBe(true)
    for (const phase of ['notLooking', 'warning', 'turning', 'turningBack'] as const) {
      expect(sceneView(inPhase(phase)).looking).toBe(false)
    }
  })

  it('draws the player idle, shouting, or in the pose the swipe picked', () => {
    expect(sceneView(inPhase('notLooking')).player).toBe('idle')
    expect(sceneView(inPhase('notLooking', { kind: 'shouting', held: 0, unbanked: 0 })).player).toBe('shouting')
    expect(sceneView(inPhase('notLooking', { kind: 'innocent', pose: 'shoe' })).player).toBe('shoe')
  })

  it('grows the shout from 0 to 1 as the multiplier reaches its cap', () => {
    const shout = (held: number) =>
      sceneView(inPhase('notLooking', { kind: 'shouting', held, unbanked: 0 })).shout
    expect(shout(0)).toBe(0)
    expect(shout(1000)).toBeGreaterThan(0)
    expect(shout(1000)).toBeLessThan(1)
    expect(shout(60_000)).toBe(1)
    expect(sceneView(inPhase('notLooking')).shout).toBe(0)
  })
})
