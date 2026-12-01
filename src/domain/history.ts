/**
 * Undo/redo stacks. Each entry keeps the state before and after one action,
 * so undo restores `before` and redo restores `after` exactly.
 */
export interface HistoryEntry<T> {
  before: T
  after: T
}

export interface History<T> {
  past: HistoryEntry<T>[]
  future: HistoryEntry<T>[]
}

export function emptyHistory<T>(): History<T> {
  return { past: [], future: [] }
}

/** A new action makes the old redo branch unreachable, so it is dropped. */
export function record<T>(history: History<T>, entry: HistoryEntry<T>): History<T> {
  return { past: [...history.past, entry], future: [] }
}

export function undo<T>(history: History<T>): { history: History<T>; restore: T } | null {
  const entry = history.past.at(-1)
  if (!entry) return null
  return {
    history: { past: history.past.slice(0, -1), future: [...history.future, entry] },
    restore: entry.before,
  }
}

export function redo<T>(history: History<T>): { history: History<T>; restore: T } | null {
  const entry = history.future.at(-1)
  if (!entry) return null
  return {
    history: { past: [...history.past, entry], future: history.future.slice(0, -1) },
    restore: entry.after,
  }
}
