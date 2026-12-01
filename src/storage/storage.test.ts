import { describe, expect, it } from 'vitest'
import type { AppData } from '../types'
import { emptyAppData, loadAppData, saveAppData, STORAGE_KEYS } from './storage'

function fakeStorage(items: Record<string, string> = {}) {
  const map = new Map(Object.entries(items))
  return {
    map,
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => {
      map.set(key, value)
    },
    removeItem: (key: string) => {
      map.delete(key)
    },
  }
}

const NOW = 50_000
const deck = { id: 'd1', name: 'زبان', createdAt: 1 }
const card = {
  id: 'c1',
  kind: 'basic',
  deckId: 'd1',
  question: 'apple',
  answer: 'سیب',
  box: 2,
  nextReviewAt: 10,
  createdAt: 1,
}

describe('loadAppData', () => {
  it('starts empty without issues when nothing is stored', () => {
    expect(loadAppData(fakeStorage(), NOW)).toEqual({ data: emptyAppData(), issues: [] })
  })

  it('keeps valid decks when the cards value is broken JSON', () => {
    const storage = fakeStorage({
      [STORAGE_KEYS.decks]: JSON.stringify([deck]),
      [STORAGE_KEYS.cards]: '[{"id": "c1", "question": ',
    })
    const { data, issues } = loadAppData(storage, NOW)
    expect(data.decks).toEqual([deck])
    expect(data.cards).toEqual([])
    expect(issues).toContain('cards-invalid')
  })

  it('repairs a card without a box to box 1, due now', () => {
    const { box: _box, ...withoutBox } = card
    const storage = fakeStorage({
      [STORAGE_KEYS.decks]: JSON.stringify([deck]),
      [STORAGE_KEYS.cards]: JSON.stringify([withoutBox]),
    })
    const { data, issues } = loadAppData(storage, NOW)
    expect(data.cards[0]?.box).toBe(1)
    expect(issues).toContain('cards-repaired')
  })

  it('repairs a card whose box is out of range', () => {
    const storage = fakeStorage({
      [STORAGE_KEYS.decks]: JSON.stringify([deck]),
      [STORAGE_KEYS.cards]: JSON.stringify([{ ...card, box: 9 }]),
    })
    expect(loadAppData(storage, NOW).data.cards[0]?.box).toBe(1)
  })

  it('drops cards with empty text or that are not objects', () => {
    const storage = fakeStorage({
      [STORAGE_KEYS.decks]: JSON.stringify([deck]),
      [STORAGE_KEYS.cards]: JSON.stringify([{ ...card, question: '  ' }, 42]),
    })
    const { data, issues } = loadAppData(storage, NOW)
    expect(data.cards).toEqual([])
    expect(issues).toContain('cards-dropped')
  })

  it('keeps valid cards whose deck is missing in a recovery deck', () => {
    const storage = fakeStorage({
      [STORAGE_KEYS.decks]: '[{"id": "d1", "na',
      [STORAGE_KEYS.cards]: JSON.stringify([card]),
    })
    const { data, issues } = loadAppData(storage, NOW)
    expect(data.decks).toHaveLength(1)
    expect(data.decks[0]?.name).toBe('کارت‌های بازیابی‌شده')
    expect(data.cards[0]).toMatchObject({ id: 'c1', deckId: data.decks[0]?.id, box: 2 })
    expect(issues).toEqual(expect.arrayContaining(['decks-invalid', 'cards-recovered']))
  })

  it('ignores a session that points to a missing deck', () => {
    const storage = fakeStorage({
      [STORAGE_KEYS.decks]: JSON.stringify([deck]),
      [STORAGE_KEYS.cards]: JSON.stringify([card]),
      [STORAGE_KEYS.session]: JSON.stringify({
        id: 's1', deckId: 'other', mode: 'normal', queue: ['c1'], answers: [], startedAt: 1,
      }),
    })
    const { data, issues } = loadAppData(storage, NOW)
    expect(data.session).toBeNull()
    expect(issues).toContain('session-invalid')
  })

  it('survives non-array and non-object values', () => {
    const storage = fakeStorage({
      [STORAGE_KEYS.decks]: '"hello"',
      [STORAGE_KEYS.cards]: 'null',
      [STORAGE_KEYS.settings]: '{oops',
      [STORAGE_KEYS.session]: '123',
    })
    const { data } = loadAppData(storage, NOW)
    expect(data).toEqual(emptyAppData())
  })
})

describe('saveAppData', () => {
  it('round-trips through loadAppData', () => {
    const storage = fakeStorage()
    const data: AppData = {
      ...emptyAppData(),
      decks: [deck],
      cards: [{ ...card, kind: 'basic', box: 2 }],
      settings: { testMode: true },
    }
    expect(saveAppData(storage, data)).toBe(true)
    expect(loadAppData(storage, NOW).data).toEqual(data)
  })
})
