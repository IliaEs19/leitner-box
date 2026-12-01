import type { BoxNumber } from '../types'
import { formatNumber } from '../utils/format'

export function BoxBadge({ box }: { box: BoxNumber }) {
  return (
    <span className={`box-badge box-badge--${box}`} title={`جعبه ${formatNumber(box)} از ۵`}>
      جعبه {formatNumber(box)}
    </span>
  )
}
