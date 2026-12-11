import { describe, expect, it } from 'vitest'
import { createRng } from '../src/game/rng.ts'
import { createGame } from '../src/game/sim.ts'
import { BASE_REFEREE, BLAME_WINDOW, FOUL_EVIDENCE } from '../src/game/tuning.ts'
import type { GameState, PlayerState, RefereePhase } from '../src/game/types.ts'
import { FAKE_HALF_TURN, WARNING_SIGNS, facingFor, pickNicknames, sceneView } from '../src/ui/scene.ts'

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

  it('draws a fake turn as the start of a real turn, then the snap back', () => {
    expect(facingFor('fakeTurn', 0)).toBe('turning')
    expect(facingFor('fakeTurn', FAKE_HALF_TURN - 0.01)).toBe('turning')
    expect(facingFor('fakeTurn', FAKE_HALF_TURN)).toBe('snapBack')
    expect(facingFor('fakeTurn', 1)).toBe('snapBack')
  })

  it('spins him round when his mom calls him', () => {
    expect(facingFor('spinning')).toBe('spinning')
    expect(sceneView(inPhase('spinning')).looking).toBe(false)
    expect(sceneView(inPhase('spinning')).warning).toEqual([])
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

  it('shows a fake turn by how far through it he is, not looking and with no warning sign', () => {
    const fake = (elapsed: number): GameState => ({
      ...kickOff,
      referee: { phase: 'fakeTurn', elapsed, duration: 600 },
    })
    expect(sceneView(fake(0)).facing).toBe('turning')
    expect(sceneView(fake(500)).facing).toBe('snapBack')
    expect(sceneView(fake(0)).looking).toBe(false)
    expect(sceneView(fake(0)).warning).toEqual([])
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

describe('opponents', () => {
  it('draws none before match 2', () => {
    expect(sceneView(kickOff).opponents).toEqual([])
  })

  it('draws each opponent standing or down, with the evidence time left', () => {
    const state: GameState = {
      ...kickOff,
      opponents: [{ down: 0 }, { down: FOUL_EVIDENCE }, { down: FOUL_EVIDENCE / 4 }],
    }
    expect(sceneView(state).opponents).toEqual([
      { down: false, evidence: 0 },
      { down: true, evidence: 1 },
      { down: true, evidence: 0.25 },
    ])
  })
})

describe('mom', () => {
  it('draws no mom before match 4', () => {
    expect(sceneView(kickOff).mom).toBe('none')
  })

  it('draws her in her current phase', () => {
    for (const phase of ['away', 'warning', 'watching', 'snitching'] as const) {
      const state: GameState = { ...kickOff, mom: { phase, elapsed: 0, duration: 1000 } }
      expect(sceneView(state).mom).toBe(phase)
    }
  })
})

describe('linesman (match 6)', () => {
  it('draws no linesman before match 6', () => {
    expect(sceneView(kickOff).linesman).toBe('none')
  })

  it("draws him in his current phase, without counting his look as Hagy's", () => {
    for (const phase of ['away', 'warning', 'watching', 'flagging'] as const) {
      const state: GameState = { ...kickOff, linesman: { phase, elapsed: 0, duration: 1000 } }
      expect(sceneView(state).linesman).toBe(phase)
      expect(sceneView(state).looking).toBe(false)
    }
  })
})

describe('sunglasses (match 5)', () => {
  it('draws none unless the match has them, and worn otherwise', () => {
    expect(sceneView(kickOff).sunglasses).toBe('none')
    expect(sceneView(kickOff, { sunglasses: true }).sunglasses).toBe('on')
  })

  it('glints, then shows the look behind, with his back still turned', () => {
    const glint = sceneView(inPhase('glint'), { sunglasses: true })
    expect(glint).toMatchObject({ sunglasses: 'glint', facing: 'away', looking: false, warning: [] })
    const mirror = sceneView(inPhase('mirror'), { sunglasses: true })
    expect(mirror).toMatchObject({ sunglasses: 'mirror', facing: 'away', looking: true, warning: [] })
    expect(sceneView(inPhase('watching'), { sunglasses: true }).sunglasses).toBe('on')
  })
})

describe('teammates and blame (match 5)', () => {
  it('draws no teammates and a closed window before match 5', () => {
    expect(sceneView(kickOff)).toMatchObject({ teammates: [], blameOpen: false, blame: 0 })
  })

  it('draws each teammate with the card he took', () => {
    const state: GameState = {
      ...kickOff,
      teammates: [{ card: null }, { card: 'yellow' }],
      blame: { left: 1, pending: null, window: 0 },
    }
    expect(sceneView(state).teammates).toEqual([{ card: 'none' }, { card: 'yellow' }])
    expect(sceneView(state).blameOpen).toBe(false)
  })

  it('shows the open window with the time left, from 1 to 0', () => {
    const open = (window: number): GameState => ({
      ...kickOff,
      teammates: [{ card: null }, { card: null }],
      blame: { left: 2, pending: 'yellow', window },
    })
    expect(sceneView(open(BLAME_WINDOW))).toMatchObject({ blameOpen: true, blame: 1 })
    expect(sceneView(open(BLAME_WINDOW / 2))).toMatchObject({ blameOpen: true, blame: 0.5 })
  })
})

describe('VAR (match 8)', () => {
  const withVar = createGame(
    {
      length: 60_000,
      referee: BASE_REFEREE,
      var: { quiet: 1000, window: 2000, sign: 500, replay: 300, longShout: 400 },
    },
    createRng(1),
  )

  it('draws no VAR before match 8', () => {
    expect(sceneView(kickOff)).toMatchObject({ var: 'none', varFound: 'none', varLeft: 0 })
  })

  it('shows nothing while it counts the quiet', () => {
    expect(sceneView(withVar)).toMatchObject({ var: 'off', varFound: 'none', varLeft: 0 })
  })

  it('shows the sign and the replay with what they are about and the time left, from 1 to 0', () => {
    const found = { at: 0, offence: 'longShout' } as const
    const sign: GameState = {
      ...withVar,
      var: { phase: 'sign', quiet: 1000, elapsed: 125, duration: 500, record: [found], found },
    }
    expect(sceneView(sign)).toEqual(expect.objectContaining({ var: 'sign', varFound: 'longShout', varLeft: 0.75 }))
    const replay: GameState = {
      ...withVar,
      var: { phase: 'replay', quiet: 1000, elapsed: 300, duration: 300, record: [found], found },
    }
    expect(sceneView(replay)).toEqual(expect.objectContaining({ var: 'replay', varLeft: 0 }))
  })
})

describe('pickNicknames', () => {
  const names = ['א', 'ב', 'ג', 'ד']

  it('picks different names from the list', () => {
    const picked = pickNicknames(names, 3, createRng(5))
    expect(picked).toHaveLength(3)
    expect(new Set(picked).size).toBe(3)
    for (const name of picked) expect(names).toContain(name)
  })

  it('repeats only when the list is too short', () => {
    const picked = pickNicknames(['א', 'ב'], 3, createRng(5))
    expect(new Set(picked.slice(0, 2)).size).toBe(2)
    expect(['א', 'ב']).toContain(picked[2])
  })

  it('skips blank names, and gives blanks for an empty list', () => {
    expect(pickNicknames([' ', 'ב'], 2, createRng(1))).toEqual(['ב', 'ב'])
    expect(pickNicknames([], 2, createRng(1))).toEqual(['', ''])
    expect(pickNicknames(names, 0, createRng(1))).toEqual([])
  })

  it('repeats the same pick for the same seed', () => {
    expect(pickNicknames(names, 3, createRng(9))).toEqual(pickNicknames(names, 3, createRng(9)))
  })
})
