import { describe, expect, it } from 'vitest'
import type { AppData, StudySession } from '../types'
import {
  addBasicCard,
  addDeck,
  deleteCards,
  deleteDeck,
  getDeckStats,
  renameDeck,
  updateBasicCard,
  validateCardText,
  validateDeckName,
} from './decks'

function emptyData(): AppData {
  return { decks: [], cards: [], settings: { testMode: false }, session: null }
}

function seeded(): AppData {
  let data = addDeck(emptyData(), 'd1', 'English', 0)
  data = addDeck(data, 'd2', 'تاریخ', 0)
  data = addBasicCard(data, 'c1', 'd1', 'apple', 'سیب', 100)
  data = addBasicCard(data, 'c2', 'd1', 'pear', 'گلابی', 100)
  data = addBasicCard(data, 'c3', 'd2', 'سال ۱۳۵۷', 'انقلاب', 100)
  return data
}

describe('deck names', () => {
  it('rejects empty and duplicate names (trimmed, case-insensitive)', () => {
    const { decks } = seeded()
    expect(validateDeckName('   ', decks)).toBe('empty')
    expect(validateDeckName('  english ', decks)).toBe('duplicate')
    expect(validateDeckName('English', decks, 'd1')).toBeNull()
    expect(validateDeckName('ریاضی', decks)).toBeNull()
  })

  it('does not add or rename to an invalid name', () => {
    const data = seeded()
    expect(addDeck(data, 'x', 'ENGLISH', 0)).toBe(data)
    expect(renameDeck(data, 'd2', 'english')).toBe(data)
    expect(renameDeck(data, 'd2', ' ریاضی ').decks[1]?.name).toBe('ریاضی')
  })
})

describe('cards', () => {
  it('requires both question and answer', () => {
    expect(validateCardText(' ', 'a')).toEqual({ question: 'empty' })
    expect(validateCardText('q', '')).toEqual({ answer: 'empty' })
    expect(validateCardText('q', 'a')).toBeNull()
  })

  it('puts a new card in box 1, due immediately', () => {
    const card = seeded().cards[0]
    expect(card).toMatchObject({ box: 1, nextReviewAt: 100 })
  })

  it('keeps box and review time when editing text', () => {
    const data = seeded()
    const moved: AppData = {
      ...data,
      cards: data.cards.map((c) => (c.id === 'c1' ? { ...c, box: 3, nextReviewAt: 999 } : c)),
    }
    const edited = updateBasicCard(moved, 'c1', 'Apple', 'سیب قرمز')
    expect(edited.cards[0]).toMatchObject({ question: 'Apple', answer: 'سیب قرمز', box: 3, nextReviewAt: 999 })
  })

  it('counts total and due cards per deck', () => {
    const data = seeded()
    const future: AppData = {
      ...data,
      cards: data.cards.map((c) => (c.id === 'c2' ? { ...c, nextReviewAt: 5000 } : c)),
    }
    expect(getDeckStats(future.cards, 'd1', 200)).toEqual({ total: 2, due: 1 })
  })
})

describe('deleting', () => {
  it('removes a deck with its cards and its unfinished session', () => {
    const data: AppData = {
      ...seeded(),
      session: { id: 's', deckId: 'd1', mode: 'normal', queue: ['c1', 'c2'], answers: [], startedAt: 0 },
    }
    const result = deleteDeck(data, 'd1')
    expect(result.decks.map((d) => d.id)).toEqual(['d2'])
    expect(result.cards.map((c) => c.id)).toEqual(['c3'])
    expect(result.session).toBeNull()
  })

  it('keeps a session of another deck', () => {
    const session: StudySession = { id: 's', deckId: 'd2', mode: 'normal', queue: ['c3'], answers: [], startedAt: 0 }
    expect(deleteDeck({ ...seeded(), session }, 'd1').session).toEqual(session)
  })

  it('drops deleted cards from the unanswered part of the session queue only', () => {
    const data: AppData = {
      ...seeded(),
      session: {
        id: 's',
        deckId: 'd1',
        mode: 'normal',
        queue: ['c1', 'c2', 'c3'],
        answers: [{ cardId: 'c1', result: 'correct', timedOut: false, fromBox: 1, toBox: 2 }],
        startedAt: 0,
      },
    }
    const result = deleteCards(data, new Set(['c1', 'c2']))
    expect(result.session?.queue).toEqual(['c1', 'c3'])
    expect(result.cards.map((c) => c.id)).toEqual(['c3'])
    expect(deleteCards(result, new Set(['c3'])).session).toBeNull()
  })
})
