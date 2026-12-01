import type { AppData, Deck, Flashcard } from '../types'
import {
  DEFAULT_SETTINGS,
  parseCard,
  parseDeck,
  parseSession,
  parseSettings,
  safeJsonParse,
} from '../domain/validation'

export const STORAGE_KEYS = {
  decks: 'leitner.decks',
  cards: 'leitner.cards',
  settings: 'leitner.settings',
  session: 'leitner.session',
}

export type StorageIssue =
  | 'decks-invalid'
  | 'cards-invalid'
  | 'cards-repaired'
  | 'cards-dropped'
  | 'cards-recovered'
  | 'settings-invalid'
  | 'session-invalid'
  | 'storage-unavailable'

export interface LoadResult {
  data: AppData
  issues: StorageIssue[]
}

type ReadableStorage = Pick<Storage, 'getItem'>
type WritableStorage = Pick<Storage, 'setItem' | 'removeItem'>

export function emptyAppData(): AppData {
  return { decks: [], cards: [], settings: { ...DEFAULT_SETTINGS }, session: null }
}

/**
 * Reads everything from storage. Each key is validated on its own so one
 * broken value (e.g. half-written JSON typed in the console) does not wipe the rest.
 */
export function loadAppData(storage: ReadableStorage, now: number): LoadResult {
  const issues: StorageIssue[] = []

  const rawDecks = storage.getItem(STORAGE_KEYS.decks)
  const decksValue = safeJsonParse(rawDecks)
  const decks: Deck[] = []
  if (rawDecks !== null && !Array.isArray(decksValue)) issues.push('decks-invalid')
  if (Array.isArray(decksValue)) {
    const seen = new Set<string>()
    for (const item of decksValue) {
      const deck = parseDeck(item)
      if (!deck || seen.has(deck.id)) {
        issues.push('decks-invalid')
        continue
      }
      seen.add(deck.id)
      decks.push(deck)
    }
  }
  const deckIds = new Set(decks.map((deck) => deck.id))

  const rawCards = storage.getItem(STORAGE_KEYS.cards)
  const cardsValue = safeJsonParse(rawCards)
  const cards: Flashcard[] = []
  if (rawCards !== null && !Array.isArray(cardsValue)) issues.push('cards-invalid')
  if (Array.isArray(cardsValue)) {
    const seen = new Set<string>()
    let recoveryDeck: Deck | null = null
    for (const item of cardsValue) {
      const parsed = parseCard(item, 'repair', now)
      if (!parsed || seen.has(parsed.card.id)) {
        issues.push('cards-dropped')
        continue
      }
      let card = parsed.card
      if (!deckIds.has(card.deckId)) {
        // The deck list is damaged but the card itself is fine: keep it in a recovery deck
        // instead of silently losing it on the next save.
        recoveryDeck ??= createRecoveryDeck(decks, now)
        card = { ...card, deckId: recoveryDeck.id }
        issues.push('cards-recovered')
      }
      if (parsed.repaired) issues.push('cards-repaired')
      seen.add(card.id)
      cards.push(card)
    }
    if (recoveryDeck) {
      decks.push(recoveryDeck)
      deckIds.add(recoveryDeck.id)
    }
  }
  const cardIds = new Set(cards.map((card) => card.id))

  const rawSettings = storage.getItem(STORAGE_KEYS.settings)
  const settingsValue = safeJsonParse(rawSettings)
  if (rawSettings !== null && settingsValue === undefined) issues.push('settings-invalid')
  const settings = parseSettings(settingsValue)

  const rawSession = storage.getItem(STORAGE_KEYS.session)
  const sessionValue = safeJsonParse(rawSession)
  const session = sessionValue === null || sessionValue === undefined
    ? null
    : parseSession(sessionValue, deckIds, cardIds)
  if (rawSession !== null && sessionValue !== null && session === null) issues.push('session-invalid')

  return { data: { decks, cards, settings, session }, issues: [...new Set(issues)] }
}

function createRecoveryDeck(decks: Deck[], now: number): Deck {
  const taken = new Set(decks.map((deck) => deck.name))
  let name = 'کارت‌های بازیابی‌شده'
  for (let n = 2; taken.has(name); n += 1) name = `کارت‌های بازیابی‌شده ${n}`
  return { id: `recovered-${now}`, name, createdAt: now }
}

/** Writes all app data. Returns false when the browser refuses (quota, private mode). */
export function saveAppData(storage: WritableStorage, data: AppData): boolean {
  try {
    storage.setItem(STORAGE_KEYS.decks, JSON.stringify(data.decks))
    storage.setItem(STORAGE_KEYS.cards, JSON.stringify(data.cards))
    storage.setItem(STORAGE_KEYS.settings, JSON.stringify(data.settings))
    if (data.session) {
      storage.setItem(STORAGE_KEYS.session, JSON.stringify(data.session))
    } else {
      storage.removeItem(STORAGE_KEYS.session)
    }
    return true
  } catch {
    return false
  }
}
