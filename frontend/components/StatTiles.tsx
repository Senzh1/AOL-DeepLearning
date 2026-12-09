import type { Stats } from "@/lib/types";

interface Props {
  stats: Stats;
}

interface Tile {
  label: string;
  value: number;
  danger?: boolean;
}

function tilesOf(s: Stats): Tile[] {
  return [
    { label: "Total sampah terpilah", value: s.total },
    { label: "B3 tertangani (akhir)", value: s.b3_final, danger: true },
    { label: "Dibantu pengguna (ragu)", value: s.perlu_konfirmasi },
    { label: "Pilihan pengguna ≠ tebakan model", value: s.koreksi_beda },
  ];
}

export function StatTiles({ stats }: Props) {
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
      {tilesOf(stats).map(({ label, value, danger }) => (
        <div key={label} className="rounded-lg border border-neutral-300 p-4">
          <p className={`text-4xl font-bold ${danger ? "text-red-600" : ""}`}>{value}</p>
          <p className="text-sm text-neutral-600">{label}</p>
        </div>
      ))}
    </div>
  );
}
