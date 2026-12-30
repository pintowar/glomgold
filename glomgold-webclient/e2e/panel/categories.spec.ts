import { expect, test, type Page } from "@playwright/test";

import { confirmAlertDialog, expectToast, gotoHash, signedIn, uniqueSuffix } from "../support";

const rowByText = (page: Page, text: string) =>
  page.locator('[data-cy="categories-panel"] tbody tr').filter({ hasText: text });

test.describe("Panel categories", () => {
  test.beforeEach(async ({ page }) => {
    await signedIn(page, "common");
    await gotoHash(page, "/panel/categories");
  });

  test("creates, edits and removes a category", async ({ page }) => {
    const suffix = uniqueSuffix();
    const name = `Categoria E2E ${suffix}`;
    const editedName = `Categoria E2E editada ${suffix}`;

    await page.locator('[data-cy="new-category"]').click();
    const createDialog = page.getByRole("dialog");
    await createDialog.locator('[data-cy="category-name"]').fill(name);
    await createDialog.getByRole("button", { name: "Salvar" }).click();
    await expectToast(page, "Categoria criada.");
    await expect(createDialog).toBeHidden();
    await expect(rowByText(page, name)).toBeVisible();

    await rowByText(page, name).locator('[data-cy="edit-category"]').click();
    const editDialog = page.getByRole("dialog");
    await expect(editDialog.locator('[data-cy="category-name"]')).toHaveValue(name);
    await editDialog.locator('[data-cy="category-name"]').fill(editedName);
    await editDialog.getByRole("button", { name: "Salvar" }).click();
    await expectToast(page, "Categoria atualizada.");
    await expect(editDialog).toBeHidden();
    await expect(rowByText(page, editedName)).toBeVisible();

    await rowByText(page, editedName).locator('[data-cy="remove-category"]').click();
    const removeDialog = page.getByRole("dialog").filter({ hasText: "Remover categoria" });
    await expect(removeDialog).toBeVisible();
    await removeDialog.getByRole("button", { name: /Remover|Delete/ }).click();
    await expectToast(page, "Categoria removida.");
    await expect(removeDialog).toBeHidden();
    await expect(rowByText(page, editedName)).toHaveCount(0);
  });

  test("creates, edits and removes a category group", async ({ page }) => {
    const suffix = uniqueSuffix();
    const name = `Grupo E2E ${suffix}`;
    const editedName = `Grupo E2E editado ${suffix}`;

    await page.locator('[data-cy="new-category-group"]').click();
    const createDialog = page.getByRole("dialog");
    await createDialog.locator('[data-cy="category-group-name"]').fill(name);
    await createDialog.getByRole("button", { name: "Salvar" }).click();
    await expectToast(page, "Grupo criado.");
    await expect(createDialog).toBeHidden();
    await expect(rowByText(page, name)).toBeVisible();

    await rowByText(page, name).locator('[data-cy="edit-category-group"]').click();
    const editDialog = page.getByRole("dialog");
    await expect(editDialog.locator('[data-cy="category-group-name"]')).toHaveValue(name);
    await editDialog.locator('[data-cy="category-group-name"]').fill(editedName);
    await editDialog.getByRole("button", { name: "Salvar" }).click();
    await expectToast(page, "Grupo atualizado.");
    await expect(editDialog).toBeHidden();
    await expect(rowByText(page, editedName)).toBeVisible();

    await rowByText(page, editedName).locator('[data-cy="remove-category-group"]').click();
    await confirmAlertDialog(page);
    await expectToast(page, "Grupo removido.");
    await expect(rowByText(page, editedName)).toHaveCount(0);
  });
});
