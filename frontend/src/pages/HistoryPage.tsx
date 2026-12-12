import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router'
import { Dialog } from '../components/Dialog'
import { ErrorState } from '../components/ErrorState'
import { EventTable } from '../components/EventTable'
import { PageHeader } from '../components/PageHeader'
import { Select, type SelectOption } from '../components/Select'
import { useCameras } from '../hooks/useCameras'
import { useEvents } from '../hooks/useEvents'
import { useLive } from '../hooks/useLive'
import { api, errorMessage } from '../lib/api'
import { CLASS_LABEL, formatConfidence } from '../lib/boxes'
import { filterEvents, mergeEvent, sortNewestFirst, type ClassFilter } from '../lib/events'
import { formatDateTime } from '../lib/format'
import { buttonClass } from '../lib/ui'
import type { DetectionEvent } from '../types/api'

const PAGE_SIZE = 50

const classOptions: SelectOption[] = [
  { value: 'semua', label: 'Semua kelas' },
  { value: 'smoke', label: 'Asap' },
  { value: 'fire', label: 'Api' },
]

function readClass(value: string | null): ClassFilter {
  return value === 'smoke' || value === 'fire' ? value : 'semua'
}

export function HistoryPage() {
  const [params, setParams] = useSearchParams()
  const cameraId = params.get('kamera')
  const cls = readClass(params.get('kelas'))
  const [limit, setLimit] = useState(PAGE_SIZE)
  const [preview, setPreview] = useState<DetectionEvent | null>(null)
  const events = useEvents(limit, cameraId)
  const cameras = useCameras(null)
  const { subscribeAlarm } = useLive()
  const setEvents = events.setData

  useEffect(
    () => subscribeAlarm((event) => setEvents((current) => (current ? mergeEvent(current, event) : current))),
    [subscribeAlarm, setEvents],
  )

  const cameraOptions = useMemo<SelectOption[]>(() => {
    const map = new Map<string, string>()
    for (const camera of cameras.data ?? []) map.set(String(camera.id), camera.name)
    for (const event of events.data ?? []) {
      const key = String(event.camera_id)
      if (!map.has(key)) map.set(key, event.camera_name || `Kamera ${key}`)
    }
    if (cameraId && !map.has(cameraId)) map.set(cameraId, `Kamera ${cameraId}`)
    return [
      { value: '', label: 'Semua kamera' },
      ...[...map.entries()].map(([value, label]) => ({ value, label })),
    ]
  }, [cameras.data, events.data, cameraId])

  const rows = useMemo(
    () => sortNewestFirst(filterEvents(events.data ?? [], cameraId, cls)),
    [events.data, cameraId, cls],
  )

  const updateParam = (key: string, value: string | null) => {
    const next = new URLSearchParams(params)
    if (value) next.set(key, value)
    else next.delete(key)
    setParams(next, { replace: true })
    setLimit(PAGE_SIZE)
  }

  const filtered = cameraId !== null || cls !== 'semua'
  const total = events.data?.length ?? 0
  const firstLoad = events.loading && events.data === undefined
  const canLoadMore = total >= limit
  const snapshotUrl = (event: DetectionEvent) => (event.snapshot_url ? api.assetUrl(event.snapshot_url) : null)
  const cameraLabel = cameraOptions.find((option) => option.value === (cameraId ?? ''))?.label

  return (
    <>
      <PageHeader
        title="Riwayat alarm"
        description="Setiap kali asap atau api terdeteksi berulang, sistem menyimpan snapshot di sini. Data terbaru tampil paling atas."
        actions={
          <button type="button" className={buttonClass('secondary')} onClick={events.refresh} disabled={events.loading}>
            {events.loading && !firstLoad ? 'Memuat...' : 'Muat ulang'}
          </button>
        }
      />

      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end">
        <Select
          label="Kamera"
          value={cameraId ?? ''}
          options={cameraOptions}
          onChange={(value) => updateParam('kamera', value || null)}
          className="sm:w-64"
        />
        <Select
          label="Kelas"
          value={cls}
          options={classOptions}
          onChange={(value) => updateParam('kelas', value === 'semua' ? null : value)}
          className="sm:w-44"
        />
        {filtered ? (
          <button
            type="button"
            className={buttonClass('ghost')}
            onClick={() => {
              setParams(new URLSearchParams(), { replace: true })
              setLimit(PAGE_SIZE)
            }}
          >
            Hapus filter
          </button>
        ) : null}
      </div>

      {!firstLoad && events.data ? (
        <p className="mb-3 text-sm text-muted" aria-live="polite">
          Menampilkan {rows.length} alarm
          {filtered
            ? `, difilter ${[cameraId ? `kamera ${cameraLabel}` : null, cls !== 'semua' ? `kelas ${CLASS_LABEL[cls]}` : null]
                .filter(Boolean)
                .join(' dan ')}`
            : ''}
        </p>
      ) : null}

      {events.error ? (
        <div className="mb-4">
          <ErrorState
            compact={Boolean(events.data)}
            message={errorMessage(events.error)}
            onRetry={events.refresh}
            retrying={events.loading}
          />
        </div>
      ) : null}

      {firstLoad || rows.length > 0 ? (
        <EventTable events={rows} loading={firstLoad} snapshotUrl={snapshotUrl} onOpenSnapshot={setPreview} />
      ) : events.data ? (
        <div className="rounded-panel border border-dashed border-line-strong bg-surface px-6 py-10 text-center">
          {filtered ? (
            <>
              <p className="text-sm font-semibold text-ink">Tidak ada alarm yang cocok dengan filter</p>
              <p className="mt-1 text-sm text-muted">Coba pilih kamera atau kelas lain.</p>
              <button
                type="button"
                className={buttonClass('secondary', 'mt-4')}
                onClick={() => setParams(new URLSearchParams(), { replace: true })}
              >
                Hapus filter
              </button>
            </>
          ) : (
            <>
              <p className="text-sm font-semibold text-ink">Belum ada alarm tercatat</p>
              <p className="mt-1 text-sm text-muted">
                Alarm akan muncul di sini saat kamera mendeteksi asap atau api berulang kali.
              </p>
            </>
          )}
        </div>
      ) : null}

      {!firstLoad && canLoadMore && rows.length > 0 ? (
        <div className="mt-4 flex justify-center">
          <button
            type="button"
            className={buttonClass('secondary')}
            onClick={() => setLimit((value) => value + PAGE_SIZE)}
            disabled={events.loading}
          >
            {events.loading ? 'Memuat...' : 'Muat lebih banyak'}
          </button>
        </div>
      ) : null}

      <Dialog
        open={preview !== null}
        onClose={() => setPreview(null)}
        title={preview ? `${CLASS_LABEL[preview.cls] ?? preview.cls} di ${preview.camera_name}` : 'Snapshot'}
        maxWidth="64rem"
      >
        {preview ? (
          <figure className="flex flex-col gap-3">
            <img
              src={snapshotUrl(preview) ?? ''}
              alt={`Snapshot ${CLASS_LABEL[preview.cls] ?? preview.cls} di ${preview.camera_name}`}
              className="max-h-[70dvh] w-auto max-w-full rounded-control bg-sunken object-contain"
            />
            <figcaption className="flex flex-wrap gap-x-6 gap-y-1 text-sm text-ink-soft">
              <span>{formatDateTime(preview.created_at)}</span>
              <span>Keyakinan {formatConfidence(preview.conf)}</span>
            </figcaption>
          </figure>
        ) : null}
      </Dialog>
    </>
  )
}
