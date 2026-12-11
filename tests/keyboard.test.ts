import { describe, expect, it } from 'vitest'
import { bindKeyboard, isGameKey, keyAction } from '../src/input/keyboard.ts'
import type { KeyEventLike, KeyTarget } from '../src/input/keyboard.ts'
import { MAX_OPPONENTS, MAX_TEAMMATES } from '../src/game/tuning.ts'
import type { InputAction } from '../src/game/types.ts'

function key(code: string, over: Partial<KeyEventLike> = {}) {
  let prevented = false
  const event: KeyEventLike = {
    code,
    repeat: false,
    ctrlKey: false,
    metaKey: false,
    altKey: false,
    preventDefault: () => {
      prevented = true
    },
    ...over,
  }
  return { event, prevented: () => prevented }
}

describe('keyAction', () => {
  it('Space down shouts, Space up releases', () => {
    expect(keyAction('down', key('Space').event)).toEqual({ type: 'shoutStart' })
    expect(keyAction('up', key('Space').event)).toEqual({ type: 'shoutEnd' })
  })

  it('arrows swipe in their direction on down only', () => {
    expect(keyAction('down', key('ArrowUp').event)).toEqual({ type: 'swipe', direction: 'up' })
    expect(keyAction('down', key('ArrowDown').event)).toEqual({ type: 'swipe', direction: 'down' })
    expect(keyAction('down', key('ArrowLeft').event)).toEqual({ type: 'swipe', direction: 'left' })
    expect(keyAction('down', key('ArrowRight').event)).toEqual({ type: 'swipe', direction: 'right' })
    expect(keyAction('up', key('ArrowUp').event)).toBeNull()
  })

  it('digits 1–3 foul opponents 0–2 on down only, by physical key', () => {
    expect(keyAction('down', key('Digit1').event)).toEqual({ type: 'foul', opponent: 0 })
    expect(keyAction('down', key('Digit2').event)).toEqual({ type: 'foul', opponent: 1 })
    expect(keyAction('down', key('Digit3').event)).toEqual({ type: 'foul', opponent: 2 })
    expect(keyAction('up', key('Digit1').event)).toBeNull()
    expect(keyAction('down', key('Digit1', { repeat: true }).event)).toBeNull()
    expect(keyAction('down', key('Digit4').event)).toBeNull()
  })

  it('has a foul key for every opponent a match can have', () => {
    for (let i = 0; i < MAX_OPPONENTS; i++) {
      expect(keyAction('down', key(`Digit${i + 1}`).event)).toEqual({ type: 'foul', opponent: i })
    }
  })

  it('Q and W blame teammates 0 and 1 on down only, by physical key', () => {
    expect(keyAction('down', key('KeyQ').event)).toEqual({ type: 'blame', teammate: 0 })
    expect(keyAction('down', key('KeyW').event)).toEqual({ type: 'blame', teammate: 1 })
    expect(keyAction('up', key('KeyQ').event)).toBeNull()
    expect(keyAction('down', key('KeyW', { repeat: true }).event)).toBeNull()
    expect(keyAction('down', key('KeyQ', { metaKey: true }).event)).toBeNull()
    expect(keyAction('down', key('KeyE').event)).toBeNull()
  })

  it('has a blame key for every teammate a match can have', () => {
    const keys = ['KeyQ', 'KeyW']
    expect(MAX_TEAMMATES).toBeLessThanOrEqual(keys.length)
    for (let i = 0; i < MAX_TEAMMATES; i++) {
      expect(keyAction('down', key(keys[i]).event)).toEqual({ type: 'blame', teammate: i })
    }
  })

  it('a held key counts once: auto-repeats are ignored', () => {
    expect(keyAction('down', key('Space', { repeat: true }).event)).toBeNull()
    expect(keyAction('down', key('ArrowUp', { repeat: true }).event)).toBeNull()
  })

  it('leaves other keys and modified keys to the browser', () => {
    expect(keyAction('down', key('KeyA').event)).toBeNull()
    expect(keyAction('down', key('Space', { ctrlKey: true }).event)).toBeNull()
    expect(keyAction('down', key('ArrowLeft', { metaKey: true }).event)).toBeNull()
    expect(keyAction('down', key('ArrowLeft', { altKey: true }).event)).toBeNull()
  })

  it('a release with a modifier held still ends the shout', () => {
    expect(keyAction('up', key('Space', { ctrlKey: true }).event)).toEqual({ type: 'shoutEnd' })
  })

  it('knows its own keys', () => {
    expect(isGameKey('Space')).toBe(true)
    expect(isGameKey('ArrowDown')).toBe(true)
    expect(isGameKey('Digit2')).toBe(true)
    expect(isGameKey('KeyQ')).toBe(true)
    expect(isGameKey('KeyW')).toBe(true)
    expect(isGameKey('Enter')).toBe(false)
    // Not an own property lookup trap.
    expect(isGameKey('toString')).toBe(false)
  })
})

function fakeTarget() {
  const listeners = new Map<string, Set<(e: KeyEventLike) => void>>()
  const target: KeyTarget = {
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, new Set())
      listeners.get(type)!.add(fn)
    },
    removeEventListener(type, fn) {
      listeners.get(type)?.delete(fn)
    },
  }
  const fire = (type: string, code: string, over: Partial<KeyEventLike> = {}) => {
    const e = key(code, over)
    for (const fn of [...(listeners.get(type) ?? [])]) fn(e.event)
    return e
  }
  const count = () => [...listeners.values()].reduce((n, set) => n + set.size, 0)
  return { target, fire, count }
}

describe('bindKeyboard', () => {
  it('sends actions and stops game keys scrolling, even on repeat', () => {
    const t = fakeTarget()
    const sent: InputAction[] = []
    bindKeyboard((a) => sent.push(a), t.target)
    expect(t.fire('keydown', 'Space').prevented()).toBe(true)
    expect(t.fire('keydown', 'Space', { repeat: true }).prevented()).toBe(true)
    t.fire('keydown', 'ArrowRight')
    expect(t.fire('keyup', 'Space').prevented()).toBe(true)
    expect(sent).toEqual([{ type: 'shoutStart' }, { type: 'swipe', direction: 'right' }, { type: 'shoutEnd' }])
  })

  it('leaves other keys and shortcuts alone', () => {
    const t = fakeTarget()
    const sent: InputAction[] = []
    bindKeyboard((a) => sent.push(a), t.target)
    expect(t.fire('keydown', 'Tab').prevented()).toBe(false)
    expect(t.fire('keydown', 'ArrowLeft', { metaKey: true }).prevented()).toBe(false)
    expect(sent).toEqual([])
  })

  it('unbinds', () => {
    const t = fakeTarget()
    const unbind = bindKeyboard(() => {}, t.target)
    expect(t.count()).toBe(2)
    unbind()
    expect(t.count()).toBe(0)
  })
})
