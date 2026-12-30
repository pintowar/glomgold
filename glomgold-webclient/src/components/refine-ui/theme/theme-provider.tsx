"use client";

import { createContext, useContext, useEffect, useMemo, useState } from "react";
import {
  SESSION_CHANGED_EVENT,
  clearLegacyThemePreferences,
} from "@/utils/userPreferences";

type Theme = "dark" | "light" | "system";

type ThemeProviderProps = {
  children: React.ReactNode;
  defaultTheme?: Theme;
};

type ThemeProviderState = {
  theme: Theme;
  setTheme: (theme: Theme) => void;
};

const initialState: ThemeProviderState = {
  theme: "system",
  setTheme: () => null,
};

const ThemeProviderContext = createContext<ThemeProviderState>(initialState);

const getSystemTheme = (): "dark" | "light" =>
  typeof window !== "undefined" &&
  window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";

export function ThemeProvider({
  children,
  defaultTheme = "system",
  ...props
}: Readonly<ThemeProviderProps>) {
  const [theme, setTheme] = useState<Theme>(defaultTheme);

  useEffect(() => {
    // Theme is intentionally not persisted; remove leftovers from older builds.
    clearLegacyThemePreferences();
  }, []);

  useEffect(() => {
    const root = window.document.documentElement;
    const media = window.matchMedia("(prefers-color-scheme: dark)");

    const applyTheme = () => {
      root.classList.remove("light", "dark");
      root.classList.add(theme === "system" ? getSystemTheme() : theme);
    };

    applyTheme();

    if (theme !== "system") return;
    media.addEventListener("change", applyTheme);
    return () => media.removeEventListener("change", applyTheme);
  }, [theme]);

  // Keep the theme in-memory only, but reset it when the session changes so
  // one user's choice never carries over to another user in the same tab.
  useEffect(() => {
    const resetTheme = () => setTheme(defaultTheme);
    window.addEventListener(SESSION_CHANGED_EVENT, resetTheme);
    return () => window.removeEventListener(SESSION_CHANGED_EVENT, resetTheme);
  }, [defaultTheme]);

  const value = useMemo<ThemeProviderState>(() => ({ theme, setTheme }), [theme, setTheme]);

  return (
    <ThemeProviderContext.Provider {...props} value={value}>
      {children}
    </ThemeProviderContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeProviderContext);

  if (context === undefined) {
    console.error("useTheme must be used within a ThemeProvider");
  }

  return context;
}

ThemeProvider.displayName = "ThemeProvider";
