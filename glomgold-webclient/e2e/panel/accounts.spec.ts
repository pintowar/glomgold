import { expect, test, type Page } from "@playwright/test";

import { confirmAlertDialog, expectToast, gotoHash, signedIn, uniqueSuffix } from "../support";

const accountRow = (page: Page, name: string) =>
  page.locator('[data-cy="accounts-panel"] tbody tr').filter({ hasText: name });

const createAccount = async (page: Page, name: string) => {
  await page.locator('[data-cy="new-account"]').click();
  await page.locator('[data-cy="account-name"]').fill(name);
  await page.getByRole("dialog").getByRole("button", { name: "Salvar" }).click();
  await expectToast(page, "Conta criada.");
  await expect(accountRow(page, name)).toBeVisible();
  // Radix keeps the modal body lock while the close animation runs; wait for the
  // dialog to unmount before clicking anything else on the page.
  await expect(page.getByRole("dialog")).toHaveCount(0);
};

const deleteAccount = async (page: Page, name: string) => {
  await accountRow(page, name).locator('[data-cy="remove-account"]').click();
  await confirmAlertDialog(page);
  await expectToast(page, "Conta removida.");
  await expect(accountRow(page, name)).toHaveCount(0);
  await expect(page.getByRole("alertdialog")).toHaveCount(0);
};

test.describe("Panel accounts", () => {
  test.beforeEach(async ({ page }) => {
    await signedIn(page, "common");
    await gotoHash(page, "/panel/accounts");
  });

  test("lists the user accounts", async ({ page }) => {
    // The seeded accounts are always present; other tests may add throwaway
    // accounts, so assert presence rather than exact counts.
    const rows = page.locator('[data-cy="accounts-panel"] tbody tr');
    await expect(rows).toContainText(["Conta Corrente"]);
    await expect(rows).toContainText(["Cartão de Crédito"]);
  });

  test("creates an account", async ({ page }) => {
    const uniqueName = `Poupança ${uniqueSuffix()}`;

    await createAccount(page, uniqueName);

    // Clean up the throwaway account.
    await deleteAccount(page, uniqueName);
  });

  test("edits an account", async ({ page }) => {
    const suffix = uniqueSuffix();
    const uniqueName = `Poupança ${suffix}`;
    const editedName = `Poupança editada ${suffix}`;

    await createAccount(page, uniqueName);

    await accountRow(page, uniqueName).locator('[data-cy="edit-account"]').click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.locator('[data-cy="account-name"]')).toHaveValue(uniqueName);
    await dialog.locator('[data-cy="account-name"]').fill(editedName);
    await dialog.getByRole("button", { name: "Salvar" }).click();
    await expectToast(page, "Conta atualizada.");
    await expect(accountRow(page, editedName)).toBeVisible();
    await expect(page.getByRole("dialog")).toHaveCount(0);

    await deleteAccount(page, editedName);
  });

  test("removes an account", async ({ page }) => {
    const uniqueName = `Poupança ${uniqueSuffix()}`;

    await createAccount(page, uniqueName);
    await deleteAccount(page, uniqueName);
  });
});
