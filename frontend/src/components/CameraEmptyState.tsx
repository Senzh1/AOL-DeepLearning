import { buttonClass } from '../lib/ui'
import type { CameraEmptyStateProps } from '../types/ui'

export function CameraEmptyState({ onAdd }: CameraEmptyStateProps) {
  return (
    <section className="rounded-panel bg-wall px-6 py-10 text-wall-ink sm:px-10">
      <h2 className="font-display text-xl font-semibold">Dinding kamera masih kosong</h2>
      <p className="mt-2 max-w-2xl text-sm text-wall-muted">
        Tambahkan kamera CCTV lalu lintas. Sistem akan memeriksa setiap pengendara motor dan mencatat yang tidak memakai helm
        sebagai calon tilang untuk diverifikasi petugas.
      </p>
      <dl className="mt-6 grid max-w-3xl gap-6 sm:grid-cols-2">
        <div>
          <dt className="text-sm font-semibold">Dari file video</dt>
          <dd className="mt-1 text-sm text-wall-muted">Simpan rekaman di komputer server, lalu isi sumber dengan path file.</dd>
          <dd className="mt-2">
            <code className="block rounded-control bg-wall-raised px-3 py-2 font-mono text-xs text-wall-ink">data/videos/simpang.mp4</code>
          </dd>
        </div>
        <div>
          <dt className="text-sm font-semibold">Dari kamera CCTV</dt>
          <dd className="mt-1 text-sm text-wall-muted">Gunakan URL RTSP dari NVR atau kamera IP di persimpangan.</dd>
          <dd className="mt-2">
            <code className="block rounded-control bg-wall-raised px-3 py-2 font-mono text-xs break-all text-wall-ink">
              rtsp://admin:sandi@192.168.1.20:554/Streaming/Channels/101
            </code>
          </dd>
        </div>
      </dl>
      <button type="button" className={buttonClass('wall', 'mt-8')} onClick={onAdd}>
        Tambah kamera pertama
      </button>
    </section>
  )
}
