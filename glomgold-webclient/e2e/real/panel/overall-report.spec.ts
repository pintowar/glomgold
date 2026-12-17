import { expect, test } from "@playwright/test";

import { gotoHash, signedIn } from "../support";

test.describe("Panel overall report", () => {
  test.beforeEach(async ({ page }) => {
    await signedIn(page, "common");
    await gotoHash(page, "/panel/overall-report");
  });

  test("renders KPI cards, charts and account filter", async ({ page }) => {
    await expect(page.getByRole("heading", { name: /Overall Report|Relatório Geral/ })).toBeVisible();

    for (const title of ["Total Gasto", "Total Recebido", "Saldo Líquido", "Despesa Mensal Média"]) {
      const card = page.locator('[data-slot="card"]').filter({ hasText: title });
      await expect(card).toBeVisible();
      await expect(card).toContainText("R$");
    }

    await expect(page.getByText("Evolução Anual")).toBeVisible();
    await expect(page.getByText("Mapa de Calor do Saldo Mensal")).toBeVisible();
    await expect(page.locator(".recharts-responsive-container")).toBeVisible();

    const accountSelect = page.getByLabel("Conta", { exact: true });
    await accountSelect.click();
    await page.getByRole("option", { name: "Cartão de Crédito" }).click();
    await expect(page).toHaveURL(/account=\d+/);
    await expect(accountSelect).toContainText("Cartão de Crédito");
    for (const title of ["Total Gasto", "Total Recebido", "Saldo Líquido"]) {
      await expect(page.locator('[data-slot="card"]').filter({ hasText: title })).toContainText("R$");
    }
  });
});
