import { expect, test } from "@playwright/test";

import { gotoHash, signedIn } from "./support";

test.describe("Route guards", () => {
  test("common user visiting /admin is redirected to /panel", async ({ page }) => {
    await signedIn(page, "common");
    await gotoHash(page, "/admin/users");

    // CanAccess bounces common users to /panel.
    await expect(page).toHaveURL(/#\/panel/);

    // Authenticated revisit of an admin resource is bounced by CanAccess.
    await gotoHash(page, "/admin/users");
    await expect(page).toHaveURL(/#\/panel/);
  });

  test("admin user visiting /admin stays and the dashboard renders", async ({ page }) => {
    await signedIn(page, "admin");
    await gotoHash(page, "/panel");
    await gotoHash(page, "/admin");

    await expect(page).toHaveURL(/#\/admin\/dashboard$/);
    await expect(page.getByText("Management Info")).toBeVisible();
  });

  test("common user visiting /panel and /monthly-items stays", async ({ page }) => {
    await signedIn(page, "common");
    await gotoHash(page, "/panel");

    await expect(page).toHaveURL(/#\/panel$/);
    await expect(page.getByRole("link", { name: "Livro Mensal" })).toBeVisible();

    await gotoHash(page, "/monthly-items");
    await expect(page).toHaveURL(/#\/monthly-items$/);
    await expect(page.getByTestId("period-summary-card")).toBeVisible();
  });

  test("unauthenticated visits to protected routes redirect to /login", async ({ page }) => {
    await gotoHash(page, "/panel");

    await expect(page).toHaveURL(/#\/login/);
    await expect(page.locator("#username")).toBeVisible();

    await gotoHash(page, "/admin/users");
    await expect(page).toHaveURL(/#\/login/);
  });
});
