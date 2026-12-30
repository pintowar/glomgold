import { beforeEach, describe, expect, it } from "vitest";
import { act, render, screen } from "@testing-library/react";

import { SESSION_KEY } from "@/constants";
import { LocalStorage } from "@/providers/session";
import { SESSION_CHANGED_EVENT } from "@/utils/userPreferences";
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

  it("honors explicit defaultTheme and resets to it when session changes", () => {
    render(
      <ThemeProvider defaultTheme="dark">
        <ThemeProbe />
      </ThemeProvider>
    );

    expect(screen.getByText("dark")).toBeInTheDocument();
    expect(document.documentElement).toHaveClass("dark");

    act(() => {
      screen.getByRole("button", { name: "Light" }).click();
    });
    expect(document.documentElement).toHaveClass("light");

    act(() => {
      window.dispatchEvent(new Event(SESSION_CHANGED_EVENT));
    });
    expect(screen.getByText("dark")).toBeInTheDocument();
    expect(document.documentElement).toHaveClass("dark");
  });

  it("follows system media changes and cleans up its listener on unmount", () => {
    const listeners = new Set<() => void>();
    let darkMatches = true;
    const mql = {
      get matches() {
        return darkMatches;
      },
      media: "(prefers-color-scheme: dark)",
      addEventListener: (_type: string, cb: () => void) => {
        listeners.add(cb);
      },
      removeEventListener: (_type: string, cb: () => void) => {
        listeners.delete(cb);
      },
    } as unknown as MediaQueryList;
    const originalMatchMedia = window.matchMedia;
    window.matchMedia = () => mql;

    try {
      const { unmount } = render(
        <ThemeProvider>
          <ThemeProbe />
        </ThemeProvider>
      );

      expect(document.documentElement).toHaveClass("dark");
      expect(listeners.size).toBe(1);

      darkMatches = false;
      act(() => {
        listeners.forEach((cb) => {
          cb();
        });
      });
      expect(document.documentElement).toHaveClass("light");

      unmount();
      expect(listeners.size).toBe(0);
    } finally {
      window.matchMedia = originalMatchMedia;
    }
  });

  it("returns initial context values when used outside a ThemeProvider", () => {
    const Probe = () => {
      const { theme, setTheme } = useTheme();
      return (
        <div>
          <span>Outside: {theme}</span>
          <button type="button" onClick={() => setTheme("dark")}>
            No-op
          </button>
        </div>
      );
    };

    render(<Probe />);
    expect(screen.getByText("Outside: system")).toBeInTheDocument();
    screen.getByRole("button", { name: "No-op" }).click();
    expect(screen.getByText("Outside: system")).toBeInTheDocument();
  });
});
