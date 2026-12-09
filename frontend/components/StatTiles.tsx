import type { Stats } from "@/lib/types";

interface Props {
  stats: Stats;
}

interface Tile {
  label: string;
  value: number;
  note: string;
  danger?: boolean;
}

function tilesOf(s: Stats): Tile[] {
  return [
    { label: "Total sampah terpilah", value: s.total, note: "sejak server menyala" },
    { label: "B3 tertangani (akhir)", value: s.b3_final, note: "masuk wadah B3", danger: true },
    { label: "Dibantu pengguna (ragu)", value: s.perlu_konfirmasi, note: "model kurang yakin" },
    { label: "Pilihan pengguna ≠ tebakan model", value: s.koreksi_beda, note: "dikoreksi pengguna" },
  ];
}

export function StatTiles({ stats }: Props) {
  return (
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
      {tilesOf(stats).map(({ label, value, note, danger }) => (
        <div key={label} className="card flex flex-col p-5">
          <span className="eyebrow leading-snug">{label}</span>
          <strong className={`mt-3 font-mono text-3xl font-semibold tracking-tight ${danger ? "text-b3" : ""}`}>
            {value}
          </strong>
          <small className="mt-1 text-xs text-muted">{note}</small>
        </div>
      ))}
    </div>
  );
}
