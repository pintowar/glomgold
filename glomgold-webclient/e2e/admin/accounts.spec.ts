import { expect, test } from "@playwright/test";

import { gotoHash, selectCombobox, signedIn, uniqueSuffix } from "../support";

test.describe("Admin accounts", () => {
  test.beforeEach(async ({ page }) => {
    await signedIn(page, "admin");
  });

  test("list renders account rows with user names", async ({ page }) => {
    await gotoHash(page, "/admin/accounts");

    const table = page.locator("#data-table tbody");
    await expect(page.locator("#data-table tbody tr[data-row-id]").first()).toBeVisible();
    await expect(table).toContainText("Conta Corrente");
    await expect(table).toContainText("Cartão de Crédito");
    await expect(table).toContainText("Donald Duck");
    await expect(table).toContainText("Scrooge McDuck");
    await expect(page.getByRole("columnheader", { name: "Name" })).toBeVisible();
    await expect(page.getByRole("columnheader", { name: "User" })).toBeVisible();
  });

  test("filters by type and currency", async ({ page }) => {
    await gotoHash(page, "/admin/accounts");
    await expect(page.locator("#data-table tbody tr[data-row-id]").first()).toBeVisible();

    await selectCombobox(page, "Type", "Credit Card");
    await page.getByLabel("Currency", { exact: true }).fill("brl");
    await page.getByRole("button", { name: "Filter" }).click();

    const table = page.locator("#data-table tbody");
    await expect(table).toContainText("Cartão de Crédito");
    await expect(table).toContainText("Donald Duck");
    await expect(table).not.toContainText("Conta Corrente");
  });

  test("create, edit and delete an account", async ({ page }) => {
    const suffix = uniqueSuffix();
    const name = `E2E Account ${suffix}`;
    const editedName = `E2E Account edited ${suffix}`;

    await gotoHash(page, "/admin/accounts/create");
    await page.getByLabel("Name", { exact: true }).fill(name);
    await selectCombobox(page, "Type", "Credit Card");
    await page.getByLabel("Currency", { exact: true }).fill("USD");
    await selectCombobox(page, "User", "Donald Duck");
    await page.getByRole("button", { name: "Save" }).click();

    await expect(page).toHaveURL(/#\/admin\/accounts/);
    const createdRow = page.locator("#data-table tbody tr[data-row-id]").filter({ hasText: name });
    await expect(createdRow).toBeVisible();
    await expect(createdRow).toContainText("Donald Duck");

    await createdRow.getByRole("link", { name: "Edit" }).click();
    await expect(page).toHaveURL(/\/admin\/accounts\/edit\//);
    const nameInput = page.getByLabel("Name", { exact: true });
    await expect(nameInput).toHaveValue(name);
    await nameInput.fill(editedName);
    await page.getByRole("button", { name: "Save" }).click();

    await expect(page).toHaveURL(/#\/admin\/accounts/);
    const editedRow = page.locator("#data-table tbody tr[data-row-id]").filter({ hasText: editedName });
    await expect(editedRow).toBeVisible();

    await editedRow.getByRole("button", { name: "Delete" }).click();
    await page.getByRole("button", { name: "Delete" }).last().click();
    await expect(editedRow).toHaveCount(0);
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
