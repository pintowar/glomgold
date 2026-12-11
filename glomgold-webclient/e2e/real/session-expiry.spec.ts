import { expect, test } from "playwright-test-coverage";

import { gotoHash, loginViaUi, signedIn, storedSession } from "./support";

test.describe("Session expiry", () => {
  test("stale session metadata is rejected by the server and redirects to /login", async ({ page, context }) => {
    await signedIn(page, "common");
    await context.clearCookies();

    await gotoHash(page, "/panel");

    await expect(page).toHaveURL(/#\/login/);
    await expect(page.locator("#username")).toBeVisible();
    expect(await storedSession(page)).toBeNull();
  });

  test("mid-session 401 redirects to /login and re-login returns to the panel", async ({ page, context }) => {
    await signedIn(page, "common");
    await gotoHash(page, "/panel");

    await context.clearCookies();
    await gotoHash(page, "/panel");

    await expect(page).toHaveURL(/#\/login\?to=/);

    await loginViaUi(page, "donald", "123123");
    await expect(page).toHaveURL(/#\/panel/);
  });
});
