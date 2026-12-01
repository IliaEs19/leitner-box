import { Link } from 'react-router-dom'
import { EmptyState } from '../components/EmptyState'

export default function NotFoundPage() {
  return (
    <EmptyState
      title="این صفحه پیدا نشد"
      action={
        <Link to="/" className="button button--primary">
          بازگشت به مجموعه‌ها
        </Link>
      }
    />
  )
}
