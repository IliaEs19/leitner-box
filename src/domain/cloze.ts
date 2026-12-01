import type { AppData, ClozeCard } from '../types'
import { deleteCards } from './decks'

export type ClozeError = 'no-blank' | 'unclosed' | 'unopened' | 'nested' | 'empty-blank' | 'duplicate-blank'

export type ClozeParseResult = { ok: true; blanks: string[] } | { ok: false; error: ClozeError }

export const CLOZE_PLACEHOLDER = '[ … ]'

/**
 * Reads the blanks of a text like «پایتخت ایران [[تهران]] است».
 * Each blank is identified by its (trimmed) text, so two blanks with the same
 * text, an empty blank, nesting and unmatched brackets are all rejected.
 */
export function parseCloze(text: string): ClozeParseResult {
  const blanks: string[] = []
  let index = 0
  while (index < text.length) {
    if (text.startsWith('[[', index)) {
      const close = text.indexOf(']]', index + 2)
      if (close === -1) return { ok: false, error: 'unclosed' }
      const inner = text.slice(index + 2, close)
      if (inner.includes('[[')) return { ok: false, error: 'nested' }
      const blank = inner.trim()
      if (blank.length === 0) return { ok: false, error: 'empty-blank' }
      if (blanks.includes(blank)) return { ok: false, error: 'duplicate-blank' }
      blanks.push(blank)
      index = close + 2
    } else if (text.startsWith(']]', index)) {
      return { ok: false, error: 'unopened' }
    } else {
      index += 1
    }
  }
  return blanks.length === 0 ? { ok: false, error: 'no-blank' } : { ok: true, blanks }
}

export type ClozePart = { kind: 'text'; text: string } | { kind: 'blank'; text: string }

/** Splits a valid cloze source into plain text and blanks, for rendering. */
export function splitCloze(source: string): ClozePart[] {
  const parts: ClozePart[] = []
  const pattern = /\[\[(.*?)\]\]/g
  let last = 0
  for (const match of source.matchAll(pattern)) {
    if (match.index > last) parts.push({ kind: 'text', text: source.slice(last, match.index) })
    parts.push({ kind: 'blank', text: (match[1] ?? '').trim() })
    last = match.index + match[0].length
  }
  if (last < source.length) parts.push({ kind: 'text', text: source.slice(last) })
  return parts
}

/** The question for one blank: that blank hidden, the other blanks shown as plain text. */
export function maskCloze(source: string, answer: string): string {
  return splitCloze(source)
    .map((part) => (part.kind === 'blank' && part.text === answer ? CLOZE_PLACEHOLDER : part.text))
    .join('')
}

export type ClozeSavePlan =
  | { ok: true; noteId: string; cards: ClozeCard[]; added: number; removed: number; kept: number }
  | { ok: false; error: ClozeError }

/**
 * Plans creating (noteId = null) or editing a cloze note. When editing, blanks
 * that still exist keep their card, box and review time; only new blanks get a
 * new card and only removed blanks lose theirs.
 */
export function planClozeSave(
  data: AppData,
  deckId: string,
  noteId: string | null,
  source: string,
  createId: () => string,
  now: number,
): ClozeSavePlan {
  const text = source.trim()
  const parsed = parseCloze(text)
  if (!parsed.ok) return parsed

  const existing = new Map<string, ClozeCard>()
  if (noteId) {
    for (const card of data.cards) {
      if (card.kind === 'cloze' && card.noteId === noteId) existing.set(card.answer, card)
    }
  }

  const id = noteId ?? createId()
  let added = 0
  const cards = parsed.blanks.map((blank): ClozeCard => {
    const previous = existing.get(blank)
    const question = maskCloze(text, blank)
    if (previous) return { ...previous, question, source: text }
    added += 1
    return {
      id: createId(),
      kind: 'cloze',
      deckId,
      noteId: id,
      source: text,
      question,
      answer: blank,
      box: 1,
      nextReviewAt: now,
      createdAt: now,
    }
  })

  const kept = cards.length - added
  return { ok: true, noteId: id, cards, added, removed: existing.size - kept, kept }
}

/** Applies a plan: removes cards of dropped blanks, updates kept ones, appends new ones. */
export function applyClozeSave(data: AppData, deckId: string, noteId: string, cards: ClozeCard[]): AppData {
  if (!data.decks.some((deck) => deck.id === deckId)) return data
  const nextIds = new Set(cards.map((card) => card.id))
  const removed = new Set(
    data.cards
      .filter((card) => card.kind === 'cloze' && card.noteId === noteId && !nextIds.has(card.id))
      .map((card) => card.id),
  )
  const pruned = deleteCards(data, removed)
  const byId = new Map(cards.map((card) => [card.id, card]))
  const updated = pruned.cards.map((card) => byId.get(card.id) ?? card)
  const existingIds = new Set(pruned.cards.map((card) => card.id))
  const appended = cards.filter((card) => !existingIds.has(card.id))
  return { ...pruned, cards: [...updated, ...appended] }
}
