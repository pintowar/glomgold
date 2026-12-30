import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";

import { Toaster } from "./toaster";

let mockTheme: "light" | "dark" | "system" | undefined = "light";
const sonnerSpy = vi.fn();

vi.mock("@/components/refine-ui/theme/theme-provider", () => ({
  useTheme: () => ({ theme: mockTheme, setTheme: vi.fn() }),
}));

vi.mock("sonner", () => ({
  Toaster: (props: Record<string, unknown>) => {
    sonnerSpy(props);
    return (
      <div
        data-testid="sonner-root"
        data-theme={props.theme as string}
        className={props.className as string}
        style={props.style as React.CSSProperties}
      />
    );
  },
}));

describe("Toaster", () => {
  beforeEach(() => {
    mockTheme = "light";
    sonnerSpy.mockClear();
  });

  it("renders sonner toaster with light theme, position and popover CSS variables", () => {
    render(<Toaster position="top-center" />);

    const root = screen.getByTestId("sonner-root");
    expect(root).toHaveAttribute("data-theme", "light");
    expect(sonnerSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        theme: "light",
        position: "top-center",
        style: {
          "--normal-bg": "var(--popover)",
          "--normal-text": "var(--popover-foreground)",
          "--normal-border": "var(--border)",
        },
      })
    );
  });

  it("passes dark theme from useTheme", () => {
    mockTheme = "dark";
    render(<Toaster />);

    expect(screen.getByTestId("sonner-root")).toHaveAttribute("data-theme", "dark");
    expect(sonnerSpy.mock.calls.at(-1)?.[0]).toMatchObject({ theme: "dark" });
  });

  it("defaults to system theme when useTheme theme is undefined", () => {
    mockTheme = undefined;
    render(<Toaster />);

    expect(sonnerSpy.mock.calls.at(-1)?.[0]).toMatchObject({ theme: "system" });
  });
});
