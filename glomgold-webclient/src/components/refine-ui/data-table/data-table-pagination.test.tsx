import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { DataTablePagination } from "./data-table-pagination";

interface PaginationProps {
  currentPage?: number;
  pageCount?: number;
  pageSize?: number;
  total?: number;
  setCurrentPage?: (page: number) => void;
  setPageSize?: (size: number) => void;
}

const renderPagination = ({
  currentPage = 1,
  pageCount = 5,
  pageSize = 10,
  total,
  setCurrentPage = vi.fn(),
  setPageSize = vi.fn(),
}: PaginationProps = {}) =>
  render(
    <DataTablePagination
      currentPage={currentPage}
      pageCount={pageCount}
      pageSize={pageSize}
      total={total}
      setCurrentPage={setCurrentPage}
      setPageSize={setPageSize}
    />
  );

describe("DataTablePagination", () => {
  it("displays total row count only when total is a number", () => {
    const { rerender } = renderPagination({ total: 42 });
    expect(screen.getByText("42 row(s)")).toBeInTheDocument();

    rerender(
      <DataTablePagination
        currentPage={1}
        pageCount={5}
        pageSize={10}
        setCurrentPage={vi.fn()}
        setPageSize={vi.fn()}
      />
    );
    expect(screen.queryByText(/row\(s\)/)).toBeNull();
  });

  it("disables first and previous buttons on page 1 and navigates with next and last", async () => {
    const user = userEvent.setup();
    const setCurrentPage = vi.fn();
    renderPagination({ currentPage: 1, pageCount: 5, setCurrentPage });

    expect(screen.getByText("Page 1 of 5")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Go to first page" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Go to previous page" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Go to next page" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Go to last page" })).toBeEnabled();

    await user.click(screen.getByRole("button", { name: "Go to first page" }));
    await user.click(screen.getByRole("button", { name: "Go to previous page" }));
    expect(setCurrentPage).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Go to next page" }));
    expect(setCurrentPage).toHaveBeenCalledWith(2);

    await user.click(screen.getByRole("button", { name: "Go to last page" }));
    expect(setCurrentPage).toHaveBeenCalledWith(5);
  });

  it("disables next and last buttons on the last page and navigates with first and previous", async () => {
    const user = userEvent.setup();
    const setCurrentPage = vi.fn();
    renderPagination({ currentPage: 5, pageCount: 5, setCurrentPage });

    expect(screen.getByRole("button", { name: "Go to next page" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Go to last page" })).toBeDisabled();

    await user.click(screen.getByRole("button", { name: "Go to first page" }));
    expect(setCurrentPage).toHaveBeenCalledWith(1);

    await user.click(screen.getByRole("button", { name: "Go to previous page" }));
    expect(setCurrentPage).toHaveBeenCalledWith(4);
  });

  it("offers default page sizes and reports numeric page size on selection", async () => {
    const user = userEvent.setup();
    const setPageSize = vi.fn();
    renderPagination({ pageSize: 10, setPageSize });

    await user.click(screen.getByRole("combobox"));
    const options = await screen.findAllByRole("option");
    expect(options.map((option) => option.textContent)).toEqual(["10", "20", "30", "40", "50"]);

    await user.click(screen.getByRole("option", { name: "30" }));
    expect(setPageSize).toHaveBeenCalledWith(30);
  });

  it("includes a non-standard page size in sorted position", async () => {
    const user = userEvent.setup();
    renderPagination({ pageSize: 25 });

    await user.click(screen.getByRole("combobox"));
    const options = await screen.findAllByRole("option");
    expect(options.map((option) => option.textContent)).toEqual(["10", "20", "25", "30", "40", "50"]);
  });
});
