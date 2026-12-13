import { Outlet } from 'react-router'
import { NavBar } from './NavBar'

export function Layout() {
  return (
    <div className="flex min-h-dvh flex-col">
      <NavBar />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
        <Outlet />
      </main>
      <footer className="border-t border-line px-4 py-4 text-center text-xs text-muted sm:px-6">
        Tilang Helm. Deteksi pengendara motor tanpa helm dari CCTV. Setiap temuan diverifikasi petugas sebelum menjadi tilang.
      </footer>
    </div>
  )
}
