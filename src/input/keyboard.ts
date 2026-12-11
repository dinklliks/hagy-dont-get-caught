// Keyboard input for laptops: Space held to shout, arrows to look innocent, 1–3 to foul, Q/W to blame.
// Keys are read by `code` (the physical key), so a Hebrew layout works the same.
// `keyAction` is pure; `bindKeyboard` feeds it from the window.

import type { InputAction, SwipeDirection } from '../game/types.ts'

const SHOUT_KEY = 'Space'

/** Foul keys, the top-row digits: `1` fouls opponent 0 (the leftmost), and so on. */
const FOUL_KEYS: readonly string[] = ['Digit1', 'Digit2', 'Digit3']

/** Blame keys, top-row letters: `Q` blames teammate 0 (the leftmost), `W` teammate 1. */
const BLAME_KEYS: readonly string[] = ['KeyQ', 'KeyW']

const ARROWS: Readonly<Record<string, SwipeDirection>> = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
}

/** The parts of a keyboard event this module reads. */
export interface KeyEventLike {
  code: string
  repeat: boolean
  ctrlKey: boolean
  metaKey: boolean
  altKey: boolean
  preventDefault(): void
}

/** Whether the game owns this key (and the browser must not scroll or click with it). */
export function isGameKey(code: string): boolean {
  return code === SHOUT_KEY || arrow(code) !== undefined || FOUL_KEYS.includes(code) || BLAME_KEYS.includes(code)
}

function modified(e: KeyEventLike): boolean {
  return e.ctrlKey || e.metaKey || e.altKey
}

function arrow(code: string): SwipeDirection | undefined {
  return Object.hasOwn(ARROWS, code) ? ARROWS[code] : undefined
}

/**
 * The action for a key going down or up, or `null`. A held key counts once: auto-repeats
 * are ignored. Presses with Ctrl, Cmd or Alt are left to the browser; a release always counts,
 * so a shout never sticks.
 */
export function keyAction(kind: 'down' | 'up', e: KeyEventLike): InputAction | null {
  if (kind === 'down' && (e.repeat || modified(e))) return null
  if (e.code === SHOUT_KEY) return { type: kind === 'down' ? 'shoutStart' : 'shoutEnd' }
  const direction = arrow(e.code)
  if (kind === 'down' && direction !== undefined) return { type: 'swipe', direction }
  const opponent = FOUL_KEYS.indexOf(e.code)
  if (kind === 'down' && opponent >= 0) return { type: 'foul', opponent }
  const teammate = BLAME_KEYS.indexOf(e.code)
  if (kind === 'down' && teammate >= 0) return { type: 'blame', teammate }
  return null
}

export interface KeyTarget {
  addEventListener(type: string, listener: (event: KeyEventLike) => void): void
  removeEventListener(type: string, listener: (event: KeyEventLike) => void): void
}

/**
 * Listens for game keys on `target` (the window by default) and sends their actions,
 * usually to `loop.input`. Game keys never scroll the page or click a focused button.
 * Returns a function that removes the listeners.
 */
export function bindKeyboard(send: (action: InputAction) => void, target: KeyTarget = window): () => void {
  const handler = (kind: 'down' | 'up') => (e: KeyEventLike) => {
    if (!isGameKey(e.code) || (kind === 'down' && modified(e))) return
    e.preventDefault()
    const action = keyAction(kind, e)
    if (action !== null) send(action)
  }
  const onDown = handler('down')
  const onUp = handler('up')
  target.addEventListener('keydown', onDown)
  target.addEventListener('keyup', onUp)
  return () => {
    target.removeEventListener('keydown', onDown)
    target.removeEventListener('keyup', onUp)
  }
}
