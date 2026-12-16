import { BROWSER_MODE } from '../lib/config'
import { buttonClass } from '../lib/ui'
import type { CameraEmptyStateProps } from '../types/ui'

const SOURCES = BROWSER_MODE
  ? [
      { title: 'Dari file video', text: 'Pilih rekaman MP4 atau WebM dari perangkat ini.', sample: null },
      { title: 'Dari webcam', text: 'Pakai kamera laptop atau webcam USB untuk peragaan langsung.', sample: null },
    ]
  : [
      { title: 'Dari file video', text: 'Simpan rekaman di komputer server, lalu isi sumber dengan path file.', sample: 'data/videos/simpang.mp4' },
      { title: 'Dari kamera CCTV', text: 'Gunakan URL RTSP dari NVR atau kamera IP di persimpangan.', sample: 'rtsp://192.168.1.20:554/Streaming/Channels/101' },
    ]

export function CameraEmptyState({ onAdd }: CameraEmptyStateProps) {
  return (
    <section className="rounded-panel bg-wall px-6 py-10 text-wall-ink sm:px-10">
      <h2 className="font-display text-xl font-semibold">Dinding kamera masih kosong</h2>
      <p className="mt-2 max-w-2xl text-sm text-wall-muted">
        Tambahkan kamera CCTV lalu lintas. Sistem akan memeriksa setiap pengendara motor dan mencatat yang tidak memakai helm
        sebagai calon tilang untuk diverifikasi petugas.
      </p>
      <dl className="mt-6 grid max-w-3xl gap-6 sm:grid-cols-2">
        {SOURCES.map((source) => (
          <div key={source.title}>
            <dt className="text-sm font-semibold">{source.title}</dt>
            <dd className="mt-1 text-sm text-wall-muted">{source.text}</dd>
            {source.sample ? (
              <dd className="mt-2">
                <code className="block rounded-control bg-wall-raised px-3 py-2 font-mono text-xs break-all text-wall-ink">{source.sample}</code>
              </dd>
            ) : null}
          </div>
        ))}
      </dl>
      <button type="button" className={buttonClass('wall', 'mt-8')} onClick={onAdd}>
        Tambah kamera pertama
      </button>
    </section>
  )
}
