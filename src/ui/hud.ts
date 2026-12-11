// The HUD over the scene: score, match clock, cards, the shout multiplier, and the pause and
// mute buttons. `hudView` is pure (state in, text out) so tests run in plain Node;
// `createHud` draws it and only touches the DOM when a value changes.
// The buttons only call back: the loop (task 10) and the sound are wired by main.

import { shoutMultiplier } from '../game/player.ts'
import { YELLOWS_FOR_RED } from '../game/tuning.ts'
import type { GameEvent, GameState, MatchConfig, Ms } from '../game/types.ts'
import { createMuteButton } from './mute-button.ts'

/** The clock turns urgent with this little time left. */
export const LOW_TIME: Ms = 10_000

/** One card slot: empty until earned. The last slot is the red. */
export type CardSlot = 'empty' | 'yellow' | 'red'

export interface HudView {
  score: string
  /** Time left, `m:ss`, rounded up so it shows 0:00 only at the final whistle. */
  clock: string
  lowTime: boolean
  cards: CardSlot[]
  /** `×2.4` while shouting, otherwise `null`. */
  multiplier: string | null
  /** Unbanked shout points, `+37` while shouting, otherwise `null`. */
  pending: string | null
}

export function formatClock(left: Ms): string {
  const seconds = Math.max(0, Math.ceil(left / 1000))
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}

export function cardSlots(yellows: number): CardSlot[] {
  return Array.from({ length: YELLOWS_FOR_RED }, (_, i) =>
    i >= yellows ? 'empty' : i === YELLOWS_FOR_RED - 1 ? 'red' : 'yellow',
  )
}

export function hudView(state: GameState, config: MatchConfig): HudView {
  const left = config.length - state.elapsed
  const { player } = state
  const shouting = player.kind === 'shouting'
  return {
    score: String(state.score),
    clock: formatClock(left),
    lowTime: left <= LOW_TIME,
    cards: cardSlots(state.yellows),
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
  /** Show a state. `events` from the same step pop a new card. */
  render(state: GameState, config: MatchConfig, events?: readonly GameEvent[]): void
  /** Show the mute button as on or off. */
  setMuted(muted: boolean): void
}

const PAUSE_ICON = `
<svg viewBox="0 0 24 24" aria-hidden="true">
  <rect x="6" y="5" width="4" height="14" rx="1" /><rect x="14" y="5" width="4" height="14" rx="1" />
</svg>`

const TEMPLATE = `
<div class="hud-top">
  <div class="hud-buttons">
    <button type="button" class="hud-button hud-pause" aria-label="השהיה">${PAUSE_ICON}</button>
  </div>
  <div class="hud-middle">
    <div class="hud-clock" dir="ltr" role="timer" aria-label="זמן"></div>
    <div class="hud-cards" aria-label="כרטיסים"></div>
  </div>
  <div class="hud-score-box">
    <div class="hud-score" dir="ltr" aria-label="נקודות"></div>
    <div class="hud-score-label">נקודות</div>
  </div>
</div>
<div class="hud-multiplier" dir="ltr" aria-hidden="true">
  <span class="hud-mult"></span><span class="hud-pending"></span>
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
