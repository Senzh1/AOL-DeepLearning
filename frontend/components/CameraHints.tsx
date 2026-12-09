interface PromptProps {
  onCalibrate: () => void;
}

export function CalibratePrompt({ onCalibrate }: PromptProps) {
  return (
    <div
      role="status"
      className="absolute inset-x-3 top-3 z-10 flex flex-wrap items-center justify-center gap-3 rounded-[10px] bg-black/70 p-3 text-sm font-medium text-white backdrop-blur"
    >
      <span>Jauhkan tangan dan wajah dari kotak, lalu klik Kalibrasi.</span>
      <button
        type="button"
        onClick={onCalibrate}
        className="rounded-lg bg-anorg px-3 py-1 font-semibold text-white"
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
      className="absolute inset-x-3 top-3 z-10 rounded-[10px] bg-amber-400 p-3 text-center text-sm font-semibold text-black"
    >
      Kotak kuning terus? Angkat sampahnya, lalu klik Kalibrasi ulang.
    </div>
  );
}
