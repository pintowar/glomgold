import { expect, test } from "playwright-test-coverage";

import { gotoHash, signedIn } from "../support";

test.describe("Admin items", () => {
  test.beforeEach(async ({ page }) => {
    await signedIn(page, "admin");
  });

  test("list renders item rows with user and account names", async ({ page }) => {
    await gotoHash(page, "/admin/items");

    await expect(page.locator("#data-table tbody tr[data-row-id]").first()).toBeVisible();
    await expect(page.getByRole("columnheader", { name: "Description" })).toBeVisible();
    await expect(page.getByRole("columnheader", { name: "User" })).toBeVisible();
    await expect(page.getByRole("columnheader", { name: "Account" })).toBeVisible();
  });

  test("edit form loads an existing item", async ({ page }) => {
    await gotoHash(page, "/admin/items");

    const row = page.locator("#data-table tbody tr[data-row-id]").first();
    await row.getByRole("link", { name: "Edit" }).click();

    await expect(page).toHaveURL(/\/admin\/items\/edit\//);
    await expect(page.getByLabel("Description", { exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Save" })).toBeVisible();
  });
});
