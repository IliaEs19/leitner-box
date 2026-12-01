import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ConfirmDialog } from '../components/Dialog'
import { DeckForm } from '../components/DeckForm'
import { EmptyState } from '../components/EmptyState'
import { getDeckStats } from '../domain/decks'
import { createId } from '../domain/id'
import { useNow } from '../hooks/useNow'
import { useAppStore } from '../state/storeContext'
import type { Deck } from '../types'
import { formatNumber } from '../utils/format'

export default function DecksPage() {
  const { data, dispatch } = useAppStore()
  const now = useNow()
  const [renamingId, setRenamingId] = useState<string | null>(null)
  const [deckToDelete, setDeckToDelete] = useState<Deck | null>(null)

  const deleteStats = deckToDelete ? getDeckStats(data.cards, deckToDelete.id, now) : null
  const deleteHasSession = deckToDelete !== null && data.session?.deckId === deckToDelete.id

  return (
    <div className="page">
      <h1 className="page__title">مجموعه‌ها</h1>

      <section className="panel">
        <h2 className="panel__title">مجموعه جدید</h2>
        <DeckForm
          decks={data.decks}
          submitLabel="ساختن"
          onSubmit={(name) => dispatch({ type: 'deck/add', id: createId(), name, now: Date.now() })}
        />
      </section>

      {data.decks.length === 0 ? (
        <EmptyState title="هنوز مجموعه‌ای نساخته‌اید">
          اول یک مجموعه بسازید، بعد کارت‌هایش را اضافه کنید.
        </EmptyState>
      ) : (
        <ul className="deck-grid">
          {data.decks.map((deck) => {
            const stats = getDeckStats(data.cards, deck.id, now)
            return (
              <li key={deck.id} className="deck-card">
                {renamingId === deck.id ? (
                  <DeckForm
                    decks={data.decks}
                    deckId={deck.id}
                    initialName={deck.name}
                    submitLabel="ذخیره"
                    onSubmit={(name) => {
                      dispatch({ type: 'deck/rename', id: deck.id, name })
                      setRenamingId(null)
                    }}
                    onCancel={() => setRenamingId(null)}
                  />
                ) : (
                  <h2 className="deck-card__title">
                    <Link to={`/decks/${deck.id}`}>{deck.name}</Link>
                  </h2>
                )}
                <dl className="deck-card__stats">
                  <div>
                    <dt>کل کارت‌ها</dt>
                    <dd>{formatNumber(stats.total)}</dd>
                  </div>
                  <div>
                    <dt>آماده مرور</dt>
                    <dd className={stats.due > 0 ? 'text-accent' : undefined}>{formatNumber(stats.due)}</dd>
                  </div>
                </dl>
                <div className="deck-card__actions">
                  <Link to={`/decks/${deck.id}`} className="button button--primary button--small">
                    کارت‌ها و مطالعه
                  </Link>
                  <button
                    type="button"
                    className="button button--ghost button--small"
                    onClick={() => setRenamingId(deck.id)}
                  >
                    تغییر نام
                  </button>
                  <button
                    type="button"
                    className="button button--ghost button--small text-danger"
                    onClick={() => setDeckToDelete(deck)}
                  >
                    حذف
                  </button>
                </div>
              </li>
            )
          })}
        </ul>
      )}

      <ConfirmDialog
        open={deckToDelete !== null}
        title="حذف مجموعه"
        confirmLabel="حذف شود"
        message={
          deckToDelete && (
            <p>
              مجموعه «{deckToDelete.name}» و {formatNumber(deleteStats?.total ?? 0)} کارت آن
              {deleteHasSession ? ' همراه با جلسه نیمه‌تمامش' : ''} برای همیشه حذف می‌شوند.
            </p>
          )
        }
        onConfirm={() => {
          if (deckToDelete) dispatch({ type: 'deck/delete', id: deckToDelete.id })
          setDeckToDelete(null)
        }}
        onCancel={() => setDeckToDelete(null)}
      />
    </div>
  )
}
