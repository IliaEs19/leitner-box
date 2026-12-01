import { useCallback, useEffect, useState } from 'react'

/**
 * Current time that refreshes on an interval, when the tab becomes visible
 * again, and whenever `refresh` is called (the store calls it after every
 * change, so a card created "now" is immediately due on screen).
 */
export function useNow(intervalMs = 15_000): { now: number; refresh: () => void } {
  const [now, setNow] = useState(() => Date.now())
  const refresh = useCallback(() => setNow(Date.now()), [])

  useEffect(() => {
    const timer = window.setInterval(refresh, intervalMs)
    const onVisibility = () => {
      if (document.visibilityState === 'visible') refresh()
    }
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [intervalMs, refresh])

  return { now, refresh }
}
