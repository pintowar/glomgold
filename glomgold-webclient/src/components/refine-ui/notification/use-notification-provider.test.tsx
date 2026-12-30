import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderHook, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { renderWithProviders } from "@/test/render";
import { useNotificationProvider } from "./use-notification-provider";

const mocks = vi.hoisted(() => ({
  toast: vi.fn(),
  success: vi.fn(),
  error: vi.fn(),
  dismiss: vi.fn(),
}));

vi.mock("sonner", () => {
  const toast = Object.assign(mocks.toast, {
    success: mocks.success,
    error: mocks.error,
    dismiss: mocks.dismiss,
  });
  return { toast };
});

describe("useNotificationProvider", () => {
  beforeEach(() => {
    mocks.toast.mockReset();
    mocks.success.mockReset();
    mocks.error.mockReset();
    mocks.dismiss.mockReset();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("opens success notifications with richColors and key", () => {
    const { result } = renderHook(() => useNotificationProvider());

    result.current.open({ type: "success", key: "s1", message: "Saved!", description: "All good" });

    expect(mocks.success).toHaveBeenCalledWith("Saved!", {
      id: "s1",
      description: "All good",
      richColors: true,
    });
    expect(mocks.toast).not.toHaveBeenCalled();
    expect(mocks.error).not.toHaveBeenCalled();
  });

  it("opens error notifications with richColors and key", () => {
    const { result } = renderHook(() => useNotificationProvider());

    result.current.open({ type: "error", key: "e1", message: "Failed", description: "Try again" });

    expect(mocks.error).toHaveBeenCalledWith("Failed", {
      id: "e1",
      description: "Try again",
      richColors: true,
    });
    expect(mocks.toast).not.toHaveBeenCalled();
    expect(mocks.success).not.toHaveBeenCalled();
  });

  it("opens progress notification rendering UndoableNotification and dismisses on undo", async () => {
    const user = userEvent.setup();
    const { result } = renderHook(() => useNotificationProvider());
    const cancelMutation = vi.fn();

    result.current.open({
      type: "progress",
      key: "p1",
      message: "Deleting",
      description: "Pending",
      undoableTimeout: 7,
      cancelMutation,
    });

    expect(mocks.toast).toHaveBeenCalledTimes(1);
    const [renderToast, options] = mocks.toast.mock.calls[0] as [
      () => React.ReactElement,
      { id: string | number; duration: number; unstyled: boolean },
    ];
    expect(options).toEqual({ id: "p1", duration: 7000, unstyled: true });

    renderWithProviders(renderToast());

    expect(screen.getByText("Deleting")).toBeInTheDocument();
    expect(screen.getByText("Pending")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Undo" }));
    expect(cancelMutation).toHaveBeenCalledTimes(1);
    expect(mocks.dismiss).toHaveBeenCalledWith("p1");
  });

  it("falls back to Date.now() id and default timeout for progress without key/timeout", () => {
    vi.spyOn(Date, "now").mockReturnValue(123456789);
    const { result } = renderHook(() => useNotificationProvider());

    result.current.open({ type: "progress", message: "Saving" });

    const [, options] = mocks.toast.mock.calls[0] as [unknown, { id: number; duration: number }];
    expect(options.id).toBe(123456789);
    expect(options.duration).toBe(5000);
  });

  it("ignores unknown notification types", () => {
    const { result } = renderHook(() => useNotificationProvider());

    result.current.open({ type: "info" as never, key: "i1", message: "Info" });

    expect(mocks.toast).not.toHaveBeenCalled();
    expect(mocks.success).not.toHaveBeenCalled();
    expect(mocks.error).not.toHaveBeenCalled();
  });

  it("dismisses toast by id on close", () => {
    const { result } = renderHook(() => useNotificationProvider());

    result.current.close?.("some-toast-id");

    expect(mocks.dismiss).toHaveBeenCalledWith("some-toast-id");
  });
});
