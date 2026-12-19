import { expect, test } from "@playwright/test";

import { gotoHash, loginViaUi, logoutViaUi, signedIn, storedSession } from "./support";

test.describe("Login", () => {
  test.beforeEach(async ({ page }) => {
    await gotoHash(page, "/login");
  });

  test("common user lands on the panel in Portuguese", async ({ page }) => {
    await loginViaUi(page, "donald", "123123");

    await expect(page).toHaveURL(/#\/panel$/);
    await expect(page.getByRole("link", { name: "Livro Mensal" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Relatório Anual" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Relatório Geral" })).toBeVisible();

    // The panel chrome (summary card + items/stats) renders.
    await expect(page.getByTestId("period-summary-card")).toBeVisible();
    await expect(page.getByTestId("month-items-card")).toBeVisible();

    expect(await storedSession(page)).toContain("donald");
  });

  test("admin user lands on the dashboard in English", async ({ page }) => {
    await loginViaUi(page, "admin", "admin");

    await expect(page).toHaveURL(/#\/admin\/dashboard$/);
    await expect(page.getByRole("link", { name: "Dashboard" })).toBeVisible();
    await expect(page.getByText("Management Info")).toBeVisible();

    expect(await storedSession(page)).toContain("ROLE_ADMIN");
  });

  test("invalid credentials keep the user on the login page and notify", async ({ page }) => {
    await loginViaUi(page, "donald", "wrong");

    await expect(page.locator("[data-sonner-toast]")).toBeVisible();
    await expect(page).toHaveURL(/#\/login/);
    expect(await storedSession(page)).toBeNull();
  });

  test("logout clears the session and protects the panel again", async ({ page }) => {
    await signedIn(page, "common");
    await expect.poll(() => storedSession(page)).toContain("donald");

    await logoutViaUi(page, "common");

    await expect(page).toHaveURL(/#\/login/);
    expect(await storedSession(page)).toBeNull();

    await gotoHash(page, "/panel");
    await expect(page).toHaveURL(/#\/login/);
    await expect(page.locator("#username")).toBeVisible();
  });

  test("session survives a full page reload", async ({ page }) => {
    await signedIn(page, "common");
    await gotoHash(page, "/monthly-items");
    await expect(page.getByTestId("period-summary-card")).toBeVisible();

    await page.reload();

    await expect(page).toHaveURL(/#\/monthly-items/);
    await expect(page.getByTestId("period-summary-card")).toBeVisible();
    expect(await storedSession(page)).toContain("donald");
  });
});
