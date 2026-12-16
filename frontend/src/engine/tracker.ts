import type { Box, Detection, Level } from '../types/api'
import type { ConfirmedViolation, FrameStatus, Track, TrackerConfig } from '../types/engine'
import { TRACKER_CONFIG } from './constants'
import { centerDistance, iou } from './geometry'

export function matchScore(trackBox: Box, box: Box, maxJump: number): number | null {
  const overlap = iou(trackBox, box)
  if (overlap > 0) return 1 + overlap
  const size = Math.max(trackBox[2] - trackBox[0], trackBox[3] - trackBox[1], box[2] - box[0], box[3] - box[1], 1)
  const distance = centerDistance(trackBox, box) / size
  if (distance > maxJump) return null
  return 1 - distance / (maxJump + 1)
}

function hits(track: Track): number {
  return track.history.filter(Boolean).length
}

export class ViolationTracker {
  tracks: Track[] = []
  private nextId = 1
  private total = 0
  private readonly config: TrackerConfig

  constructor(config: TrackerConfig = TRACKER_CONFIG) {
    if (config.minHits <= 0 || config.minHits > config.window) throw new Error('minHits harus di antara 1 dan window')
    this.config = config
  }

  reset(): void {
    this.tracks = []
    this.nextId = 1
    this.total = 0
  }

  update(detections: Detection[]): FrameStatus {
    const heads = detections.filter((detection) => detection.conf >= this.config.conf)
    const assigned = this.associate(heads)
    const matched = new Set(assigned.values())
    this.tracks.forEach((track, index) => {
      const head = assigned.get(index)
      if (head === undefined) track.missed += 1
      else this.observe(track, heads[head])
    })
    heads.forEach((head, index) => {
      if (matched.has(index)) return
      const track: Track = { id: this.nextId, box: head.box, history: [], missed: 0, confirmed: false, bestConf: 0, bestBox: null }
      this.nextId += 1
      this.observe(track, head)
      this.tracks.push(track)
    })
    this.tracks = this.tracks.filter((track) => track.missed <= this.config.maxMissed)
    const violations = this.confirm()
    const noHelm = heads.filter((head) => head.name === 'no_helm').length
    const visible = this.tracks.filter((track) => track.missed === 0)
    return {
      level: this.level(visible),
      riders: visible.length,
      helm: heads.length - noHelm,
      noHelm,
      total: this.total,
      violations,
    }
  }

  private level(visible: Track[]): Level {
    if (visible.some((track) => track.confirmed)) return 'pelanggaran'
    return visible.some((track) => hits(track) > 0) ? 'waspada' : 'aman'
  }

  private confirm(): ConfirmedViolation[] {
    const violations: ConfirmedViolation[] = []
    for (const track of this.tracks) {
      if (track.confirmed || track.missed > 0 || hits(track) < this.config.minHits) continue
      track.confirmed = true
      this.total += 1
      violations.push({ trackId: track.id, conf: track.bestConf, box: track.bestBox ?? track.box })
    }
    return violations
  }

  private associate(heads: Detection[]): Map<number, number> {
    const pairs: [number, number, number][] = []
    this.tracks.forEach((track, trackIndex) => {
      heads.forEach((head, headIndex) => {
        const score = matchScore(track.box, head.box, this.config.maxJump)
        if (score !== null) pairs.push([score, trackIndex, headIndex])
      })
    })
    pairs.sort((a, b) => b[0] - a[0] || b[1] - a[1] || b[2] - a[2])
    const assigned = new Map<number, number>()
    const used = new Set<number>()
    for (const [, trackIndex, headIndex] of pairs) {
      if (assigned.has(trackIndex) || used.has(headIndex)) continue
      assigned.set(trackIndex, headIndex)
      used.add(headIndex)
    }
    return assigned
  }

  private observe(track: Track, head: Detection): void {
    track.box = head.box
    track.missed = 0
    const bad = head.name === 'no_helm'
    track.history.push(bad)
    if (track.history.length > this.config.window) track.history.shift()
    if (bad && head.conf >= track.bestConf) {
      track.bestConf = head.conf
      track.bestBox = head.box
    }
  }
}
