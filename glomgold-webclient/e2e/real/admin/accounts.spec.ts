import { expect, test } from "playwright-test-coverage";

import { gotoHash, signedIn } from "../support";

test.describe("Admin accounts", () => {
  test.beforeEach(async ({ page }) => {
    await signedIn(page, "admin");
  });

  test("list renders account rows with user names", async ({ page }) => {
    await gotoHash(page, "/admin/accounts");

    await expect(page.locator("#data-table tbody tr[data-row-id]").first()).toBeVisible();
    await expect(page.locator("#data-table tbody")).toContainText("Conta Corrente");
    await expect(page.locator("#data-table tbody")).toContainText("Cartão de Crédito");
    await expect(page.getByRole("columnheader", { name: "Name" })).toBeVisible();
    await expect(page.getByRole("columnheader", { name: "User" })).toBeVisible();
  });

  test("edit form loads an existing account", async ({ page }) => {
    await gotoHash(page, "/admin/accounts");

    const row = page.locator("#data-table tbody tr[data-row-id]").first();
    await row.getByRole("link", { name: "Edit" }).click();

    await expect(page).toHaveURL(/\/admin\/accounts\/edit\//);
    await expect(page.getByLabel("Name", { exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Save" })).toBeVisible();
  });
});
