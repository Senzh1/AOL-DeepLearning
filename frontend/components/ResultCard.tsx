import type { ResultView } from "@/lib/resultView";
import { TONE } from "@/lib/theme";
import type { ClassifyResult, Kelas } from "@/lib/types";

interface Props {
  result: ClassifyResult | null;
  view: ResultView | null;
  picked: Kelas | null;
}

const B3_PICKED_INSTRUCTION = "Masukkan ke wadah B3. Jangan dibuang ke sampah biasa.";
const IDLE_MESSAGE = "Siap. Taruh satu sampah di kotak hijau dan tahan ±1 detik (atau tekan Spasi / tombol Foto).";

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

function display(kelas: Kelas): string {
  return kelas === "b3" ? "B3" : kelas.charAt(0).toUpperCase() + kelas.slice(1);
}

function title(result: ClassifyResult, view: ResultView, picked: Kelas | null): string {
  if (picked) return display(picked);
  return view.kind === "ragu" ? "Belum yakin" : display(result.kelas);
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-[10px] bg-neutral-50 px-3 py-2.5">
      <span className="eyebrow">{label}</span>
      <strong className="mt-1.5 block font-mono text-lg font-semibold">{value}</strong>
    </div>
  );
}

export function ResultCard({ result, view, picked }: Props) {
  if (!result || !view) {
    return (
      <div className="card flex flex-col gap-3 border-t-[6px] border-t-line p-6">
        <span className="eyebrow">Hasil klasifikasi</span>
        <p className="text-lg leading-snug text-muted">{IDLE_MESSAGE}</p>
      </div>
    );
  }
  const isDanger = view.kind === "b3" || picked === "b3";
  const isWarn = !picked && (view.kind === "ragu" || view.kind === "mungkin_b3");
  const accent = isDanger ? "border-b3" : isWarn ? "border-amber-400" : view.lit ? TONE[view.lit].border : "border-line";
  const bar = isDanger ? "bg-b3" : isWarn ? "bg-amber-400" : view.lit ? TONE[view.lit].bg : "bg-neutral-400";
  const second = view.topKelas[1];
  return (
    <div className={`card flex flex-col gap-4 border-t-[6px] p-6 ${accent}`}>
      <span className="eyebrow">Hasil klasifikasi</span>
      <div className={`text-5xl font-bold leading-none tracking-tight md:text-[56px] ${isDanger ? "text-b3" : ""}`}>
        {title(result, view, picked)}
      </div>
      {view.lit && !isWarn && (
        <span
          className={`self-start rounded-lg px-3 py-1.5 text-[15px] font-semibold ${isDanger ? "bg-b3 text-white" : `${TONE[view.lit].soft} ${TONE[view.lit].text}`}`}
        >
          → Tempat sampah {view.lit}
        </span>
      )}
      <p className={`text-lg font-medium leading-snug ${isWarn ? "text-amber-800" : "text-neutral-700"}`}>
        {headline(result, view, picked)}
      </p>
      {isDanger && !picked && result.instruksi_b3 && (
        <p className="rounded-lg bg-b3-soft px-3 py-2 text-lg font-semibold text-b3">{result.instruksi_b3}</p>
      )}
      {picked === "b3" && (
        <p className="rounded-lg bg-b3-soft px-3 py-2 text-lg font-semibold text-b3">{B3_PICKED_INSTRUCTION}</p>
      )}
      {!picked && (
        <div>
          <div className="mb-2 flex justify-between">
            <span className="eyebrow">Keyakinan</span>
            <span className="font-mono text-sm font-semibold">{view.pct}%</span>
          </div>
          <div
            role="progressbar"
            aria-label="Tingkat keyakinan"
            aria-valuenow={view.pct}
            aria-valuemin={0}
            aria-valuemax={100}
            className="h-2.5 w-full overflow-hidden rounded-full bg-neutral-100"
          >
            <div className={`h-full rounded-full ${bar}`} style={{ width: `${view.pct}%` }} />
          </div>
        </div>
      )}
      <div className="grid grid-cols-2 gap-2.5">
        <Stat label="Inferensi" value={`${result.waktu_inferensi_ms} ms`} />
        {!picked && <Stat label="Kedua" value={`${second} ${Math.round(result.probabilitas[second] * 100)}%`} />}
      </div>
    </div>
  );
}
