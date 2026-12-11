import { describe, expect, it } from 'vitest'
import type { AppData, BasicCard } from '../types'
import { DAY_MS } from './leitner'
import {
  answerCurrent,
  commitReview,
  createSession,
  currentCardId,
  getSessionProgress,
  summarizeSession,
} from './session'

function card(id: string, overrides: Partial<BasicCard> = {}): BasicCard {
  return {
    id,
    kind: 'basic',
    deckId: 'd1',
    question: `q-${id}`,
    answer: `a-${id}`,
    box: 1,
    nextReviewAt: 0,
    createdAt: 0,
    ...overrides,
  }
}

const NOW = 10 * DAY_MS

function must<T>(value: T | null | undefined): T {
  if (value === null || value === undefined) throw new Error('expected a value')
  return value
}

function setup(): AppData {
  const cards = [
    card('newer', { nextReviewAt: NOW - 100 }),
    card('future', { nextReviewAt: NOW + DAY_MS }),
    card('older', { nextReviewAt: NOW - 500, box: 3 }),
    card('other', { deckId: 'd2' }),
  ]
  return {
    decks: [{ id: 'd1', name: 'A', createdAt: 0 }],
    cards,
    settings: { testMode: false },
    session: createSession(cards, 'd1', 'normal', 's1', NOW),
  }
}

describe('createSession', () => {
  it('queues only due cards of the deck, oldest first', () => {
    expect(setup().session?.queue).toEqual(['older', 'newer'])
  })

  it('does not start without due cards', () => {
    expect(createSession([card('x', { nextReviewAt: NOW + 1 })], 'd1', 'normal', 's', NOW)).toBeNull()
  })
})

describe('answering', () => {
  it('moves the card, records the answer and advances to the next card', () => {
    const data = setup()
    const session = must(data.session)
    const older = must(data.cards.find((c) => c.id === 'older'))
    const outcome = must(answerCurrent(session, older, 'correct', { now: NOW, testMode: false }))
    expect(outcome.card).toMatchObject({ box: 4, nextReviewAt: NOW + 8 * DAY_MS })
    expect(outcome.session.answers).toEqual([
      { cardId: 'older', result: 'correct', timedOut: false, fromBox: 3, toBox: 4 },
    ])
    expect(currentCardId(outcome.session)).toBe('newer')
  })

  it('refuses to answer a card that is not the current one', () => {
    const data = setup()
    const newer = must(data.cards.find((c) => c.id === 'newer'))
    expect(answerCurrent(must(data.session), newer, 'correct', { now: NOW, testMode: false })).toBeNull()
  })

  it('ignores a second commit computed from the same (stale) session', () => {
    const data = setup()
    const session = must(data.session)
    const older = must(data.cards.find((c) => c.id === 'older'))
    const first = must(answerCurrent(session, older, 'wrong', { now: NOW, testMode: false }))
    const second = must(answerCurrent(session, older, 'correct', { now: NOW, testMode: false }))
    const afterFirst = commitReview(data, first, 0)
    const afterSecond = commitReview(afterFirst, second, 0)
    expect(afterSecond).toBe(afterFirst)
    expect(afterSecond.session?.answers).toHaveLength(1)
    expect(afterSecond.cards.find((c) => c.id === 'older')?.box).toBe(1)
  })

  it('closes the session after the last answer', () => {
    let data = setup()
    for (const id of ['older', 'newer']) {
      const session = must(data.session)
      const current = must(data.cards.find((c) => c.id === id))
      const outcome = must(answerCurrent(session, current, 'correct', { now: NOW, testMode: false }))
      data = commitReview(data, outcome, session.answers.length)
    }
    expect(data.session).toBeNull()
  })

  it('leaves unanswered cards untouched when the session ends early', () => {
    const data = setup()
    const session = must(data.session)
    const older = must(data.cards.find((c) => c.id === 'older'))
    const after = commitReview(data, must(answerCurrent(session, older, 'correct', { now: NOW, testMode: false })), 0)
    expect(after.cards.find((c) => c.id === 'newer')).toEqual(data.cards.find((c) => c.id === 'newer'))
  })
})

describe('getSessionProgress', () => {
  it('starts at card 1 with no correct or wrong answers', () => {
    const session = must(setup().session)
    expect(getSessionProgress(session)).toEqual({
      total: 2,
      answered: 0,
      position: 1,
      correct: 0,
      wrong: 0,
      timedOut: 0,
    })
  })

  it('updates the card number and correct/wrong counts after each answer', () => {
    const data = setup()
    const first = must(data.session)
    const older = must(data.cards.find((c) => c.id === 'older'))
    const afterFirst = must(answerCurrent(first, older, 'correct', { now: NOW, testMode: false })).session
    expect(getSessionProgress(afterFirst)).toMatchObject({ answered: 1, position: 2, correct: 1, wrong: 0 })

    const newer = must(data.cards.find((c) => c.id === 'newer'))
    const afterSecond = must(
      answerCurrent(afterFirst, newer, 'wrong', { now: NOW, testMode: false, timedOut: true }),
    ).session
    // The last card stays the shown position instead of reading "3 of 2".
    expect(getSessionProgress(afterSecond)).toEqual({
      total: 2,
      answered: 2,
      position: 2,
      correct: 1,
      wrong: 1,
      timedOut: 1,
    })
  })
})

describe('summarizeSession', () => {
  it('counts results, success rate, box changes and timeouts', () => {
    const summary = summarizeSession(
      {
        id: 's',
        deckId: 'd1',
        mode: 'timed',
        queue: ['a', 'b', 'c', 'd'],
        answers: [
          { cardId: 'a', result: 'correct', timedOut: false, fromBox: 1, toBox: 2 },
          { cardId: 'b', result: 'correct', timedOut: false, fromBox: 5, toBox: 5 },
          { cardId: 'c', result: 'wrong', timedOut: true, fromBox: 2, toBox: 1 },
        ],
        startedAt: 1000,
      },
      61_000,
    )
    expect(summary).toMatchObject({
      total: 4,
      answered: 3,
      correct: 2,
      wrong: 1,
      successRate: 67,
      durationMs: 60_000,
      boxChanged: 2,
      timedOut: 1,
      endedEarly: true,
    })
  })
})
