import { Link } from 'react-router'
import { buttonClass } from '../lib/ui'

export function NotFoundPage() {
  return (
    <section className="py-16">
      <p className="font-mono text-sm text-muted">404</p>
      <h1 className="mt-2 font-display text-2xl font-semibold text-ink">Halaman tidak ditemukan</h1>
      <p className="mt-2 max-w-md text-sm text-muted">Alamat yang dibuka tidak tersedia. Kembali ke monitor untuk melihat dinding kamera.</p>
      <Link to="/" className={buttonClass('primary', 'mt-6')}>
        Ke halaman monitor
      </Link>
    </section>
  )
}
