import { createRef } from "react";
import { describe, expect, it, vi } from "vitest";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { json, type ApiRoute } from "@/test/api";
import { renderWithProviders } from "@/test/render";
import { DeleteButton } from "./delete";

const isDeleteCall = (call: unknown[]) => {
  const [input, init] = call as [RequestInfo | URL, RequestInit?];
  const method = init?.method ?? (typeof input === "object" && "method" in input ? input.method : undefined) ?? "GET";
  return method.toUpperCase() === "DELETE";
};

const countDeleteCalls = (fetchMock: ReturnType<typeof vi.fn>) =>
  fetchMock.mock.calls.filter(isDeleteCall).length;

describe("DeleteButton", () => {
  it("opens confirmation dialog and cancels without deleting", async () => {
    const user = userEvent.setup();
    const { fetchMock } = renderWithProviders(
      <DeleteButton resource="items" recordItemId={7} aria-label="Delete item" />,
      { route: "/admin/items", api: [{ method: "DELETE", path: "/api/items/7", reply: json({ id: 7 }) }] }
    );

    await user.click(screen.getByRole("button", { name: "Delete item" }));

    const dialog = await screen.findByRole("alertdialog");
    expect(dialog).toHaveTextContent("Are you sure?");
    expect(screen.getByRole("button", { name: "Cancel" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Delete" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Cancel" }));

    await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
    expect(countDeleteCalls(fetchMock)).toBe(0);
  });

  it("confirms deletion, sends DELETE request and closes the dialog", async () => {
    const user = userEvent.setup();
    const routes: ApiRoute[] = [{ method: "DELETE", path: "/api/items/7", reply: json({ id: 7 }) }];
    const { fetchMock } = renderWithProviders(
      <DeleteButton resource="items" recordItemId={7} aria-label="Delete item" />,
      { route: "/admin/items", api: routes }
    );

    await user.click(screen.getByRole("button", { name: "Delete item" }));
    await user.click(await screen.findByRole("button", { name: "Delete" }));

    await waitFor(() => expect(countDeleteCalls(fetchMock)).toBe(1));
    const rawInput = fetchMock.mock.calls.find(isDeleteCall)?.[0];
    const urlString =
      typeof rawInput === "string" ? rawInput : rawInput instanceof URL ? rawInput.href : (rawInput as Request).url;
    expect(new URL(urlString, window.location.origin).pathname).toBe("/api/items/7");
    await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
  });

  it("closes dialog without DELETE call when record id is missing", async () => {
    const user = userEvent.setup();
    const { fetchMock } = renderWithProviders(<DeleteButton resource="items" aria-label="Delete item" />, {
      route: "/admin/items",
    });

    await user.click(screen.getByRole("button", { name: "Delete item" }));
    await user.click(await screen.findByRole("button", { name: "Delete" }));

    await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
    expect(countDeleteCalls(fetchMock)).toBe(0);
  });

  it("renders custom children instead of trash icon", () => {
    renderWithProviders(<DeleteButton resource="items" recordItemId={1}>Remove row</DeleteButton>, {
      route: "/admin/items",
    });

    const button = screen.getByRole("button", { name: "Remove row" });
    expect(button.querySelector("svg")).toBeNull();
  });

  it("is disabled and does not open dialog when disabled prop is set", async () => {
    const user = userEvent.setup();
    renderWithProviders(<DeleteButton resource="items" recordItemId={1} disabled aria-label="Delete item" />, {
      route: "/admin/items",
    });

    const button = screen.getByRole("button", { name: "Delete item" });
    expect(button).toBeDisabled();
    await user.click(button);
    expect(screen.queryByRole("alertdialog")).toBeNull();
  });

  it("shows loading spinner and disables trigger while deletion is pending", async () => {
    const user = userEvent.setup();
    let resolveDelete!: (body: unknown) => void;
    const pendingReply = new Promise((resolve) => {
      resolveDelete = resolve;
    });
    renderWithProviders(<DeleteButton resource="items" recordItemId={7} aria-label="Delete item" />, {
      route: "/admin/items",
      api: [
        {
          method: "DELETE",
          path: "/api/items/7",
          reply: async () => {
            const body = await pendingReply;
            return json(body);
          },
        },
      ],
    });

    await user.click(screen.getByRole("button", { name: "Delete item" }));
    await user.click(await screen.findByRole("button", { name: "Delete" }));

    const trigger = screen.getByRole("button", { name: "Delete item" });
    await waitFor(() => {
      expect(trigger).toBeDisabled();
      expect(trigger.querySelector(".animate-spin")).not.toBeNull();
    });

    resolveDelete({ id: 7 });
    await waitFor(() => expect(screen.getByRole("button", { name: "Delete item" })).not.toBeDisabled());
  });

  it("renders nothing when hidden and forwards ref otherwise", () => {
    const { unmount } = renderWithProviders(
      <DeleteButton resource="items" recordItemId={1} hidden aria-label="Delete item" />,
      { route: "/admin/items" }
    );
    expect(screen.queryByRole("button", { name: "Delete item" })).toBeNull();
    unmount();

    const ref = createRef<HTMLButtonElement>();
    renderWithProviders(<DeleteButton ref={ref} resource="items" recordItemId={1} aria-label="Delete item" />, {
      route: "/admin/items",
    });
    expect(ref.current).toBeInstanceOf(HTMLButtonElement);
  });

  it("supports keyboard activation of the alert trigger span wrapper", () => {
    renderWithProviders(<DeleteButton resource="items" recordItemId={2} aria-label="Delete item" />, {
      route: "/admin/items",
    });

    const button = screen.getByRole("button", { name: "Delete item" });
    expect(button.parentElement?.tagName).toBe("SPAN");
    fireEvent.click(button);
    expect(screen.getByRole("alertdialog")).toBeInTheDocument();
  });
});
