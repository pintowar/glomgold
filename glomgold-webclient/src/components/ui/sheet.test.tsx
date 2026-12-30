import { describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "./sheet";

describe("Sheet", () => {
  it("renders from the right by default with title, description and close button", async () => {
    const user = userEvent.setup();
    const onOpenChange = vi.fn();
    render(
      <Sheet defaultOpen onOpenChange={onOpenChange}>
        <SheetContent className="sheet-custom">
          <SheetHeader className="header-custom">
            <SheetTitle>Navigation</SheetTitle>
            <SheetDescription>Sidebar navigation links</SheetDescription>
          </SheetHeader>
        </SheetContent>
      </Sheet>
    );

    const sheet = screen.getByRole("dialog");
    expect(sheet).toHaveAttribute("data-slot", "sheet-content");
    expect(sheet).toHaveClass("sheet-custom");
    expect(sheet).toHaveAccessibleName("Navigation");
    expect(sheet).toHaveAccessibleDescription("Sidebar navigation links");
    expect(document.querySelector('[data-slot="sheet-overlay"]')).not.toBeNull();
    expect(document.querySelector('[data-slot="sheet-header"]')).toHaveClass("header-custom");
    expect(screen.getByText("Navigation")).toHaveAttribute("data-slot", "sheet-title");
    expect(screen.getByText("Sidebar navigation links")).toHaveAttribute("data-slot", "sheet-description");

    await user.click(screen.getByRole("button", { name: "Close" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it.each(["top", "left", "bottom", "right"] as const)("renders sheet content on the %s side", (side) => {
    render(
      <Sheet open>
        <SheetContent side={side} aria-describedby={undefined}>
          <SheetTitle>Side {side}</SheetTitle>
        </SheetContent>
      </Sheet>
    );

    const sheet = screen.getByRole("dialog");
    expect(sheet).toHaveAccessibleName(`Side ${side}`);
  });

  it("renders nothing when closed without defaultOpen", () => {
    render(
      <Sheet>
        <SheetContent aria-describedby={undefined}>
          <SheetTitle>Hidden</SheetTitle>
        </SheetContent>
      </Sheet>
    );

    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
