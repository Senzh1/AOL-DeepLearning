import { NavLink } from 'react-router'
import { ServerStatus } from './ServerStatus'

const links = [
  { to: '/', label: 'Monitor', end: true },
  { to: '/riwayat', label: 'Riwayat', end: false },
  { to: '/uji', label: 'Uji Gambar', end: false },
]

export function NavBar() {
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-surface/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl flex-col gap-2 px-4 py-3 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:gap-6">
        <div className="flex items-center justify-between gap-6">
          <NavLink to="/" className="flex items-baseline gap-2 text-ink">
            <span className="text-base font-semibold tracking-tight">Deteksi Asap Dini</span>
            <span className="hidden text-xs text-muted sm:inline">Pemantauan CCTV</span>
          </NavLink>
          <nav aria-label="Navigasi utama">
            <ul className="flex items-center gap-1">
              {links.map((link) => (
                <li key={link.to}>
                  <NavLink
                    to={link.to}
                    end={link.end}
                    className={({ isActive }) =>
                      `relative inline-flex h-9 items-center rounded-control px-3 text-sm font-medium transition-colors duration-150 ${
                        isActive
                          ? 'text-ink after:absolute after:inset-x-3 after:-bottom-[13px] after:h-0.5 after:bg-primary'
                          : 'text-muted hover:bg-sunken hover:text-ink'
                      }`
                    }
                  >
                    {link.label}
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>
        </div>
        <ServerStatus />
      </div>
    </header>
  )
}
