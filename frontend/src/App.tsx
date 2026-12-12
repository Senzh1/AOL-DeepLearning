import { BrowserRouter, Route, Routes } from 'react-router'
import { Layout } from './components/Layout'
import { LiveProvider } from './components/LiveProvider'
import { ToastProvider } from './components/ToastProvider'
import { HistoryPage } from './pages/HistoryPage'
import { MonitorPage } from './pages/MonitorPage'
import { NotFoundPage } from './pages/NotFoundPage'
import { TestPage } from './pages/TestPage'

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <LiveProvider>
          <Routes>
            <Route element={<Layout />}>
              <Route index element={<MonitorPage />} />
              <Route path="riwayat" element={<HistoryPage />} />
              <Route path="uji" element={<TestPage />} />
              <Route path="*" element={<NotFoundPage />} />
            </Route>
          </Routes>
        </LiveProvider>
      </ToastProvider>
    </BrowserRouter>
  )
}
