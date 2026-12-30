import { describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "./command";

const renderCommand = (onSelect = vi.fn()) => {
  render(
    <Command label="Fruit search">
      <CommandInput placeholder="Search fruit..." aria-label="Search fruit" />
      <CommandList>
        <CommandEmpty>No fruit found.</CommandEmpty>
        <CommandGroup heading="Fruits">
          <CommandItem value="apple" onSelect={onSelect}>
            Apple
          </CommandItem>
          <CommandItem value="banana" onSelect={onSelect}>
            Banana
          </CommandItem>
        </CommandGroup>
      </CommandList>
    </Command>
  );
  return onSelect;
};

describe("Command", () => {
  it("renders group, input wrapper and items with slots", () => {
    renderCommand();

    expect(document.querySelector('[data-slot="command"]')).not.toBeNull();
    expect(document.querySelector('[data-slot="command-input-wrapper"]')).not.toBeNull();
    expect(document.querySelector('[data-slot="command-list"]')).not.toBeNull();
    expect(document.querySelector('[data-slot="command-group"]')).not.toBeNull();
    expect(screen.getByText("Fruits")).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "Apple" })).toHaveAttribute("data-slot", "command-item");
    expect(screen.getByLabelText("Search fruit")).toHaveAttribute("data-slot", "command-input");
  });

  it("filters items as the user types and shows empty state when nothing matches", async () => {
    const user = userEvent.setup();
    renderCommand();

    expect(screen.getByRole("option", { name: "Apple" })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "Banana" })).toBeInTheDocument();

    const input = screen.getByLabelText("Search fruit");
    await user.type(input, "apple");

    await waitFor(() => expect(screen.queryByRole("option", { name: "Banana" })).toBeNull());
    expect(screen.getByRole("option", { name: "Apple" })).toBeInTheDocument();
    expect(document.querySelector('[data-slot="command-empty"]')).toBeNull();

    await user.clear(input);
    await user.type(input, "zzz");

    const empty = await screen.findByText("No fruit found.");
    expect(empty).toHaveAttribute("data-slot", "command-empty");
    expect(screen.queryByRole("option")).toBeNull();
  });

  it("calls onSelect with the item value when clicked", async () => {
    const user = userEvent.setup();
    const onSelect = renderCommand();

    await user.click(screen.getByRole("option", { name: "Banana" }));
    expect(onSelect).toHaveBeenCalledWith("banana");
  });
});
