import { KATEGORI, KELAS_PER_KATEGORI } from "@/lib/labels";
import type { Kelas } from "@/lib/types";

interface Props {
  topKelas: [Kelas, Kelas];
  onPick: (k: Kelas) => void;
  disabled: boolean;
}

export function ClassPicker({ topKelas, onPick, disabled }: Props) {
  return (
    <div className="flex flex-col gap-3">
      {KATEGORI.map((kategori) => (
        <div key={kategori} role="group" aria-label={kategori} className="flex flex-wrap items-center gap-2">
          <span className="w-24 font-semibold">{kategori}</span>
          {KELAS_PER_KATEGORI[kategori].map((kelas) => {
            const isTop = topKelas.includes(kelas);
            return (
              <button
                key={kelas}
                type="button"
                data-top={String(isTop)}
                disabled={disabled}
                onClick={() => onPick(kelas)}
                className={`rounded-lg border-2 px-5 py-3 text-xl font-semibold disabled:opacity-50 ${
                  isTop ? "border-blue-600 bg-blue-50 text-blue-900" : "border-neutral-300"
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
