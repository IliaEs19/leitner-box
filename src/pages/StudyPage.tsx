import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ConfirmDialog } from '../components/Dialog'
import { EmptyState } from '../components/EmptyState'
import { SessionSummaryView } from '../components/SessionSummaryView'
import { StartStudy } from '../components/StartStudy'
import { StudyCard } from '../components/StudyCard'
import { getDeckStats } from '../domain/decks'
import { emptyHistory, record, redo, undo, type History } from '../domain/history'
import { getNextReviewAt } from '../domain/leitner'
import {
  answerCurrent,
  currentCardId,
  isSessionComplete,
  summarizeSession,
  type ReviewOutcome,
} from '../domain/session'
import { useAppStore } from '../state/storeContext'
import type { ReviewResult, SessionSummary, StudySession } from '../types'
import { formatDateTime, formatNumber, formatRelative } from '../utils/format'
import '../styles/study.css'

export default function StudyPage() {
  const { data } = useAppStore()
  // The summary lives here because the stored session is cleared when it ends.
  const [summary, setSummary] = useState<SessionSummary | null>(null)

  if (data.session) {
    return <ActiveSession key={data.session.id} session={data.session} onFinished={setSummary} />
  }
  if (summary) {
    const deckName = data.decks.find((deck) => deck.id === summary.deckId)?.name
    return <SessionSummaryView summary={summary} deckName={deckName} onClose={() => setSummary(null)} />
  }
  return <StudyLauncher />
}

function StudyLauncher() {
  const { data, now } = useAppStore()
  const decks = data.decks
    .map((deck) => ({ deck, due: getDeckStats(data.cards, deck.id, now).due }))
    .filter((item) => item.due > 0)
  const nextReviewAt = decks.length === 0 ? getNextReviewAt(data.cards) : null

  return (
    <div className="page">
      <h1 className="page__title">جلسه مطالعه</h1>
      {decks.length === 0 ? (
        <EmptyState
          title="الان کارتی برای مرور نیست"
          action={
            <Link to="/" className="button button--primary">
              رفتن به مجموعه‌ها
            </Link>
          }
        >
          {nextReviewAt === null
            ? 'هنوز کارتی نساخته‌اید. اول در یک مجموعه کارت اضافه کنید.'
            : `نزدیک‌ترین مرور بعدی ${formatRelative(nextReviewAt, now)} (${formatDateTime(nextReviewAt)}) است.`}
        </EmptyState>
      ) : (
        <ul className="card-list">
          {decks.map(({ deck, due }) => (
            <li key={deck.id} className="launcher-row">
              <div>
                <h2 className="launcher-row__title">{deck.name}</h2>
                <p className="muted">{formatNumber(due)} کارت آماده مرور</p>
              </div>
              <StartStudy deckId={deck.id} />
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

interface ActiveSessionProps {
  session: StudySession
  onFinished: (summary: SessionSummary) => void
}

function ActiveSession({ session, onFinished }: ActiveSessionProps) {
  const { data, dispatch } = useAppStore()
  const [confirmEnd, setConfirmEnd] = useState(false)
  // Undo/redo lives only in this component: a reload or the end of the session clears it.
  const [history, setHistory] = useState<History<ReviewOutcome>>(emptyHistory)

  const deck = data.decks.find((item) => item.id === session.deckId)
  const cardId = currentCardId(session)
  const card = data.cards.find((item) => item.id === cardId)
  const answered = session.answers.length
  const correct = session.answers.filter((answer) => answer.result === 'correct').length
  const timedOutCount = session.answers.filter((answer) => answer.timedOut).length
  const lastAnswer = session.answers.at(-1)
  const timed = session.mode === 'timed'

  function finish(finalSession: StudySession) {
    onFinished(summarizeSession(finalSession, Date.now()))
  }

  function handleAnswer(result: ReviewResult, timedOut: boolean) {
    if (!card) return
    const outcome = answerCurrent(session, card, result, {
      now: Date.now(),
      testMode: data.settings.testMode,
      timedOut,
    })
    if (!outcome) return
    if (isSessionComplete(outcome.session)) finish(outcome.session)
    else if (!timed) setHistory(record(history, { before: { card, session }, after: outcome }))
    dispatch({ type: 'session/commit', outcome, expectedAnswered: answered })
  }

  function handleUndo() {
    const step = undo(history)
    if (timed || !step) return
    setHistory(step.history)
    dispatch({ type: 'session/commit', outcome: step.restore, expectedAnswered: answered })
  }

  function handleRedo() {
    const step = redo(history)
    if (timed || !step) return
    setHistory(step.history)
    if (isSessionComplete(step.restore.session)) finish(step.restore.session)
    dispatch({ type: 'session/commit', outcome: step.restore, expectedAnswered: answered })
  }

  const shortcutsRef = useRef({ handleUndo, handleRedo })
  useEffect(() => {
    shortcutsRef.current = { handleUndo, handleRedo }
  })

  useEffect(() => {
    if (timed) return
    function onKeyDown(event: KeyboardEvent) {
      if (!(event.ctrlKey || event.metaKey) || event.repeat) return
      const key = event.key.toLowerCase()
      if (key === 'z' && !event.shiftKey) {
        event.preventDefault()
        shortcutsRef.current.handleUndo()
      } else if (key === 'y' || (key === 'z' && event.shiftKey)) {
        event.preventDefault()
        shortcutsRef.current.handleRedo()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [timed])

  function endEarly() {
    setConfirmEnd(false)
    finish(session)
    dispatch({ type: 'session/end' })
  }

  return (
    <div className="study">
      <header className="study__bar">
        <div>
          <p className="study__deck">{deck?.name ?? 'مجموعه'}</p>
          <p className="muted">
            {timed ? 'زمان‌دار · ' : ''}کارت {formatNumber(Math.min(answered + 1, session.queue.length))} از{' '}
            {formatNumber(session.queue.length)}
          </p>
        </div>
        <dl className="study__counts">
          <div className="study__count study__count--success">
            <dt>درست</dt>
            <dd>{formatNumber(correct)}</dd>
          </div>
          <div className="study__count study__count--danger">
            <dt>غلط</dt>
            <dd>{formatNumber(answered - correct)}</dd>
          </div>
          {timed && (
            <div className="study__count study__count--accent">
              <dt>اتمام زمان</dt>
              <dd>{formatNumber(timedOutCount)}</dd>
            </div>
          )}
        </dl>
      </header>

      <div
        className="study__progress"
        role="progressbar"
        aria-label="پیشرفت جلسه"
        aria-valuemin={0}
        aria-valuemax={session.queue.length}
        aria-valuenow={answered}
      >
        <span style={{ inlineSize: `${(answered / session.queue.length) * 100}%` }} />
      </div>

      {timed && lastAnswer?.timedOut && (
        <p className="study__notice" role="status">
          زمان کارت قبلی تمام شد و «بلد نبودم» برایش ثبت شد.
        </p>
      )}

      {card ? (
        <StudyCard key={`${answered}-${card.id}`} card={card} timed={timed} onAnswer={handleAnswer} />
      ) : (
        <EmptyState title="کارت فعلی پیدا نشد">ممکن است حذف شده باشد. جلسه را تمام کنید.</EmptyState>
      )}

      <div className="study__footer">
        {!timed && (
          <>
            <button
              type="button"
              className="button button--ghost"
              disabled={history.past.length === 0}
              onClick={handleUndo}
              title="Ctrl+Z"
            >
              ↶ بازگرداندن پاسخ
            </button>
            <button
              type="button"
              className="button button--ghost"
              disabled={history.future.length === 0}
              onClick={handleRedo}
              title="Ctrl+Y"
            >
              اعمال دوباره ↷
            </button>
          </>
        )}
        <button type="button" className="button button--ghost" onClick={() => setConfirmEnd(true)}>
          پایان جلسه
        </button>
      </div>

      <ConfirmDialog
        open={confirmEnd}
        title="پایان زودهنگام جلسه"
        confirmLabel="پایان جلسه"
        message={<p>پاسخ‌های ثبت‌شده می‌مانند و کارت‌های پاسخ‌داده‌نشده بدون تغییر باقی می‌مانند.</p>}
        onConfirm={endEarly}
        onCancel={() => setConfirmEnd(false)}
      />
    </div>
  )
}
