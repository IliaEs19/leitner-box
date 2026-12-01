import type { AppData, ClozeCard, Deck, Flashcard, Settings, StudyMode } from '../types'
import { applyClozeSave } from './cloze'
import {
  addBasicCard,
  addDeck,
  deleteCards,
  deleteDeck,
  renameDeck,
  updateBasicCard,
} from './decks'
import { commitReview, createSession, type ReviewOutcome } from './session'
import { applyImport } from './transfer'

/**
 * Every change to app data goes through this reducer. Ids and the current time
 * come in with the action so the reducer itself stays pure and testable.
 */
export type AppAction =
  | { type: 'deck/add'; id: string; name: string; now: number }
  | { type: 'deck/rename'; id: string; name: string }
  | { type: 'deck/delete'; id: string }
  | { type: 'card/add'; id: string; deckId: string; question: string; answer: string; now: number }
  | { type: 'card/update'; id: string; question: string; answer: string }
  | { type: 'card/delete'; ids: string[] }
  /** Creates or edits a cloze note with the cards planned by planClozeSave. */
  | { type: 'cloze/save'; deckId: string; noteId: string; cards: ClozeCard[] }
  | { type: 'settings/update'; settings: Partial<Settings> }
  /** Starts a session, replacing any unfinished one (the UI asks first). */
  | { type: 'session/start'; id: string; deckId: string; mode: StudyMode; now: number }
  /** Saves an answer, or an undo/redo snapshot, if the session has not moved on meanwhile. */
  | { type: 'session/commit'; outcome: ReviewOutcome; expectedAnswered: number }
  | { type: 'session/end' }
  /** Appends decks and cards prepared by planImportMerge. */
  | { type: 'data/import'; decks: Deck[]; cards: Flashcard[] }

export function appReducer(state: AppData, action: AppAction): AppData {
  switch (action.type) {
    case 'deck/add':
      return addDeck(state, action.id, action.name, action.now)
    case 'deck/rename':
      return renameDeck(state, action.id, action.name)
    case 'deck/delete':
      return deleteDeck(state, action.id)
    case 'card/add':
      return addBasicCard(state, action.id, action.deckId, action.question, action.answer, action.now)
    case 'card/update':
      return updateBasicCard(state, action.id, action.question, action.answer)
    case 'card/delete':
      return deleteCards(state, new Set(action.ids))
    case 'cloze/save':
      return applyClozeSave(state, action.deckId, action.noteId, action.cards)
    case 'settings/update':
      return { ...state, settings: { ...state.settings, ...action.settings } }
    case 'session/start': {
      const session = createSession(state.cards, action.deckId, action.mode, action.id, action.now)
      return session ? { ...state, session } : state
    }
    case 'session/commit':
      return commitReview(state, action.outcome, action.expectedAnswered)
    case 'session/end':
      return state.session ? { ...state, session: null } : state
    case 'data/import':
      return applyImport(state, action.decks, action.cards)
  }
}
