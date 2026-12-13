import { describe, expect, it } from 'vitest'
import { barPercent, fillHours, hourLabel, peakHour, share, sortCameras } from './stats'

describe('stats helpers', () => {
  it('fills all 24 hours and ignores invalid entries', () => {
    const hours = fillHours([
      { hour: 7, count: 4 },
      { hour: 17, count: 9 },
      { hour: 7, count: 1 },
      { hour: 24, count: 3 },
      { hour: -1, count: 3 },
    ])
    expect(hours).toHaveLength(24)
    expect(hours[7]).toEqual({ hour: 7, count: 5 })
    expect(hours[17].count).toBe(9)
    expect(hours.reduce((sum, entry) => sum + entry.count, 0)).toBe(14)
  })

  it('computes bar widths relative to the maximum', () => {
    expect(barPercent(5, 10)).toBe(50)
    expect(barPercent(10, 10)).toBe(100)
    expect(barPercent(3, 0)).toBe(0)
    expect(barPercent(-1, 10)).toBe(0)
  })

  it('finds the busiest hour', () => {
    expect(peakHour(fillHours([{ hour: 7, count: 2 }, { hour: 17, count: 6 }]))).toEqual({ hour: 17, count: 6 })
    expect(peakHour(fillHours([]))).toBeNull()
    expect(hourLabel(7)).toBe('07.00')
  })

  it('sorts cameras by count then name and computes shares', () => {
    const sorted = sortCameras([
      { camera_id: 1, camera_name: 'B', count: 2 },
      { camera_id: 2, camera_name: 'A', count: 2 },
      { camera_id: 3, camera_name: 'C', count: 5 },
    ])
    expect(sorted.map((row) => row.camera_id)).toEqual([3, 2, 1])
    expect(share(1, 4)).toBe('25%')
    expect(share(1, 0)).toBe('0%')
  })
})
