import { expect, test } from "@playwright/test";

import { currentYearUtc, gotoHash, signedIn } from "../support";

test.describe("Panel yearly report", () => {
  test.beforeEach(async ({ page }) => {
    await signedIn(page, "common");
    await gotoHash(page, `/panel/yearly-report?period=${currentYearUtc()}`);
  });

  test("renders the summary table with real values and both charts", async ({ page }) => {
    const valueLinks = page.locator("table a");
    await expect(valueLinks.first()).toBeVisible();

    // Values are painted with the income (blue) / expense (red) palette.
    const colors = await valueLinks.evaluateAll((links) => links.map((link) => getComputedStyle(link).color));
    expect(colors.length).toBeGreaterThan(0);
    expect(colors).toContain("rgb(245, 34, 45)");
    expect(colors).toContain("rgb(22, 119, 255)");

    await page.getByRole("tab", { name: "Gráfico" }).click();

    const charts = page.locator(".recharts-responsive-container");
    await expect(charts).toHaveCount(2);
    await expect(charts.first()).toBeVisible();
    await expect(charts.last()).toBeVisible();
  });
});
