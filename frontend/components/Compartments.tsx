import type { ComponentType, SVGProps } from "react";
import { BatteryIcon, BottleIcon, LeafIcon } from "@/components/ui/icons";
import { KATEGORI } from "@/lib/labels";
import { TONE } from "@/lib/theme";
import type { Kategori } from "@/lib/types";

interface Props {
  lit: Kategori | null;
  hints: Kategori[];
  b3Danger: boolean;
}

type State = "lit" | "hint" | "off";

const ICON: Record<Kategori, ComponentType<SVGProps<SVGSVGElement>>> = {
  Organik: LeafIcon,
  Anorganik: BottleIcon,
  B3: BatteryIcon,
};

const ISI: Record<Kategori, string> = {
  Organik: "Sisa makanan, daun",
  Anorganik: "Plastik, kertas, logam, kaca",
  B3: "Baterai, lampu, elektronik",
};

function stateOf(k: Kategori, lit: Kategori | null, hints: Kategori[]): State {
  if (lit === k) return "lit";
  return hints.includes(k) ? "hint" : "off";
}

function frameOf(k: Kategori, state: State, danger: boolean, anyActive: boolean): string {
  if (danger) return "bg-b3 text-white outline outline-[3px] outline-b3 shadow-[0_10px_30px_rgb(224_69_43/0.35)]";
  if (state === "lit") return `outline outline-[3px] ${TONE[k].outline} shadow-[0_10px_30px_rgb(16_24_40/0.15)]`;
  if (state === "hint") return "outline-dashed outline-2 outline-amber-400 bg-amber-50";
  return anyActive ? "opacity-45" : "";
}

export function Compartments({ lit, hints, b3Danger }: Props) {
  const anyActive = lit !== null || hints.length > 0 || b3Danger;
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
      {KATEGORI.map((k) => {
        const state = stateOf(k, lit, hints);
        const danger = k === "B3" && (b3Danger || state === "lit");
        const Icon = ICON[k];
        return (
          <div
            key={k}
            data-testid={`komp-${k}`}
            data-state={state}
            data-danger={k === "B3" ? String(b3Danger) : undefined}
            className={`card relative flex items-center gap-4 p-5 transition-all ${frameOf(k, state, danger, anyActive)}`}
          >
            <span
              className={`grid h-14 w-14 shrink-0 place-items-center rounded-xl ${danger ? "bg-white/20 text-white" : `${TONE[k].soft} ${TONE[k].text}`}`}
            >
              <Icon className="h-7 w-7" />
            </span>
            <span className="flex flex-col">
              <span className="text-2xl font-semibold">{k}</span>
              <span className={`mt-1 text-sm ${danger ? "text-white/85" : "text-muted"}`}>{ISI[k]}</span>
            </span>
            {state === "lit" && (
              <span
                className={`absolute right-4 top-3 font-mono text-[11px] font-semibold tracking-[0.06em] ${danger ? "text-white" : TONE[k].text}`}
              >
                BUANG DI SINI
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}
