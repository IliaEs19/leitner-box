import { describe, expect, it } from 'vitest'
import type { BasicCard } from '../types'
import { isWrittenAnswerCorrect, nextQuizQuestion, startQuiz, submitQuizAnswer, type QuizState } from './quiz'

function card(id: string, question: string, answer: string): BasicCard {
  return { id, kind: 'basic', deckId: 'd', question, answer, box: 4, nextReviewAt: 77, createdAt: 0 }
}

describe('isWrittenAnswerCorrect', () => {
  it('ignores surrounding spaces and English case', () => {
    expect(isWrittenAnswerCorrect('  Apple ', 'apple')).toBe(true)
    expect(isWrittenAnswerCorrect('تهران ', 'تهران')).toBe(true)
  })

  it('does not ignore inner differences', () => {
    expect(isWrittenAnswerCorrect('app le', 'apple')).toBe(false)
    expect(isWrittenAnswerCorrect('', 'apple')).toBe(false)
  })
})

describe('quiz flow', () => {
  const cards = [card('1', 'apple', 'سیب'), card('2', 'cat', 'گربه')]
  // random() = 0.99 keeps the original order in Fisher–Yates.
  const keepOrder = () => 0.99

  it('asks every card once and lists the mistakes at the end', () => {
    let state: QuizState | null = startQuiz(cards, keepOrder)
    if (!state) throw new Error('quiz expected')
    state = submitQuizAnswer(state, ' سیب ')
    // A second submit while showing feedback is ignored.
    state = submitQuizAnswer(state, 'something else')
    state = nextQuizQuestion(state)
    state = submitQuizAnswer(state, 'سگ')
    state = nextQuizQuestion(state)

    expect(state.phase).toBe('done')
    expect(state.results.map((r) => r.correct)).toEqual([true, false])
    expect(state.results.filter((r) => !r.correct)).toEqual([
      { cardId: '2', question: 'cat', answer: 'گربه', userAnswer: 'سگ', correct: false },
    ])
  })

  it('never changes the cards it was started from', () => {
    const before = structuredClone(cards)
    const state = startQuiz(cards)
    if (state) nextQuizQuestion(submitQuizAnswer(state, 'x'))
    expect(cards).toEqual(before)
  })

  it('does not start without cards', () => {
    expect(startQuiz([])).toBeNull()
  })
})
