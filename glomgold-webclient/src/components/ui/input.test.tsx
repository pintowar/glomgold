import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { Input } from "./input";

describe("Input", () => {
  it("renders a textbox with slot and forwarded props", () => {
    render(<Input placeholder="Enter name" aria-label="Name" />);

    const input = screen.getByRole("textbox", { name: "Name" });
    expect(input).toHaveAttribute("data-slot", "input");
    expect(input).toHaveAttribute("placeholder", "Enter name");
  });

  it("handles user input via onChange and merges className", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Input aria-label="Amount" onChange={onChange} className="custom-input" />);

    const input = screen.getByRole("textbox", { name: "Amount" });
    await user.type(input, "42");

    expect(input).toHaveValue("42");
    expect(onChange).toHaveBeenCalled();
    expect(input).toHaveClass("custom-input");
  });

  it("supports non-text types and disabled state", () => {
    render(<Input type="password" aria-label="Password" disabled />);

    const input = screen.getByLabelText("Password");
    expect(input).toHaveAttribute("type", "password");
    expect(input).toBeDisabled();
  });
});
