import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { Switch } from "./switch";

describe("Switch", () => {
  it("toggles checked state and updates the thumb state", async () => {
    const user = userEvent.setup();
    const onCheckedChange = vi.fn();
    const { container } = render(<Switch aria-label="Enable alerts" onCheckedChange={onCheckedChange} />);

    const toggle = screen.getByRole("switch", { name: "Enable alerts" });
    const thumb = container.querySelector('[data-slot="switch-thumb"]');

    expect(toggle).toHaveAttribute("data-slot", "switch");
    expect(toggle).toHaveAttribute("data-state", "unchecked");
    expect(thumb).toHaveAttribute("data-state", "unchecked");

    await user.click(toggle);
    expect(toggle).toHaveAttribute("data-state", "checked");
    expect(toggle).toHaveAttribute("aria-checked", "true");
    expect(thumb).toHaveAttribute("data-state", "checked");
    expect(onCheckedChange).toHaveBeenCalledWith(true);

    await user.click(toggle);
    expect(toggle).toHaveAttribute("data-state", "unchecked");
    expect(onCheckedChange).toHaveBeenCalledWith(false);
  });

  it("respects controlled checked state and disabled state", async () => {
    const user = userEvent.setup();
    const onCheckedChange = vi.fn();
    const { rerender } = render(<Switch checked disabled={false} aria-label="Controlled" onCheckedChange={onCheckedChange} />);

    const toggle = screen.getByRole("switch", { name: "Controlled" });
    expect(toggle).toHaveAttribute("data-state", "checked");

    rerender(<Switch checked disabled aria-label="Controlled" onCheckedChange={onCheckedChange} />);
    expect(toggle).toBeDisabled();
    await user.click(toggle);
    expect(onCheckedChange).not.toHaveBeenCalled();
  });

  it("merges custom className", () => {
    render(<Switch aria-label="Styled" className="custom-switch" />);
    expect(screen.getByRole("switch", { name: "Styled" })).toHaveClass("custom-switch");
  });
});
