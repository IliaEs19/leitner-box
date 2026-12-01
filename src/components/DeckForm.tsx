import { useId, useState, type FormEvent } from 'react'
import { validateDeckName, type DeckNameError } from '../domain/decks'
import type { Deck } from '../types'

const ERROR_TEXT: Record<DeckNameError, string> = {
  empty: 'نام مجموعه نمی‌تواند خالی باشد.',
  duplicate: 'مجموعه‌ای با همین نام وجود دارد.',
}

interface DeckFormProps {
  decks: Deck[]
  initialName?: string
  /** Id of the deck being renamed, so its own name does not count as a duplicate. */
  deckId?: string
  submitLabel: string
  onSubmit: (name: string) => void
  onCancel?: () => void
}

export function DeckForm({ decks, initialName = '', deckId, submitLabel, onSubmit, onCancel }: DeckFormProps) {
  const [name, setName] = useState(initialName)
  const [error, setError] = useState<DeckNameError | null>(null)
  const inputId = useId()
  const errorId = useId()

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const validation = validateDeckName(name, decks, deckId)
    setError(validation)
    if (validation) return
    onSubmit(name.trim())
    if (!deckId) setName('')
  }

  return (
    <form className="inline-form" onSubmit={handleSubmit} noValidate>
      <label className="visually-hidden" htmlFor={inputId}>
        نام مجموعه
      </label>
      <input
        id={inputId}
        className="input"
        value={name}
        placeholder="نام مجموعه، مثلا «لغات انگلیسی»"
        maxLength={80}
        autoFocus={Boolean(deckId)}
        aria-invalid={error !== null}
        aria-describedby={error ? errorId : undefined}
        onChange={(event) => {
          setName(event.target.value)
          if (error) setError(null)
        }}
      />
      <button type="submit" className="button button--primary">
        {submitLabel}
      </button>
      {onCancel && (
        <button type="button" className="button button--ghost" onClick={onCancel}>
          انصراف
        </button>
      )}
      {error && (
        <p id={errorId} className="field-error">
          {ERROR_TEXT[error]}
        </p>
      )}
    </form>
  )
}
