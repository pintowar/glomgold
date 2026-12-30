import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";

import { Badge } from "./badge";

describe("Badge", () => {
  it("renders a span with slot and content", () => {
    const { container } = render(<Badge>New</Badge>);

    const badge = container.firstElementChild;
    expect(badge?.tagName).toBe("SPAN");
    expect(badge).toHaveAttribute("data-slot", "badge");
    expect(screen.getByText("New")).toBeInTheDocument();
  });

  it.each(["default", "secondary", "destructive", "outline"] as const)("supports the %s variant", (variant) => {
    render(<Badge variant={variant}>Label</Badge>);
    expect(screen.getByText("Label")).toBeInTheDocument();
  });

  it("merges custom className and forwards span attributes", () => {
    const { container } = render(
      <Badge className="custom-badge" title="hint" id="my-badge">
        Tag
      </Badge>
    );

    const badge = container.firstElementChild;
    expect(badge).toHaveAttribute("id", "my-badge");
    expect(badge).toHaveAttribute("title", "hint");
    expect(badge).toHaveClass("custom-badge");
  });

  it("renders as child element when asChild is true", () => {
    render(
      <Badge asChild variant="secondary">
        <a href="/tags/1">Tag link</a>
      </Badge>
    );

    const link = screen.getByRole("link", { name: "Tag link" });
    expect(link.tagName).toBe("A");
    expect(link).toHaveAttribute("href", "/tags/1");
    expect(link).toHaveAttribute("data-slot", "badge");
  });
});
