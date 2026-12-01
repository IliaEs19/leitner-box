import { useId, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { BoxBadge } from '../components/BoxBadge'
import { EmptyState } from '../components/EmptyState'
import { filterCards } from '../domain/filter'
import { isDue } from '../domain/leitner'
import { useAppStore } from '../state/storeContext'
import type { DueFilter } from '../types'
import { formatNumber, formatRelative } from '../utils/format'

const FILTERS: Array<{ value: DueFilter; label: string }> = [
  { value: 'all', label: 'همه' },
  { value: 'due', label: 'سررسیدشده' },
  { value: 'notDue', label: 'سررسیدنشده' },
]

export default function AllCardsPage() {
  const { data, now } = useAppStore()
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<DueFilter>('all')
  const searchId = useId()

  // Only the query and the filter are state; the visible list is derived from
  // the stored cards on every render, so clearing them can never lose a card.
  const visible = useMemo(() => filterCards(data.cards, query, filter, now), [data.cards, query, filter, now])
  const deckNames = useMemo(() => new Map(data.decks.map((deck) => [deck.id, deck.name])), [data.decks])

  return (
    <div className="page">
      <h1 className="page__title">همه کارت‌ها</h1>

      <div className="toolbar" role="search">
        <label className="visually-hidden" htmlFor={searchId}>
          جست‌وجو در سوال و پاسخ
        </label>
        <input
          id={searchId}
          type="search"
          className="input toolbar__search"
          placeholder="جست‌وجو در سوال یا پاسخ…"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        <div className="segmented" role="radiogroup" aria-label="وضعیت مرور">
          {FILTERS.map((item) => (
            <button
              key={item.value}
              type="button"
              role="radio"
              aria-checked={filter === item.value}
              className={filter === item.value ? 'segmented__item segmented__item--active' : 'segmented__item'}
              onClick={() => setFilter(item.value)}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <p className="muted" aria-live="polite">
        {formatNumber(visible.length)} کارت از {formatNumber(data.cards.length)}
      </p>

      {data.cards.length === 0 ? (
        <EmptyState
          title="هنوز کارتی ندارید"
          action={
            <Link to="/" className="button button--primary">
              رفتن به مجموعه‌ها
            </Link>
          }
        />
      ) : visible.length === 0 ? (
        <EmptyState
          title="کارتی با این شرایط پیدا نشد"
          action={
            <button
              type="button"
              className="button"
              onClick={() => {
                setQuery('')
                setFilter('all')
              }}
            >
              پاک کردن جست‌وجو و فیلتر
            </button>
          }
        />
      ) : (
        <ul className="card-list">
          {visible.map((card) => (
            <li key={card.id} className="card-row">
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
              <Link to={`/decks/${card.deckId}`} className="card-row__deck">
                {deckNames.get(card.deckId) ?? '—'}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
