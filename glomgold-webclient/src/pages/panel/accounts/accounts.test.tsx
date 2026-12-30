import { describe, expect, it } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { PANEL_URLS } from "@/constants";
import type { IAccount } from "@/interfaces";
import type { SessionUser } from "@/providers/session";
import { errorJson, json, type ApiReply, type ApiRoute } from "@/test/api";
import { createNotificationRecorder } from "@/test/notifications";
import { renderWithProviders } from "@/test/render";
import { AccountsPanel } from "./index";

const accounts: IAccount[] = [
  { id: 1, version: 1, name: "Checking", currency: "USD", type: "CHECKING", userId: 1 },
  { id: 2, version: 1, name: "Credit Card", currency: "USD", type: "CREDIT_CARD", userId: 1 },
];

const session: SessionUser = {
  username: "thiago",
  name: "Thiago",
  email: "thiago@example.com",
  roles: ["ROLE_USER"],
  userId: 1,
  locale: "en-US",
  currency: "BRL",
  symbol: "R$",
};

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

const renderAccounts = ({
  overrides = [],
  accountsReply = json(accounts),
  sessionUser = session,
}: {
  overrides?: ApiRoute[];
  accountsReply?: ApiReply | ApiRoute["reply"];
  sessionUser?: SessionUser;
} = {}) => {
  const requests: RecordedRequest[] = [];
  const defaultRoutes: ApiRoute[] = [
    { method: "GET", path: PANEL_URLS.accounts, reply: accountsReply },
    {
      method: "POST",
      path: PANEL_URLS.accounts,
      reply: json({ ...accounts[0], id: 3, name: "Savings", currency: "EUR" }),
    },
    { method: "PATCH", path: /^\/api\/panel\/accounts\/\d+$/, reply: json({}) },
    { method: "DELETE", path: /^\/api\/panel\/accounts\/\d+$/, reply: json({}) },
  ];
  const { provider, notifications } = createNotificationRecorder();
  const result = renderWithProviders(<AccountsPanel />, {
    api: recorded([...overrides, ...defaultRoutes], requests),
    session: sessionUser,
    notificationProvider: provider,
  });
  return { ...result, requests, notifications };
};

const rowFor = (name: string) => {
  const row = Array.from(screen.getByRole("table").querySelectorAll("tbody tr")).find((candidate) =>
    candidate.textContent?.includes(name)
  );
  if (!row) throw new Error(`No row found for ${name}`);
  return row as HTMLElement;
};

const requestsFor = (requests: RecordedRequest[], path: string, method?: string) =>
  requests.filter((request) => request.path === path && (!method || request.method === method));

describe("AccountsPanel", () => {
  it("shows a loading state, then renders accounts with translated types and currencies", async () => {
    let resolveAccounts!: (reply: ApiReply) => void;
    const pendingAccounts = new Promise<ApiReply>((resolve) => {
      resolveAccounts = resolve;
    });
    const { container } = renderAccounts({ accountsReply: () => pendingAccounts });

    expect(screen.getByText("Loading...")).toBeInTheDocument();
    expect(container.querySelector('[data-cy="accounts-panel"]')).not.toBeNull();

    resolveAccounts(json(accounts));

    await waitFor(() => expect(screen.queryByText("Loading...")).not.toBeInTheDocument());
    expect(screen.getByText("Name")).toBeInTheDocument();
    expect(screen.getByText("Type")).toBeInTheDocument();
    expect(screen.getByText("Currency")).toBeInTheDocument();
    expect(screen.getByText("Action")).toBeInTheDocument();

    const checking = within(rowFor("Checking"));
    expect(checking.getAllByText("Checking")).toHaveLength(2);
    expect(checking.getByText("USD")).toBeInTheDocument();

    const creditCard = within(rowFor("Credit Card"));
    expect(creditCard.getAllByText("Credit Card")).toHaveLength(2);
    expect(creditCard.getByText("USD")).toBeInTheDocument();
  });

  it("renders an empty table when there are no accounts", async () => {
    renderAccounts({ accountsReply: json([]) });

    const table = await screen.findByRole("table");
    expect(within(table).queryAllByRole("row")).toHaveLength(1);
    expect(within(table).queryByText("Checking")).not.toBeInTheDocument();
  });

  it("opens a create dialog with the identity currency placeholder, validates, and cancels", async () => {
    const user = userEvent.setup();
    const { requests } = renderAccounts();

    await user.click(screen.getByRole("button", { name: "New Account" }));
    const dialog = await screen.findByRole("dialog");

    expect(within(dialog).getByText("New Account")).toBeInTheDocument();
    expect(within(dialog).getByLabelText("Name")).toHaveValue("");
    expect(within(dialog).getByLabelText("Currency")).toHaveAttribute("placeholder", "BRL");
    expect(within(dialog).getByRole("combobox", { name: "Type" })).toHaveTextContent("Checking");

    await user.click(within(dialog).getByRole("button", { name: "Save" }));
    expect(await screen.findByText("Please input a name!")).toBeInTheDocument();
    expect(requestsFor(requests, PANEL_URLS.accounts, "POST")).toHaveLength(0);

    await user.click(within(dialog).getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("creates an account with the selected type and currency", async () => {
    const user = userEvent.setup();
    const { requests, notifications } = renderAccounts();

    await user.click(screen.getByRole("button", { name: "New Account" }));
    const dialog = await screen.findByRole("dialog");
    await user.type(within(dialog).getByLabelText("Name"), "Savings");
    await user.type(within(dialog).getByLabelText("Currency"), "EUR");
    await user.click(within(dialog).getByRole("combobox", { name: "Type" }));
    await user.click(await screen.findByRole("option", { name: "Credit Card" }));
    await user.click(within(dialog).getByRole("button", { name: "Save" }));

    await waitFor(() => expect(requestsFor(requests, PANEL_URLS.accounts, "POST")).toHaveLength(1));
    expect(requestsFor(requests, PANEL_URLS.accounts, "POST")[0]?.body).toEqual({
      name: "Savings",
      currency: "EUR",
      type: "CREDIT_CARD",
    });
    await waitFor(() =>
      expect(notifications).toContainEqual(
        expect.objectContaining({ type: "success", description: "Account created." })
      )
    );
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("loads an existing account into the edit dialog and submits updates", async () => {
    const user = userEvent.setup();
    const { requests, notifications } = renderAccounts();
    await screen.findByRole("table");

    const row = rowFor("Checking");
    await user.click(row.querySelector('[data-cy="edit-account"]') as HTMLElement);

    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText("Edit")).toBeInTheDocument();
    const nameInput = within(dialog).getByLabelText("Name");
    const currencyInput = within(dialog).getByLabelText("Currency");
    expect(nameInput).toHaveValue("Checking");
    expect(currencyInput).toHaveValue("USD");
    expect(within(dialog).getByRole("combobox", { name: "Type" })).toHaveTextContent("Checking");

    await user.clear(nameInput);
    await user.type(nameInput, "Renamed Checking");
    await user.clear(currencyInput);
    await user.type(currencyInput, "EUR");
    await user.click(within(dialog).getByRole("combobox", { name: "Type" }));
    await user.click(await screen.findByRole("option", { name: "Credit Card" }));
    await user.click(within(dialog).getByRole("button", { name: "Save" }));

    await waitFor(() => expect(requestsFor(requests, "/api/panel/accounts/1", "PATCH")).toHaveLength(1));
    expect(requestsFor(requests, "/api/panel/accounts/1", "PATCH")[0]?.body).toEqual({
      name: "Renamed Checking",
      currency: "EUR",
      type: "CREDIT_CARD",
    });
    await waitFor(() =>
      expect(notifications).toContainEqual(
        expect.objectContaining({ type: "success", description: "Account updated." })
      )
    );
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("cancels deletion and deletes an account only after confirmation", async () => {
    const user = userEvent.setup();
    const { requests, notifications } = renderAccounts();
    await screen.findByRole("table");

    await user.click(rowFor("Credit Card").querySelector('[data-cy="remove-account"]') as HTMLElement);
    let alert = await screen.findByRole("alertdialog");
    expect(
      within(alert).getByText("Sure to remove? All items of this account will be removed too.")
    ).toBeInTheDocument();

    await user.click(within(alert).getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
    expect(requestsFor(requests, "/api/panel/accounts/2", "DELETE")).toHaveLength(0);

    await user.click(rowFor("Credit Card").querySelector('[data-cy="remove-account"]') as HTMLElement);
    alert = await screen.findByRole("alertdialog");
    await user.click(within(alert).getByRole("button", { name: "Delete" }));

    await waitFor(() => expect(requestsFor(requests, "/api/panel/accounts/2", "DELETE")).toHaveLength(1));
    await waitFor(() =>
      expect(notifications).toContainEqual(
        expect.objectContaining({ type: "success", description: "Account removed." })
      )
    );
    await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
  });

  it("keeps the create dialog open and shows an error notification when creation fails", async () => {
    const user = userEvent.setup();
    const { requests, notifications } = renderAccounts({
      overrides: [{ method: "POST", path: PANEL_URLS.accounts, reply: errorJson(500) }],
    });

    await user.click(screen.getByRole("button", { name: "New Account" }));
    const dialog = await screen.findByRole("dialog");
    await user.type(within(dialog).getByLabelText("Name"), "Broken");
    await user.click(within(dialog).getByRole("button", { name: "Save" }));

    await waitFor(() => expect(requestsFor(requests, PANEL_URLS.accounts, "POST")).toHaveLength(1));
    await waitFor(() =>
      expect(notifications).toContainEqual(
        expect.objectContaining({ type: "error", description: "Could not create account." })
      )
    );
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(within(dialog).getByLabelText("Name")).toHaveValue("Broken");
  });
});
