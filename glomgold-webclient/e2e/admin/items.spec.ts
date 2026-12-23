import { expect, test } from "@playwright/test";

import { currentPeriodUtc, gotoHash, selectCombobox, signedIn, uniqueSuffix } from "../support";

test.describe("Admin items", () => {
  test.beforeEach(async ({ page }) => {
    await signedIn(page, "admin");
  });

  test("list renders item rows with user and account names", async ({ page }) => {
    await gotoHash(page, "/admin/items");

    const table = page.locator("#data-table tbody");
    await expect(page.locator("#data-table tbody tr[data-row-id]").first()).toBeVisible();
    await expect(page.getByRole("columnheader", { name: "Description" })).toBeVisible();
    await expect(page.getByRole("columnheader", { name: "User" })).toBeVisible();
    await expect(page.getByRole("columnheader", { name: "Account" })).toBeVisible();
    await expect(table).toContainText("Scrooge McDuck");
    await expect(table).toContainText(/Checking|Credit Card/);

    // Filtering by user swaps lookup columns to the other user's rows.
    await selectCombobox(page, "User", "Donald Duck");
    await page.getByRole("button", { name: "Filter" }).click();

    await expect(table).toContainText("Donald Duck");
    await expect(table).not.toContainText("Scrooge McDuck");
    await expect(table).toContainText(/Conta Corrente|Cartão de Crédito/);
  });

  test("edit form loads an existing item", async ({ page }) => {
    await gotoHash(page, "/admin/items");

    const row = page.locator("#data-table tbody tr[data-row-id]").first();
    await row.getByRole("link", { name: "Edit" }).click();

    await expect(page).toHaveURL(/\/admin\/items\/edit\//);
    await expect(page.getByLabel("Description", { exact: true })).not.toHaveValue("");
    await expect(page.getByLabel("Value", { exact: true })).not.toHaveValue("");
    await expect(page.getByLabel("Type", { exact: true })).toBeVisible();
    await expect(page.getByLabel("User", { exact: true })).toBeVisible();
    await expect(page.getByLabel("Account", { exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Save" })).toBeVisible();
  });

  test("create and delete an item", async ({ page }) => {
    const description = `E2E admin item ${uniqueSuffix()}`;
    const [year, month] = currentPeriodUtc().split("-");

    await gotoHash(page, "/admin/items/create");
    await selectCombobox(page, "Type", "Expense");
    await page.getByLabel("Description", { exact: true }).fill(description);
    await page.getByLabel("Value", { exact: true }).fill("33.5");
    await page.getByLabel("Year", { exact: true }).fill(String(Number(year)));
    await page.getByLabel("Month", { exact: true }).fill(String(Number(month)));
    await selectCombobox(page, "User", "Donald Duck");
    await selectCombobox(page, "Account", "Conta Corrente");
    await page.getByRole("button", { name: "Save" }).click();

    await expect(page).toHaveURL(/#\/admin\/items$/);
    await expect(page.getByRole("heading", { name: "Items" })).toBeVisible();
    await page.getByLabel("Description", { exact: true }).fill(description);
    await page.getByRole("button", { name: "Filter" }).click();

    const row = page.locator("#data-table tbody tr[data-row-id]").filter({ hasText: description });
    await expect(row).toBeVisible();
    await expect(row).toContainText("Donald Duck");
    await expect(row).toContainText("Conta Corrente");

    await row.getByRole("button", { name: "Delete" }).click();
    await page.getByRole("button", { name: "Delete" }).last().click();
    await expect(row).toHaveCount(0);
  });
});
