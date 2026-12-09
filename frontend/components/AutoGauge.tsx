interface Props {
  /** Share of photos the model sorted without asking the user, 0–100. */
  pct: number;
  total: number;
}

const ARC = "M15 100a80 80 0 0 1 160 0";

export function AutoGauge({ pct, total }: Props) {
  return (
    <section aria-label="Dipilah otomatis" className="card flex flex-col p-5">
      <h2 className="text-[15px] font-semibold">Dipilah otomatis</h2>
      <div className="relative mt-2 grid flex-1 place-items-center">
        <svg viewBox="0 0 190 110" className="w-full max-w-[220px]" aria-hidden>
          <path d={ARC} fill="none" stroke="#eef0f3" strokeWidth={16} strokeLinecap="round" />
          <path
            d={ARC}
            fill="none"
            pathLength={100}
            strokeDasharray={`${pct} 100`}
            className="stroke-org"
            strokeWidth={16}
            strokeLinecap="round"
          />
        </svg>
        <div className="absolute bottom-1 text-center">
          <strong className="block font-mono text-3xl font-semibold">{pct}%</strong>
          <span className="eyebrow">tanpa bantuan · {total} foto</span>
        </div>
      </div>
    </section>
  );
}
