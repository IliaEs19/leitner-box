import { describe, expect, it } from 'vitest'
import type { AppData, BasicCard } from '../types'
import { emptyHistory, record, redo, undo, type History } from './history'
import { answerCurrent, commitReview, createSession, type ReviewOutcome } from './session'

describe('history stacks', () => {
  it('undo then redo walks back and forward', () => {
    let history: History<number> = emptyHistory()
    history = record(history, { before: 0, after: 1 })
    history = record(history, { before: 1, after: 2 })

    const u1 = undo(history)
    expect(u1?.restore).toBe(1)
    const u2 = undo(u1?.history ?? history)
    expect(u2?.restore).toBe(0)
    expect(undo(u2?.history ?? history)).toBeNull()

    const r1 = redo(u2?.history ?? history)
    expect(r1?.restore).toBe(1)
  })

  it('a new action after undo clears redo', () => {
    let history: History<number> = emptyHistory()
    history = record(history, { before: 0, after: 1 })
    history = undo(history)?.history ?? history
    expect(history.future).toHaveLength(1)
    history = record(history, { before: 0, after: 5 })
    expect(redo(history)).toBeNull()
  })
})

describe('undo/redo of a study answer', () => {
  const card: BasicCard = {
    id: 'c1', kind: 'basic', deckId: 'd', question: 'q', answer: 'a', box: 2, nextReviewAt: 0, createdAt: 0,
  }
  const second: BasicCard = { ...card, id: 'c2' }

  it('restores the card and the session stats exactly', () => {
    const session = createSession([card, second], 'd', 'normal', 's', 100)
    if (!session) throw new Error('session expected')
    const start: AppData = { decks: [], cards: [card, second], settings: { testMode: false }, session }

    const outcome = answerCurrent(session, card, 'wrong', { now: 100, testMode: false })
    if (!outcome) throw new Error('outcome expected')
    const answered = commitReview(start, outcome, 0)
    let history: History<ReviewOutcome> = record(emptyHistory(), { before: { card, session }, after: outcome })

    const undone = undo(history)
    if (!undone) throw new Error('undo expected')
    history = undone.history
    const restored = commitReview(answered, undone.restore, 1)
    expect(restored).toEqual(start)

    const redone = redo(history)
    if (!redone) throw new Error('redo expected')
    expect(commitReview(restored, redone.restore, 0)).toEqual(answered)
  })
})
