import path from "node:path";
import { defineConfig, devices } from "@playwright/test";

const API_URL = "http://127.0.0.1:8080";
// Not 3000: that port is commonly taken by other local tools (e.g. Grafana), and reuseExistingServer would silently test them.
const PORT = 3100;

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: "list",
  timeout: 60_000,
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    ...devices["Desktop Chrome"],
    launchOptions: {
      args: [
        "--use-fake-ui-for-media-stream",
        "--use-fake-device-for-media-stream",
        `--use-file-for-fake-video-capture=${path.resolve(__dirname, "e2e/fixtures/bottle.y4m")}`,
      ],
    },
  },
  projects: [{ name: "chromium" }],
  webServer: {
    command: "npm run build && npm run start -- -p 3100",
    url: `http://127.0.0.1:${PORT}`,
    timeout: 300_000,
    // Opt-in only: a stale server on this port may have been built with another NEXT_PUBLIC_API_URL.
    reuseExistingServer: process.env.E2E_REUSE === "1",
    env: { NEXT_PUBLIC_API_URL: API_URL },
  },
});
