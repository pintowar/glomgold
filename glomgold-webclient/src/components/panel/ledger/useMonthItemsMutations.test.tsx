import { describe, expect, it, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient } from "@tanstack/react-query";

import { json, type ApiRoute } from "@/test/api";
import { createNotificationRecorder } from "@/test/notifications";
import { renderWithProviders } from "@/test/render";
import type { PanelItem } from "./types";
import { useMonthItemsMutations } from "./useMonthItemsMutations";

const selectedRows: PanelItem[] = [
  { key: 7, description: "Lunch", itemType: "EXPENSE", value: 12.5, categoryId: 10 },
  { key: 8, description: "Salary", itemType: "INCOME", value: 2500, categoryId: null },
];

const MutationHarness = ({
  onAddSuccess,
  onEditSettled,
}: {
  onAddSuccess?: () => void;
  onEditSettled?: () => void;
}) => {
  const { addItem, editItem, deleteItem, copyNextMonth, deleteSelected } = useMonthItemsMutations({
    formattedPeriod: "2024-03",
    accountId: 1,
    selectedRows,
    onAddSuccess,
    onEditSettled,
  });

  return (
    <div>
      <button
        type="button"
        onClick={() => addItem({ description: "Rent", value: 100, itemType: "EXPENSE", categoryId: 20 })}
      >
        add
      </button>
      <button
        type="button"
        onClick={() =>
          editItem(7, { description: "Lunch out", value: 20.5, itemType: "INCOME", categoryId: 10 })
        }
      >
        edit
      </button>
      <button type="button" onClick={() => deleteItem(selectedRows[0])}>
        delete
      </button>
      <button type="button" onClick={copyNextMonth}>
        copy
      </button>
      <button type="button" onClick={deleteSelected}>
        delete-selected
      </button>
    </div>
  );
};

interface RecordedRequest {
  method: string;
  url: URL;
  body: unknown;
}

const renderHarness = (
  routes: ApiRoute[],
  callbacks: { onAddSuccess?: () => void; onEditSettled?: () => void } = {}
) => {
  const requests: RecordedRequest[] = [];
  const api: ApiRoute[] = routes.map((route) => ({
    ...route,
    reply: async (context) => {
      requests.push({ method: context.method, url: context.url, body: context.body });
      return typeof route.reply === "function" ? route.reply(context) : route.reply;
    },
  }));
  const { provider, notifications } = createNotificationRecorder();
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");

  const result = renderWithProviders(<MutationHarness {...callbacks} />, {
    api,
    notificationProvider: provider,
    queryClient,
  });

  return { ...result, requests, notifications, invalidateSpy };
};

const notif = (message: string, description: string, type: "success" | "error") => ({ message, description, type });

describe("useMonthItemsMutations", () => {
  it("creates an item for the active period and account", async () => {
    const user = userEvent.setup();
    const onAddSuccess = vi.fn();
    const { requests, notifications, invalidateSpy } = renderHarness(
      [{ method: "POST", path: "/api/panel/add-item", reply: json({}) }],
      { onAddSuccess }
    );

    await user.click(screen.getByRole("button", { name: "add" }));

    await waitFor(() => expect(requests).toHaveLength(1));
    expect(requests[0].method).toBe("POST");
    expect(requests[0].url.pathname).toBe("/api/panel/add-item");
    expect(requests[0].body).toEqual({
      period: "2024-03",
      description: "Rent",
      value: 100,
      itemType: "EXPENSE",
      categoryId: 20,
      accountId: 1,
    });
    await waitFor(() =>
      expect(notifications).toContainEqual(notif("Successful Operation", "Item saved.", "success"))
    );
    await waitFor(() =>
      expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ["control-panel-key", "2024-03"] })
    );
    expect(onAddSuccess).toHaveBeenCalledTimes(1);
  });

  it("updates an item and always settles edit mode", async () => {
    const user = userEvent.setup();
    const onEditSettled = vi.fn();
    const { requests, notifications, invalidateSpy } = renderHarness(
      [{ method: "PATCH", path: "/api/panel/edit-item/7", reply: json({}) }],
      { onEditSettled }
    );

    await user.click(screen.getByRole("button", { name: "edit" }));

    await waitFor(() => expect(requests).toHaveLength(1));
    expect(requests[0].method).toBe("PATCH");
    expect(requests[0].url.pathname).toBe("/api/panel/edit-item/7");
    expect(requests[0].body).toEqual({
      period: "2024-03",
      description: "Lunch out",
      value: 20.5,
      itemType: "INCOME",
      categoryId: 10,
    });
    await waitFor(() =>
      expect(notifications).toContainEqual(notif("Successful Operation", "Item saved.", "success"))
    );
    await waitFor(() =>
      expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ["control-panel-key", "2024-03"] })
    );
    expect(onEditSettled).toHaveBeenCalledTimes(1);
  });

  it("removes a single item", async () => {
    const user = userEvent.setup();
    const { requests, notifications, invalidateSpy } = renderHarness([
      { method: "DELETE", path: "/api/panel/remove-item/7", reply: json({}) },
    ]);

    await user.click(screen.getByRole("button", { name: "delete" }));

    await waitFor(() => expect(requests).toHaveLength(1));
    expect(requests[0].method).toBe("DELETE");
    expect(requests[0].url.pathname).toBe("/api/panel/remove-item/7");
    await waitFor(() =>
      expect(notifications).toContainEqual(notif("Successful Operation", "Item removed.", "success"))
    );
    await waitFor(() =>
      expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ["control-panel-key", "2024-03"] })
    );
  });

  it("replicates the selected items to the next month", async () => {
    const user = userEvent.setup();
    const { requests, notifications, invalidateSpy } = renderHarness([
      { method: "POST", path: "/api/panel/copy-items", reply: json([]) },
    ]);

    await user.click(screen.getByRole("button", { name: "copy" }));

    await waitFor(() => expect(requests).toHaveLength(1));
    expect(requests[0].method).toBe("POST");
    expect(requests[0].url.pathname).toBe("/api/panel/copy-items");
    expect(requests[0].body).toEqual([
      {
        period: "2024-03",
        description: "Lunch",
        itemType: "EXPENSE",
        value: 12.5,
        accountId: 1,
        categoryId: 10,
      },
      {
        period: "2024-03",
        description: "Salary",
        itemType: "INCOME",
        value: 2500,
        accountId: 1,
        categoryId: null,
      },
    ]);
    await waitFor(() =>
      expect(notifications).toContainEqual(
        notif("Successful Operation", "Items were successfully replicated to the next month", "success")
      )
    );
    expect(invalidateSpy).not.toHaveBeenCalled();
  });

  it("deletes the selected items in the active period", async () => {
    const user = userEvent.setup();
    const { requests, notifications, invalidateSpy } = renderHarness([
      { method: "DELETE", path: "/api/panel/remove-items/2024-03", reply: json([]) },
    ]);

    await user.click(screen.getByRole("button", { name: "delete-selected" }));

    await waitFor(() => expect(requests).toHaveLength(1));
    expect(requests[0].method).toBe("DELETE");
    expect(requests[0].url.pathname).toBe("/api/panel/remove-items/2024-03");
    expect(requests[0].url.searchParams.get("ids")).toBe("7,8");
    await waitFor(() =>
      expect(notifications).toContainEqual(notif("Successful Operation", "Item removed.", "success"))
    );
    await waitFor(() =>
      expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ["control-panel-key", "2024-03"] })
    );
  });

  it("reports mutation errors through notifications", async () => {
    const user = userEvent.setup();
    const onAddSuccess = vi.fn();
    const onEditSettled = vi.fn();
    const { notifications } = renderHarness(
      [
        { method: "POST", path: "/api/panel/add-item", reply: json({ error: "bad" }, 500) },
        { method: "PATCH", path: "/api/panel/edit-item/7", reply: json({ error: "bad" }, 500) },
        { method: "DELETE", path: "/api/panel/remove-item/7", reply: json({ error: "bad" }, 500) },
        { method: "POST", path: "/api/panel/copy-items", reply: json({ error: "bad" }, 500) },
        { method: "DELETE", path: "/api/panel/remove-items/2024-03", reply: json({ error: "bad" }, 500) },
      ],
      { onAddSuccess, onEditSettled }
    );

    await user.click(screen.getByRole("button", { name: "add" }));
    await waitFor(() =>
      expect(notifications).toContainEqual(notif("Operation Error", "Could not save item.", "error"))
    );
    await user.click(screen.getByRole("button", { name: "edit" }));
    await waitFor(() => expect(onEditSettled).toHaveBeenCalledTimes(1));
    await user.click(screen.getByRole("button", { name: "delete" }));
    await user.click(screen.getByRole("button", { name: "copy" }));
    await waitFor(() =>
      expect(notifications).toContainEqual(
        notif("Operation Error", "Could not replicate items.", "error")
      )
    );
    await user.click(screen.getByRole("button", { name: "delete-selected" }));
    await waitFor(() =>
      expect(notifications.filter((n) => n.description === "Could not remove item.")).toHaveLength(2)
    );
    expect(onAddSuccess).not.toHaveBeenCalled();
  });
});
