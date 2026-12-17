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

  it("returns its singleton instance", () => {
    expect(LocalStorage.getInstance()).toBe(LocalStorage.getInstance());
  });
});
