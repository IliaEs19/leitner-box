import { useId, useState, type ChangeEvent } from 'react'
import { createId } from '../domain/id'
import { buildExport, parseImportFile, planImportMerge, type ImportError, type MergePlan } from '../domain/transfer'
import { useAppStore } from '../state/storeContext'
import { formatNumber } from '../utils/format'
import { Notice } from './Notice'

const IMPORT_ERROR_TEXT: Record<ImportError, string> = {
  'not-json': 'فایل JSON معتبر نیست.',
  'wrong-format': 'این فایل خروجی همین برنامه نیست یا نسخه‌اش پشتیبانی نمی‌شود.',
  'invalid-deck': 'یکی از مجموعه‌های فایل ناقص یا نامعتبر است.',
  'duplicate-deck': 'در فایل دو مجموعه با شناسه یا نام یکسان وجود دارد.',
  'invalid-card': 'یکی از کارت‌های فایل ناقص است (مثلا سوال خالی یا جعبه خارج از ۱ تا ۵).',
  'unknown-deck': 'کارتی در فایل هست که مجموعه‌اش در فایل نیست.',
  'duplicate-card': 'در فایل دو کارت با شناسه یکسان وجود دارد.',
}

const MAX_FILE_BYTES = 5 * 1024 * 1024

type ImportStatus =
  | { kind: 'idle' }
  | { kind: 'loading'; fileName: string }
  | { kind: 'error'; message: string }
  | { kind: 'done'; report: MergePlan['report'] }

export function DataTransferPanel() {
  const { data, dispatch } = useAppStore()
  const [status, setStatus] = useState<ImportStatus>({ kind: 'idle' })
  const inputId = useId()

  function handleExport() {
    const file = buildExport(data, Date.now())
    const blob = new Blob([JSON.stringify(file, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `leitner-export-${file.exportedAt.slice(0, 10)}.json`
    link.click()
    URL.revokeObjectURL(url)
  }

  async function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    // Reset so choosing the same file again still fires change.
    event.target.value = ''
    if (!file) return
    if (file.size > MAX_FILE_BYTES) {
      setStatus({ kind: 'error', message: 'حجم فایل بیشتر از ۵ مگابایت است.' })
      return
    }

    setStatus({ kind: 'loading', fileName: file.name })
    let text: string
    try {
      text = await file.text()
    } catch {
      setStatus({ kind: 'error', message: 'خواندن فایل ممکن نشد.' })
      return
    }

    const parsed = parseImportFile(text, Date.now())
    if (!parsed.ok) {
      setStatus({ kind: 'error', message: `فایل وارد نشد و داده فعلی تغییری نکرد. ${IMPORT_ERROR_TEXT[parsed.error]}` })
      return
    }
    const plan = planImportMerge(data, parsed, createId, Date.now())
    dispatch({ type: 'data/import', decks: plan.decks, cards: plan.cards })
    setStatus({ kind: 'done', report: plan.report })
  }

  return (
    <section className="panel">
      <h2 className="panel__title">پشتیبان‌گیری با JSON</h2>
      <p className="muted">
        خروجی شامل همه مجموعه‌ها و کارت‌ها با جعبه و زمان مرورشان است. هنگام ورود، کارت‌ها به داده فعلی اضافه می‌شوند:
        مجموعه هم‌نام ادغام می‌شود و کارت تکراری دوباره اضافه نمی‌شود.
      </p>
      <div className="form-actions">
        <button type="button" className="button button--primary" onClick={handleExport} disabled={data.decks.length === 0}>
          دریافت فایل خروجی
        </button>
        <label htmlFor={inputId} className="button">
          ورود از فایل…
        </label>
        <input
          id={inputId}
          type="file"
          accept="application/json,.json"
          className="visually-hidden"
          disabled={status.kind === 'loading'}
          onChange={handleFile}
        />
      </div>

      {status.kind === 'loading' && (
        <p className="loading" role="status">
          در حال خواندن «{status.fileName}»…
        </p>
      )}
      {status.kind === 'error' && (
        <Notice tone="error" onDismiss={() => setStatus({ kind: 'idle' })}>
          {status.message}
        </Notice>
      )}
      {status.kind === 'done' && (
        <Notice tone="success" onDismiss={() => setStatus({ kind: 'idle' })}>
          ورود انجام شد: {formatNumber(status.report.decksAdded)} مجموعه جدید،{' '}
          {formatNumber(status.report.decksMerged)} مجموعه ادغام‌شده، {formatNumber(status.report.cardsAdded)} کارت
          جدید
          {status.report.cardsSkipped > 0 && ` و ${formatNumber(status.report.cardsSkipped)} کارت تکراری که نادیده گرفته شد`}.
        </Notice>
      )}
    </section>
  )
}
