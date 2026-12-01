import { splitCloze } from '../domain/cloze'

interface ClozeTextProps {
  source: string
  /** The blank to emphasise (the card's answer). Other blanks render as plain text. */
  highlight?: string
}

export function ClozeText({ source, highlight }: ClozeTextProps) {
  return (
    <>
      {splitCloze(source).map((part, index) =>
        part.kind === 'blank' ? (
          <mark key={index} className={part.text === highlight ? 'cloze-blank cloze-blank--active' : 'cloze-blank'}>
            {part.text}
          </mark>
        ) : (
          <span key={index}>{part.text}</span>
        ),
      )}
    </>
  )
}
