// The screens over the pitch: menu, the campaign's match list (with endless "extra time" at its
// end), match intro, pause (and the resume countdown), and the result with stars, retry, next and share. The view functions are pure (level and result in, text
// out) so tests run in plain Node; `createScreens` draws one overlay holding every screen and
// shows one at a time. Buttons only call back: main.ts wires them to the loop and the sound.

import type { Content } from '../content.ts'
import { ENDLESS_NEW_THING, ENDLESS_TITLE } from '../game/endless.ts'
import { CAMPAIGN_MATCHES } from '../game/levels.ts'
import type { Level } from '../game/levels.ts'
import type { Rng } from '../game/rng.ts'
import { MAX_STARS, starsFor } from '../game/scoring.ts'
import type { Stars } from '../game/scoring.ts'
import type { MatchResult, Ms } from '../game/types.ts'
import { hasProgress, isEndlessUnlocked, isUnlocked, latestUnlocked } from '../progress.ts'
import type { Progress } from '../progress.ts'
import { formatRunTime } from './hud.ts'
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

/** `open` can be played; `locked` waits for the match before it; `soon` is open but not built yet. */
export type MatchStatus = 'open' | 'locked' | 'soon'

export interface CampaignMatchView {
  number: number
  /** The match's title, or `משחק N` for one not built yet. */
  name: string
  venue: string
  status: MatchStatus
  /** Best stars so far (0 when never survived). */
  stars: Stars
  /** One entry per star slot, `true` when earned. */
  starSlots: boolean[]
  /** Everything on the row in words, for screen readers. */
  label: string
}

/** Endless "extra time", the row after the last match: locked until the cup final is survived. */
export interface EndlessRowView {
  status: 'open' | 'locked'
  name: string
  /** The best run, `השיא: 1:23`, or `''` before the first one. */
  best: string
  /** Everything on the row in words, for screen readers. */
  label: string
}

export interface CampaignView {
  matches: CampaignMatchView[]
  endless: EndlessRowView
  /**
   * The row that takes focus (Enter plays it): `endless` once it is open, otherwise the number of
   * the last open match that is built.
   */
  focus: number | 'endless'
}

const STATUS_WORDS: Record<MatchStatus, string> = { open: '', locked: 'נעול', soon: 'בקרוב' }

/**
 * Every campaign match in order, built or not: a match opens once the one before it has a star
 * (`isUnlocked`), and an open match with no level yet shows as coming soon.
 */
export function campaignView(
  progress: Progress,
  levels: readonly Level[],
  venues: readonly string[],
  total: number = CAMPAIGN_MATCHES,
): CampaignView {
  const matches = Array.from({ length: total }, (_, i): CampaignMatchView => {
    const number = i + 1
    const level = levels.find((l) => l.number === number)
    const status: MatchStatus = !isUnlocked(progress, number) ? 'locked' : level ? 'open' : 'soon'
    const stars = progress.stars[number] ?? 0
    const name = level?.title ?? `משחק ${number}`
    const venue = venueFor(number, venues)
    const label = [
      `משחק ${number}`,
      level ? level.title : '',
      venue,
      status === 'open' ? `${stars} מתוך ${MAX_STARS} כוכבים` : STATUS_WORDS[status],
    ]
      .filter((part) => part !== '')
      .join(', ')
    return {
      number,
      name,
      venue,
      status,
      stars,
      starSlots: Array.from({ length: MAX_STARS }, (_, s) => s < stars),
      label,
    }
  })
  const open = isEndlessUnlocked(progress, total)
  const best = progress.bestEndless === null ? '' : `השיא: ${formatRunTime(progress.bestEndless)}`
  const endless: EndlessRowView = {
    status: open ? 'open' : 'locked',
    name: ENDLESS_TITLE,
    best,
    label: [ENDLESS_TITLE, open ? best : STATUS_WORDS.locked].filter((part) => part !== '').join(', '),
  }
  return { matches, endless, focus: open ? 'endless' : (latestUnlocked(progress, levels)?.number ?? 1) }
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
  /** How the title reads: `win` (yellow) or `loss` (red). */
  mood: 'win' | 'loss'
  title: string
  subtitle: string
  score: string
  stars: Stars
  /** One entry per star slot, `true` when earned. */
  starSlots: boolean[]
  /** Survived and there is a next match (or extra time) to go to. */
  canNext: boolean
  /** The next button's words. */
  nextLabel: string
  quote: string
}

/**
 * The result screen for a finished match. A red earns no stars and offers only a retry. With
 * `nextIsEndless` (the cup final) the next button goes to extra time.
 */
export function resultView(
  level: Level,
  result: MatchResult,
  score: number,
  hasNext: boolean,
  quote: string,
  nextIsEndless = false,
): ResultView {
  const stars = starsFor(result, score, level.stars)
  const survived = result === 'survived'
  return {
    result,
    mood: survived ? 'win' : 'loss',
    title: survived ? 'שרדת את המשחק!' : 'כרטיס אדום!',
    subtitle: survived ? `${level.title}: סיימת בלי אדום` : 'חאגאי שלח אותך למקלחות. עוד ניסיון?',
    score: `${score} נקודות`,
    stars,
    starSlots: Array.from({ length: MAX_STARS }, (_, i) => i < stars),
    canNext: survived && hasNext,
    nextLabel: nextIsEndless ? 'להארכה!' : 'למשחק הבא',
    quote,
  }
}

/** The intro for an endless run, with the best time so far (`best` is `null` before the first run). */
export function endlessIntroView(best: Ms | null, quote: string): IntroView {
  return {
    label: 'אחרי הגמר',
    title: ENDLESS_TITLE,
    venue: '',
    newThing: ENDLESS_NEW_THING,
    targets: best === null ? 'עוד אין שיא. כמה זמן תחזיקו?' : `השיא שלכם: ${formatRunTime(best)}`,
    quote,
  }
}

/**
 * The result of an endless run, which always ends in a red: how long it lasted (the big line),
 * and the points, against `best`, the best time before this run (`null` for the first). A new best is a win.
 * No stars and no next, only another go.
 */
export function endlessResultView(time: Ms, score: number, best: Ms | null, quote: string): ResultView {
  const record = best === null || time > best
  return {
    result: 'sentOff',
    mood: record ? 'win' : 'loss',
    title: record ? 'שיא חדש!' : 'כרטיס אדום!',
    // Points first: a number next to the time would run together in right-to-left text.
    subtitle: `${score} נקודות · ${
      best === null
        ? 'השיא הראשון שלכם בהארכה'
        : record
          ? `השיא הקודם: ${formatRunTime(best)}`
          : `השיא שלכם: ${formatRunTime(best)}`
    }`,
    score: formatRunTime(time),
    stars: 0,
    starSlots: [],
    canNext: false,
    nextLabel: '',
    quote,
  }
}

// ---------- DOM ----------

export type ScreenName = 'none' | 'menu' | 'reset' | 'campaign' | 'intro' | 'pause' | 'countdown' | 'result'

export interface ScreenHandlers {
  /** Menu: open the campaign's match list. */
  onPlay?: () => void
  /** Campaign: an open match was picked (show its intro). */
  onPickMatch?: (number: number) => void
  /** Campaign: endless "extra time" was picked (show its intro). */
  onEndless?: () => void
  /** Campaign: back to the menu. */
  onBack?: () => void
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
  /** Result: share it (the card image or the text line; see share.ts). */
  onShare?: () => void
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
  showCampaign(view: CampaignView): void
  showIntro(view: IntroView): void
  showPause(): void
  /** The resume countdown: a number over the pitch, which can be seen and touched through it. */
  showCountdown(count: number): void
  /** Clears the share note too. */
  showResult(view: ResultView): void
  /** The share button's words (phones share, laptops copy). */
  setShareLabel(label: string): void
  /** A note under the share button after a share ("הועתק"), `''` to hide it. */
  showShareNote(note: string): void
  /** No screen: the match is running. */
  hide(): void
  current(): ScreenName
  setMuted(muted: boolean): void
}

const STAR = `
<svg class="star" viewBox="0 0 24 24" aria-hidden="true">
  <path d="M12 2.5 L14.9 8.6 L21.5 9.4 L16.6 13.9 L17.9 20.5 L12 17.2 L6.1 20.5 L7.4 13.9 L2.5 9.4 L9.1 8.6Z" />
</svg>`

const LOCK = `
<svg class="lock" viewBox="0 0 24 24" aria-hidden="true">
  <path class="lock-shackle" d="M8 11 V8 a4 4 0 0 1 8 0 V11" />
  <rect class="lock-body" x="5" y="11" width="14" height="10" rx="2" />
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
<section class="screen screen-campaign" aria-label="המשחקים">
  <h2 class="screen-title">המשחקים</h2>
  <ol class="campaign-list"></ol>
  <button type="button" class="screen-button" data-action="back">חזרה</button>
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
  <button type="button" class="screen-button" data-action="share">שתפו</button>
  <p class="screen-small result-share-note" role="status" hidden></p>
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
    endless: handlers.onEndless,
    back: handlers.onBack,
    kickOff: handlers.onKickOff,
    resume: handlers.onResume,
    quit: handlers.onQuit,
    next: handlers.onNext,
    retry: handlers.onRetry,
    menu: handlers.onMenu,
    share: handlers.onShare,
    // The confirm step stays inside the screens; only a confirmed reset reaches main.ts.
    reset: () => show('reset', primary('reset')),
    cancelReset: () => show('menu', primary('menu')),
    confirmReset: handlers.onReset,
  }
  el.addEventListener('click', (e) => {
    const button = (e.target as Element).closest<HTMLElement>('[data-action]')
    if (!button) return
    // A locked or coming-soon match is a disabled button, so it never gets here.
    if (button.dataset.action === 'pick') handlers.onPickMatch?.(Number(button.dataset.match))
    else actions[button.dataset.action!]?.()
  })

  const campaignList = q('.campaign-list')
  /** One row of the match list. Content-file text goes in as text, never as markup. */
  const matchRow = (match: CampaignMatchView): HTMLLIElement => {
    const item = document.createElement('li')
    const button = document.createElement('button')
    button.type = 'button'
    button.className = 'campaign-match'
    button.dataset.action = 'pick'
    button.dataset.match = String(match.number)
    button.dataset.status = match.status
    button.disabled = match.status !== 'open'
    button.setAttribute('aria-label', match.label)

    const number = document.createElement('span')
    number.className = 'campaign-number'
    number.textContent = String(match.number)
    const names = document.createElement('span')
    names.className = 'campaign-names'
    const name = document.createElement('span')
    name.className = 'campaign-name'
    name.textContent = match.name
    names.append(name)
    if (match.venue !== '') {
      const venue = document.createElement('span')
      venue.className = 'campaign-venue'
      venue.textContent = match.venue
      names.append(venue)
    }
    const mark = document.createElement('span')
    mark.className = 'campaign-mark'
    if (match.status === 'locked') mark.innerHTML = LOCK
    else if (match.status === 'soon') mark.textContent = STATUS_WORDS.soon
    else
      for (const filled of match.starSlots) {
        const slot = document.createElement('span')
        slot.className = 'star-slot'
        slot.dataset.filled = String(filled)
        slot.innerHTML = STAR
        mark.append(slot)
      }
    button.append(number, names, mark)
    item.append(button)
    return item
  }

  /** The extra-time row, after the last match, built like a match row. */
  const endlessRow = (row: EndlessRowView): HTMLLIElement => {
    const item = document.createElement('li')
    const button = document.createElement('button')
    button.type = 'button'
    button.className = 'campaign-match campaign-endless'
    button.dataset.action = 'endless'
    button.dataset.status = row.status
    button.disabled = row.status !== 'open'
    button.setAttribute('aria-label', row.label)

    const number = document.createElement('span')
    number.className = 'campaign-number'
    number.textContent = '∞'
    const names = document.createElement('span')
    names.className = 'campaign-names'
    const name = document.createElement('span')
    name.className = 'campaign-name'
    name.textContent = row.name
    names.append(name)
    if (row.best !== '') {
      const best = document.createElement('span')
      best.className = 'campaign-venue'
      best.textContent = row.best
      names.append(best)
    }
    const mark = document.createElement('span')
    mark.className = 'campaign-mark'
    if (row.status === 'locked') mark.innerHTML = LOCK
    button.append(number, names, mark)
    item.append(button)
    return item
  }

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
    showCampaign(view) {
      campaignList.replaceChildren(...view.matches.map(matchRow), endlessRow(view.endless))
      const row = view.focus === 'endless' ? '[data-action="endless"]' : `[data-match="${view.focus}"]`
      const focus = campaignList.querySelector<HTMLButtonElement>(`${row}:not(:disabled)`)
      show('campaign', focus ?? q<HTMLButtonElement>('[data-action="back"]'))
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
      el.dataset.mood = view.mood
      text('.result-title', view.title)
      text('.result-subtitle', view.subtitle)
      text('.result-score', view.score)
      text('.result-quote', view.quote)
      text('.result-share-note', '')
      // An endless run has no stars.
      starsBox.hidden = view.starSlots.length === 0
      view.starSlots.forEach((filled, i) => (stars[i].dataset.filled = String(filled)))
      starsBox.setAttribute('aria-label', `${view.stars} מתוך ${MAX_STARS} כוכבים`)
      nextButton.textContent = view.nextLabel
      nextButton.hidden = !view.canNext
      // Without a next match, retry is the main button.
      retryButton.classList.toggle('is-primary', !view.canNext)
      show('result', view.canNext ? nextButton : retryButton)
    },
    setShareLabel(label) {
      q('[data-action="share"]').textContent = label
    },
    showShareNote(note) {
      text('.result-share-note', note)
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
