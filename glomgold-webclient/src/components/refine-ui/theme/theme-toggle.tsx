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

export function ThemeToggle({ className, showLabel = false }: ThemeToggleProps) {
  const translate = useTranslate();
  const { theme, setTheme } = useTheme();
  const [systemTheme, setSystemTheme] = useState<"dark" | "light">("light");

  useEffect(() => {
    if (theme !== "system") return;

    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const syncSystemTheme = () => setSystemTheme(media.matches ? "dark" : "light");

    syncSystemTheme();
    media.addEventListener("change", syncSystemTheme);
    return () => media.removeEventListener("change", syncSystemTheme);
  }, [theme]);

  const cycleTheme = () => {
    switch (theme) {
      case "light":
        setTheme("dark");
        break;
      case "dark":
        setTheme("system");
        break;
      case "system":
        setTheme("light");
        break;
      default:
        setTheme("light");
    }
  };

  const resolvedTheme = theme === "system" ? systemTheme : theme;
  const isDark = resolvedTheme === "dark";
  const Icon = isDark ? Moon : Sun;
  const label = translate(
    isDark ? "header.theme.dark" : "header.theme.light",
    isDark ? "Dark" : "Light"
  );

  return (
    <Button
      variant="outline"
      size={showLabel ? "default" : "icon"}
      onClick={cycleTheme}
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
