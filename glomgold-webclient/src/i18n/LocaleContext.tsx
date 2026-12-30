import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import dayjs from "dayjs";
import "dayjs/locale/pt-br";
import type { SupportedLang } from "./translations";
import { persistLang, resolveInitialLang, toBcp47 } from "./locale";
import { SESSION_CHANGED_EVENT } from "../utils/userPreferences";

interface LocaleContextValue {
  lang: SupportedLang;
  setLang: (lang: SupportedLang) => void;
  /** BCP47 tag for Intl formatters (pt-BR / en-US). */
  bcp47: string;
}

const LocaleContext = createContext<LocaleContextValue>({
  lang: "en",
  setLang: () => undefined,
  bcp47: "en-US",
});

export const LocaleProvider: React.FC<React.PropsWithChildren> = ({ children }) => {
  const [lang, setLang] = useState<SupportedLang>(() => resolveInitialLang());

  const updateLang = useCallback((next: SupportedLang) => {
    setLang((prev) => {
      if (prev !== next) persistLang(next);
      return next;
    });
  }, []);

  // Reload the scoped preference when a user logs in, and reset to the browser
  // default when the session is cleared so the next user starts clean.
  useEffect(() => {
    const syncLocale = () => setLang(resolveInitialLang());
    window.addEventListener(SESSION_CHANGED_EVENT, syncLocale);
    return () => window.removeEventListener(SESSION_CHANGED_EVENT, syncLocale);
  }, []);

  useEffect(() => {
    dayjs.locale(lang === "pt" ? "pt-br" : "en");
  }, [lang]);

  const value = useMemo<LocaleContextValue>(
    () => ({
      lang,
      setLang: updateLang,
      bcp47: toBcp47(lang === "pt" ? "pt-BR" : "en-US"),
    }),
    [lang, updateLang]
  );

  return <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>;
};

export const useLocale = (): LocaleContextValue => useContext(LocaleContext);
