import { describe, expect, it } from 'vitest'
import {
  EMPTY_PROGRESS,
  OLD_TOTALS_KEY,
  PROGRESS_KEY,
  hasProgress,
  isEndlessUnlocked,
  isUnlocked,
  latestUnlocked,
  loadOldYellows,
  loadProgress,
  loadTutorialSeen,
  resetProgress,
  saveProgress,
  saveTutorialSeen,
  withEndlessTime,
  withStars,
} from '../src/progress.ts'
import type { Progress } from '../src/progress.ts'
import type { KeyValueStorage } from '../src/storage.ts'

function memoryStorage(initial: Record<string, string> = {}): KeyValueStorage & { data: Map<string, string> } {
  const data = new Map(Object.entries(initial))
  return {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
    removeItem: (key) => void data.delete(key),
  }
}

const brokenStorage: KeyValueStorage = {
  getItem: () => {
    throw new Error('denied')
  },
  setItem: () => {
    throw new Error('quota')
  },
  removeItem: () => {
    throw new Error('denied')
  },
}

describe('tutorial flag', () => {
  it('reads as not seen when nothing is saved', () => {
    expect(loadTutorialSeen(memoryStorage())).toBe(false)
  })

  it('is saved under hagy:v1 and read back', () => {
    const storage = memoryStorage()
    saveTutorialSeen(storage)
    expect(loadTutorialSeen(storage)).toBe(true)
    expect(JSON.parse(storage.data.get(PROGRESS_KEY)!)).toMatchObject({ tutorialSeen: true })
  })

  it('keeps the other saved fields', () => {
    const storage = memoryStorage({ [PROGRESS_KEY]: JSON.stringify({ stars: { 1: 2 }, later: 'x' }) })
    saveTutorialSeen(storage)
    expect(JSON.parse(storage.data.get(PROGRESS_KEY)!)).toMatchObject({ stars: { 1: 2 }, later: 'x', tutorialSeen: true })
  })

  it('treats a broken or odd saved value as nothing saved', () => {
    for (const raw of ['not json', '[1]', 'null', '7', JSON.stringify({ tutorialSeen: 'yes' })]) {
      const storage = memoryStorage({ [PROGRESS_KEY]: raw })
      expect(loadTutorialSeen(storage)).toBe(false)
      saveTutorialSeen(storage)
      expect(loadTutorialSeen(storage)).toBe(true)
    }
  })

  it('runs with storage missing or throwing', () => {
    expect(loadTutorialSeen(undefined)).toBe(false)
    expect(() => saveTutorialSeen(undefined)).not.toThrow()
    expect(loadTutorialSeen(brokenStorage)).toBe(false)
    expect(() => saveTutorialSeen(brokenStorage)).not.toThrow()
  })

  it("leaves the old game's keys alone", () => {
    const storage = memoryStorage({ 'chagai:v1': '{"yellow":143,"red":2,"green":5}', 'chagai:muted': 'true' })
    saveTutorialSeen(storage)
    expect(storage.data.get('chagai:v1')).toBe('{"yellow":143,"red":2,"green":5}')
    expect(storage.data.get('chagai:muted')).toBe('true')
  })
})

const OLD_TOTALS = '{"yellow":143,"red":2,"green":5}'

describe('progress', () => {
  it('is empty when nothing is saved', () => {
    expect(loadProgress(memoryStorage())).toEqual(EMPTY_PROGRESS)
    expect(hasProgress(EMPTY_PROGRESS)).toBe(false)
  })

  it('saves stars, best endless time and the tutorial flag under hagy:v1 and reads them back', () => {
    const storage = memoryStorage()
    const progress: Progress = { stars: { 1: 3, 2: 1 }, bestEndless: 81234, tutorialSeen: true }
    saveProgress(storage, progress)
    expect([...storage.data.keys()]).toEqual([PROGRESS_KEY])
    expect(loadProgress(storage)).toEqual(progress)
  })

  it("reads the tutorial flag task 11 saved on its own", () => {
    const storage = memoryStorage({ [PROGRESS_KEY]: JSON.stringify({ tutorialSeen: true }) })
    expect(loadProgress(storage)).toEqual({ ...EMPTY_PROGRESS, tutorialSeen: true })
  })

  it('keeps fields it does not know when saving', () => {
    const storage = memoryStorage({ [PROGRESS_KEY]: JSON.stringify({ later: [1, 2] }) })
    saveProgress(storage, withStars(EMPTY_PROGRESS, 1, 2))
    expect(JSON.parse(storage.data.get(PROGRESS_KEY)!)).toMatchObject({ later: [1, 2], stars: { 1: 2 } })
  })

  it('drops bad fields and keeps the good ones', () => {
    const saved = {
      stars: { 1: 2, 2: 0, 3: 4, 4: 1.5, 5: '3', x: 3, 0: 3, 6: 3 },
      bestEndless: -5,
      tutorialSeen: 1,
    }
    const storage = memoryStorage({ [PROGRESS_KEY]: JSON.stringify(saved) })
    expect(loadProgress(storage)).toEqual({ stars: { 1: 2, 6: 3 }, bestEndless: null, tutorialSeen: false })
    for (const stars of [[3], 'three', null]) {
      const odd = memoryStorage({ [PROGRESS_KEY]: JSON.stringify({ stars, bestEndless: 'long' }) })
      expect(loadProgress(odd)).toEqual(EMPTY_PROGRESS)
    }
  })

  it('treats a broken saved value as nothing saved, and saving replaces it', () => {
    for (const raw of ['not json', '[1]', 'null', '7']) {
      const storage = memoryStorage({ [PROGRESS_KEY]: raw })
      expect(loadProgress(storage)).toEqual(EMPTY_PROGRESS)
      saveProgress(storage, withStars(EMPTY_PROGRESS, 1, 1))
      expect(loadProgress(storage).stars).toEqual({ 1: 1 })
    }
  })

  it('runs with storage missing or throwing', () => {
    for (const storage of [undefined, brokenStorage]) {
      expect(loadProgress(storage)).toEqual(EMPTY_PROGRESS)
      expect(() => saveProgress(storage, withStars(EMPTY_PROGRESS, 1, 3))).not.toThrow()
      expect(resetProgress(storage)).toEqual(EMPTY_PROGRESS)
      expect(loadOldYellows(storage)).toBe(0)
    }
  })
})

describe('withStars', () => {
  it('keeps the best result for each match', () => {
    let progress = withStars(EMPTY_PROGRESS, 1, 2)
    expect(progress.stars).toEqual({ 1: 2 })
    expect(withStars(progress, 1, 1)).toBe(progress)
    expect(withStars(progress, 1, 2)).toBe(progress)
    progress = withStars(progress, 1, 3)
    expect(progress.stars).toEqual({ 1: 3 })
    expect(withStars(progress, 2, 1).stars).toEqual({ 1: 3, 2: 1 })
  })

  it('records nothing for a red', () => {
    expect(withStars(EMPTY_PROGRESS, 1, 0)).toBe(EMPTY_PROGRESS)
  })

  it('does not change the progress it was given', () => {
    const before: Progress = { ...EMPTY_PROGRESS, stars: { 1: 1 } }
    withStars(before, 1, 3)
    expect(before.stars).toEqual({ 1: 1 })
  })
})

describe('withEndlessTime', () => {
  it('keeps the longest run', () => {
    const first = withEndlessTime(EMPTY_PROGRESS, 30000)
    expect(first.bestEndless).toBe(30000)
    expect(withEndlessTime(first, 20000)).toBe(first)
    expect(withEndlessTime(first, 45000).bestEndless).toBe(45000)
  })
})

describe('unlocks', () => {
  it('opens match 1 always and each later match once the one before has a star', () => {
    expect(isUnlocked(EMPTY_PROGRESS, 1)).toBe(true)
    expect(isUnlocked(EMPTY_PROGRESS, 2)).toBe(false)
    const progress = withStars(EMPTY_PROGRESS, 1, 1)
    expect(isUnlocked(progress, 2)).toBe(true)
    expect(isUnlocked(progress, 3)).toBe(false)
  })

  it('opens endless once the last campaign match is survived', () => {
    expect(isEndlessUnlocked(withStars(EMPTY_PROGRESS, 7, 3), 8)).toBe(false)
    expect(isEndlessUnlocked(withStars(EMPTY_PROGRESS, 8, 1), 8)).toBe(true)
  })

  it('picks the latest open match among those built', () => {
    const levels = [{ number: 1 }, { number: 2 }, { number: 3 }]
    expect(latestUnlocked(EMPTY_PROGRESS, levels)).toBe(levels[0])
    expect(latestUnlocked(withStars(EMPTY_PROGRESS, 1, 2), levels)).toBe(levels[1])
    const all = withStars(withStars(withStars(EMPTY_PROGRESS, 1, 1), 2, 1), 3, 1)
    expect(latestUnlocked(all, levels)).toBe(levels[2])
    expect(latestUnlocked(all, [])).toBeUndefined()
  })
})

describe('reset', () => {
  it('clears stars, unlocks, best time and the tutorial flag', () => {
    const storage = memoryStorage()
    saveProgress(storage, { stars: { 1: 3, 2: 2 }, bestEndless: 5000, tutorialSeen: true })
    expect(hasProgress(loadProgress(storage))).toBe(true)
    expect(resetProgress(storage)).toEqual(EMPTY_PROGRESS)
    expect(storage.data.has(PROGRESS_KEY)).toBe(false)
    expect(loadProgress(storage)).toEqual(EMPTY_PROGRESS)
    expect(isUnlocked(loadProgress(storage), 2)).toBe(false)
  })

  it('counts any one thing saved as progress', () => {
    expect(hasProgress({ ...EMPTY_PROGRESS, tutorialSeen: true })).toBe(true)
    expect(hasProgress({ ...EMPTY_PROGRESS, bestEndless: 0 })).toBe(true)
    expect(hasProgress(withStars(EMPTY_PROGRESS, 1, 1))).toBe(true)
  })
})

describe("the old game's totals", () => {
  it('reads the old yellow count', () => {
    expect(loadOldYellows(memoryStorage({ [OLD_TOTALS_KEY]: OLD_TOTALS }))).toBe(143)
  })

  it('reads 0 when there are none or they are odd', () => {
    expect(loadOldYellows(memoryStorage())).toBe(0)
    for (const raw of ['not json', '[143]', '{"yellow":-3}', '{"yellow":"143"}', '{"yellow":1.5}', '{"red":4}']) {
      expect(loadOldYellows(memoryStorage({ [OLD_TOTALS_KEY]: raw }))).toBe(0)
    }
  })

  it('is never written: saving, the tutorial flag and reset leave the old keys untouched', () => {
    const storage = memoryStorage({ [OLD_TOTALS_KEY]: OLD_TOTALS, 'chagai:muted': 'true' })
    loadProgress(storage)
    loadOldYellows(storage)
    saveProgress(storage, { stars: { 1: 3 }, bestEndless: 1000, tutorialSeen: true })
    saveTutorialSeen(storage)
    resetProgress(storage)
    expect(storage.data.get(OLD_TOTALS_KEY)).toBe(OLD_TOTALS)
    expect(storage.data.get('chagai:muted')).toBe('true')
    expect([...storage.data.keys()].sort()).toEqual(['chagai:muted', OLD_TOTALS_KEY])
  })
})
