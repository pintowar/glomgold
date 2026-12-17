import { describe, expect, it } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { json, type ApiRoute } from "@/test/api";
import { renderWithProviders } from "@/test/render";
import type { IAccount, ICategory, ICategoryGroup, IItem, IUser } from "@/interfaces";
import { AccountCreate } from "./accounts/create";
import { AccountEdit } from "./accounts/edit";
import { AccountList } from "./accounts/list";
import { CategoryGroupCreate } from "./category-groups/create";
import { CategoryGroupEdit } from "./category-groups/edit";
import { CategoryGroupList } from "./category-groups/list";
import { CategoryCreate } from "./categories/create";
import { CategoryEdit } from "./categories/edit";
import { CategoryList } from "./categories/list";
import { ItemCreate } from "./items/create";
import { ItemEdit } from "./items/edit";
import { ItemList } from "./items/list";
import { UserCreate } from "./users/create";
import { UserEdit } from "./users/edit";
import { UserList } from "./users/list";

const user: IUser = {
  id: 1,
  version: 1,
  username: "donald",
  email: "donald@example.com",
  name: "Donald",
  locale: "en_US",
  timezone: "UTC",
  enabled: true,
  admin: false,
};

const account: IAccount = {
  id: 1,
  version: 1,
  name: "Checking",
  currency: "USD",
  type: "CHECKING",
  userId: 1,
};

const categoryGroup: ICategoryGroup = {
  id: 1,
  version: 1,
  name: "Essentials",
  color: "#6B7280",
  position: 0,
  isSystem: false,
  userId: 1,
};

const category: ICategory = {
  id: 1,
  version: 1,
  name: "Food",
  color: "#f00",
  isSystem: false,
  userId: 1,
  groupId: 1,
};

const item: IItem = {
  id: 1,
  version: 1,
  description: "Lunch",
  value: 12.5,
  itemType: "EXPENSE",
  origin: "MANUAL",
  currency: "USD",
  year: 2024,
  month: 1,
  userId: 1,
  accountId: 1,
  categoryId: 1,
};

const adminApi = (overrides: ApiRoute[] = []): ApiRoute[] => [
  ...overrides,
  { method: "GET", path: "/api/users", reply: json([user]) },
  { method: "GET", path: "/api/accounts", reply: json([account]) },
  { method: "GET", path: "/api/categories", reply: json([category]) },
  { method: "GET", path: "/api/category-groups", reply: json([categoryGroup]) },
  { method: "GET", path: "/api/items", reply: json([item]) },
  { method: "GET", path: "/api/users/locales", reply: json(["en_US", "pt_BR"]) },
  { method: "GET", path: "/api/users/timezones", reply: json(["UTC", "America/Sao_Paulo"]) },
  { method: "GET", path: "/api/users/1", reply: json(user) },
  { method: "GET", path: "/api/accounts/1", reply: json(account) },
  { method: "GET", path: "/api/categories/1", reply: json(category) },
  { method: "GET", path: "/api/category-groups/1", reply: json(categoryGroup) },
  { method: "GET", path: "/api/items/1", reply: json(item) },
];

describe("admin list pages", () => {
  it("renders accounts with filter form and rows", async () => {
    renderWithProviders(<AccountList />, { api: adminApi(), route: "/admin/accounts" });

    expect(screen.getByRole("heading", { name: "Accounts" })).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "User" })).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "Type" })).toBeInTheDocument();
    expect(screen.getByLabelText("Currency")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Filter" })).toBeInTheDocument();

    const table = await screen.findByRole("table");
    await waitFor(() => expect(within(table).getByText("Donald")).toBeInTheDocument());
    expect(within(table).getByText("USD")).toBeInTheDocument();
  });

  it("filters accounts when the filter form is submitted", async () => {
    const userEventSetup = userEvent.setup();
    const routes = adminApi();
    const { fetchMock } = renderWithProviders(<AccountList />, {
      api: routes,
      route: "/admin/accounts",
    });

    await screen.findByRole("table");
    await userEventSetup.click(screen.getByRole("combobox", { name: "Type" }));
    await userEventSetup.click(await screen.findByRole("option", { name: "Credit Card" }));
    await userEventSetup.click(screen.getByRole("button", { name: "Filter" }));

    await waitFor(() => {
      const listCalls = fetchMock.mock.calls
        .map(([input]) => String(input instanceof Request ? input.url : input))
        .filter((url) => url.includes("/api/accounts?"));
      expect(listCalls.some((url) => url.includes("CREDIT_CARD"))).toBe(true);
    });
  });

  it("renders categories with filter form and rows", async () => {
    renderWithProviders(<CategoryList />, { api: adminApi(), route: "/admin/categories" });

    expect(screen.getByRole("heading", { name: "Categories" })).toBeInTheDocument();
    expect(screen.getByLabelText("Name")).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "Group" })).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "User" })).toBeInTheDocument();

    const table = await screen.findByRole("table");
    await waitFor(() => expect(within(table).getByText("Food")).toBeInTheDocument());
    expect(within(table).getByText("Essentials")).toBeInTheDocument();
    expect(within(table).getByText("Donald")).toBeInTheDocument();
  });

  it("renders category groups with filter form and rows", async () => {
    renderWithProviders(<CategoryGroupList />, {
      api: adminApi(),
      route: "/admin/category-groups",
    });

    expect(screen.getByRole("heading", { name: "Category Groups" })).toBeInTheDocument();
    expect(screen.getByLabelText("Name")).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "User" })).toBeInTheDocument();

    const table = await screen.findByRole("table");
    await waitFor(() => expect(within(table).getByText("Essentials")).toBeInTheDocument());
    expect(within(table).getByText("0")).toBeInTheDocument();
  });

  it("renders items with filter form, import button and rows", async () => {
    renderWithProviders(<ItemList />, { api: adminApi(), route: "/admin/items" });

    expect(screen.getByRole("heading", { name: "Items" })).toBeInTheDocument();
    expect(screen.getByLabelText("Description")).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "User" })).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "Account" })).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "Origin" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Import" })).toBeInTheDocument();

    const table = await screen.findByRole("table");
    await waitFor(() => expect(within(table).getByText("Lunch")).toBeInTheDocument());
    expect(within(table).getByText("Food")).toBeInTheDocument();
    expect(within(table).getByText("Checking")).toBeInTheDocument();
  });

  it("renders users with rows", async () => {
    renderWithProviders(<UserList />, { api: adminApi(), route: "/admin/users" });

    expect(screen.getByRole("heading", { name: "Users" })).toBeInTheDocument();

    const table = await screen.findByRole("table");
    await waitFor(() => expect(within(table).getByText("Donald")).toBeInTheDocument());
    expect(within(table).getByText("donald")).toBeInTheDocument();
    expect(within(table).getByText("donald@example.com")).toBeInTheDocument();
  });
});

describe("admin create pages", () => {
  it("renders the account create form and submits", async () => {
    const userEventSetup = userEvent.setup();
    const { fetchMock } = renderWithProviders(<AccountCreate />, {
      api: adminApi([{ method: "POST", path: "/api/accounts", reply: json({ ...account, id: 2 }) }]),
      route: "/admin/accounts/create",
    });

    expect(screen.getByRole("heading", { name: "New Account" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back" })).toHaveAttribute("href", "#/admin/accounts");

    await userEventSetup.type(screen.getByLabelText("Name"), "Savings");
    await userEventSetup.clear(screen.getByLabelText("Currency"));
    await userEventSetup.type(screen.getByLabelText("Currency"), "EUR");
    await userEventSetup.click(screen.getByRole("combobox", { name: "User" }));
    await userEventSetup.click(await screen.findByRole("option", { name: "Donald" }));
    await userEventSetup.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => {
      expect(
        fetchMock.mock.calls.some(
          ([input, init]) =>
            String(input instanceof Request ? input.url : input).includes("/api/accounts") &&
            (init?.method ?? (input instanceof Request ? input.method : "")) === "POST"
        )
      ).toBe(true);
    });
  });

  it("renders the category create form and validates the name", async () => {
    const userEventSetup = userEvent.setup();
    renderWithProviders(<CategoryCreate />, {
      api: adminApi(),
      route: "/admin/categories/create",
    });

    expect(screen.getByRole("heading", { name: "New Category" })).toBeInTheDocument();
    expect(screen.getByLabelText("Color")).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole("combobox", { name: "Group" })).toBeInTheDocument());

    await userEventSetup.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText("Please input a name!")).toBeInTheDocument();
  });

  it("renders the category group create form", async () => {
    renderWithProviders(<CategoryGroupCreate />, {
      api: adminApi(),
      route: "/admin/category-groups/create",
    });

    expect(screen.getByRole("heading", { name: "New Group" })).toBeInTheDocument();
    expect(screen.getByLabelText("Name")).toBeInTheDocument();
    expect(screen.getByLabelText("Color")).toBeInTheDocument();
    expect(screen.getByLabelText("Position")).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "User" })).toBeInTheDocument();
  });

  it("renders the item create form", async () => {
    renderWithProviders(<ItemCreate />, { api: adminApi(), route: "/admin/items/create" });

    expect(screen.getByRole("heading", { name: "New Item" })).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "Type" })).toBeInTheDocument();
    expect(screen.getByLabelText("Description")).toBeInTheDocument();
    expect(screen.getByLabelText("Value")).toBeInTheDocument();
    expect(screen.getByLabelText("Year")).toBeInTheDocument();
    expect(screen.getByLabelText("Month")).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "User" })).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "Account" })).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "Category" })).toBeInTheDocument();
  });

  it("renders the user create form with loaded locale and timezone options", async () => {
    renderWithProviders(<UserCreate />, { api: adminApi(), route: "/admin/users/create" });

    expect(screen.getByRole("heading", { name: "New User" })).toBeInTheDocument();
    expect(screen.getByLabelText("Name")).toBeInTheDocument();
    expect(screen.getByLabelText("Username")).toBeInTheDocument();
    expect(screen.getByLabelText("E-mail")).toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: "Enabled" })).toBeChecked();
    expect(screen.getByRole("checkbox", { name: "Admin" })).not.toBeChecked();

    await waitFor(() =>
      expect(screen.getByRole("combobox", { name: "Locale" })).toHaveTextContent("en_US")
    );
    expect(screen.getByRole("combobox", { name: "Timezone" })).toHaveTextContent("UTC");
  });
});

describe("admin edit pages", () => {
  it("loads an account into the edit form", async () => {
    renderWithProviders(<AccountEdit />, {
      api: adminApi(),
      route: "/admin/accounts/edit/1",
    });

    expect(screen.getByRole("heading", { name: "Edit" })).toBeInTheDocument();
    await waitFor(() => expect(screen.getByLabelText("Name")).toHaveValue("Checking"));
    expect(screen.getByLabelText("Currency")).toHaveValue("USD");
    expect(screen.getByRole("combobox", { name: "User" })).toBeDisabled();
  });

  it("loads a category into the edit form", async () => {
    renderWithProviders(<CategoryEdit />, {
      api: adminApi(),
      route: "/admin/categories/edit/1",
    });

    expect(screen.getByRole("heading", { name: "Edit" })).toBeInTheDocument();
    await waitFor(() => expect(screen.getByLabelText("Name")).toHaveValue("Food"));
    expect(screen.getByRole("combobox", { name: "User" })).toBeDisabled();
  });

  it("loads a category group into the edit form", async () => {
    renderWithProviders(<CategoryGroupEdit />, {
      api: adminApi(),
      route: "/admin/category-groups/edit/1",
    });

    expect(screen.getByRole("heading", { name: "Edit group" })).toBeInTheDocument();
    await waitFor(() => expect(screen.getByLabelText("Name")).toHaveValue("Essentials"));
    expect(screen.getByLabelText("Position")).toHaveValue(0);
  });

  it("loads an item into the edit form", async () => {
    renderWithProviders(<ItemEdit />, {
      api: adminApi(),
      route: "/admin/items/edit/1",
    });

    expect(screen.getByRole("heading", { name: "Edit Item" })).toBeInTheDocument();
    await waitFor(() => expect(screen.getByLabelText("Description")).toHaveValue("Lunch"));
    expect(screen.getByLabelText("Value")).toHaveValue(12.5);
  });

  it("loads a user into the edit form", async () => {
    renderWithProviders(<UserEdit />, {
      api: adminApi(),
      route: "/admin/users/edit/1",
    });

    expect(screen.getByRole("heading", { name: "Edit User" })).toBeInTheDocument();
    await waitFor(() => expect(screen.getByLabelText("Name")).toHaveValue("Donald"));
    expect(screen.getByLabelText("Username")).toHaveValue("donald");
    expect(screen.getByLabelText("E-mail")).toHaveValue("donald@example.com");
  });
});
