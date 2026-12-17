import { useStats } from '../hooks/useStats'
import { ratio, summarizeWall, wallHeadline } from '../lib/monitor'
import type { MonitorSummaryProps } from '../types/ui'
import { CctvArt } from './CctvArt'
import { HelmetArt } from './HelmetArt'
import { HighlightCard } from './HighlightCard'
import { RiderArt } from './RiderArt'

export function MonitorSummary({ cameras, statuses, pending }: MonitorSummaryProps) {
  const stats = useStats(10000)
  const wall = summarizeWall(cameras, statuses)
  const total = Math.max(stats.data?.total ?? 0, pending ?? 0)
  const decided = total - (pending ?? total)
  const helmed = Math.max(0, wall.riders - wall.noHelm)
  const alarming = wall.levels.pelanggaran > 0

  return (
    <section aria-label="Ringkasan monitor" className="mb-8">
      <h2 aria-live="polite" className={`mb-11 text-lg font-bold ${alarming ? 'text-alarm-strong' : 'text-ink'}`}>
        {wallHeadline(wall, cameras.length)}
      </h2>
      <div className="grid gap-x-5 gap-y-11 md:grid-cols-3">
        <HighlightCard
          tone="biru"
          value={pending === undefined ? '-' : String(pending)}
          title="Menunggu verifikasi"
          detail={pending ? 'Periksa bukti sekarang' : 'Antrean sudah kosong'}
          progress={ratio(decided, total)}
          start={`${decided} sudah diputus`}
          end={`${total} tercatat`}
          to="/pelanggaran?status=baru"
          art={<HelmetArt className="h-28 w-auto md:h-20 2xl:h-28" />}
        />
        <HighlightCard
          tone="ungu"
          value={String(wall.riders)}
          title="Pengendara di layar"
          detail={wall.noHelm > 0 ? `${wall.noHelm} tanpa helm` : 'Tidak ada yang tanpa helm'}
          progress={ratio(helmed, wall.riders)}
          start={`${helmed} pakai helm`}
          end={wall.riders > 0 ? `${Math.round(ratio(helmed, wall.riders) * 100)}% patuh` : 'Jalan kosong'}
          art={<RiderArt className="h-32 w-auto md:h-22 2xl:h-32" />}
        />
        <HighlightCard
          tone="hijau"
          value={String(wall.running)}
          title="Kamera berjalan"
          detail={wall.running === cameras.length ? 'Semua siaran tersambung' : `${cameras.length - wall.running} siaran terputus`}
          progress={ratio(wall.running, cameras.length)}
          start={`${wall.running} tersambung`}
          end={`${cameras.length} terpasang`}
          art={<CctvArt className="h-28 w-auto md:h-20 2xl:h-28" />}
        />
      </div>
    </section>
  )
}
