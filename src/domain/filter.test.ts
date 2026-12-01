import { describe, expect, it } from 'vitest'
import type { BasicCard } from '../types'
import { filterCards } from './filter'

function card(id: string, question: string, answer: string, nextReviewAt: number): BasicCard {
  return { id, kind: 'basic', deckId: 'd', question, answer, box: 1, nextReviewAt, createdAt: 0 }
}

const NOW = 1000
const cards = [
  card('1', 'Apple', 'سیب', 0),
  card('2', 'Pineapple', 'آناناس', 5000),
  card('3', 'کتاب', 'Book', 0),
  card('4', 'پایتخت', 'تهران', 5000),
]

const ids = (list: { id: string }[]) => list.map((c) => c.id)

describe('filterCards', () => {
  it('searches question and answer, ignoring English letter case', () => {
    expect(ids(filterCards(cards, 'APPLE', 'all', NOW))).toEqual(['1', '2'])
    expect(ids(filterCards(cards, 'book', 'all', NOW))).toEqual(['3'])
    expect(ids(filterCards(cards, 'تهران', 'all', NOW))).toEqual(['4'])
  })

  it('treats Arabic ي and ك like Persian ی and ک', () => {
    expect(ids(filterCards(cards, 'كتاب', 'all', NOW))).toEqual(['3'])
    expect(ids(filterCards(cards, 'سيب', 'all', NOW))).toEqual(['1'])
  })

  it('filters by due state', () => {
    expect(ids(filterCards(cards, '', 'due', NOW))).toEqual(['1', '3'])
    expect(ids(filterCards(cards, '', 'notDue', NOW))).toEqual(['2', '4'])
  })

  it('combines search and filter', () => {
    expect(ids(filterCards(cards, 'apple', 'notDue', NOW))).toEqual(['2'])
  })

  it('never changes the original list', () => {
    const copy = [...cards]
    filterCards(cards, 'apple', 'due', NOW)
    expect(cards).toEqual(copy)
  })
})
