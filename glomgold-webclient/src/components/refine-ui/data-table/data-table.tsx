"use client";

import type { HttpError, BaseRecord } from "@refinedev/core";
import type { UseTableReturnType } from "@refinedev/react-table";
import type { Column } from "@tanstack/react-table";
import { flexRender } from "@tanstack/react-table";
import { Loader2 } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { DataTablePagination } from "@/components/refine-ui/data-table/data-table-pagination";
import { cn } from "@/lib/utils";

type DataTableProps<TData extends BaseRecord> = {
  table: UseTableReturnType<TData, HttpError>;
};

type OverflowState = {
  horizontal: boolean;
  vertical: boolean;
};

const getSkeletonKeys = (pageSize: number) =>
  Array.from({ length: Math.max(1, pageSize) }, (_, index) => `skeleton-row-${index}`);

export function DataTable<TData extends BaseRecord>({
  table,
}: Readonly<DataTableProps<TData>>) {
  const {
    reactTable: { getHeaderGroups, getRowModel, getAllColumns },
    refineCore: {
      tableQuery,
      currentPage,
      setCurrentPage,
      pageCount,
      pageSize,
      setPageSize,
    },
  } = table;

  const columns = getAllColumns();
  const leafColumns = table.reactTable.getAllLeafColumns();
  const isLoading = tableQuery.isLoading;

  const tableContainerRef = useRef<HTMLDivElement>(null);
  const tableRef = useRef<HTMLTableElement>(null);
  const [isOverflowing, setIsOverflowing] = useState({
    horizontal: false,
    vertical: false,
  });

  useEffect(() => {
    const checkOverflow = () => {
      if (tableRef.current && tableContainerRef.current) {
        const table = tableRef.current;
        const container = tableContainerRef.current;

        const horizontalOverflow = table.offsetWidth > container.clientWidth;
        const verticalOverflow = table.offsetHeight > container.clientHeight;

        setIsOverflowing({
          horizontal: horizontalOverflow,
          vertical: verticalOverflow,
        });
      }
    };

    checkOverflow();

    // Check on window resize
    window.addEventListener("resize", checkOverflow);

    // Check when table data changes
    const timeoutId = setTimeout(checkOverflow, 100);

    return () => {
      window.removeEventListener("resize", checkOverflow);
      clearTimeout(timeoutId);
    };
  }, [tableQuery.data?.data, pageSize]);

  const rowModelRows = getRowModel().rows;
  let tableBody: ReactNode;
  if (isLoading) {
    tableBody = (
      <>
        {getSkeletonKeys(pageSize).map((rowKey) => (
          <TableRow key={rowKey} aria-hidden="true">
            {leafColumns.map((column) => (
              <TableCell
                key={`${rowKey}-${column.id}`}
                style={{
                  ...getCommonStyles({
                    column,
                    isOverflowing: isOverflowing,
                  }),
                }}
                className={cn("truncate")}
              >
                <div className="h-8" />
              </TableCell>
            ))}
          </TableRow>
        ))}
        <TableRow>
          <TableCell
            colSpan={columns.length}
            className={cn("absolute", "inset-0", "pointer-events-none")}
          >
            <Loader2
              className={cn(
                "absolute",
                "top-1/2",
                "left-1/2",
                "animate-spin",
                "text-primary",
                "h-8",
                "w-8",
                "-translate-x-1/2",
                "-translate-y-1/2"
              )}
            />
          </TableCell>
        </TableRow>
      </>
    );
  } else if (rowModelRows?.length) {
    tableBody = rowModelRows.map((row) => {
      return (
        <TableRow
          key={row.original?.id ?? row.id}
          data-row-id={row.original?.id ?? row.id}
          data-state={row.getIsSelected() && "selected"}
        >
          {row.getVisibleCells().map((cell) => {
            return (
              <TableCell
                key={cell.id}
                style={{
                  ...getCommonStyles({
                    column: cell.column,
                    isOverflowing: isOverflowing,
                  }),
                }}
              >
                <div className="truncate">
                  {flexRender(
                    cell.column.columnDef.cell,
                    cell.getContext()
                  )}
                </div>
              </TableCell>
            );
          })}
        </TableRow>
      );
    });
  } else {
    tableBody = (
      <DataTableNoData
        isOverflowing={isOverflowing}
        columnsLength={columns.length}
      />
    );
  }

  return (
    <div id="data-table" className={cn("flex", "w-full", "min-w-0", "max-w-full", "flex-1", "flex-col", "gap-4")}>
      <div ref={tableContainerRef} className={cn("min-w-0", "max-w-full", "overflow-hidden", "rounded-md", "border")}>
        <Table ref={tableRef} style={{ tableLayout: "fixed", width: "100%" }}>
          <TableHeader>
            {getHeaderGroups().map((headerGroup) => (
              <TableRow key={headerGroup.id}>
                {headerGroup.headers.map((header) => {
                  const isPlaceholder = header.isPlaceholder;

                  return (
                    <TableHead
                      key={header.id}
                      style={{
                        ...getCommonStyles({
                          column: header.column,
                          isOverflowing: isOverflowing,
                        }),
                      }}
                    >
                      {isPlaceholder ? null : (
                        <div className={cn("flex", "items-center", "gap-1")}>
                          {flexRender(
                            header.column.columnDef.header,
                            header.getContext()
                          )}
                        </div>
                      )}
                    </TableHead>
                  );
                })}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody className="relative">{tableBody}</TableBody>
        </Table>
      </div>
      {!isLoading && rowModelRows?.length > 0 && (
        <DataTablePagination
          currentPage={currentPage}
          pageCount={pageCount}
          setCurrentPage={setCurrentPage}
          pageSize={pageSize}
          setPageSize={setPageSize}
          total={tableQuery.data?.total}
        />
      )}
    </div>
  );
}

function DataTableNoData({
  isOverflowing,
  columnsLength,
}: Readonly<{
  isOverflowing: OverflowState;
  columnsLength: number;
}>) {
  return (
    <TableRow className="hover:bg-transparent">
      <TableCell
        colSpan={columnsLength}
        className={cn("relative", "text-center")}
        style={{ height: "490px" }}
      >
        <div
          className={cn(
            "absolute",
            "inset-0",
            "flex",
            "flex-col",
            "items-center",
            "justify-center",
            "gap-2",
            "bg-background"
          )}
          style={{
            position: isOverflowing.horizontal ? "sticky" : "absolute",
            left: "50%",
            transform: "translateX(-50%)",
            zIndex: isOverflowing.horizontal ? 2 : 1,
            width: isOverflowing.horizontal ? "fit-content" : "100%",
            minWidth: "300px",
          }}
        >
          <div className={cn("text-lg", "font-semibold", "text-foreground")}>
            No data to display
          </div>
          <div className={cn("text-sm", "text-muted-foreground")}>
            This table is empty for the time being.
          </div>
        </div>
      </TableCell>
    </TableRow>
  );
}

function getPinnedBoxShadow<TData>(
  column: Column<TData>,
  horizontal: boolean
): string | undefined {
  if (!horizontal) return undefined;
  const isPinned = column.getIsPinned();
  if (isPinned === "left" && column.getIsLastColumn("left")) {
    return "-4px 0 4px -4px var(--border) inset";
  }
  if (isPinned === "right" && column.getIsFirstColumn("right")) {
    return "4px 0 4px -4px var(--border) inset";
  }
  return undefined;
}

function getPinnedState<TData>(column: Column<TData>, horizontal: boolean) {
  const isPinned = column.getIsPinned();
  const isSticky = horizontal && isPinned !== false;
  return {
    left: horizontal && isPinned === "left" ? `${column.getStart("left")}px` : undefined,
    right: horizontal && isPinned === "right" ? `${column.getAfter("right")}px` : undefined,
    position: isSticky ? ("sticky" as const) : ("relative" as const),
    background: isSticky ? "var(--card)" : "",
    zIndex: isSticky ? 1 : 0,
  };
}

const getPinnedRadius = (horizontal: boolean, isPinnedSide: boolean) =>
  horizontal && isPinnedSide ? "var(--radius)" : undefined;

function getCommonStyles<TData>({
  column,
  isOverflowing,
}: Readonly<{
  column: Column<TData>;
  isOverflowing: OverflowState;
}>): React.CSSProperties {
  const horizontal = isOverflowing.horizontal;
  const isPinned = column.getIsPinned();
  return {
    ...getPinnedState(column, horizontal),
    boxShadow: getPinnedBoxShadow(column, horizontal),
    borderTopRightRadius: getPinnedRadius(horizontal, isPinned === "right"),
    borderBottomRightRadius: getPinnedRadius(horizontal, isPinned === "right"),
    borderTopLeftRadius: getPinnedRadius(horizontal, isPinned === "left"),
    borderBottomLeftRadius: getPinnedRadius(horizontal, isPinned === "left"),
    opacity: 1,
    width: column.getSize(),
  };
}

DataTable.displayName = "DataTable";
