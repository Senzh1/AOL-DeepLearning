import { buttonClass } from '../lib/ui'

export function CameraEmptyState({ onAdd }: { onAdd: () => void }) {
  return (
    <section className="rounded-panel border border-dashed border-line-strong bg-surface px-6 py-10 sm:px-10">
      <h2 className="text-lg font-semibold text-ink">Belum ada kamera yang dipantau</h2>
      <p className="mt-2 max-w-2xl text-sm text-ink-soft">
        Tambahkan kamera CCTV lalu lintas agar sistem mulai memeriksa setiap pengendara motor dan mencatat yang tidak memakai
        helm sebagai calon tilang.
      </p>
      <div className="mt-6 grid gap-6 sm:grid-cols-2">
        <div>
          <h3 className="text-sm font-semibold text-ink">Dari file video</h3>
          <p className="mt-1 text-sm text-muted">Simpan rekaman di komputer server, lalu isi sumber dengan path file tersebut.</p>
          <code className="mt-2 block rounded-control bg-sunken px-3 py-2 font-mono text-xs text-ink-soft">data/videos/simpang.mp4</code>
        </div>
        <div>
          <h3 className="text-sm font-semibold text-ink">Dari kamera CCTV</h3>
          <p className="mt-1 text-sm text-muted">Gunakan URL RTSP dari NVR atau kamera IP di persimpangan.</p>
          <code className="mt-2 block rounded-control bg-sunken px-3 py-2 font-mono text-xs break-all text-ink-soft">
            rtsp://admin:sandi@192.168.1.20:554/Streaming/Channels/101
          </code>
        </div>
      </div>
      <button type="button" className={buttonClass('primary', 'mt-8')} onClick={onAdd}>
        Tambah kamera pertama
      </button>
    </section>
  )
}
