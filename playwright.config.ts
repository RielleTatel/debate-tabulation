import { defineConfig } from "@playwright/test";
import { existsSync } from "node:fs";
export const browserDatabase =
  process.env.BROWSER_DATABASE_URL ??
  "postgresql://floor@127.0.0.1:55432/floor_browser_test";
export default defineConfig({
  testDir: "./tests/browser",
  globalSetup: "./tests/browser/setup.ts",
  workers: 1,
  timeout: 90000,
  expect: { timeout: 10000 },
  use: {
    baseURL: "http://127.0.0.1:5173",
    headless: true,
    actionTimeout: 10000,
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
    ...(existsSync(
      "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    )
      ? { channel: "chrome" }
      : {}),
  },
  webServer: {
    command: "npm run dev",
    url: "http://127.0.0.1:5173/api/health",
    timeout: 60000,
    reuseExistingServer: false,
    env: {
      DATABASE_URL: browserDatabase,
      SESSION_SECRET: "browser-acceptance-only-secret-at-least-32-characters",
      PORT: "3001",
    },
  },
});
