import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./select";

interface SelectFixtureProps {
  position?: "item-aligned" | "popper";
  size?: "sm" | "default";
  onValueChange?: (value: string) => void;
  disabled?: boolean;
}

const renderSelect = ({ position, size, onValueChange, disabled }: SelectFixtureProps = {}) =>
  render(
    <Select onValueChange={onValueChange} disabled={disabled}>
      <SelectTrigger aria-label="Currency" size={size} className="trigger-custom">
        <SelectValue placeholder="Pick currency" />
      </SelectTrigger>
      <SelectContent position={position} className="content-custom">
        <SelectItem value="usd">USD</SelectItem>
        <SelectItem value="brl">BRL</SelectItem>
        <SelectItem value="eur" disabled>
          EUR
        </SelectItem>
      </SelectContent>
    </Select>
  );

describe("Select", () => {
  it("shows placeholder and updates selected value when an option is chosen", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    renderSelect({ onValueChange });

    const trigger = screen.getByRole("combobox", { name: "Currency" });
    expect(trigger).toHaveAttribute("data-slot", "select-trigger");
    expect(trigger).toHaveAttribute("data-size", "default");
    expect(trigger).toHaveClass("trigger-custom");
    expect(screen.getByText("Pick currency")).toHaveAttribute("data-slot", "select-value");

    await user.click(trigger);
    const usdOption = await screen.findByRole("option", { name: "USD" });
    expect(usdOption).toHaveAttribute("data-slot", "select-item");
    expect(screen.getByRole("option", { name: "EUR" })).toHaveAttribute("data-disabled");

    await user.click(usdOption);

    expect(onValueChange).toHaveBeenCalledWith("usd");
    expect(screen.getByRole("combobox", { name: "Currency" })).toHaveTextContent("USD");
  });

  it("supports small trigger size and item-aligned content", async () => {
    const user = userEvent.setup();
    renderSelect({ size: "sm", position: "item-aligned" });

    const trigger = screen.getByRole("combobox", { name: "Currency" });
    expect(trigger).toHaveAttribute("data-size", "sm");

    await user.click(trigger);
    expect(await screen.findByRole("option", { name: "BRL" })).toBeInTheDocument();

    const content = document.querySelector('[data-slot="select-content"]') as HTMLElement;
    expect(content).toHaveClass("content-custom");
  });

  it("opens with popper content by default", async () => {
    const user = userEvent.setup();
    renderSelect();

    await user.click(screen.getByRole("combobox", { name: "Currency" }));
    expect(await screen.findByRole("option", { name: "BRL" })).toBeInTheDocument();
    expect(document.querySelector('[data-slot="select-content"]')).not.toBeNull();
  });

  it("cannot be opened when disabled", async () => {
    const user = userEvent.setup();
    renderSelect({ disabled: true });

    const trigger = screen.getByRole("combobox", { name: "Currency" });
    expect(trigger).toBeDisabled();
    await user.click(trigger);
    expect(screen.queryByRole("option")).toBeNull();
  });
});
