import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { BoxBadge } from '../components/BoxBadge'
import { CardForm } from '../components/CardForm'
import { ConfirmDialog } from '../components/Dialog'
import { EmptyState } from '../components/EmptyState'
import { StartStudy } from '../components/StartStudy'
import { getDeckStats } from '../domain/decks'
import { createId } from '../domain/id'
import { isDue } from '../domain/leitner'
import { useAppStore } from '../state/storeContext'
import type { Flashcard } from '../types'
import { formatNumber, formatRelative } from '../utils/format'

export default function DeckPage() {
  const { deckId } = useParams()
  const { data, now, dispatch } = useAppStore()
  const [editingId, setEditingId] = useState<string | null>(null)
  const [cardToDelete, setCardToDelete] = useState<Flashcard | null>(null)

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

  const cards = data.cards.filter((card) => card.deckId === deck.id)
  const stats = getDeckStats(data.cards, deck.id, now)

  return (
    <div className="page">
      <Link to="/" className="back-link">
        → همه مجموعه‌ها
      </Link>
      <h1 className="page__title">{deck.name}</h1>
      <p className="muted">
        {formatNumber(stats.total)} کارت، {formatNumber(stats.due)} کارت آماده مرور
      </p>
      <StartStudy deckId={deck.id} />

      <section className="panel">
        <h2 className="panel__title">کارت جدید</h2>
        <CardForm
          submitLabel="افزودن کارت"
          resetOnSubmit
          onSubmit={(question, answer) =>
            dispatch({ type: 'card/add', id: createId(), deckId: deck.id, question, answer, now: Date.now() })
          }
        />
      </section>

      <section>
        <h2 className="section-title">کارت‌ها</h2>
        {cards.length === 0 ? (
          <EmptyState title="این مجموعه هنوز کارتی ندارد">با فرم بالا اولین کارت را اضافه کنید.</EmptyState>
        ) : (
          <ul className="card-list">
            {cards.map((card) => (
              <li key={card.id} className="card-row">
                {editingId === card.id ? (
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
                ) : (
                  <>
                    <div className="card-row__text">
                      <p className="card-row__question">{card.question}</p>
                      <p className="card-row__answer">{card.answer}</p>
                    </div>
                    <div className="card-row__meta">
                      <BoxBadge box={card.box} />
                      <span className={isDue(card, now) ? 'text-accent' : 'muted'}>
                        {isDue(card, now) ? 'آماده مرور' : `مرور ${formatRelative(card.nextReviewAt, now)}`}
                      </span>
                    </div>
                    <div className="card-row__actions">
                      <button
                        type="button"
                        className="button button--ghost button--small"
                        onClick={() => setEditingId(card.id)}
                      >
                        ویرایش
                      </button>
                      <button
                        type="button"
                        className="button button--ghost button--small text-danger"
                        onClick={() => setCardToDelete(card)}
                      >
                        حذف
                      </button>
                    </div>
                  </>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <ConfirmDialog
        open={cardToDelete !== null}
        title="حذف کارت"
        confirmLabel="حذف شود"
        message={cardToDelete && <p>کارت «{cardToDelete.question}» حذف می‌شود.</p>}
        onConfirm={() => {
          if (cardToDelete) dispatch({ type: 'card/delete', ids: [cardToDelete.id] })
          setCardToDelete(null)
        }}
        onCancel={() => setCardToDelete(null)}
      />
    </div>
  )
}
