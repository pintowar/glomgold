import { describe, expect, it } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "./dialog";

describe("Dialog", () => {
  it("opens via trigger, renders close button and closes when clicked", async () => {
    const user = userEvent.setup();
    render(
      <Dialog>
        <DialogTrigger>Open dialog</DialogTrigger>
        <DialogContent className="dialog-custom">
          <DialogHeader className="header-custom">
            <DialogTitle>Edit account</DialogTitle>
            <DialogDescription>Update account details.</DialogDescription>
          </DialogHeader>
          <div>Form body</div>
          <DialogFooter className="footer-custom">Footer buttons</DialogFooter>
        </DialogContent>
      </Dialog>
    );

    expect(screen.queryByRole("dialog")).toBeNull();
    const trigger = screen.getByRole("button", { name: "Open dialog" });
    expect(trigger).toHaveAttribute("data-slot", "dialog-trigger");

    await user.click(trigger);

    const dialog = await screen.findByRole("dialog");
    expect(dialog).toHaveAttribute("data-slot", "dialog-content");
    expect(dialog).toHaveClass("dialog-custom");
    expect(dialog).toHaveAccessibleName("Edit account");
    expect(dialog).toHaveAccessibleDescription("Update account details.");
    expect(document.querySelector('[data-slot="dialog-overlay"]')).not.toBeNull();
    expect(document.querySelector('[data-slot="dialog-header"]')).toHaveClass("header-custom");
    expect(document.querySelector('[data-slot="dialog-footer"]')).toHaveClass("footer-custom");
    expect(screen.getByText("Edit account")).toHaveAttribute("data-slot", "dialog-title");
    expect(screen.getByText("Update account details.")).toHaveAttribute("data-slot", "dialog-description");

    const closeButton = screen.getByRole("button", { name: "Close" });
    expect(closeButton).toHaveAttribute("data-slot", "dialog-close");
    await user.click(closeButton);
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("omits the close button when showCloseButton is false", async () => {
    const user = userEvent.setup();
    render(
      <Dialog>
        <DialogTrigger>Open plain</DialogTrigger>
        <DialogContent showCloseButton={false} aria-describedby={undefined}>
          <DialogTitle>Plain dialog</DialogTitle>
        </DialogContent>
      </Dialog>
    );

    await user.click(screen.getByRole("button", { name: "Open plain" }));
    await screen.findByRole("dialog");

    expect(screen.queryByRole("button", { name: "Close" })).toBeNull();
  });

  it("supports controlled open state", () => {
    render(
      <Dialog open>
        <DialogContent aria-describedby={undefined}>
          <DialogTitle>Controlled</DialogTitle>
        </DialogContent>
      </Dialog>
    );

    expect(screen.getByRole("dialog")).toHaveTextContent("Controlled");
  });
});
