import { findPublicCamera, PUBLIC_CCTV } from '../lib/cctv'
import { BROWSER_MODE } from '../lib/config'
import { WALL_SOURCE_KEY } from '../lib/constants'
import type { Camera, LiveMessage, NewCamera, Violation } from '../types/api'
import type { WallSource } from '../types/ui'
import type { CameraSource, Detector, NewStoredViolation } from '../types/engine'
import { BrowserCamera } from './camera'
import { SAMPLE_CAMERAS } from './constants'
import { createDetector } from './detector'
import { ViolationStore } from './store'

const DEFAULT_LIVE_CAMERAS = 2

function storedSource(): WallSource {
  try {
    return window.localStorage.getItem(WALL_SOURCE_KEY) === 'langsung' ? 'langsung' : 'contoh'
  } catch {
    return 'contoh'
  }
}

export class BrowserEngine {
  readonly detector: Detector
  readonly store: ViolationStore
  private readonly cameras = new Map<string, BrowserCamera>()
  private readonly listeners = new Set<(message: LiveMessage) => void>()
  private starting: Promise<void> | null = null

  constructor(detector: Detector, store: ViolationStore) {
    this.detector = detector
    this.store = store
  }

  start(): Promise<void> {
    this.starting ??= this.load(storedSource())
    return this.starting
  }

  subscribe = (listener: (message: LiveMessage) => void): (() => void) => {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  camera(id: string): BrowserCamera | undefined {
    return this.cameras.get(id)
  }

  async listCameras(): Promise<Camera[]> {
    await this.start()
    return [...this.cameras.values()].map((camera) => camera.toCamera())
  }

  async showSource(source: WallSource): Promise<void> {
    await this.start()
    for (const id of [...this.cameras.keys()]) this.removeCamera(id)
    this.starting = this.load(source)
    await this.starting
  }

  async addCamera(input: NewCamera): Promise<Camera> {
    if (input.kind === 'cctv') return this.addPublicCamera(input.cctv ?? '')
    const id = crypto.randomUUID()
    const source: CameraSource = input.file
      ? { kind: 'file', url: URL.createObjectURL(input.file), label: input.file.name }
      : input.kind === 'screen'
        ? { kind: 'screen', label: 'Layar' }
        : { kind: 'webcam', label: 'Webcam' }
    const camera = this.createCamera(id, input.name, source, 0)
    try {
      await camera.open()
    } catch (error) {
      camera.stop()
      throw error
    }
    this.launch(camera)
    return camera.toCamera()
  }

  removeCamera(id: string): void {
    this.cameras.get(id)?.stop()
    this.cameras.delete(id)
  }

  async reset(): Promise<void> {
    this.cameras.forEach((camera) => camera.restart())
    await this.store.clear()
  }

  private async addPublicCamera(id: string): Promise<Camera> {
    const entry = findPublicCamera(id)
    if (!entry) throw new Error('Pilih kamera CCTV dulu.')
    if (this.cameras.has(id)) throw new Error('Kamera ini sudah ada di dinding kamera.')
    const camera = this.createCamera(id, entry.name, { kind: 'live', url: entry.url, label: entry.url }, await this.store.countFor(id))
    this.launch(camera)
    return camera.toCamera()
  }

  private async load(source: WallSource): Promise<void> {
    void this.detector.load().catch(() => undefined)
    if (source === 'langsung') {
      for (const camera of PUBLIC_CCTV.slice(0, DEFAULT_LIVE_CAMERAS)) await this.addPublicCamera(camera.id)
      return
    }
    for (const sample of SAMPLE_CAMERAS) {
      const total = await this.store.countFor(sample.id)
      this.launch(this.createCamera(sample.id, sample.name, { kind: 'file', url: sample.url, label: sample.url }, total))
    }
  }

  private createCamera(id: string, name: string, source: CameraSource, total: number): BrowserCamera {
    return new BrowserCamera(id, name, source, total, {
      detect: (bitmap) => this.detector.detect(bitmap),
      record: (violation) => this.record(violation),
      publish: (message) => this.publish(message),
    })
  }

  private launch(camera: BrowserCamera): void {
    this.cameras.set(camera.id, camera)
    void camera.run()
  }

  private async record(input: NewStoredViolation): Promise<boolean> {
    const violation: Violation | null = await this.store.add(input)
    if (!violation) return false
    this.publish({ type: 'violation', violation })
    return true
  }

  private publish(message: LiveMessage): void {
    this.listeners.forEach((listener) => listener(message))
  }
}

export const engine: BrowserEngine | null = BROWSER_MODE ? new BrowserEngine(createDetector(), new ViolationStore()) : null
