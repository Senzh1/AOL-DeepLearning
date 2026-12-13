import { NavLink } from 'react-router'
import { NAV_ITEMS } from '../lib/constants'
import type { PendingProps } from '../types/ui'
import { NavGlyph } from './NavGlyph'

export function MobileTabBar({ pending }: PendingProps) {
  return (
    <nav aria-label="Navigasi utama" className="on-dark fixed inset-x-0 bottom-0 z-40 border-t border-band-line bg-band pb-[env(safe-area-inset-bottom)] md:hidden">
      <ul className="grid grid-cols-4">
        {NAV_ITEMS.map((item) => (
          <li key={item.to}>
            <NavLink
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `relative flex h-14 flex-col items-center justify-center gap-1 text-xs ${
                  isActive
                    ? 'font-semibold text-band-ink before:absolute before:inset-x-5 before:top-0 before:h-[3px] before:bg-band-ink'
                    : 'text-band-muted'
                }`
              }
            >
              <NavGlyph to={item.to} />
              <span className="flex items-center gap-1">
                {item.short}
                {item.to === '/pelanggaran' && pending ? (
                  <span className="font-mono font-semibold text-waspada-bright" aria-label={`${pending} menunggu verifikasi`}>
                    {pending}
                  </span>
                ) : null}
              </span>
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  )
}
