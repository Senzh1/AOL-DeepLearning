import type { Box, Detection, Level, LiveMessage, ViolationStatus } from './api'

export interface TrackerConfig {
  conf: number
  window: number
  minHits: number
  maxMissed: number
  maxJump: number
}

export interface Track {
  id: number
  box: Box
  history: boolean[]
  missed: number
  confirmed: boolean
  bestConf: number
  bestBox: Box | null
}

export interface ConfirmedViolation {
  trackId: number
  conf: number
  box: Box
}

export interface FrameStatus {
  level: Level
  riders: number
  helm: number
  noHelm: number
  total: number
  violations: ConfirmedViolation[]
}

export interface Letterbox {
  inputWidth: number
  inputHeight: number
  scale: number
  width: number
  height: number
  left: number
  top: number
}

export type Provider = 'webgpu' | 'wasm'

export type ModelState =
  | { phase: 'loading'; progress: number }
  | { phase: 'ready'; provider: Provider }
  | { phase: 'failed'; message: string }

export type WorkerRequest = { type: 'load'; modelUrl: string } | { type: 'detect'; id: number; bitmap: ImageBitmap }

export type WorkerResponse =
  | { type: 'progress'; progress: number }
  | { type: 'ready'; provider: Provider }
  | { type: 'failed'; message: string }
  | { type: 'result'; id: number; detections: Detection[]; ms: number }
  | { type: 'error'; id: number; message: string }

export interface DetectorResult {
  detections: Detection[]
  ms: number
}

export interface Detector {
  load: () => Promise<void>
  detect: (bitmap: ImageBitmap) => Promise<DetectorResult>
  state: () => ModelState
  subscribe: (listener: () => void) => () => void
}

export interface CameraFrame {
  bitmap: ImageBitmap
  detections: Detection[]
}

export interface StoredViolation {
  id: number
  key: string
  camera_id: string
  camera_name: string
  track_id: number
  conf: number
  created_at: string
  status: ViolationStatus
  plate: string | null
  note: string | null
  snapshot: Blob
  evidence: Blob
}

export type NewStoredViolation = Omit<StoredViolation, 'id' | 'status' | 'plate' | 'note'>

export interface CameraSource {
  kind: 'file' | 'webcam' | 'screen' | 'live'
  url?: string
  label: string
}

export interface CameraDependencies {
  detect: (bitmap: ImageBitmap) => Promise<DetectorResult>
  record: (violation: NewStoredViolation) => Promise<boolean>
  publish: (message: LiveMessage) => void
}
