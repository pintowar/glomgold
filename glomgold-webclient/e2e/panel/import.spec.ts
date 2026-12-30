import { expect, test } from "@playwright/test";

import {
  confirmAlertDialog,
  currentPeriodUtc,
  expectToast,
  gotoHash,
  signedIn,
  uniqueSuffix,
} from "../support";

const PERIOD = currentPeriodUtc();

test.describe("Panel CSV import", () => {
  test("imports a CSV through the preview modal and shows the items", async ({ page }) => {
    const suffix = uniqueSuffix();
    const coffee = `E2E CSV Coffee ${suffix}`;
    const refund = `E2E CSV Refund ${suffix}`;
    const csv = ["Description,Value,Type,Date", `${coffee},42.50,EXPENSE,${PERIOD}-15`, `${refund},100,INCOME,${PERIOD}-15`].join(
      "\n"
    );

    await signedIn(page, "common");
    await gotoHash(page, `/monthly-items?period=${PERIOD}`);
    await expect(page.getByTestId("month-items-card")).toBeVisible();

    await page.getByTestId("import-items").click();
    const modal = page.getByTestId("import-items-modal");
    await expect(modal).toBeVisible();

    await modal.locator('input[type="file"]').setInputFiles({
      name: "e2e-import.csv",
      mimeType: "text/csv",
      buffer: Buffer.from(csv, "utf8"),
    });

    // Wait for the real preview request to resolve and auto-map the columns.
    await expect(modal.getByRole("cell", { name: coffee })).toBeVisible();
    await expect(modal.getByRole("cell", { name: refund })).toBeVisible();
    await expect(modal.getByText("2 / 2")).toBeVisible();

    await modal.getByRole("button", { name: "Importar" }).click();
    await expectToast(page, "2 itens importados, 0 ignorados.");
    await expect(modal).toHaveCount(0);

    const imported = page.locator("[data-item-key]").filter({ hasText: suffix });
    await expect(imported).toHaveCount(2);
    await expect(page.locator("[data-item-key]").filter({ hasText: coffee })).toBeVisible();
    await expect(page.locator("[data-item-key]").filter({ hasText: refund })).toBeVisible();

    // Clean up the imported items.
    for (let i = 0; i < 2; i++) {
      await imported.nth(i).getByRole("checkbox").check();
    }
    await page.getByTestId("delete-selected").click();
    await confirmAlertDialog(page);
    await expectToast(page, "Item removido.");
    await expect(page.locator("[data-item-key]").filter({ hasText: suffix })).toHaveCount(0);
    await expect(page.getByRole("alertdialog")).toHaveCount(0);
  });
});
