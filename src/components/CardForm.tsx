import { useId, useRef, useState, type FormEvent } from 'react'
import { validateCardText, type CardTextErrors } from '../domain/decks'

interface CardFormProps {
  initialQuestion?: string
  initialAnswer?: string
  submitLabel: string
  /** Create forms clear themselves after a successful submit. */
  resetOnSubmit?: boolean
  onSubmit: (question: string, answer: string) => void
  onCancel?: () => void
}

export function CardForm({
  initialQuestion = '',
  initialAnswer = '',
  submitLabel,
  resetOnSubmit = false,
  onSubmit,
  onCancel,
}: CardFormProps) {
  const [question, setQuestion] = useState(initialQuestion)
  const [answer, setAnswer] = useState(initialAnswer)
  const [errors, setErrors] = useState<CardTextErrors | null>(null)
  const questionRef = useRef<HTMLTextAreaElement>(null)
  const id = useId()

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const validation = validateCardText(question, answer)
    setErrors(validation)
    if (validation) return
    onSubmit(question.trim(), answer.trim())
    if (resetOnSubmit) {
      setQuestion('')
      setAnswer('')
      questionRef.current?.focus()
    }
  }

  return (
    <form className="card-form" onSubmit={handleSubmit} noValidate>
      <div className="field">
        <label className="field__label" htmlFor={`${id}-q`}>
          سوال
        </label>
        <textarea
          id={`${id}-q`}
          ref={questionRef}
          className="input textarea"
          rows={2}
          value={question}
          aria-invalid={Boolean(errors?.question)}
          onChange={(event) => setQuestion(event.target.value)}
        />
        {errors?.question && <p className="field-error">سوال نمی‌تواند خالی باشد.</p>}
      </div>
      <div className="field">
        <label className="field__label" htmlFor={`${id}-a`}>
          پاسخ
        </label>
        <textarea
          id={`${id}-a`}
          className="input textarea"
          rows={2}
          value={answer}
          aria-invalid={Boolean(errors?.answer)}
          onChange={(event) => setAnswer(event.target.value)}
        />
        {errors?.answer && <p className="field-error">پاسخ نمی‌تواند خالی باشد.</p>}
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
