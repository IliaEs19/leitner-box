import type {
  BoxNumber,
  Deck,
  Flashcard,
  ReviewResult,
  SessionAnswer,
  Settings,
  StudyMode,
  StudySession,
} from '../types'
import { parseCloze } from './cloze'
import { isBoxNumber } from './leitner'

/**
 * Runtime guards for data we did not create in this render: LocalStorage and
 * imported JSON. Nothing here trusts `JSON.parse`; every field is checked.
 */

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}

export function safeJsonParse(text: string | null): unknown {
  if (text === null) return undefined
  try {
    const parsed: unknown = JSON.parse(text)
    return parsed
  } catch {
    return undefined
  }
}

export const DEFAULT_SETTINGS: Settings = { testMode: false }

export function parseDeck(value: unknown): Deck | null {
  if (!isRecord(value)) return null
  const { id, name, createdAt } = value
  if (!isNonEmptyString(id) || !isNonEmptyString(name)) return null
  return { id, name: name.trim(), createdAt: isFiniteNumber(createdAt) ? createdAt : 0 }
}

/**
 * strict: used for imported files, any missing or out-of-range field rejects the card.
 * repair: used for LocalStorage, a missing/invalid box or review time is reset
 * (box 1, due now) instead of throwing the card away.
 */
export type CardParseMode = 'strict' | 'repair'

export interface ParsedCard {
  card: Flashcard
  repaired: boolean
}

export function parseCard(value: unknown, mode: CardParseMode, now: number): ParsedCard | null {
  if (!isRecord(value)) return null
  const { id, deckId, question, answer, createdAt } = value
  if (!isNonEmptyString(id) || !isNonEmptyString(deckId)) return null
  if (!isNonEmptyString(question) || !isNonEmptyString(answer)) return null

  let repaired = false

  let box: BoxNumber
  if (isBoxNumber(value.box)) {
    box = value.box
  } else if (mode === 'repair') {
    box = 1
    repaired = true
  } else {
    return null
  }

  let nextReviewAt: number
  if (isFiniteNumber(value.nextReviewAt)) {
    nextReviewAt = value.nextReviewAt
  } else if (mode === 'repair') {
    nextReviewAt = now
    repaired = true
  } else {
    return null
  }

  const base = {
    id,
    deckId,
    question,
    answer,
    box,
    nextReviewAt,
    createdAt: isFiniteNumber(createdAt) ? createdAt : now,
  }

  const kind = value.kind
  if (kind === 'cloze') {
    const { noteId, source } = value
    if (!isNonEmptyString(noteId) || !isNonEmptyString(source)) return null
    // The answer must be one of the blanks of its source text.
    const blanks = parseCloze(source)
    if (!blanks.ok || !blanks.blanks.includes(answer.trim())) return null
    return { card: { ...base, kind: 'cloze', noteId, source }, repaired }
  }
  if (kind === 'basic' || (kind === undefined && mode === 'repair')) {
    return { card: { ...base, kind: 'basic' }, repaired: repaired || kind === undefined }
  }
  return null
}

export function parseSettings(value: unknown): Settings {
  if (!isRecord(value)) return { ...DEFAULT_SETTINGS }
  return {
    testMode: typeof value.testMode === 'boolean' ? value.testMode : DEFAULT_SETTINGS.testMode,
  }
}

function isStudyMode(value: unknown): value is StudyMode {
  return value === 'normal' || value === 'timed'
}

function isReviewResult(value: unknown): value is ReviewResult {
  return value === 'correct' || value === 'wrong'
}

function parseAnswer(value: unknown): SessionAnswer | null {
  if (!isRecord(value)) return null
  const { cardId, result, timedOut, fromBox, toBox } = value
  if (!isNonEmptyString(cardId) || !isReviewResult(result)) return null
  if (!isBoxNumber(fromBox) || !isBoxNumber(toBox)) return null
  return { cardId, result, timedOut: timedOut === true, fromBox, toBox }
}

/**
 * A session is only kept when it fully matches the current decks and cards.
 * Unanswered ids whose card no longer exists are dropped from the queue.
 */
export function parseSession(
  value: unknown,
  deckIds: ReadonlySet<string>,
  cardIds: ReadonlySet<string>,
): StudySession | null {
  if (!isRecord(value)) return null
  const { id, deckId, mode, queue, answers, startedAt } = value
  if (!isNonEmptyString(id) || !isNonEmptyString(deckId) || !deckIds.has(deckId)) return null
  if (!isStudyMode(mode) || !isFiniteNumber(startedAt)) return null
  if (!Array.isArray(queue) || !Array.isArray(answers)) return null

  const queueIds: string[] = []
  for (const item of queue) {
    if (!isNonEmptyString(item)) return null
    queueIds.push(item)
  }
  if (new Set(queueIds).size !== queueIds.length) return null
  if (answers.length > queueIds.length) return null

  const parsedAnswers: SessionAnswer[] = []
  for (const [index, item] of answers.entries()) {
    const answer = parseAnswer(item)
    if (!answer || answer.cardId !== queueIds[index]) return null
    parsedAnswers.push(answer)
  }

  const answeredIds = queueIds.slice(0, parsedAnswers.length)
  const remaining = queueIds.slice(parsedAnswers.length).filter((cardId) => cardIds.has(cardId))
  // Nothing left to answer: there is no unfinished session to resume.
  if (remaining.length === 0) return null
  return { id, deckId, mode, queue: [...answeredIds, ...remaining], answers: parsedAnswers, startedAt }
}
