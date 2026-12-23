import { expect, test, type Page } from "@playwright/test";

import { expectToast, gotoHash, loginViaUi, signedIn } from "../support";

const changePassword = async (page: Page, actual: string, next: string) => {
  await page.getByLabel("Senha Atual", { exact: true }).fill(actual);
  await page.getByLabel("Nova Senha", { exact: true }).fill(next);
  await page.getByRole("button", { name: "Alterar" }).click();
  await expect(page).toHaveURL(/#\/login/);
};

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
    try {
      await nameInput.fill(newName);
      await page.getByRole("button", { name: "Salvar" }).click();
      await expectToast(page, "Perfil atualizado.");
      await expect(nameInput).toHaveValue(newName);
    } finally {
      // Always restore the seeded name, even if an assertion failed midway.
      if ((await nameInput.inputValue().catch(() => "Donald Duck")) !== "Donald Duck") {
        await nameInput.fill("Donald Duck");
        await page.getByRole("button", { name: "Salvar" }).click();
        await expectToast(page, "Perfil atualizado.");
      }
    }
    await expect(nameInput).toHaveValue("Donald Duck");
  });

  test("changing the password logs the user out and can be restored", async ({ page }) => {
    const originalPassword = "123123";
    const tempPassword = "temp-password-123";

    await expect(page.getByLabel("Senha Atual", { exact: true })).toBeVisible();
    await changePassword(page, originalPassword, tempPassword);

    // Re-login with the new password and restore the original. Always restore
    // the original password, even if the test fails midway.
    let currentPassword = tempPassword;
    try {
      await loginViaUi(page, "donald", currentPassword);
      await page.waitForURL(/#\/panel/);
      await gotoHash(page, "/panel/profile");
      await expect(page.getByLabel("Senha Atual", { exact: true })).toBeVisible();
      await changePassword(page, currentPassword, originalPassword);
      currentPassword = originalPassword;

      await loginViaUi(page, "donald", originalPassword);
      await page.waitForURL(/#\/panel/);
      await expect(page.getByRole("link", { name: "Livro Mensal" })).toBeVisible();
    } finally {
      if (currentPassword !== originalPassword) {
        try {
          if (page.url().includes("#/login")) {
            await loginViaUi(page, "donald", currentPassword);
            await page.waitForURL(/#\/panel/);
          }
          await gotoHash(page, "/panel/profile");
          await page.getByLabel("Senha Atual", { exact: true }).fill(currentPassword);
          await page.getByLabel("Nova Senha", { exact: true }).fill(originalPassword);
          await page.getByRole("button", { name: "Alterar" }).click();
        } catch {
          // Best-effort cleanup; the original failure is more useful.
        }
      }
    }
  });
});
