import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";

import { Separator } from "./separator";

describe("Separator", () => {
  it("defaults to a horizontal decorative separator without separator role", () => {
    const { container } = render(<Separator />);

    const separator = container.querySelector('[data-slot="separator"]');
    expect(separator).not.toBeNull();
    expect(separator).toHaveAttribute("data-orientation", "horizontal");
    expect(separator).toHaveAttribute("role", "none");
  });

  it("exposes separator semantics when decorative is false", () => {
    render(<Separator decorative={false} orientation="vertical" />);

    const separator = screen.getByRole("separator");
    expect(separator).toHaveAttribute("data-orientation", "vertical");
    expect(separator).toHaveAttribute("aria-orientation", "vertical");
  });

  it("merges custom className and forwards props", () => {
    const { container } = render(<Separator className="my-4" id="sep" />);

    const separator = container.querySelector('[data-slot="separator"]');
    expect(separator).toHaveAttribute("id", "sep");
    expect(separator).toHaveClass("my-4");
  });
});
