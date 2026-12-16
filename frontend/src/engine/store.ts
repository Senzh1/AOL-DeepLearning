import type { Stats, Violation, ViolationPage, ViolationQuery, ViolationStatus, ViolationUpdate } from '../types/api'
import type { NewStoredViolation, StoredViolation } from '../types/engine'
import { MAX_STORED_VIOLATIONS } from './constants'

const STORE = 'violations'
const KEY_INDEX = 'key'
const WIB_OFFSET_MS = 7 * 60 * 60 * 1000

function promisify<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

function wib(iso: string): string {
  return new Date(new Date(iso).getTime() + WIB_OFFSET_MS).toISOString()
}

function cleanPlate(value: string | null): string | null {
  return (value ?? '').toUpperCase().split(/\s+/).filter(Boolean).join(' ') || null
}

function cleanNote(value: string | null): string | null {
  return (value ?? '').trim() || null
}

export class ViolationStore {
  private database: Promise<IDBDatabase> | null = null
  private readonly urls = new Map<string, string>()
  private readonly name: string
  private readonly limit: number

  constructor(name = 'tilang-helm', limit = MAX_STORED_VIOLATIONS) {
    this.name = name
    this.limit = limit
  }

  async add(input: NewStoredViolation): Promise<Violation | null> {
    const store = await this.objects('readwrite')
    if ((await promisify(store.index(KEY_INDEX).count(input.key))) > 0) return null
    const record: Omit<StoredViolation, 'id'> = { ...input, status: 'baru', plate: null, note: null }
    const id = Number(await promisify(store.add(record)))
    await this.prune(store)
    return this.view({ ...record, id })
  }

  async list(query: ViolationQuery = {}): Promise<ViolationPage> {
    const q = query.q?.trim().toLowerCase()
    const rows = (await this.all())
      .filter((row) => !query.camera_id || row.camera_id === String(query.camera_id))
      .filter((row) => !query.status || row.status === query.status)
      .filter((row) => !q || row.camera_name.toLowerCase().includes(q) || (row.plate ?? '').toLowerCase().includes(q))
      .sort((a, b) => b.id - a.id)
    const offset = query.offset ?? 0
    return { items: rows.slice(offset, offset + (query.limit ?? 50)).map((row) => this.view(row)), total: rows.length }
  }

  async update(id: number, patch: ViolationUpdate): Promise<Violation | null> {
    const store = await this.objects('readwrite')
    const record = (await promisify(store.get(id))) as StoredViolation | undefined
    if (!record) return null
    if (patch.status !== undefined) record.status = patch.status
    if (patch.plate !== undefined) record.plate = cleanPlate(patch.plate)
    if (patch.note !== undefined) record.note = cleanNote(patch.note)
    await promisify(store.put(record))
    return this.view(record)
  }

  async countFor(cameraId: string): Promise<number> {
    return (await this.all()).filter((row) => row.camera_id === cameraId).length
  }

  async stats(now = new Date()): Promise<Stats> {
    const rows = await this.all()
    const today = wib(now.toISOString()).slice(0, 10)
    const byStatus: Record<ViolationStatus, number> = { baru: 0, valid: 0, ditolak: 0 }
    const byCamera = new Map<string, { camera_id: string; camera_name: string; count: number }>()
    const byHour = Array.from({ length: 24 }, (_, hour) => ({ hour, count: 0 }))
    let todayCount = 0
    for (const row of rows) {
      const local = wib(row.created_at)
      byStatus[row.status] += 1
      byHour[Number(local.slice(11, 13))].count += 1
      if (local.startsWith(today)) todayCount += 1
      const camera = byCamera.get(row.camera_id) ?? { camera_id: row.camera_id, camera_name: row.camera_name, count: 0 }
      camera.count += 1
      byCamera.set(row.camera_id, camera)
    }
    return {
      total: rows.length,
      today: todayCount,
      by_status: byStatus,
      by_camera: [...byCamera.values()].sort((a, b) => b.count - a.count),
      by_hour: byHour,
    }
  }

  async clear(): Promise<void> {
    await promisify((await this.objects('readwrite')).clear())
    this.urls.forEach((url) => URL.revokeObjectURL(url))
    this.urls.clear()
  }

  private open(): Promise<IDBDatabase> {
    this.database ??= new Promise((resolve, reject) => {
      const request = indexedDB.open(this.name, 1)
      request.onupgradeneeded = () => {
        const store = request.result.createObjectStore(STORE, { keyPath: 'id', autoIncrement: true })
        store.createIndex(KEY_INDEX, 'key', { unique: true })
      }
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(new Error('Penyimpanan browser tidak dapat dibuka. Matikan mode privat lalu coba lagi.'))
    })
    return this.database
  }

  private async objects(mode: IDBTransactionMode): Promise<IDBObjectStore> {
    return (await this.open()).transaction(STORE, mode).objectStore(STORE)
  }

  private async all(): Promise<StoredViolation[]> {
    return promisify((await this.objects('readonly')).getAll()) as Promise<StoredViolation[]>
  }

  private async prune(store: IDBObjectStore): Promise<void> {
    const excess = (await promisify(store.count())) - this.limit
    if (excess <= 0) return
    const oldest = await promisify(store.getAllKeys(null, excess))
    for (const key of oldest) await promisify(store.delete(key))
  }

  private url(name: string, blob: Blob): string {
    const known = this.urls.get(name)
    if (known) return known
    const created = URL.createObjectURL(blob)
    this.urls.set(name, created)
    return created
  }

  private view(row: StoredViolation): Violation {
    return {
      id: row.id,
      camera_id: row.camera_id,
      camera_name: row.camera_name,
      track_id: row.track_id,
      conf: row.conf,
      created_at: row.created_at,
      status: row.status,
      plate: row.plate,
      note: row.note,
      snapshot_url: this.url(`${row.id}-penuh`, row.snapshot),
      evidence_url: this.url(`${row.id}-bukti`, row.evidence),
    }
  }
}
