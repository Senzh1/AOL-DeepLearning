import type { RefObject } from "react";
import type { Phase } from "@/lib/detector";
import { TONE } from "@/lib/theme";
import type { Kategori } from "@/lib/types";

export interface ZoneLabel {
  text: string;
  /** null = the model is unsure; the tag is drawn in the warning color. */
  kategori: Kategori | null;
}

interface Props {
  videoRef: RefObject<HTMLVideoElement | null>;
  phase?: Phase;
  /** Increment to play a 150 ms white flash on the detection zone. */
  flashKey?: number;
  /** Detection-style tag drawn above the zone, e.g. "plastik 0.92". */
  label?: ZoneLabel | null;
}

const PHASE_BORDER: Record<Phase, string> = {
  uncalibrated: "border-white/60",
  empty: "border-org",
  holding: "border-amber-400",
  locked: "border-amber-400",
};

const PHASE_TEXT: Record<Phase, string> = {
  uncalibrated: "belum dikalibrasi",
  empty: "siap · zona kosong",
  holding: "menahan…",
  locked: "terkunci",
};

const CORNER = "absolute h-4 w-4 border-white";

// The container takes the video's own aspect ratio (no object-cover cropping or letterboxing),
// so percentage-based overlay coordinates map exactly onto the frame used by zoneRect().
export function CameraView({ videoRef, phase = "uncalibrated", flashKey = 0, label = null }: Props) {
  return (
    <div className="relative overflow-hidden rounded-[10px] bg-neutral-900">
      <video
        ref={videoRef}
        muted
        playsInline
        autoPlay
        aria-label="Tampilan kamera"
        className="block h-auto w-full -scale-x-100"
      />
      <div
        aria-hidden
        data-testid="zona-deteksi"
        data-phase={phase}
        className={`pointer-events-none absolute bottom-[5%] left-1/2 aspect-square h-[45%] -translate-x-1/2 rounded-md border-2 transition-colors ${PHASE_BORDER[phase]}`}
      >
        <span className={`${CORNER} -left-0.5 -top-0.5 rounded-tl-md border-l-[3px] border-t-[3px]`} />
        <span className={`${CORNER} -right-0.5 -top-0.5 rounded-tr-md border-r-[3px] border-t-[3px]`} />
        <span className={`${CORNER} -bottom-0.5 -left-0.5 rounded-bl-md border-b-[3px] border-l-[3px]`} />
        <span className={`${CORNER} -bottom-0.5 -right-0.5 rounded-br-md border-b-[3px] border-r-[3px]`} />
        {label && (
          <span
            className={`absolute -left-0.5 -top-0.5 -translate-y-full whitespace-nowrap rounded-t-md rounded-br-md px-2 py-1 font-mono text-sm font-medium text-white ${label.kategori ? TONE[label.kategori].bg : "bg-amber-500"}`}
          >
            {label.text}
          </span>
        )}
        {flashKey > 0 && (
          <div
            key={flashKey}
            data-testid="zona-flash"
            className="h-full w-full"
            style={{ animation: "zone-flash 150ms ease-out forwards" }}
          />
        )}
      </div>
      <div className="pointer-events-none absolute left-3 top-3 flex items-center gap-2 font-mono text-xs font-medium text-white">
        <span className="flex items-center gap-1.5 rounded-lg bg-black/55 px-2.5 py-1.5 backdrop-blur">
          <span className="h-2 w-2 rounded-full bg-red-500" />
          LIVE
        </span>
        <span className="rounded-lg bg-black/55 px-2.5 py-1.5 backdrop-blur">{PHASE_TEXT[phase]}</span>
      </div>
    </div>
  );
}
