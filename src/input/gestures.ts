// Touch and mouse input: pointer events -> shout hold, release and swipe.
// The recognizer is pure (pointer samples in, actions out) so tests run in plain Node;
// `bindGestures` feeds it from the DOM. Actions go to `loop.input`, which drops them unless running.

import { SWIPE_DISTANCE } from '../game/tuning.ts'
import type { InputAction, SwipeDirection } from '../game/types.ts'

/** One pointer position. `onButton` is whether it is over the shout button. */
export interface PointerSample {
  id: number
  x: number
  y: number
  onButton: boolean
}

export interface GestureRecognizer {
  /** A finger or mouse button goes down. On the shout button it starts a shout. */
  down(p: PointerSample): InputAction | null
  /** It moves. Far enough, or a held shout finger leaving the button, is a swipe. */
  move(p: PointerSample): InputAction | null
  /** It lifts. A shout finger ends its shout. */
  up(id: number): InputAction | null
  /** The browser took it away (`pointercancel`, lost capture). Same as lifting. */
  cancel(id: number): InputAction | null
  /** Whether this pointer is being followed (a down was seen and no up yet). */
  tracking(id: number): boolean
}

/** The swipe direction for a movement, by its longer axis. Screen y grows downwards. */
export function swipeDirection(dx: number, dy: number): SwipeDirection {
  if (Math.abs(dx) > Math.abs(dy)) return dx > 0 ? 'right' : 'left'
  return dy > 0 ? 'down' : 'up'
}

interface Tracked {
  startX: number
  startY: number
  /** Holding the shout. Only one pointer at a time. */
  shouting: boolean
  /** Already swiped: one swipe per touch, and nothing more from this pointer. */
  spent: boolean
}

/**
 * Follows each pointer from down to up. A press on the shout button starts a shout and its
 * release ends it. Any pointer that travels `swipeDistance` swipes once, and a held shout
 * finger also swipes the moment it leaves the button (the one-thumb escape). A swipe ends
 * the shout in the game, so after any swipe the shout finger's release sends nothing.
 * A second finger on the button while one already shouts can only swipe.
 */
export function createGestureRecognizer(swipeDistance: number = SWIPE_DISTANCE): GestureRecognizer {
  const pointers = new Map<number, Tracked>()

  function shouter(): Tracked | undefined {
    for (const t of pointers.values()) if (t.shouting) return t
    return undefined
  }

  function release(id: number): InputAction | null {
    const t = pointers.get(id)
    pointers.delete(id)
    return t?.shouting ? { type: 'shoutEnd' } : null
  }

  return {
    down(p) {
      if (pointers.has(p.id)) return null
      const shouting = p.onButton && shouter() === undefined
      pointers.set(p.id, { startX: p.x, startY: p.y, shouting, spent: false })
      return shouting ? { type: 'shoutStart' } : null
    },

    move(p) {
      const t = pointers.get(p.id)
      if (t === undefined || t.spent) return null
      const dx = p.x - t.startX
      const dy = p.y - t.startY
      const far = Math.hypot(dx, dy) >= swipeDistance
      const leftButton = t.shouting && !p.onButton
      if (!far && !leftButton) return null
      t.spent = true
      const held = shouter()
      if (held !== undefined) held.shouting = false
      return { type: 'swipe', direction: swipeDirection(dx, dy) }
    },

    up: release,
    cancel: release,
    tracking: (id) => pointers.has(id),
  }
}

// ---------- DOM ----------

/** The parts of a pointer event the binder reads. */
export interface PointerEventLike {
  pointerId: number
  pointerType: string
  button: number
  clientX: number
  clientY: number
  target: unknown
  preventDefault(): void
}

/** The swipe area: receives every pointer event and captures each pointer. */
export interface GestureSurface {
  addEventListener(type: string, listener: (event: PointerEventLike) => void): void
  removeEventListener(type: string, listener: (event: PointerEventLike) => void): void
  setPointerCapture(pointerId: number): void
}

/** The shout button, for hit tests. */
export interface GestureButton {
  contains(node: unknown): boolean
  getBoundingClientRect(): { left: number; top: number; right: number; bottom: number }
}

export interface GestureOptions {
  /**
   * The swipe area (style it with `.swipe-area`, which is inset from the screen edges).
   * The shout button must be inside it.
   */
  surface: GestureSurface
  button: GestureButton
  /** Usually `loop.input`. */
  send: (action: InputAction) => void
  swipeDistance?: number
}

/**
 * Wires pointer events on the swipe area to the recognizer. Each pointer is captured on
 * down, so a finger dragged off the area still lifts here. Long-press menus are blocked.
 * Returns a function that removes every listener.
 */
export function bindGestures(options: GestureOptions): () => void {
  const { surface, button, send } = options
  const recognizer = createGestureRecognizer(options.swipeDistance)

  const emit = (action: InputAction | null) => {
    if (action !== null) send(action)
  }

  const overButton = (x: number, y: number): boolean => {
    const r = button.getBoundingClientRect()
    return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom
  }

  const sample = (e: PointerEventLike, onButton: boolean): PointerSample => ({
    id: e.pointerId,
    x: e.clientX,
    y: e.clientY,
    onButton,
  })

  const listeners: Record<string, (e: PointerEventLike) => void> = {
    pointerdown(e) {
      // Mouse: main button only. Touch and pen report 0 too.
      if (e.pointerType === 'mouse' && e.button !== 0) return
      // No focus change, text selection or drag from a mouse press.
      e.preventDefault()
      if (recognizer.tracking(e.pointerId)) return
      try {
        surface.setPointerCapture(e.pointerId)
      } catch {
        // The pointer is already gone; its up or cancel still arrives.
      }
      emit(recognizer.down(sample(e, button.contains(e.target))))
    },
    pointermove(e) {
      if (!recognizer.tracking(e.pointerId)) return
      emit(recognizer.move(sample(e, overButton(e.clientX, e.clientY))))
    },
    pointerup(e) {
      emit(recognizer.up(e.pointerId))
    },
    pointercancel(e) {
      emit(recognizer.cancel(e.pointerId))
    },
    lostpointercapture(e) {
      emit(recognizer.cancel(e.pointerId))
    },
    contextmenu(e) {
      e.preventDefault()
    },
  }

  for (const [type, fn] of Object.entries(listeners)) surface.addEventListener(type, fn)
  return () => {
    for (const [type, fn] of Object.entries(listeners)) surface.removeEventListener(type, fn)
  }
}
