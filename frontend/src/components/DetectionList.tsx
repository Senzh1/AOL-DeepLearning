import { KIND_STYLE, detectionKind, formatConfidence, sortDetections } from '../lib/boxes'
import type { DetectResult } from '../types/api'
import type { DetectionListProps } from '../types/ui'
import { DetectionLegend } from './DetectionLegend'

function verdict(result: DetectResult): { text: string; tone: string } {
  if (result.summary.violations > 0) {
    return { text: `${result.summary.violations} pengendara tanpa helm`, tone: 'text-alarm-strong' }
  }
  if (result.detections.length === 0) return { text: 'Tidak ada kepala pengendara terdeteksi', tone: 'text-ink' }
  return { text: 'Tidak ada pelanggaran', tone: 'text-aman-strong' }
}

export function DetectionList({ result }: DetectionListProps) {
  const sorted = sortDetections(result.detections)
  const outcome = verdict(result)
  const bystanders = result.detections.filter((d) => detectionKind(d) === 'bukan_pengendara').length

  return (
    <div className="flex flex-col gap-4">
      <div>
        <p className={`font-display text-xl font-semibold ${outcome.tone}`}>{outcome.text}</p>
        <p className="mt-1 text-sm text-muted">
          Waktu inferensi <span className="font-mono text-ink-soft">{result.ms.toFixed(1)} ms</span> pada gambar{' '}
          <span className="font-mono text-ink-soft">
            {result.width} x {result.height}
          </span>
          .
        </p>
      </div>
      <dl className="grid grid-cols-4 gap-2 border-y border-line py-3 text-xs">
        <div>
          <dt className="text-muted">Helm</dt>
          <dd className="font-mono text-base text-aman-strong">{result.summary.helm}</dd>
        </div>
        <div>
          <dt className="text-muted">Tanpa helm</dt>
          <dd className="font-mono text-base text-ink">{result.summary.no_helm}</dd>
        </div>
        <div>
          <dt className="text-muted">Pelanggaran</dt>
          <dd className="font-mono text-base font-semibold text-alarm-strong">{result.summary.violations}</dd>
        </div>
        <div>
          <dt className="text-muted">Motor</dt>
          <dd className="font-mono text-base text-ink">{result.motorcycles?.length ?? 0}</dd>
        </div>
      </dl>
      {bystanders > 0 ? (
        <p className="text-sm text-muted">
          {bystanders} kepala tanpa helm tidak berada di atas motor, jadi tidak dihitung sebagai pelanggaran.
        </p>
      ) : null}
      {sorted.length > 0 ? (
        <ol className="divide-y divide-line border-y border-line">
          {sorted.map((detection, index) => {
            const style = KIND_STYLE[detectionKind(detection)]
            return (
              <li key={`${detection.name}-${index}`} className="flex items-center justify-between gap-4 py-2.5 text-sm">
                <span className="inline-flex items-center gap-2 font-medium text-ink">
                  <span
                    className={`inline-block h-3 w-3 border-2 ${style.dashed ? 'border-dashed' : ''}`}
                    style={{ borderColor: style.color }}
                    aria-hidden="true"
                  />
                  {style.title}
                </span>
                <span className="font-mono text-xs text-muted">[{detection.box.map((v) => Math.round(v)).join(', ')}]</span>
                <span className="font-mono text-ink">{formatConfidence(detection.conf)}</span>
              </li>
            )
          })}
        </ol>
      ) : null}
      <DetectionLegend />
    </div>
  )
}
