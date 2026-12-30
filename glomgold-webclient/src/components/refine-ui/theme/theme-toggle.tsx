"use client";

import { useEffect, useState } from "react";
import { useTranslate } from "@refinedev/core";
import { Moon, Sun } from "lucide-react";

import { useTheme } from "@/components/refine-ui/theme/theme-provider";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type ThemeToggleProps = {
  className?: string;
  showLabel?: boolean;
};

const getSystemTheme = (): "dark" | "light" =>
  typeof window !== "undefined" &&
  window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";

export function ThemeToggle({ className, showLabel = false }: Readonly<ThemeToggleProps>) {
  const translate = useTranslate();
  const { theme, setTheme } = useTheme();
  const [systemTheme, setSystemTheme] = useState<"dark" | "light">(getSystemTheme);

  useEffect(() => {
    if (theme !== "system") return;

    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const syncSystemTheme = () => setSystemTheme(media.matches ? "dark" : "light");

    syncSystemTheme();
    media.addEventListener("change", syncSystemTheme);
    return () => media.removeEventListener("change", syncSystemTheme);
  }, [theme]);

  const resolvedTheme = theme === "system" ? systemTheme : theme;
  const isDark = resolvedTheme === "dark";
  const Icon = isDark ? Moon : Sun;
  const label = translate(
    isDark ? "header.theme.dark" : "header.theme.light",
    isDark ? "Dark" : "Light"
  );

  const toggleTheme = () => {
    setTheme(isDark ? "light" : "dark");
  };

  return (
    <Button
      variant="outline"
      size={showLabel ? "default" : "icon"}
      onClick={toggleTheme}
      aria-label={translate("header.theme.toggle", "Toggle theme")}
      className={cn(
        "border-sidebar-border bg-card text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
        showLabel
          ? "h-12 w-full justify-start gap-3 px-4 text-sm font-bold group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0"
          : "size-11 rounded-full",
        className
      )}
    >
      <Icon className="size-5 text-primary" />
      {showLabel ? (
        <span className="truncate group-data-[collapsible=icon]:hidden">
          {translate("header.theme.label", "Theme")}: {label}
        </span>
      ) : (
        <span className="sr-only">{translate("header.theme.toggle", "Toggle theme")}</span>
      )}
    </Button>
  );
}

ThemeToggle.displayName = "ThemeToggle";
