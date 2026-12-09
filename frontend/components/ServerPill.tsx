interface Props {
  state: "checking" | "ready" | "gave_up";
  modelVersion: string | null;
}

const DOT: Record<Props["state"], string> = {
  checking: "bg-amber-400 animate-pulse",
  ready: "bg-org",
  gave_up: "bg-b3",
};

function text(state: Props["state"], modelVersion: string | null): string {
  if (state === "ready") return `Server siap · ${modelVersion ?? "-"}`;
  return state === "checking" ? "Menghubungkan server…" : "Server tidak merespons";
}

export function ServerPill({ state, modelVersion }: Props) {
  return (
    <span className="pill">
      <span aria-hidden className={`h-[7px] w-[7px] rounded-full ${DOT[state]}`} />
      {text(state, modelVersion)}
    </span>
  );
}
