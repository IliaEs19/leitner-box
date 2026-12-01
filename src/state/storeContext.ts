import { createContext, useContext, type Dispatch } from 'react'
import type { AppAction } from '../domain/appReducer'
import type { StorageIssue } from '../storage/storage'
import type { AppData } from '../types'

export interface AppStore {
  data: AppData
  /** Shared clock for "is this card due"; refreshed on an interval and after every dispatch. */
  now: number
  dispatch: Dispatch<AppAction>
  /** Problems found while reading LocalStorage on startup. */
  storageIssues: StorageIssue[]
  dismissStorageIssues: () => void
  /** True when the last write to LocalStorage failed. */
  saveFailed: boolean
}

export const AppStoreContext = createContext<AppStore | null>(null)

export function useAppStore(): AppStore {
  const store = useContext(AppStoreContext)
  if (!store) throw new Error('useAppStore must be used inside <AppStoreProvider>')
  return store
}
