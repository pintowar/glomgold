import { expect, test } from "@playwright/test";

import { gotoHash, signedIn, uniqueSuffix } from "../support";

test.describe("Admin users", () => {
  test.beforeEach(async ({ page }) => {
    await signedIn(page, "admin");
  });

  test("list renders the seeded user rows", async ({ page }) => {
    await gotoHash(page, "/admin/users");

    const table = page.locator("#data-table tbody");
    await expect(page.locator("#data-table tbody tr[data-row-id]").first()).toBeVisible();
    await expect(table).toContainText("Scrooge McDuck");
    await expect(table).toContainText("Donald Duck");
    await expect(page.getByRole("columnheader", { name: "Username" })).toBeVisible();
    await expect(page.getByRole("columnheader", { name: "E-mail" })).toBeVisible();
  });

  test("edit form loads an existing user", async ({ page }) => {
    await gotoHash(page, "/admin/users");

    const row = page.locator("#data-table tbody tr[data-row-id]").filter({ hasText: "Scrooge McDuck" });
    await row.getByRole("link", { name: "Edit" }).click();

    await expect(page).toHaveURL(/\/admin\/users\/edit\//);
    await expect(page.getByLabel("Name", { exact: true })).toHaveValue("Scrooge McDuck");
    await expect(page.getByLabel("Username", { exact: true })).toHaveValue("scrooge");
    await expect(page.getByRole("button", { name: "Save" })).toBeVisible();
  });

  test("create form submits and the new user can be deleted", async ({ page }) => {
    const suffix = uniqueSuffix();
    const uniqueName = `Test User ${suffix}`;
    const username = `testuser${suffix.replace(/[^a-z0-9]/gi, "")}`;

    await gotoHash(page, "/admin/users/create");

    await expect(page.getByLabel("Name", { exact: true })).toBeVisible();
    await expect(page.getByLabel("Username", { exact: true })).toBeVisible();
    await expect(page.getByLabel("E-mail", { exact: true })).toBeVisible();

    await page.getByLabel("Name", { exact: true }).fill(uniqueName);
    await page.getByLabel("Username", { exact: true }).fill(username);
    await page.getByLabel("E-mail", { exact: true }).fill(`${username}@glomgold.com`);

    await page.getByRole("button", { name: "Save" }).click();

    // Back on the list, the new user appears; delete it again to keep the run clean.
    await expect(page).toHaveURL(/#\/admin\/users/);
    const row = page.locator("#data-table tbody tr[data-row-id]").filter({ hasText: uniqueName });
    await expect(row).toBeVisible();
    await row.getByRole("button", { name: "Delete" }).click();
    await page.getByRole("button", { name: "Delete" }).last().click();
    await expect(row).toHaveCount(0);
  });
});
