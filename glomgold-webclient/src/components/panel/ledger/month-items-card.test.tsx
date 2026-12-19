import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import type { ICategory, ICategoryGroup } from "@/interfaces";
import { json, type ApiRoute } from "@/test/api";
import { createNotificationRecorder } from "@/test/notifications";
import { renderWithProviders } from "@/test/render";
import { MonthItemsCard } from "./MonthItemsCard";
import type { PanelItem } from "./types";

const categories: ICategory[] = [
  { id: 10, version: 1, name: "Food", color: "#ef4444", isSystem: false, userId: 1, groupId: 1 },
  { id: 20, version: 1, name: "Salary", color: "#22c55e", isSystem: false, userId: 1, groupId: 1 },
];

const categoryGroups: ICategoryGroup[] = [
  { id: 1, version: 1, name: "Essentials", color: "#6B7280", position: 0, isSystem: false, userId: 1 },
];

const tableData: PanelItem[] = [
  { key: 101, description: "Lunch", itemType: "EXPENSE", value: 12.5, categoryId: 10 },
  { key: 102, description: "Salary", itemType: "INCOME", value: 2500, categoryId: 20 },
  { key: 103, description: "Coffee", itemType: "EXPENSE", value: 4.25, categoryId: null },
];

const categoryRoutes: ApiRoute[] = [
  { method: "GET", path: "/api/panel/categories", reply: json(categories) },
  { method: "GET", path: "/api/panel/category-groups", reply: json(categoryGroups) },
];

interface RecordedRequest {
  method: string;
  url: URL;
  body: unknown;
}

const CardHarness = ({
  initialSearch,
  accountId,
  items,
  trackSearch,
  onSearchChange,
}: {
  initialSearch: string;
  accountId?: number;
  items: PanelItem[];
  trackSearch: boolean;
  onSearchChange: (value: string) => void;
}) => {
  const [search, setSearch] = useState(initialSearch);
  const effectiveSearch = trackSearch ? search : initialSearch;
  return (
    <MonthItemsCard
      formattedPeriod="2024-03"
      accountId={accountId}
      tableData={items}
      locale="en-US"
      currency="USD"
      symbol="$"
      initialSearch={effectiveSearch}
      onSearchChange={
        trackSearch
          ? (value) => {
              setSearch(value);
              onSearchChange(value);
            }
          : onSearchChange
      }
    />
  );
};

const renderCard = ({
  routes = [],
  initialSearch = "",
  accountId = 1,
  items = tableData,
  trackSearch = false,
}: {
  routes?: ApiRoute[];
  initialSearch?: string;
  accountId?: number | null;
  items?: PanelItem[];
  trackSearch?: boolean;
} = {}) => {
  const requests: RecordedRequest[] = [];
  const record = (route: ApiRoute): ApiRoute => ({
    ...route,
    reply: async (context) => {
      requests.push({ method: context.method, url: context.url, body: context.body });
      return typeof route.reply === "function" ? route.reply(context) : route.reply;
    },
  });
  const api = [...categoryRoutes, ...routes].map(record);
  const { provider, notifications } = createNotificationRecorder();
  const onSearchChange = vi.fn();

  const result = renderWithProviders(
    <CardHarness
      initialSearch={initialSearch}
      accountId={accountId ?? undefined}
      items={items}
      trackSearch={trackSearch}
      onSearchChange={onSearchChange}
    />,
    { api, notificationProvider: provider }
  );
  return { ...result, requests, notifications, onSearchChange };
};

const rowOrder = (container: HTMLElement) =>
  Array.from(container.querySelectorAll<HTMLElement>("[data-item-key]")).map((row) =>
    Number(row.getAttribute("data-item-key"))
  );

const rowByKey = (container: HTMLElement, key: number) =>
  container.querySelector<HTMLElement>(`[data-item-key="${key}"]`) as HTMLElement;

describe("MonthItemsCard", () => {
  it("renders items with formatted signed values, icons and category badges", async () => {
    const { container } = renderCard();
    await screen.findByText("Food");

    expect(screen.getByText("Insert New Transaction")).toBeInTheDocument();
    expect(rowOrder(container)).toEqual([103, 101, 102]);

    const lunch = within(rowByKey(container, 101));
    expect(lunch.getByText("Lunch")).toBeInTheDocument();
    expect(lunch.getByText("-$12.50")).toBeInTheDocument();
    expect(lunch.getByText("-$12.50")).toHaveClass("text-red-600");
    expect(lunch.getByText("Food")).toBeInTheDocument();
    expect(lunch.getByTitle("Expense")).toBeInTheDocument();

    const salary = within(rowByKey(container, 102));
    expect(salary.getByText("+$2,500.00")).toBeInTheDocument();
    expect(salary.getByText("+$2,500.00")).toHaveClass("text-green-600");
    expect(salary.getByTestId("category-badge")).toHaveTextContent("Salary");
    expect(salary.getByTitle("Income")).toBeInTheDocument();

    const coffee = within(rowByKey(container, 103));
    expect(coffee.queryByTestId("category-badge")).not.toBeInTheDocument();

    expect(screen.getByTestId("add-item")).toBeEnabled();
    expect(screen.getByTestId("import-items")).toBeEnabled();
    expect(screen.getByTestId("replicate-month")).toBeDisabled();
    expect(screen.getByTestId("delete-selected")).toBeDisabled();
  });

  it("disables account-bound actions when there is no account", async () => {
    renderCard({ accountId: null });
    await screen.findByText("Food");

    expect(screen.getByTestId("add-item")).toBeDisabled();
    expect(screen.getByTestId("import-items")).toBeDisabled();
  });

  it("validates the add form, autocompletes descriptions and submits a normalized payload", async () => {
    const user = userEvent.setup();
    const { container, requests, notifications } = renderCard({
      routes: [
        {
          method: "GET",
          path: "/api/panel/item-complete",
          reply: json(["Lunch", "Laundry"]),
        },
        { method: "POST", path: "/api/panel/add-item", reply: json({}) },
      ],
    });
    await screen.findByText("Food");

    await user.click(screen.getByTestId("add-item"));
    expect(await screen.findByText("Please Input Description!")).toBeInTheDocument();
    expect(requests.filter((request) => request.url.pathname === "/api/panel/add-item")).toHaveLength(0);

    await user.type(screen.getByTestId("add-item-description"), "Rent");
    await user.type(screen.getByTestId("add-item-value"), "0");
    await user.click(screen.getByTestId("add-item"));
    expect(await screen.findByText("Value must be greater than zero!")).toBeInTheDocument();
    expect(requests.filter((request) => request.url.pathname === "/api/panel/add-item")).toHaveLength(0);

    await waitFor(() =>
      expect(
        requests.some(
          (request) =>
            request.url.pathname === "/api/panel/item-complete" &&
            request.url.searchParams.get("description") === "Rent"
        )
      ).toBe(true)
    );
    await waitFor(() => {
      const options = Array.from(
        container.querySelectorAll<HTMLOptionElement>("#panel-item-descriptions option")
      ).map((option) => option.value);
      expect(options).toEqual(["Lunch", "Laundry"]);
    });

    await user.clear(screen.getByTestId("add-item-value"));
    await user.type(screen.getByTestId("add-item-value"), "45.5");

    await user.click(screen.getByTestId("add-item-type"));
    await user.click(await screen.findByRole("option", { name: "Income" }));

    await user.click(screen.getByTestId("add-item-category"));
    await user.click(await screen.findByRole("option", { name: "Food" }));

    await user.click(screen.getByTestId("add-item"));

    await waitFor(() =>
      expect(
        requests.filter((request) => request.url.pathname === "/api/panel/add-item")
      ).toHaveLength(1)
    );
    const addRequest = requests.find((request) => request.url.pathname === "/api/panel/add-item");
    expect(addRequest?.body).toEqual({
      period: "2024-03",
      description: "Rent",
      value: 45.5,
      itemType: "INCOME",
      categoryId: 10,
      accountId: 1,
    });
    await waitFor(() =>
      expect(notifications).toContainEqual(
        expect.objectContaining({ type: "success", description: "Item saved." })
      )
    );

    expect(screen.getByTestId("add-item-description")).toHaveValue("");
    expect(screen.getByTestId("add-item-value")).toHaveValue(null);
    expect(screen.getByTestId("add-item-type")).toHaveTextContent("Income");
    expect(screen.getByTestId("add-item-category")).toHaveTextContent("No category");
    expect(screen.queryByText("Value must be greater than zero!")).not.toBeInTheDocument();
  });

  it("filters by search, category and value bounds, clears filters and handles empty results", async () => {
    const user = userEvent.setup();
    const { container, onSearchChange } = renderCard({ trackSearch: true });
    await screen.findByText("Food");

    const search = screen.getByRole("searchbox", { name: "Search description..." });
    await user.type(search, "lun");
    expect(search).toHaveValue("lun");
    expect(rowOrder(container)).toEqual([101]);
    expect(onSearchChange).toHaveBeenLastCalledWith("lun");

    await user.clear(search);
    await waitFor(() => expect(rowOrder(container)).toEqual([103, 101, 102]));
    expect(onSearchChange).toHaveBeenLastCalledWith("");

    const card = screen.getByTestId("month-items-card");
    await user.click(within(card).getByRole("combobox", { name: "Category" }));
    await user.click(await screen.findByRole("option", { name: "Food" }));
    expect(rowOrder(container)).toEqual([101]);

    await user.click(within(card).getByRole("button", { name: "Clear" }));
    expect(rowOrder(container)).toEqual([103, 101, 102]);

    const min = screen.getByLabelText("Min");
    const max = screen.getByLabelText("Max");

    await user.type(min, "5");
    expect(rowOrder(container)).toEqual([101, 102]);

    await user.type(max, "100");
    expect(rowOrder(container)).toEqual([101]);

    await user.clear(max);
    await user.type(max, "11");
    expect(await screen.findByText("No transactions match your current filters")).toBeInTheDocument();
    expect(rowOrder(container)).toEqual([]);

    await user.click(screen.getByRole("button", { name: "Clear" }));
    expect(rowOrder(container)).toEqual([103, 101, 102]);
    expect(min).toHaveValue(null);
    expect(max).toHaveValue(null);
    expect(screen.queryByRole("button", { name: "Clear" })).not.toBeInTheDocument();
  });

  it("sorts by description, value and type in both directions", async () => {
    const user = userEvent.setup();
    const { container } = renderCard();
    await screen.findByText("Food");

    const description = screen.getByRole("button", { name: "Description" });
    await user.click(description);
    expect(rowOrder(container)).toEqual([102, 101, 103]);
    await user.click(description);
    expect(rowOrder(container)).toEqual([103, 101, 102]);

    const value = screen.getByRole("button", { name: "Value" });
    await user.click(value);
    expect(rowOrder(container)).toEqual([103, 101, 102]);
    await user.click(value);
    expect(rowOrder(container)).toEqual([102, 101, 103]);

    const type = screen.getByRole("button", { name: "Type" });
    await user.click(type);
    const typeAscending = rowOrder(container);
    expect(typeAscending[2]).toBe(102);
  });

  it("selects rows, replicates the selection, toggles select-all and resets selection on filters", async () => {
    const user = userEvent.setup();
    const { container, requests, notifications } = renderCard({
      trackSearch: true,
      routes: [
        { method: "POST", path: "/api/panel/copy-items", reply: json([]) },
        { method: "DELETE", path: "/api/panel/remove-items/2024-03", reply: json([]) },
      ],
    });
    await screen.findByText("Food");

    const lunchRow = rowByKey(container, 101);
    await user.click(within(lunchRow).getByRole("checkbox"));
    expect(lunchRow).toHaveAttribute("data-state", "selected");
    expect(screen.getByText("1 selected")).toBeInTheDocument();
    expect(screen.getByTestId("replicate-month")).toBeEnabled();
    expect(screen.getByTestId("delete-selected")).toBeEnabled();

    await user.click(screen.getByTestId("replicate-month"));
    await waitFor(() =>
      expect(requests.filter((request) => request.url.pathname === "/api/panel/copy-items")).toHaveLength(1)
    );
    expect(
      requests.find((request) => request.url.pathname === "/api/panel/copy-items")?.body
    ).toEqual([
      {
        period: "2024-03",
        description: "Lunch",
        itemType: "EXPENSE",
        value: 12.5,
        accountId: 1,
        categoryId: 10,
      },
    ]);
    await waitFor(() =>
      expect(notifications).toContainEqual(
        expect.objectContaining({
          type: "success",
          description: "Items were successfully replicated to the next month",
        })
      )
    );

    // Changing a filter clears the current selection.
    await user.type(screen.getByRole("searchbox", { name: "Search description..." }), "Sal");
    await waitFor(() => expect(screen.queryByText("1 selected")).not.toBeInTheDocument());
    expect(screen.getByTestId("replicate-month")).toBeDisabled();
    await user.clear(screen.getByRole("searchbox", { name: "Search description..." }));
    await waitFor(() => expect(rowOrder(container)).toEqual([103, 101, 102]));

    const selectAll = screen.getByRole("checkbox", { name: "Select all visible transactions" });
    await user.click(selectAll);
    expect(screen.getByText("3 selected")).toBeInTheDocument();

    await user.click(selectAll);
    expect(screen.queryByText("3 selected")).not.toBeInTheDocument();
    expect(screen.getByTestId("delete-selected")).toBeDisabled();

    await user.click(selectAll);
    await user.click(screen.getByTestId("delete-selected"));
    const dialog = await screen.findByRole("alertdialog");
    expect(within(dialog).getByText("Sure to delete all selected?")).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: "Delete" }));

    await waitFor(() =>
      expect(
        requests.filter((request) => request.url.pathname === "/api/panel/remove-items/2024-03")
      ).toHaveLength(1)
    );
    const deleteSelected = requests.find(
      (request) => request.url.pathname === "/api/panel/remove-items/2024-03"
    );
    expect(deleteSelected?.method).toBe("DELETE");
    expect(deleteSelected?.url.searchParams.get("ids")).toBe("103,101,102");
    await waitFor(() =>
      expect(notifications).toContainEqual(
        expect.objectContaining({ type: "success", description: "Item removed." })
      )
    );
  });

  it("edits an item inline, validates and can cancel the edit", async () => {
    const user = userEvent.setup();
    const { container, requests, notifications } = renderCard({
      routes: [{ method: "PATCH", path: "/api/panel/edit-item/101", reply: json({}) }],
    });
    await screen.findByText("Food");

    await user.click(within(rowByKey(container, 101)).getByTestId("item-edit"));
    expect(screen.getByTestId("item-edit-description")).toHaveValue("Lunch");
    expect(screen.getByTestId("item-edit-value")).toHaveValue(12.5);
    expect(screen.getByTestId("item-edit-type")).toHaveTextContent("Expense");
    expect(within(rowByKey(container, 102)).getByTestId("item-edit")).toBeDisabled();

    await user.clear(screen.getByTestId("item-edit-description"));
    await user.click(screen.getByTestId("item-confirm"));
    expect(requests.filter((request) => request.url.pathname === "/api/panel/edit-item/101")).toHaveLength(0);
    expect(screen.getByTestId("item-edit-description")).toBeInTheDocument();

    await user.type(screen.getByTestId("item-edit-description"), "Discarded");
    await user.click(screen.getByTestId("item-cancel"));
    expect(screen.queryByTestId("item-edit-description")).not.toBeInTheDocument();
    expect(within(rowByKey(container, 101)).getByText("Lunch")).toBeInTheDocument();

    await user.click(within(rowByKey(container, 101)).getByTestId("item-edit"));
    await user.clear(screen.getByTestId("item-edit-description"));
    await user.type(screen.getByTestId("item-edit-description"), "Lunch out");
    await user.clear(screen.getByTestId("item-edit-value"));
    await user.type(screen.getByTestId("item-edit-value"), "20.5");

    await user.click(screen.getByTestId("item-edit-type"));
    await user.click(await screen.findByRole("option", { name: "Income" }));

    const editingRow = rowByKey(container, 101);
    const categorySelect = within(editingRow).getAllByRole("combobox")[1];
    await user.click(categorySelect);
    await user.click(await screen.findByRole("option", { name: "Salary" }));

    await user.click(screen.getByTestId("item-confirm"));

    await waitFor(() =>
      expect(
        requests.filter((request) => request.url.pathname === "/api/panel/edit-item/101")
      ).toHaveLength(1)
    );
    const editRequest = requests.find((request) => request.url.pathname === "/api/panel/edit-item/101");
    expect(editRequest?.body).toEqual({
      period: "2024-03",
      description: "Lunch out",
      value: 20.5,
      itemType: "INCOME",
      categoryId: 20,
    });
    await waitFor(() =>
      expect(notifications).toContainEqual(
        expect.objectContaining({ type: "success", description: "Item saved." })
      )
    );
    await waitFor(() => expect(screen.queryByTestId("item-edit-description")).not.toBeInTheDocument());
  });

  it("confirms and cancels single-item deletion", async () => {
    const user = userEvent.setup();
    const { container, requests, notifications } = renderCard({
      routes: [{ method: "DELETE", path: "/api/panel/remove-item/101", reply: json({}) }],
    });
    await screen.findByText("Food");

    await user.click(within(rowByKey(container, 101)).getByTestId("item-delete"));
    let dialog = await screen.findByRole("alertdialog");
    expect(within(dialog).getByText("Sure to delete?")).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(requests.filter((request) => request.url.pathname === "/api/panel/remove-item/101")).toHaveLength(0);

    await user.click(within(rowByKey(container, 101)).getByTestId("item-delete"));
    dialog = await screen.findByRole("alertdialog");
    await user.click(within(dialog).getByRole("button", { name: "Delete" }));

    await waitFor(() =>
      expect(
        requests.filter((request) => request.url.pathname === "/api/panel/remove-item/101")
      ).toHaveLength(1)
    );
    await waitFor(() =>
      expect(notifications).toContainEqual(
        expect.objectContaining({ type: "success", description: "Item removed." })
      )
    );
  });

  it("opens and closes the import modal", async () => {
    const user = userEvent.setup();
    renderCard();
    await screen.findByText("Food");

    expect(screen.queryByTestId("import-items-modal")).not.toBeInTheDocument();
    await user.click(screen.getByTestId("import-items"));
    expect(await screen.findByTestId("import-items-modal")).toBeInTheDocument();
    expect(screen.getByText("Import Items")).toBeInTheDocument();

    const modal = screen.getByTestId("import-items-modal");
    await user.click(within(modal).getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(screen.queryByTestId("import-items-modal")).not.toBeInTheDocument());
  });
});
