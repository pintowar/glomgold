import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { Button, buttonVariants } from "./button";

describe("Button", () => {
  it("renders an accessible button with slot and default content", () => {
    render(<Button>Save</Button>);

    const button = screen.getByRole("button", { name: "Save" });
    expect(button.tagName).toBe("BUTTON");
    expect(button).toHaveAttribute("data-slot", "button");
  });

  it.each(["default", "destructive", "outline", "secondary", "ghost", "link"] as const)(
    "renders the %s variant",
    (variant) => {
      render(<Button variant={variant}>Action</Button>);
      expect(screen.getByRole("button", { name: "Action" })).toBeInTheDocument();
    }
  );

  it.each(["default", "sm", "lg", "icon"] as const)("renders the %s size", (size) => {
    render(<Button size={size}>Action</Button>);
    expect(screen.getByRole("button", { name: "Action" })).toBeInTheDocument();
  });

  it("merges custom className and forwards props", () => {
    render(
      <Button className="custom-class" aria-label="Custom action" type="submit">
        Go
      </Button>
    );

    const button = screen.getByRole("button", { name: "Custom action" });
    expect(button).toHaveClass("custom-class");
    expect(button).toHaveAttribute("type", "submit");
  });

  it("fires onClick when enabled and not when disabled", async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    const { rerender } = render(<Button onClick={onClick}>Click</Button>);

    await user.click(screen.getByRole("button", { name: "Click" }));
    expect(onClick).toHaveBeenCalledTimes(1);

    rerender(
      <Button onClick={onClick} disabled>
        Click
      </Button>
    );
    await user.click(screen.getByRole("button", { name: "Click" }));
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("button", { name: "Click" })).toBeDisabled();
  });

  it("renders as a child element when asChild is set", () => {
    render(
      <Button asChild variant="outline">
        <a href="/target">Link button</a>
      </Button>
    );

    const link = screen.getByRole("link", { name: "Link button" });
    expect(link.tagName).toBe("A");
    expect(link).toHaveAttribute("href", "/target");
    expect(link).toHaveAttribute("data-slot", "button");
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("exports buttonVariants for composing classes", () => {
    expect(typeof buttonVariants()).toBe("string");
    expect(buttonVariants()).not.toBe("");
    expect(typeof buttonVariants({ variant: "destructive", size: "sm" })).toBe("string");
  });
});
