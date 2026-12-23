import { LOCALE_STORAGE_KEY } from "../constants";
import type { SupportedLang } from "./translations";
import { getStoredUserPreference, persistUserPreference } from "../utils/userPreferences";

export const normalizeLang = (tag: string | undefined | null): SupportedLang => {
  const t = (tag ?? "").toLowerCase().replace("_", "-");
  return t.startsWith("pt") ? "pt" : "en";
};

export const toBcp47 = (tag: string | undefined | null, fallback = "en-US"): string => {
  const normalized = (tag ?? "").replace("_", "-");
  if (/^pt\b/i.test(normalized) || normalized.toLowerCase().startsWith("pt-")) return "pt-BR";
  if (/^en\b/i.test(normalized) || normalized.toLowerCase().startsWith("en-")) return "en-US";
  return fallback;
};

const resolveBrowserLang = (): SupportedLang =>
  typeof window === "undefined" ? "en" : normalizeLang(window.navigator.language);

export const resolveInitialLang = (): SupportedLang => {
  const stored = getStoredUserPreference(LOCALE_STORAGE_KEY);
  if (stored) return normalizeLang(stored);
  return resolveBrowserLang();
};

export const persistLang = (lang: SupportedLang): void => {
  persistUserPreference(LOCALE_STORAGE_KEY, lang === "pt" ? "pt-BR" : "en-US");
};

/** Non-React lookup (e.g. authProvider outside component tree). */
export const getStoredLang = (): SupportedLang => {
  const stored = getStoredUserPreference(LOCALE_STORAGE_KEY);
  if (stored) return normalizeLang(stored);
  return resolveBrowserLang();
};
