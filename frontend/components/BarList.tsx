import { TONE } from "@/lib/theme";
import type { Kategori } from "@/lib/types";

export interface BarRow {
  label: string;
  value: number;
  kategori: Kategori;
}

interface Props {
  title: string;
  rows: readonly BarRow[];
}

function widthOf(value: number, max: number): number {
  return max > 0 ? (value / max) * 100 : 0;
}

export function BarList({ title, rows }: Props) {
  const max = Math.max(0, ...rows.map((r) => r.value));
  return (
    <section aria-label={title} className="card flex flex-col gap-4 p-5">
      <div className="flex items-center justify-between">
        <h2 className="text-[15px] font-semibold">{title}</h2>
        <span className="eyebrow">jumlah</span>
      </div>
      <ul className="flex flex-col gap-3">
        {rows.map((row) => (
          <li key={row.label} data-label={row.label} className="grid grid-cols-[84px_1fr_40px] items-center gap-3 text-sm">
            <span className="capitalize">{row.label}</span>
            <span className="h-3 overflow-hidden rounded bg-neutral-100">
              {max > 0 && (
                <span
                  data-bar
                  className={`block h-full rounded ${TONE[row.kategori].bg}`}
                  style={{ width: `${widthOf(row.value, max)}%` }}
                />
              )}
            </span>
            <span className="text-right font-mono font-medium text-neutral-700">{row.value}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
