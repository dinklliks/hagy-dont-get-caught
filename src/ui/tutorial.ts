// Match 1's tutorial hints: a hand icon and a few words per step, over the pitch. The waiting
// itself (Hagy holding until the first shout, then his first turn until a swipe) is the sim's
// `tutorial` gate; this only shows what to do. `tutorialView` is pure (state in, hint out) so
// tests run in plain Node; `createTutorial` draws it and lets every touch through.

import type { GameState } from '../game/types.ts'

/** The match that teaches the controls. */
export const TUTORIAL_MATCH = 1

/** `hold`: shout for the first time. `swipe`: he is about to turn. `wait`: his first look. */
export type TutorialStep = 'hold' | 'swipe' | 'wait'

export const TUTORIAL_TEXT: Record<TutorialStep, string> = {
  hold: 'החזיקו כדי לצעוק',
  swipe: 'החליקו כדי להיראות תמימים',
  wait: 'חכו שיסתובב בחזרה',
}

/** Run the tutorial for this match: match 1, until it has been played through once. */
export function wantsTutorial(matchNumber: number, seen: boolean): boolean {
  return matchNumber === TUTORIAL_MATCH && !seen
}

/** The tutorial ended during this step (it doesn't end by the match ending). */
export function finishedTutorial(before: GameState, after: GameState): boolean {
  return before.tutorial !== null && after.tutorial === null
}

/** The hint for a state, or `null` when none shows. */
export function tutorialStep(state: GameState): TutorialStep | null {
  if (state.result !== null) return null
  switch (state.tutorial) {
    case 'shout':
      return 'hold'
    case 'swipe':
      return state.referee.phase === 'warning' && state.player.kind !== 'innocent' ? 'swipe' : null
    case 'look':
      return 'wait'
    case null:
      return null
  }
}

export interface TutorialView {
  step: TutorialStep | null
  text: string
}

export function tutorialView(state: GameState): TutorialView {
  const step = tutorialStep(state)
  return { step, text: step === null ? '' : TUTORIAL_TEXT[step] }
}

// ---------- DOM ----------

export interface Tutorial {
  /** Mount after the HUD; it never takes a touch. */
  el: HTMLElement
  render(state: GameState): void
}

/** A hand pointing down (at the shout button); style.css moves it per step. */
const HAND = `
<svg class="tutorial-hand" viewBox="0 0 40 52" aria-hidden="true">
  <rect class="hand-finger" x="15" y="22" width="10" height="28" rx="5" />
  <rect class="hand-palm" x="6" y="2" width="28" height="28" rx="9" />
  <path class="hand-line" d="M13 24 L13 30 M27 24 L27 30" />
  <rect class="hand-cuff" x="8" y="0" width="24" height="7" rx="2" />
</svg>`

const TEMPLATE = `
<div class="tutorial-hint" dir="rtl">
  <div class="tutorial-text" role="status"></div>
  ${HAND}
</div>`

export function createTutorial(): Tutorial {
  const el = document.createElement('div')
  el.className = 'tutorial'
  el.dataset.step = 'none'
  el.innerHTML = TEMPLATE
  const text = el.querySelector<HTMLElement>('.tutorial-text')!

  return {
    el,
    render(state) {
      const view = tutorialView(state)
      const step = view.step ?? 'none'
      if (el.dataset.step === step) return
      el.dataset.step = step
      text.textContent = view.text
    },
  }
}
