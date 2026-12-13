import { useMemo, useState } from 'react'
import { AddCameraDialog } from '../components/AddCameraDialog'
import { CameraEmptyState } from '../components/CameraEmptyState'
import { CameraTile } from '../components/CameraTile'
import { CameraTileSkeleton } from '../components/CameraTileSkeleton'
import { Dialog } from '../components/Dialog'
import { ErrorState } from '../components/ErrorState'
import { PageHeader } from '../components/PageHeader'
import { RecentViolations } from '../components/RecentViolations'
import { Switch } from '../components/Switch'
import { ViolationDialog } from '../components/ViolationDialog'
import { useCameras } from '../hooks/useCameras'
import { useLive } from '../hooks/useLive'
import { useRecentViolations } from '../hooks/useRecentViolations'
import { useToast } from '../hooks/useToast'
import { api, errorMessage } from '../lib/api'
import { buttonClass } from '../lib/ui'
import { replaceViolation } from '../lib/violations'
import type { Camera, Level, Violation } from '../types/api'

export function MonitorPage() {
  const cameras = useCameras(5000)
  const recent = useRecentViolations(8)
  const live = useLive()
  const { push } = useToast()
  const [adding, setAdding] = useState(false)
  const [removing, setRemoving] = useState<Camera | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [selected, setSelected] = useState<Violation | null>(null)

  const list = useMemo(() => cameras.data ?? [], [cameras.data])

  const counts = useMemo(() => {
    const result: Record<Level, number> = { aman: 0, waspada: 0, pelanggaran: 0 }
    for (const camera of list) {
      const level = live.statuses[String(camera.id)]?.level ?? camera.level
      result[level] = (result[level] ?? 0) + 1
    }
    return result
  }, [list, live.statuses])

  const confirmRemove = async () => {
    if (!removing) return
    setDeleting(true)
    try {
      await api.deleteCamera(removing.id)
      cameras.setData((current) => current?.filter((camera) => camera.id !== removing.id))
      push({ tone: 'success', title: `Kamera ${removing.name} dihapus` })
      setRemoving(null)
    } catch (error) {
      push({ tone: 'error', title: 'Kamera gagal dihapus', description: errorMessage(error) })
    } finally {
      setDeleting(false)
    }
  }

  const showError = Boolean(cameras.error)
  const firstLoad = cameras.loading && cameras.data === undefined

  return (
    <>
      <PageHeader
        title="Monitor"
        description="Siaran langsung setiap kamera. Pengendara tanpa helm ditandai otomatis dan masuk ke antrean verifikasi petugas."
        actions={
          <>
            <Switch
              checked={live.soundEnabled}
              onChange={live.setSoundEnabled}
              label="Suara peringatan"
              description={live.soundEnabled ? 'Berbunyi saat ada pelanggaran' : 'Senyap'}
            />
            <button type="button" className={buttonClass('primary')} onClick={() => setAdding(true)}>
              Tambah kamera
            </button>
          </>
        }
      />

      {list.length > 0 ? (
        <p className="mb-5 flex flex-wrap items-baseline gap-x-6 gap-y-1 text-sm text-ink-soft" aria-live="polite">
          {counts.pelanggaran > 0 ? (
            <span className="text-base font-semibold text-alarm-700">{counts.pelanggaran} kamera sedang merekam pelanggaran</span>
          ) : (
            <span className="text-base font-semibold text-aman-700">Tidak ada pelanggaran saat ini</span>
          )}
          <span>{list.length} kamera dipantau</span>
          {counts.waspada > 0 ? <span className="text-waspada-700">{counts.waspada} waspada</span> : null}
        </p>
      ) : null}

      {showError ? (
        <div className="mb-5">
          <ErrorState
            compact={list.length > 0}
            message={list.length > 0 ? `Data kamera terakhir ditampilkan. ${errorMessage(cameras.error)}` : errorMessage(cameras.error)}
            onRetry={cameras.refresh}
            retrying={cameras.loading}
          />
        </div>
      ) : null}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <div>
          {firstLoad ? (
            <div className="grid gap-5 md:grid-cols-2" aria-busy="true" aria-label="Memuat kamera">
              <CameraTileSkeleton />
              <CameraTileSkeleton />
            </div>
          ) : list.length === 0 && !showError ? (
            <CameraEmptyState onAdd={() => setAdding(true)} />
          ) : (
            <div className="grid gap-5 md:grid-cols-2">
              {list.map((camera) => (
                <CameraTile key={String(camera.id)} camera={camera} live={live.statuses[String(camera.id)]} onRemove={setRemoving} />
              ))}
            </div>
          )}
        </div>
        <aside className="xl:sticky xl:top-24 xl:self-start">
          <RecentViolations data={recent.data} loading={recent.loading} error={recent.error} onOpen={setSelected} />
        </aside>
      </div>

      <AddCameraDialog
        open={adding}
        onClose={() => setAdding(false)}
        onCreated={(camera) => {
          cameras.setData((current) => [...(current ?? []).filter((item) => item.id !== camera.id), camera])
          push({ tone: 'success', title: `Kamera ${camera.name} ditambahkan` })
          cameras.refresh()
        }}
      />

      <ViolationDialog
        key={selected?.id ?? 'kosong'}
        violation={selected}
        onClose={() => setSelected(null)}
        onUpdated={(updated) =>
          recent.setData((current) => (current ? { ...current, items: replaceViolation(current.items, updated) } : current))
        }
      />

      <Dialog
        open={removing !== null}
        onClose={() => (deleting ? undefined : setRemoving(null))}
        title="Hapus kamera"
        footer={
          <>
            <button type="button" className={buttonClass('secondary')} onClick={() => setRemoving(null)} disabled={deleting}>
              Batal
            </button>
            <button type="button" className={buttonClass('danger')} onClick={confirmRemove} disabled={deleting}>
              {deleting ? 'Menghapus...' : 'Hapus kamera'}
            </button>
          </>
        }
      >
        <p className="max-w-sm text-sm text-ink-soft">
          Kamera <span className="font-semibold text-ink">{removing?.name}</span> akan berhenti dipantau. Catatan pelanggaran yang
          sudah tersimpan tetap ada.
        </p>
      </Dialog>
    </>
  )
}
