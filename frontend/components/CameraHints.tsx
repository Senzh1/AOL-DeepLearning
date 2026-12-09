interface PromptProps {
  onCalibrate: () => void;
}

export function CalibratePrompt({ onCalibrate }: PromptProps) {
  return (
    <div
      role="status"
      className="absolute inset-x-0 top-0 z-10 flex flex-wrap items-center justify-center gap-3 bg-black/70 p-3 text-white"
    >
      <span>Jauhkan tangan dan wajah dari kotak, lalu klik Kalibrasi.</span>
      <button
        type="button"
        onClick={onCalibrate}
        className="rounded bg-blue-600 px-3 py-1 font-semibold text-white"
      >
        Kalibrasi
      </button>
    </div>
  );
}

export function StuckHint() {
  return (
    <div
      role="status"
      className="absolute inset-x-0 top-0 z-10 bg-yellow-400 p-3 text-center font-semibold text-black"
    >
      Kotak kuning terus? Angkat sampahnya, lalu klik Kalibrasi ulang.
    </div>
  );
}
