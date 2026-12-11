import { describe, expect, it } from 'vitest'
import type { BasicCard, BoxNumber, ReviewResult } from '../types'
import { applyReview, DAY_MS, getDueCards, getNextReviewAt, MINUTE_MS, nextBox } from './leitner'

function card(overrides: Partial<BasicCard> = {}): BasicCard {
  return {
    id: 'c1',
    kind: 'basic',
    deckId: 'd1',
    question: 'q',
    answer: 'a',
    box: 1,
    nextReviewAt: 0,
    createdAt: 0,
    ...overrides,
  }
}

// Same table as PRD.md section 2: [current box, result, new box, interval in days]
const TABLE: Array<[BoxNumber, ReviewResult, BoxNumber, number]> = [
  [1, 'correct', 2, 2],
  [2, 'correct', 3, 4],
  [3, 'correct', 4, 8],
  [4, 'correct', 5, 16],
  [5, 'correct', 5, 16],
  [1, 'wrong', 1, 1],
  [2, 'wrong', 1, 1],
  [3, 'wrong', 1, 1],
  [4, 'wrong', 1, 1],
  [5, 'wrong', 1, 1],
]

describe('Leitner table', () => {
  const now = 1_000_000

  it.each(TABLE)('box %i + %s -> box %i, review in %i days', (box, result, newBox, days) => {
    expect(nextBox(box, result)).toBe(newBox)
    const reviewed = applyReview(card({ box }), result, now, false)
    expect(reviewed.box).toBe(newBox)
    expect(reviewed.nextReviewAt).toBe(now + days * DAY_MS)
  })

  it.each(TABLE)('test mode: box %i + %s -> box %i, review in %i minutes', (box, result, newBox, minutes) => {
    const reviewed = applyReview(card({ box }), result, now, true)
    expect(reviewed.box).toBe(newBox)
    expect(reviewed.nextReviewAt).toBe(now + minutes * MINUTE_MS)
  })

  it('does not mutate the original card', () => {
    const original = card({ box: 3 })
    applyReview(original, 'correct', now, false)
    expect(original.box).toBe(3)
  })
})

describe('due cards', () => {
  const cards = [
    card({ id: 'late', nextReviewAt: 500 }),
    card({ id: 'future', nextReviewAt: 5000 }),
    card({ id: 'oldest', nextReviewAt: 100 }),
    card({ id: 'exact', nextReviewAt: 1000 }),
    card({ id: 'other-deck', deckId: 'd2', nextReviewAt: 0 }),
  ]

  it('returns due cards of the deck, oldest first, including exactly-due ones', () => {
    expect(getDueCards(cards, 'd1', 1000).map((c) => c.id)).toEqual(['oldest', 'late', 'exact'])
  })

  it('finds the nearest next review time of a deck', () => {
    expect(getNextReviewAt(cards, 'd1')).toBe(100)
    expect(getNextReviewAt(cards, 'missing')).toBeNull()
  })

  it('finds the nearest next review time across all decks', () => {
    expect(getNextReviewAt(cards)).toBe(0)
    expect(getNextReviewAt([])).toBeNull()
  })
})
