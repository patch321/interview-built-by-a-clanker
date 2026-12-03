import { defineConfig, devices } from "@playwright/test";

// The app hardcodes its ports (API_BASE http://localhost:3001 in apps/web/src/lib/api.ts,
// CORS origin http://localhost:5173 in apps/api/src/index.ts), so e2e must use 3001 / 5173.
// If dev servers are already running there, they are reused.
const WEB_PORT = 5173;
const API_PORT = 3001;

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  retries: 0,
  reporter: [["list"]],
  use: {
    baseURL: process.env.E2E_BASE_URL ?? `http://localhost:${WEB_PORT}`,
    trace: "off",
    screenshot: "only-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: [
    {
      // @acme/shared is consumed from dist/, so build it before starting the API.
      command: "pnpm --filter @acme/shared build && pnpm --filter @acme/api dev",
      url: `http://localhost:${API_PORT}/health`,
      reuseExistingServer: true,
      timeout: 120_000,
    },
    {
      command: "pnpm --filter @acme/web dev --strictPort",
      url: `http://localhost:${WEB_PORT}`,
      reuseExistingServer: true,
      timeout: 120_000,
    },
  ],
});
