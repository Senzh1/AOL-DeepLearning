import { useEffect, useRef, useState } from 'react'
import { DetectionCanvas } from '../components/DetectionCanvas'
import { DetectionList } from '../components/DetectionList'
import { DropZone } from '../components/DropZone'
import { ErrorState } from '../components/ErrorState'
import { PageHeader } from '../components/PageHeader'
import { Skeleton } from '../components/Skeleton'
import { api, ApiError, errorMessage } from '../lib/api'
import { validateImageFile } from '../lib/files'
import { buttonClass, panelClass } from '../lib/ui'
import type { DetectResult } from '../types/api'

export function TestPage() {
  const [file, setFile] = useState<File | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [result, setResult] = useState<DetectResult | null>(null)
  const [error, setError] = useState<{ message: string; network: boolean } | null>(null)
  const [running, setRunning] = useState(false)
  const controllerRef = useRef<AbortController | null>(null)

  useEffect(() => {
    if (!previewUrl) return
    return () => URL.revokeObjectURL(previewUrl)
  }, [previewUrl])

  useEffect(() => () => controllerRef.current?.abort(), [])

  const detect = async (target: File) => {
    controllerRef.current?.abort()
    const controller = new AbortController()
    controllerRef.current = controller
    setRunning(true)
    setError(null)
    setResult(null)
    try {
      const response = await api.detect(target, target.name, controller.signal)
      if (!controller.signal.aborted) setResult(response)
    } catch (err) {
      if (controller.signal.aborted) return
      setError({ message: errorMessage(err), network: err instanceof ApiError && err.isNetwork })
    } finally {
      if (!controller.signal.aborted) setRunning(false)
    }
  }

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
        description="Unggah foto lalu lintas untuk melihat hasil model. Kotak hijau menandai helm, kotak merah menandai pengendara tanpa helm, dan kotak abu putus-putus menandai kepala tanpa helm yang bukan pengendara motor."
      />

      {!file ? (
        <div className="flex flex-col gap-4">
          <DropZone onFile={choose} />
          {error ? <ErrorState title="Gambar tidak dapat diproses" message={error.message} compact /> : null}
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
          <section className={`${panelClass} flex items-center justify-center p-4`} aria-label="Pratinjau gambar">
            {previewUrl ? <DetectionCanvas imageUrl={previewUrl} result={result} alt={`Gambar uji ${file.name}`} /> : null}
          </section>
          <aside className="flex flex-col gap-4">
            <div className={`${panelClass} p-4`}>
              <p className="truncate text-sm font-medium text-ink">{file.name}</p>
              <p className="text-xs text-muted">{(file.size / 1024).toFixed(0)} KB</p>
              <div className="mt-4" aria-live="polite" aria-busy={running}>
                {running ? (
                  <div className="flex flex-col gap-2">
                    <p className="text-sm text-ink-soft">Menganalisis gambar...</p>
                    <Skeleton className="h-5 w-3/4" />
                    <Skeleton className="h-4 w-full" />
                    <Skeleton className="h-10 w-full" />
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
