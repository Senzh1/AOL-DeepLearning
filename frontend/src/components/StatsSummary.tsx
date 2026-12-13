import { Link } from 'react-router'
import { share } from '../lib/stats'
import { STATUS_LABEL } from '../lib/violations'
import type { StatsSummaryProps } from '../types/ui'

export function StatsSummary({ stats }: StatsSummaryProps) {
  const { total, today, by_status: byStatus } = stats
  const decided = byStatus.valid + byStatus.ditolak
  const items = [
    { label: 'Hari ini', value: today, context: 'sejak pukul 00.00', to: '/pelanggaran', tone: 'text-ink' },
    {
      label: STATUS_LABEL.baru,
      value: byStatus.baru,
      context: byStatus.baru > 0 ? 'perlu diperiksa petugas' : 'antrean kosong',
      to: '/pelanggaran?status=baru',
      tone: byStatus.baru > 0 ? 'text-waspada-strong' : 'text-ink',
    },
    { label: STATUS_LABEL.valid, value: byStatus.valid, context: `${share(byStatus.valid, decided)} dari yang sudah diputus`, to: '/pelanggaran?status=valid', tone: 'text-ink' },
    { label: STATUS_LABEL.ditolak, value: byStatus.ditolak, context: `${share(byStatus.ditolak, decided)} deteksi keliru`, to: '/pelanggaran?status=ditolak', tone: 'text-ink' },
  ]

  return (
    <section aria-label="Ringkasan pelanggaran" className="mb-6 flex flex-col gap-6 border-y border-line py-5 lg:flex-row lg:items-end lg:gap-14">
      <div className="shrink-0">
        <p className="text-sm text-muted">Total pelanggaran tercatat</p>
        <Link to="/pelanggaran" className="font-mono text-4xl font-semibold text-ink tabular-nums hover:underline hover:underline-offset-6" aria-label={`Total ${total} pelanggaran, buka tabel`}>
          {total}
        </Link>
        <p className="mt-1 text-sm text-muted">dari semua kamera sejak awal pencatatan</p>
      </div>
      <dl className="grid flex-1 grid-cols-2 gap-x-8 gap-y-5 sm:grid-cols-4 lg:border-l lg:border-line lg:pl-10">
        {items.map((item) => (
          <div key={item.label} className="flex flex-col">
            <dt className="text-sm text-muted">{item.label}</dt>
            <dd>
              <Link
                to={item.to}
                className={`font-mono text-xl font-semibold tabular-nums hover:underline hover:underline-offset-4 ${item.tone}`}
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
