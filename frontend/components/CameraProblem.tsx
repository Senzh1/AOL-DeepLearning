export type CameraProblemStatus = "denied" | "unavailable" | "ended";

interface Props {
  status: CameraProblemStatus;
  onRetry: () => void;
}

const MESSAGES: Record<CameraProblemStatus, string> = {
  denied: "Akses kamera ditolak. Klik ikon kamera di address bar, pilih Izinkan, lalu klik Coba lagi.",
  unavailable: "Kamera tidak ditemukan.",
  ended: "Kamera terputus.",
};

export function CameraProblem({ status, onRetry }: Props) {
  return (
    <div
      role="alert"
      className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 rounded-[10px] bg-neutral-900/95 p-4 text-center text-white"
    >
      <p>{MESSAGES[status]}</p>
      <button type="button" onClick={onRetry} className="rounded-lg bg-white px-4 py-2 font-semibold text-black">
        Coba lagi
      </button>
    </div>
  );
}
