import { expect, test } from "playwright-test-coverage";

import { gotoHash, signedIn } from "../support";

test.describe("Panel accounts", () => {
  test.beforeEach(async ({ page }) => {
    await signedIn(page, "common");
    await gotoHash(page, "/panel/accounts");
  });

  test("lists the user accounts", async ({ page }) => {
    // The seeded accounts are always present; other tests may add throwaway
    // accounts, so assert presence rather than exact counts.
    await expect(page.locator('[data-cy="accounts-panel"] tbody tr')).toContainText(["Conta Corrente", "Cartão de Crédito"]);
  });

  test("creates an account", async ({ page }) => {
    const uniqueName = `Poupança ${crypto.randomUUID()}`;

    await page.locator('[data-cy="new-account"]').click();
    await page.locator('[data-cy="account-name"]').fill(uniqueName);
    await page.getByRole("dialog").getByRole("button", { name: "Salvar" }).click();

    const createdRow = page.locator('[data-cy="accounts-panel"] tbody tr').filter({ hasText: uniqueName });
    await expect(createdRow).toBeVisible();

    // Clean up the throwaway account.
    await createdRow.locator('[data-cy="remove-account"]').click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Continue" }).click();
    await expect(page.locator('[data-cy="accounts-panel"] tbody tr').filter({ hasText: uniqueName })).toHaveCount(0);
  });

  test("removes an account", async ({ page }) => {
    // Create a throwaway account first so the seeded accounts stay intact.
    const uniqueName = `Poupança ${crypto.randomUUID()}`;
    await page.locator('[data-cy="new-account"]').click();
    await page.locator('[data-cy="account-name"]').fill(uniqueName);
    await page.getByRole("dialog").getByRole("button", { name: "Salvar" }).click();

    const row = page.locator('[data-cy="accounts-panel"] tbody tr').filter({ hasText: uniqueName });
    await expect(row).toBeVisible();

    await row.locator('[data-cy="remove-account"]').click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Continue" }).click();

    await expect(page.locator('[data-cy="accounts-panel"] tbody tr').filter({ hasText: uniqueName })).toHaveCount(0);
  });
});
