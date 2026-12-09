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
    <div className="fixed inset-0 z-20 flex items-center justify-center bg-black/60 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="onboarding-title"
        className="w-full max-w-md rounded-lg bg-white p-6 shadow-xl"
      >
        <h2 id="onboarding-title" ref={headingRef} tabIndex={-1} className="mb-3 text-xl font-bold">
          Selamat datang 👋
        </h2>
        <ol className="mb-4 list-decimal space-y-1 pl-5">
          <li>Izinkan akses kamera</li>
          <li>Jauhkan wajah dari kotak, lalu klik &quot;Kalibrasi &amp; mulai&quot;</li>
          <li>Pegang sampah di dalam kotak sampai berkedip</li>
        </ol>
        <button
          ref={startRef}
          type="button"
          onClick={onStart}
          disabled={!cameraLive}
          className="rounded-lg bg-blue-600 px-6 py-3 font-semibold text-white disabled:opacity-50"
        >
          Kalibrasi &amp; mulai
        </button>
      </div>
    </div>
  );
}
