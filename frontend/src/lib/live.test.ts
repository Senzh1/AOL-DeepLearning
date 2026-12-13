import { describe, expect, it } from 'vitest'
import type { Violation } from '../types/api'
import { connectionProblem } from './connection'
import { burstToast, nextBurst } from './live'

const violation: Violation = {
  id: 1,
  camera_id: 'c1',
  camera_name: 'Simpang Lima',
  track_id: 3,
  conf: 0.84,
  created_at: '2026-12-13T02:00:00Z',
  status: 'baru',
  plate: null,
  note: null,
  snapshot_url: '/a.jpg',
  evidence_url: '/b.jpg',
}

describe('violation bursts', () => {
  it('groups violations that arrive while the notice is visible into one message', () => {
    const first = nextBurst({ count: 0, until: 0 }, 1000, 10000)
    const second = nextBurst(first, 5000, 10000)
    const later = nextBurst(second, 20000, 10000)
    expect(first.count).toBe(1)
    expect(second).toEqual({ count: 2, until: 15000 })
    expect(later.count).toBe(1)
    expect(burstToast(first, violation).title).toBe('Pengendara tanpa helm di Simpang Lima')
    expect(burstToast(second, violation).title).toBe('2 pelanggaran baru tanpa helm')
  })
})

describe('connection problems', () => {
  it('stays silent when everything works and names the most serious problem otherwise', () => {
    expect(connectionProblem({ serverDown: false, modelLoaded: true, socketClosed: false })).toBeNull()
    expect(connectionProblem({ serverDown: false, modelLoaded: null, socketClosed: false })).toBeNull()
    expect(connectionProblem({ serverDown: true, modelLoaded: null, socketClosed: true })?.title).toBe('Server tidak terhubung.')
    expect(connectionProblem({ serverDown: false, modelLoaded: false, socketClosed: false })?.canReconnect).toBe(false)
    expect(connectionProblem({ serverDown: false, modelLoaded: true, socketClosed: true })?.title).toBe('Siaran status terputus.')
  })
})
