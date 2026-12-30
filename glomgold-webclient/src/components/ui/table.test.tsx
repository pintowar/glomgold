import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";

import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "./table";

describe("Table components", () => {
  it("renders a semantic table wrapped in a scrollable container", () => {
    const { container } = render(
      <Table className="custom-table">
        <TableHeader>
          <TableRow>
            <TableHead>Name</TableHead>
            <TableHead>Amount</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          <TableRow data-state="selected">
            <TableCell>Coffee</TableCell>
            <TableCell>5.00</TableCell>
          </TableRow>
        </TableBody>
      </Table>
    );

    const table = screen.getByRole("table");
    expect(table).toHaveAttribute("data-slot", "table");
    expect(table).toHaveClass("custom-table");
    expect(container.querySelector('[data-slot="table-container"]')).toContainElement(table);
    expect(container.querySelector('[data-slot="table-header"]')).toBeInTheDocument();
    expect(container.querySelector('[data-slot="table-body"]')).toBeInTheDocument();
    expect(screen.getAllByRole("columnheader")).toHaveLength(2);
    expect(screen.getAllByRole("cell")).toHaveLength(2);
    expect(screen.getByText("Name")).toHaveAttribute("data-slot", "table-head");
    expect(screen.getByText("Coffee")).toHaveAttribute("data-slot", "table-cell");
  });

  it("merges custom classes and forwards props on each part", () => {
    render(
      <Table data-testid="t">
        <TableHeader data-testid="th-wrap">
          <TableRow data-testid="head-row" className="row-head">
            <TableHead className="head-cell">H</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody data-testid="body-wrap">
          <TableRow data-testid="row" data-state="selected" className="row-body">
            <TableCell data-testid="cell" className="body-cell">
              C
            </TableCell>
          </TableRow>
        </TableBody>
      </Table>
    );

    expect(screen.getByTestId("t")).toBeInTheDocument();
    expect(screen.getByTestId("th-wrap")).toBeInTheDocument();
    expect(screen.getByTestId("head-row")).toHaveClass("row-head");
    expect(screen.getByTestId("cell")).toHaveClass("body-cell");
    expect(screen.getByTestId("row")).toHaveAttribute("data-state", "selected");
    expect(screen.getByTestId("row")).toHaveClass("row-body");
    expect(screen.getByText("H")).toHaveClass("head-cell");
  });
});
