import path from "node:path";

import { defineConfig, devices } from "@playwright/test";

const inheritedEnv = Object.fromEntries(
  Object.entries(process.env).filter((entry): entry is [string, string] => entry[1] !== undefined)
);

const backendPort = process.env.E2E_BACKEND_PORT ?? "8080";
const apiProxyTarget = process.env.VITE_API_PROXY_TARGET ?? `http://localhost:${backendPort}/`;
const nativeBackend =
  process.env.E2E_BACKEND_COMMAND ??
  path.join(
    "..",
    "glomgold-webserver",
    "build",
    "native",
    "nativeCompile",
    `glomgold-webserver${process.platform === "win32" ? ".exe" : ""}`
  );

/**
 * Real-backend suite: drives the SPA against the actual Micronaut backend and
 * a disposable PostgreSQL database. Use `npm run e2e:real` so the database is
 * started, seeded and torn down automatically.
 */
export default defineConfig({
  testDir: "./e2e",
  // Real mode shares one seeded database, so tests must not mutate concurrently.
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: [
    ["list"],
    ["html", { open: "never" }],
  ],
  use: {
    baseURL: "http://127.0.0.1:3000",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    video: "retain-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: [
    {
      // The native backend serves the API the SPA consumes (vite proxies /api to it).
      command: nativeBackend,
      url: `http://127.0.0.1:${backendPort}/api/management/health`,
      env: {
        ...inheritedEnv,
        MICRONAUT_ENVIRONMENTS: "dev",
        PORT: backendPort,
        DB_HOST: process.env.DB_HOST ?? "127.0.0.1",
        DB_PORT: process.env.DB_PORT ?? "5432",
        DB_NAME: process.env.DB_NAME ?? "glomgold_e2e",
        DB_USERNAME: process.env.DB_USERNAME ?? "postgres",
        DB_PASSWORD: process.env.DB_PASSWORD ?? "postgres",
      },
      reuseExistingServer: false,
      timeout: 120_000,
    },
    {
      command: "npm run dev",
      url: "http://127.0.0.1:3000",
      env: {
        ...inheritedEnv,
        VITE_API_PROXY_TARGET: apiProxyTarget,
      },
      reuseExistingServer: false,
      timeout: 120_000,
    },
  ],
});
