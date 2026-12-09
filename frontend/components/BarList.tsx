export interface BarRow {
  label: string;
  value: number;
  icon?: string;
  danger?: boolean;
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
    <section aria-label={title} className="flex flex-col gap-3">
      <h2 className="text-lg font-semibold">{title}</h2>
      <ul className="flex flex-col gap-2">
        {rows.map((row) => (
          <li key={row.label} data-label={row.label} className="flex items-center gap-3">
            <span className="w-28 shrink-0">
              {row.icon && <span aria-hidden>{row.icon} </span>}
              <span>{row.label}</span>
            </span>
            <span className="h-4 flex-1 rounded bg-neutral-100">
              {max > 0 && (
                <span
                  data-bar
                  className={`block h-full rounded ${row.danger ? "bg-red-600" : "bg-blue-600"}`}
                  style={{ width: `${widthOf(row.value, max)}%` }}
                />
              )}
            </span>
            <span className="w-10 text-right font-semibold">{row.value}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
