import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import { EmptyState } from '../components/EmptyState'
import {
  currentQuizItem,
  nextQuizQuestion,
  startQuiz,
  submitQuizAnswer,
  type QuizState,
} from '../domain/quiz'
import { useAppStore } from '../state/storeContext'
import { formatNumber } from '../utils/format'
import '../styles/study.css'

export default function QuizPage() {
  const { deckId } = useParams()
  const { data } = useAppStore()
  // The quiz is local to this page and never dispatched to the store.
  const [quiz, setQuiz] = useState<QuizState | null>(null)

  const deck = data.decks.find((item) => item.id === deckId)
  if (!deck) {
    return (
      <EmptyState
        title="این مجموعه پیدا نشد"
        action={
          <Link to="/" className="button button--primary">
            بازگشت به مجموعه‌ها
          </Link>
        }
      />
    )
  }

  const deckCards = data.cards.filter((card) => card.deckId === deck.id)

  if (!quiz) {
    return (
      <div className="study">
        <Link to={`/decks/${deck.id}`} className="back-link">
          → {deck.name}
        </Link>
        <h1 className="page__title">آزمون نوشتاری</h1>
        {deckCards.length === 0 ? (
          <EmptyState title="این مجموعه کارتی ندارد">برای آزمون اول کارت اضافه کنید.</EmptyState>
        ) : (
          <section className="panel">
            <p>
              {formatNumber(deckCards.length)} سوال از مجموعه «{deck.name}». پاسخ هر سوال را تایپ کنید؛ فاصله‌های اول و
              آخر و بزرگی و کوچکی حروف انگلیسی مهم نیست.
            </p>
            <p className="muted">این آزمون فقط برای تمرین است و جعبه و زمان مرور کارت‌ها را تغییر نمی‌دهد.</p>
            <div className="form-actions">
              <button type="button" className="button button--primary" onClick={() => setQuiz(startQuiz(deckCards))}>
                شروع آزمون
              </button>
            </div>
          </section>
        )}
      </div>
    )
  }

  if (quiz.phase === 'done') {
    const mistakes = quiz.results.filter((result) => !result.correct)
    const correct = quiz.results.length - mistakes.length
    return (
      <section className="summary">
        <h1 className="page__title">نتیجه آزمون</h1>
        <p className="muted">مجموعه «{deck.name}»</p>
        <dl className="stat-grid">
          <div className="stat stat--success">
            <dt>پاسخ درست</dt>
            <dd>{formatNumber(correct)}</dd>
          </div>
          <div className="stat stat--danger">
            <dt>پاسخ غلط</dt>
            <dd>{formatNumber(mistakes.length)}</dd>
          </div>
        </dl>

        {mistakes.length > 0 ? (
          <>
            <h2 className="section-title">اشتباه‌ها</h2>
            <ul className="mistake-list">
              {mistakes.map((mistake) => (
                <li key={mistake.cardId} className="mistake">
                  <p className="mistake__question">{mistake.question}</p>
                  <p>
                    پاسخ شما: <span className="text-danger">{mistake.userAnswer.trim() || '(خالی)'}</span>
                  </p>
                  <p>
                    جواب درست: <strong>{mistake.answer}</strong>
                  </p>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p className="text-accent">همه پاسخ‌ها درست بود!</p>
        )}

        <div className="form-actions">
          <button type="button" className="button button--primary" onClick={() => setQuiz(startQuiz(deckCards))}>
            آزمون دوباره
          </button>
          <Link to={`/decks/${deck.id}`} className="button">
            بازگشت به مجموعه
          </Link>
        </div>
      </section>
    )
  }

  return <QuizQuestion key={quiz.index} quiz={quiz} deckName={deck.name} onChange={setQuiz} />
}

interface QuizQuestionProps {
  quiz: QuizState
  deckName: string
  onChange: (quiz: QuizState) => void
}

function QuizQuestion({ quiz, deckName, onChange }: QuizQuestionProps) {
  const [input, setInput] = useState('')
  const inputId = useId()
  const nextRef = useRef<HTMLButtonElement>(null)
  const item = currentQuizItem(quiz)
  const result = quiz.phase === 'feedback' ? quiz.results.at(-1) : undefined

  useEffect(() => {
    if (quiz.phase === 'feedback') nextRef.current?.focus()
  }, [quiz.phase])

  if (!item || quiz.phase === 'done') return null

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    onChange(submitQuizAnswer(quiz, input))
  }

  return (
    <div className="study">
      <header className="study__bar">
        <div>
          <p className="study__deck">آزمون نوشتاری · {deckName}</p>
          <p className="muted">
            سوال {formatNumber(quiz.index + 1)} از {formatNumber(quiz.items.length)}
          </p>
        </div>
      </header>

      <article className="study-card">
        <div className="study-card__face">
          <p className="study-card__label">سوال</p>
          <p className="study-card__text">{item.question}</p>
        </div>

        <form className="quiz-form" onSubmit={handleSubmit}>
          <label className="visually-hidden" htmlFor={inputId}>
            پاسخ شما
          </label>
          <input
            id={inputId}
            className="input"
            value={input}
            placeholder="پاسخ را بنویسید…"
            autoComplete="off"
            autoFocus
            readOnly={quiz.phase === 'feedback'}
            onChange={(event) => setInput(event.target.value)}
          />
          {quiz.phase === 'answering' && (
            <button type="submit" className="button button--primary">
              ثبت پاسخ
            </button>
          )}
        </form>

        {result && (
          <div className={result.correct ? 'quiz-feedback quiz-feedback--correct' : 'quiz-feedback quiz-feedback--wrong'} role="status">
            <p className="quiz-feedback__title">{result.correct ? 'درست است' : 'نادرست است'}</p>
            <p>
              جواب درست: <strong>{result.answer}</strong>
            </p>
            <button ref={nextRef} type="button" className="button button--primary" onClick={() => onChange(nextQuizQuestion(quiz))}>
              {quiz.index + 1 < quiz.items.length ? 'سوال بعدی' : 'دیدن نتیجه'}
            </button>
          </div>
        )}
      </article>
    </div>
  )
}
