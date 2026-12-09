import type { Page, Route } from "@playwright/test";

export const API = "http://127.0.0.1:8080";

const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, POST, OPTIONS",
  "access-control-allow-headers": "*",
};

export const HEALTH_OK = { status: "ok", model_version: "e2e-1", model_loaded: true };

export const PROB_PLASTIK = { organik: 0.02, plastik: 0.93, kertas: 0.02, logam: 0.01, kaca: 0.01, b3: 0.01 };
export const PROB_RAGU = { organik: 0.1, plastik: 0.4, kertas: 0.05, logam: 0.38, kaca: 0.05, b3: 0.02 };

export const CLASSIFY_PLASTIK = {
  id: "id-plastik",
  kelas: "plastik",
  kategori: "Anorganik",
  confidence: 0.93,
  probabilitas: PROB_PLASTIK,
  perlu_konfirmasi: false,
  peringatan_b3: false,
  instruksi_b3: null,
  waktu_inferensi_ms: 120,
};

export const CLASSIFY_RAGU = {
  ...CLASSIFY_PLASTIK,
  id: "id-ragu",
  confidence: 0.4,
  probabilitas: PROB_RAGU,
  perlu_konfirmasi: true,
};

export const STATS = {
  total: 20,
  per_kategori: { Organik: 4, Anorganik: 13, B3: 3 },
  per_kelas: { organik: 4, plastik: 9, kertas: 2, logam: 2, b3: 3 },
  perlu_konfirmasi: 5,
  dikonfirmasi: 4,
  koreksi_beda: 2,
  b3_final: 3,
  peringatan_b3: 6,
};

/** Fulfills a route with the backend envelope and the CORS headers the cross-origin page needs. */
export function respond(route: Route, data: unknown, status = 200) {
  const success = status < 400;
  return route.fulfill({
    status,
    headers: CORS,
    contentType: "application/json",
    body: JSON.stringify({ success, data: success ? data : null, error: success ? null : "error" }),
  });
}

/** Mocks one backend endpoint; answers CORS preflights itself and passes real requests to `handler`. */
export async function mockApi(page: Page, path: string, handler: (route: Route) => unknown) {
  await page.route(`${API}${path}`, (route) => {
    if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers: CORS });
    return handler(route);
  });
}

/**
 * Resolves once the fake webcam shows the plain background in the detection zone (the fixture
 * loops plain -> dark square -> plain), so calibration never captures the square as background.
 */
export async function waitForPlainZone(page: Page) {
  await page.waitForFunction(() => {
    const video = document.querySelector("video");
    if (!video || video.videoWidth === 0) return false;
    const canvas = document.createElement("canvas");
    canvas.width = 1;
    canvas.height = 1;
    const ctx = canvas.getContext("2d");
    if (!ctx) return false;
    // Center of the zone: x = W/2, y = H - 0.05H - 0.225H.
    ctx.drawImage(video, video.videoWidth / 2, video.videoHeight * 0.725, 1, 1, 0, 0, 1, 1);
    return ctx.getImageData(0, 0, 1, 1).data[0] > 150;
  });
}
