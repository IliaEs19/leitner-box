import { describe, expect, it } from 'vitest'
import type { AppData, ClozeCard } from '../types'
import { applyClozeSave, maskCloze, parseCloze, planClozeSave } from './cloze'

function counter() {
  let n = 0
  return () => `id-${++n}`
}

function emptyData(): AppData {
  return { decks: [{ id: 'd', name: 'جغرافی', createdAt: 0 }], cards: [], settings: { testMode: false }, session: null }
}

function save(data: AppData, noteId: string | null, source: string, ids: () => string, now = 100) {
  const plan = planClozeSave(data, 'd', noteId, source, ids, now)
  if (!plan.ok) throw new Error(plan.error)
  return { plan, data: applyClozeSave(data, 'd', plan.noteId, plan.cards) }
}

const cloze = (data: AppData) => data.cards.filter((c): c is ClozeCard => c.kind === 'cloze')

describe('parseCloze', () => {
  it('finds each blank', () => {
    expect(parseCloze('پایتخت ایران [[تهران]] است')).toEqual({ ok: true, blanks: ['تهران'] })
    expect(parseCloze('[[آب]] در [[۱۰۰]] درجه می‌جوشد')).toEqual({ ok: true, blanks: ['آب', '۱۰۰'] })
  })

  it.each([
    ['متن بدون جای خالی', 'no-blank'],
    ['پایتخت [[تهران است', 'unclosed'],
    ['پایتخت تهران]] است', 'unopened'],
    ['[[ [[تو]] ]]', 'nested'],
    ['خالی [[  ]] است', 'empty-blank'],
    ['[[الف]] و [[الف]]', 'duplicate-blank'],
  ])('rejects %s', (text, error) => {
    expect(parseCloze(text)).toEqual({ ok: false, error })
  })
})

describe('maskCloze', () => {
  it('hides only the asked blank', () => {
    expect(maskCloze('[[آب]] در [[۱۰۰]] درجه', '۱۰۰')).toBe('آب در [ … ] درجه')
  })
})

describe('saving cloze notes', () => {
  it('creates one card per blank, all in box 1 and due now', () => {
    const { data } = save(emptyData(), null, '[[آب]] در [[۱۰۰]] درجه می‌جوشد', counter())
    expect(cloze(data).map((c) => [c.question, c.answer, c.box, c.nextReviewAt])).toEqual([
      ['[ … ] در ۱۰۰ درجه می‌جوشد', 'آب', 1, 100],
      ['آب در [ … ] درجه می‌جوشد', '۱۰۰', 1, 100],
    ])
  })

  it('on edit, adds new blanks, removes dropped ones and keeps the rest untouched', () => {
    const ids = counter()
    const first = save(emptyData(), null, '[[آب]] در [[۱۰۰]] درجه می‌جوشد', ids)
    // Pretend the "آب" card was reviewed: box 3, due later.
    const reviewed: AppData = {
      ...first.data,
      cards: first.data.cards.map((c) => (c.answer === 'آب' ? { ...c, box: 3, nextReviewAt: 9999 } : c)),
    }
    const second = save(reviewed, first.plan.noteId, '[[آب]] در سطح دریا در [[صد]] درجه می‌جوشد', ids, 500)

    expect(second.plan).toMatchObject({ added: 1, removed: 1, kept: 1 })
    const cards = cloze(second.data)
    expect(cards.map((c) => c.answer)).toEqual(['آب', 'صد'])
    expect(cards[0]).toMatchObject({ id: 'id-2', box: 3, nextReviewAt: 9999, question: '[ … ] در سطح دریا در صد درجه می‌جوشد' })
    expect(cards[1]).toMatchObject({ box: 1, nextReviewAt: 500 })
  })

  it('does not touch other notes', () => {
    const ids = counter()
    const a = save(emptyData(), null, 'پایتخت ایران [[تهران]] است', ids)
    const b = save(a.data, null, 'پایتخت فرانسه [[پاریس]] است', ids)
    const edited = save(b.data, a.plan.noteId, 'پایتخت ایران [[تهران]] است', ids)
    expect(edited.data.cards).toEqual(b.data.cards)
  })

  it('rejects invalid text without changing anything', () => {
    expect(planClozeSave(emptyData(), 'd', null, 'بدون جای خالی', counter(), 0)).toEqual({ ok: false, error: 'no-blank' })
  })
})
