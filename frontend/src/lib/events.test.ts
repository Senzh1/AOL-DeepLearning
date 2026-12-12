import { describe, expect, it } from 'vitest'
import type { DetectionEvent } from '../types/api'
import { filterEvents, mergeEvent, sortNewestFirst } from './events'

const make = (id: number, camera: string, cls: 'smoke' | 'fire', created: string): DetectionEvent => ({
  id,
  camera_id: camera,
  camera_name: camera,
  cls,
  conf: 0.8,
  created_at: created,
  snapshot_url: null,
})

const list = [
  make(1, 'a', 'smoke', '2026-12-01T10:00:00Z'),
  make(2, 'b', 'fire', '2026-12-03T10:00:00Z'),
  make(3, 'a', 'fire', '2026-12-02T10:00:00Z'),
]

describe('events helpers', () => {
  it('sorts newest first', () => {
    expect(sortNewestFirst(list).map((e) => e.id)).toEqual([2, 3, 1])
  })

  it('filters by camera and class', () => {
    expect(filterEvents(list, 'a', 'semua').map((e) => e.id)).toEqual([1, 3])
    expect(filterEvents(list, null, 'fire').map((e) => e.id)).toEqual([2, 3])
    expect(filterEvents(list, 'a', 'fire').map((e) => e.id)).toEqual([3])
  })

  it('prepends new events once', () => {
    const incoming = make(4, 'b', 'smoke', '2026-12-04T10:00:00Z')
    const merged = mergeEvent(list, incoming)
    expect(merged[0].id).toBe(4)
    expect(mergeEvent(merged, incoming)).toBe(merged)
  })
})
