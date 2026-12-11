import { describe, expect, it } from 'vitest'
import { bindGestures, createGestureRecognizer, swipeDirection } from '../src/input/gestures.ts'
import type { GestureButton, GestureSurface, PointerEventLike } from '../src/input/gestures.ts'
import { SWIPE_DISTANCE } from '../src/game/tuning.ts'
import type { InputAction } from '../src/game/types.ts'

const at = (id: number, x: number, y: number, onButton = false) => ({ id, x, y, onButton })

describe('swipeDirection', () => {
  it('picks the longer axis, with screen y growing downwards', () => {
    expect(swipeDirection(0, -40)).toBe('up')
    expect(swipeDirection(5, 40)).toBe('down')
    expect(swipeDirection(-40, 10)).toBe('left')
    expect(swipeDirection(40, -10)).toBe('right')
  })
})

describe('createGestureRecognizer', () => {
  it('holds a shout from press to release on the button', () => {
    const r = createGestureRecognizer()
    expect(r.down(at(1, 100, 100, true))).toEqual({ type: 'shoutStart' })
    expect(r.move(at(1, 103, 102, true))).toBeNull()
    expect(r.up(1)).toEqual({ type: 'shoutEnd' })
    expect(r.tracking(1)).toBe(false)
  })

  it('ends the shout when the browser cancels the touch', () => {
    const r = createGestureRecognizer()
    r.down(at(1, 100, 100, true))
    expect(r.cancel(1)).toEqual({ type: 'shoutEnd' })
    expect(r.up(1)).toBeNull()
  })

  it('swipes once the pointer travels the swipe distance, in its direction', () => {
    const r = createGestureRecognizer()
    expect(r.down(at(1, 100, 100))).toBeNull()
    expect(r.move(at(1, 100, 100 - SWIPE_DISTANCE + 1))).toBeNull()
    expect(r.move(at(1, 100, 100 - SWIPE_DISTANCE))).toEqual({ type: 'swipe', direction: 'up' })
  })

  it('swipes only once per touch, and its release sends nothing', () => {
    const r = createGestureRecognizer()
    r.down(at(1, 100, 100))
    r.move(at(1, 160, 100))
    expect(r.move(at(1, 100, 200))).toBeNull()
    expect(r.up(1)).toBeNull()
  })

  it('a tap off the button does nothing', () => {
    const r = createGestureRecognizer()
    expect(r.down(at(1, 100, 100))).toBeNull()
    expect(r.up(1)).toBeNull()
  })

  it('a held shout finger dragged off the button swipes, before the swipe distance', () => {
    const r = createGestureRecognizer()
    r.down(at(1, 100, 100, true))
    expect(r.move(at(1, 92, 101, false))).toEqual({ type: 'swipe', direction: 'left' })
    // The swipe ended the shout in the game: the release sends no stray shoutEnd.
    expect(r.up(1)).toBeNull()
  })

  it('a held shout finger can swipe without leaving a big button', () => {
    const r = createGestureRecognizer()
    r.down(at(1, 100, 100, true))
    expect(r.move(at(1, 100, 100 + SWIPE_DISTANCE, true))).toEqual({ type: 'swipe', direction: 'down' })
  })

  it('a second finger swiping ends the shout, so the first finger lifting sends nothing', () => {
    const r = createGestureRecognizer()
    r.down(at(1, 100, 100, true))
    r.down(at(2, 300, 300))
    expect(r.move(at(2, 340, 300))).toEqual({ type: 'swipe', direction: 'right' })
    expect(r.up(2)).toBeNull()
    expect(r.up(1)).toBeNull()
    // A new press can shout again.
    expect(r.down(at(3, 100, 100, true))).toEqual({ type: 'shoutStart' })
  })

  it('a second finger on the button while one shouts cannot start or end the shout', () => {
    const r = createGestureRecognizer()
    r.down(at(1, 100, 100, true))
    expect(r.down(at(2, 110, 100, true))).toBeNull()
    expect(r.up(2)).toBeNull()
    expect(r.up(1)).toEqual({ type: 'shoutEnd' })
  })

  it('ignores a repeated down and events for unknown pointers', () => {
    const r = createGestureRecognizer()
    r.down(at(1, 100, 100, true))
    expect(r.down(at(1, 100, 100, true))).toBeNull()
    expect(r.move(at(9, 0, 0))).toBeNull()
    expect(r.up(9)).toBeNull()
    expect(r.cancel(9)).toBeNull()
  })

  it('fouls the opponent pressed when the tap lifts', () => {
    const r = createGestureRecognizer()
    expect(r.down({ ...at(1, 100, 100), opponent: 2 })).toBeNull()
    expect(r.move({ ...at(1, 104, 103), opponent: 2 })).toBeNull()
    expect(r.up(1)).toEqual({ type: 'foul', opponent: 2 })
  })

  it('a swipe that starts on an opponent is only a swipe', () => {
    const r = createGestureRecognizer()
    r.down({ ...at(1, 100, 100), opponent: 0 })
    expect(r.move(at(1, 100, 100 + SWIPE_DISTANCE))).toEqual({ type: 'swipe', direction: 'down' })
    expect(r.up(1)).toBeNull()
  })

  it('a cancelled tap on an opponent fouls nobody', () => {
    const r = createGestureRecognizer()
    r.down({ ...at(1, 100, 100), opponent: 1 })
    expect(r.cancel(1)).toBeNull()
  })

  it('a second finger can tap an opponent while one shouts; the shout finger still ends its shout', () => {
    const r = createGestureRecognizer()
    r.down(at(1, 100, 100, true))
    r.down({ ...at(2, 300, 300), opponent: 0 })
    expect(r.up(2)).toEqual({ type: 'foul', opponent: 0 })
    expect(r.up(1)).toEqual({ type: 'shoutEnd' })
  })

  it('blames the teammate pressed when the tap lifts', () => {
    const r = createGestureRecognizer()
    expect(r.down({ ...at(1, 100, 100), teammate: 1 })).toBeNull()
    expect(r.move({ ...at(1, 103, 104), teammate: 1 })).toBeNull()
    expect(r.up(1)).toEqual({ type: 'blame', teammate: 1 })
  })

  it('a swipe that starts on a teammate is only a swipe, and a cancelled tap blames nobody', () => {
    const r = createGestureRecognizer()
    r.down({ ...at(1, 100, 100), teammate: 0 })
    expect(r.move(at(1, 100 - SWIPE_DISTANCE, 100))).toEqual({ type: 'swipe', direction: 'left' })
    expect(r.up(1)).toBeNull()
    r.down({ ...at(2, 100, 100), teammate: 0 })
    expect(r.cancel(2)).toBeNull()
  })

  it('a press on the button never blames, even over a teammate', () => {
    const r = createGestureRecognizer()
    r.down({ ...at(1, 100, 100, true), teammate: 0 })
    expect(r.up(1)).toEqual({ type: 'shoutEnd' })
  })

  it('takes the swipe distance as an option', () => {
    const r = createGestureRecognizer(10)
    r.down(at(1, 0, 0))
    expect(r.move(at(1, 10, 0))).toEqual({ type: 'swipe', direction: 'right' })
  })
})

// ---------- DOM binder, with fakes ----------

function fakeEvent(over: Partial<PointerEventLike> = {}) {
  let prevented = false
  const event: PointerEventLike = {
    pointerId: 1,
    pointerType: 'touch',
    button: 0,
    clientX: 0,
    clientY: 0,
    target: null,
    preventDefault: () => {
      prevented = true
    },
    ...over,
  }
  return { event, prevented: () => prevented }
}

function fakes() {
  const listeners = new Map<string, Set<(e: PointerEventLike) => void>>()
  const captured: number[] = []
  const buttonNode = { name: 'button' }
  const opponentNode = { name: 'opponent 1' }
  const teammateNode = { name: 'teammate 0' }
  const surface: GestureSurface = {
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, new Set())
      listeners.get(type)!.add(fn)
    },
    removeEventListener(type, fn) {
      listeners.get(type)?.delete(fn)
    },
    setPointerCapture: (id) => captured.push(id),
  }
  // The button covers 0..100 x 0..100.
  const button: GestureButton = {
    contains: (node) => node === buttonNode,
    getBoundingClientRect: () => ({ left: 0, top: 0, right: 100, bottom: 100 }),
  }
  const sent: InputAction[] = []
  const unbind = bindGestures({
    surface,
    button,
    opponentAt: (node) => (node === opponentNode ? 1 : null),
    teammateAt: (node) => (node === teammateNode ? 0 : null),
    send: (a) => sent.push(a),
  })
  const fire = (type: string, over: Partial<PointerEventLike> = {}) => {
    const e = fakeEvent(over)
    for (const fn of [...(listeners.get(type) ?? [])]) fn(e.event)
    return e
  }
  const count = () => [...listeners.values()].reduce((n, set) => n + set.size, 0)
  return { fire, sent, captured, unbind, count, buttonNode, opponentNode, teammateNode }
}

describe('bindGestures', () => {
  it('captures the pointer and turns press, drag off the button and lift into actions', () => {
    const f = fakes()
    const down = f.fire('pointerdown', { clientX: 50, clientY: 50, target: f.buttonNode })
    expect(down.prevented()).toBe(true)
    expect(f.captured).toEqual([1])
    f.fire('pointermove', { clientX: 50, clientY: 98 })
    f.fire('pointermove', { clientX: 50, clientY: 104 })
    f.fire('pointerup', { clientX: 50, clientY: 104 })
    expect(f.sent).toEqual([{ type: 'shoutStart' }, { type: 'swipe', direction: 'down' }])
  })

  it('ends a shout on pointercancel and on lost capture', () => {
    const f = fakes()
    f.fire('pointerdown', { target: f.buttonNode })
    f.fire('pointercancel')
    f.fire('pointerdown', { pointerId: 2, target: f.buttonNode })
    f.fire('lostpointercapture', { pointerId: 2 })
    f.fire('pointerup', { pointerId: 2 })
    expect(f.sent).toEqual([{ type: 'shoutStart' }, { type: 'shoutEnd' }, { type: 'shoutStart' }, { type: 'shoutEnd' }])
  })

  it('turns a tap on an opponent into a foul, and a tap elsewhere into nothing', () => {
    const f = fakes()
    f.fire('pointerdown', { clientX: 200, clientY: 200, target: f.opponentNode })
    f.fire('pointerup', { clientX: 200, clientY: 200 })
    f.fire('pointerdown', { pointerId: 2, clientX: 200, clientY: 300, target: { name: 'grass' } })
    f.fire('pointerup', { pointerId: 2, clientX: 200, clientY: 300 })
    expect(f.sent).toEqual([{ type: 'foul', opponent: 1 }])
  })

  it('turns a tap on a teammate into a blame', () => {
    const f = fakes()
    f.fire('pointerdown', { clientX: 200, clientY: 400, target: f.teammateNode })
    f.fire('pointerup', { clientX: 200, clientY: 400 })
    expect(f.sent).toEqual([{ type: 'blame', teammate: 0 }])
  })

  it('ignores the right and middle mouse buttons', () => {
    const f = fakes()
    f.fire('pointerdown', { pointerType: 'mouse', button: 2, target: f.buttonNode })
    f.fire('pointerup', { pointerType: 'mouse', button: 2 })
    expect(f.sent).toEqual([])
    expect(f.captured).toEqual([])
  })

  it('blocks the long-press menu', () => {
    const f = fakes()
    expect(f.fire('contextmenu').prevented()).toBe(true)
  })

  it('unbinds every listener', () => {
    const f = fakes()
    expect(f.count()).toBeGreaterThan(0)
    f.unbind()
    expect(f.count()).toBe(0)
  })
})
