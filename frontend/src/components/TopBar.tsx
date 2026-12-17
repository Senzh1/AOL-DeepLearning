import { Link, useLocation } from 'react-router'
import { NAV_ITEMS } from '../lib/constants'
import { Clock } from './Clock'
import { HelmetArt } from './HelmetArt'
import { QuickSearch } from './QuickSearch'

export function TopBar() {
  const { pathname } = useLocation()
  const current = NAV_ITEMS.find((item) => item.to === pathname)

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-6 bg-surface pl-4 shadow-raised sm:pl-6 lg:pl-8">
      <Link to="/" className="flex shrink-0 items-center gap-2.5 lg:hidden" aria-label="Tilang Helm, ke halaman monitor">
        <HelmetArt className="h-8 w-auto" />
        <span className="text-base font-extrabold text-ink">Tilang Helm</span>
      </Link>
      <nav aria-label="Lokasi halaman" className="hidden shrink-0 text-sm lg:block">
        <ol className="flex items-center gap-2.5">
          <li>
            <Link to="/" className="font-bold text-ink hover:text-primary">
              Beranda
            </Link>
          </li>
          <li aria-current="page" className="flex items-center gap-2.5 text-muted">
            <span aria-hidden="true">/</span>
            {current?.label ?? 'Halaman tidak ditemukan'}
          </li>
        </ol>
      </nav>
      {pathname === '/pelanggaran' ? null : <QuickSearch />}
      <div className="ml-auto flex h-full shrink-0 items-stretch">
        <svg viewBox="0 0 72 64" className="hidden h-16 w-[4.5rem] text-vivid-biru sm:block" aria-hidden="true" preserveAspectRatio="none">
          <path d="M0 0c34 0 30 64 73 64V0Z" fill="currentColor" />
        </svg>
        <Clock />
      </div>
    </header>
  )
}
