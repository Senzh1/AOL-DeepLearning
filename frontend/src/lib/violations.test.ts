import { describe, expect, it } from 'vitest'
import type { Violation } from '../types/api'
import { isLevel, LEVEL_LABEL, toLevel } from './levels'
import {
  STATUS_LABEL,
  formatPlate,
  isViolationStatus,
  mergeViolation,
  normalizePlate,
  pageRange,
  replaceViolation,
  validatePlate,
} from './violations'

const make = (id: number, status: Violation['status'] = 'baru'): Violation => ({
  id,
  camera_id: 'c1',
  camera_name: 'Simpang Lima',
  track_id: id * 10,
  conf: 0.8,
  created_at: '2026-12-13T02:00:00Z',
  status,
  plate: null,
  note: null,
  snapshot_url: `/snapshots/${id}.jpg`,
  evidence_url: `/snapshots/${id}_crop.jpg`,
})

describe('status mapping', () => {
  it('labels statuses for officers', () => {
    expect(STATUS_LABEL).toEqual({ baru: 'Menunggu verifikasi', valid: 'Sah', ditolak: 'Ditolak' })
  })

  it('recognizes only known statuses', () => {
    expect(isViolationStatus('baru')).toBe(true)
    expect(isViolationStatus('valid')).toBe(true)
    expect(isViolationStatus('ditolak')).toBe(true)
    expect(isViolationStatus('alarm')).toBe(false)
    expect(isViolationStatus(null)).toBe(false)
  })
})

describe('level mapping', () => {
  it('labels camera levels and falls back to aman', () => {
    expect(LEVEL_LABEL.pelanggaran).toBe('Pelanggaran')
    expect(isLevel('waspada')).toBe(true)
    expect(isLevel('alarm')).toBe(false)
    expect(toLevel('pelanggaran')).toBe('pelanggaran')
    expect(toLevel('lain')).toBe('aman')
  })
})

describe('plates', () => {
  it('uppercases and strips unexpected characters while typing', () => {
    expect(normalizePlate('b 1234-xyz')).toBe('B 1234XYZ')
    expect(normalizePlate('  ad   1  ')).toBe('AD 1 ')
  })

  it('formats plates with single spaces between parts', () => {
    expect(formatPlate('b1234xyz')).toBe('B 1234 XYZ')
    expect(formatPlate('AD 1')).toBe('AD 1')
    expect(formatPlate('ABC')).toBe('ABC')
  })

  it('validates Indonesian plate numbers', () => {
    expect(validatePlate('')).toMatch(/wajib/)
    expect(validatePlate('B 1234 XYZ')).toBeNull()
    expect(validatePlate('d1a')).toBeNull()
    expect(validatePlate('12345')).toMatch(/Format/)
    expect(validatePlate('B 12345 XYZ')).toMatch(/Format/)
  })
})

describe('list helpers', () => {
  it('prepends new violations once and caps the list', () => {
    const list = [make(2), make(1)]
    const merged = mergeViolation(list, make(3), 2)
    expect(merged.map((item) => item.id)).toEqual([3, 2])
    expect(mergeViolation(merged, make(3))).toBe(merged)
  })

  it('replaces an updated violation in place', () => {
    const list = [make(1), make(2)]
    const updated = { ...make(2, 'valid'), plate: 'B 1 A' }
    expect(replaceViolation(list, updated)).toEqual([list[0], updated])
  })

  it('describes the visible range', () => {
    expect(pageRange(0, 25, 60)).toBe('1 sampai 25 dari 60')
    expect(pageRange(50, 10, 60)).toBe('51 sampai 60 dari 60')
    expect(pageRange(0, 0, 0)).toBe('0 dari 0')
  })
})
