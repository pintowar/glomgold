import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";

import { Input } from "./input";
import { Label } from "./label";

describe("Label", () => {
  it("associates with a form control via htmlFor", () => {
    render(
      <>
        <Label htmlFor="email-input">Email</Label>
        <Input id="email-input" />
      </>
    );

    const label = screen.getByText("Email");
    expect(label).toHaveAttribute("data-slot", "label");
    expect(label).toHaveAttribute("for", "email-input");
    expect(screen.getByLabelText("Email")).toBeInTheDocument();
  });

  it("merges custom className and forwards props", () => {
    render(
      <Label htmlFor="field" className="text-red-500">
        Custom
      </Label>
    );

    const label = screen.getByText("Custom");
    expect(label).toHaveClass("text-red-500");
    expect(label).toHaveAttribute("for", "field");
  });
});
