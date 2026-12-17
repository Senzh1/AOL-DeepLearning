import { useMemo, useState } from 'react'
import { AddCameraDialog } from '../components/AddCameraDialog'
import { CameraEmptyState } from '../components/CameraEmptyState'
import { CameraViewer } from '../components/CameraViewer'
import { CameraWall } from '../components/CameraWall'
import { CameraWallSkeleton } from '../components/CameraWallSkeleton'
import { ErrorState } from '../components/ErrorState'
import { MonitorSummary } from '../components/MonitorSummary'
import { PageHeader } from '../components/PageHeader'
import { RemoveCameraDialog } from '../components/RemoveCameraDialog'
import { SegmentedControl } from '../components/SegmentedControl'
import { Switch } from '../components/Switch'
import { VerificationQueue } from '../components/VerificationQueue'
import { ViolationDialog } from '../components/ViolationDialog'
import { useCameras } from '../hooks/useCameras'
import { useLive } from '../hooks/useLive'
import { useRecentViolations } from '../hooks/useRecentViolations'
import { useStoredChoice } from '../hooks/useStoredChoice'
import { engine } from '../engine/engine'
import { errorMessage } from '../lib/api'
import { QUEUE_SIZE, WALL_COLUMN_OPTIONS, WALL_COLUMNS_KEY, WALL_SOURCE_KEY, WALL_SOURCE_OPTIONS } from '../lib/constants'
import { buttonClass } from '../lib/ui'
import { replaceViolation } from '../lib/violations'
import type { Camera, Violation } from '../types/api'
import type { WallColumns, WallSource } from '../types/ui'

const SOURCE_VALUES = WALL_SOURCE_OPTIONS.map((option) => option.value)

const COLUMN_VALUES = WALL_COLUMN_OPTIONS.map((option) => option.value)

export function MonitorPage() {
  const cameras = useCameras(5000)
  const queue = useRecentViolations(QUEUE_SIZE, 'baru')
  const live = useLive()
  const [columns, setColumns] = useStoredChoice<WallColumns>(WALL_COLUMNS_KEY, COLUMN_VALUES, '2')
  const [source, setSource] = useStoredChoice<WallSource>(WALL_SOURCE_KEY, SOURCE_VALUES, 'contoh')
  const [adding, setAdding] = useState(false)
  const [removing, setRemoving] = useState<Camera | null>(null)
  const [selected, setSelected] = useState<Violation | null>(null)
  const [watching, setWatching] = useState<Camera | null>(null)

  const list = useMemo(() => cameras.data ?? [], [cameras.data])
  const showError = Boolean(cameras.error)
  const firstLoad = cameras.loading && cameras.data === undefined

  const changeSource = async (next: WallSource) => {
    if (next === source) return
    setSource(next)
    setWatching(null)
    cameras.setData(() => [])
    await engine?.showSource(next)
    cameras.refresh()
  }

  const handleUpdated = (updated: Violation) => {
    queue.setData((current) => {
      if (!current) return current
      if (updated.status === 'baru') return { ...current, items: replaceViolation(current.items, updated) }
      const items = current.items.filter((item) => item.id !== updated.id)
      return { items, total: Math.max(0, current.total - (items.length < current.items.length ? 1 : 0)) }
    })
    queue.refresh()
  }

  return (
    <>
      <PageHeader
        title="Monitor"
        description="Siaran langsung semua kamera. Pengendara tanpa helm ditandai otomatis lalu masuk antrean verifikasi petugas."
        actions={
          <>
            {engine ? <SegmentedControl label="Sumber" value={source} options={WALL_SOURCE_OPTIONS} onChange={(next) => void changeSource(next)} /> : null}
            <SegmentedControl label="Kolom" value={columns} options={WALL_COLUMN_OPTIONS} onChange={setColumns} />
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

      {list.length > 0 ? <MonitorSummary cameras={list} statuses={live.statuses} pending={queue.data?.total} /> : null}

      {showError ? (
        <div className="mb-5">
          <ErrorState
            compact={list.length > 0}
            message={list.length > 0 ? `Data kamera terakhir tetap ditampilkan. ${errorMessage(cameras.error)}` : errorMessage(cameras.error)}
            onRetry={cameras.refresh}
            retrying={cameras.loading}
          />
        </div>
      ) : null}

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="min-w-0">
          {firstLoad ? <CameraWallSkeleton columns={columns} /> : null}
          {!firstLoad && list.length === 0 && !showError ? <CameraEmptyState onAdd={() => setAdding(true)} /> : null}
          {list.length > 0 ? <CameraWall cameras={list} statuses={live.statuses} columns={columns} onOpen={setWatching} onRemove={setRemoving} /> : null}
        </div>
        <aside className="xl:sticky xl:top-20 xl:self-start">
          <VerificationQueue data={queue.data} loading={queue.loading} error={queue.error} onOpen={setSelected} />
        </aside>
      </div>

      <AddCameraDialog
        open={adding}
        onClose={() => setAdding(false)}
        onCreated={(camera) => {
          cameras.setData((current) => [...(current ?? []).filter((item) => item.id !== camera.id), camera])
          cameras.refresh()
        }}
      />

      <CameraViewer camera={watching} live={watching ? live.statuses[String(watching.id)] : undefined} onClose={() => setWatching(null)} />

      <RemoveCameraDialog
        camera={removing}
        onClose={() => setRemoving(null)}
        onRemoved={(camera) => cameras.setData((current) => current?.filter((item) => item.id !== camera.id))}
      />

      <ViolationDialog key={selected?.id ?? 'kosong'} violation={selected} onClose={() => setSelected(null)} onUpdated={handleUpdated} />
    </>
  )
}
