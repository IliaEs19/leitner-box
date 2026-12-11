import type {
  AppData,
  Flashcard,
  ReviewResult,
  SessionSummary,
  StudyMode,
  StudySession,
} from '../types'
import { applyReview, getDueCards } from './leitner'

export const TIMED_CARD_MS = 15_000
export const TIMER_WARNING_MS = 5_000

/** Builds a session from the deck's due cards (oldest first), or null when nothing is due. */
export function createSession(
  cards: Flashcard[],
  deckId: string,
  mode: StudyMode,
  id: string,
  now: number,
): StudySession | null {
  const due = getDueCards(cards, deckId, now)
  if (due.length === 0) return null
  return { id, deckId, mode, queue: due.map((card) => card.id), answers: [], startedAt: now }
}

export function currentCardId(session: StudySession): string | undefined {
  return session.queue[session.answers.length]
}

export function isSessionComplete(session: StudySession): boolean {
  return session.answers.length >= session.queue.length
}

export interface ReviewOptions {
  now: number
  testMode: boolean
  timedOut?: boolean
}

export interface ReviewOutcome {
  card: Flashcard
  session: StudySession
}

/**
 * Records an answer for the session's current card. Returns null when `card`
 * is not the current card, which is what stops a second click (or a click
 * racing the timer) from being recorded twice.
 */
export function answerCurrent(
  session: StudySession,
  card: Flashcard,
  result: ReviewResult,
  { now, testMode, timedOut = false }: ReviewOptions,
): ReviewOutcome | null {
  if (currentCardId(session) !== card.id) return null
  const reviewed = applyReview(card, result, now, testMode)
  return {
    card: reviewed,
    session: {
      ...session,
      answers: [
        ...session.answers,
        { cardId: card.id, result, timedOut, fromBox: card.box, toBox: reviewed.box },
      ],
    },
  }
}

export interface SessionProgress {
  /** Cards in the session queue. */
  total: number
  answered: number
  /** 1-based number of the card on screen; equals `total` once every card is answered. */
  position: number
  correct: number
  wrong: number
  timedOut: number
}

/** Live counts shown during a session; the end-of-session summary builds on them. */
export function getSessionProgress(session: StudySession): SessionProgress {
  const total = session.queue.length
  const answered = session.answers.length
  const correct = session.answers.filter((answer) => answer.result === 'correct').length
  return {
    total,
    answered,
    position: Math.min(answered + 1, total),
    correct,
    wrong: answered - correct,
    timedOut: session.answers.filter((answer) => answer.timedOut).length,
  }
}

export function summarizeSession(session: StudySession, endedAt: number): SessionSummary {
  const { total, answered, correct, wrong, timedOut } = getSessionProgress(session)
  return {
    deckId: session.deckId,
    mode: session.mode,
    total,
    answered,
    correct,
    wrong,
    successRate: answered === 0 ? 0 : Math.round((correct / answered) * 100),
    durationMs: Math.max(0, endedAt - session.startedAt),
    boxChanged: session.answers.filter((answer) => answer.fromBox !== answer.toBox).length,
    timedOut,
    endedEarly: answered < total,
  }
}

/**
 * Writes a reviewed card and the new session state together. `expectedAnswered`
 * must match the stored session, otherwise the update is stale (double submit)
 * and is ignored. A completed session is closed right away.
 */
export function commitReview(
  data: AppData,
  outcome: ReviewOutcome,
  expectedAnswered: number,
): AppData {
  const current = data.session
  if (!current || current.id !== outcome.session.id) return data
  if (current.answers.length !== expectedAnswered) return data
  return {
    ...data,
    cards: data.cards.map((card) => (card.id === outcome.card.id ? outcome.card : card)),
    session: isSessionComplete(outcome.session) ? null : outcome.session,
  }
}
