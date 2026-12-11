import { describe, expect, it } from 'vitest'
import { cardAddress, cardView } from '../src/share-card.ts'

const URL_ = 'https://example.github.io/hagy/'

describe('cardAddress', () => {
  it('drops the scheme and the trailing slash', () => {
    expect(cardAddress(URL_)).toBe('example.github.io/hagy')
    expect(cardAddress('https://example.site/')).toBe('example.site')
  })
})

describe('cardView', () => {
  it('shows a survived match with its points and stars', () => {
    const view = cardView({ kind: 'match', number: 3, title: 'משחק חוץ', result: 'survived', score: 1450, stars: 2 }, URL_)
    expect(view).toMatchObject({
      subtitle: 'משחק 3: משחק חוץ',
      big: '1450',
      bigLabel: 'נקודות',
      stars: [true, true, false],
      mood: 'win',
      address: 'example.github.io/hagy',
    })
  })

  it('shows a red with no stars and an angry Hagy', () => {
    const view = cardView({ kind: 'match', number: 5, title: 'משחק בגשם', result: 'sentOff', score: 320, stars: 0 }, URL_)
    expect(view).toMatchObject({ title: 'כרטיס אדום!', big: '320', stars: [], mood: 'loss' })
  })

  it('shows an endless run by its time, with the points in words below', () => {
    const best = cardView({ kind: 'endless', time: 135_900, score: 2210, record: true }, URL_)
    expect(best).toMatchObject({ title: 'שיא חדש!', big: '2:15', stars: [], mood: 'win' })
    expect(best.bigLabel).toBe('וצברתי 2210 נקודות')
    expect(cardView({ kind: 'endless', time: 9_000, score: 0, record: false }, URL_).mood).toBe('loss')
  })
})
