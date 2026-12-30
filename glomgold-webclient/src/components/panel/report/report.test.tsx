import { describe, expect, it } from "vitest";
import { screen, within } from "@testing-library/react";

import { renderWithProviders } from "@/test/render";
import type { IMonthlyBalance, IYearlySummary } from "@/interfaces";
import { HeatMapChart } from "./HeatMapChart";
import { ItemChart } from "./ItemChart";
import { PeriodChart } from "./PeriodChart";
import { SummaryTable } from "./SummaryTable";
import { YearChart } from "./YearChart";

const summaryTableProps = {
  year: "2024",
  locale: "en-US",
  currency: "USD",
  columns: ["Jan", "Feb"],
  rowIndex: ["Food", "Rent"],
  data: [
    [120, -45],
    [-1000, 0],
  ],
  rowSummary: [75, -1000],
  colSummary: [-880, -45],
  total: -925,
};

describe("SummaryTable", () => {
  it("renders headers, formatted cells and links to panel periods", () => {
    renderWithProviders(<SummaryTable {...summaryTableProps} />);

    const table = screen.getByRole("table");
    expect(within(table).getByText("Jan")).toBeInTheDocument();
    expect(within(table).getByText("Feb")).toBeInTheDocument();
    expect(within(table).getAllByText("Total").length).toBeGreaterThan(0);

    const foodRow = within(table).getByText("Food").closest("tr");
    expect(foodRow).not.toBeNull();
    const link = within(foodRow as HTMLTableRowElement).getByRole("link", { name: "$120.00" });
    expect(link).toHaveAttribute("href", "#/panel?period=2024-01&desc=Food");
    expect(link).toHaveStyle({ color: "#1677FF" });

    const expense = within(foodRow as HTMLTableRowElement).getByText("$45.00");
    expect(expense).toHaveStyle({ color: "#F5222D" });
    expect(within(foodRow as HTMLTableRowElement).getByText("$880.00")).toBeInTheDocument();
  });

  it("renders zero values as blank cells and supports localized currency", () => {
    renderWithProviders(
      <SummaryTable
        {...summaryTableProps}
        locale="pt-BR"
        currency="BRL"
      />
    );

    const rentRow = screen.getByText("Rent").closest("tr") as HTMLTableRowElement;
    const cells = within(rentRow).getAllByRole("cell");
    expect(cells[2]).toBeEmptyDOMElement();
    expect(within(rentRow).getAllByText(/R\$\s*1\.000,00/).length).toBeGreaterThan(0);
  });
});

const years: IYearlySummary[] = [
  { year: 2023, expense: -1200, income: 5000, months: 12 },
  { year: 2024, expense: -800, income: 3000, months: 6 },
];

const heatmap: IMonthlyBalance[] = [
  { year: 2024, month: 1, balance: 100 },
  { year: 2024, month: 2, balance: -50 },
  { year: 2023, month: 1, balance: 0 },
];

describe("report charts", () => {
  it("renders a heatmap grid with formatted balances and month labels", () => {
    renderWithProviders(
      <HeatMapChart years={years} heatmap={heatmap} locale="en-US" currency="USD" />
    );

    expect(screen.getByText("Monthly Balance Heatmap")).toBeInTheDocument();
    expect(screen.getByText("2024", { selector: "div" })).toBeInTheDocument();
    expect(screen.getByText("Jan")).toBeInTheDocument();
    expect(screen.getByText("$100.00")).toBeInTheDocument();
    expect(screen.getByText("-$50.00")).toBeInTheDocument();
    expect(screen.getAllByTitle("$100.00").length).toBeGreaterThan(0);
  });

  it("derives heatmap years from data when no yearly summary is provided", () => {
    renderWithProviders(
      <HeatMapChart years={[]} heatmap={heatmap} locale="en-US" currency="USD" />
    );

    expect(screen.getByText("2023")).toBeInTheDocument();
    expect(screen.getByText("2024")).toBeInTheDocument();
  });

  it("renders chart titles for yearly, period and item charts", () => {
    renderWithProviders(
      <div>
        <YearChart years={years} locale="en-US" currency="USD" />
        <PeriodChart
          cols={["Jan", "Feb"]}
          data={[100, -50]}
          trend={[10, 0]}
          locale="en-US"
          currency="USD"
        />
        <ItemChart
          cols={["Food", "Rent"]}
          data={[-100, 250]}
          locale="en-US"
          currency="USD"
        />
      </div>
    );

    expect(screen.getByText("Yearly Evolution")).toBeInTheDocument();
    expect(screen.getByText("Month Evolution")).toBeInTheDocument();
    expect(screen.getByText("Average Item Cost")).toBeInTheDocument();
  });
});
