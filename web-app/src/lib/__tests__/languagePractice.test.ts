import { describe, expect, it } from 'vitest'
import { dueVocabulary, lessonSlot, parseVocabulary, POLISH_STARTER, reviewCard } from '../languagePractice'

describe('language practice', () => {
  it('imports UTF-8 vocabulary with headers, tabs, or semicolons', () => {
    expect(parseVocabulary('\uFEFFPolish;Russian\r\nżółw\tчерепаха\tTo jest żółw.\r\ndom;дом')).toEqual([
      { term: 'żółw', translation: 'черепаха', example: 'To jest żółw.' },
      { term: 'dom', translation: 'дом' },
    ])
    expect(parseVocabulary(POLISH_STARTER)).toHaveLength(15)
    expect(() => parseVocabulary('dom;')).toThrow('Строка 1')
  })

  it('uses a stable local occurrence key and excludes weekends and missed minutes', () => {
    const monday = new Date(2026, 11, 14, 9, 0, 59)
    expect(lessonSlot(monday, '09:00', true)).toBe('2026/12/14/09:00')
    expect(lessonSlot(new Date(2026, 11, 14, 9, 1), '09:00', true)).toBeUndefined()
    expect(lessonSlot(new Date(2026, 11, 13, 9), '09:00', true)).toBeUndefined()
    expect(lessonSlot(new Date(2026, 11, 13, 9), '09:00', false)).toBeDefined()
  })

  it('prioritizes due reviews and increases intervals after a successful review', () => {
    const [house, cat] = parseVocabulary('dom;дом\nkot;кот')
    const first = reviewCard(house, true, 0)
    expect(dueVocabulary([first, cat], 1, 5)).toEqual([cat])
    expect(dueVocabulary([cat, first], 86400000, 1)).toEqual([first])
    expect(reviewCard(first, true, 86400000).review?.due).toBe(4 * 86400000)
    expect(reviewCard(first, false, 0).review).toEqual({ streak: 0, due: 600000 })
  })
})
