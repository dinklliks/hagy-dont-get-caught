// Touch and mouse input: pointer events -> shout hold, release, swipe, foul (a tap on an opponent)
// and blame (a tap on a teammate).
// The recognizer is pure (pointer samples in, actions out) so tests run in plain Node;
// `bindGestures` feeds it from the DOM. Actions go to `loop.input`, which drops them unless running.

import { SWIPE_DISTANCE } from '../game/tuning.ts'
import type { InputAction, SwipeDirection } from '../game/types.ts'

/**
 * One pointer position. `onButton` is whether it is over the shout button; `opponent` and
 * `teammate` are the index of the opponent or teammate it pressed, if any (only read on down).
 */
export interface PointerSample {
  id: number
  x: number
  y: number
  onButton: boolean
  opponent?: number | null
  teammate?: number | null
}

export interface GestureRecognizer {
  /** A finger or mouse button goes down. On the shout button it starts a shout. */
  down(p: PointerSample): InputAction | null
  /** It moves. Far enough, or a held shout finger leaving the button, is a swipe. */
  move(p: PointerSample): InputAction | null
  /**
   * It lifts. A shout finger ends its shout; a tap on an opponent (no swipe) fouls them, and a
   * tap on a teammate blames him.
   */
  up(id: number): InputAction | null
  /** The browser took it away (`pointercancel`, lost capture). Ends a shout, but never fouls or blames. */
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
  /** The opponent pressed, fouled if the pointer lifts without swiping. */
  opponent: number | null
  /** The teammate pressed, blamed if the pointer lifts without swiping. */
  teammate: number | null
}

/**
 * Follows each pointer from down to up. A press on the shout button starts a shout and its
 * release ends it. Any pointer that travels `swipeDistance` swipes once, and a held shout
 * finger also swipes the moment it leaves the button (the one-thumb escape). A swipe ends
 * the shout in the game, so after any swipe the shout finger's release sends nothing.
 * A second finger on the button while one already shouts can only swipe.
 * A press on an opponent fouls them when it lifts, unless it swiped first (so a swipe that
 * happens to start on an opponent is only a swipe). A press on a teammate blames him the same
 * way. The game ignores a foul or a blame while shouting.
 */
export function createGestureRecognizer(swipeDistance: number = SWIPE_DISTANCE): GestureRecognizer {
  const pointers = new Map<number, Tracked>()

  function shouter(): Tracked | undefined {
    for (const t of pointers.values()) if (t.shouting) return t
    return undefined
  }

  function release(id: number, lifted: boolean): InputAction | null {
    const t = pointers.get(id)
    pointers.delete(id)
    if (t === undefined) return null
    if (t.shouting) return { type: 'shoutEnd' }
    if (!lifted || t.spent) return null
    if (t.opponent !== null) return { type: 'foul', opponent: t.opponent }
    if (t.teammate !== null) return { type: 'blame', teammate: t.teammate }
    return null
  }

  return {
    down(p) {
      if (pointers.has(p.id)) return null
      const shouting = p.onButton && shouter() === undefined
      const opponent = p.onButton ? null : (p.opponent ?? null)
      const teammate = p.onButton || opponent !== null ? null : (p.teammate ?? null)
      pointers.set(p.id, { startX: p.x, startY: p.y, shouting, spent: false, opponent, teammate })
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

    up: (id) => release(id, true),
    cancel: (id) => release(id, false),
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
  /**
   * The opponent index under a pressed node, or `null` (from match 2; leave out for none).
   * The opponents must be inside the surface, like the button.
   */
  opponentAt?: (node: unknown) => number | null
  /**
   * The teammate index under a pressed node, or `null` (from match 5; leave out for none).
   * The teammates must be inside the surface, like the button.
   */
  teammateAt?: (node: unknown) => number | null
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
  const { surface, button, send, opponentAt, teammateAt } = options
  const recognizer = createGestureRecognizer(options.swipeDistance)

  const emit = (action: InputAction | null) => {
    if (action !== null) send(action)
  }

  const overButton = (x: number, y: number): boolean => {
    const r = button.getBoundingClientRect()
    return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom
  }

  const sample = (
    e: PointerEventLike,
    onButton: boolean,
    opponent: number | null = null,
    teammate: number | null = null,
  ): PointerSample => ({
    id: e.pointerId,
    x: e.clientX,
    y: e.clientY,
    onButton,
    opponent,
    teammate,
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
      const onButton = button.contains(e.target)
      const opponent = onButton ? null : (opponentAt?.(e.target) ?? null)
      const teammate = onButton || opponent !== null ? null : (teammateAt?.(e.target) ?? null)
      emit(recognizer.down(sample(e, onButton, opponent, teammate)))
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
