import { useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router'
import { ErrorState } from '../components/ErrorState'
import { PageHeader } from '../components/PageHeader'
import { Pagination } from '../components/Pagination'
import { SearchField } from '../components/SearchField'
import { Select, type SelectOption } from '../components/Select'
import { ViolationDialog } from '../components/ViolationDialog'
import { ViolationTable } from '../components/ViolationTable'
import { useCameras } from '../hooks/useCameras'
import { useDebouncedValue } from '../hooks/useDebouncedValue'
import { useLive } from '../hooks/useLive'
import { useViolations } from '../hooks/useViolations'
import { api, errorMessage } from '../lib/api'
import { buttonClass } from '../lib/ui'
import { STATUS_LABEL, VIOLATION_STATUSES, isViolationStatus, replaceViolation } from '../lib/violations'
import type { Violation } from '../types/api'

const PAGE_SIZE = 25

const statusOptions: SelectOption[] = [
  { value: '', label: 'Semua status' },
  ...VIOLATION_STATUSES.map((status) => ({ value: status, label: STATUS_LABEL[status] })),
]

function readOffset(value: string | null): number {
  const page = Number(value)
  return Number.isInteger(page) && page > 1 ? (page - 1) * PAGE_SIZE : 0
}

export function ViolationsPage() {
  const [params, setParams] = useSearchParams()
  const statusParam = params.get('status')
  const status = isViolationStatus(statusParam) ? statusParam : undefined
  const cameraId = params.get('kamera') ?? undefined
  const q = params.get('q') ?? ''
  const offset = readOffset(params.get('hal'))
  const [search, setSearch] = useState(q)
  const debounced = useDebouncedValue(search, 250)
  const appliedSearch = useRef(debounced)
  const [selected, setSelected] = useState<Violation | null>(null)
  const [incoming, setIncoming] = useState(0)
  const violations = useViolations({ limit: PAGE_SIZE, offset, camera_id: cameraId, status, q: q || undefined })
  const cameras = useCameras(null)
  const { subscribeViolation } = useLive()

  useEffect(() => subscribeViolation(() => setIncoming((value) => value + 1)), [subscribeViolation])

  const update = (changes: Record<string, string | null>) => {
    setParams(
      (current) => {
        const next = new URLSearchParams(current)
        for (const [key, value] of Object.entries(changes)) {
          if (value) next.set(key, value)
          else next.delete(key)
        }
        if (!('hal' in changes)) next.delete('hal')
        return next
      },
      { replace: true },
    )
  }

  useEffect(() => {
    if (appliedSearch.current === debounced) return
    appliedSearch.current = debounced
    const trimmed = debounced.trim()
    setParams(
      (current) => {
        const next = new URLSearchParams(current)
        if (trimmed) next.set('q', trimmed)
        else next.delete('q')
        next.delete('hal')
        return next
      },
      { replace: true },
    )
  }, [debounced, setParams])

  const cameraOptions = useMemo<SelectOption[]>(() => {
    const map = new Map<string, string>()
    for (const camera of cameras.data ?? []) map.set(String(camera.id), camera.name)
    for (const item of violations.data?.items ?? []) {
      const key = String(item.camera_id)
      if (!map.has(key)) map.set(key, item.camera_name || `Kamera ${key}`)
    }
    if (cameraId && !map.has(cameraId)) map.set(cameraId, `Kamera ${cameraId}`)
    return [{ value: '', label: 'Semua kamera' }, ...[...map.entries()].map(([value, label]) => ({ value, label }))]
  }, [cameras.data, violations.data, cameraId])

  const items = violations.data?.items ?? []
  const total = violations.data?.total ?? 0
  const firstLoad = violations.loading && violations.data === undefined
  const filtered = Boolean(status || cameraId || q)
  const cameraLabel = cameraOptions.find((option) => option.value === (cameraId ?? ''))?.label
  const activeFilters = [
    status ? `status ${STATUS_LABEL[status]}` : null,
    cameraId ? `kamera ${cameraLabel}` : null,
    q ? `pencarian "${q}"` : null,
  ].filter(Boolean)

  const clearFilters = () => {
    setSearch('')
    setParams(new URLSearchParams(), { replace: true })
  }

  const refresh = () => {
    setIncoming(0)
    violations.refresh()
  }

  const handleUpdated = (updated: Violation) => {
    violations.setData((current) => (current ? { ...current, items: replaceViolation(current.items, updated) } : current))
    if (status && updated.status !== status) violations.refresh()
  }

  return (
    <>
      <PageHeader
        title="Riwayat pelanggaran"
        description="Setiap pengendara tanpa helm yang terekam masuk ke sini dengan status Menunggu verifikasi. Petugas memeriksa bukti, mengisi nomor polisi, lalu mengesahkan atau menolaknya."
        actions={
          <button type="button" className={buttonClass('secondary')} onClick={refresh} disabled={violations.loading}>
            {violations.loading && !firstLoad ? 'Memuat...' : 'Muat ulang'}
          </button>
        }
      />

      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end">
        <SearchField
          label="Cari nomor polisi atau kamera"
          value={search}
          placeholder="B 1234 XYZ atau nama kamera"
          onChange={setSearch}
          className="sm:w-72"
        />
        <Select
          label="Status"
          value={status ?? ''}
          options={statusOptions}
          onChange={(value) => update({ status: value || null })}
          className="sm:w-56"
        />
        <Select
          label="Kamera"
          value={cameraId ?? ''}
          options={cameraOptions}
          onChange={(value) => update({ kamera: value || null })}
          className="sm:w-60"
        />
        {filtered ? (
          <button type="button" className={buttonClass('ghost')} onClick={clearFilters}>
            Hapus semua filter
          </button>
        ) : null}
      </div>

      {incoming > 0 ? (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-panel border border-alarm-500/40 bg-alarm-50 px-4 py-2.5 text-sm text-alarm-700" role="status">
          <span className="font-medium">{incoming} pelanggaran baru masuk sejak halaman dibuka.</span>
          <button type="button" className={buttonClass('secondary', 'h-8')} onClick={refresh}>
            Tampilkan
          </button>
        </div>
      ) : null}

      {!firstLoad && violations.data && filtered ? (
        <p className="mb-3 text-sm text-muted" aria-live="polite">
          {total} pelanggaran cocok, difilter {activeFilters.join(', ')}.
        </p>
      ) : null}

      {violations.error ? (
        <div className="mb-4">
          <ErrorState
            compact={Boolean(violations.data)}
            message={errorMessage(violations.error)}
            onRetry={violations.refresh}
            retrying={violations.loading}
          />
        </div>
      ) : null}

      {firstLoad || items.length > 0 ? (
        <>
          <ViolationTable items={items} loading={firstLoad} skeletonRows={8} assetUrl={api.assetUrl} onOpen={setSelected} />
          {!firstLoad ? (
            <Pagination
              offset={offset}
              count={items.length}
              total={total}
              pageSize={PAGE_SIZE}
              disabled={violations.loading}
              onChange={(next) => update({ hal: next > 0 ? String(next / PAGE_SIZE + 1) : null })}
            />
          ) : null}
        </>
      ) : violations.data ? (
        <div className="rounded-panel border border-dashed border-line-strong bg-surface px-6 py-10 text-center">
          {filtered ? (
            <>
              <p className="text-sm font-semibold text-ink">Tidak ada pelanggaran yang cocok dengan filter</p>
              <p className="mt-1 text-sm text-muted">Ubah status, kamera atau kata pencarian.</p>
              <button type="button" className={buttonClass('secondary', 'mt-4')} onClick={clearFilters}>
                Hapus semua filter
              </button>
            </>
          ) : offset > 0 ? (
            <>
              <p className="text-sm font-semibold text-ink">Halaman ini kosong</p>
              <button type="button" className={buttonClass('secondary', 'mt-4')} onClick={() => update({ hal: null })}>
                Ke halaman pertama
              </button>
            </>
          ) : (
            <>
              <p className="text-sm font-semibold text-ink">Belum ada pelanggaran tercatat</p>
              <p className="mt-1 text-sm text-muted">
                Pelanggaran muncul di sini saat kamera merekam pengendara motor yang tidak memakai helm.
              </p>
            </>
          )}
        </div>
      ) : null}

      <ViolationDialog key={selected?.id ?? 'kosong'} violation={selected} onClose={() => setSelected(null)} onUpdated={handleUpdated} />
    </>
  )
}
