import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { Checkbox } from "./checkbox";

describe("Checkbox", () => {
  it("toggles between unchecked and checked states", async () => {
    const user = userEvent.setup();
    const onCheckedChange = vi.fn();
    render(<Checkbox aria-label="Accept terms" onCheckedChange={onCheckedChange} />);

    const checkbox = screen.getByRole("checkbox", { name: "Accept terms" });
    expect(checkbox).toHaveAttribute("data-slot", "checkbox");
    expect(checkbox).toHaveAttribute("aria-checked", "false");
    expect(checkbox).toHaveAttribute("data-state", "unchecked");

    await user.click(checkbox);
    expect(checkbox).toHaveAttribute("aria-checked", "true");
    expect(checkbox).toHaveAttribute("data-state", "checked");
    expect(onCheckedChange).toHaveBeenNthCalledWith(1, true);

    await user.click(checkbox);
    expect(checkbox).toHaveAttribute("aria-checked", "false");
    expect(onCheckedChange).toHaveBeenNthCalledWith(2, false);
  });

  it("renders the check indicator when checked or indeterminate", () => {
    const { container, rerender } = render(<Checkbox checked aria-label="Controlled" />);

    expect(container.querySelector('[data-slot="checkbox-indicator"]')).not.toBeNull();
    expect(container.querySelector("svg")).not.toBeNull();

    rerender(<Checkbox checked="indeterminate" aria-label="Controlled" />);
    expect(container.querySelector('[data-slot="checkbox-indicator"]')).not.toBeNull();
  });

  it("does not toggle when disabled and merges className", async () => {
    const user = userEvent.setup();
    const onCheckedChange = vi.fn();
    render(<Checkbox aria-label="Disabled box" disabled onCheckedChange={onCheckedChange} className="custom-box" />);

    const checkbox = screen.getByRole("checkbox", { name: "Disabled box" });
    expect(checkbox).toBeDisabled();
    expect(checkbox).toHaveClass("custom-box");

    await user.click(checkbox);
    expect(onCheckedChange).not.toHaveBeenCalled();
    expect(checkbox).toHaveAttribute("data-state", "unchecked");
  });
});
