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
      className={`${inFlow ? "card text-ink" : "absolute inset-x-3 top-3 z-10 rounded-[10px] bg-black/70 text-white backdrop-blur"} flex items-center justify-center gap-3 p-3 text-sm font-medium`}
    >
      {state === "checking" ? (
        <>
          <span
            aria-hidden
            className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"
          />
          <span>Server sedang bangun (±1 menit)…</span>
        </>
      ) : (
        <>
          <span>Server belum menjawab.</span>
          <button
            type="button"
            onClick={onRetry}
            className="rounded-lg border border-current px-3 py-1 font-semibold"
          >
            Coba lagi
          </button>
        </>
      )}
    </div>
  );
}
