import type { ViolationStatus } from '../types/api'
import type { NavItem, WallColumns, WallSource } from '../types/ui'

export const NAV_ITEMS: NavItem[] = [
  { to: '/', label: 'Monitor', short: 'Monitor', end: true, tone: 'text-vivid-hijau' },
  { to: '/pelanggaran', label: 'Pelanggaran', short: 'Pelanggaran', end: false, tone: 'text-alarm-fill' },
  { to: '/statistik', label: 'Statistik', short: 'Statistik', end: false, tone: 'text-vivid-ungu' },
  { to: '/uji', label: 'Uji gambar', short: 'Uji', end: false, tone: 'text-vivid-biru' },
]

export const VIOLATION_LINKS: { status: ViolationStatus | null; label: string }[] = [
  { status: null, label: 'Semua' },
  { status: 'baru', label: 'Menunggu' },
  { status: 'valid', label: 'Sah' },
  { status: 'ditolak', label: 'Ditolak' },
]

export const VIOLATIONS_PAGE_SIZE = 25

export const QUEUE_SIZE = 8

export const VIOLATION_UPDATED_EVENT = 'tilang-helm:pelanggaran-diperbarui'

export const WALL_COLUMN_OPTIONS: { value: WallColumns; label: string }[] = [
  { value: '1', label: '1' },
  { value: '2', label: '2' },
  { value: '3', label: '3' },
]

export const WALL_COLUMNS_KEY = 'tilang-helm:kolom'

export const WALL_SOURCE_OPTIONS: { value: WallSource; label: string }[] = [
  { value: 'contoh', label: 'Video contoh' },
  { value: 'langsung', label: 'CCTV Jakarta' },
]

export const WALL_SOURCE_KEY = 'tilang-helm:sumber'

export const SOUND_KEY = 'tilang-helm:suara'
