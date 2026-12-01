import type { AppData, Deck, Flashcard } from '../types'
import { normalizeName } from './decks'
import { isRecord, parseCard, parseDeck, safeJsonParse } from './validation'

export const EXPORT_APP_ID = 'leitner-box'
export const EXPORT_VERSION = 1

export interface ExportFile {
  app: string
  version: number
  exportedAt: string
  decks: Deck[]
  cards: Flashcard[]
}

export function buildExport(data: AppData, now: number): ExportFile {
  return {
    app: EXPORT_APP_ID,
    version: EXPORT_VERSION,
    exportedAt: new Date(now).toISOString(),
    decks: data.decks,
    cards: data.cards,
  }
}

export type ImportError =
  | 'not-json'
  | 'wrong-format'
  | 'invalid-deck'
  | 'duplicate-deck'
  | 'invalid-card'
  | 'unknown-deck'
  | 'duplicate-card'

export type ImportParseResult =
  | { ok: true; decks: Deck[]; cards: Flashcard[] }
  | { ok: false; error: ImportError }

/**
 * Strict validation of an imported file. One bad deck or card rejects the
 * whole file, so a broken file can never change the current data.
 */
export function parseImportFile(text: string, now: number): ImportParseResult {
  const value = safeJsonParse(text)
  if (value === undefined) return { ok: false, error: 'not-json' }
  if (!isRecord(value) || value.app !== EXPORT_APP_ID || value.version !== EXPORT_VERSION) {
    return { ok: false, error: 'wrong-format' }
  }
  if (!Array.isArray(value.decks) || !Array.isArray(value.cards)) return { ok: false, error: 'wrong-format' }

  const decks: Deck[] = []
  const deckIds = new Set<string>()
  const deckNames = new Set<string>()
  for (const item of value.decks) {
    const deck = parseDeck(item)
    if (!deck) return { ok: false, error: 'invalid-deck' }
    if (deckIds.has(deck.id) || deckNames.has(normalizeName(deck.name))) return { ok: false, error: 'duplicate-deck' }
    deckIds.add(deck.id)
    deckNames.add(normalizeName(deck.name))
    decks.push(deck)
  }

  const cards: Flashcard[] = []
  const cardIds = new Set<string>()
  for (const item of value.cards) {
    const parsed = parseCard(item, 'strict', now)
    if (!parsed) return { ok: false, error: 'invalid-card' }
    if (!deckIds.has(parsed.card.deckId)) return { ok: false, error: 'unknown-deck' }
    if (cardIds.has(parsed.card.id)) return { ok: false, error: 'duplicate-card' }
    cardIds.add(parsed.card.id)
    cards.push(parsed.card)
  }

  return { ok: true, decks, cards }
}

export interface MergePlan {
  /** Decks to append (new ids). */
  decks: Deck[]
  /** Cards to append (new ids, pointing at new or existing decks). */
  cards: Flashcard[]
  report: {
    decksAdded: number
    decksMerged: number
    cardsAdded: number
    cardsSkipped: number
  }
}

function cardKey(card: Flashcard): string {
  return card.kind === 'cloze'
    ? `cloze|${card.source.trim()}|${card.answer.trim()}`
    : `basic|${card.question.trim()}|${card.answer.trim()}`
}

/**
 * Plans how imported decks and cards join the current data:
 * - a deck whose name already exists merges into that deck,
 * - a card with the same question and answer in the target deck is skipped,
 * - everything added gets a fresh id; box and review time are kept.
 */
export function planImportMerge(
  data: AppData,
  imported: { decks: Deck[]; cards: Flashcard[] },
  createId: () => string,
  now: number,
): MergePlan {
  const existingByName = new Map(data.decks.map((deck) => [normalizeName(deck.name), deck.id]))
  const deckIdMap = new Map<string, string>()
  const newDecks: Deck[] = []
  let decksMerged = 0

  for (const deck of imported.decks) {
    const existingId = existingByName.get(normalizeName(deck.name))
    if (existingId) {
      deckIdMap.set(deck.id, existingId)
      decksMerged += 1
    } else {
      const id = createId()
      deckIdMap.set(deck.id, id)
      newDecks.push({ id, name: deck.name, createdAt: now })
    }
  }

  const seenKeys = new Map<string, Set<string>>()
  const existingNoteIds = new Map<string, string>()
  for (const card of data.cards) {
    const keys = seenKeys.get(card.deckId) ?? new Set<string>()
    keys.add(cardKey(card))
    seenKeys.set(card.deckId, keys)
    if (card.kind === 'cloze') existingNoteIds.set(`${card.deckId}|${card.source.trim()}`, card.noteId)
  }

  const noteIdMap = new Map<string, string>()
  const newCards: Flashcard[] = []
  let cardsSkipped = 0

  for (const card of imported.cards) {
    const deckId = deckIdMap.get(card.deckId)
    if (!deckId) continue
    const keys = seenKeys.get(deckId) ?? new Set<string>()
    const key = cardKey(card)
    if (keys.has(key)) {
      cardsSkipped += 1
      continue
    }
    keys.add(key)
    seenKeys.set(deckId, keys)

    if (card.kind === 'cloze') {
      // Cards of one note stay together; if the deck already has this note, join it.
      const noteKey = `${deckId}|${card.source.trim()}`
      let noteId = noteIdMap.get(card.noteId) ?? existingNoteIds.get(noteKey)
      if (!noteId) noteId = createId()
      noteIdMap.set(card.noteId, noteId)
      existingNoteIds.set(noteKey, noteId)
      newCards.push({ ...card, id: createId(), deckId, noteId })
    } else {
      newCards.push({ ...card, id: createId(), deckId })
    }
  }

  return {
    decks: newDecks,
    cards: newCards,
    report: {
      decksAdded: newDecks.length,
      decksMerged,
      cardsAdded: newCards.length,
      cardsSkipped,
    },
  }
}

/** Appends a merge plan. Ignores anything whose id is already taken. */
export function applyImport(data: AppData, decks: Deck[], cards: Flashcard[]): AppData {
  const deckIds = new Set(data.decks.map((deck) => deck.id))
  const cardIds = new Set(data.cards.map((card) => card.id))
  const addedDecks = decks.filter((deck) => !deckIds.has(deck.id))
  const allDeckIds = new Set([...deckIds, ...addedDecks.map((deck) => deck.id)])
  const addedCards = cards.filter((card) => !cardIds.has(card.id) && allDeckIds.has(card.deckId))
  if (addedDecks.length === 0 && addedCards.length === 0) return data
  return { ...data, decks: [...data.decks, ...addedDecks], cards: [...data.cards, ...addedCards] }
}
