// The screens over the pitch: menu, match intro, pause (and the resume countdown), and the
// result with stars, retry and next. The view functions are pure (level and result in, text
// out) so tests run in plain Node; `createScreens` draws one overlay holding every screen and
// shows one at a time. Buttons only call back: main.ts wires them to the loop and the sound.

import type { Content } from '../content.ts'
import type { Level } from '../game/levels.ts'
import type { Rng } from '../game/rng.ts'
import { MAX_STARS, starsFor } from '../game/scoring.ts'
import type { Stars } from '../game/scoring.ts'
import type { MatchResult, Ms } from '../game/types.ts'
import { hasProgress } from '../progress.ts'
import type { Progress } from '../progress.ts'
import { createMuteButton } from './mute-button.ts'

/** After the final whistle or the red, the pitch stays in view this long before the result. */
export const RESULT_DELAY: Ms = 1200

/** A random quote of Hagy's, or `''` if the content file has none. */
export function pickQuote(quotes: readonly string[], rng: Rng): string {
  return quotes.length > 0 ? rng.pick(quotes) : ''
}

/** Where match `number` is played, from the content file, or `''` if it has no venue for it. */
export function venueFor(number: number, venues: readonly string[]): string {
  return venues[number - 1]?.trim() ?? ''
}

/** The joke for players of the old game: how many yellows they got there. `''` for none. */
export function callbackLine(oldYellows: number): string {
  if (oldYellows <= 0) return ''
  const count = oldYellows === 1 ? 'צהוב אחד' : `${oldYellows} צהובים`
  return `כבר קיבלתם ${count} במשחק המקורי. הפעם נראה אתכם.`
}

export interface MenuView {
  /** The old-game callback line, `''` to hide it. */
  callback: string
  /** Something is saved, so the reset button shows. */
  canReset: boolean
}

export function menuView(progress: Progress, oldYellows: number): MenuView {
  return { callback: callbackLine(oldYellows), canReset: hasProgress(progress) }
}

export interface IntroView {
  /** `משחק 1` */
  label: string
  title: string
  venue: string
  newThing: string
  /** The score for the second and third star. */
  targets: string
  quote: string
}

export function introView(level: Level, content: Pick<Content, 'venues'>, quote: string): IntroView {
  return {
    label: `משחק ${level.number}`,
    title: level.title,
    venue: venueFor(level.number, content.venues),
    newThing: level.newThing,
    targets: `2 כוכבים: ${level.stars.two} נקודות · 3 כוכבים: ${level.stars.three}`,
    quote,
  }
}

export interface ResultView {
  result: MatchResult
  title: string
  subtitle: string
  score: string
  stars: Stars
  /** One entry per star slot, `true` when earned. */
  starSlots: boolean[]
  /** Survived and there is a next match to go to. */
  canNext: boolean
  quote: string
}

/** The result screen for a finished match. A red earns no stars and offers only a retry. */
export function resultView(
  level: Level,
  result: MatchResult,
  score: number,
  hasNext: boolean,
  quote: string,
): ResultView {
  const stars = starsFor(result, score, level.stars)
  const survived = result === 'survived'
  return {
    result,
    title: survived ? 'שרדת את המשחק!' : 'כרטיס אדום!',
    subtitle: survived ? `${level.title}: סיימת בלי אדום` : 'חאגאי שלח אותך למקלחות. עוד ניסיון?',
    score: `${score} נקודות`,
    stars,
    starSlots: Array.from({ length: MAX_STARS }, (_, i) => i < stars),
    canNext: survived && hasNext,
    quote,
  }
}

// ---------- DOM ----------

export type ScreenName = 'none' | 'menu' | 'reset' | 'intro' | 'pause' | 'countdown' | 'result'

export interface ScreenHandlers {
  /** Menu: play the current match (shows its intro). */
  onPlay?: () => void
  /** Intro: kick off. */
  onKickOff?: () => void
  /** Pause: the tap that resumes (the loop counts down 3-2-1). */
  onResume?: () => void
  /** Pause: leave the match for the menu. */
  onQuit?: () => void
  onRetry?: () => void
  onNext?: () => void
  /** Result: back to the menu. */
  onMenu?: () => void
  /** The menu's mute button. */
  onMute?: () => void
  /** Reset confirmed: clear saved progress, then show the menu again. */
  onReset?: () => void
}

export interface Screens {
  /** The overlay, to mount after the scene and HUD. */
  el: HTMLElement
  /** The menu's mute button (the first screen's, reachable before any sound). */
  muteButton: HTMLButtonElement
  showMenu(view: MenuView): void
  showIntro(view: IntroView): void
  showPause(): void
  /** The resume countdown: a number over the pitch, which can be seen and touched through it. */
  showCountdown(count: number): void
  showResult(view: ResultView): void
  /** No screen: the match is running. */
  hide(): void
  current(): ScreenName
  setMuted(muted: boolean): void
}

const STAR = `
<svg class="star" viewBox="0 0 24 24" aria-hidden="true">
  <path d="M12 2.5 L14.9 8.6 L21.5 9.4 L16.6 13.9 L17.9 20.5 L12 17.2 L6.1 20.5 L7.4 13.9 L2.5 9.4 L9.1 8.6Z" />
</svg>`

const TEMPLATE = `
<section class="screen screen-menu" aria-label="תפריט">
  <h1 class="screen-title">חאגאי</h1>
  <p class="screen-tagline">אל תיתפס</p>
  <p class="screen-text">צעקו "חאגאי" כשהוא לא מסתכל. כשהוא מסתובב, תיראו תמימים.</p>
  <p class="screen-small menu-callback" hidden></p>
  <button type="button" class="screen-button is-primary" data-action="play">שחקו</button>
  <button type="button" class="screen-link menu-reset" data-action="reset" hidden>איפוס התקדמות</button>
</section>
<section class="screen screen-reset" aria-label="איפוס התקדמות">
  <h2 class="screen-title">לאפס הכול?</h2>
  <p class="screen-text">הכוכבים, המשחקים שנפתחו והשיא יימחקו. אי אפשר לבטל את זה.</p>
  <button type="button" class="screen-button is-primary" data-action="cancelReset">ביטול</button>
  <button type="button" class="screen-button" data-action="confirmReset">כן, לאפס</button>
</section>
<section class="screen screen-intro" aria-label="לפני המשחק">
  <p class="screen-label intro-label"></p>
  <h2 class="screen-title intro-title"></h2>
  <p class="screen-venue intro-venue"></p>
  <p class="screen-text intro-new"></p>
  <p class="screen-small intro-targets"></p>
  <blockquote class="screen-quote intro-quote"></blockquote>
  <button type="button" class="screen-button is-primary" data-action="kickOff">שריקת פתיחה!</button>
</section>
<section class="screen screen-pause" aria-label="השהיה">
  <h2 class="screen-title">הפסקה</h2>
  <button type="button" class="screen-button is-primary" data-action="resume">המשך</button>
  <button type="button" class="screen-button" data-action="quit">יציאה לתפריט</button>
</section>
<section class="screen screen-countdown" aria-hidden="true">
  <div class="countdown-number" dir="ltr"></div>
</section>
<section class="screen screen-result" aria-label="תוצאה">
  <h2 class="screen-title result-title"></h2>
  <p class="screen-text result-subtitle"></p>
  <div class="result-stars" role="img"></div>
  <p class="result-score" dir="rtl"></p>
  <blockquote class="screen-quote result-quote"></blockquote>
  <button type="button" class="screen-button is-primary" data-action="next">למשחק הבא</button>
  <button type="button" class="screen-button" data-action="retry">שוב</button>
  <button type="button" class="screen-button" data-action="menu">לתפריט</button>
</section>`

export function createScreens(handlers: ScreenHandlers = {}): Screens {
  const el = document.createElement('div')
  el.className = 'screens'
  el.innerHTML = TEMPLATE
  const q = <T extends HTMLElement>(selector: string) => el.querySelector<T>(selector)!

  const mute = createMuteButton(handlers.onMute, 'screen-mute')
  q('.screen-menu').prepend(mute.el)

  const actions: Record<string, (() => void) | undefined> = {
    play: handlers.onPlay,
    kickOff: handlers.onKickOff,
    resume: handlers.onResume,
    quit: handlers.onQuit,
    next: handlers.onNext,
    retry: handlers.onRetry,
    menu: handlers.onMenu,
    // The confirm step stays inside the screens; only a confirmed reset reaches main.ts.
    reset: () => show('reset', primary('reset')),
    cancelReset: () => show('menu', primary('menu')),
    confirmReset: handlers.onReset,
  }
  el.addEventListener('click', (e) => {
    const button = (e.target as Element).closest<HTMLElement>('[data-action]')
    if (button) actions[button.dataset.action!]?.()
  })

  const starsBox = q('.result-stars')
  const stars = Array.from({ length: MAX_STARS }, () => {
    const wrap = document.createElement('span')
    wrap.className = 'star-slot'
    wrap.innerHTML = STAR
    starsBox.append(wrap)
    return wrap
  })
  const nextButton = q<HTMLButtonElement>('[data-action="next"]')
  const retryButton = q<HTMLButtonElement>('[data-action="retry"]')

  let current: ScreenName = 'none'
  const show = (name: ScreenName, focus?: HTMLElement) => {
    current = name
    el.dataset.screen = name
    // Lets Enter pick the main button on a laptop.
    focus?.focus({ preventScroll: true })
  }
  const primary = (screen: string) => q<HTMLButtonElement>(`.screen-${screen} .is-primary`)
  const text = (selector: string, value: string) => {
    const node = q(selector)
    node.textContent = value
    node.hidden = value === ''
  }

  show('none')

  return {
    el,
    muteButton: mute.el,
    showMenu(view) {
      text('.menu-callback', view.callback)
      q('.menu-reset').hidden = !view.canReset
      show('menu', primary('menu'))
    },
    showIntro(view) {
      text('.intro-label', view.label)
      text('.intro-title', view.title)
      text('.intro-venue', view.venue)
      text('.intro-new', view.newThing)
      text('.intro-targets', view.targets)
      text('.intro-quote', view.quote)
      show('intro', primary('intro'))
    },
    showPause: () => show('pause', primary('pause')),
    showCountdown(count) {
      q('.countdown-number').textContent = String(count)
      if (current !== 'countdown') show('countdown')
    },
    showResult(view) {
      el.dataset.result = view.result
      text('.result-title', view.title)
      text('.result-subtitle', view.subtitle)
      text('.result-score', view.score)
      text('.result-quote', view.quote)
      view.starSlots.forEach((filled, i) => (stars[i].dataset.filled = String(filled)))
      starsBox.setAttribute('aria-label', `${view.stars} מתוך ${MAX_STARS} כוכבים`)
      nextButton.hidden = !view.canNext
      // Without a next match, retry is the main button.
      retryButton.classList.toggle('is-primary', !view.canNext)
      show('result', view.canNext ? nextButton : retryButton)
    },
    hide() {
      // A hidden button keeping focus would still take Enter.
      const focused = document.activeElement
      if (focused instanceof HTMLElement && el.contains(focused)) focused.blur()
      show('none')
    },
    current: () => current,
    setMuted: mute.setMuted,
  }
}
