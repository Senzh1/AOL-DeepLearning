import type { Camera, Level } from '../types/api'
import type { CameraDependencies, CameraFrame, CameraSource } from '../types/engine'
import { FRAME_INTERVAL_S, LIVE_INTERVAL_S, LIVE_TRACKER_CONFIG, STALE_AFTER_MS, TRACKER_CONFIG } from './constants'
import { captureEvidence } from './evidence'
import { openSource } from './sources'
import { ViolationTracker } from './tracker'
import { createVideo, seek } from './video'

const RETRY_MS = 5000
const SEEK_OFFSET_S = 0.01

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function untilVisible(): Promise<void> {
  if (!document.hidden) return Promise.resolve()
  return new Promise((resolve) => document.addEventListener('visibilitychange', () => resolve(), { once: true }))
}

export class BrowserCamera {
  readonly id: string
  readonly name: string
  frame: CameraFrame | null = null
  error: string | null = null
  private readonly source: CameraSource
  private readonly dependencies: CameraDependencies
  private readonly tracker: ViolationTracker
  private readonly video = createVideo()
  private readonly listeners = new Set<() => void>()
  private readonly session = Date.now()
  private close: (() => void) | null = null
  private lastVideoTime = -1
  private lastVideoChange = 0
  private stopped = false
  private running = true
  private generation = 0
  private time = 0
  private total: number
  private fps = 0
  private lastTick = 0
  private lastFrameAt: string | null = null
  private level: Level = 'aman'
  private counts = { riders: 0, helm: 0, no_helm: 0 }

  constructor(id: string, name: string, source: CameraSource, total: number, dependencies: CameraDependencies) {
    this.id = id
    this.name = name
    this.source = source
    this.total = total
    this.dependencies = dependencies
    this.tracker = new ViolationTracker(source.kind === 'file' ? TRACKER_CONFIG : LIVE_TRACKER_CONFIG)
  }

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  toCamera(): Camera {
    return {
      id: this.id,
      name: this.name,
      source: this.source.label,
      running: this.running,
      level: this.level,
      counts: this.counts,
      total_violations: this.total,
      fps: this.fps,
      last_frame_at: this.lastFrameAt,
    }
  }

  async open(): Promise<void> {
    const close = await openSource(this.video, this.source)
    if (this.stopped) {
      close()
      return
    }
    this.close = close
    this.lastVideoChange = performance.now()
  }

  async run(): Promise<void> {
    while (!this.stopped) {
      try {
        if (!this.close) await this.open()
        this.setRunning(true, null)
        while (!this.stopped) await this.step()
      } catch (error) {
        if (this.stopped) return
        this.release()
        this.setRunning(false, error instanceof Error ? error.message : 'Kamera berhenti.')
        if (this.source.kind === 'screen') return
        await wait(RETRY_MS)
      }
    }
  }

  restart(): void {
    this.generation += 1
    this.time = 0
    this.total = 0
    this.tracker.reset()
  }

  stop(): void {
    this.stopped = true
    this.release()
    if (this.source.url?.startsWith('blob:')) URL.revokeObjectURL(this.source.url)
    this.frame?.bitmap.close()
    this.frame = null
    this.listeners.clear()
  }

  private release(): void {
    this.close?.()
    this.close = null
    this.lastVideoTime = -1
  }

  private async nextFrame(time: number): Promise<boolean> {
    if (this.source.kind === 'file') {
      await seek(this.video, time + SEEK_OFFSET_S)
      return true
    }
    if (this.source.kind === 'screen' && this.ended()) throw new Error('Berbagi layar dihentikan. Tambahkan lagi kamera ini untuk melanjutkan.')
    const now = performance.now()
    if (this.video.currentTime !== this.lastVideoTime) {
      this.lastVideoTime = this.video.currentTime
      this.lastVideoChange = now
      return true
    }
    if (this.source.kind !== 'screen' && now - this.lastVideoChange > STALE_AFTER_MS) throw new Error('Siaran terputus. Menyambung ulang...')
    return false
  }

  private ended(): boolean {
    const stream = this.video.srcObject
    return !(stream instanceof MediaStream) || stream.getTracks().every((track) => track.readyState === 'ended')
  }

  private setRunning(running: boolean, error: string | null): void {
    this.running = running
    this.error = error
    this.listeners.forEach((listener) => listener())
  }

  private async step(): Promise<void> {
    if (document.hidden) {
      await untilVisible()
      this.lastVideoChange = performance.now()
    }
    const started = performance.now()
    const generation = this.generation
    const time = this.time
    if (!(await this.nextFrame(time))) {
      await wait(LIVE_INTERVAL_S * 500)
      return
    }
    const bitmap = await createImageBitmap(this.video)
    const { detections } = await this.dependencies.detect(await createImageBitmap(bitmap)).catch((error: unknown) => {
      bitmap.close()
      throw error
    })
    if (this.stopped || generation !== this.generation) {
      bitmap.close()
      return
    }
    const status = this.tracker.update(detections)
    const now = new Date().toISOString()
    const previous = this.frame
    const frame = { bitmap, detections }
    this.frame = frame
    this.level = status.level
    this.counts = { riders: status.riders, helm: status.helm, no_helm: status.noHelm }
    this.lastFrameAt = now
    this.measure(started)
    this.listeners.forEach((listener) => listener())
    previous?.bitmap.close()
    for (const violation of status.violations) {
      const { snapshot, evidence } = await captureEvidence(frame, violation.box)
      if (this.stopped || generation !== this.generation) return
      const added = await this.dependencies.record({
        key: this.violationKey(time, violation.trackId),
        camera_id: this.id,
        camera_name: this.name,
        track_id: violation.trackId,
        conf: violation.conf,
        created_at: now,
        snapshot,
        evidence,
      })
      if (added) this.total += 1
    }
    this.dependencies.publish({
      type: 'status',
      camera_id: this.id,
      level: this.level,
      counts: this.counts,
      total_violations: this.total,
      detections,
      ts: now,
    })
    this.advance()
    const interval = this.source.kind === 'file' ? FRAME_INTERVAL_S : LIVE_INTERVAL_S
    await wait(Math.max(0, interval * 1000 - (performance.now() - started)))
  }

  private violationKey(time: number, trackId: number): string {
    if (this.source.kind !== 'file') return `${this.id}:${this.session}:${trackId}`
    return `${this.id}:${time.toFixed(1)}:${trackId}`
  }

  private measure(tick: number): void {
    if (this.lastTick > 0) {
      const instant = 1000 / Math.max(tick - this.lastTick, 1)
      this.fps = this.fps === 0 ? instant : 0.8 * this.fps + 0.2 * instant
    }
    this.lastTick = tick
  }

  private advance(): void {
    if (this.source.kind !== 'file') return
    this.time += FRAME_INTERVAL_S
    if (this.time + SEEK_OFFSET_S >= this.video.duration) {
      this.time = 0
      this.tracker.reset()
    }
  }
}
