import { beforeEach, describe, expect, it } from "vitest";
import { act, render, screen } from "@testing-library/react";

import { SESSION_KEY } from "@/constants";
import { LocalStorage } from "@/providers/session";
import { ThemeProvider, useTheme } from "./theme-provider";

const ThemeProbe = () => {
  const { theme, setTheme } = useTheme();
  return (
    <div>
      <span>{theme}</span>
      <button type="button" onClick={() => setTheme("dark")}>
        Dark
      </button>
      <button type="button" onClick={() => setTheme("light")}>
        Light
      </button>
    </div>
  );
};

const seedSession = (userId: number) => {
  localStorage.setItem(SESSION_KEY, JSON.stringify({ userId, username: `user-${userId}` }));
};

describe("ThemeProvider", () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.classList.remove("light", "dark");
  });

  it("defaults to the system theme and never persists theme changes", () => {
    seedSession(3);
    render(
      <ThemeProvider>
        <ThemeProbe />
      </ThemeProvider>
    );

    expect(screen.getByText("system")).toBeInTheDocument();

    act(() => {
      screen.getByRole("button", { name: "Dark" }).click();
    });

    expect(screen.getByText("dark")).toBeInTheDocument();
    expect(document.documentElement).toHaveClass("dark");
    expect(localStorage.getItem("refine-ui-theme:3")).toBeNull();
    expect(localStorage.getItem("refine-ui-theme")).toBeNull();
  });

  it("ignores and cleans up legacy stored themes and resets on session change", () => {
    seedSession(3);
    localStorage.setItem("refine-ui-theme:3", "dark");
    localStorage.setItem("refine-ui-theme", "dark");

    render(
      <ThemeProvider>
        <ThemeProbe />
      </ThemeProvider>
    );

    expect(screen.getByText("system")).toBeInTheDocument();
    expect(document.documentElement).toHaveClass("light");
    expect(localStorage.getItem("refine-ui-theme:3")).toBeNull();
    expect(localStorage.getItem("refine-ui-theme")).toBeNull();

    act(() => {
      screen.getByRole("button", { name: "Dark" }).click();
    });
    expect(screen.getByText("dark")).toBeInTheDocument();

    act(() => {
      LocalStorage.getInstance().clearSession();
    });

    expect(screen.getByText("system")).toBeInTheDocument();
    expect(document.documentElement).toHaveClass("light");
  });
});
