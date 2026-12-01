import type { ReactNode } from 'react'

interface NoticeProps {
  tone?: 'info' | 'success' | 'error'
  children: ReactNode
  onDismiss?: () => void
}

export function Notice({ tone = 'info', children, onDismiss }: NoticeProps) {
  return (
    <div className={`notice notice--${tone}`} role={tone === 'error' ? 'alert' : 'status'}>
      <div className="notice__body">{children}</div>
      {onDismiss && (
        <button type="button" className="button button--ghost button--small" onClick={onDismiss}>
          بستن
        </button>
      )}
    </div>
  )
}
