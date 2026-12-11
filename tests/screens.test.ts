import { describe, expect, it } from 'vitest'
import { ENDLESS_NEW_THING, ENDLESS_TITLE } from '../src/game/endless.ts'
import { LEVELS } from '../src/game/levels.ts'
import { createRng } from '../src/game/rng.ts'
import { EMPTY_PROGRESS } from '../src/progress.ts'
import type { Level } from '../src/game/levels.ts'
import {
  callbackLine,
  campaignView,
  endlessIntroView,
  endlessResultView,
  introView,
  menuView,
  pickQuote,
  resultView,
  venueFor,
} from '../src/ui/screens.ts'

const MATCH_1 = LEVELS[0]

describe('pickQuote', () => {
  it('picks one of the quotes, or nothing when there are none', () => {
    const quotes = ['א', 'ב', 'ג']
    expect(quotes).toContain(pickQuote(quotes, createRng(3)))
    expect(pickQuote([], createRng(3))).toBe('')
  })
})

describe('venueFor', () => {
  it('reads the venue by match number, blank when missing', () => {
    expect(venueFor(1, [' הפארק ', 'השכונה'])).toBe('הפארק')
    expect(venueFor(2, ['הפארק', 'השכונה'])).toBe('השכונה')
    expect(venueFor(3, ['הפארק'])).toBe('')
  })
})

describe('introView', () => {
  it("shows the match, its venue, what's new and the star targets", () => {
    const view = introView(MATCH_1, { venues: ['הפארק'] }, 'שקט!')
    expect(view.label).toBe('משחק 1')
    expect(view.title).toBe(MATCH_1.title)
    expect(view.venue).toBe('הפארק')
    expect(view.newThing).toBe(MATCH_1.newThing)
    expect(view.targets).toContain(String(MATCH_1.stars.two))
    expect(view.targets).toContain(String(MATCH_1.stars.three))
    expect(view.quote).toBe('שקט!')
  })
})

describe('resultView', () => {
  it('fills the stars earned and offers the next match after surviving', () => {
    const view = resultView(MATCH_1, 'survived', MATCH_1.stars.two, true, '')
    expect(view.stars).toBe(2)
    expect(view.starSlots).toEqual([true, true, false])
    expect(view.canNext).toBe(true)
    expect(view.score).toContain(String(MATCH_1.stars.two))
  })

  it('offers no next match when there is none', () => {
    expect(resultView(MATCH_1, 'survived', 0, false, '').canNext).toBe(false)
  })

  it('reads as a win after surviving, and names extra time as the next after the cup final', () => {
    const view = resultView(MATCH_1, 'survived', 0, true, '')
    expect(view.mood).toBe('win')
    expect(view.nextLabel).toBe('למשחק הבא')
    const final = resultView(LEVELS[LEVELS.length - 1], 'survived', 0, true, '', true)
    expect(final.canNext).toBe(true)
    expect(final.nextLabel).toBe('להארכה!')
  })

  it('gives a red no stars and only a retry', () => {
    const view = resultView(MATCH_1, 'sentOff', 9999, true, '')
    expect(view.stars).toBe(0)
    expect(view.starSlots).toEqual([false, false, false])
    expect(view.canNext).toBe(false)
    expect(view.mood).toBe('loss')
    expect(view.title).not.toBe(resultView(MATCH_1, 'survived', 0, true, '').title)
  })
})

describe('endlessIntroView', () => {
  it('shows extra time, its rules and the best time so far', () => {
    const view = endlessIntroView(83_900, 'שקט!')
    expect(view.title).toBe(ENDLESS_TITLE)
    expect(view.newThing).toBe(ENDLESS_NEW_THING)
    expect(view.venue).toBe('')
    expect(view.targets).toContain('1:23')
    expect(view.quote).toBe('שקט!')
    expect(endlessIntroView(null, '').targets).not.toContain(':')
  })
})

describe('endlessResultView', () => {
  it('shows the time and points, with no stars and no next', () => {
    const view = endlessResultView(125_400, 640, 200_000, '')
    expect(view.score).toBe('2:05')
    expect(view.subtitle).toContain('640')
    expect(view.starSlots).toEqual([])
    expect(view.canNext).toBe(false)
    expect(view.mood).toBe('loss')
    expect(view.subtitle).toContain('3:20')
  })

  it('celebrates a new best, and the first run is one', () => {
    const record = endlessResultView(125_400, 0, 60_000, '')
    expect(record.mood).toBe('win')
    expect(record.subtitle).toContain('1:00')
    expect(record.title).not.toBe(endlessResultView(10_000, 0, 60_000, '').title)
    expect(endlessResultView(5_000, 0, null, '').mood).toBe('win')
    expect(endlessResultView(60_000, 0, 60_000, '').mood).toBe('loss')
  })
})

describe('callbackLine', () => {
  it("mentions the old game's yellows when there are any", () => {
    expect(callbackLine(143)).toContain('143')
    expect(callbackLine(1)).toContain('צהוב אחד')
    expect(callbackLine(0)).toBe('')
  })
})

describe('menuView', () => {
  it('shows the callback line and offers a reset only when something is saved', () => {
    expect(menuView(EMPTY_PROGRESS, 0)).toEqual({ callback: '', canReset: false })
    const view = menuView({ ...EMPTY_PROGRESS, stars: { 1: 2 } }, 7)
    expect(view.callback).toContain('7')
    expect(view.canReset).toBe(true)
  })
})

describe('campaignView', () => {
  /** Matches 1–3 built, out of 5. */
  const built: Level[] = [1, 2, 3].map((number) => ({ ...MATCH_1, number, title: `כותרת ${number}` }))
  const venues = ['א', 'ב', 'ג', 'ד', 'ה']
  const statuses = (view: ReturnType<typeof campaignView>) => view.matches.map((m) => m.status)

  it('lists every campaign match, built or not, with its venue', () => {
    const view = campaignView(EMPTY_PROGRESS, built, venues, 5)
    expect(view.matches.map((m) => m.number)).toEqual([1, 2, 3, 4, 5])
    expect(view.matches.map((m) => m.venue)).toEqual(venues)
    expect(view.matches[0].name).toBe('כותרת 1')
    expect(view.matches[4].name).toBe('משחק 5')
  })

  it('opens only match 1 on a fresh start', () => {
    const view = campaignView(EMPTY_PROGRESS, built, venues, 5)
    expect(statuses(view)).toEqual(['open', 'locked', 'locked', 'locked', 'locked'])
    expect(view.matches[0].stars).toBe(0)
    expect(view.matches[0].starSlots).toEqual([false, false, false])
    expect(view.focus).toBe(1)
  })

  it('opens each match once the one before it has a star, and shows the best stars', () => {
    const view = campaignView({ ...EMPTY_PROGRESS, stars: { 1: 3, 2: 1 } }, built, venues, 5)
    expect(statuses(view)).toEqual(['open', 'open', 'open', 'locked', 'locked'])
    expect(view.matches[0].starSlots).toEqual([true, true, true])
    expect(view.matches[1].stars).toBe(1)
    expect(view.focus).toBe(3)
  })

  it('shows an open match that is not built yet as coming soon, and focuses the last built one', () => {
    const view = campaignView({ ...EMPTY_PROGRESS, stars: { 1: 2, 2: 2, 3: 2 } }, built, venues, 5)
    expect(statuses(view)).toEqual(['open', 'open', 'open', 'soon', 'locked'])
    expect(view.focus).toBe(3)
  })

  it('describes each row in words', () => {
    const view = campaignView({ ...EMPTY_PROGRESS, stars: { 1: 2 } }, built, venues, 5)
    expect(view.matches[0].label).toBe('משחק 1, כותרת 1, א, 2 מתוך 3 כוכבים')
    expect(view.matches[2].label).toContain('נעול')
    expect(campaignView({ ...EMPTY_PROGRESS, stars: { 1: 1 } }, [MATCH_1], venues, 5).matches[1].label).toBe(
      'משחק 2, ב, בקרוב',
    )
  })

  it('leaves a missing venue blank', () => {
    expect(campaignView(EMPTY_PROGRESS, built, [], 5).matches[0].venue).toBe('')
  })

  it('locks extra time until the last match has a star, then focuses it', () => {
    const fresh = campaignView(EMPTY_PROGRESS, built, venues, 5)
    expect(fresh.endless).toEqual({ status: 'locked', name: ENDLESS_TITLE, best: '', label: 'הארכה, נעול' })
    const done = campaignView({ ...EMPTY_PROGRESS, stars: { 5: 1 } }, built, venues, 5)
    expect(done.endless.status).toBe('open')
    expect(done.endless.label).toBe('הארכה')
    expect(done.focus).toBe('endless')
  })

  it('shows the best endless time on its row', () => {
    const view = campaignView({ ...EMPTY_PROGRESS, stars: { 5: 2 }, bestEndless: 83_900 }, built, venues, 5)
    expect(view.endless.best).toBe('השיא: 1:23')
    expect(view.endless.label).toBe('הארכה, השיא: 1:23')
  })

  it('defaults to the full campaign with the real levels', () => {
    expect(campaignView(EMPTY_PROGRESS, LEVELS, []).matches).toHaveLength(8)
  })
})
