import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { BoxBadge } from '../components/BoxBadge'
import { CardForm } from '../components/CardForm'
import { ClozeForm } from '../components/ClozeForm'
import { ClozeText } from '../components/ClozeText'
import { ConfirmDialog } from '../components/Dialog'
import { EmptyState } from '../components/EmptyState'
import { Notice } from '../components/Notice'
import { StartStudy } from '../components/StartStudy'
import { planClozeSave } from '../domain/cloze'
import { getDeckStats } from '../domain/decks'
import { createId } from '../domain/id'
import { isDue } from '../domain/leitner'
import { useAppStore } from '../state/storeContext'
import type { BasicCard, ClozeCard, Flashcard } from '../types'
import { formatNumber, formatRelative } from '../utils/format'

type NewCardKind = 'basic' | 'cloze'
const CARD_KINDS: NewCardKind[] = ['basic', 'cloze']

/** What the delete dialog is about to remove: one basic card or a whole cloze note. */
type PendingDelete = { label: string; ids: string[] }

interface ClozeNote {
  noteId: string
  source: string
  cards: ClozeCard[]
}

function groupNotes(cards: Flashcard[]): { basic: BasicCard[]; notes: ClozeNote[] } {
  const basic: BasicCard[] = []
  const notes = new Map<string, ClozeNote>()
  for (const card of cards) {
    if (card.kind === 'basic') {
      basic.push(card)
      continue
    }
    const note = notes.get(card.noteId)
    if (note) note.cards.push(card)
    else notes.set(card.noteId, { noteId: card.noteId, source: card.source, cards: [card] })
  }
  return { basic, notes: [...notes.values()] }
}

export default function DeckPage() {
  const { deckId } = useParams()
  const { data, now, dispatch } = useAppStore()
  const [newKind, setNewKind] = useState<NewCardKind>('basic')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [pendingDelete, setPendingDelete] = useState<PendingDelete | null>(null)
  const [clozeMessage, setClozeMessage] = useState<string | null>(null)

  const deck = data.decks.find((item) => item.id === deckId)
  if (!deck) {
    return (
      <EmptyState
        title="این مجموعه پیدا نشد"
        action={
          <Link to="/" className="button button--primary">
            بازگشت به مجموعه‌ها
          </Link>
        }
      >
        ممکن است حذف شده باشد.
      </EmptyState>
    )
  }

  const deckCards = data.cards.filter((card) => card.deckId === deck.id)
  const { basic, notes } = groupNotes(deckCards)
  const stats = getDeckStats(data.cards, deck.id, now)

  function saveCloze(noteId: string | null, text: string, savedAt: number) {
    if (!deck) return
    const plan = planClozeSave(data, deck.id, noteId, text, createId, savedAt)
    if (!plan.ok) return
    dispatch({ type: 'cloze/save', deckId: deck.id, noteId: plan.noteId, cards: plan.cards })
    setClozeMessage(
      noteId
        ? `ویرایش ذخیره شد: ${formatNumber(plan.added)} کارت جدید، ${formatNumber(plan.removed)} کارت حذف‌شده و ${formatNumber(plan.kept)} کارت بدون تغییر در جعبه و زمان مرور.`
        : `${formatNumber(plan.added)} کارت جای خالی ساخته شد.`,
    )
    setEditingId(null)
  }

  return (
    <div className="page">
      <Link to="/" className="back-link">
        → همه مجموعه‌ها
      </Link>
      <div className="page__heading">
        <div>
          <h1 className="page__title">{deck.name}</h1>
          <p className="muted">
            {formatNumber(stats.total)} کارت، {formatNumber(stats.due)} کارت آماده مرور
          </p>
        </div>
        <div className="page__heading-actions">
          <StartStudy deckId={deck.id} />
          {stats.total > 0 && (
            <Link to={`/quiz/${deck.id}`} className="button button--ghost">
              آزمون نوشتاری
            </Link>
          )}
        </div>
      </div>

      <section className="panel">
        <div className="panel__header">
          <h2 className="panel__title">کارت جدید</h2>
          <div className="segmented" role="radiogroup" aria-label="نوع کارت">
            {CARD_KINDS.map((kind) => (
              <button
                key={kind}
                type="button"
                role="radio"
                aria-checked={newKind === kind}
                className={newKind === kind ? 'segmented__item segmented__item--active' : 'segmented__item'}
                onClick={() => setNewKind(kind)}
              >
                {kind === 'basic' ? 'سوال و پاسخ' : 'جای خالی'}
              </button>
            ))}
          </div>
        </div>
        {newKind === 'basic' ? (
          <CardForm
            submitLabel="افزودن کارت"
            resetOnSubmit
            onSubmit={(question, answer) =>
              dispatch({ type: 'card/add', id: createId(), deckId: deck.id, question, answer, now: Date.now() })
            }
          />
        ) : (
          <ClozeForm submitLabel="ساختن کارت‌ها" resetOnSubmit onSubmit={(text) => saveCloze(null, text, Date.now())} />
        )}
      </section>

      {clozeMessage && (
        <Notice tone="success" onDismiss={() => setClozeMessage(null)}>
          {clozeMessage}
        </Notice>
      )}

      <section>
        <h2 className="section-title">کارت‌ها</h2>
        {deckCards.length === 0 ? (
          <EmptyState title="این مجموعه هنوز کارتی ندارد">با فرم بالا اولین کارت را اضافه کنید.</EmptyState>
        ) : (
          <ul className="card-list">
            {basic.map((card) =>
              editingId === card.id ? (
                <li key={card.id} className="card-row">
                  <CardForm
                    initialQuestion={card.question}
                    initialAnswer={card.answer}
                    submitLabel="ذخیره"
                    onSubmit={(question, answer) => {
                      dispatch({ type: 'card/update', id: card.id, question, answer })
                      setEditingId(null)
                    }}
                    onCancel={() => setEditingId(null)}
                  />
                </li>
              ) : (
                <li key={card.id} className="card-row">
                  <div className="card-row__text">
                    <p className="card-row__question">{card.question}</p>
                    <p className="card-row__answer">{card.answer}</p>
                  </div>
                  <ReviewState card={card} now={now} />
                  <div className="card-row__actions">
                    <button type="button" className="button button--ghost button--small" onClick={() => setEditingId(card.id)}>
                      ویرایش
                    </button>
                    <button
                      type="button"
                      className="button button--ghost button--small text-danger"
                      onClick={() => setPendingDelete({ label: `کارت «${card.question}»`, ids: [card.id] })}
                    >
                      حذف
                    </button>
                  </div>
                </li>
              ),
            )}

            {notes.map((note) => (
              <li key={note.noteId} className="note-row">
                {editingId === note.noteId ? (
                  <ClozeForm
                    initialText={note.source}
                    submitLabel="ذخیره متن"
                    onSubmit={(text) => saveCloze(note.noteId, text, Date.now())}
                    onCancel={() => setEditingId(null)}
                  />
                ) : (
                  <>
                    <div className="note-row__header">
                      <span className="tag">جای خالی</span>
                      <p className="note-row__source">
                        <ClozeText source={note.source} />
                      </p>
                      <div className="card-row__actions">
                        <button
                          type="button"
                          className="button button--ghost button--small"
                          onClick={() => setEditingId(note.noteId)}
                        >
                          ویرایش متن
                        </button>
                        <button
                          type="button"
                          className="button button--ghost button--small text-danger"
                          onClick={() =>
                            setPendingDelete({
                              label: `متن جای خالی و ${formatNumber(note.cards.length)} کارت آن`,
                              ids: note.cards.map((card) => card.id),
                            })
                          }
                        >
                          حذف
                        </button>
                      </div>
                    </div>
                    <ul className="note-row__cards">
                      {note.cards.map((card) => (
                        <li key={card.id}>
                          <span className="note-row__blank">{card.answer}</span>
                          <ReviewState card={card} now={now} />
                        </li>
                      ))}
                    </ul>
                  </>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <ConfirmDialog
        open={pendingDelete !== null}
        title="حذف کارت"
        confirmLabel="حذف شود"
        message={pendingDelete && <p>{pendingDelete.label} حذف می‌شود.</p>}
        onConfirm={() => {
          if (pendingDelete) dispatch({ type: 'card/delete', ids: pendingDelete.ids })
          setPendingDelete(null)
        }}
        onCancel={() => setPendingDelete(null)}
      />
    </div>
  )
}

function ReviewState({ card, now }: { card: Flashcard; now: number }) {
  const due = isDue(card, now)
  return (
    <div className="card-row__meta">
      <BoxBadge box={card.box} />
      <span className={due ? 'text-accent' : 'muted'}>{due ? 'آماده مرور' : `مرور ${formatRelative(card.nextReviewAt, now)}`}</span>
    </div>
  )
}
