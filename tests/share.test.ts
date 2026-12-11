import { describe, expect, it } from 'vitest'
import {
  isTouchDevice,
  share,
  shareLabel,
  shareNote,
  shareRoute,
  shareText,
  siteUrl,
  type ShareContent,
  type ShareResult,
  type Sharer,
} from '../src/share.ts'

const URL_ = 'https://example.github.io/hagy/'

const survived = (stars: 1 | 2 | 3, score = 1450): ShareResult => ({
  kind: 'match',
  number: 3,
  title: 'משחק חוץ',
  result: 'survived',
  score,
  stars,
})

/** No two numbers with only spaces or signs between them: right-to-left text would run them together. */
const NUMBERS_APART = /\d[\s\p{P}\p{S}]*\s[\s\p{P}\p{S}]*\d/u

function fakeSharer(opts: {
  share?: () => Promise<void>
  canShare?: (data: ShareData) => boolean
  copy?: () => Promise<void>
}): Sharer & { shared: ShareData[]; copied: string[] } {
  const shared: ShareData[] = []
  const copied: string[] = []
  return {
    shared,
    copied,
    share: opts.share
      ? (data) => {
          shared.push(data)
          return opts.share!()
        }
      : undefined,
    canShare: opts.canShare,
    clipboard: opts.copy
      ? {
          writeText: (text) => {
            copied.push(text)
            return opts.copy!()
          },
        }
      : undefined,
  }
}

const named = (name: string): Error => Object.assign(new Error(name), { name })
const card = new File(['png'], 'hagy-result.png', { type: 'image/png' })
const withCard: ShareContent = { text: 'hi', file: card }
const textOnly: ShareContent = { text: 'hi', file: null }
const acceptsFiles = (data: ShareData) => (data.files?.length ?? 0) > 0

describe('shareText', () => {
  it('tells a survived match with its title, points and stars, then the link', () => {
    expect(shareText(survived(2), URL_)).toBe(`שרדתי את משחק חוץ מול חאגאי: 1450 נקודות ו-2 כוכבים\n${URL_}`)
    expect(shareText(survived(1), URL_)).toBe(`שרדתי את משחק חוץ מול חאגאי: 1450 נקודות וכוכב אחד\n${URL_}`)
  })

  it('tells a red with the match number and points', () => {
    const red: ShareResult = { kind: 'match', number: 5, title: 'משחק בגשם', result: 'sentOff', score: 320, stars: 0 }
    expect(shareText(red, URL_)).toBe(`חאגאי הוציא לי אדום במשחק 5 אחרי 320 נקודות. מי יחזיק יותר?\n${URL_}`)
  })

  it('tells an endless run by its time, and a new best', () => {
    const run = (record: boolean): ShareResult => ({ kind: 'endless', time: 135_900, score: 2210, record })
    expect(shareText(run(false), URL_)).toBe(`החזקתי 2:15 בהארכה מול חאגאי וצברתי 2210 נקודות\n${URL_}`)
    expect(shareText(run(true), URL_)).toBe(`שיא חדש! החזקתי 2:15 בהארכה מול חאגאי וצברתי 2210 נקודות\n${URL_}`)
  })

  it('starts with Hebrew and keeps every two numbers apart with words', () => {
    const results: ShareResult[] = [
      survived(3, 0),
      { kind: 'match', number: 8, title: 'גמר הגביע', result: 'sentOff', score: 0, stars: 0 },
      { kind: 'endless', time: 0, score: 0, record: true },
    ]
    for (const result of results) {
      const [line] = shareText(result, URL_).split('\n')
      expect(line).toMatch(/^[֐-׿]/)
      expect(line).not.toMatch(NUMBERS_APART)
    }
  })
})

describe('siteUrl', () => {
  it('joins the origin and an absolute base', () => {
    expect(siteUrl('https://example.github.io', '/hagy/')).toBe(URL_)
    expect(siteUrl('http://localhost:5173', '/')).toBe('http://localhost:5173/')
  })

  it('resolves a relative base against the origin', () => {
    expect(siteUrl('https://example.github.io', './')).toBe('https://example.github.io/')
  })
})

describe('isTouchDevice', () => {
  it('is a laptop with a fine pointer that hovers, and touch otherwise', () => {
    const asked: string[] = []
    const media = (matches: boolean) => (query: string) => {
      asked.push(query)
      return { matches }
    }
    expect(isTouchDevice(media(true))).toBe(false)
    expect(isTouchDevice(media(false))).toBe(true)
    expect(asked[0]).toBe('(hover: hover) and (pointer: fine)')
  })

  it('counts no matchMedia as a laptop', () => {
    expect(isTouchDevice(undefined)).toBe(false)
  })
})

describe('shareRoute', () => {
  const sheet = fakeSharer({ share: async () => {}, canShare: acceptsFiles })

  it('shares the image on a touch device whose share sheet takes the file', () => {
    expect(shareRoute(withCard, true, sheet)).toBe('image')
  })

  it('copies the text with a mouse or trackpad, even where files could be shared', () => {
    expect(shareRoute(withCard, false, sheet)).toBe('text')
  })

  it('copies the text while the card is still being drawn', () => {
    expect(shareRoute(textOnly, true, sheet)).toBe('text')
  })

  it('copies the text when the share sheet refuses files, or there is none', () => {
    expect(shareRoute(withCard, true, fakeSharer({ share: async () => {}, canShare: () => false }))).toBe('text')
    expect(shareRoute(withCard, true, fakeSharer({ share: async () => {} }))).toBe('text')
    expect(shareRoute(withCard, true, fakeSharer({ canShare: acceptsFiles }))).toBe('text')
    expect(shareRoute(withCard, true, undefined)).toBe('text')
  })

  it('copies the text when canShare throws', () => {
    const throwing = fakeSharer({
      share: async () => {},
      canShare: () => {
        throw new TypeError('bad data')
      },
    })
    expect(shareRoute(withCard, true, throwing)).toBe('text')
  })
})

describe('share', () => {
  it('sends the card and the text line through the share sheet', async () => {
    const sharer = fakeSharer({ share: async () => {}, canShare: acceptsFiles, copy: async () => {} })
    expect(await share(withCard, true, sharer)).toBe('shared')
    expect(sharer.shared).toEqual([{ files: [card], text: 'hi' }])
    expect(sharer.copied).toEqual([])
  })

  it('does nothing more when the user cancels the sheet', async () => {
    const sharer = fakeSharer({
      share: () => Promise.reject(named('AbortError')),
      canShare: acceptsFiles,
      copy: async () => {},
    })
    expect(await share(withCard, true, sharer)).toBe('cancelled')
    expect(sharer.copied).toEqual([])
  })

  it('copies the text line when the image share fails otherwise', async () => {
    const sharer = fakeSharer({
      share: () => Promise.reject(named('NotAllowedError')),
      canShare: acceptsFiles,
      copy: async () => {},
    })
    expect(await share(withCard, true, sharer)).toBe('copied')
    expect(sharer.copied).toEqual(['hi'])
  })

  it('copies the text line on the text route without opening the share sheet', async () => {
    const sharer = fakeSharer({ share: async () => {}, canShare: acceptsFiles, copy: async () => {} })
    expect(await share(withCard, false, sharer)).toBe('copied')
    expect(await share(textOnly, true, sharer)).toBe('copied')
    expect(sharer.shared).toEqual([])
    expect(sharer.copied).toEqual(['hi', 'hi'])
  })

  it('reports failure when neither works, without throwing', async () => {
    expect(await share(textOnly, false, fakeSharer({ copy: () => Promise.reject(new Error('denied')) }))).toBe(
      'failed',
    )
    const broken = fakeSharer({ share: () => Promise.reject(named('DataError')), canShare: acceptsFiles })
    expect(await share(withCard, true, broken)).toBe('failed')
    expect(await share(textOnly, true, {})).toBe('failed')
    expect(await share(textOnly, true, undefined)).toBe('failed')
  })
})

describe('shareLabel and shareNote', () => {
  it('names the button by what it does', () => {
    expect(shareLabel(true)).toBe('שתפו')
    expect(shareLabel(false)).toBe('העתיקו את התוצאה')
  })

  it('notes a copy or a failure, and nothing after the share sheet', () => {
    expect(shareNote('copied')).toContain('הועתק')
    expect(shareNote('failed')).not.toBe('')
    expect(shareNote('shared')).toBe('')
    expect(shareNote('cancelled')).toBe('')
  })
})
