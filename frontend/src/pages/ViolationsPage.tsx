import { useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router'
import { ActiveFilters } from '../components/ActiveFilters'
import { ErrorState } from '../components/ErrorState'
import { FilterSheet } from '../components/FilterSheet'
import { PageHeader } from '../components/PageHeader'
import { Pagination } from '../components/Pagination'
import { ResetDataDialog } from '../components/ResetDataDialog'
import { SearchField } from '../components/SearchField'
import { Select } from '../components/Select'
import { ViolationDialog } from '../components/ViolationDialog'
import { ViolationTable } from '../components/ViolationTable'
import { useCameras } from '../hooks/useCameras'
import { useDebouncedValue } from '../hooks/useDebouncedValue'
import { useLive } from '../hooks/useLive'
import { useViolations } from '../hooks/useViolations'
import { errorMessage } from '../lib/api'
import { BROWSER_MODE } from '../lib/config'
import { VIOLATIONS_PAGE_SIZE } from '../lib/constants'
import { buttonClass, panelClass } from '../lib/ui'
import { STATUS_LABEL, VIOLATION_STATUSES, isViolationStatus, replaceViolation } from '../lib/violations'
import type { Violation } from '../types/api'
import type { ActiveFilter, SelectOption } from '../types/ui'

const statusOptions: SelectOption[] = [
  { value: '', label: 'Semua status' },
  ...VIOLATION_STATUSES.map((status) => ({ value: status, label: STATUS_LABEL[status] })),
]

function readOffset(value: string | null): number {
  const page = Number(value)
  return Number.isInteger(page) && page > 1 ? (page - 1) * VIOLATIONS_PAGE_SIZE : 0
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
  const [resetting, setResetting] = useState(false)
  const [sheetOpen, setSheetOpen] = useState(false)
  const violations = useViolations({ limit: VIOLATIONS_PAGE_SIZE, offset, camera_id: cameraId, status, q: q || undefined })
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
  const cameraLabel = cameraOptions.find((option) => option.value === (cameraId ?? ''))?.label

  const clearFilters = () => {
    setSearch('')
    setParams(new URLSearchParams(), { replace: true })
  }

  const activeFilters: ActiveFilter[] = [
    status ? { key: 'status', label: `Status: ${STATUS_LABEL[status]}`, onClear: () => update({ status: null }) } : null,
    cameraId ? { key: 'kamera', label: `Kamera: ${cameraLabel}`, onClear: () => update({ kamera: null }) } : null,
    q
      ? {
          key: 'q',
          label: `Cari: ${q}`,
          onClear: () => {
            setSearch('')
            update({ q: null })
          },
        }
      : null,
  ].filter((item): item is ActiveFilter => item !== null)
  const filtered = activeFilters.length > 0
  const columnFilters = (status ? 1 : 0) + (cameraId ? 1 : 0)

  const refresh = () => {
    setIncoming(0)
    violations.refresh()
  }

  const handleUpdated = (updated: Violation) => {
    violations.setData((current) => (current ? { ...current, items: replaceViolation(current.items, updated) } : current))
    if (status && updated.status !== status) violations.refresh()
  }

  const cameraSelect = (hideLabel: boolean) => (
    <Select label="Filter kamera" hideLabel={hideLabel} value={cameraId ?? ''} options={cameraOptions} onChange={(value) => update({ kamera: value || null })} />
  )
  const statusSelect = (hideLabel: boolean) => (
    <Select label="Filter status" hideLabel={hideLabel} value={status ?? ''} options={statusOptions} onChange={(value) => update({ status: value || null })} />
  )

  const summary = firstLoad
    ? 'Memuat pelanggaran...'
    : filtered
      ? `${total} pelanggaran cocok dengan`
      : `${total} pelanggaran tercatat. Diurutkan dari yang terbaru.`

  return (
    <>
      <PageHeader
        title="Pelanggaran"
        description="Setiap pengendara tanpa helm yang terekam masuk ke sini sebagai Menunggu verifikasi. Periksa bukti, isi nomor polisi, lalu sahkan atau tolak."
        actions={
          <>
          {BROWSER_MODE ? (
            <button type="button" className={buttonClass('ghost')} onClick={() => setResetting(true)}>
              Kosongkan data
            </button>
          ) : null}
          <button type="button" className={buttonClass('secondary')} onClick={refresh} disabled={violations.loading}>
            {violations.loading && !firstLoad ? 'Memuat...' : incoming > 0 ? `Muat ulang, ${incoming} baru` : 'Muat ulang'}
          </button>
          </>
        }
      />

      <ResetDataDialog open={resetting} onClose={() => setResetting(false)} onReset={refresh} />

      {violations.error ? (
        <div className="mb-4">
          <ErrorState compact={Boolean(violations.data)} message={errorMessage(violations.error)} onRetry={violations.refresh} retrying={violations.loading} />
        </div>
      ) : null}

      <section className={`${panelClass} overflow-hidden`} aria-label="Daftar pelanggaran">
        <div className="flex flex-col gap-3 px-4 pt-4 pb-3 sm:flex-row sm:items-end">
          <SearchField
            label="Cari nomor polisi atau nama kamera"
            value={search}
            placeholder="B 1234 XYZ atau nama kamera"
            onChange={setSearch}
            className="sm:w-80"
          />
          <button type="button" className={buttonClass('secondary', 'md:hidden')} onClick={() => setSheetOpen(true)}>
            Filter{columnFilters > 0 ? ` (${columnFilters})` : ''}
          </button>
          <div className="sm:ml-auto sm:pb-2">
            <ActiveFilters summary={summary} filters={activeFilters} onClearAll={clearFilters} />
          </div>
        </div>

        {firstLoad || items.length > 0 ? (
          <div className={violations.loading && !firstLoad ? 'opacity-60 transition-opacity duration-150' : 'transition-opacity duration-150'}>
            <ViolationTable
              items={items}
              loading={firstLoad}
              skeletonRows={8}
              cameraFilter={cameraSelect(true)}
              statusFilter={statusSelect(true)}
              onOpen={setSelected}
            />
          </div>
        ) : null}

        {!firstLoad && items.length > 0 ? (
          <Pagination
            offset={offset}
            count={items.length}
            total={total}
            pageSize={VIOLATIONS_PAGE_SIZE}
            disabled={violations.loading}
            onChange={(next) => update({ hal: next > 0 ? String(next / VIOLATIONS_PAGE_SIZE + 1) : null })}
          />
        ) : null}

        {!firstLoad && items.length === 0 && violations.data ? (
          <div className="border-t border-line px-6 py-12">
            {filtered ? (
              <>
                <p className="font-display text-lg font-semibold text-ink">Tidak ada pelanggaran yang cocok</p>
                <p className="mt-1 text-sm text-muted">Ubah status, kamera atau kata pencarian, atau hapus semua filter.</p>
                <div className="mt-4 flex flex-wrap gap-3">
                  <div className="w-56">{statusSelect(false)}</div>
                  <div className="w-56">{cameraSelect(false)}</div>
                </div>
                <button type="button" className={buttonClass('secondary', 'mt-4')} onClick={clearFilters}>
                  Hapus semua filter
                </button>
              </>
            ) : offset > 0 ? (
              <>
                <p className="font-display text-lg font-semibold text-ink">Halaman ini kosong</p>
                <button type="button" className={buttonClass('secondary', 'mt-4')} onClick={() => update({ hal: null })}>
                  Ke halaman pertama
                </button>
              </>
            ) : (
              <>
                <p className="font-display text-lg font-semibold text-ink">Belum ada pelanggaran tercatat</p>
                <p className="mt-1 text-sm text-muted">Pelanggaran muncul di sini saat kamera merekam pengendara motor yang tidak memakai helm.</p>
              </>
            )}
          </div>
        ) : null}
      </section>

      <FilterSheet open={sheetOpen} onClose={() => setSheetOpen(false)}>
        {statusSelect(false)}
        {cameraSelect(false)}
      </FilterSheet>

      <ViolationDialog key={selected?.id ?? 'kosong'} violation={selected} onClose={() => setSelected(null)} onUpdated={handleUpdated} />
    </>
  )
}
