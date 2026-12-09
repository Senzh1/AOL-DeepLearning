import type { RefObject } from "react";
import type { Phase } from "@/lib/detector";

interface Props {
  videoRef: RefObject<HTMLVideoElement | null>;
  phase?: Phase;
  /** Increment to play a 150 ms white flash on the detection zone. */
  flashKey?: number;
}

const PHASE_BORDER: Record<Phase, string> = {
  uncalibrated: "border-neutral-400",
  empty: "border-green-500",
  holding: "border-yellow-400",
  locked: "border-yellow-400",
};

// The container takes the video's own aspect ratio (no object-cover cropping or letterboxing),
// so percentage-based overlay coordinates map exactly onto the frame used by zoneRect().
export function CameraView({ videoRef, phase = "uncalibrated", flashKey = 0 }: Props) {
  return (
    <div className="relative overflow-hidden rounded-lg bg-black">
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
        className={`pointer-events-none absolute bottom-[5%] left-1/2 aspect-square h-[45%] -translate-x-1/2 border-2 ${PHASE_BORDER[phase]}`}
      >
        {flashKey > 0 && (
          <div
            key={flashKey}
            data-testid="zona-flash"
            className="h-full w-full"
            style={{ animation: "zone-flash 150ms ease-out forwards" }}
          />
        )}
      </div>
    </div>
  );
}
