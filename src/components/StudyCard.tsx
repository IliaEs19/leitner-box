import { useEffect, useRef, useState } from 'react'
import { TIMED_CARD_MS, TIMER_WARNING_MS } from '../domain/session'
import { useCountdown } from '../hooks/useCountdown'
import { ClozeText } from './ClozeText'
import type { Flashcard, ReviewResult } from '../types'
import { formatNumber } from '../utils/format'

interface StudyCardProps {
  card: Flashcard
  /** Timed mode: 15 seconds from showing the question until an answer is recorded. */
  timed: boolean
  onAnswer: (result: ReviewResult, timedOut: boolean) => void
}

function isTypingTarget(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))
}

/**
 * One card of a study session: question, then answer, then the two answer
 * buttons. The parent gives each card its own `key`, so this state starts
 * fresh for every card.
 */
export function StudyCard({ card, timed, onAnswer }: StudyCardProps) {
  const [revealed, setRevealed] = useState(false)
  const [answered, setAnswered] = useState(false)
  // A ref, not state: two clicks in the same frame both see the old state value.
  const answeredRef = useRef(false)
  const revealButtonRef = useRef<HTMLButtonElement>(null)
  const knewButtonRef = useRef<HTMLButtonElement>(null)

  function submit(result: ReviewResult, timedOut = false) {
    if (answeredRef.current) return
    answeredRef.current = true
    setAnswered(true)
    onAnswer(result, timedOut)
  }

  // Set once on mount; after a reload the card mounts again and gets a full 15 seconds.
  const [deadline] = useState(() => (timed ? Date.now() + TIMED_CARD_MS : null))
  const remaining = useCountdown(answered ? null : deadline, () => submit('wrong', true))

  useEffect(() => {
    if (revealed) knewButtonRef.current?.focus()
    else revealButtonRef.current?.focus()
  }, [revealed])

  const submitRef = useRef(submit)
  useEffect(() => {
    submitRef.current = submit
  })

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.repeat || event.ctrlKey || event.metaKey || event.altKey || isTypingTarget(event.target)) return
      if (!revealed && (event.key === ' ' || event.key === 'Enter')) {
        event.preventDefault()
        setRevealed(true)
      } else if (revealed && (event.key === '1' || event.key === '۱')) {
        submitRef.current('correct')
      } else if (revealed && (event.key === '2' || event.key === '۲')) {
        submitRef.current('wrong')
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [revealed])

  return (
    <article className={revealed ? 'study-card study-card--revealed' : 'study-card'}>
      {remaining !== null && <Timer remaining={remaining} />}

      <div className="study-card__face">
        <p className="study-card__label">{card.kind === 'cloze' ? 'جای خالی را کامل کنید' : 'سوال'}</p>
        <p className="study-card__text">{card.question}</p>
      </div>

      {revealed && (
        <div className="study-card__face study-card__face--answer" aria-live="polite">
          <p className="study-card__label">پاسخ</p>
          {card.kind === 'cloze' ? (
            <p className="study-card__text">
              <ClozeText source={card.source} highlight={card.answer} />
            </p>
          ) : (
            <p className="study-card__text">{card.answer}</p>
          )}
        </div>
      )}

      <div className="study-card__actions">
        {!revealed ? (
          <button ref={revealButtonRef} type="button" className="button button--primary" onClick={() => setRevealed(true)}>
            نمایش پاسخ
          </button>
        ) : (
          <>
            <button
              ref={knewButtonRef}
              type="button"
              className="button button--success"
              disabled={answered}
              onClick={() => submit('correct')}
            >
              بلد بودم
            </button>
            <button type="button" className="button button--danger" disabled={answered} onClick={() => submit('wrong')}>
              بلد نبودم
            </button>
          </>
        )}
      </div>
      <p className="study-card__hint muted">
        میان‌بر: فاصله برای نمایش پاسخ، ۱ برای «بلد بودم» و ۲ برای «بلد نبودم»
      </p>
    </article>
  )
}

function Timer({ remaining }: { remaining: number }) {
  const seconds = Math.ceil(remaining / 1000)
  const warning = remaining <= TIMER_WARNING_MS
  return (
    <div className={warning ? 'timer timer--warning' : 'timer'} role="timer" aria-label="زمان باقی‌مانده">
      <div className="timer__track">
        <span style={{ inlineSize: `${(remaining / TIMED_CARD_MS) * 100}%` }} />
      </div>
      <span className="timer__seconds">{formatNumber(seconds)} ثانیه</span>
    </div>
  )
}
