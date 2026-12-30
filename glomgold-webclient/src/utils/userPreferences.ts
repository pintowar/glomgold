import { SESSION_KEY, USER_PREFERENCE_KEYS } from "@/constants";

/**
 * Dispatched whenever the persisted session is created or cleared so mounted
 * providers can reload or reset per-user preferences without a page reload.
 */
export const SESSION_CHANGED_EVENT = "glomgold:session-changed";

/** Theme is no longer persisted; this key is only cleaned up from older builds. */
const LEGACY_THEME_STORAGE_KEY = "refine-ui-theme";

interface StoredSessionIdentity {
  userId?: unknown;
  username?: unknown;
}

const getCurrentUserId = (): string | null => {
  try {
    const raw = window.localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const session: unknown = JSON.parse(raw);
    if (!session || typeof session !== "object" || Array.isArray(session)) return null;
    const { userId, username } = session as StoredSessionIdentity;
    if (typeof userId === "number" || (typeof userId === "string" && userId.length > 0)) {
      return String(userId);
    }
    if (typeof username === "string" && username.length > 0) return username;
  } catch {
    // ignore malformed session data
  }
  return null;
};

/** Builds a localStorage key scoped to the currently logged-in user, or null. */
export const userStorageKey = (baseKey: string): string | null => {
  const userId = getCurrentUserId();
  return userId ? `${baseKey}:${userId}` : null;
};

export const getStoredUserPreference = (baseKey: string): string | null => {
  const key = userStorageKey(baseKey);
  if (!key) return null;
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
};

export const persistUserPreference = (baseKey: string, value: string): void => {
  const key = userStorageKey(baseKey);
  if (!key) return;
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // ignore storage errors (private mode, quota, SSR)
  }
};

const removeStorageKeys = (predicate: (key: string) => boolean): void => {
  if (typeof window === "undefined") return;
  try {
    const storage = window.localStorage;
    for (let index = storage.length - 1; index >= 0; index -= 1) {
      const key = storage.key(index);
      if (key && predicate(key)) storage.removeItem(key);
    }
  } catch {
    // ignore storage errors
  }
};

/** Removes stale theme keys left behind by builds that persisted the theme. */
export const clearLegacyThemePreferences = (): void => {
  removeStorageKeys(
    (key) =>
      key === LEGACY_THEME_STORAGE_KEY || key.startsWith(`${LEGACY_THEME_STORAGE_KEY}:`)
  );
};

/** Removes stale unscoped keys left by older builds. */
export const clearLegacyUserPreferences = (): void => {
  if (typeof window === "undefined") return;
  try {
    for (const baseKey of USER_PREFERENCE_KEYS) {
      window.localStorage.removeItem(baseKey);
    }
  } catch {
    // ignore storage errors
  }
  clearLegacyThemePreferences();
};

/** Removes every stored preference, both scoped and legacy, on logout. */
export const clearStoredUserPreferences = (): void => {
  removeStorageKeys((key) =>
    USER_PREFERENCE_KEYS.some(
      (baseKey) => key === baseKey || key.startsWith(`${baseKey}:`)
    )
  );
  clearLegacyThemePreferences();
};

export const notifySessionChanged = (): void => {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(SESSION_CHANGED_EVENT));
};
