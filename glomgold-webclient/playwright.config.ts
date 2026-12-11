import { defineConfig, devices } from "@playwright/test";
import { test as baseTest } from "playwright-test-coverage";

const test = baseTest;

/**
 * Real mode (default) starts the actual backend (gradle run + vite proxy) and
 * drives the real SPA against a dedicated Postgres database. Mock mode keeps
 * the previous behavior for fast local iteration.
 */
const realMode = process.env.E2E_MODE !== "mock";

export default defineConfig({
  testDir: realMode ? "./e2e/real" : "./e2e/mock",
  // Real mode shares one seeded database, so tests must not mutate concurrently.
  fullyParallel: !realMode,
  workers: realMode ? 1 : undefined,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: [
    ["list"],
    ["html", { open: "never" }],
    process.env.VITE_COVERAGE && ["json", { outputFile: "coverage/playwright-coverage.json" }],
  ].filter(Boolean),
  use: {
    baseURL: "http://127.0.0.1:3000",
    trace: "on-first-retry",
    screenshot: "only-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: realMode
    ? [
        {
          // The backend serves the API the SPA consumes (vite proxies /api to it).
          command: "../gradlew :glomgold-webserver:run",
          url: "http://127.0.0.1:8080/api/management/health",
          env: {
            DB_HOST: process.env.DB_HOST ?? "127.0.0.1",
            DB_PORT: process.env.DB_PORT ?? "5432",
            DB_NAME: process.env.DB_NAME ?? "glomgold_e2e",
            DB_USERNAME: process.env.DB_USERNAME ?? "postgres",
            DB_PASSWORD: process.env.DB_PASSWORD ?? "postgres",
          },
          reuseExistingServer: !process.env.CI,
          timeout: 180_000,
        },
        {
          command: "npm run dev",
          url: "http://127.0.0.1:3000",
          reuseExistingServer: !process.env.CI,
          timeout: 120_000,
        },
      ]
    : {
        // The whole API is stubbed per test, so only the Vite dev server is needed.
        command: "npm run dev",
        url: "http://127.0.0.1:3000",
        reuseExistingServer: !process.env.CI,
        timeout: 120_000,
      },
});
