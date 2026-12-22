import { describe, expect, it } from "vitest";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import type { ICategory, ICategoryGroup } from "@/interfaces";
import { json, type ApiReply, type ApiRoute } from "@/test/api";
import { createNotificationRecorder } from "@/test/notifications";
import { renderWithProviders } from "@/test/render";
import { CategoriesPanel } from "./index";

const groups: ICategoryGroup[] = [
  { id: 1, version: 1, name: "Essentials", color: "#6B7280", position: 0, isSystem: false, userId: 1 },
];

const categories: ICategory[] = [
  { id: 1, version: 1, name: "Food", color: "#ef4444", isSystem: false, userId: 1, groupId: 1 },
  { id: 2, version: 1, name: "Salary", color: "#22c55e", isSystem: false, userId: 1, groupId: null },
];

interface RecordedRequest {
  method: string;
  path: string;
  search: string;
  body: unknown;
}

const recorded = (routes: ApiRoute[], requests: RecordedRequest[]): ApiRoute[] =>
  routes.map((route) => ({
    ...route,
    reply: async (context) => {
      requests.push({
        method: context.method,
        path: context.url.pathname,
        search: context.url.search,
        body: context.body,
      });
      return typeof route.reply === "function" ? route.reply(context) : route.reply;
    },
  }));

const renderCategories = ({
  overrides = [],
  categoriesReply = json(categories),
  groupsReply = json(groups),
}: {
  overrides?: ApiRoute[];
  categoriesReply?: ApiReply | ApiRoute["reply"];
  groupsReply?: ApiReply | ApiRoute["reply"];
} = {}) => {
  const requests: RecordedRequest[] = [];
  const defaultRoutes: ApiRoute[] = [
    { method: "GET", path: "/api/panel/categories", reply: categoriesReply },
    { method: "GET", path: "/api/panel/category-groups", reply: groupsReply },
    { method: "GET", path: /^\/api\/panel\/categories\/usage\/\d+$/, reply: json({ categoryId: 1, itemCount: 0 }) },
    { method: "POST", path: "/api/panel/categories", reply: json({ ...categories[0], id: 3 }) },
    { method: "PATCH", path: /^\/api\/panel\/categories\/\d+$/, reply: json({}) },
    { method: "DELETE", path: /^\/api\/panel\/categories\/\d+$/, reply: json({}) },
    { method: "POST", path: "/api/panel/category-groups", reply: json({ ...groups[0], id: 2 }) },
    { method: "PATCH", path: /^\/api\/panel\/category-groups\/\d+$/, reply: json({}) },
    { method: "DELETE", path: /^\/api\/panel\/category-groups\/\d+$/, reply: json({}) },
  ];
  const { provider, notifications } = createNotificationRecorder();
  const result = renderWithProviders(<CategoriesPanel />, {
    api: recorded([...overrides, ...defaultRoutes], requests),
    notificationProvider: provider,
  });
  return { ...result, requests, notifications };
};

const tableRowFor = (tableIndex: number, name: string) => {
  const table = document.querySelectorAll('[data-cy="categories-panel"] table')[tableIndex];
  const row = Array.from(table?.querySelectorAll("tbody tr") ?? []).find((candidate) =>
    candidate.textContent?.includes(name)
  );
  if (!row) throw new Error(`No row found for ${name} in table ${tableIndex}`);
  return row as HTMLElement;
};

const categoryRow = (name: string) => tableRowFor(0, name);
const groupRow = (name: string) => tableRowFor(1, name);

const requestsFor = (requests: RecordedRequest[], path: string, method?: string) =>
  requests.filter((request) => request.path === path && (!method || request.method === method));

describe("CategoriesPanel", () => {
  it("shows loading states and renders categories and groups with their mappings", async () => {
    let resolveCategories!: (reply: ApiReply) => void;
    let resolveGroups!: (reply: ApiReply) => void;
    const pendingCategories = new Promise<ApiReply>((resolve) => {
      resolveCategories = resolve;
    });
    const pendingGroups = new Promise<ApiReply>((resolve) => {
      resolveGroups = resolve;
    });

    renderCategories({
      categoriesReply: () => pendingCategories,
      groupsReply: () => pendingGroups,
    });

    expect(screen.getAllByText("Loading...")).toHaveLength(2);

    resolveCategories(json(categories));
    resolveGroups(json(groups));

    await waitFor(() => expect(screen.queryByText("Loading...")).not.toBeInTheDocument());
    expect(screen.getAllByRole("table")).toHaveLength(2);

    const foodRow = within(categoryRow("Food"));
    expect(foodRow.getByTestId("category-badge")).toHaveTextContent("Food");
    expect(foodRow.getByText("Essentials")).toBeInTheDocument();

    const salaryRow = within(categoryRow("Salary"));
    expect(salaryRow.getByTestId("category-badge")).toHaveTextContent("Salary");
    expect(salaryRow.getByText("-")).toBeInTheDocument();

    const essentialsRow = within(groupRow("Essentials"));
    expect(essentialsRow.getByTestId("category-badge")).toHaveTextContent("Essentials");
    expect(essentialsRow.getByText("0")).toBeInTheDocument();
  });

  it("validates and creates a category with color and group selection", async () => {
    const user = userEvent.setup();
    const { requests, notifications } = renderCategories();
    await screen.findAllByRole("table");

    await user.click(screen.getByRole("button", { name: "New Category" }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText("New Category")).toBeInTheDocument();

    await user.click(within(dialog).getByRole("button", { name: "Save" }));
    expect(await screen.findByText("Please input a name!")).toBeInTheDocument();
    expect(requestsFor(requests, "/api/panel/categories", "POST")).toHaveLength(0);

    await user.type(within(dialog).getByLabelText("Name"), "Travel");
    fireEvent.change(within(dialog).getByLabelText("Color"), { target: { value: "#123456" } });
    await user.click(within(dialog).getByRole("combobox", { name: "Group" }));
    await user.click(await screen.findByRole("option", { name: "Essentials" }));
    await user.click(within(dialog).getByRole("button", { name: "Save" }));

    await waitFor(() => expect(requestsFor(requests, "/api/panel/categories", "POST")).toHaveLength(1));
    expect(requestsFor(requests, "/api/panel/categories", "POST")[0]?.body).toEqual({
      name: "Travel",
      color: "#123456",
      groupId: 1,
    });
    await waitFor(() =>
      expect(notifications).toContainEqual(
        expect.objectContaining({ type: "success", description: "Category created." })
      )
    );
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("edits a category and clears its group", async () => {
    const user = userEvent.setup();
    const { requests, notifications } = renderCategories();
    await screen.findAllByRole("table");

    await user.click(categoryRow("Food").querySelector('[data-cy="edit-category"]') as HTMLElement);
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText("Edit")).toBeInTheDocument();

    const nameInput = within(dialog).getByLabelText("Name");
    expect(nameInput).toHaveValue("Food");
    expect(within(dialog).getByLabelText("Color")).toHaveValue("#ef4444");
    expect(within(dialog).getByRole("combobox", { name: "Group" })).toHaveTextContent("Essentials");

    await user.clear(nameInput);
    await user.type(nameInput, "Dining");
    fireEvent.change(within(dialog).getByLabelText("Color"), { target: { value: "#000000" } });
    await user.click(within(dialog).getByRole("combobox", { name: "Group" }));
    await user.click(await screen.findByRole("option", { name: "—" }));
    await user.click(within(dialog).getByRole("button", { name: "Save" }));

    await waitFor(() => expect(requestsFor(requests, "/api/panel/categories/1", "PATCH")).toHaveLength(1));
    expect(requestsFor(requests, "/api/panel/categories/1", "PATCH")[0]?.body).toEqual({
      name: "Dining",
      color: "#000000",
      groupId: null,
    });
    await waitFor(() =>
      expect(notifications).toContainEqual(
        expect.objectContaining({ type: "success", description: "Category updated." })
      )
    );
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("creates a category group after validating its name", async () => {
    const user = userEvent.setup();
    const { requests, notifications } = renderCategories();
    await screen.findAllByRole("table");

    await user.click(screen.getByRole("button", { name: "New Group" }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText("New Group")).toBeInTheDocument();

    await user.click(within(dialog).getByRole("button", { name: "Save" }));
    expect(await screen.findByText("Please input a name!")).toBeInTheDocument();
    expect(requestsFor(requests, "/api/panel/category-groups", "POST")).toHaveLength(0);

    await user.type(within(dialog).getByLabelText("Name"), "Bills");
    const position = within(dialog).getByLabelText("Position");
    await user.clear(position);
    await user.type(position, "3");
    await user.click(within(dialog).getByRole("button", { name: "Save" }));

    await waitFor(() => expect(requestsFor(requests, "/api/panel/category-groups", "POST")).toHaveLength(1));
    expect(requestsFor(requests, "/api/panel/category-groups", "POST")[0]?.body).toEqual({
      name: "Bills",
      color: "#6B7280",
      position: 3,
    });
    await waitFor(() =>
      expect(notifications).toContainEqual(
        expect.objectContaining({ type: "success", description: "Group created." })
      )
    );
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("edits an existing category group", async () => {
    const user = userEvent.setup();
    const { requests, notifications } = renderCategories();
    await screen.findAllByRole("table");

    await user.click(groupRow("Essentials").querySelector('[data-cy="edit-category-group"]') as HTMLElement);
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText("Edit group")).toBeInTheDocument();

    const nameInput = within(dialog).getByLabelText("Name");
    expect(nameInput).toHaveValue("Essentials");
    expect(within(dialog).getByLabelText("Color")).toHaveValue("#6b7280");
    expect(within(dialog).getByLabelText("Position")).toHaveValue(0);

    await user.clear(nameInput);
    await user.type(nameInput, "Housing");
    const position = within(dialog).getByLabelText("Position");
    await user.clear(position);
    await user.type(position, "2");
    await user.click(within(dialog).getByRole("button", { name: "Save" }));

    await waitFor(() => expect(requestsFor(requests, "/api/panel/category-groups/1", "PATCH")).toHaveLength(1));
    expect(requestsFor(requests, "/api/panel/category-groups/1", "PATCH")[0]?.body).toEqual({
      name: "Housing",
      color: "#6B7280",
      position: 2,
    });
    await waitFor(() =>
      expect(notifications).toContainEqual(
        expect.objectContaining({ type: "success", description: "Group updated." })
      )
    );
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("deletes an unused category directly after confirmation", async () => {
    const user = userEvent.setup();
    const { requests, notifications } = renderCategories({
      overrides: [
        { method: "GET", path: "/api/panel/categories/usage/1", reply: json({ categoryId: 1, itemCount: 0 }) },
      ],
    });
    await screen.findAllByRole("table");

    await user.click(categoryRow("Food").querySelector('[data-cy="remove-category"]') as HTMLElement);
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText("Remove category")).toBeInTheDocument();
    expect(await within(dialog).findByText("Sure to remove?")).toBeInTheDocument();

    await user.click(within(dialog).getByRole("button", { name: "Delete" }));

    await waitFor(() => expect(requestsFor(requests, "/api/panel/categories/1", "DELETE")).toHaveLength(1));
    expect(requestsFor(requests, "/api/panel/categories/1", "DELETE")[0]?.search).toBe("");
    await waitFor(() =>
      expect(notifications).toContainEqual(
        expect.objectContaining({ type: "success", description: "Category removed." })
      )
    );
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("transfers items to another category before deleting a used category", async () => {
    const user = userEvent.setup();
    const { requests, notifications } = renderCategories({
      overrides: [
        { method: "GET", path: "/api/panel/categories/usage/1", reply: json({ categoryId: 1, itemCount: 2 }) },
      ],
    });
    await screen.findAllByRole("table");

    await user.click(categoryRow("Food").querySelector('[data-cy="remove-category"]') as HTMLElement);
    const dialog = await screen.findByRole("dialog");
    expect(await within(dialog).findByText("2 items use this category. Move them to:")).toBeInTheDocument();

    const deleteButton = within(dialog).getByRole("button", { name: "Delete" });
    expect(deleteButton).toBeDisabled();

    await user.click(within(dialog).getByRole("combobox"));
    await user.click(await screen.findByRole("option", { name: "Salary" }));
    expect(deleteButton).toBeEnabled();

    await user.click(deleteButton);

    await waitFor(() => expect(requestsFor(requests, "/api/panel/categories/1", "DELETE")).toHaveLength(1));
    expect(requestsFor(requests, "/api/panel/categories/1", "DELETE")[0]?.search).toBe("?transferTo=2");
    await waitFor(() =>
      expect(notifications).toContainEqual(
        expect.objectContaining({ type: "success", description: "Category removed." })
      )
    );
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("cancels and confirms category group deletion", async () => {
    const user = userEvent.setup();
    const { requests, notifications } = renderCategories();
    await screen.findAllByRole("table");

    await user.click(groupRow("Essentials").querySelector('[data-cy="remove-category-group"]') as HTMLElement);
    let alert = await screen.findByRole("alertdialog");
    expect(
      within(alert).getByText("Sure to remove? Its categories will become ungrouped.")
    ).toBeInTheDocument();

    await user.click(within(alert).getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
    expect(requestsFor(requests, "/api/panel/category-groups/1", "DELETE")).toHaveLength(0);

    await user.click(groupRow("Essentials").querySelector('[data-cy="remove-category-group"]') as HTMLElement);
    alert = await screen.findByRole("alertdialog");
    await user.click(within(alert).getByRole("button", { name: "Delete" }));

    await waitFor(() => expect(requestsFor(requests, "/api/panel/category-groups/1", "DELETE")).toHaveLength(1));
    await waitFor(() =>
      expect(notifications).toContainEqual(
        expect.objectContaining({ type: "success", description: "Group removed." })
      )
    );
    await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
  });

  it("keeps the category dialog open and reports save failures", async () => {
    const user = userEvent.setup();
    const { notifications } = renderCategories({
      overrides: [{ method: "POST", path: "/api/panel/categories", reply: json({}, 500) }],
    });
    await screen.findAllByRole("table");

    await user.click(screen.getByRole("button", { name: "New Category" }));
    const dialog = await screen.findByRole("dialog");
    await user.type(within(dialog).getByLabelText("Name"), "Broken");
    await user.click(within(dialog).getByRole("button", { name: "Save" }));

    await waitFor(() =>
      expect(notifications).toContainEqual(
        expect.objectContaining({ type: "error", description: "Could not create category." })
      )
    );
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(within(dialog).getByLabelText("Name")).toHaveValue("Broken");
  });
});
