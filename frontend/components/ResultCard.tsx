import type { ResultView } from "@/lib/resultView";
import type { ClassifyResult, Kelas } from "@/lib/types";

interface Props {
  result: ClassifyResult | null;
  view: ResultView | null;
  picked: Kelas | null;
}

const B3_PICKED_INSTRUCTION = "Masukkan ke wadah B3. Jangan dibuang ke sampah biasa.";

function headline(result: ClassifyResult, view: ResultView, picked: Kelas | null): string {
  if (picked) return `${picked} → ${view.lit} · dipilih pengguna`;
  switch (view.kind) {
    case "ragu":
      return `Sistem ragu (${result.kelas} ${view.pct}%). Pilih jenisnya:`;
    case "b3":
      return `⚠ B3 · ${view.pct}%`;
    case "mungkin_b3":
      return `⚠ Mungkin B3 (${Math.round(result.probabilitas.b3 * 100)}%). Kalau ini baterai, lampu, atau elektronik, masukkan ke wadah B3.`;
    default:
      return `${result.kelas} → ${result.kategori} · ${view.pct}%`;
  }
}

export function ResultCard({ result, view, picked }: Props) {
  if (!result || !view) {
    return (
      <div className="rounded-lg border border-neutral-300 p-4 text-neutral-500">
        Siap. Taruh satu sampah di kotak hijau dan tahan ±1 detik (atau tekan Spasi / tombol Foto).
      </div>
    );
  }
  const isDanger = view.kind === "b3" || picked === "b3";
  const isWarn = view.kind === "ragu" || view.kind === "mungkin_b3";
  const tone = isDanger
    ? "border-red-600 bg-red-50 text-red-900"
    : isWarn
      ? "border-yellow-500 bg-yellow-50 text-yellow-900"
      : "border-neutral-300";
  return (
    <div className={`rounded-lg border-2 p-4 ${tone}`}>
      <p className="text-2xl font-semibold">{headline(result, view, picked)}</p>
      {isDanger && !picked && result.instruksi_b3 && (
        <p className="mt-2 text-2xl">{result.instruksi_b3}</p>
      )}
      {picked === "b3" && <p className="mt-2 text-2xl">{B3_PICKED_INSTRUCTION}</p>}
      {!picked && (
        <div
          role="progressbar"
          aria-label="Tingkat keyakinan"
          aria-valuenow={view.pct}
          aria-valuemin={0}
          aria-valuemax={100}
          className="mt-2 h-2 w-full rounded bg-neutral-200"
        >
          <div
            className={`h-2 rounded ${isDanger ? "bg-red-600" : "bg-blue-600"}`}
            style={{ width: `${view.pct}%` }}
          />
        </div>
      )}
    </div>
  );
}
