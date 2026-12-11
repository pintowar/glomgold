import type { Page } from "@playwright/test";

const SESSION_KEY = "glomgold-session";

/** Real seed credentials used by the `dev` environment seed. */
export const CREDENTIALS = {
  admin: { username: "admin", password: "admin" },
  common: { username: "donald", password: "123123" },
} as const;

export type UserKind = keyof typeof CREDENTIALS;

/** Signs in through the real login flow and waits for the post-login redirect. */
export const signedIn = async (page: Page, user: UserKind = "admin") => {
  const { username, password } = CREDENTIALS[user];
  await gotoHash(page, "/login");
  await loginViaUi(page, username, password);
  await page.waitForURL(user === "admin" ? /#\/admin\/dashboard/ : /#\/panel/);
};

/** HashRouter: the router state lives after `#`, so paths are visited as `/#/panel`. */
export const gotoHash = (page: Page, path: string) => page.goto(`/#${path}`);

export const loginViaUi = async (page: Page, username: string, password: string) => {
  await page.locator("#username").fill(username);
  await page.locator("#password").fill(password);
  // Locale-proof: the submit label is translated ("Sign in" / "Entrar").
  await page.locator("form button[type=submit]").click();
};

export const storedSession = (page: Page) =>
  page.evaluate((key) => window.localStorage.getItem(key), SESSION_KEY);

/** HashRouter keeps the query string inside the hash (`/#/panel?period=...`). */
export const hashParams = (page: Page) => {
  const hash = page.url().split("#")[1] ?? "";
  const q = hash.indexOf("?");
  return new URLSearchParams(q === -1 ? "" : hash.slice(q + 1));
};
