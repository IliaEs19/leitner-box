import { Link } from 'react-router-dom'
import { EmptyState } from './EmptyState'

export function DeckNotFound() {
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
