import { beforeEach, describe, expect, it } from "vitest";

import { SESSION_KEY } from "../constants";
import { LocalStorage, type SessionUser } from "./session";

const session: SessionUser = {
  username: "donald",
  name: "Donald Duck",
  email: "donald@glomgold.com",
  roles: ["ROLE_USER"],
  userId: 3,
  locale: "pt-BR",
  currency: "BRL",
  symbol: "R$",
};

describe("LocalStorage session", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("stores, reads and clears the session metadata", () => {
    const storage = LocalStorage.getInstance();

    expect(storage.getSession()).toBeNull();
    expect(storage.isLoggedIn()).toBe(false);
    expect(storage.getUserRoles()).toEqual([]);

    storage.setSession(session);

    expect(storage.isLoggedIn()).toBe(true);
    expect(storage.getSession()).toEqual(session);
    expect(storage.getUserRoles()).toEqual(["ROLE_USER"]);

    storage.clearSession();

    expect(storage.getSession()).toBeNull();
    expect(storage.isLoggedIn()).toBe(false);
  });

  it("treats malformed or non-object stored values as logged out", () => {
    const storage = LocalStorage.getInstance();

    localStorage.setItem(SESSION_KEY, "{not-json");
    expect(storage.getSession()).toBeNull();

    localStorage.setItem(SESSION_KEY, JSON.stringify(["admin"]));
    expect(storage.getSession()).toBeNull();

    localStorage.setItem(SESSION_KEY, JSON.stringify(null));
    expect(storage.getSession()).toBeNull();
  });

  it("clears preference keys on logout", () => {
    const storage = LocalStorage.getInstance();
    storage.setSession(session);
    localStorage.setItem("glomgold-locale:3", "pt-BR");
    localStorage.setItem("refine-ui-theme:3", "dark");
    localStorage.setItem("glomgold-locale:4", "en-US");
    localStorage.setItem("refine-ui-theme:4", "light");
    localStorage.setItem("glomgold-locale", "pt-BR");
    localStorage.setItem("refine-ui-theme", "dark");

    storage.clearSession();

    expect(storage.getSession()).toBeNull();
    expect(localStorage.getItem("glomgold-locale:3")).toBeNull();
    expect(localStorage.getItem("refine-ui-theme:3")).toBeNull();
    expect(localStorage.getItem("glomgold-locale:4")).toBeNull();
    expect(localStorage.getItem("refine-ui-theme:4")).toBeNull();
    expect(localStorage.getItem("glomgold-locale")).toBeNull();
    expect(localStorage.getItem("refine-ui-theme")).toBeNull();
  });

  it("clears legacy unscoped preference keys when a session starts", () => {
    const storage = LocalStorage.getInstance();
    localStorage.setItem("glomgold-locale", "pt-BR");
    localStorage.setItem("refine-ui-theme", "dark");

    storage.setSession(session);

    expect(localStorage.getItem("glomgold-locale")).toBeNull();
    expect(localStorage.getItem("refine-ui-theme")).toBeNull();
    expect(storage.getSession()).toEqual(session);
  });

  it("returns its singleton instance", () => {
    expect(LocalStorage.getInstance()).toBe(LocalStorage.getInstance());
  });
});
