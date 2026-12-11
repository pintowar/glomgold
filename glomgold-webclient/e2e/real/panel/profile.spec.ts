import { expect, test } from "playwright-test-coverage";

import { gotoHash, signedIn, loginViaUi } from "../support";

test.describe("Panel profile", () => {
  test.beforeEach(async ({ page }) => {
    await signedIn(page, "common");
    await gotoHash(page, "/panel/profile");
  });

  test("renders both profile cards with initial values", async ({ page }) => {
    await expect(page.getByText("Informações do Perfil")).toBeVisible();
    await expect(page.getByText("Alterar Senha")).toBeVisible();

    await expect(page.getByLabel("Nome", { exact: true })).toHaveValue("Donald Duck");
    await expect(page.getByLabel("E-mail", { exact: true })).toHaveValue("donald@glomgold.com");
    await expect(page.getByLabel("Idioma", { exact: true })).toBeVisible();
    await expect(page.getByLabel("Fuso horário", { exact: true })).toBeVisible();

    await expect(page.getByLabel("Senha Atual", { exact: true })).toBeVisible();
    await expect(page.getByLabel("Nova Senha", { exact: true })).toBeVisible();
  });

  test("saves profile info and restores it", async ({ page }) => {
    const nameInput = page.getByLabel("Nome", { exact: true });
    await expect(nameInput).toHaveValue("Donald Duck");

    const newName = "Donald Fauntleroy Duck";
    await nameInput.fill(newName);

    await page.getByRole("button", { name: "Salvar" }).click();
    await expect(page.locator("[data-sonner-toast]")).toContainText("Perfil atualizado.");
    await expect(nameInput).toHaveValue(newName);

    // Restore the original name.
    await nameInput.fill("Donald Duck");
    await page.getByRole("button", { name: "Salvar" }).click();
    await expect(nameInput).toHaveValue("Donald Duck");
  });

  test("changing the password logs the user out and can be restored", async ({ page }) => {
    const tempPassword = "temp-password-123";
    await page.getByLabel("Senha Atual", { exact: true }).fill("123123");
    await page.getByLabel("Nova Senha", { exact: true }).fill(tempPassword);

    await page.getByRole("button", { name: "Alterar" }).click();

    // The password card logs out on success, which redirects to /login.
    await expect(page).toHaveURL(/#\/login/);
    await expect(page.locator("#username")).toBeVisible();

    // Re-login with the new password and restore the original. Always restore
    // the original password, even if the test fails midway.
    let restored = false;
    try {
      await loginViaUi(page, "donald", tempPassword);
      await gotoHash(page, "/panel/profile");
      await page.getByLabel("Senha Atual", { exact: true }).fill(tempPassword);
      await page.getByLabel("Nova Senha", { exact: true }).fill("123123");
      await page.getByRole("button", { name: "Alterar" }).click();
      await expect(page).toHaveURL(/#\/login/);
      restored = true;
    } finally {
      if (!restored) {
        // Best-effort restore; the test fails loudly if this also fails.
        await loginViaUi(page, "donald", "123123").catch(() => {});
      }
    }
  });
});
