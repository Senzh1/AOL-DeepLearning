export type Level = 'aman' | 'waspada' | 'pelanggaran'

export type ClassName = 'helm' | 'no_helm'

export type CameraId = string | number

export type ViolationStatus = 'baru' | 'valid' | 'ditolak'

export interface Counts {
  riders: number
  helm: number
  no_helm: number
}

export interface Health {
  status: string
  model_loaded: boolean
  model: string | null
  rider_filter: boolean
}

export interface Camera {
  id: CameraId
  name: string
  source: string
  running: boolean
  level: Level
  counts: Counts
  total_violations: number
  fps: number
  last_frame_at: string | null
}

export type SourceKind = 'cctv' | 'file' | 'webcam' | 'screen'

export interface NewCamera {
  name: string
  source: string
  file?: File
  kind?: SourceKind
  cctv?: string
}

export type Box = [number, number, number, number]

export interface Detection {
  cls: 0 | 1
  name: ClassName
  conf: number
  box: Box
  rider: boolean
}

export interface DetectSummary {
  helm: number
  no_helm: number
  violations: number
}

export interface DetectResult {
  width: number
  height: number
  ms: number
  detections: Detection[]
  motorcycles: number[][]
  summary: DetectSummary
}

export interface Violation {
  id: number
  camera_id: CameraId
  camera_name: string
  track_id: number
  conf: number
  created_at: string
  status: ViolationStatus
  plate: string | null
  note: string | null
  snapshot_url: string
  evidence_url: string
}

export interface ViolationPage {
  items: Violation[]
  total: number
}

export interface ViolationQuery {
  limit?: number
  offset?: number
  camera_id?: CameraId
  status?: ViolationStatus
  q?: string
}

export interface ViolationUpdate {
  status?: ViolationStatus
  plate?: string | null
  note?: string | null
}

export interface CameraCount {
  camera_id: CameraId
  camera_name: string
  count: number
}

export interface HourCount {
  hour: number
  count: number
}

export interface Stats {
  total: number
  today: number
  by_status: Record<ViolationStatus, number>
  by_camera: CameraCount[]
  by_hour: HourCount[]
}

export interface StatusMessage {
  type: 'status'
  camera_id: CameraId
  level: Level
  counts: Counts
  total_violations: number
  detections: Detection[]
  ts: string | number
}

export interface ViolationMessage {
  type: 'violation'
  violation: Violation
}

export type LiveMessage = StatusMessage | ViolationMessage
