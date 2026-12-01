/**
 * Tiny external store for "did the last LocalStorage write fail?".
 * The save effect writes here and components read it with useSyncExternalStore,
 * so the effect does not need to call React setState.
 */
let saveFailed = false
const listeners = new Set<() => void>()

export function setSaveFailed(value: boolean): void {
  if (value === saveFailed) return
  saveFailed = value
  for (const listener of listeners) listener()
}

export function getSaveFailed(): boolean {
  return saveFailed
}

export function subscribeSaveStatus(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}
