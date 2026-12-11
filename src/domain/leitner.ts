import type { BoxNumber, Flashcard, ReviewResult } from '../types'

export const BOXES: readonly BoxNumber[] = [1, 2, 3, 4, 5]

/** Review interval of each box, in days (or minutes in test mode). */
export const BOX_INTERVALS: Readonly<Record<BoxNumber, number>> = {
  1: 1,
  2: 2,
  3: 4,
  4: 8,
  5: 16,
}

export const MINUTE_MS = 60 * 1000
export const DAY_MS = 24 * 60 * MINUTE_MS

export function isBoxNumber(value: unknown): value is BoxNumber {
  return value === 1 || value === 2 || value === 3 || value === 4 || value === 5
}

/** Correct moves one box up (box 5 stays), wrong goes back to box 1. */
export function nextBox(box: BoxNumber, result: ReviewResult): BoxNumber {
  if (result === 'wrong') return 1
  switch (box) {
    case 1:
      return 2
    case 2:
      return 3
    case 3:
      return 4
    case 4:
    case 5:
      return 5
  }
}

export function intervalMs(box: BoxNumber, testMode: boolean): number {
  return BOX_INTERVALS[box] * (testMode ? MINUTE_MS : DAY_MS)
}

/** Returns the card moved to its new box with the next review time set from that box. */
export function applyReview<T extends Flashcard>(
  card: T,
  result: ReviewResult,
  now: number,
  testMode: boolean,
): T {
  const box = nextBox(card.box, result)
  return { ...card, box, nextReviewAt: now + intervalMs(box, testMode) }
}

export function isDue(card: Flashcard, now: number): boolean {
  return card.nextReviewAt <= now
}

/** Due cards of a deck, oldest review time first. */
export function getDueCards(cards: Flashcard[], deckId: string, now: number): Flashcard[] {
  return cards
    .filter((card) => card.deckId === deckId && isDue(card, now))
    .sort((a, b) => a.nextReviewAt - b.nextReviewAt || a.createdAt - b.createdAt)
}

/**
 * Earliest review time among the deck's cards (or all cards when no deck is
 * given), or null when there are no cards.
 */
export function getNextReviewAt(cards: Flashcard[], deckId?: string): number | null {
  let earliest: number | null = null
  for (const card of cards) {
    if (deckId !== undefined && card.deckId !== deckId) continue
    if (earliest === null || card.nextReviewAt < earliest) earliest = card.nextReviewAt
  }
  return earliest
}
