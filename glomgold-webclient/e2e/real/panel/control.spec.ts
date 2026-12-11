import { expect, test, type Page } from "playwright-test-coverage";

import { gotoHash, hashParams, signedIn } from "../support";

const openPanel = async (page: Page) => {
  await signedIn(page, "common");
  await gotoHash(page, "/panel");
  await expect(page.getByTestId("period-summary-card")).toBeVisible();
};

const row = (page: Page, key: number | string) => page.locator(`[data-item-key="${key}"]`);

const rowByDescription = (page: Page, description: string) =>
  page.locator("[data-item-key]").filter({ hasText: description });

const addItem = async (page: Page, description: string, value: string) => {
  await page.getByTestId("add-item-description").fill(description);
  await page.getByTestId("add-item-value").fill(value);
  await page.getByTestId("add-item").click();
  await expect(rowByDescription(page, description)).toBeVisible();
};

const deleteItem = async (page: Page, description: string) => {
  const item = rowByDescription(page, description);
  await item.getByTestId("item-delete").click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Continue" }).click();
  await expect(rowByDescription(page, description)).toHaveCount(0);
};

test.describe("Panel control", () => {
  test("period navigation requests the previous period and back", async ({ page }) => {
    await openPanel(page);

    const leftRequest = page.waitForRequest((request) => {
      const url = new URL(request.url());
      return url.pathname === "/api/panel";
    });
    await page.getByTestId("navigate-left").click();
    const leftUrl = new URL((await leftRequest).url());
    const previousPeriod = leftUrl.searchParams.get("period");
    expect(previousPeriod).toBeTruthy();

    const rightRequest = page.waitForRequest((request) => {
      const url = new URL(request.url());
      return url.pathname === "/api/panel" && url.searchParams.get("period") !== previousPeriod;
    });
    await page.getByTestId("navigate-right").click();
    const rightUrl = new URL((await rightRequest).url());
    expect(rightUrl.searchParams.get("period")).toBeTruthy();
  });

  test("account filter defaults to the first account and switches", async ({ page }) => {
    await openPanel(page);

    const filter = page.getByTestId("account-filter");
    await expect(filter).toBeVisible();
    const defaultText = await filter.innerText();
    const defaultAccount = hashParams(page).get("account");

    const request = page.waitForRequest(
      (r) => r.method() === "GET" && new URL(r.url()).pathname === "/api/panel" && new URL(r.url()).searchParams.get("accountId") !== null,
    );
    await filter.click();
    const options = page.getByRole("option");
    const count = await options.count();
    for (let i = 0; i < count; i++) {
      const option = options.nth(i);
      if ((await option.innerText()) !== defaultText) {
        await option.click();
        break;
      }
    }

    const request2 = await request;
    const switchedAccount = new URL(request2.url()).searchParams.get("accountId");
    expect(switchedAccount).not.toBe(defaultAccount);
    await expect(page).toHaveURL(new RegExp(`account=${switchedAccount}`));
  });

  test("period summary shows totals and differences per tab", async ({ page }) => {
    await openPanel(page);

    const card = page.getByTestId("period-summary-card");
    await expect(card).toBeVisible();

    // Saldo / Despesa / Receita tabs render with non-empty totals.
    for (const tab of ["Saldo", "Despesa", "Receita"]) {
      await card.getByRole("tab", { name: tab }).click();
      await expect(card.getByTestId("monthly-value")).not.toBeEmpty();
      await expect(card.getByTestId("monthly-diff")).not.toBeEmpty();
    }
  });

  test.describe("month items", () => {
    test("adds an item for the current account and period", async ({ page }) => {
      await openPanel(page);
      const description = `e2e-add-${Date.now()}`;

      await addItem(page, description, "45");

      // Clean up.
      await deleteItem(page, description);
    });

    test("edits an item inline", async ({ page }) => {
      await openPanel(page);
      const description = `e2e-edit-${Date.now()}`;
      await addItem(page, description, "45");

      const row = rowByDescription(page, description);
      const key = await row.getAttribute("data-item-key");
      await row.getByTestId("item-edit").click();
      const editedRow = page.locator(`[data-item-key="${key}"]`);
      await editedRow.locator("input").nth(1).fill("150");
      await editedRow.getByTestId("item-confirm").click();

      await expect(page.locator(`[data-item-key="${key}"]`)).toBeVisible();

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
      await page.getByRole("alertdialog").getByRole("button", { name: "Continue" }).click();

      await expect(rowByDescription(page, description)).toHaveCount(0);
    });

    test("replicates the selected items to the next month", async ({ page }) => {
      await openPanel(page);
      const description = `e2e-replicate-${Date.now()}`;
      await addItem(page, description, "45");

      await rowByDescription(page, description).getByRole("checkbox").check();
      const replicateRequest = page.waitForRequest(
        (request) => request.method() === "POST" && new URL(request.url()).pathname === "/api/panel/copy-items",
      );
      await page.getByTestId("replicate-month").click();
      await replicateRequest;

      // Clean up.
      await deleteItem(page, description);
    });
  });
});
