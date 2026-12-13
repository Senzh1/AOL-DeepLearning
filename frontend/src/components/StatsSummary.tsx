import { Link } from 'react-router'
import { share } from '../lib/stats'
import { STATUS_LABEL } from '../lib/violations'
import type { Stats } from '../types/api'

interface SummaryItem {
  label: string
  value: number
  context: string
  to: string
  tone?: string
}

export function StatsSummary({ stats }: { stats: Stats }) {
  const { total, today, by_status: byStatus } = stats
  const decided = byStatus.valid + byStatus.ditolak
  const items: SummaryItem[] = [
    { label: 'Hari ini', value: today, context: 'sejak pukul 00.00', to: '/pelanggaran' },
    {
      label: STATUS_LABEL.baru,
      value: byStatus.baru,
      context: byStatus.baru > 0 ? 'perlu diperiksa petugas' : 'antrean kosong',
      to: '/pelanggaran?status=baru',
      tone: byStatus.baru > 0 ? 'text-waspada-700' : undefined,
    },
    { label: STATUS_LABEL.valid, value: byStatus.valid, context: `${share(byStatus.valid, decided)} dari yang diputus`, to: '/pelanggaran?status=valid' },
    {
      label: STATUS_LABEL.ditolak,
      value: byStatus.ditolak,
      context: `${share(byStatus.ditolak, decided)} deteksi keliru`,
      to: '/pelanggaran?status=ditolak',
    },
  ]

  return (
    <section aria-label="Ringkasan pelanggaran" className="mb-8 flex flex-col gap-6 border-b border-line pb-6 lg:flex-row lg:items-end lg:gap-12">
      <Link to="/pelanggaran" className="group block shrink-0">
        <span className="block text-sm text-muted">Total pelanggaran</span>
        <span className="block font-mono text-5xl font-semibold tracking-tight text-ink group-hover:underline group-hover:underline-offset-4">
          {total}
        </span>
        <span className="block text-sm text-muted">seluruh catatan kamera</span>
      </Link>
      <dl className="grid flex-1 grid-cols-2 gap-x-8 gap-y-5 sm:grid-cols-4">
        {items.map((item) => (
          <div key={item.label}>
            <dt className="text-sm text-muted">{item.label}</dt>
            <dd>
              <Link
                to={item.to}
                className={`font-mono text-2xl font-semibold hover:underline hover:underline-offset-4 ${item.tone ?? 'text-ink'}`}
                aria-label={`${item.label} ${item.value}, buka daftar`}
              >
                {item.value}
              </Link>
            </dd>
            <dd className="text-xs text-muted">{item.context}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}
