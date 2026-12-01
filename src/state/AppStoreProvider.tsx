import { useEffect, useMemo, useReducer, useState, useSyncExternalStore, type ReactNode } from 'react'
import { appReducer } from '../domain/appReducer'
import { getSaveFailed, setSaveFailed, subscribeSaveStatus } from '../storage/saveStatus'
import { emptyAppData, loadAppData, saveAppData, type LoadResult } from '../storage/storage'
import { AppStoreContext, type AppStore } from './storeContext'

function readInitialData(): LoadResult {
  try {
    return loadAppData(window.localStorage, Date.now())
  } catch {
    // Accessing localStorage itself can throw (e.g. storage disabled by the browser).
    return { data: emptyAppData(), issues: ['storage-unavailable'] }
  }
}

function persist(data: LoadResult['data']): boolean {
  try {
    return saveAppData(window.localStorage, data)
  } catch {
    return false
  }
}

export function AppStoreProvider({ children }: { children: ReactNode }) {
  const [initial] = useState(readInitialData)
  const [data, dispatch] = useReducer(appReducer, initial.data)
  const [storageIssues, setStorageIssues] = useState(initial.issues)
  const saveFailed = useSyncExternalStore(subscribeSaveStatus, getSaveFailed)

  // Save after every change. The first run also writes back repaired data.
  useEffect(() => {
    setSaveFailed(!persist(data))
  }, [data])

  const store = useMemo<AppStore>(
    () => ({
      data,
      dispatch,
      storageIssues,
      dismissStorageIssues: () => setStorageIssues([]),
      saveFailed,
    }),
    [data, storageIssues, saveFailed],
  )

  return <AppStoreContext.Provider value={store}>{children}</AppStoreContext.Provider>
}
