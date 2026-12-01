/** Leitner box number. New cards always start in box 1. */
export type BoxNumber = 1 | 2 | 3 | 4 | 5

export type ReviewResult = 'correct' | 'wrong'

export interface Deck {
  id: string
  name: string
  createdAt: number
}

interface CardBase {
  id: string
  deckId: string
  question: string
  answer: string
  box: BoxNumber
  /** Epoch milliseconds. The card is due when `nextReviewAt <= now`. */
  nextReviewAt: number
  createdAt: number
}

export interface BasicCard extends CardBase {
  kind: 'basic'
}

/**
 * One card per blank of a cloze note. `question` is the source text with this
 * blank hidden, `answer` is the blank's text. All cards of one note share
 * `noteId` and `source`.
 */
export interface ClozeCard extends CardBase {
  kind: 'cloze'
  noteId: string
  source: string
}

export type Flashcard = BasicCard | ClozeCard

export type StudyMode = 'normal' | 'timed'

export interface SessionAnswer {
  cardId: string
  result: ReviewResult
  /** True when the answer was recorded because the timer ran out. */
  timedOut: boolean
  fromBox: BoxNumber
  toBox: BoxNumber
}

/** The single unfinished study session. Persisted so it survives a reload. */
export interface StudySession {
  id: string
  deckId: string
  mode: StudyMode
  /** Card ids fixed when the session starts, oldest due first. */
  queue: string[]
  /**
   * Answers in queue order. The current card is `queue[answers.length]`, so
   * there is no separate index that could drift out of sync.
   */
  answers: SessionAnswer[]
  startedAt: number
}

export interface SessionSummary {
  deckId: string
  mode: StudyMode
  total: number
  answered: number
  correct: number
  wrong: number
  /** 0–100, based on answered cards. */
  successRate: number
  durationMs: number
  boxChanged: number
  timedOut: number
  endedEarly: boolean
}

export interface Settings {
  /** When on, review intervals are counted in minutes instead of days. */
  testMode: boolean
}

export interface AppData {
  decks: Deck[]
  cards: Flashcard[]
  settings: Settings
  session: StudySession | null
}

export type DueFilter = 'all' | 'due' | 'notDue'
