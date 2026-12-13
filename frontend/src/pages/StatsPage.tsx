import { CameraBars } from '../components/CameraBars'
import { DecisionBar } from '../components/DecisionBar'
import { ErrorState } from '../components/ErrorState'
import { HourChart } from '../components/HourChart'
import { PageHeader } from '../components/PageHeader'
import { Skeleton } from '../components/Skeleton'
import { StatsSummary } from '../components/StatsSummary'
import { useStats } from '../hooks/useStats'
import { errorMessage } from '../lib/api'
import { buttonClass, panelClass } from '../lib/ui'

function StatsSkeleton() {
  return (
    <div aria-hidden="true">
      <div className="mb-6 flex flex-col gap-6 border-y border-line py-5 lg:flex-row lg:items-end lg:gap-14">
        <div className="flex flex-col gap-2">
          <Skeleton className="h-4 w-40" />
          <Skeleton className="h-12 w-28" />
        </div>
        <div className="grid flex-1 grid-cols-2 gap-6 sm:grid-cols-4">
          {Array.from({ length: 4 }, (_, index) => (
            <div key={index} className="flex flex-col gap-2">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-7 w-16" />
            </div>
          ))}
        </div>
      </div>
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <Skeleton className="h-72 w-full" />
        <Skeleton className="h-72 w-full" />
      </div>
    </div>
  )
}

export function StatsPage() {
  const stats = useStats(30000)
  const firstLoad = stats.loading && stats.data === undefined

  return (
    <>
      <PageHeader
        title="Statistik"
        description="Ringkasan pelanggaran helm dari semua kamera. Diperbarui otomatis setiap 30 detik. Pilih angka atau baris untuk membuka tabelnya."
        actions={
          <button type="button" className={buttonClass('secondary')} onClick={stats.refresh} disabled={stats.loading}>
            {stats.loading && !firstLoad ? 'Memuat...' : 'Muat ulang'}
          </button>
        }
      />

      {stats.error ? (
        <div className="mb-6">
          <ErrorState
            compact={Boolean(stats.data)}
            message={stats.data ? `Data terakhir tetap ditampilkan. ${errorMessage(stats.error)}` : errorMessage(stats.error)}
            onRetry={stats.refresh}
            retrying={stats.loading}
          />
        </div>
      ) : null}

      {firstLoad ? <StatsSkeleton /> : null}

      {stats.data ? (
        <>
          <StatsSummary stats={stats.data} />
          <div className="grid gap-5 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
            <section className={`${panelClass} p-5`} aria-labelledby="per-hour-title">
              <h2 id="per-hour-title" className="font-display text-lg font-semibold text-ink">
                Pelanggaran per jam
              </h2>
              <p className="mt-0.5 mb-5 text-sm text-muted">Jumlah kejadian menurut jam dalam sehari. Jam tersibuk ditandai merah.</p>
              <HourChart data={stats.data.by_hour} />
            </section>
            <div className="flex flex-col gap-5">
              <section className={`${panelClass} p-5`} aria-labelledby="decision-title">
                <h2 id="decision-title" className="font-display text-lg font-semibold text-ink">
                  Keputusan petugas
                </h2>
                <p className="mt-0.5 mb-4 text-sm text-muted">Bagian dari seluruh deteksi yang sudah disahkan, ditolak atau masih menunggu.</p>
                <DecisionBar stats={stats.data} />
              </section>
              <section className={`${panelClass} p-5`} aria-labelledby="per-camera-title">
                <h2 id="per-camera-title" className="font-display text-lg font-semibold text-ink">
                  Pelanggaran per kamera
                </h2>
                <p className="mt-0.5 mb-4 text-sm text-muted">Pilih kamera untuk membuka riwayatnya.</p>
                <CameraBars data={stats.data.by_camera} total={stats.data.total} />
              </section>
            </div>
          </div>
        </>
      ) : null}
    </>
  )
}
