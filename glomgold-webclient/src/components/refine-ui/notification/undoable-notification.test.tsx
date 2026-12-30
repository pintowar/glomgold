import { afterEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { renderWithProviders } from "@/test/render";
import { UndoableNotification } from "./undoable-notification";

afterEach(() => {
  vi.useRealTimers();
});

describe("UndoableNotification", () => {
  it("renders message, description and undo button, and cancels on click", async () => {
    const user = userEvent.setup();
    const cancelMutation = vi.fn();
    const onClose = vi.fn();
    renderWithProviders(
      <UndoableNotification
        message="Deleting transaction"
        description="This can be undone"
        cancelMutation={cancelMutation}
        onClose={onClose}
      />
    );

    expect(screen.getByText("Deleting transaction")).toBeInTheDocument();
    expect(screen.getByText("This can be undone")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Undo" }));
    expect(cancelMutation).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("omits description and tolerates missing callbacks on undo", () => {
    renderWithProviders(<UndoableNotification message="Saved" />);

    expect(screen.getByText("Saved")).toBeInTheDocument();
    expect(screen.getByText("Saved").parentElement?.children).toHaveLength(1);

    const button = screen.getByRole("button", { name: "Undo" });
    expect(() => fireEvent.click(button)).not.toThrow();
  });

  it("calls onClose automatically after custom undoableTimeout seconds", () => {
    vi.useFakeTimers();
    const onClose = vi.fn();
    renderWithProviders(<UndoableNotification message="Undo me" undoableTimeout={2} onClose={onClose} />);

    act(() => {
      vi.advanceTimersByTime(1999);
    });
    expect(onClose).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("defaults undoableTimeout to 5 seconds", () => {
    vi.useFakeTimers();
    const onClose = vi.fn();
    renderWithProviders(<UndoableNotification message="Undo me" onClose={onClose} />);

    act(() => {
      vi.advanceTimersByTime(4999);
    });
    expect(onClose).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("clears pending timer on unmount without firing onClose", () => {
    vi.useFakeTimers();
    const onClose = vi.fn();
    const { unmount } = renderWithProviders(
      <UndoableNotification message="Undo me" undoableTimeout={1} onClose={onClose} />
    );

    unmount();
    act(() => {
      vi.advanceTimersByTime(5000);
    });

    expect(onClose).not.toHaveBeenCalled();
  });
});
