import { useEffect, useRef } from "react";

interface Props {
  cameraLive: boolean;
  onStart: () => void;
}

export const ONBOARDING_KEY = "smartbin.onboarded.v1";

export function Onboarding({ cameraLive, onStart }: Props) {
  const startRef = useRef<HTMLButtonElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);

  // Move focus into the dialog: heading on open, then the start button once it can be used.
  useEffect(() => {
    (cameraLive ? startRef : headingRef).current?.focus();
  }, [cameraLive]);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-ink/50 p-4 backdrop-blur-sm">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="onboarding-title"
        className="card w-full max-w-md p-7 shadow-2xl"
      >
        <h2 id="onboarding-title" ref={headingRef} tabIndex={-1} className="mb-4 text-2xl font-bold outline-none">
          Selamat datang 👋
        </h2>
        <ol className="mb-6 list-decimal space-y-2 pl-5 text-neutral-700 marker:font-mono marker:text-muted">
          <li>Izinkan akses kamera</li>
          <li>Jauhkan wajah dari kotak, lalu klik &quot;Kalibrasi &amp; mulai&quot;</li>
          <li>Pegang sampah di dalam kotak sampai berkedip</li>
        </ol>
        <button
          ref={startRef}
          type="button"
          onClick={onStart}
          disabled={!cameraLive}
          className="w-full rounded-[10px] bg-ink px-6 py-3 font-semibold text-white transition-opacity disabled:opacity-40"
        >
          Kalibrasi &amp; mulai
        </button>
      </div>
    </div>
  );
}
