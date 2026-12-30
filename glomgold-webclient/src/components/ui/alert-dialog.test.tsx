import { describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "./alert-dialog";

const renderAlertDialog = (onAction = vi.fn(), onOpenChange = vi.fn()) => {
  render(
    <AlertDialog onOpenChange={onOpenChange}>
      <AlertDialogTrigger>Open confirm</AlertDialogTrigger>
      <AlertDialogContent className="alert-custom">
        <AlertDialogHeader className="header-custom">
          <AlertDialogTitle>Delete record?</AlertDialogTitle>
          <AlertDialogDescription>This action cannot be undone.</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter className="footer-custom">
          <AlertDialogCancel className="cancel-custom">Cancel</AlertDialogCancel>
          <AlertDialogAction className="action-custom" onClick={onAction}>
            Confirm
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
  return { onAction, onOpenChange };
};

describe("AlertDialog", () => {
  it("is closed by default and opens via trigger with accessible labelling", async () => {
    const user = userEvent.setup();
    const { onOpenChange } = renderAlertDialog();

    expect(screen.queryByRole("alertdialog")).toBeNull();

    const trigger = screen.getByRole("button", { name: "Open confirm" });
    expect(trigger).toHaveAttribute("data-slot", "alert-dialog-trigger");
    await user.click(trigger);

    const dialog = await screen.findByRole("alertdialog");
    expect(dialog).toHaveAttribute("data-slot", "alert-dialog-content");
    expect(dialog).toHaveClass("alert-custom");
    expect(dialog).toHaveAccessibleName("Delete record?");
    expect(dialog).toHaveAccessibleDescription("This action cannot be undone.");
    expect(onOpenChange).toHaveBeenCalledWith(true);
    expect(screen.getByText("Delete record?")).toHaveAttribute("data-slot", "alert-dialog-title");
    expect(screen.getByText("This action cannot be undone.")).toHaveAttribute("data-slot", "alert-dialog-description");
    expect(document.querySelector('[data-slot="alert-dialog-header"]')).toHaveClass("header-custom");
    expect(document.querySelector('[data-slot="alert-dialog-footer"]')).toHaveClass("footer-custom");
    expect(document.querySelector('[data-slot="alert-dialog-overlay"]')).not.toBeNull();
  });

  it("closes without firing action when cancelled", async () => {
    const user = userEvent.setup();
    const { onAction, onOpenChange } = renderAlertDialog();

    await user.click(screen.getByRole("button", { name: "Open confirm" }));
    const cancel = await screen.findByRole("button", { name: "Cancel" });
    expect(cancel).toHaveClass("cancel-custom");
    expect(screen.getByRole("button", { name: "Confirm" })).toHaveClass("action-custom");

    await user.click(cancel);

    await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
    expect(onAction).not.toHaveBeenCalled();
    expect(onOpenChange).toHaveBeenLastCalledWith(false);
  });

  it("fires onClick and closes when action is confirmed", async () => {
    const user = userEvent.setup();
    const { onAction } = renderAlertDialog();

    await user.click(screen.getByRole("button", { name: "Open confirm" }));
    await user.click(await screen.findByRole("button", { name: "Confirm" }));

    expect(onAction).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
  });
});
