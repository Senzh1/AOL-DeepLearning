import { COLORS, KIND_STYLE } from '../lib/boxes'

export function DetectionLegend() {
  const items = [
    { ...KIND_STYLE.helm, title: 'Pengendara memakai helm' },
    { ...KIND_STYLE.pelanggaran, title: 'Pengendara tanpa helm' },
    { ...KIND_STYLE.bukan_pengendara, title: 'Tanpa helm, bukan pengendara' },
    { color: COLORS.motorcycle, dashed: false, title: 'Sepeda motor' },
  ]

  return (
    <ul className="flex flex-col gap-1.5 text-xs text-muted" aria-label="Keterangan warna kotak">
      {items.map((item) => (
        <li key={item.title} className="inline-flex items-center gap-2">
          <span
            className={`inline-block h-3 w-4 border-2 ${item.dashed ? 'border-dashed' : ''}`}
            style={{ borderColor: item.color }}
            aria-hidden="true"
          />
          {item.title}
        </li>
      ))}
    </ul>
  )
}
