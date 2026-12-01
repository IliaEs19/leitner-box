import { Link } from 'react-router-dom'
import type { SessionSummary } from '../types'
import { formatDuration, formatNumber } from '../utils/format'

interface SessionSummaryViewProps {
  summary: SessionSummary
  deckName: string | undefined
  onClose: () => void
}

export function SessionSummaryView({ summary, deckName, onClose }: SessionSummaryViewProps) {
  const unanswered = summary.total - summary.answered

  return (
    <section className="summary" aria-labelledby="summary-title">
      <h1 id="summary-title" className="page__title">
        {summary.endedEarly ? 'جلسه زودتر تمام شد' : 'جلسه تمام شد'}
      </h1>
      {deckName && <p className="muted">مجموعه «{deckName}»</p>}

      <dl className="stat-grid">
        <div className="stat stat--success">
          <dt>پاسخ درست</dt>
          <dd>{formatNumber(summary.correct)}</dd>
        </div>
        <div className="stat stat--danger">
          <dt>پاسخ غلط</dt>
          <dd>{formatNumber(summary.wrong)}</dd>
        </div>
        <div className="stat">
          <dt>درصد موفقیت</dt>
          <dd>٪{formatNumber(summary.successRate)}</dd>
        </div>
        <div className="stat">
          <dt>مدت جلسه</dt>
          <dd>{formatDuration(summary.durationMs)}</dd>
        </div>
        <div className="stat">
          <dt>کارت‌هایی که جعبه‌شان عوض شد</dt>
          <dd>{formatNumber(summary.boxChanged)}</dd>
        </div>
        {summary.mode === 'timed' && (
          <div className="stat stat--accent">
            <dt>کارت‌هایی که زمانشان تمام شد</dt>
            <dd>{formatNumber(summary.timedOut)}</dd>
          </div>
        )}
      </dl>

      {unanswered > 0 && (
        <p className="muted">{formatNumber(unanswered)} کارت بی‌پاسخ ماند و جعبه و زمان مرورش تغییری نکرد.</p>
      )}

      <div className="form-actions">
        <Link to={`/decks/${summary.deckId}`} className="button button--primary" onClick={onClose}>
          بازگشت به مجموعه
        </Link>
        <Link to="/" className="button" onClick={onClose}>
          همه مجموعه‌ها
        </Link>
      </div>
    </section>
  )
}
