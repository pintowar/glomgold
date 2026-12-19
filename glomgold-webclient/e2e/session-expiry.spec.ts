import { expect, test } from "@playwright/test";

import { gotoHash, loginViaUi, signedIn, storedSession } from "./support";

test.describe("Session expiry", () => {
  test("stale session metadata is rejected by the server and redirects to /login", async ({ page, context }) => {
    await signedIn(page, "common");
    await context.clearCookies();

    // The browser still holds the client-side session metadata; reloading hits
    // the real backend without the cookie and must reject it with 401.
    await page.reload();

    await expect(page).toHaveURL(/#\/login/);
    await expect(page.locator("#username")).toBeVisible();
    expect(await storedSession(page)).toBeNull();
  });

  test("mid-session 401 redirects to /login and re-login returns to the panel", async ({ page, context }) => {
    await signedIn(page, "common");
    await gotoHash(page, "/panel");
    await expect(page.getByTestId("period-summary-card")).toBeVisible();

    await context.clearCookies();
    await page.reload();

    await expect(page).toHaveURL(/#\/login\?to=/);
    expect(await storedSession(page)).toBeNull();

    await loginViaUi(page, "donald", "123123");
    await expect(page).toHaveURL(/#\/panel/);
    await expect(page.getByRole("link", { name: "Livro Mensal" })).toBeVisible();
  });

  test("re-login after in-tab expiry works without reloading", async ({ page, context }) => {
    await signedIn(page, "common");
    await gotoHash(page, "/panel");
    await expect(page.getByTestId("period-summary-card")).toBeVisible();

    await context.clearCookies();

    // Trigger a client-side navigation so the next panel query receives a 401
    // while the SPA and its React Query cache stay mounted (no document reload).
    await page.evaluate(() => {
      window.location.hash = "#/panel/yearly-report";
    });

    await expect(page).toHaveURL(/#\/login\?to=/);
    expect(await storedSession(page)).toBeNull();

    await loginViaUi(page, "donald", "123123");

    await expect(page.locator("table a").first()).toBeVisible();
    await expect(page).toHaveURL(/#\/panel\/yearly-report/);
    await expect(page.getByRole("link", { name: "Livro Mensal" })).toBeVisible();
  });
});
