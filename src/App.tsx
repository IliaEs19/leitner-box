import { lazy } from 'react'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { Layout } from './components/Layout'
import { AppStoreProvider } from './state/AppStoreProvider'

const DecksPage = lazy(() => import('./pages/DecksPage'))
const DeckPage = lazy(() => import('./pages/DeckPage'))
const AllCardsPage = lazy(() => import('./pages/AllCardsPage'))
const StudyPage = lazy(() => import('./pages/StudyPage'))
const QuizPage = lazy(() => import('./pages/QuizPage'))
const SettingsPage = lazy(() => import('./pages/SettingsPage'))
const NotFoundPage = lazy(() => import('./pages/NotFoundPage'))

function App() {
  return (
    <AppStoreProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<DecksPage />} />
            <Route path="decks/:deckId" element={<DeckPage />} />
            <Route path="cards" element={<AllCardsPage />} />
            <Route path="study" element={<StudyPage />} />
            <Route path="quiz/:deckId" element={<QuizPage />} />
            <Route path="settings" element={<SettingsPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </AppStoreProvider>
  )
}

export default App
