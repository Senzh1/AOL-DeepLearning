import { IKON, KATEGORI } from "@/lib/labels";
import type { Kategori } from "@/lib/types";

interface Props {
  lit: Kategori | null;
  hints: Kategori[];
  b3Danger: boolean;
}

type State = "lit" | "hint" | "off";

function stateOf(k: Kategori, lit: Kategori | null, hints: Kategori[]): State {
  if (lit === k) return "lit";
  return hints.includes(k) ? "hint" : "off";
}

function styleOf(k: Kategori, state: State, danger: boolean): string {
  if (k === "B3" && (danger || state === "lit")) return "border-red-600 bg-red-600 text-white";
  if (state === "lit") return "border-blue-600 bg-blue-600 text-white";
  if (state === "hint") return "border-dashed border-yellow-500 bg-yellow-50 text-yellow-900";
  return "border-neutral-300 bg-neutral-100 text-neutral-500";
}

export function Compartments({ lit, hints, b3Danger }: Props) {
  return (
    <div className="flex flex-col gap-3">
      {KATEGORI.map((k) => {
        const state = stateOf(k, lit, hints);
        return (
          <div
            key={k}
            data-testid={`komp-${k}`}
            data-state={state}
            data-danger={k === "B3" ? String(b3Danger) : undefined}
            className={`flex flex-1 items-center gap-3 rounded-lg border-2 p-4 text-xl font-semibold ${styleOf(k, state, k === "B3" && b3Danger)}`}
          >
            <span aria-hidden className="text-3xl">
              {IKON[k]}
            </span>
            {k}
          </div>
        );
      })}
    </div>
  );
}
