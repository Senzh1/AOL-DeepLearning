import { lazy, Suspense } from 'react'
import { BrowserRouter, Route, Routes } from 'react-router'
import { Layout } from './components/Layout'
import { LiveProvider } from './components/LiveProvider'
import { PageSkeleton } from './components/PageSkeleton'
import { ToastProvider } from './components/ToastProvider'
import { MonitorPage } from './pages/MonitorPage'
import { NotFoundPage } from './pages/NotFoundPage'

const ViolationsPage = lazy(() => import('./pages/ViolationsPage').then((module) => ({ default: module.ViolationsPage })))
const StatsPage = lazy(() => import('./pages/StatsPage').then((module) => ({ default: module.StatsPage })))
const TestPage = lazy(() => import('./pages/TestPage').then((module) => ({ default: module.TestPage })))

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <LiveProvider>
          <Routes>
            <Route element={<Layout />}>
              <Route index element={<MonitorPage />} />
              <Route path="pelanggaran" element={<Suspense fallback={<PageSkeleton />}><ViolationsPage /></Suspense>} />
              <Route path="statistik" element={<Suspense fallback={<PageSkeleton />}><StatsPage /></Suspense>} />
              <Route path="uji" element={<Suspense fallback={<PageSkeleton />}><TestPage /></Suspense>} />
              <Route path="*" element={<NotFoundPage />} />
            </Route>
          </Routes>
        </LiveProvider>
      </ToastProvider>
    </BrowserRouter>
  )
}
