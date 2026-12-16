import { describe, expect, it } from 'vitest'
import type { ClassName, Detection } from '../types/api'
import { evidenceBox } from './geometry'
import { ViolationTracker } from './tracker'

function head(name: ClassName, x: number, conf = 0.9): Detection {
  return { cls: name === 'helm' ? 0 : 1, name, conf, box: [x, 100, x + 20, 120], rider: true }
}

function tracker(config = {}) {
  return new ViolationTracker({ conf: 0.4, window: 4, minHits: 2, maxMissed: 2, maxJump: 3, ...config })
}

describe('ViolationTracker', () => {
  it('rejects an impossible configuration', () => {
    expect(() => tracker({ window: 3, minHits: 4 })).toThrow()
    expect(() => tracker({ minHits: 0 })).toThrow()
  })

  it('confirms a rider once after enough hits', () => {
    const t = tracker()
    expect(t.update([head('no_helm', 0)])).toMatchObject({ level: 'waspada', violations: [] })
    expect(t.update([head('no_helm', 10)])).toMatchObject({ level: 'pelanggaran', total: 1 })
    for (const x of [20, 30, 40]) expect(t.update([head('no_helm', x)])).toMatchObject({ total: 1, violations: [] })
  })

  it('never flags a rider wearing a helmet', () => {
    const t = tracker()
    for (let x = 0; x < 100; x += 10) expect(t.update([head('helm', x)])).toMatchObject({ level: 'aman', total: 0, helm: 1, riders: 1 })
  })

  it('ignores weak detections', () => {
    expect(tracker().update([head('no_helm', 0, 0.2)])).toMatchObject({ riders: 0, total: 0 })
  })

  it('counts two riders separately and splits far jumps', () => {
    const t = tracker()
    t.update([head('no_helm', 0), head('no_helm', 500)])
    expect(t.update([head('no_helm', 5), head('no_helm', 505)]).total).toBe(2)
    const far = tracker()
    far.update([head('no_helm', 0)])
    expect(far.update([head('no_helm', 400)]).total).toBe(0)
    expect(far.tracks).toHaveLength(2)
  })

  it('survives a short gap and drops a long one', () => {
    const t = tracker()
    t.update([head('no_helm', 0)])
    t.update([])
    expect(t.update([head('no_helm', 10)]).total).toBe(1)
    for (let i = 0; i < 3; i += 1) t.update([])
    expect(t.tracks).toHaveLength(0)
  })

  it('needs enough hits inside the window when the class flickers', () => {
    const t = tracker({ minHits: 3 })
    const names: ClassName[] = ['no_helm', 'helm', 'no_helm', 'helm', 'no_helm', 'no_helm']
    expect(names.map((name, i) => t.update([head(name, i * 5)]).total)).toEqual([0, 0, 0, 0, 0, 1])
  })

  it('keeps the most confident box as evidence', () => {
    const t = tracker()
    t.update([head('no_helm', 0, 0.95)])
    expect(t.update([head('no_helm', 10, 0.6)]).violations[0]).toMatchObject({ conf: 0.95, box: [0, 100, 20, 120] })
  })
})

describe('evidenceBox', () => {
  it('stays inside the frame near the corners', () => {
    expect(evidenceBox([0, 0, 10, 10], 1280, 576)).toEqual([0, 0, 220, 300])
    expect(evidenceBox([1270, 566, 1280, 576], 1280, 576)).toEqual([1060, 276, 1280, 576])
  })
})
