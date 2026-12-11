import { expect, test } from "playwright-test-coverage";

import { gotoHash, loginViaUi, storedSession } from "./support";

test.describe("Login", () => {
  test.beforeEach(async ({ page }) => {
    await gotoHash(page, "/login");
  });

  test("common user lands on the panel in Portuguese", async ({ page }) => {
    await loginViaUi(page, "donald", "123123");

    await expect(page).toHaveURL(/#\/panel$/);
    await expect(page.getByRole("link", { name: "Painel" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Relatório Anual" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Relatório Geral" })).toBeVisible();

    // The panel chrome (summary card + items/stats) renders.
    await expect(page.getByTestId("period-summary-card")).toBeVisible();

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
});
