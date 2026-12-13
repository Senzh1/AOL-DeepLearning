import { NavLink } from 'react-router'
import { NAV_ITEMS } from '../lib/constants'
import type { PendingProps } from '../types/ui'
import { BrandMark } from './BrandMark'
import { Clock } from './Clock'

export function NavBar({ pending }: PendingProps) {
  return (
    <header className="on-dark sticky top-0 z-40 bg-band text-band-ink">
      <div className="mx-auto flex h-14 max-w-[110rem] items-stretch gap-6 px-4 sm:px-6">
        <NavLink to="/" className="flex shrink-0 items-center gap-2.5 self-center rounded-control" aria-label="Tilang Helm, ke halaman monitor">
          <BrandMark />
          <span className="flex flex-col leading-none">
            <span className="font-display text-lg font-semibold">Tilang Helm</span>
            <span className="mt-0.5 hidden text-xs text-band-muted lg:block">Ruang pantau helm pengendara</span>
          </span>
        </NavLink>
        <nav aria-label="Navigasi utama" className="hidden md:flex">
          <ul className="flex items-stretch">
            {NAV_ITEMS.map((item) => (
              <li key={item.to} className="flex">
                <NavLink
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    `relative flex items-center gap-2 px-3.5 text-sm transition-colors duration-150 lg:px-4 ${
                      isActive
                        ? 'bg-band-raised font-semibold text-band-ink after:absolute after:inset-x-0 after:bottom-0 after:h-[3px] after:bg-band-ink'
                        : 'font-medium text-band-muted hover:bg-band-raised/60 hover:text-band-ink'
                    }`
                  }
                >
                  {item.label}
                  {item.to === '/pelanggaran' && pending ? (
                    <span className="font-mono text-xs font-semibold text-waspada-bright tabular-nums" aria-label={`${pending} menunggu verifikasi`}>
                      {pending}
                    </span>
                  ) : null}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
        <div className="ml-auto flex min-w-0 items-center gap-5">
          <Clock />
        </div>
      </div>
    </header>
  )
}
