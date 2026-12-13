import { useEffect, useState } from 'react'
import { DetectionCanvas } from '../components/DetectionCanvas'
import { DetectionList } from '../components/DetectionList'
import { DropZone } from '../components/DropZone'
import { ErrorState } from '../components/ErrorState'
import { PageHeader } from '../components/PageHeader'
import { Skeleton } from '../components/Skeleton'
import { useDetect } from '../hooks/useDetect'
import { validateImageFile } from '../lib/files'
import { buttonClass, panelClass } from '../lib/ui'

export function TestPage() {
  const [file, setFile] = useState<File | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const { result, error, running, detect, setError } = useDetect()

  useEffect(() => {
    if (!previewUrl) return
    return () => URL.revokeObjectURL(previewUrl)
  }, [previewUrl])

  const choose = (next: File) => {
    const invalid = validateImageFile(next)
    if (invalid) {
      setError({ message: invalid, network: false })
      return
    }
    setFile(next)
    setPreviewUrl(URL.createObjectURL(next))
    void detect(next)
  }

  return (
    <>
      <PageHeader
        title="Uji gambar"
        description="Unggah foto lalu lintas untuk melihat hasil model tanpa menyimpan pelanggaran. Cocok untuk memeriksa kamera baru atau peragaan."
      />

      {!file ? (
        <div className="flex flex-col gap-4">
          <DropZone onFile={choose} />
          {error ? <ErrorState title="Gambar tidak dapat diproses" message={error.message} compact /> : null}
        </div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_23rem]">
          <section className="flex min-h-80 items-center justify-center rounded-panel bg-wall p-3 sm:p-4" aria-label="Pratinjau gambar">
            {previewUrl ? <DetectionCanvas imageUrl={previewUrl} result={result} alt={`Gambar uji ${file.name}`} /> : null}
          </section>
          <aside className="flex flex-col gap-4">
            <div className={`${panelClass} p-5`}>
              <div className="flex items-baseline justify-between gap-3">
                <p className="truncate text-sm font-medium text-ink">{file.name}</p>
                <p className="shrink-0 font-mono text-xs text-muted">{(file.size / 1024).toFixed(0)} KB</p>
              </div>
              <div className="mt-4" aria-live="polite" aria-busy={running}>
                {running ? (
                  <div className="flex flex-col gap-2">
                    <p className="text-sm text-ink-soft">Menganalisis gambar...</p>
                    <Skeleton className="h-6 w-3/4" />
                    <Skeleton className="h-4 w-full" />
                    <Skeleton className="h-12 w-full" />
                  </div>
                ) : error ? (
                  <ErrorState
                    title={error.network ? 'Server tidak terhubung' : 'Deteksi gagal'}
                    message={error.message}
                    onRetry={() => void detect(file)}
                    compact
                  />
                ) : result ? (
                  <DetectionList result={result} />
                ) : null}
              </div>
              {!running && result ? (
                <button type="button" className={buttonClass('ghost', 'mt-4 -ml-2')} onClick={() => void detect(file)}>
                  Jalankan ulang
                </button>
              ) : null}
            </div>
            <DropZone onFile={choose} disabled={running} compact />
          </aside>
        </div>
      )}
    </>
  )
}
