import { useEffect, useRef, useState } from 'react'

/**
 * Counts down to `deadline` (epoch ms). Remaining time is always computed from
 * Date.now(), never by counting ticks, so a throttled background tab cannot
 * make the timer fall behind. `onExpire` runs at most once per deadline.
 */
export function useCountdown(deadline: number | null, onExpire: () => void): number | null {
  const [now, setNow] = useState(() => Date.now())
  const onExpireRef = useRef(onExpire)

  useEffect(() => {
    onExpireRef.current = onExpire
  })

  useEffect(() => {
    if (deadline === null) return
    let expired = false

    const check = () => {
      const current = Date.now()
      setNow(current)
      if (!expired && current >= deadline) {
        expired = true
        window.clearInterval(timer)
        onExpireRef.current()
      }
    }

    const timer = window.setInterval(check, 200)
    // Browsers slow intervals down in hidden tabs; re-check as soon as we are visible.
    document.addEventListener('visibilitychange', check)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', check)
    }
  }, [deadline])

  return deadline === null ? null : Math.max(0, deadline - now)
}
