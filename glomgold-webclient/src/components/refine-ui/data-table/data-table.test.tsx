import type { HttpError } from "@refinedev/core";
import type { UseTableReturnType } from "@refinedev/react-table";
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, within } from "@testing-library/react";

import { DataTable } from "./data-table";

interface Row {
  id?: number;
  name?: string;
  value?: string;
  [key: string]: unknown;
}

interface ColumnStubOptions {
  id: string;
  header?: unknown;
  cell?: unknown;
  pinned?: false | "left" | "right";
  isLastLeft?: boolean;
  isFirstRight?: boolean;
  start?: number;
  after?: number;
  size?: number;
}

const makeColumn = ({
  id,
  header = id,
  cell = (props: { row: { original: Row } }) => <span>{String(props.row.original[id] ?? "")}</span>,
  pinned = false,
  isLastLeft = false,
  isFirstRight = false,
  start = 0,
  after = 0,
  size = 120,
}: ColumnStubOptions) => ({
  id,
  columnDef: { header, cell },
  getIsPinned: () => pinned,
  getIsLastColumn: (position: "left" | "right") => position === "left" && isLastLeft,
  getIsFirstColumn: (position: "left" | "right") => position === "right" && isFirstRight,
  getStart: () => start,
  getAfter: () => after,
  getSize: () => size,
});

interface MakeTableOptions {
  columns?: ReturnType<typeof makeColumn>[];
  rows?: {
    id: string;
    original: Row;
    selected?: boolean;
  }[];
  isLoading?: boolean;
  pageSize?: number;
  pageCount?: number;
  currentPage?: number;
  total?: number;
  placeholderHeaderIds?: string[];
  setCurrentPage?: (page: number) => void;
  setPageSize?: (size: number) => void;
}

const makeTable = ({
  columns = [makeColumn({ id: "name", header: "Name" })],
  rows = [],
  isLoading = false,
  pageSize = 10,
  pageCount = 1,
  currentPage = 1,
  total,
  placeholderHeaderIds = [],
  setCurrentPage = vi.fn(),
  setPageSize = vi.fn(),
}: MakeTableOptions = {}) => {
  const table = {
    reactTable: {
      getAllColumns: () => columns,
      getAllLeafColumns: () => columns,
      getHeaderGroups: () => [
        {
          id: "header-group-0",
          headers: columns.map((column) => ({
            id: `h-${column.id}`,
            isPlaceholder: placeholderHeaderIds.includes(column.id),
            column,
            getContext: () => ({}),
          })),
        },
      ],
      getRowModel: () => ({
        rows: rows.map((row) => ({
          id: row.id,
          original: row.original,
          getIsSelected: () => Boolean(row.selected),
          getVisibleCells: () =>
            columns.map((column) => ({
              id: `${row.id}-${column.id}`,
              column,
              getContext: () => ({ row: { original: row.original } }),
            })),
        })),
      }),
    },
    refineCore: {
      tableQuery: {
        isLoading,
        data: total === undefined ? undefined : { data: rows.map((row) => row.original), total },
      },
      currentPage,
      setCurrentPage,
      pageCount,
      pageSize,
      setPageSize,
    },
  };
  return table as unknown as UseTableReturnType<Row, HttpError>;
};

afterEach(() => {
  vi.useRealTimers();
});

describe("DataTable", () => {
  it("renders headers, row data, selection state and pagination when rows exist", () => {
    const setCurrentPage = vi.fn();
    const columns = [
      makeColumn({ id: "name", header: "Name", size: 200 }),
      makeColumn({
        id: "value",
        header: () => <strong>Custom Header</strong>,
        cell: ({ row }: { row: { original: Row } }) => <em>{row.original.value}</em>,
      }),
    ];
    const table = makeTable({
      columns,
      rows: [
        { id: "r1", original: { id: 10, name: "Coffee", value: "$5" }, selected: true },
        { id: "row-without-id", original: { name: "Tea", value: "$3" }, selected: false },
      ],
      currentPage: 2,
      pageCount: 4,
      total: 35,
      setCurrentPage,
    });

    const { container } = render(<DataTable table={table} />);

    expect(container.querySelector("#data-table")).not.toBeNull();
    expect(screen.getByText("Name")).toBeInTheDocument();
    expect(screen.getByText("Custom Header")).toBeInTheDocument();
    expect(screen.getByText("Coffee")).toBeInTheDocument();
    expect(screen.getByText("$5")).toBeInTheDocument();

    const selectedRow = container.querySelector('[data-row-id="10"]');
    expect(selectedRow).toHaveAttribute("data-state", "selected");

    const fallbackIdRow = container.querySelector('[data-row-id="row-without-id"]');
    expect(fallbackIdRow).not.toBeNull();
    expect(fallbackIdRow).toHaveAttribute("data-state", "false");

    // Pagination is wired to refineCore props.
    expect(screen.getByText("35 row(s)")).toBeInTheDocument();
    expect(screen.getByText("Page 2 of 4")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Go to next page" }));
    expect(setCurrentPage).toHaveBeenCalledWith(3);
  });

  it("renders no-data state without pagination when there are no rows", () => {
    render(<DataTable table={makeTable({ rows: [], total: 0 })} />);

    expect(screen.getByText("No data to display")).toBeInTheDocument();
    expect(screen.getByText("This table is empty for the time being.")).toBeInTheDocument();
    expect(screen.queryByText(/Page \d+ of/)).toBeNull();

    const message = screen.getByText("No data to display");
    const styledBox = message.parentElement as HTMLElement;
    expect(styledBox.style.position).toBe("absolute");
    expect(styledBox.style.zIndex).toBe("1");
  });

  it("renders skeleton rows and spinner while loading without pagination", () => {
    const { container } = render(
      <DataTable
        table={makeTable({
          isLoading: true,
          pageSize: 3,
          rows: [{ id: "1", original: { id: 1, name: "Should not show" } }],
        })}
      />
    );

    const skeletonRows = container.querySelectorAll('tr[aria-hidden="true"]');
    expect(skeletonRows).toHaveLength(3);
    expect(screen.queryByText("Should not show")).toBeNull();
    expect(screen.queryByText("No data to display")).toBeNull();
    expect(screen.queryByText(/Page \d+ of/)).toBeNull();
    expect(container.querySelector("svg.animate-spin")).not.toBeNull();
    expect(skeletonRows[0].querySelectorAll("td")).toHaveLength(1);
  });

  it("renders at least one skeleton row even when pageSize is zero", () => {
    const { container } = render(<DataTable table={makeTable({ isLoading: true, pageSize: 0 })} />);
    expect(container.querySelectorAll('tr[aria-hidden="true"]')).toHaveLength(1);
  });

  it("renders nothing inside placeholder header cells", () => {
    const columns = [makeColumn({ id: "a", header: "Alpha" }), makeColumn({ id: "b", header: "Beta" })];
    render(
      <DataTable
        table={makeTable({
          columns,
          placeholderHeaderIds: ["a"],
        })}
      />
    );

    expect(screen.getByText("Beta")).toBeInTheDocument();
    expect(screen.queryByText("Alpha")).toBeNull();
  });

  it("applies sticky positioning and offsets to pinned columns when horizontally overflowing", () => {
    const columns = [
      makeColumn({ id: "plain", header: "Plain", pinned: false }),
      makeColumn({ id: "left-mid", header: "Left mid", pinned: "left", start: 10 }),
      makeColumn({ id: "left-last", header: "Left last", pinned: "left", isLastLeft: true, start: 40 }),
      makeColumn({ id: "right-mid", header: "Right mid", pinned: "right", after: 30 }),
      makeColumn({ id: "right-first", header: "Right first", pinned: "right", isFirstRight: true, after: 60 }),
    ];
    const table = makeTable({ columns });

    const { container } = render(<DataTable table={table} />);
    const tableEl = screen.getByRole("table");
    const outerContainer = tableEl.closest("#data-table")?.firstElementChild as HTMLElement;

    // Simulate horizontal + vertical overflow before resize re-check.
    Object.defineProperty(tableEl, "offsetWidth", { value: 1400, configurable: true });
    Object.defineProperty(tableEl, "offsetHeight", { value: 900, configurable: true });
    Object.defineProperty(outerContainer, "clientWidth", { value: 600, configurable: true });
    Object.defineProperty(outerContainer, "clientHeight", { value: 300, configurable: true });

    act(() => {
      window.dispatchEvent(new Event("resize"));
    });

    const findHeader = (text: string) => screen.getByText(text).closest("th") as HTMLElement;

    expect(findHeader("Left last").style.position).toBe("sticky");
    expect(findHeader("Left last").style.left).toBe("40px");
    expect(findHeader("Left last").style.zIndex).toBe("1");
    expect(findHeader("Left mid").style.position).toBe("sticky");
    expect(findHeader("Left mid").style.left).toBe("10px");
    expect(findHeader("Right first").style.position).toBe("sticky");
    expect(findHeader("Right first").style.right).toBe("60px");
    expect(findHeader("Right mid").style.position).toBe("sticky");
    expect(findHeader("Right mid").style.right).toBe("30px");
    expect(findHeader("Plain").style.position).toBe("relative");
    expect(findHeader("Plain").style.left).toBe("");

    // No-data overlay also reacts to horizontal overflow.
    expect(container.querySelectorAll("tbody tr").length).toBeGreaterThan(0);
  });

  it("switches no-data overlay positioning when horizontal overflow is active", async () => {
    vi.useFakeTimers();
    render(<DataTable table={makeTable({ rows: [] })} />);

    const tableEl = screen.getByRole("table");
    const outerContainer = tableEl.closest("#data-table")?.firstElementChild as HTMLElement;
    Object.defineProperty(tableEl, "offsetWidth", { value: 1200, configurable: true });
    Object.defineProperty(outerContainer, "clientWidth", { value: 500, configurable: true });

    const message = screen.getByText("No data to display").parentElement as HTMLElement;
    expect(message.style.position).toBe("absolute");
    expect(message.style.zIndex).toBe("1");

    act(() => {
      vi.advanceTimersByTime(100);
    });

    expect(message.style.position).toBe("sticky");
    expect(message.style.zIndex).toBe("2");
  });

  it("cleans up resize listener and timeout when dependencies change or on unmount", () => {
    vi.useFakeTimers();
    const addSpy = vi.spyOn(window, "addEventListener");
    const removeSpy = vi.spyOn(window, "removeEventListener");

    const { rerender, unmount } = render(<DataTable table={makeTable({ pageSize: 10 })} />);
    const timeoutSpy = vi.spyOn(globalThis, "clearTimeout");

    rerender(<DataTable table={makeTable({ pageSize: 20 })} />);
    unmount();

    expect(addSpy).toHaveBeenCalledWith("resize", expect.any(Function));
    expect(removeSpy).toHaveBeenCalledWith("resize", expect.any(Function));
    expect(timeoutSpy).toHaveBeenCalled();
  });

  it("renders empty header list gracefully when table has no columns", () => {
    const { container } = render(<DataTable table={makeTable({ columns: [], rows: [] })} />);
    const tbody = container.querySelector("tbody") as HTMLElement;
    expect(within(tbody).getByText("No data to display")).toBeInTheDocument();
  });
});
