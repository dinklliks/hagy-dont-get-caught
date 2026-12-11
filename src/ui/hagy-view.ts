// Hagy's bobblehead: his photo from content.ts, or a drawn face when there is no photo or it
// won't load, with drawn effects on top (angry eyebrows, red face, steam, whistle, squint).
// The effects are layers switched by his mood. `moodFor`, `photoUrl` and `loadPhoto` are pure
// or take an injected image, so tests run in plain Node. `createHagyView` fills the scene's
// `.hagy-head` and `render` only sets data attributes on it, which style.css turns into layers.

import { CONTENT } from '../content.ts'
import { isLooking } from '../game/sim.ts'
import type { GameEvent, GameState, Ms } from '../game/types.ts'

/** How Hagy feels, from the game state. */
export type Mood = 'calm' | 'suspicious' | 'angry' | 'furious'

/** A drawn layer on his face. `red` and `steam` also show from behind. */
export type FaceEffect = 'browsAngry' | 'red' | 'steam' | 'whistle' | 'squint'

/** The layers each mood switches on. */
export const MOOD_EFFECTS: Readonly<Record<Mood, readonly FaceEffect[]>> = {
  calm: [],
  suspicious: ['squint'],
  angry: ['browsAngry', 'red', 'whistle'],
  furious: ['browsAngry', 'red', 'steam', 'whistle'],
}

/** He stays angry this long after giving a card (to you, or to a teammate you blamed). */
export const ANGRY_FACE_TIME: Ms = 1500

/**
 * His mood for a state. `cardAt` is the match time of the last card (`null` if none).
 * Sent off: furious. Just after a card: angry. Turning to the pitch (a fake turn too, so it
 * looks like a real one, and the spin when his mom calls him) or watching it: suspicious (he
 * squints). Otherwise calm.
 */
export function moodFor(state: GameState, cardAt: Ms | null): Mood {
  if (state.result === 'sentOff') return 'furious'
  if (cardAt !== null && state.elapsed >= cardAt && state.elapsed - cardAt < ANGRY_FACE_TIME) return 'angry'
  const { phase } = state.referee
  if (phase === 'turning' || phase === 'fakeTurn' || phase === 'spinning' || isLooking(phase)) return 'suspicious'
  return 'calm'
}

/**
 * The photo's URL under the site's base path, or `null` to draw the face. A blank path means
 * no photo; a full URL is kept as it is.
 */
export function photoUrl(path: string | null, base: string): string | null {
  const trimmed = path?.trim()
  if (!trimmed) return null
  if (/^(?:[a-z]+:)?\/\//i.test(trimmed) || trimmed.startsWith('data:')) return trimmed
  return base.replace(/\/*$/, '/') + trimmed.replace(/^\/+/, '')
}

/** The parts of an `<img>` that `loadPhoto` uses, so tests can pass a fake. */
export interface PhotoImage {
  src: string
  readonly naturalWidth: number
  addEventListener(type: 'load' | 'error', listener: () => void): void
}

/**
 * Load `src` into `img` and call `done` once: `true` if it loaded as a real picture, `false`
 * if it failed. A load with no width counts as failed (a broken file, or a dev server that
 * answered a missing file with something that isn't a picture).
 */
export function loadPhoto(img: PhotoImage, src: string, done: (ok: boolean) => void): void {
  let settled = false
  const settle = (ok: boolean) => {
    if (settled) return
    settled = true
    done(ok)
  }
  img.addEventListener('load', () => settle(img.naturalWidth > 0))
  img.addEventListener('error', () => settle(false))
  img.src = src
}

// ---------- DOM ----------

/**
 * Front: the drawn face (its calm brows, open eyes and smile give way to the effect layers),
 * the photo slot, a red wash for the photo, then the effects. Back: the back of his head.
 * Steam goes over both, so it shows whichever way he faces.
 */
export const HAGY_HEAD = `
<div class="face face-front">
  <svg class="face-drawn" viewBox="0 0 100 100" aria-hidden="true">
    <ellipse class="skin" cx="9" cy="55" rx="7" ry="10" />
    <ellipse class="skin" cx="91" cy="55" rx="7" ry="10" />
    <ellipse class="skin" cx="50" cy="53" rx="40" ry="43" />
    <path class="hair" d="M11 48 Q10 8 50 8 Q90 8 89 48 Q80 22 50 22 Q20 22 11 48Z" />
    <path class="line brows-calm" d="M27 41 L42 43 M58 43 L73 41" />
    <g class="eyes-open">
      <circle class="eye" cx="35" cy="53" r="4.5" />
      <circle class="eye" cx="65" cy="53" r="4.5" />
    </g>
    <path class="line thin" d="M50 57 Q45 67 51 69" />
    <path class="line mouth-calm" d="M37 79 Q50 86 63 79" />
  </svg>
  <div class="face-wash"></div>
  <svg class="face-effects" viewBox="0 0 100 100" aria-hidden="true">
    <path class="fx fx-browsAngry" d="M25 35 L44 45 M56 45 L75 35" />
    <path class="fx fx-squint" d="M28 54 Q35 50 42 54 M58 54 Q65 50 72 54" />
    <g class="fx fx-whistle">
      <path class="whistle-cord" d="M62 83 Q76 92 70 100" />
      <rect class="whistle-body" x="45" y="76" width="22" height="11" rx="5.5" />
      <rect class="whistle-body" x="38" y="78.5" width="10" height="6" rx="1.5" />
      <circle class="whistle-hole" cx="57" cy="78.5" r="2.2" />
    </g>
  </svg>
</div>
<svg class="face face-back" viewBox="0 0 100 100" aria-hidden="true">
  <ellipse class="skin" cx="9" cy="55" rx="7" ry="10" />
  <ellipse class="skin" cx="91" cy="55" rx="7" ry="10" />
  <ellipse class="skin" cx="50" cy="53" rx="40" ry="43" />
  <path class="hair" d="M10 58 Q8 8 50 8 Q92 8 90 58 Q84 84 50 90 Q16 84 10 58Z" />
</svg>
<svg class="face fx-steam" viewBox="0 0 100 100" aria-hidden="true">
  <g class="puff" style="--i:0"><circle cx="4" cy="36" r="6" /><circle cx="-1" cy="27" r="7.5" /><circle cx="5" cy="17" r="5.5" /></g>
  <g class="puff" style="--i:1"><circle cx="96" cy="36" r="6" /><circle cx="101" cy="27" r="7.5" /><circle cx="95" cy="17" r="5.5" /></g>
</svg>`

export interface HagyView {
  /** Show his mood for a state. `events` from the same step mark when he gave a card (or a blamed teammate took it). */
  render(state: GameState, events?: readonly GameEvent[]): void
}

/**
 * Fill `head` (the scene's `.hagy-head`) with his face and switch its layers. The drawn face
 * shows until the photo has loaded, and stays if it never does.
 */
export function createHagyView(
  head: HTMLElement,
  photo: string | null = photoUrl(CONTENT.hagyPhoto, import.meta.env.BASE_URL),
): HagyView {
  head.innerHTML = HAGY_HEAD
  head.dataset.face = 'drawn'

  if (photo !== null) {
    const img = document.createElement('img')
    img.className = 'face-photo'
    img.alt = ''
    img.draggable = false
    head.querySelector('.face-drawn')!.after(img)
    loadPhoto(img, photo, (ok) => {
      if (ok) head.dataset.face = 'photo'
      else img.remove()
    })
  }

  let cardAt: Ms | null = null
  let shown = ''

  return {
    render(state, events = []) {
      if (events.some((e) => e.type === 'card' || e.type === 'blame')) cardAt = state.elapsed
      // A new match starts the clock again.
      if (cardAt !== null && state.elapsed < cardAt) cardAt = null
      const mood = moodFor(state, cardAt)
      if (mood === shown) return
      shown = mood
      head.dataset.mood = mood
      head.dataset.effects = MOOD_EFFECTS[mood].join(' ')
    },
  }
}
