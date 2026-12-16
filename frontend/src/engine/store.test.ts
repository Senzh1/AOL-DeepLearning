import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ViolationStore } from './store'

let sequence = 0

function violation(key: string, cameraId = 'a', createdAt = '2026-12-16T01:00:00.000Z') {
  return {
    key,
    camera_id: cameraId,
    camera_name: `Jalan ${cameraId}`,
    track_id: 1,
    conf: 0.9,
    created_at: createdAt,
    snapshot: new Blob(['s']),
    evidence: new Blob(['e']),
  }
}

describe('ViolationStore', () => {
  let store: ViolationStore

  beforeEach(() => {
    let url = 0
    URL.createObjectURL = vi.fn(() => `blob:${(url += 1)}`)
    URL.revokeObjectURL = vi.fn()
    sequence += 1
    store = new ViolationStore(`uji-${sequence}`, 3)
  })

  it('records each violation once', async () => {
    expect(await store.add(violation('a:1'))).toMatchObject({ status: 'baru', plate: null })
    expect(await store.add(violation('a:1'))).toBeNull()
    expect((await store.list()).total).toBe(1)
  })

  it('keeps only the newest records', async () => {
    for (const key of ['1', '2', '3', '4']) await store.add(violation(key))
    const page = await store.list()
    expect(page.items.map((item) => item.id)).toEqual([4, 3, 2])
  })

  it('verifies, cleans the plate and filters', async () => {
    const saved = await store.add(violation('1', 'a'))
    await store.add(violation('2', 'b'))
    const updated = await store.update(saved!.id, { status: 'valid', plate: ' b 1234  xyz ', note: '  ' })
    expect(updated).toMatchObject({ status: 'valid', plate: 'B 1234 XYZ', note: null })
    expect((await store.list({ status: 'baru' })).total).toBe(1)
    expect((await store.list({ q: '1234' })).total).toBe(1)
    expect((await store.list({ camera_id: 'b' })).total).toBe(1)
    expect((await store.list({ limit: 1, offset: 1 })).items).toHaveLength(1)
    expect(await store.update(999, { status: 'valid' })).toBeNull()
  })

  it('groups statistics by western Indonesia time', async () => {
    await store.add(violation('1', 'a', '2026-12-15T18:30:00.000Z'))
    await store.add(violation('2', 'a', '2026-12-15T10:00:00.000Z'))
    const stats = await store.stats(new Date('2026-12-16T02:00:00.000Z'))
    expect(stats).toMatchObject({ total: 2, today: 1, by_status: { baru: 2, valid: 0, ditolak: 0 } })
    expect(stats.by_hour[1].count).toBe(1)
    expect(stats.by_hour[17].count).toBe(1)
    expect(stats.by_camera).toEqual([{ camera_id: 'a', camera_name: 'Jalan a', count: 2 }])
  })

  it('clears everything and allows recording again', async () => {
    await store.add(violation('1'))
    await store.clear()
    expect((await store.list()).total).toBe(0)
    expect(await store.add(violation('1'))).not.toBeNull()
  })
})
