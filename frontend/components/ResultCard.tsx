import type { ClassifyResult } from "@/lib/types";

export function ResultCard({ result }: { result: ClassifyResult | null }) {
  if (!result) {
    return (
      <div className="rounded-lg border border-neutral-300 p-4 text-neutral-500">
        Letakkan sampah di kotak lalu tekan Foto.
      </div>
    );
  }
  const pct = Math.round(result.confidence * 100);
  return (
    <div className="rounded-lg border border-neutral-300 p-4">
      <p className="text-lg font-semibold">{`${result.kelas} → ${result.kategori} · ${pct}%`}</p>
      <div
        role="progressbar"
        aria-label="Tingkat keyakinan"
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
        className="mt-2 h-2 w-full rounded bg-neutral-200"
      >
        <div className="h-2 rounded bg-blue-600" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}
