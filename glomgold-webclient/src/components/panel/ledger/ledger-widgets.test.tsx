import { describe, expect, it, vi } from "vitest";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { DOWN_COLOR, UP_COLOR } from "@/constants";
import type { IAccount, IItem, ISummary } from "@/interfaces";
import { renderWithProviders } from "@/test/render";
import { MonthStatsCard } from "./MonthStatsCard";
import { PeriodNavigationCard } from "./PeriodNavigationCard";
import { PeriodSummaryCard } from "./PeriodSummaryCard";

const accounts: IAccount[] = [
  { id: 1, version: 1, name: "Checking", currency: "USD", type: "CHECKING", userId: 1 },
  { id: 2, version: 1, name: "Credit Card", currency: "USD", type: "CREDIT_CARD", userId: 1 },
];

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

describe("PeriodNavigationCard", () => {
  it("navigates to the previous and next months", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();

    renderWithProviders(
      <PeriodNavigationCard value="2024-01" onValueChange={onValueChange} locale="en-US" />
    );

    expect(screen.getByTestId("month-picker")).toHaveTextContent("January");
    expect(screen.getByTestId("year-picker")).toHaveTextContent("2024");

    await user.click(screen.getByTestId("navigate-left"));
    expect(onValueChange).toHaveBeenLastCalledWith("2023-12");

    await user.click(screen.getByTestId("navigate-right"));
    expect(onValueChange).toHaveBeenLastCalledWith("2024-02");
  });

  it("changes the period through the month picker and keeps the year", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();

    renderWithProviders(
      <PeriodNavigationCard value="2024-01" onValueChange={onValueChange} locale="en-US" />
    );

    await user.click(screen.getByTestId("month-picker"));
    await user.click(await screen.findByRole("option", { name: "March" }));

    expect(onValueChange).toHaveBeenCalledWith("2024-03");
  });

  it("shows accounts only when available and emits the selected account id", async () => {
    const user = userEvent.setup();
    const onAccountChange = vi.fn();

    renderWithProviders(
      <PeriodNavigationCard
        value="2024-01"
        onValueChange={vi.fn()}
        locale="en-US"
        accounts={accounts}
        accountId={1}
        onAccountChange={onAccountChange}
      />
    );

    const trigger = screen.getByTestId("account-filter");
    expect(trigger).toHaveTextContent("Checking");

    await user.click(trigger);
    await user.click(await screen.findByRole("option", { name: "Credit Card" }));

    expect(onAccountChange).toHaveBeenCalledWith(2);
  });

  it("hides the account selector when there are no accounts", () => {
    renderWithProviders(
      <PeriodNavigationCard
        value="2024-01"
        onValueChange={vi.fn()}
        locale="en-US"
        accounts={[]}
        onAccountChange={vi.fn()}
      />
    );

    expect(screen.queryByTestId("account-filter")).not.toBeInTheDocument();
  });
});

const total: ISummary = { balance: 1500, expense: 500, income: 2000 };
const difference: ISummary = { balance: 0.1, expense: -0.05, income: 0.25 };

describe("PeriodSummaryCard", () => {
  it("renders the active metric, transactions, difference and ratios", () => {
    const { container } = renderWithProviders(
      <PeriodSummaryCard
        total={total}
        difference={difference}
        locale="en-US"
        currency="USD"
        transactionCount={4}
        accountName="Checking"
      />
    );

    expect(screen.getByText("Monthly Summary")).toBeInTheDocument();
    expect(screen.getByText("Checking")).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Balance" })).toHaveTextContent("$1,500.00");
    expect(screen.getByRole("tab", { name: "Expense" })).toHaveTextContent("$500.00");
    expect(screen.getByRole("tab", { name: "Income" })).toHaveTextContent("$2,000.00");

    expect(screen.getByTestId("monthly-value")).toHaveTextContent("$1,500.00");
    expect(screen.getByTestId("monthly-diff")).toHaveTextContent("+10.0%");
    expect(screen.getByTestId("monthly-diff")).toHaveStyle({ color: UP_COLOR });
    expect(screen.getByText("4 transactions recorded this month")).toBeInTheDocument();
    expect(screen.getByText("vs previous month")).toBeInTheDocument();
    expect(screen.getByText("75.0% net retained")).toBeInTheDocument();

    expect(container.querySelector('div[style*="width: 80%"]')).not.toBeNull();
    expect(container.querySelector('div[style*="width: 20%"]')).not.toBeNull();
  });

  it("switches metrics and shows negative differences in the down color", async () => {
    const user = userEvent.setup();

    renderWithProviders(
      <PeriodSummaryCard
        total={total}
        difference={difference}
        locale="en-US"
        currency="USD"
        transactionCount={4}
      />
    );

    await user.click(screen.getByRole("tab", { name: "Expense" }));
    expect(screen.getByTestId("monthly-value")).toHaveTextContent("$500.00");
    expect(screen.getByTestId("monthly-diff")).toHaveTextContent("-5.0%");
    expect(screen.getByTestId("monthly-diff")).toHaveStyle({ color: DOWN_COLOR });

    await user.click(screen.getByRole("tab", { name: "Income" }));
    expect(screen.getByTestId("monthly-value")).toHaveTextContent("$2,000.00");
    expect(screen.getByTestId("monthly-diff")).toHaveTextContent("+25.0%");
    expect(screen.getByTestId("monthly-diff")).toHaveStyle({ color: UP_COLOR });
  });

  it("falls back to all accounts, zero ratios and localized currency", () => {
    const zero: ISummary = { balance: 0, expense: 0, income: 0 };

    const { container } = renderWithProviders(
      <PeriodSummaryCard
        total={zero}
        difference={zero}
        locale="pt-BR"
        currency="BRL"
        transactionCount={0}
      />
    );

    expect(screen.getByText("All accounts")).toBeInTheDocument();
    expect(screen.getByText("0 transactions recorded this month")).toBeInTheDocument();
    expect(screen.getByTestId("monthly-value")).toHaveTextContent(/R\$\s*0,00/);
    expect(screen.getByTestId("monthly-diff")).toHaveTextContent("+0,0%");
    expect(screen.getByText("0,0% net retained")).toBeInTheDocument();
    expect(container).not.toHaveTextContent(/NaN|Infinity/);
  });
});

describe("MonthStatsCard", () => {
  it("shows an empty state when there are no transactions", () => {
    renderWithProviders(
      <MonthStatsCard tableData={[]} locale="en-US" currency="USD" />
    );

    expect(screen.getByText("Breakdown by Description")).toBeInTheDocument();
    expect(screen.getByText("No transactions to display.")).toBeInTheDocument();
    expect(screen.queryByText("Expenses by Description")).not.toBeInTheDocument();
  });

  it("hides the income bar when there is no income", () => {
    renderWithProviders(
      <MonthStatsCard
        tableData={[item(1, "Lunch", "EXPENSE", -25)]}
        locale="en-US"
        currency="USD"
      />
    );

    expect(screen.getByText("Expenses by Description")).toBeInTheDocument();
    expect(screen.queryByText("Income by Description")).not.toBeInTheDocument();
  });

  it("hides the expense bar when there is no expense", () => {
    renderWithProviders(
      <MonthStatsCard
        tableData={[item(1, "Salary", "INCOME", 2500)]}
        locale="en-US"
        currency="USD"
      />
    );

    expect(screen.getByText("Income by Description")).toBeInTheDocument();
    expect(screen.queryByText("Expenses by Description")).not.toBeInTheDocument();
  });

  it("groups values by description, aggregates types and folds the tail into Others", async () => {
    const user = userEvent.setup();
    const tableData: IItem[] = [
      item(1, "A", "EXPENSE", -70),
      item(2, "B", "EXPENSE", 30),
      item(3, "B", "EXPENSE", 30),
      item(4, "C", "EXPENSE", 50),
      item(5, "D", "EXPENSE", 40),
      item(6, "E", "EXPENSE", 30),
      item(7, "F", "EXPENSE", 20),
      item(8, "G", "EXPENSE", 10),
      item(9, "H", "EXPENSE", 5),
      item(10, "I", "EXPENSE", 1),
      item(11, "Salary", "INCOME", 2000),
      item(12, "A", "INCOME", 50),
    ];

    renderWithProviders(
      <MonthStatsCard tableData={tableData} locale="en-US" currency="USD" />
    );

    expect(screen.getByText("Breakdown by Description")).toBeInTheDocument();
    expect(screen.getByText("Expenses by Description")).toBeInTheDocument();
    expect(screen.getByText("Income by Description")).toBeInTheDocument();
    expect(screen.getByText("$286.00")).toBeInTheDocument();
    expect(screen.getByText("$2,050.00")).toBeInTheDocument();

    const expenseA = screen.getByRole("button", { name: "A: $70.00" });
    const expenseB = screen.getByRole("button", { name: "B: $60.00" });
    const others = screen.getByRole("button", { name: "Others: $6.00" });
    const salary = screen.getByRole("button", { name: "Salary: $2,000.00" });

    expect(expenseA).toHaveStyle({ backgroundColor: "#818CF8" });
    expect(expenseB).toHaveStyle({ backgroundColor: "#6366F1" });
    expect(others).toHaveStyle({ backgroundColor: "#94A3B8" });
    expect(salary).toHaveStyle({ backgroundColor: "#A78BFA" });
    expect(parseFloat(expenseA.style.width)).toBeCloseTo((70 / 286) * 100);
    expect(parseFloat(others.style.width)).toBeCloseTo((6 / 286) * 100);
    expect(parseFloat(salary.style.width)).toBeCloseTo((2000 / 2050) * 100);

    // "A" is shared by both types, but only appears once in the legend.
    expect(screen.getAllByText("A")).toHaveLength(1);
    expect(screen.getByText("Others")).toBeInTheDocument();
    expect(screen.getByText("Salary")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "H: $5.00" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "I: $1.00" })).not.toBeInTheDocument();

    await user.hover(expenseA);
    expect(await screen.findByText(/\$70\.00\s*·\s*24[.,]5%/)).toBeInTheDocument();
  });
});
