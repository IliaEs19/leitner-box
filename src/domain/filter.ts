import type { DueFilter, Flashcard } from '../types'
import { isDue } from './leitner'

/**
 * Lower-cases (so English search ignores case) and unifies Arabic/Persian
 * variants of ی and ک, which often get mixed up when typing Persian.
 */
export function normalizeSearchText(text: string): string {
  return text.toLocaleLowerCase().replace(/ي/g, 'ی').replace(/ى/g, 'ی').replace(/ك/g, 'ک').trim()
}

export function matchesQuery(card: Flashcard, query: string): boolean {
  const needle = normalizeSearchText(query)
  if (needle.length === 0) return true
  return normalizeSearchText(card.question).includes(needle) || normalizeSearchText(card.answer).includes(needle)
}

export function matchesDueFilter(card: Flashcard, filter: DueFilter, now: number): boolean {
  if (filter === 'all') return true
  return filter === 'due' ? isDue(card, now) : !isDue(card, now)
}

/** Search and due filter together. Returns a new array; the input is never changed. */
export function filterCards(cards: readonly Flashcard[], query: string, filter: DueFilter, now: number): Flashcard[] {
  return cards.filter((card) => matchesQuery(card, query) && matchesDueFilter(card, filter, now))
}
