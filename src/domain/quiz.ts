import type { Flashcard } from '../types'

/**
 * Written quiz: a practice run that is completely separate from the Leitner
 * schedule. It copies the question/answer text when it starts and never
 * touches the stored cards, so boxes and review times cannot change.
 */

export interface QuizItem {
  cardId: string
  question: string
  answer: string
}

export interface QuizResult extends QuizItem {
  userAnswer: string
  correct: boolean
}

export type QuizState =
  | { phase: 'answering'; items: QuizItem[]; index: number; results: QuizResult[] }
  | { phase: 'feedback'; items: QuizItem[]; index: number; results: QuizResult[] }
  | { phase: 'done'; items: QuizItem[]; results: QuizResult[] }

/** Leading/trailing spaces and English letter case do not matter. */
export function normalizeWrittenAnswer(text: string): string {
  return text.trim().toLocaleLowerCase()
}

export function isWrittenAnswerCorrect(input: string, expected: string): boolean {
  return normalizeWrittenAnswer(input) === normalizeWrittenAnswer(expected)
}

/** Fisher–Yates with an injectable random source so tests are deterministic. */
export function shuffle<T>(items: readonly T[], random: () => number = Math.random): T[] {
  const copy = [...items]
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1))
    const a = copy[i]
    const b = copy[j]
    if (a === undefined || b === undefined) continue
    copy[i] = b
    copy[j] = a
  }
  return copy
}

export function startQuiz(cards: readonly Flashcard[], random?: () => number): QuizState | null {
  if (cards.length === 0) return null
  const items = shuffle(
    cards.map((card) => ({ cardId: card.id, question: card.question, answer: card.answer })),
    random,
  )
  return { phase: 'answering', items, index: 0, results: [] }
}

export function currentQuizItem(state: QuizState): QuizItem | undefined {
  return state.phase === 'done' ? undefined : state.items[state.index]
}

/** Grades the current question. Does nothing unless a question is waiting for an answer. */
export function submitQuizAnswer(state: QuizState, userAnswer: string): QuizState {
  if (state.phase !== 'answering') return state
  const item = state.items[state.index]
  if (!item) return state
  const result: QuizResult = { ...item, userAnswer, correct: isWrittenAnswerCorrect(userAnswer, item.answer) }
  return { ...state, phase: 'feedback', results: [...state.results, result] }
}

export function nextQuizQuestion(state: QuizState): QuizState {
  if (state.phase !== 'feedback') return state
  const index = state.index + 1
  if (index >= state.items.length) return { phase: 'done', items: state.items, results: state.results }
  return { ...state, phase: 'answering', index }
}
