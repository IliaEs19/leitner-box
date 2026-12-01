import { useId, useState, type FormEvent } from 'react'
import { parseCloze, type ClozeError } from '../domain/cloze'
import { formatNumber } from '../utils/format'

const ERROR_TEXT: Record<ClozeError, string> = {
  'no-blank': 'متن باید دست‌کم یک جای خالی مثل [[تهران]] داشته باشد.',
  unclosed: 'یک جای خالی باز شده ولی با ]] بسته نشده است.',
  unopened: 'یک ]] بدون [[ متناظر وجود دارد.',
  nested: 'جای خالی تودرتو مجاز نیست.',
  'empty-blank': 'جای خالی نمی‌تواند خالی باشد.',
  'duplicate-blank': 'دو جای خالی با متن یکسان مجاز نیست.',
}

interface ClozeFormProps {
  initialText?: string
  submitLabel: string
  resetOnSubmit?: boolean
  onSubmit: (text: string) => void
  onCancel?: () => void
}

export function ClozeForm({ initialText = '', submitLabel, resetOnSubmit = false, onSubmit, onCancel }: ClozeFormProps) {
  const [text, setText] = useState(initialText)
  const [error, setError] = useState<ClozeError | null>(null)
  const id = useId()

  // Live hint while typing; errors only appear after a submit attempt.
  const preview = parseCloze(text)

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const result = parseCloze(text)
    if (!result.ok) {
      setError(result.error)
      return
    }
    setError(null)
    onSubmit(text.trim())
    if (resetOnSubmit) setText('')
  }

  return (
    <form className="card-form" onSubmit={handleSubmit} noValidate>
      <div className="field">
        <label className="field__label" htmlFor={id}>
          متن با جای خالی
        </label>
        <textarea
          id={id}
          className="input textarea"
          rows={3}
          value={text}
          placeholder="پایتخت ایران [[تهران]] است"
          aria-invalid={error !== null}
          aria-describedby={`${id}-hint`}
          onChange={(event) => {
            setText(event.target.value)
            if (error) setError(null)
          }}
        />
        <p id={`${id}-hint`} className="muted">
          هر عبارت داخل [[ ]] یک جای خالی است و برایش یک کارت جدا ساخته می‌شود.
          {preview.ok && ` این متن ${formatNumber(preview.blanks.length)} کارت دارد.`}
        </p>
        {error && <p className="field-error">{ERROR_TEXT[error]}</p>}
      </div>
      <div className="form-actions">
        <button type="submit" className="button button--primary">
          {submitLabel}
        </button>
        {onCancel && (
          <button type="button" className="button button--ghost" onClick={onCancel}>
            انصراف
          </button>
        )}
      </div>
    </form>
  )
}
