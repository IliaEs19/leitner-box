import type { AppData, Settings } from '../types'
import {
  addBasicCard,
  addDeck,
  deleteCards,
  deleteDeck,
  renameDeck,
  updateBasicCard,
} from './decks'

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
  | { type: 'settings/update'; settings: Partial<Settings> }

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
    case 'settings/update':
      return { ...state, settings: { ...state.settings, ...action.settings } }
  }
}
