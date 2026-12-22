import { beforeEach, describe, expect, it, vi } from "vitest";
import { QueryObserver } from "@tanstack/react-query";

import { SESSION_KEY } from "../constants";
import { errorJson, json, mockApi } from "../test/api";
import { authProvider } from "./auth";
import { ApiError } from "./http";
import { queryClient } from "./queryClient";
import type { SessionUser } from "./session";

const userSession: SessionUser = {
  username: "donald",
  name: "Donald Duck",
  email: "donald@glomgold.com",
  roles: ["ROLE_USER"],
  userId: 3,
  locale: "en-US",
  currency: "USD",
  symbol: "$",
};

const adminSession: SessionUser = { ...userSession, username: "admin", roles: ["ROLE_ADMIN"], userId: 1 };

const storedSession = (): SessionUser | null => {
  const raw = localStorage.getItem(SESSION_KEY);
  return raw ? (JSON.parse(raw) as SessionUser) : null;
};

const seedCachedUnauthorizedQuery = async (): Promise<void> => {
  await queryClient
    .prefetchQuery({
      queryKey: ["data", "cached-panel-query"],
      queryFn: () => Promise.reject(new ApiError(401, "Unauthorized")),
      retry: false,
    })
    .catch(() => undefined);
  expect(queryClient.getQueryCache().getAll()).toHaveLength(1);
};

describe("authProvider", () => {
  beforeEach(() => {
    localStorage.clear();
    queryClient.clear();
  });

  it("drops cached queries on login and logout so stale errors cannot outlive the session", async () => {
    queryClient.setQueryData(["stale-session-error"], { message: "401" });
    mockApi([
      { method: "POST", path: "/api/login", reply: json({}) },
      { method: "GET", path: "/api/auth/me", reply: json(userSession) },
    ]);

    await expect(authProvider.login?.({ username: "donald", password: "secret" })).resolves.toEqual({
      success: true,
      redirectTo: "/panel",
    });
    expect(queryClient.getQueryCache().getAll()).toHaveLength(0);

    queryClient.setQueryData(["stale-session-data"], { id: 1 });
    mockApi([{ method: "POST", path: "/api/logout", reply: json({}) }]);

    await expect(authProvider.logout?.({})).resolves.toEqual({ success: true, redirectTo: "/login" });
    expect(queryClient.getQueryCache().getAll()).toHaveLength(0);
  });

  it("logs in a regular user, stores the session and redirects to /panel", async () => {
    const fetchMock = mockApi([
      { method: "POST", path: "/api/login", reply: json({}) },
      { method: "GET", path: "/api/auth/me", reply: json(userSession) },
    ]);

    const result = await authProvider.login?.({ username: "donald", password: "secret" });

    expect(result).toEqual({ success: true, redirectTo: "/panel" });
    expect(storedSession()).toEqual(userSession);
    expect(fetchMock).toHaveBeenCalledTimes(2);

    const [loginUrl, loginInit] = fetchMock.mock.calls[0] ?? [];
    expect(String(loginUrl)).toContain("/api/login");
    expect(loginInit?.method).toBe("POST");
    expect(JSON.parse(String(loginInit?.body))).toEqual({ username: "donald", password: "secret" });
  });

  it("clears cached 401 queries on successful login so old errors cannot log out the new session", async () => {
    await seedCachedUnauthorizedQuery();
    mockApi([
      { method: "POST", path: "/api/login", reply: json({}) },
      { method: "GET", path: "/api/auth/me", reply: json(userSession) },
    ]);

    await expect(authProvider.login?.({ username: "donald", password: "secret" })).resolves.toEqual({
      success: true,
      redirectTo: "/panel",
    });

    expect(queryClient.getQueryCache().getAll()).toHaveLength(0);
    expect(storedSession()).toEqual(userSession);
  });

  it("keeps active auth queries subscribed across login so identity and locale keep updating", async () => {
    const queryFn = vi.fn().mockResolvedValue(null);
    const observer = new QueryObserver(queryClient, {
      queryKey: ["auth", "identity"],
      queryFn,
    });
    const unsubscribe = observer.subscribe(() => undefined);
    await vi.waitFor(() => expect(queryFn).toHaveBeenCalledTimes(1));

    mockApi([
      { method: "POST", path: "/api/login", reply: json({}) },
      { method: "GET", path: "/api/auth/me", reply: json(userSession) },
    ]);
    await authProvider.login?.({ username: "donald", password: "secret" });

    const queries = queryClient.getQueryCache().getAll();
    expect(queries).toHaveLength(1);
    expect(queries[0]?.isActive()).toBe(true);

    await queryClient.invalidateQueries({ queryKey: ["auth", "identity"] });
    expect(queryFn).toHaveBeenCalledTimes(2);
    unsubscribe();
  });

  it("redirects admins to /admin", async () => {
    mockApi([
      { method: "POST", path: "/api/login", reply: json({}) },
      { method: "GET", path: "/api/auth/me", reply: json(adminSession) },
    ]);

    await expect(authProvider.login?.({ username: "admin", password: "secret" })).resolves.toEqual({
      success: true,
      redirectTo: "/admin",
    });
  });

  it("clears the session and translates the error on failed login", async () => {
    localStorage.setItem("glomgold-locale:3", "pt-BR");
    localStorage.setItem(SESSION_KEY, JSON.stringify(userSession));
    mockApi([
      { method: "POST", path: "/api/login", reply: errorJson(401) },
      { method: "GET", path: "/api/auth/me", reply: json(userSession) },
    ]);

    const result = await authProvider.login?.({ username: "donald", password: "wrong" });

    expect(result).toEqual({
      success: false,
      error: {
        name: "LoginError",
        message: "Usuário ou senha inválidos",
      },
    });
    expect(localStorage.getItem(SESSION_KEY)).toBeNull();
  });

  it("logs out on the server and always clears the client session", async () => {
    localStorage.setItem(SESSION_KEY, JSON.stringify(userSession));
    await seedCachedUnauthorizedQuery();
    mockApi([{ method: "POST", path: "/api/logout", reply: json({}) }]);

    await expect(authProvider.logout?.({})).resolves.toEqual({ success: true, redirectTo: "/login" });
    expect(localStorage.getItem(SESSION_KEY)).toBeNull();
    expect(queryClient.getQueryCache().getAll()).toHaveLength(0);

    localStorage.setItem(SESSION_KEY, JSON.stringify(userSession));
    mockApi([{ method: "POST", path: "/api/logout", reply: errorJson(500) }]);

    await expect(authProvider.logout?.({})).resolves.toEqual({ success: true, redirectTo: "/login" });
    expect(localStorage.getItem(SESSION_KEY)).toBeNull();
  });

  it("checks authentication from the stored session", async () => {
    await expect(authProvider.check?.({})).resolves.toEqual({ authenticated: false, redirectTo: "/login" });

    localStorage.setItem(SESSION_KEY, JSON.stringify(userSession));
    await expect(authProvider.check?.({})).resolves.toEqual({ authenticated: true });
  });

  it("exposes permissions and identity from the stored session", async () => {
    await expect(authProvider.getPermissions?.({})).resolves.toEqual([]);
    await expect(authProvider.getIdentity?.({})).resolves.toBeNull();

    localStorage.setItem(SESSION_KEY, JSON.stringify(adminSession));

    await expect(authProvider.getPermissions?.({})).resolves.toEqual(["ROLE_ADMIN"]);
    await expect(authProvider.getIdentity?.({})).resolves.toEqual(adminSession);
  });

  it("logs out and preserves the current panel route on 401 errors", async () => {
    localStorage.setItem(SESSION_KEY, JSON.stringify(userSession));
    window.location.hash = "#/panel/yearly-report?period=2024";
    await seedCachedUnauthorizedQuery();

    const error = { statusCode: 401 };
    const result = await authProvider.onError?.(error as never);

    expect(result).toEqual({
      logout: true,
      redirectTo: "/login?to=%2Fpanel%2Fyearly-report",
      error,
    });
    expect(localStorage.getItem(SESSION_KEY)).toBeNull();
    expect(queryClient.getQueryCache().getAll()).toHaveLength(0);
  });

  it("ignores 401 errors when the session was already cleared", async () => {
    window.location.hash = "#/login?to=%2Fpanel";
    const error = { statusCode: 401 };

    const result = await authProvider.onError?.(error as never);

    expect(result).toEqual({ error });
    expect(localStorage.getItem(SESSION_KEY)).toBeNull();
  });

  it("does not log out for other errors", async () => {
    localStorage.setItem(SESSION_KEY, JSON.stringify(userSession));
    const error = { statusCode: 500 };

    const result = await authProvider.onError?.(error as never);

    expect(result).toEqual({ error });
    expect(localStorage.getItem(SESSION_KEY)).not.toBeNull();
  });
});
