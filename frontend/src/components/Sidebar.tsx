import { Link, NavLink, useLocation } from 'react-router'
import { NAV_ITEMS, VIOLATION_LINKS } from '../lib/constants'
import type { PendingProps } from '../types/ui'
import { HelmetArt } from './HelmetArt'
import { ModelStatus } from './ModelStatus'
import { NavGlyph } from './NavGlyph'

export function Sidebar({ pending }: PendingProps) {
  const { pathname, search } = useLocation()
  const status = new URLSearchParams(search).get('status')

  return (
    <aside className="sticky top-0 z-40 hidden h-dvh w-60 shrink-0 flex-col bg-surface shadow-raised lg:flex">
      <Link to="/" className="flex flex-col items-center px-5 pt-7 pb-6 text-center" aria-label="Tilang Helm, ke halaman monitor">
        <HelmetArt className="h-20 w-auto" />
        <span className="mt-3 text-lg leading-tight font-extrabold text-ink">Tilang Helm</span>
        <span className="text-xs text-muted">Ruang pantau helm pengendara</span>
      </Link>
      <nav aria-label="Navigasi utama" className="min-h-0 flex-1 overflow-y-auto border-t border-line py-3">
        <ul>
          {NAV_ITEMS.map((item) => (
            <li key={item.to}>
              <NavLink
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `relative flex h-12 items-center gap-3.5 px-6 text-sm transition-colors duration-150 focus-visible:-outline-offset-2 ${
                    isActive
                      ? 'font-bold text-ink before:absolute before:inset-y-2 before:left-0 before:w-1 before:bg-primary'
                      : 'font-medium text-ink-soft hover:bg-canvas hover:text-ink'
                  }`
                }
              >
                <span className={item.tone}>
                  <NavGlyph to={item.to} />
                </span>
                {item.label}
                {item.to === '/pelanggaran' && pending ? (
                  <span className="ml-auto text-sm font-bold text-ink tabular-nums" aria-label={`${pending} menunggu verifikasi`}>
                    {pending}
                  </span>
                ) : null}
              </NavLink>
              {item.to === '/pelanggaran' && pathname === '/pelanggaran' ? (
                <ul className="pb-2">
                  {VIOLATION_LINKS.map((link) => (
                    <li key={link.label}>
                      <Link
                        to={link.status ? `/pelanggaran?status=${link.status}` : '/pelanggaran'}
                        aria-current={status === link.status ? 'true' : undefined}
                        className={`flex h-8 items-center pl-[3.625rem] text-sm hover:text-ink focus-visible:-outline-offset-2 ${
                          status === link.status ? 'font-semibold text-primary' : 'text-muted'
                        }`}
                      >
                        {link.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : null}
            </li>
          ))}
        </ul>
      </nav>
      <ModelStatus />
    </aside>
  )
}
