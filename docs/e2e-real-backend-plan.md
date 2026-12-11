# Real-Backend E2E Test Plan

Goal: turn the Playwright suite (`glomgold-webclient/e2e`) from a mock-based suite
(`page.route` stubbing every `/api/**` call) into a true end-to-end suite that runs
against a real instance of the Micronaut backend (`glomgold-webserver`) plus a real
PostgreSQL database — and then run it on CI.

Status: implemented. Real-backend suite lives in `glomgold-webclient/e2e/real/`;
mock suite kept at `glomgold-webclient/e2e/mock/` (`E2E_MODE=mock`).
CI: `.github/workflows/e2e.yml` runs the real suite against a Postgres service.

---

## 1. Current state (what changes)

- `glomgold-webclient/playwright.config.ts` starts only the Vite dev server
  (`npm run dev`, port 3000) and never touches the backend.
- `e2e/support/api.ts` stubs `/api/**` via `page.route`; `e2e/support/auth.ts` seeds
  `localStorage` metadata and mocks login. Fixtures (`fixtures/*.ts`) are hard-coded
  payloads, not real data.
- Backend dev mode: `MICRONAUT_ENVIRONMENTS=dev` (+ `sample` to seed demo users),
  `application-dev.yaml` (plain-HTTP safe: `cookie-secure: false`), port 8080,
  Postgres via `DB_HOST/DB_PORT/DB_NAME/DB_USERNAME/DB_PASSWORD`.
- `SeedInitializer` (dev/prod) seeds users on startup when `dev` (and, in prod,
  `sample`) is active: `admin/admin` (admin), `scrooge/123123` and `donald/123123`
  (common users with checking/credit-card accounts and a few items).
- Existing CI (`.github/workflows/gradle_develop.yml`) already runs the webclient
  `:test` task, which runs Playwright — but against mocked APIs.

## 2. Target architecture

Two viable approaches; pick one (recommendation in §2.1).

### 2.1 Recommended: real backend + real DB, Playwright drives the real SPA

- Backend runs as a JVM process (`java -jar glomgold-webserver/build/libs/*.jar`,
  or `./gradlew :glomgold-webserver:run`) with `MICRONAUT_ENVIRONMENTS=dev,sample`,
  `PORT=8080`, `DB_HOST=127.0.0.1`, `DB_NAME=glomgold_e2e`.
- Vite dev server stays as the SPA host (port 3000) and proxies `/api` to the backend
  (existing proxy in `vite.config.ts`). Playwright `webServer` starts **both** servers.
- Playwright config gains a second `webServer` entry (backend) and waits for readiness
  on `http://127.0.0.1:8080/api/management/health` (anonymous endpoint, see
  `application.yaml` `/api/management/health`) instead of only the Vite URL.
- `baseURL` stays `http://127.0.0.1:3000` (the SPA origin); tests never call the API
  directly.
- Alternatively (fully serving mode): build the client, put it on the server classpath
  (`-Pprod`) and run the jar alone — the jar serves the SPA from `classpath:public`.
  More production-like, but requires a client build in the test path and is slower to
  iterate. Keep this as a follow-up option, not the default.

### 2.2 Alternative: backend via Docker Compose

Reuse a new `docker-compose.e2e.yml` (postgres + pre-built jar image) started by a
Playwright `webServer`. Good for prod-like parity, but slower to iterate and needs
the Docker daemon + image build in CI. Not recommended as the primary path; keep
docker-compose as the manual smoke path.

## 3. Test isolation strategy

Playwright tests must not share mutable state across workers.

- **Fresh database per run**, not per test: CI uses a service container / fresh
  postgres; locally, a dedicated `glomgold_e2e` database (or the existing `glomgold`
  db with a drop/recreate step) is used. Liquibase already manages schema; the
  `dev` + `sample` env seeds users + accounts + items at startup.
- **Per-test data must be created and cleaned up by the test** (e.g. create account,
  assert, delete it). Add a `test.describe` fixture/helper that wraps each test in a
  fresh context (`page` is already isolated) and uses unique names/emails per run
  (e.g. `e2e-<workerId>-<timestamp>`) to avoid cross-worker collisions.
- Tests must **not** depend on the exact list contents of seeded data; assert on
  "contains"/"visible" rather than exact row counts. The current `panel`/`admin`
  fixtures assert exact contents and will need rewriting.
- Keep the suite **fast**: fullyParallel with 2–4 workers is fine against a fresh DB;
  consider `workers: 2` in CI if flakiness appears.

## 4. Changes by file

1. **New file `glomgold-webclient/e2e/support/backend.ts`**
   - Helper: `waitForBackend(url)` polling `/api/management/health` until 200.
   - Helper: real login flow (`loginViaUi` unchanged in shape, but no mock).

2. **`glomgold-webclient/playwright.config.ts`**
   - `webServer`: array of two entries —
     - `npm run dev` (vite, port 3000) — kept for SPA serving,
     - backend command (e.g. `./gradlew :glomgold-webserver:run` or `java -jar`,
       with `MICRONAUT_ENVIRONMENTS=dev,sample`, `PORT=8080`, `DB_HOST=127.0.0.1`,
       `DB_NAME=glomgold_e2e`), waiting on the health endpoint, `timeout: 180_000`.
   - Keep `reuseExistingServer: !process.env.CI`.
   - Add `--reporter=list` + HTML report; keep `playwright-test-coverage` wiring.
   - New env flag `E2E_MODE=real|mock` (default `real`) to keep the existing mock
     suite available for fast local iteration.

3. **`e2e/support/api.ts` / `e2e/support/auth.ts`**
   - Stop calling `page.route` in real mode. `signedIn` should perform a real login
     via the UI (or real cookie-based auth through `/api/login`) instead of seeding
     localStorage.
   - Keep the mock path behind `E2E_MODE=mock` for the fast suite.

4. **Specs to rewrite** (drop fixtures/mocks, use real seed users):
   - `login.spec.ts` — real login as `donald` (pt-BR panel), as `admin` (English
     dashboard), invalid-credentials case.
   - `guards.spec.ts` — real login + navigation; guard redirects are server-enforced.
   - `session-expiry.spec.ts` — replace mock-based stale-session test with real
     behavior: short `JWT_EXPIRATION_SECONDS` (e.g. 2–5s) test instance, or drop it
     in favor of a real cookie-expiry check.
   - `panel/accounts.spec.ts`, `panel/control.spec.ts`, `panel/profile.spec.ts`,
     `panel/report.spec.ts` — real login; create/delete accounts in-test; assert
     on rendered data, not fixture payloads.
   - `admin/users.spec.ts`, `admin/items.spec.ts`, `admin/accounts.spec.ts` — real
     admin login; list/create/edit/delete against the real backend with cleanup.

5. **Fixtures** — delete `e2e/fixtures/*.ts` mock payloads; keep a small
   `e2e/fixtures/users.ts` with the known seed credentials and locale/timezone
   constants only.

6. **`package.json`** — add scripts:
   - `"e2e": "playwright test"` (real backend, default),
   - `"e2e:mock": "E2E_MODE=mock playwright test"` (fast local mock suite),
   - `"e2e:real"` explicit alias,
   - `"e2e:ui"` unchanged.

7. **Gradle** (`glomgold-webclient/build.gradle.kts`) — the `test` task should run the
   real-mode suite; keep a separate `testMock` task if the mock suite is still wanted.
   Backend startup is handled by Playwright's `webServer` (no Gradle task needed),
   but add a convenience `:glomgold-webclient:e2e` task that ensures the backend
   jar is built first (`:glomgold-webserver:build`).

## 5. CI plan

Add a new job (or new workflow, e.g. `.github/workflows/e2e.yml`) on the `develop`
branch family (same triggers as the existing develop CI):

```yaml
jobs:
  e2e:
    runs-on: ubuntu-latest
    services:
      postgres:
        image: postgres:latest
        env: { POSTGRES_USER: postgres, POSTGRES_PASSWORD: postgres, POSTGRES_DB: glomgold_e2e }
        ports: ['5432:5432']
        options: >-
          --health-cmd "pg_isready -U postgres" --health-interval 5s
          --health-timeout 5s --health-retries 10
    steps:
      - uses: actions/checkout@v4
      - uses: graalvm/setup-graalvm@v1   # or plain temurin for JVM-mode build
      - uses: gradle/actions/setup-gradle@v6
      - uses: actions/setup-node@v4 (node 24)
      - name: Build backend (JVM jar, not native)
        run: ./gradlew :glomgold-webserver:build -x test
      - name: Install client deps + Playwright
        run: cd glomgold-webclient && npm ci && npx playwright install --with-deps chromium
      - name: Run real-backend e2e
        run: cd glomgold-webclient && npm run e2e
        env:
          DB_HOST: 127.0.0.1
          DB_NAME: glomgold_e2e
          E2E_MODE: real
      - uses: actions/upload-artifact@v4 (playwright report + test-results)
```

Notes:
- Keep the existing `:glomgold-webclient:test` Gradle task for the fast/mock path in
  the existing develop CI; the new workflow is the source of truth for real e2e.
- Optionally run real e2e in parallel with the existing unit-test job (it is slow —
  expect several minutes).
- On failure, upload the HTML report artifact and the Playwright JSON/JUnit results.
- Consider a nightly full run + PR-time smoke subset if the full suite is too slow
  for every PR (e.g. `--grep @smoke`).

## 6. Risks / open questions

- **Backend build time in CI** (JVM jar): keep it to `build`, not `nativeTest`/AOT;
  native builds are only for the prod release.
- **Seed data is not fully deterministic** (`SeedInitializer` uses `glomgold.random.seed=42`
  and `YearMonth.now()`); tests must not assume exact item counts or dates.
- **Session-expiry test**: real expiry is hard to trigger deterministically; either
  run a dedicated backend instance with `JWT_EXPIRATION_SECONDS=2` for that spec
  or drop the test and rely on the guard redirect test.
- **Cookie-secure**: dev mode disables Secure cookies so plain HTTP works; keep
  `MICRONAUT_ENVIRONMENTS=dev` (not `prod`) for e2e.
- **Vite proxy**: if the backend is run outside the Playwright `webServer` lifecycle
  (e.g. manually), `reuseExistingServer` must be set so the suite doesn't fight an
  already-running backend.
- **Flakiness**: fullyParallel + shared DB can flake; mitigate with per-worker
  namespacing and a fresh DB per run. If flakiness persists, reduce workers or
  split specs into serial groups.

## 7. Suggested execution order

1. Add `E2E_MODE` + `waitForBackend` helper and a `webServer` array entry; keep
   mock suite passing.
2. Convert `login.spec.ts` to real mode (proof of concept) — validate the whole
   backend + DB startup path in CI.
3. Convert `guards.spec.ts`, `session-expiry.spec.ts`, `panel/*`, `admin/*`.
4. Add CI workflow; run on develop and verify green.
5. Keep the mock suite as `e2e:mock` for fast local feedback; deprecate it later.
