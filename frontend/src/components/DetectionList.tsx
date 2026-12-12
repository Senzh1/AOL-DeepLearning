import { CLASS_COLOR, CLASS_LABEL, formatConfidence } from '../lib/boxes'
import type { DetectResult } from '../types/api'

export function DetectionList({ result }: { result: DetectResult }) {
  const sorted = [...result.detections].sort((a, b) => b.conf - a.conf)
  const smoke = sorted.filter((d) => d.name === 'smoke').length
  const fire = sorted.filter((d) => d.name === 'fire').length

  return (
    <div className="flex flex-col gap-4">
      <div>
        <p className={`text-lg font-semibold ${sorted.length > 0 ? (fire > 0 ? 'text-alarm-700' : 'text-waspada-700') : 'text-aman-700'}`}>
          {sorted.length === 0 ? 'Tidak ada asap atau api terdeteksi' : `${sorted.length} objek terdeteksi`}
        </p>
        <p className="mt-1 text-sm text-muted">
          Asap {smoke}, api {fire}. Waktu inferensi <span className="font-mono text-ink-soft">{result.ms.toFixed(1)} ms</span> pada gambar{' '}
          <span className="font-mono text-ink-soft">
            {result.width} x {result.height}
          </span>
          .
        </p>
      </div>
      {sorted.length > 0 ? (
        <ol className="divide-y divide-line rounded-panel border border-line">
          {sorted.map((detection, index) => (
            <li key={`${detection.name}-${index}`} className="flex items-center justify-between gap-4 px-4 py-2.5 text-sm">
              <span className="inline-flex items-center gap-2 font-medium text-ink">
                <span className="inline-block h-3 w-3 border-2" style={{ borderColor: CLASS_COLOR[detection.name] }} aria-hidden="true" />
                {CLASS_LABEL[detection.name] ?? detection.name}
              </span>
              <span className="font-mono text-xs text-muted">
                [{detection.box.map((v) => Math.round(v)).join(', ')}]
              </span>
              <span className="font-mono text-ink">{formatConfidence(detection.conf)}</span>
            </li>
          ))}
        </ol>
      ) : null}
    </div>
  )
}
