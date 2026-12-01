import { isDue } from '../domain/leitner'
import type { Flashcard } from '../types'
import { formatRelative } from '../utils/format'
import { BoxBadge } from './BoxBadge'

/** Box badge plus "ready to review" or "review in …". */
export function ReviewState({ card, now }: { card: Flashcard; now: number }) {
  const due = isDue(card, now)
  return (
    <div className="card-row__meta">
      <BoxBadge box={card.box} />
      <span className={due ? 'text-accent' : 'muted'}>{due ? 'آماده مرور' : `مرور ${formatRelative(card.nextReviewAt, now)}`}</span>
    </div>
  )
}
