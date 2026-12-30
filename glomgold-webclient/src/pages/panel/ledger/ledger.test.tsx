import { describe, expect, it } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import dayjs from "dayjs";

import { PANEL_URLS, PERIOD_FORMAT } from "@/constants";
import type { IAccount, IItem } from "@/interfaces";
import type { SessionUser } from "@/providers/session";
import { json, type ApiReply, type ApiRoute } from "@/test/api";
import { renderWithProviders } from "@/test/render";
import { LedgerPanel } from "./index";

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
  currency: "USD",
  symbol: "$",
};

const item = (
  id: number,
  description: string,
  itemType: IItem["itemType"],
  value: number
): IItem => ({
  id,
  version: 1,
  description,
  value,
  itemType,
  currency: "USD",
  year: 2024,
  month: 3,
  userId: 1,
  accountId: 1,
});

const items: IItem[] = [
  item(101, "Lunch", "EXPENSE", 12.5),
  item(102, "Salary", "INCOME", 2500),
  item(103, "Coffee", "EXPENSE", 4.25),
];

const panelData = {
  items,
  stats: items,
  total: { balance: 1500, expense: 500, income: 2000 },
  diff: { balance: 0.1, expense: -0.05, income: 0.25 },
};

interface RecordedRequest {
  method: string;
  url: URL;
  body: unknown;
}

const renderLedger = ({
  route = "/panel?period=2024-03",
  panelReply = json(panelData),
  accountsReply = json(accounts),
  sessionUser = session,
}: {
  route?: string;
  panelReply?: ApiReply | ApiRoute["reply"];
  accountsReply?: ApiReply | ApiRoute["reply"];
  sessionUser?: SessionUser | null;
} = {}) => {
  const requests: RecordedRequest[] = [];
  const routes: ApiRoute[] = [
    { method: "GET", path: PANEL_URLS.accounts, reply: accountsReply },
    { method: "GET", path: PANEL_URLS.panel, reply: panelReply },
  ];
  const api: ApiRoute[] = routes.map((route) => ({
    ...route,
    reply: async (context) => {
      requests.push({ method: context.method, url: context.url, body: context.body });
      return typeof route.reply === "function" ? route.reply(context) : route.reply;
    },
  }));

  const result = renderWithProviders(<LedgerPanel />, {
    api,
    route,
    session: sessionUser ?? undefined,
  });
  return { ...result, requests };
};

const panelRequests = (requests: RecordedRequest[]) =>
  requests.filter((request) => request.url.pathname === PANEL_URLS.panel);

describe("LedgerPanel", () => {
  it("shows a loading overlay while the panel request is pending", async () => {
    let resolvePanel!: (reply: ApiReply) => void;
    const pendingPanel = new Promise<ApiReply>((resolve) => {
      resolvePanel = resolve;
    });

    const { container, requests } = renderLedger({
      panelReply: () => pendingPanel,
    });

    await waitFor(() => expect(panelRequests(requests)).toHaveLength(1));
    expect(panelRequests(requests)[0].url.searchParams.get("period")).toBe("2024-03");
    expect(panelRequests(requests)[0].url.searchParams.get("accountId")).toBe("1");
    expect(container.querySelector(".animate-spin")).not.toBeNull();

    resolvePanel(json(panelData));

    await waitFor(() => expect(container.querySelector(".animate-spin")).toBeNull());
    expect(screen.getByTestId("monthly-value")).toHaveTextContent("$1,500.00");
  });

  it("renders the summary, stats and items returned for the selected account and period", async () => {
    const { container, requests } = renderLedger();

    await waitFor(() => expect(screen.getByTestId("monthly-value")).toHaveTextContent("$1,500.00"));

    expect(panelRequests(requests)).toHaveLength(1);
    expect(panelRequests(requests)[0].url.searchParams.get("period")).toBe("2024-03");
    expect(panelRequests(requests)[0].url.searchParams.get("accountId")).toBe("1");

    const summary = screen.getByTestId("period-summary-card");
    expect(within(summary).getByText("Monthly Summary")).toBeInTheDocument();
    expect(summary).toHaveTextContent("Checking");
    expect(screen.getByTestId("monthly-diff")).toHaveTextContent("+10.0%");
    expect(screen.getByText("3 transactions recorded this month")).toBeInTheDocument();
    expect(screen.getByText("Expenses by Description")).toBeInTheDocument();
    expect(screen.getByText("Income by Description")).toBeInTheDocument();

    expect(container.querySelector('[data-item-key="101"]')).toHaveTextContent("Lunch");
    expect(container.querySelector('[data-item-key="102"]')).toHaveTextContent("Salary");
    expect(container.querySelector('[data-item-key="103"]')).toHaveTextContent("Coffee");
    expect(container.querySelector('[data-item-key="101"]')).toHaveTextContent("$12.50");
    expect(container.querySelector('[data-item-key="102"]')).toHaveTextContent("$2,500.00");
  });

  it("updates the account query and URL when another account is selected", async () => {
    const user = userEvent.setup();
    const { requests } = renderLedger();

    await waitFor(() => expect(screen.getByTestId("monthly-value")).toHaveTextContent("$1,500.00"));
    expect(screen.getByTestId("account-filter")).toHaveTextContent("Checking");
    expect(screen.getByTestId("period-summary-card")).toHaveTextContent("Checking");

    await user.click(screen.getByTestId("account-filter"));
    await user.click(await screen.findByRole("option", { name: "Credit Card" }));

    await waitFor(() => expect(window.location.hash).toContain("account=2"));
    await waitFor(() =>
      expect(
        panelRequests(requests).some(
          (request) =>
            request.url.searchParams.get("period") === "2024-03" &&
            request.url.searchParams.get("accountId") === "2"
        )
      ).toBe(true)
    );
    expect(screen.getByTestId("period-summary-card")).toHaveTextContent("Credit Card");
  });

  it("moves between months and keeps the period query and URL in sync", async () => {
    const user = userEvent.setup();
    const { requests } = renderLedger();

    await waitFor(() => expect(screen.getByTestId("monthly-value")).toHaveTextContent("$1,500.00"));

    await user.click(screen.getByTestId("navigate-left"));
    await waitFor(() => expect(window.location.hash).toContain("period=2024-02"));
    await waitFor(() =>
      expect(
        panelRequests(requests).some(
          (request) =>
            request.url.searchParams.get("period") === "2024-02" &&
            request.url.searchParams.get("accountId") === "1"
        )
      ).toBe(true)
    );

    await user.click(screen.getByTestId("navigate-right"));
    await waitFor(() => expect(window.location.hash).toContain("period=2024-03"));
  });

  it("reads desc from the URL and updates or clears it while filtering items", async () => {
    const user = userEvent.setup();
    const { container } = renderLedger({
      route: "/panel?period=2024-03&desc=Lunch",
    });

    await waitFor(() => expect(screen.getByTestId("monthly-value")).toHaveTextContent("$1,500.00"));
    const search = screen.getByRole("searchbox", { name: "Search description..." });
    expect(search).toHaveValue("Lunch");
    expect(container.querySelector('[data-item-key="101"]')).not.toBeNull();
    expect(container.querySelector('[data-item-key="102"]')).toBeNull();
    expect(container.querySelector('[data-item-key="103"]')).toBeNull();

    await user.clear(search);
    await user.type(search, "Coffee");

    await waitFor(() => expect(window.location.hash).toContain("desc=Coffee"));
    expect(container.querySelector('[data-item-key="101"]')).toBeNull();
    expect(container.querySelector('[data-item-key="103"]')).not.toBeNull();
    expect(container.querySelector('[data-item-key="102"]')).toBeNull();

    await user.click(screen.getByRole("button", { name: "Clear" }));
    await waitFor(() => expect(window.location.hash).not.toContain("desc="));
    expect(search).toHaveValue("");
    expect(container.querySelector('[data-item-key="101"]')).not.toBeNull();
    expect(container.querySelector('[data-item-key="102"]')).not.toBeNull();
    expect(container.querySelector('[data-item-key="103"]')).not.toBeNull();
  });

  it("normalizes nullable or invalid summary values and shows empty states", async () => {
    let resolvePanel!: (reply: ApiReply) => void;
    const pendingPanel = new Promise<ApiReply>((resolve) => {
      resolvePanel = resolve;
    });
    const { container } = renderLedger({
      panelReply: () => pendingPanel,
    });

    await waitFor(() => expect(container.querySelector(".animate-spin")).not.toBeNull());
    resolvePanel(
      json({
        items: [],
        stats: [],
        total: { balance: null, expense: "invalid", income: null },
        diff: { balance: null, expense: "NaN", income: null },
      })
    );
    await waitFor(() => expect(container.querySelector(".animate-spin")).toBeNull());

    expect(screen.getByTestId("monthly-value")).toHaveTextContent("$0.00");
    expect(screen.getByTestId("monthly-diff")).toHaveTextContent("+0.0%");
    expect(screen.getByText("0 transactions recorded this month")).toBeInTheDocument();
    expect(screen.getByText("0.0% net retained")).toBeInTheDocument();
    expect(screen.getByText("No transactions to display.")).toBeInTheDocument();
    expect(screen.getByText("No transactions match your current filters")).toBeInTheDocument();
    expect(container).not.toHaveTextContent(/NaN|Infinity/);
  });

  it("defaults to the current period and disables account-bound actions without accounts", async () => {
    const currentPeriod = dayjs().format(PERIOD_FORMAT);
    const { container, requests } = renderLedger({
      route: "/panel",
      accountsReply: json([]),
      panelReply: json({ items: [], stats: [], total: null, diff: null }),
      sessionUser: { ...session, locale: "pt-BR", currency: "BRL", symbol: "R$" },
    });

    await waitFor(() => expect(panelRequests(requests)).toHaveLength(1));
    await waitFor(() =>
      expect(screen.getByTestId("monthly-value")).toHaveTextContent(/R\$\s*0,00/)
    );
    await waitFor(() => expect(container.querySelector(".animate-spin")).toBeNull());

    const panelRequest = panelRequests(requests)[0];
    expect(panelRequest.url.searchParams.get("period")).toBe(currentPeriod);
    expect(panelRequest.url.searchParams.has("accountId")).toBe(false);
    expect(screen.queryByTestId("account-filter")).not.toBeInTheDocument();
    expect(screen.getByTestId("period-summary-card")).toHaveTextContent("All accounts");
    expect(screen.getByTestId("add-item")).toBeDisabled();
    expect(screen.getByTestId("import-items")).toBeDisabled();
    expect(screen.getByTestId("month-picker")).toHaveTextContent(
      new Intl.DateTimeFormat("pt-BR", { month: "long" }).format(new Date(2000, dayjs().month(), 1))
    );
    expect(container).not.toHaveTextContent(/NaN|Infinity/);
  });
});
