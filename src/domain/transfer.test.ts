import { describe, expect, it } from 'vitest'
import type { AppData } from '../types'
import { applyImport, buildExport, parseImportFile, planImportMerge } from './transfer'

const NOW = 1_000

function current(): AppData {
  return {
    decks: [{ id: 'd1', name: 'English', createdAt: 0 }],
    cards: [
      { id: 'c1', kind: 'basic', deckId: 'd1', question: 'apple', answer: 'سیب', box: 3, nextReviewAt: 500, createdAt: 0 },
    ],
    settings: { testMode: false },
    session: null,
  }
}

function counter() {
  let n = 0
  return () => `new-${++n}`
}

describe('parseImportFile', () => {
  it('accepts its own export', () => {
    const text = JSON.stringify(buildExport(current(), NOW))
    const result = parseImportFile(text, NOW)
    expect(result).toEqual({ ok: true, decks: current().decks, cards: current().cards })
  })

  it.each([
    ['not JSON', '{"app": ', 'not-json'],
    ['another format', JSON.stringify({ decks: [], cards: [] }), 'wrong-format'],
    ['decks not an array', JSON.stringify({ app: 'leitner-box', version: 1, decks: {}, cards: [] }), 'wrong-format'],
  ])('rejects %s', (_name, text, error) => {
    expect(parseImportFile(text, NOW)).toEqual({ ok: false, error })
  })

  it('rejects the whole file when one card is invalid', () => {
    const file = buildExport(current(), NOW)
    const text = JSON.stringify({ ...file, cards: [...file.cards, { ...file.cards[0], id: 'c2', box: 7 }] })
    expect(parseImportFile(text, NOW)).toEqual({ ok: false, error: 'invalid-card' })
  })

  it('rejects cards that point to a deck missing from the file', () => {
    const file = buildExport(current(), NOW)
    const text = JSON.stringify({ ...file, decks: [] })
    expect(parseImportFile(text, NOW)).toEqual({ ok: false, error: 'unknown-deck' })
  })
})

describe('planImportMerge', () => {
  it('merges into a deck with the same name and skips duplicate cards', () => {
    const plan = planImportMerge(
      current(),
      {
        decks: [
          { id: 'x1', name: ' english ', createdAt: 0 },
          { id: 'x2', name: 'تاریخ', createdAt: 0 },
        ],
        cards: [
          { id: 'a', kind: 'basic', deckId: 'x1', question: 'apple', answer: 'سیب', box: 1, nextReviewAt: 0, createdAt: 0 },
          { id: 'b', kind: 'basic', deckId: 'x1', question: 'pear', answer: 'گلابی', box: 4, nextReviewAt: 9, createdAt: 0 },
          { id: 'c', kind: 'basic', deckId: 'x2', question: '۱۳۵۷', answer: 'انقلاب', box: 2, nextReviewAt: 0, createdAt: 0 },
        ],
      },
      counter(),
      NOW,
    )
    expect(plan.report).toEqual({ decksAdded: 1, decksMerged: 1, cardsAdded: 2, cardsSkipped: 1 })
    expect(plan.decks).toEqual([{ id: 'new-1', name: 'تاریخ', createdAt: NOW }])
    expect(plan.cards.map((c) => [c.question, c.deckId, c.box, c.nextReviewAt])).toEqual([
      ['pear', 'd1', 4, 9],
      ['۱۳۵۷', 'new-1', 2, 0],
    ])
  })

  it('importing the same export twice adds nothing the second time', () => {
    const exported = parseImportFile(JSON.stringify(buildExport(current(), NOW)), NOW)
    if (!exported.ok) throw new Error('export should parse')
    const plan = planImportMerge(current(), exported, counter(), NOW)
    expect(plan.report).toEqual({ decksAdded: 0, decksMerged: 1, cardsAdded: 0, cardsSkipped: 1 })
    expect(applyImport(current(), plan.decks, plan.cards)).toEqual(current())
  })
})
