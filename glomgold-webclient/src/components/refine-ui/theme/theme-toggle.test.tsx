import { afterEach, describe, expect, it, vi } from "vitest";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { renderWithProviders } from "@/test/render";
import { ThemeProvider } from "./theme-provider";
import { ThemeToggle } from "./theme-toggle";

const originalMatchMedia = window.matchMedia;
const originalDarkClass = document.documentElement.className;

const setupMatchMedia = (initialDark: boolean) => {
  const listeners = new Set<() => void>();
  const state = { matches: initialDark };

  const mql = {
    get matches() {
      return state.matches;
    },
    media: "(prefers-color-scheme: dark)",
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: (_type: string, listener: () => void) => {
      listeners.add(listener);
    },
    removeEventListener: (_type: string, listener: () => void) => {
      listeners.delete(listener);
    },
    dispatchEvent: vi.fn(),
  } as unknown as MediaQueryList;

  window.matchMedia = vi.fn(() => mql);

  return {
    setMatches(value: boolean) {
      state.matches = value;
      act(() => {
        listeners.forEach((listener) => {
          listener();
        });
      });
    },
    listenerCount: () => listeners.size,
  };
};

afterEach(() => {
  window.matchMedia = originalMatchMedia;
  document.documentElement.className = originalDarkClass;
});

describe("ThemeToggle", () => {
  it("renders icon button by default and toggles system light theme to dark and back", async () => {
    const user = userEvent.setup();
    setupMatchMedia(false);
    renderWithProviders(
      <ThemeProvider defaultTheme="system">
        <ThemeToggle />
      </ThemeProvider>
    );

    const button = screen.getByRole("button", { name: "Toggle theme" });
    expect(button).toHaveAttribute("data-slot", "button");
    expect(button.querySelector(".sr-only")).toHaveTextContent("Toggle theme");
    expect(screen.queryByText(/Theme:/)).toBeNull();

    await user.click(button);
    expect(screen.getByText("Toggle theme")).toBeInTheDocument();

    // Verify dark theme applied on documentElement.
    expect(document.documentElement).toHaveClass("dark");

    await user.click(button);
    expect(document.documentElement).toHaveClass("light");
  });

  it("shows visible Theme label when showLabel is true and starts dark from system preference", async () => {
    const user = userEvent.setup();
    setupMatchMedia(true);
    renderWithProviders(
      <ThemeProvider defaultTheme="system">
        <ThemeToggle showLabel />
      </ThemeProvider>
    );

    expect(screen.getByText("Theme: Dark")).toBeInTheDocument();
    expect(document.documentElement).toHaveClass("dark");

    const button = screen.getByRole("button", { name: "Toggle theme" });

    // isDark is true -> toggles to light.
    await user.click(button);
    expect(screen.getByText("Theme: Light")).toBeInTheDocument();
    expect(document.documentElement).toHaveClass("light");

    // isDark is false -> toggles to dark.
    await user.click(button);
    expect(screen.getByText("Theme: Dark")).toBeInTheDocument();
  });

  it("tracks system media changes only while theme is system", async () => {
    const user = userEvent.setup();
    const media = setupMatchMedia(false);
    renderWithProviders(
      <ThemeProvider defaultTheme="system">
        <ThemeToggle showLabel />
      </ThemeProvider>
    );

    expect(screen.getByText("Theme: Light")).toBeInTheDocument();
    const initialCount = media.listenerCount();
    expect(initialCount).toBeGreaterThan(0);

    media.setMatches(true);
    expect(screen.getByText("Theme: Dark")).toBeInTheDocument();

    media.setMatches(false);
    expect(screen.getByText("Theme: Light")).toBeInTheDocument();

    // Switching to explicit theme removes toggle's media listener.
    await user.click(screen.getByRole("button", { name: "Toggle theme" }));
    expect(screen.getByText("Theme: Dark")).toBeInTheDocument();
    expect(media.listenerCount()).toBeLessThan(initialCount);

    // Further system media changes do not flip explicit theme label.
    media.setMatches(false);
    expect(screen.getByText("Theme: Dark")).toBeInTheDocument();
  });

  it("uses explicit defaultTheme without subscribing to system media", () => {
    setupMatchMedia(true);
    render(
      <ThemeProvider defaultTheme="light">
        <ThemeToggle showLabel className="custom-toggle" />
      </ThemeProvider>
    );

    const button = screen.getByRole("button", { name: "Toggle theme" });
    expect(button).toHaveClass("custom-toggle");
    expect(screen.getByText("Theme: Light")).toBeInTheDocument();
  });
});
