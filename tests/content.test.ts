// The content file is edited by hand by the group, so these catch the easy mistakes.
import { describe, expect, it } from 'vitest'
import { SLOT_GENERIC } from '../src/audio.ts'
import { CONTENT } from '../src/content.ts'
import { CAMPAIGN_MATCHES } from '../src/game/levels.ts'

const nonEmpty = (list: readonly string[]) => list.every((s) => typeof s === 'string' && s.trim() !== '')
const unique = (list: readonly string[]) => new Set(list.map((s) => s.trim())).size === list.length

describe('content.ts', () => {
  it('has at least one quote, none blank', () => {
    expect(CONTENT.quotes.length).toBeGreaterThan(0)
    expect(nonEmpty(CONTENT.quotes)).toBe(true)
  })

  it('has one venue per campaign match, none blank or repeated', () => {
    expect(CONTENT.venues).toHaveLength(CAMPAIGN_MATCHES)
    expect(nonEmpty(CONTENT.venues)).toBe(true)
    expect(unique(CONTENT.venues)).toBe(true)
  })

  it('has opponent nicknames, none blank or repeated', () => {
    expect(CONTENT.nicknames.length).toBeGreaterThan(0)
    expect(nonEmpty(CONTENT.nicknames)).toBe(true)
    expect(unique(CONTENT.nicknames)).toBe(true)
  })

  it('names voice clips only for known sound slots, as file names', () => {
    for (const [slot, file] of Object.entries(CONTENT.voices)) {
      expect(Object.keys(SLOT_GENERIC)).toContain(slot)
      expect(file?.trim()).toMatch(/^[^/].*\.\w+$/)
    }
  })

  it('has no photo or a relative path under public/', () => {
    const photo = CONTENT.hagyPhoto
    if (photo !== null) expect(photo.trim()).toMatch(/^[^/].*\.\w+$/)
  })
})
