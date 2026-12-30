import { expect, test, type Page } from "@playwright/test";

import {
  confirmAlertDialog,
  currentPeriodUtc,
  expectToast,
  gotoHash,
  shiftPeriod,
  signedIn,
} from "../support";

const PERIOD = currentPeriodUtc();
const PREVIOUS = shiftPeriod(PERIOD, -1);
const NEXT = shiftPeriod(PERIOD, 1);

const openPanel = async (page: Page, period: string = PERIOD) => {
  await signedIn(page, "common");
  await gotoHash(page, `/monthly-items?period=${period}`);
  await expect(page.getByTestId("period-summary-card")).toBeVisible();
  await expect(page.getByTestId("month-items-card")).toBeVisible();
};

const rowByDescription = (page: Page, description: string) =>
  page.locator("[data-item-key]").filter({ hasText: description });

const addItem = async (page: Page, description: string, value: string) => {
  await page.getByTestId("add-item-description").fill(description);
  await page.getByTestId("add-item-value").fill(value);
  await page.getByTestId("add-item").click();
  await expectToast(page, "Item salvo.");
  await expect(rowByDescription(page, description)).toBeVisible();
};

const deleteItem = async (page: Page, description: string) => {
  const item = rowByDescription(page, description);
  await item.getByTestId("item-delete").click();
  await confirmAlertDialog(page);
  await expectToast(page, "Item removido.");
  await expect(rowByDescription(page, description)).toHaveCount(0);
  await expect(page.getByRole("alertdialog")).toHaveCount(0);
};

test.describe("Panel control", () => {
  test("period navigation requests the previous period and back", async ({ page }) => {
    await openPanel(page);

    const leftRequest = page.waitForRequest((request) => {
      const url = new URL(request.url());
      return url.pathname === "/api/panel" && url.searchParams.get("period") === PREVIOUS;
    });
    await page.getByTestId("navigate-left").click();
    await leftRequest;
    await expect(page).toHaveURL(new RegExp(`period=${PREVIOUS}`));

    const rightRequest = page.waitForRequest((request) => {
      const url = new URL(request.url());
      return url.pathname === "/api/panel" && url.searchParams.get("period") === PERIOD;
    });
    await page.getByTestId("navigate-right").click();
    await rightRequest;
    await expect(page).toHaveURL(new RegExp(`period=${PERIOD}`));
  });

  test("account filter defaults to the first account and switches", async ({ page }) => {
    await openPanel(page);

    const filter = page.getByTestId("account-filter");
    await expect(filter).toContainText("Conta Corrente");

    await filter.click();
    const request = page.waitForRequest((candidate) => {
      const url = new URL(candidate.url());
      return url.pathname === "/api/panel" && url.searchParams.get("accountId") !== null;
    });
    await page.getByRole("option", { name: "Cartão de Crédito" }).click();

    const accountId = new URL((await request).url()).searchParams.get("accountId");
    expect(accountId).toBeTruthy();
    await expect(page).toHaveURL(new RegExp(`account=${accountId}`));
    await expect(filter).toContainText("Cartão de Crédito");
  });

  test("period summary shows totals and differences per tab", async ({ page }) => {
    await openPanel(page);

    const card = page.getByTestId("period-summary-card");
    await expect(card).toBeVisible();

    for (const tab of ["Saldo", "Despesa", "Receita"]) {
      await card.getByRole("tab", { name: tab }).click();
      await expect(card.getByTestId("monthly-value")).toContainText("R$");
      await expect(card.getByTestId("monthly-diff")).toContainText("%");
    }
  });

  test("month picker changes period", async ({ page }) => {
    await openPanel(page);

    const monthPicker = page.getByTestId("month-picker");
    await monthPicker.click();
    await page.getByRole("option", { name: "janeiro", exact: true }).click();

    const year = PERIOD.slice(0, 4);
    await expect(page).toHaveURL(new RegExp(`period=${year}-01`));
  });

  test.describe("month items", () => {
    test("adds an item and persists after reload", async ({ page }) => {
      await openPanel(page);
      const description = `e2e-add-${Date.now()}`;

      await addItem(page, description, "45");

      await page.reload();
      await expect(page.getByTestId("month-items-card")).toBeVisible();
      await expect(rowByDescription(page, description)).toBeVisible();

      // Clean up.
      await deleteItem(page, description);
    });

    test("edits an item inline", async ({ page }) => {
      await openPanel(page);
      const description = `e2e-edit-${Date.now()}`;
      await addItem(page, description, "45");

      const row = rowByDescription(page, description);
      await expect(row).toBeVisible();
      const key = await row.getAttribute("data-item-key");
      expect(key).toBeTruthy();
      const editableRow = page.locator(`[data-item-key="${key}"]`);
      await editableRow.getByTestId("item-edit").click();
      // Editing replaces the description text with an input, so keep using the
      // stable data-item-key instead of filtering by displayed text.
      await editableRow.locator('input[type="number"]').fill("150");
      await editableRow.getByTestId("item-confirm").click();

      await expectToast(page, "Item salvo.");
      await expect(rowByDescription(page, description)).toContainText("150,00");

      // Clean up.
      await deleteItem(page, description);
    });

    test("deletes a single item", async ({ page }) => {
      await openPanel(page);
      const description = `e2e-delete-${Date.now()}`;
      await addItem(page, description, "45");

      await deleteItem(page, description);
    });

    test("deletes the selected items", async ({ page }) => {
      await openPanel(page);
      const description = `e2e-delete-selected-${Date.now()}`;
      await addItem(page, description, "45");

      await rowByDescription(page, description).getByRole("checkbox").check();
      await page.getByTestId("delete-selected").click();
      await confirmAlertDialog(page);
      await expectToast(page, "Item removido.");

      await expect(rowByDescription(page, description)).toHaveCount(0);
      await expect(page.getByRole("alertdialog")).toHaveCount(0);
    });

    test("replicates the selected items to the next month", async ({ page }) => {
      await openPanel(page);
      const description = `e2e-replicate-${Date.now()}`;
      await addItem(page, description, "45");
      const sourceKey = await rowByDescription(page, description).getAttribute("data-item-key");
      expect(sourceKey).toBeTruthy();

      await rowByDescription(page, description).getByRole("checkbox").check();
      const copyRequest = page.waitForRequest(
        (request) => request.method() === "POST" && new URL(request.url()).pathname === "/api/panel/copy-items",
      );
      await page.getByTestId("replicate-month").click();
      await copyRequest;
      await expectToast(page, "Itens replicados para o próximo mês com sucesso");

      // The copied item really exists in the next month. Refine keeps the previous
      // period's rows visible while the new period loads, so wait until the source
      // row is gone before clicking on the copied row (otherwise the click races
      // with the table replacing those rows).
      await gotoHash(page, `/monthly-items?period=${NEXT}`);
      await expect(page.locator(`[data-item-key="${sourceKey}"]`)).toHaveCount(0);
      const copiedRow = rowByDescription(page, description);
      await expect(copiedRow).toBeVisible();
      expect(await copiedRow.getAttribute("data-item-key")).not.toBe(sourceKey);
      await deleteItem(page, description);

      // Clean up the source item too.
      await gotoHash(page, `/monthly-items?period=${PERIOD}`);
      await expect(page.locator(`[data-item-key="${sourceKey}"]`)).toBeVisible();
      await deleteItem(page, description);
    });
  });
});
