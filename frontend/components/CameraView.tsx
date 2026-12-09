import type { RefObject } from "react";

interface Props {
  videoRef: RefObject<HTMLVideoElement | null>;
}

// The container takes the video's own aspect ratio (no object-cover cropping or letterboxing),
// so percentage-based overlay coordinates map exactly onto the frame used by zoneRect().
export function CameraView({ videoRef }: Props) {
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
        className="pointer-events-none absolute bottom-[5%] left-1/2 aspect-square h-[45%] -translate-x-1/2 border-2 border-white/90"
      />
    </div>
  );
}
