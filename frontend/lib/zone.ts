export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export const ZONE_SIZE_FRAC = 0.45;
export const ZONE_BOTTOM_MARGIN_FRAC = 0.05;

export function zoneRect(videoW: number, videoH: number): Rect | null {
  if (videoW <= 0 || videoH <= 0) return null;
  const side = Math.round(ZONE_SIZE_FRAC * videoH);
  const margin = Math.round(ZONE_BOTTOM_MARGIN_FRAC * videoH);
  return {
    x: Math.round((videoW - side) / 2),
    y: videoH - margin - side,
    w: side,
    h: side,
  };
}

function drawCrop(video: HTMLVideoElement, rect: Rect, outW: number, outH: number) {
  const canvas = document.createElement("canvas");
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("Canvas 2D tidak tersedia.");
  ctx.drawImage(video, rect.x, rect.y, rect.w, rect.h, 0, 0, outW, outH);
  return { canvas, ctx };
}

export function cropToJpeg(video: HTMLVideoElement, rect: Rect, quality = 0.9): Promise<Blob> {
  const { canvas } = drawCrop(video, rect, rect.w, rect.h);
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("Gagal membuat gambar."))),
      "image/jpeg",
      quality,
    );
  });
}

export function sampleGray(video: HTMLVideoElement, rect: Rect, size = 64): Uint8Array {
  const { ctx } = drawCrop(video, rect, size, size);
  const { data } = ctx.getImageData(0, 0, size, size);
  const gray = new Uint8Array(size * size);
  for (let i = 0; i < gray.length; i++) {
    gray[i] = 0.299 * data[i * 4] + 0.587 * data[i * 4 + 1] + 0.114 * data[i * 4 + 2];
  }
  return gray;
}
