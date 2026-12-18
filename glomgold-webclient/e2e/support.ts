import { expect, type Page } from "@playwright/test";

const SESSION_KEY = "glomgold-session";

/** Real seed credentials used by the `dev` environment seed. */
export const CREDENTIALS = {
  admin: { username: "admin", password: "admin", name: "Administrator" },
  common: { username: "donald", password: "123123", name: "Donald Duck" },
} as const;

export type UserKind = keyof typeof CREDENTIALS;

/** Unique per-run suffix so repeated runs never collide on created records. */
export const uniqueSuffix = () => `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

/** HashRouter: the router state lives after `#`, so paths are visited as `/#/panel`. */
export const gotoHash = (page: Page, path: string) => page.goto(`/#${path}`);

export const loginViaUi = async (page: Page, username: string, password: string) => {
  await page.locator("#username").fill(username);
  await page.locator("#password").fill(password);
  // Locale-proof: the submit label is translated ("Sign in" / "Entrar").
  await page.locator("form button[type=submit]").click();
};

/** Signs in through the real login flow and waits for the post-login shell. */
export const signedIn = async (page: Page, user: UserKind = "admin") => {
  const { username, password } = CREDENTIALS[user];
  await gotoHash(page, "/login");
  await loginViaUi(page, username, password);
  await page.waitForURL(user === "admin" ? /#\/admin\/dashboard/ : /#\/panel/);
  // Wait for the locale-synced shell so translated labels/toasts are stable.
  await expect(page.getByRole("link", { name: user === "admin" ? "Dashboard" : "Painel" })).toBeVisible();
};

/** Logs out through the sidebar user menu and waits for the login redirect. */
export const logoutViaUi = async (page: Page, user: UserKind = "common") => {
  await page
    .locator('[data-slot="sidebar-footer"]')
    .getByRole("button", { name: new RegExp(CREDENTIALS[user].name) })
    .click();
  await page.getByRole("menuitem", { name: /Sair|Logout/ }).click();
  await page.waitForURL(/#\/login/);
};

export const storedSession = (page: Page) =>
  page.evaluate((key) => window.localStorage.getItem(key), SESSION_KEY);

/** HashRouter keeps the query string inside the hash (`/#/panel?period=...`). */
export const hashParams = (page: Page) => {
  const hash = page.url().split("#")[1] ?? "";
  const q = hash.indexOf("?");
  return new URLSearchParams(q === -1 ? "" : hash.slice(q + 1));
};

export const toast = (page: Page) => page.locator("[data-sonner-toast]").last();

/** Waits for the confirm dialog/popover action. */
export const confirmAlertDialog = async (page: Page) => {
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: /^(Continue|Delete|Remover)$/ })
    .click();
};

export const expectToast = async (page: Page, text?: string | RegExp) => {
  const toasts = page.locator("[data-sonner-toast]");
  const element = text ? toasts.filter({ hasText: text }).last() : toasts.last();
  await expect(element).toBeVisible();
};

/** Selects an option from a custom `SelectInput` combobox (labelled via htmlFor). */
export const selectCombobox = async (page: Page, label: string, option: string) => {
  await page.getByLabel(label, { exact: true }).click();
  await page.getByRole("option", { name: option, exact: true }).click();
};

/** Current period (`YYYY-MM`) in UTC, matching the backend JVM timezone (UTC). */
export const currentPeriodUtc = () => {
  const now = new Date();
  return `${now.getUTCFullYear()}-${`${now.getUTCMonth() + 1}`.padStart(2, "0")}`;
};

/** Current year in UTC, matching the backend seed/report timezone. */
export const currentYearUtc = () => `${new Date().getUTCFullYear()}`;

/** Shifts a `YYYY-MM` period by `months` (negative for earlier months). */
export const shiftPeriod = (period: string, months: number) => {
  const [year, month] = period.split("-").map(Number);
  const shifted = new Date(Date.UTC(year, month - 1 + months, 1));
  return `${shifted.getUTCFullYear()}-${`${shifted.getUTCMonth() + 1}`.padStart(2, "0")}`;
};
