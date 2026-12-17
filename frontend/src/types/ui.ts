import type { BrowserEngine } from '../engine/engine'
import type { ReactNode } from 'react'
import type { LiveCameraStatus } from '../context/live-context'
import type {
  Camera,
  CameraCount,
  Counts,
  DetectResult,
  HourCount,
  Level,
  Stats,
  Violation,
  ViolationPage,
  ViolationStatus,
} from './api'

export type GlyphShape = 'square' | 'diamond' | 'ring' | 'dash'

export type Surface = 'light' | 'dark'

export interface StatusGlyphProps {
  shape: GlyphShape
  className?: string
  pulsing?: boolean
}

export interface LevelIndicatorProps {
  level: Level
  surface?: Surface
}

export interface ViolationStatusLabelProps {
  status: ViolationStatus
}

export interface NavItem {
  to: string
  label: string
  short: string
  end: boolean
  tone: string
}

export interface PageHeaderProps {
  title: string
  description?: string
  actions?: ReactNode
}

export interface ChoiceOption<T extends string = string> {
  value: T
  label: string
}

export interface SegmentedControlProps<T extends string> {
  label: string
  value: T
  options: ChoiceOption<T>[]
  onChange: (value: T) => void
}

export interface SwitchProps {
  checked: boolean
  onChange: (value: boolean) => void
  label: string
  description?: string
}

export type DialogSize = 'sm' | 'md' | 'lg'

export interface DialogProps {
  open: boolean
  onClose: () => void
  title: string
  description?: string
  children: ReactNode
  footer?: ReactNode
  size?: DialogSize
}

export interface MonitorSummaryProps {
  cameras: Camera[]
  statuses: Record<string, LiveCameraStatus>
  pending: number | undefined
}

export type HighlightTone = 'biru' | 'ungu' | 'hijau'

export interface HighlightCardProps {
  tone: HighlightTone
  value: string
  title: string
  detail: string
  progress: number
  start: string
  end: string
  to?: string
  art: ReactNode
}

export interface ArtProps {
  className?: string
}

export interface ModelStatusProps {
  engine: BrowserEngine
}

export type WallColumns = '1' | '2' | '3'

export interface CameraWallProps {
  cameras: Camera[]
  statuses: Record<string, LiveCameraStatus>
  columns: WallColumns
  onOpen: (camera: Camera) => void
  onRemove: (camera: Camera) => void
}

export interface CameraTileProps {
  camera: Camera
  live?: LiveCameraStatus
  onOpen: (camera: Camera) => void
  onRemove: (camera: Camera) => void
}

export interface CameraStreamProps {
  id: Camera['id']
  name: string
  running: boolean
  detailed?: boolean
}

export interface BrowserStreamProps extends CameraStreamProps {
  engine: BrowserEngine
}

export interface ResetDataDialogProps {
  open: boolean
  onClose: () => void
  onReset: () => void
}

export interface VideoFileFieldProps {
  id: string
  file: File | null
  error?: string
  onChange: (file: File | null) => void
}

export type WallSource = 'contoh' | 'langsung'

export interface PublicCamera {
  id: string
  name: string
  url: string
}

export interface CameraEmptyStateProps {
  onAdd: () => void
}

export interface CameraWallSkeletonProps {
  columns: WallColumns
}

export interface VerificationQueueProps {
  data: ViolationPage | undefined
  loading: boolean
  error: unknown
  onOpen: (violation: Violation) => void
}

export interface AddCameraDialogProps {
  open: boolean
  onClose: () => void
  onCreated: (camera: Camera) => void
}

export interface RemoveCameraDialogProps {
  camera: Camera | null
  onClose: () => void
  onRemoved: (camera: Camera) => void
}

export interface ViolationDialogProps {
  violation: Violation | null
  onClose: () => void
  onUpdated: (violation: Violation) => void
}

export interface ViolationTableProps {
  items: Violation[]
  loading: boolean
  skeletonRows: number
  cameraFilter: ReactNode
  statusFilter: ReactNode
  onOpen: (violation: Violation) => void
}

export interface ActiveFilter {
  key: string
  label: string
  onClear: () => void
}

export interface ActiveFiltersProps {
  summary: string
  filters: ActiveFilter[]
  onClearAll: () => void
}

export interface FilterSheetProps {
  open: boolean
  onClose: () => void
  children: ReactNode
}

export interface PlateMarkProps {
  plate: string | null
}

export interface PaginationProps {
  offset: number
  count: number
  total: number
  pageSize: number
  disabled?: boolean
  onChange: (offset: number) => void
}

export interface SearchFieldProps {
  label: string
  value: string
  placeholder?: string
  onChange: (value: string) => void
  className?: string
}

export interface SelectOption {
  value: string
  label: string
}

export interface SelectProps {
  label: string
  value: string
  options: SelectOption[]
  onChange: (value: string) => void
  className?: string
  hideLabel?: boolean
}

export interface ErrorStateProps {
  title?: string
  message: string
  onRetry?: () => void
  retrying?: boolean
  compact?: boolean
}

export interface SkeletonProps {
  className?: string
}

export interface SnapshotThumbProps {
  src: string | null
  alt: string
  size?: 'sm' | 'md' | 'lg'
}

export interface StatsSummaryProps {
  stats: Stats
}

export interface DecisionBarProps {
  stats: Stats
}

export interface CameraBarsProps {
  data: CameraCount[]
  total: number
}

export interface HourChartProps {
  data: HourCount[]
}

export interface DropZoneProps {
  onFile: (file: File) => void
  disabled?: boolean
  compact?: boolean
}

export interface DetectionCanvasProps {
  imageUrl: string
  result: DetectResult | null
  alt: string
}

export interface DetectionListProps {
  result: DetectResult
}

export interface ProviderProps {
  children: ReactNode
}

export interface LiveProviderProps extends ProviderProps {
  url?: string
}

export interface DetectError {
  message: string
  network: boolean
}

export interface NavGlyphProps {
  to: string
}


export interface WallSummary {
  levels: Record<Level, number>
  riders: number
  noHelm: number
  running: number
}

export interface CameraView {
  level: Level
  counts: Counts
  total: number
  lastSeen: string | number | null
}

export interface ViolationBurst {
  count: number
  until: number
}

export interface ConnectionInput {
  serverDown: boolean
  modelLoaded: boolean | null
  socketClosed: boolean
}

export interface ConnectionProblem {
  title: string
  detail: string
  canReconnect: boolean
}

export interface Point {
  x: number
  y: number
}

export interface ZoomState {
  scale: number
  x: number
  y: number
}

export interface CameraViewerProps {
  camera: Camera | null
  live?: LiveCameraStatus
  onClose: () => void
}

export interface PendingProps {
  pending: number | undefined
}
