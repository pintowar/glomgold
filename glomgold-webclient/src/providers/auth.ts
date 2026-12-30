import type { AuthProvider } from "@refinedev/core";

import { buildLoginRedirect, getErrorStatus } from "./authUtils";
import { jsonRequest, request } from "./http";
import { queryClient } from "./queryClient";
import { LocalStorage, type SessionUser } from "./session";
import { getStoredLang } from "../i18n/locale";
import { translateKey } from "../i18n/translations";

const storage = LocalStorage.getInstance();

/**
 * Drops cached query errors and inactive session data so stale 401 effects cannot
 * fire `onError` after a new login. Active queries (Refine's auth identity/check
 * observers) stay in place so they keep refetching normally.
 */
const removeSessionQueries = () => {
  queryClient.removeQueries({
    predicate: (query) => query.state.status === "error" || !query.isActive(),
  });
};

export const authProvider: AuthProvider = {
  login: async ({ username, password }) => {
    try {
      // Credentials are exchanged for an HttpOnly cookie; nothing is stored here.
      await request("/api/login", jsonRequest("POST", { username, password }));
      const data = await request<SessionUser>("/api/auth/me");
      // Drop stale 401 errors and previous-session data before the authenticated
      // shell mounts; otherwise cached error effects re-run onError and log the
      // new session out, and the old user's data can flash briefly.
      removeSessionQueries();
      storage.setSession(data);
      return {
        success: true,
        redirectTo: (data.roles ?? []).includes("ROLE_ADMIN") ? "/admin" : "/panel",
      };
    } catch {
      const lang = getStoredLang();
      removeSessionQueries();
      storage.clearSession();
      return {
        success: false,
        error: {
          name: "LoginError",
          message: translateKey(lang, "pages.login.invalidCredentials"),
        },
      };
    }
  },
  logout: async () => {
    try {
      // Ask the server to clear the auth cookie; the response body is empty.
      await request("/api/logout", jsonRequest("POST", {}));
    } catch {
      // Ignore server errors: drop the client session regardless.
    } finally {
      removeSessionQueries();
      storage.clearSession();
    }
    return {
      success: true,
      redirectTo: "/login",
    };
  },
  check: () => {
    if (storage.isLoggedIn()) {
      return Promise.resolve({
        authenticated: true,
      });
    }

    return Promise.resolve({
      authenticated: false,
      redirectTo: "/login",
    });
  },
  getPermissions: () => Promise.resolve(storage.getUserRoles()),
  getIdentity: () => Promise.resolve(storage.getSession()),
  onError: (error) => {
    if (getErrorStatus(error) === 401 && storage.isLoggedIn()) {
      const hash = typeof window !== "undefined" ? window.location.hash : "";
      removeSessionQueries();
      storage.clearSession();
      return Promise.resolve({
        logout: true,
        redirectTo: buildLoginRedirect(hash),
        error,
      });
    }
    return Promise.resolve({ error });
  },
};
