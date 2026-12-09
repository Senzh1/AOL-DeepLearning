import { expect, test } from "@playwright/test";
import {
  CLASSIFY_PLASTIK,
  CLASSIFY_RAGU,
  HEALTH_OK,
  mockApi,
  respond,
  waitForPlainZone,
} from "./helpers";

test("auto_capture_lights_compartment", async ({ page }) => {
  let classifyCalls = 0;
  await mockApi(page, "/health", (route) => respond(route, HEALTH_OK));
  await mockApi(page, "/classify", (route) => {
    classifyCalls++;
    return respond(route, CLASSIFY_PLASTIK);
  });

  await page.goto("/");
  await waitForPlainZone(page);
  await page.getByRole("button", { name: "Kalibrasi & mulai" }).click();
  await expect(page.getByTestId("zona-deteksi")).toHaveAttribute("data-phase", /empty|holding|locked/);

  await expect(page.getByTestId("komp-Anorganik")).toHaveAttribute("data-state", "lit", { timeout: 15_000 });
  expect(classifyCalls).toBe(1);

  // The zone stays locked for the rest of the appearance; it returns to "empty" only once the
  // square is gone. Bound the whole appearance, then assert there was exactly one capture.
  const zone = page.getByTestId("zona-deteksi");
  await expect.poll(() => zone.getAttribute("data-phase"), { timeout: 15_000 }).toBe("empty");
  expect(classifyCalls).toBe(1);

  // The loop brings the square back: the detector re-arms and captures once more.
  await expect.poll(() => classifyCalls, { timeout: 20_000 }).toBe(2);
});

test("returning_visitor_calibrates_via_prompt_then_auto_captures", async ({ page }) => {
  let classifyCalls = 0;
  await page.addInitScript(() => localStorage.setItem("smartbin.onboarded.v1", "1"));
  await mockApi(page, "/health", (route) => respond(route, HEALTH_OK));
  await mockApi(page, "/classify", (route) => {
    classifyCalls++;
    return respond(route, CLASSIFY_PLASTIK);
  });

  await page.goto("/");
  await expect(page.getByText("Jauhkan tangan dan wajah dari kotak, lalu klik Kalibrasi.")).toBeVisible();
  await waitForPlainZone(page);
  await page.getByRole("button", { name: "Kalibrasi", exact: true }).click();
  await expect(page.getByText(/Jauhkan tangan dan wajah/)).toBeHidden();

  await expect(page.getByTestId("komp-Anorganik")).toHaveAttribute("data-state", "lit", { timeout: 15_000 });
  expect(classifyCalls).toBeGreaterThanOrEqual(1);
});

test("uncertain_then_pick", async ({ page }) => {
  let confirmBody: unknown = null;
  await mockApi(page, "/health", (route) => respond(route, HEALTH_OK));
  await mockApi(page, "/classify", (route) => respond(route, CLASSIFY_RAGU));
  await mockApi(page, "/confirm", (route) => {
    confirmBody = route.request().postDataJSON();
    return respond(route, null);
  });

  await page.goto("/");
  await waitForPlainZone(page);
  await page.getByRole("button", { name: "Kalibrasi & mulai" }).click();

  await expect(page.getByText(/Sistem ragu/)).toBeVisible({ timeout: 10_000 });
  await expect(page.getByTestId("komp-Anorganik")).toHaveAttribute("data-state", "hint");

  await page.getByRole("button", { name: "logam", exact: true }).click();
  await expect(page.getByTestId("komp-Anorganik")).toHaveAttribute("data-state", "lit");
  expect(confirmBody).toEqual({ id: "id-ragu", kategori: "Anorganik", kelas: "logam" });
});

test("server_waking_then_ready", async ({ page }) => {
  let healthCalls = 0;
  await mockApi(page, `/health`, (route) => {
    healthCalls++;
    return healthCalls <= 2 ? respond(route, null, 503) : respond(route, HEALTH_OK);
  });

  await page.goto("/");
  await expect(page.getByText("Server sedang bangun (±1 menit)…")).toBeVisible();
  // The hook polls every 3 s: two 503s, then ready.
  await expect(page.getByText(/Server sedang bangun/)).toBeHidden({ timeout: 15_000 });
  expect(healthCalls).toBeGreaterThanOrEqual(3);
});

test("camera_denied", async ({ page }) => {
  // Chromium launch flags are per browser, not per context, so the fake-device flags of this
  // project cannot be dropped for one test. A real denied prompt would also surface differently
  // between headless builds (NotAllowedError vs NotFoundError). Rejecting getUserMedia with the
  // exact DOMException a denied prompt produces is deterministic and exercises the same code path.
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = () =>
      Promise.reject(new DOMException("Permission denied", "NotAllowedError"));
  });
  await mockApi(page, "/health", (route) => respond(route, HEALTH_OK));

  await page.goto("/");
  await expect(page.getByText(/Akses kamera ditolak/)).toBeVisible();
});
