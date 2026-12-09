import { expect, test } from "@playwright/test";
import { HEALTH_OK, STATS, mockApi, respond } from "./helpers";

test("stats_show_four_numbers_and_navigate", async ({ page }) => {
  // Skip the onboarding dialog, whose overlay would cover the nav links on the Bin page.
  await page.addInitScript(() => localStorage.setItem("smartbin.onboarded.v1", "1"));
  await mockApi(page, "/health", (route) => respond(route, HEALTH_OK));
  await mockApi(page, "/stats", (route) => respond(route, STATS));

  await page.goto("/statistik");
  const expected: [string, string][] = [
    ["Total sampah terpilah", "20"],
    ["B3 tertangani (akhir)", "3"],
    ["Dibantu pengguna (ragu)", "5"],
    ["Pilihan pengguna ≠ tebakan model", "2"],
  ];
  for (const [label, value] of expected) {
    const tile = page.getByText(label, { exact: true }).locator("..");
    await expect(tile.getByText(value, { exact: true })).toBeVisible();
  }

  await page.getByRole("link", { name: "Bin" }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("button", { name: "Foto" })).toBeVisible();

  await page.getByRole("link", { name: "Statistik" }).click();
  await expect(page).toHaveURL(/\/statistik$/);
  await expect(page.getByText("Total sampah terpilah")).toBeVisible();
});
