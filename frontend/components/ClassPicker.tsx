import { KATEGORI, KELAS_PER_KATEGORI } from "@/lib/labels";
import type { Kelas } from "@/lib/types";

interface Props {
  topKelas: [Kelas, Kelas];
  onPick: (k: Kelas) => void;
  disabled: boolean;
}

export function ClassPicker({ topKelas, onPick, disabled }: Props) {
  return (
    <div className="card flex flex-col gap-3 p-5">
      <span className="eyebrow">Pilih jenis sampah</span>
      {KATEGORI.map((kategori) => (
        <div key={kategori} role="group" aria-label={kategori} className="flex flex-wrap items-center gap-2">
          <span className="w-20 text-sm font-semibold text-muted">{kategori}</span>
          {KELAS_PER_KATEGORI[kategori].map((kelas) => {
            const isTop = topKelas.includes(kelas);
            return (
              <button
                key={kelas}
                type="button"
                data-top={String(isTop)}
                disabled={disabled}
                onClick={() => onPick(kelas)}
                className={`rounded-[10px] border-2 px-4 py-2.5 text-lg font-semibold capitalize transition-colors disabled:opacity-50 ${
                  isTop
                    ? "border-anorg bg-anorg-soft text-anorg"
                    : "border-line bg-white text-neutral-700 hover:border-neutral-300"
                }`}
              >
                {kelas}
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );
}
