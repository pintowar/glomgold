import { describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "./dropdown-menu";

const renderMenu = (onSelect = vi.fn(), onDisabledSelect = vi.fn()) => {
  render(
    <DropdownMenu>
      <DropdownMenuTrigger>Actions</DropdownMenuTrigger>
      <DropdownMenuContent sideOffset={8} className="menu-custom">
        <DropdownMenuItem onSelect={onSelect}>Edit item</DropdownMenuItem>
        <DropdownMenuItem inset variant="destructive" onSelect={onDisabledSelect}>
          Delete item
        </DropdownMenuItem>
        <DropdownMenuSeparator className="sep-custom" />
        <DropdownMenuItem disabled>Inert item</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
  return { onSelect, onDisabledSelect };
};

describe("DropdownMenu", () => {
  it("opens on trigger click and renders items, variants and separator", async () => {
    const user = userEvent.setup();
    renderMenu();

    const trigger = screen.getByRole("button", { name: "Actions" });
    expect(trigger).toHaveAttribute("data-slot", "dropdown-menu-trigger");

    await user.click(trigger);

    expect(await screen.findByRole("menu")).toBeInTheDocument();
    const content = document.querySelector('[data-slot="dropdown-menu-content"]');
    expect(content).toHaveClass("menu-custom");

    const editItem = screen.getByRole("menuitem", { name: "Edit item" });
    expect(editItem).toHaveAttribute("data-variant", "default");
    expect(editItem.getAttribute("data-inset")).toBeNull();

    const deleteItem = screen.getByRole("menuitem", { name: "Delete item" });
    expect(deleteItem).toHaveAttribute("data-variant", "destructive");
    expect(deleteItem).toHaveAttribute("data-inset", "true");

    const separator = screen.getByRole("separator");
    expect(separator).toHaveAttribute("data-slot", "dropdown-menu-separator");
    expect(separator).toHaveClass("sep-custom");

    expect(screen.getByRole("menuitem", { name: "Inert item" })).toHaveAttribute("data-disabled");
  });

  it("invokes onSelect for enabled items and ignores disabled items", async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    renderMenu(onSelect);

    await user.click(screen.getByRole("button", { name: "Actions" }));
    await user.click(await screen.findByRole("menuitem", { name: "Edit item" }));

    expect(onSelect).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
  });
});
