import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { getDeckStats } from '../domain/decks'
import { createId } from '../domain/id'
import { getNextReviewAt } from '../domain/leitner'
import { useAppStore } from '../state/storeContext'
import type { StudyMode } from '../types'
import { formatDateTime, formatNumber, formatRelative } from '../utils/format'
import { Dialog } from './Dialog'

/** Normal/timed start buttons for one deck, with the "unfinished session" question. */
export function StartStudy({ deckId }: { deckId: string }) {
  const { data, now, dispatch } = useAppStore()
  const navigate = useNavigate()
  const [pendingMode, setPendingMode] = useState<StudyMode | null>(null)

  const stats = getDeckStats(data.cards, deckId, now)
  const nextReviewAt = stats.due === 0 ? getNextReviewAt(data.cards, deckId) : null
  const openSession = data.session
  const openDeckName = data.decks.find((deck) => deck.id === openSession?.deckId)?.name

  function start(mode: StudyMode) {
    dispatch({ type: 'session/start', id: createId(), deckId, mode, now: Date.now() })
    navigate('/study')
  }

  function requestStart(mode: StudyMode) {
    if (openSession) setPendingMode(mode)
    else start(mode)
  }

  return (
    <div className="start-study">
      <div className="start-study__buttons">
        <button
          type="button"
          className="button button--primary"
          disabled={stats.due === 0}
          onClick={() => requestStart('normal')}
        >
          شروع مطالعه
        </button>
        <button type="button" className="button" disabled={stats.due === 0} onClick={() => requestStart('timed')}>
          شروع زمان‌دار (۱۵ ثانیه)
        </button>
      </div>
      {stats.total === 0 && <p className="muted">برای شروع مطالعه اول کارت اضافه کنید.</p>}
      {stats.total > 0 && stats.due === 0 && nextReviewAt !== null && (
        <p className="muted">
          کارت سررسیدی نیست. نزدیک‌ترین مرور بعدی {formatRelative(nextReviewAt, now)} (
          {formatDateTime(nextReviewAt)}) است.
        </p>
      )}

      <Dialog
        open={pendingMode !== null}
        title="جلسه نیمه‌تمام"
        onClose={() => setPendingMode(null)}
        actions={
          <>
            <button type="button" className="button button--primary" onClick={() => navigate('/study')} autoFocus>
              ادامه جلسه قبلی
            </button>
            <button
              type="button"
              className="button button--danger"
              onClick={() => {
                if (pendingMode) start(pendingMode)
                setPendingMode(null)
              }}
            >
              لغو و شروع جدید
            </button>
            <button type="button" className="button button--ghost" onClick={() => setPendingMode(null)}>
              انصراف
            </button>
          </>
        }
      >
        {openSession && (
          <p>
            یک جلسه نیمه‌تمام برای مجموعه «{openDeckName ?? '—'}» دارید (
            {formatNumber(openSession.answers.length)} از {formatNumber(openSession.queue.length)} کارت). فقط یک
            جلسه نیمه‌تمام مجاز است؛ با لغو آن، کارت‌های پاسخ‌داده‌نشده تغییری نمی‌کنند.
          </p>
        )}
      </Dialog>
    </div>
  )
}
