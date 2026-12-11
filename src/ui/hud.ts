// The HUD over the scene: score, match clock (run time in endless), cards, blame uses (match 5
// on), the shout multiplier, Hagy's loudness meter (match 7 on), the time-wasting meter (endless),
// and the pause and mute buttons. `hudView` is pure (state in, text out) so tests run in plain Node;
// `createHud` draws it and only touches the DOM when a value changes.
// The buttons only call back: the loop (task 10) and the sound are wired by main.

import { shoutMultiplier } from '../game/player.ts'
import { BLAME_USES, YELLOWS_FOR_RED } from '../game/tuning.ts'
import type { GameEvent, GameState, MatchConfig, Ms, PlayerState } from '../game/types.ts'
import { createMuteButton } from './mute-button.ts'

/** The clock turns urgent with this little time left. */
export const LOW_TIME: Ms = 10_000

/** One card slot: empty until earned. The last slot is the red. */
export type CardSlot = 'empty' | 'yellow' | 'red'

/** One blame use (match 5): still there, or used up. */
export type BlameSlot = 'left' | 'used'

/**
 * Where the marked line sits on the loudness meter (match 7), 0 (bottom) to 1 (top). Below the
 * top, so a meter past the line still has room to show it.
 */
export const EARS_MARK = 0.75

/** The meter warns (turns orange) from this share of the way to the line. */
export const EARS_NEAR = 0.7

/** How loud the shout is: well under the line, close to it, or past it (heard). */
export type EarsLevel = 'quiet' | 'near' | 'over'

/** Hagy's loudness meter (match 7): it fills as the shout is held. */
export interface EarsView {
  /** How full the meter is, 0 to 1; the line is at `EARS_MARK`. */
  fill: number
  level: EarsLevel
}

/** The time-wasting meter warns (turns orange) from this share of the way to the card. */
export const WASTING_NEAR = 0.6

/** How long the quiet has been: far from the card, or close to it. */
export type WastingLevel = 'calm' | 'near'

/** The time-wasting meter (endless): it fills with quiet while his back is turned. */
export interface WastingView {
  /** How full the meter is, 0 to 1; full is the card. */
  fill: number
  level: WastingLevel
}

export interface HudView {
  score: string
  /**
   * Time left, `m:ss`, rounded up so it shows 0:00 only at the final whistle. A match with no
   * clock (endless) shows the time played instead, rounded down.
   */
  clock: string
  lowTime: boolean
  cards: CardSlot[]
  /** One per blame use this match, uses left first; empty when the match has no blame. */
  blames: BlameSlot[]
  /** The blame window is open: the uses left light up. */
  blameOpen: boolean
  /** The loudness meter; `null` when the match has no ears. */
  ears: EarsView | null
  /** The time-wasting meter; `null` when the match has no time-wasting rule. */
  wasting: WastingView | null
  /** `×2.4` while shouting, otherwise `null`. */
  multiplier: string | null
  /** Unbanked shout points, `+37` while shouting, otherwise `null`. */
  pending: string | null
}

export function formatClock(left: Ms): string {
  const seconds = Math.max(0, Math.ceil(left / 1000))
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}

/** A run's time played, `m:ss`, rounded down (a run lasted 1:59 until it reached 2:00). */
export function formatRunTime(time: Ms): string {
  const seconds = Math.max(0, Math.floor(time / 1000))
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}

export function cardSlots(yellows: number): CardSlot[] {
  return Array.from({ length: YELLOWS_FOR_RED }, (_, i) =>
    i >= yellows ? 'empty' : i === YELLOWS_FOR_RED - 1 ? 'red' : 'yellow',
  )
}

export function blameSlots(left: number): BlameSlot[] {
  return Array.from({ length: BLAME_USES }, (_, i) => (i < left ? 'left' : 'used'))
}

/** The loudness meter for this player, with the line at `limit` of hold. Empty when not shouting. */
export function earsView(player: PlayerState, limit: Ms): EarsView {
  const held = player.kind === 'shouting' ? player.held : 0
  const fill = limit > 0 ? Math.min(1, (held * EARS_MARK) / limit) : held > 0 ? 1 : 0
  const level: EarsLevel = held > limit ? 'over' : held > 0 && held >= limit * EARS_NEAR ? 'near' : 'quiet'
  return { fill, level }
}

/** The time-wasting meter after `wasted` of quiet, with the card at `limit`. */
export function wastingView(wasted: Ms, limit: Ms): WastingView {
  const fill = limit > 0 ? Math.min(1, wasted / limit) : 1
  return { fill, level: fill >= WASTING_NEAR ? 'near' : 'calm' }
}

export function hudView(state: GameState, config: MatchConfig): HudView {
  const left = config.length - state.elapsed
  const { player } = state
  const shouting = player.kind === 'shouting'
  return {
    score: String(state.score),
    clock: Number.isFinite(config.length) ? formatClock(left) : formatRunTime(state.elapsed),
    lowTime: left <= LOW_TIME,
    cards: cardSlots(state.yellows),
    blames: state.blame ? blameSlots(state.blame.left) : [],
    blameOpen: state.blame?.pending != null,
    ears: config.ears ? earsView(player, config.ears.limit) : null,
    wasting:
      config.timeWasting && state.wasted !== null ? wastingView(state.wasted, config.timeWasting.limit) : null,
    multiplier: shouting ? `×${shoutMultiplier(player.held).toFixed(1)}` : null,
    pending: shouting ? `+${Math.floor(player.unbanked)}` : null,
  }
}

// ---------- DOM ----------

export interface HudOptions {
  onPause?: () => void
  /** Main wires this to the audio's mute. */
  onMute?: () => void
}

export interface Hud {
  el: HTMLElement
  pauseButton: HTMLButtonElement
  muteButton: HTMLButtonElement
  /** Show a state. `events` from the same step pop a new card and flash the meter when heard. */
  render(state: GameState, config: MatchConfig, events?: readonly GameEvent[]): void
  /** Show the mute button as on or off. */
  setMuted(muted: boolean): void
}

const PAUSE_ICON = `
<svg viewBox="0 0 24 24" aria-hidden="true">
  <rect x="6" y="5" width="4" height="14" rx="1" /><rect x="14" y="5" width="4" height="14" rx="1" />
</svg>`

/** A blame use: your teammate's shirt. */
const BLAME_ICON = `
<svg viewBox="0 0 24 24" aria-hidden="true">
  <path d="M8 3 L4 5 L1 10 L5 12 L6 10 L6 21 L18 21 L18 10 L19 12 L23 10 L20 5 L16 3 Q12 6 8 3Z" />
</svg>`

/** Hagy's ear, over the loudness meter. */
const EAR_ICON = `
<svg viewBox="0 0 24 24" aria-hidden="true">
  <path d="M7 10 Q7 2 14 2 Q20 2 20 9 Q20 13 16.5 15 Q14.5 16.5 14.5 19 Q14.5 22.5 11 22.5 Q8.5 22.5 8 20" />
  <path d="M11 10 Q11 6.5 14 6.5 Q16.5 6.5 16.5 9.5 Q16.5 11.5 14 12.5" />
</svg>`

/** An hourglass, beside the time-wasting meter. */
const HOURGLASS_ICON = `
<svg viewBox="0 0 24 24" aria-hidden="true">
  <path d="M6 2.5 H18 M6 21.5 H18 M7.5 2.5 Q7.5 9 12 12 Q16.5 9 16.5 2.5 M7.5 21.5 Q7.5 15 12 12 Q16.5 15 16.5 21.5" />
</svg>`

const TEMPLATE = `
<div class="hud-top">
  <div class="hud-buttons">
    <button type="button" class="hud-button hud-pause" aria-label="השהיה">${PAUSE_ICON}</button>
  </div>
  <div class="hud-middle">
    <div class="hud-clock" dir="ltr" role="timer" aria-label="זמן"></div>
    <div class="hud-tally">
      <div class="hud-cards" aria-label="כרטיסים"></div>
      <div class="hud-blames" data-open="false" aria-label="האשמות" hidden></div>
    </div>
    <div class="hud-wasting" data-level="calm" aria-hidden="true" hidden>
      <span class="hud-wasting-icon">${HOURGLASS_ICON}</span>
      <span class="hud-wasting-meter"><span class="hud-wasting-fill"></span></span>
    </div>
  </div>
  <div class="hud-score-box">
    <div class="hud-score" dir="ltr" aria-label="נקודות"></div>
    <div class="hud-score-label">נקודות</div>
  </div>
</div>
<div class="hud-multiplier" dir="ltr" aria-hidden="true">
  <span class="hud-mult"></span><span class="hud-pending"></span>
</div>
<div class="hud-ears" data-level="quiet" aria-hidden="true" hidden>
  <span class="hud-ears-icon">${EAR_ICON}</span>
  <span class="hud-ears-meter"><span class="hud-ears-fill"></span><span class="hud-ears-mark"></span></span>
</div>`

export function createHud(options: HudOptions = {}): Hud {
  const el = document.createElement('div')
  el.className = 'hud'
  el.innerHTML = TEMPLATE
  const q = <T extends HTMLElement>(selector: string) => el.querySelector<T>(selector)!
  const pauseButton = q<HTMLButtonElement>('.hud-pause')
  const mute = createMuteButton(options.onMute, 'hud-button hud-mute')
  const muteButton = mute.el
  pauseButton.after(muteButton)
  const clock = q('.hud-clock')
  const score = q('.hud-score')
  const multiplierBox = q('.hud-multiplier')
  const mult = q('.hud-mult')
  const pending = q('.hud-pending')
  const cardsBox = q('.hud-cards')

  const slots = cardSlots(0).map(() => {
    const slot = document.createElement('span')
    slot.className = 'hud-card'
    cardsBox.append(slot)
    return slot
  })
  for (const slot of slots) {
    slot.addEventListener('animationend', () => slot.classList.remove('is-new'))
  }
  const blamesBox = q('.hud-blames')
  const blameNodes = blameSlots(0).map(() => {
    const slot = document.createElement('span')
    slot.className = 'hud-blame'
    slot.innerHTML = BLAME_ICON
    blamesBox.append(slot)
    return slot
  })

  const ears = q('.hud-ears')
  ears.style.setProperty('--ears-mark', String(EARS_MARK))
  ears.addEventListener('animationend', () => ears.classList.remove('is-heard'))
  const wasting = q('.hud-wasting')
  wasting.addEventListener('animationend', () => wasting.classList.remove('is-booked'))

  if (options.onPause) pauseButton.addEventListener('click', options.onPause)

  const shown = new Map<HTMLElement, string>()
  const text = (node: HTMLElement, value: string) => {
    if (shown.get(node) === value) return
    shown.set(node, value)
    node.textContent = value
  }
  const data = (node: HTMLElement, key: string, value: string) => {
    if (node.dataset[key] !== value) node.dataset[key] = value
  }

  return {
    el,
    pauseButton,
    muteButton,
    render(state, config, events = []) {
      const view = hudView(state, config)
      text(score, view.score)
      text(clock, view.clock)
      data(clock, 'low', String(view.lowTime))
      view.cards.forEach((card, i) => data(slots[i], 'card', card))
      const noBlame = view.blames.length === 0
      if (blamesBox.hidden !== noBlame) blamesBox.hidden = noBlame
      view.blames.forEach((use, i) => data(blameNodes[i], 'use', use))
      data(blamesBox, 'open', String(view.blameOpen))
      const noEars = view.ears === null
      if (ears.hidden !== noEars) ears.hidden = noEars
      if (view.ears !== null) {
        const loud = view.ears.fill.toFixed(3)
        if (shown.get(ears) !== loud) {
          shown.set(ears, loud)
          ears.style.setProperty('--loud', loud)
        }
        data(ears, 'level', view.ears.level)
      }
      const noWasting = view.wasting === null
      if (wasting.hidden !== noWasting) wasting.hidden = noWasting
      if (view.wasting !== null) {
        const quiet = view.wasting.fill.toFixed(3)
        if (shown.get(wasting) !== quiet) {
          shown.set(wasting, quiet)
          wasting.style.setProperty('--wasted', quiet)
        }
        data(wasting, 'level', view.wasting.level)
      }
      if (events.some((e) => e.type === 'caught' && e.reason === 'wasting')) {
        // Booked for time-wasting: the meter flashes red, though the card has emptied it.
        wasting.classList.remove('is-booked')
        void wasting.offsetWidth
        wasting.classList.add('is-booked')
      }
      if (events.some((e) => e.type === 'caught' && e.reason === 'loud')) {
        // He heard you: the meter flashes red, even though the caught shout has emptied it.
        ears.classList.remove('is-heard')
        void ears.offsetWidth
        ears.classList.add('is-heard')
      }
      data(multiplierBox, 'shown', String(view.multiplier !== null))
      if (view.multiplier !== null) text(mult, view.multiplier)
      if (view.pending !== null) text(pending, view.pending)
      if (events.some((e) => e.type === 'card')) {
        const slot = slots[Math.min(state.yellows, slots.length) - 1]
        if (slot) {
          slot.classList.remove('is-new')
          void slot.offsetWidth
          slot.classList.add('is-new')
        }
      }
    },
    setMuted: mute.setMuted,
  }
}
