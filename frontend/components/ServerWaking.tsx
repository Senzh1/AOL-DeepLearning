interface Props {
  state: "checking" | "gave_up";
  onRetry: () => void;
  /** Render in normal flow (e.g. above page content) instead of overlaying the parent. */
  inFlow?: boolean;
}

export function ServerWaking({ state, onRetry, inFlow = false }: Props) {
  return (
    <div
      role="status"
      className={`${inFlow ? "rounded-lg" : "absolute inset-x-0 top-0 z-10"} flex items-center justify-center gap-3 bg-black/70 p-3 text-white`}
    >
      {state === "checking" ? (
        <>
          <span
            aria-hidden
            className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent"
          />
          <span>Server sedang bangun (±1 menit)…</span>
        </>
      ) : (
        <>
          <span>Server belum menjawab.</span>
          <button
            type="button"
            onClick={onRetry}
            className="rounded border border-white px-3 py-1 font-semibold"
          >
            Coba lagi
          </button>
        </>
      )}
    </div>
  );
}
