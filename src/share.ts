// Sharing a result: the score card image through the phone's share sheet, or the text line
// copied to the clipboard (laptops, and phones that can't share an image). Ported from the old
// game's share.ts; `navigator` and `matchMedia` are injected so tests run in plain Node.

import type { Stars } from './game/scoring.ts'
import type { MatchResult, Ms } from './game/types.ts'
import { formatRunTime } from './ui/hud.ts'

/** A finished match of the campaign, or an endless run (which always ends in a red). */
export type ShareResult =
  | { kind: 'match'; number: number; title: string; result: MatchResult; score: number; stars: Stars }
  | { kind: 'endless'; time: Ms; score: number; record: boolean }

/** What the share button sends: the text line, and the card image once it has been drawn. */
export interface ShareContent {
  text: string
  file: File | null
}

const starsWords = (stars: Stars): string => (stars === 1 ? 'כוכב אחד' : `${stars} כוכבים`)

/**
 * The result in one Hebrew line, then the site link on its own line. Every line starts with a
 * Hebrew word and no two numbers stand side by side with only spaces or signs between them, so
 * the right-to-left order can't swap them in a chat app.
 */
export function shareText(result: ShareResult, url: string): string {
  let line: string
  if (result.kind === 'endless') {
    line = `${result.record ? 'שיא חדש! ' : ''}החזקתי ${formatRunTime(result.time)} בהארכה מול חאגאי וצברתי ${result.score} נקודות`
  } else if (result.result === 'survived') {
    const stars = result.stars === 1 ? `ו${starsWords(1)}` : `ו-${starsWords(result.stars)}`
    line = `שרדתי את ${result.title} מול חאגאי: ${result.score} נקודות ${stars}`
  } else {
    line = `חאגאי הוציא לי אדום במשחק ${result.number} אחרי ${result.score} נקודות. מי יחזיק יותר?`
  }
  return `${line}\n${url}`
}

/** The site's own address: the page origin plus Vite's base ('/hagy-dont-get-caught/' on the preview; './' resolves too). */
export function siteUrl(origin: string, base: string): string {
  return new URL(base, origin + '/').href
}

/** The bits of `navigator` this module uses, so tests can pass a fake. */
export interface Sharer {
  share?: (data: ShareData) => Promise<void>
  canShare?: (data: ShareData) => boolean
  clipboard?: { writeText(text: string): Promise<void> }
}

/**
 * - `shared`: the share sheet completed
 * - `cancelled`: the user closed the share sheet (no fallback, nothing to show)
 * - `copied`: the text line was written to the clipboard (show "הועתק")
 * - `failed`: neither worked
 */
export type ShareOutcome = 'shared' | 'cancelled' | 'copied' | 'failed'

/** `image`: the card through the share sheet; `text`: the text line copied. */
export type ShareRoute = 'image' | 'text'

function defaultSharer(): Sharer | undefined {
  return typeof navigator === 'undefined' ? undefined : (navigator as Sharer)
}

/** `matchMedia`'s shape, so tests can pass a fake. */
export type MediaQuery = (query: string) => { matches: boolean }

/**
 * A phone or tablet, as opposed to a mouse or trackpad: anything whose main pointer isn't a fine
 * one that can hover (the same test as the laptop key badges in style.css). No `matchMedia`
 * (plain Node) counts as a laptop.
 */
export function isTouchDevice(
  media: MediaQuery | undefined = typeof matchMedia === 'function' ? (query) => matchMedia(query) : undefined,
): boolean {
  return media !== undefined && !media('(hover: hover) and (pointer: fine)').matches
}

const imageData = (content: ShareContent): ShareData => ({ files: content.file ? [content.file] : [], text: content.text })

/**
 * Touch devices share the card image when it is drawn and the share sheet accepts it
 * (`navigator.canShare` with the file); everything else copies the text line. A card still
 * being drawn takes the text route, so the tap never waits.
 */
export function shareRoute(content: ShareContent, touch: boolean, sharer: Sharer | undefined): ShareRoute {
  if (!touch || content.file === null) return 'text'
  if (typeof sharer?.share !== 'function' || typeof sharer.canShare !== 'function') return 'text'
  try {
    return sharer.canShare(imageData(content)) ? 'image' : 'text'
  } catch {
    return 'text'
  }
}

const isAbort = (error: unknown): boolean =>
  typeof error === 'object' && error !== null && (error as { name?: unknown }).name === 'AbortError'

/**
 * Shares `content` by its route. On the image route a cancelled sheet (AbortError) stops there;
 * any other failure falls through to copying the text line. Never throws. The share sheet is
 * opened before anything is awaited, so it still counts as the tap's.
 */
export async function share(
  content: ShareContent,
  touch: boolean,
  sharer: Sharer | undefined = defaultSharer(),
): Promise<ShareOutcome> {
  if (shareRoute(content, touch, sharer) === 'image') {
    try {
      await sharer!.share!(imageData(content))
      return 'shared'
    } catch (error) {
      if (isAbort(error)) return 'cancelled'
    }
  }
  if (typeof sharer?.clipboard?.writeText === 'function') {
    try {
      await sharer.clipboard.writeText(content.text)
      return 'copied'
    } catch {
      // fall through
    }
  }
  return 'failed'
}

/** The share button's words: phones share, laptops copy. */
export function shareLabel(touch: boolean): string {
  return touch ? 'שתפו' : 'העתיקו את התוצאה'
}

/** The note shown under the button after a share, `''` for none. */
export function shareNote(outcome: ShareOutcome): string {
  switch (outcome) {
    case 'copied':
      return 'הועתק! אפשר להדביק לחברים'
    case 'failed':
      return 'לא הצלחנו לשתף. נסו שוב'
    case 'shared':
    case 'cancelled':
      return ''
  }
}
