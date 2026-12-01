import type { AppData, BasicCard, Deck, Flashcard } from '../types'
import { isDue } from './leitner'

export type DeckNameError = 'empty' | 'duplicate'

/** Names are compared trimmed, with collapsed spaces and case-insensitive. */
export function normalizeName(name: string): string {
  return name.trim().replace(/\s+/g, ' ').toLocaleLowerCase()
}

export function validateDeckName(name: string, decks: Deck[], exceptId?: string): DeckNameError | null {
  const normalized = normalizeName(name)
  if (normalized.length === 0) return 'empty'
  const taken = decks.some((deck) => deck.id !== exceptId && normalizeName(deck.name) === normalized)
  return taken ? 'duplicate' : null
}

export interface CardTextErrors {
  question?: 'empty'
  answer?: 'empty'
}

export function validateCardText(question: string, answer: string): CardTextErrors | null {
  const errors: CardTextErrors = {}
  if (question.trim().length === 0) errors.question = 'empty'
  if (answer.trim().length === 0) errors.answer = 'empty'
  return errors.question || errors.answer ? errors : null
}

export interface DeckStats {
  total: number
  due: number
}

export function getDeckStats(cards: Flashcard[], deckId: string, now: number): DeckStats {
  let total = 0
  let due = 0
  for (const card of cards) {
    if (card.deckId !== deckId) continue
    total += 1
    if (isDue(card, now)) due += 1
  }
  return { total, due }
}

export function addDeck(data: AppData, id: string, name: string, now: number): AppData {
  if (validateDeckName(name, data.decks)) return data
  return { ...data, decks: [...data.decks, { id, name: name.trim(), createdAt: now }] }
}

export function renameDeck(data: AppData, id: string, name: string): AppData {
  if (validateDeckName(name, data.decks, id)) return data
  return {
    ...data,
    decks: data.decks.map((deck) => (deck.id === id ? { ...deck, name: name.trim() } : deck)),
  }
}

/** Removes the deck together with its cards and its unfinished session. */
export function deleteDeck(data: AppData, id: string): AppData {
  return {
    ...data,
    decks: data.decks.filter((deck) => deck.id !== id),
    cards: data.cards.filter((card) => card.deckId !== id),
    session: data.session?.deckId === id ? null : data.session,
  }
}

/** New cards start in box 1 and are due immediately. */
export function addBasicCard(
  data: AppData,
  id: string,
  deckId: string,
  question: string,
  answer: string,
  now: number,
): AppData {
  if (validateCardText(question, answer)) return data
  if (!data.decks.some((deck) => deck.id === deckId)) return data
  const card: BasicCard = {
    id,
    kind: 'basic',
    deckId,
    question: question.trim(),
    answer: answer.trim(),
    box: 1,
    nextReviewAt: now,
    createdAt: now,
  }
  return { ...data, cards: [...data.cards, card] }
}

/** Editing the text keeps the card's box and review time. */
export function updateBasicCard(data: AppData, id: string, question: string, answer: string): AppData {
  if (validateCardText(question, answer)) return data
  return {
    ...data,
    cards: data.cards.map((card) =>
      card.id === id && card.kind === 'basic'
        ? { ...card, question: question.trim(), answer: answer.trim() }
        : card,
    ),
  }
}

/**
 * Removes cards and takes them out of the unanswered part of the session queue.
 * If nothing is left to answer, the session is closed.
 */
export function deleteCards(data: AppData, ids: ReadonlySet<string>): AppData {
  if (ids.size === 0) return data
  const session = data.session
  let nextSession = session
  if (session) {
    const answered = session.queue.slice(0, session.answers.length)
    const remaining = session.queue.slice(session.answers.length).filter((cardId) => !ids.has(cardId))
    nextSession = remaining.length === 0 ? null : { ...session, queue: [...answered, ...remaining] }
  }
  return {
    ...data,
    cards: data.cards.filter((card) => !ids.has(card.id)),
    session: nextSession,
  }
}
