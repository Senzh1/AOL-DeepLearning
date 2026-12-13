import { BrowserRouter, Route, Routes } from 'react-router'
import { Layout } from './components/Layout'
import { LiveProvider } from './components/LiveProvider'
import { ToastProvider } from './components/ToastProvider'
import { MonitorPage } from './pages/MonitorPage'
import { NotFoundPage } from './pages/NotFoundPage'
import { StatsPage } from './pages/StatsPage'
import { TestPage } from './pages/TestPage'
import { ViolationsPage } from './pages/ViolationsPage'

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <LiveProvider>
          <Routes>
            <Route element={<Layout />}>
              <Route index element={<MonitorPage />} />
              <Route path="pelanggaran" element={<ViolationsPage />} />
              <Route path="statistik" element={<StatsPage />} />
              <Route path="uji" element={<TestPage />} />
              <Route path="*" element={<NotFoundPage />} />
            </Route>
          </Routes>
        </LiveProvider>
      </ToastProvider>
    </BrowserRouter>
  )
}
