import { Link } from "react-router";
import { useTranslate } from "@refinedev/core";

import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../../ui/table";
import { EXPENSE_COLOR, INCOME_COLOR } from "../../../constants";
import { useCurrencyFormat } from "../../../hooks/useCurrencyFormat";

interface SummaryTableProps {
  year: string;
  locale: string;
  currency: string;
  columns: string[];
  rowIndex: string[];
  data: number[][];
  rowSummary: number[];
  colSummary: number[];
  total: number;
}

interface SummaryCellProps {
  value: number | undefined;
  year: string;
  formatCurrency: (value: number) => string;
  month?: number;
  description?: string;
}

const SummaryCell = ({
  value,
  year,
  formatCurrency,
  month,
  description,
}: Readonly<SummaryCellProps>) => {
  if (!value) return null;
  const color = value > 0 ? INCOME_COLOR : EXPENSE_COLOR;
  const label = formatCurrency(Math.abs(value));
  if (month && description) {
    const period = `${year}-${String(month).padStart(2, "0")}`;
    return (
      <Link style={{ color }} to={`/panel?period=${period}&desc=${encodeURIComponent(description)}`}>
        {label}
      </Link>
    );
  }
  return <span style={{ color }}>{label}</span>;
};

export const SummaryTable = ({
  year,
  locale,
  currency,
  columns,
  rowIndex,
  data,
  rowSummary,
  colSummary,
  total,
}: SummaryTableProps) => {
  const translate = useTranslate();
  const formatCurrency = useCurrencyFormat(locale, currency);
  const totalLabel = translate("panel.report.total", "Total");

  return (
    <div className="overflow-x-auto">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead />
            {columns.map((column) => (
              <TableHead key={column}>{column}</TableHead>
            ))}
            <TableHead>{totalLabel}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rowIndex.map((description, row) => (
            <TableRow key={`${description}-${row}`}>
              <TableCell>{description}</TableCell>
              {columns.map((column, index) => (
                <TableCell key={column}>
                  <SummaryCell
                    value={data[row]?.[index]}
                    month={index + 1}
                    description={description}
                    year={year}
                    formatCurrency={formatCurrency}
                  />
                </TableCell>
              ))}
              <TableCell>
                <SummaryCell value={colSummary[row]} year={year} formatCurrency={formatCurrency} />
              </TableCell>
            </TableRow>
          ))}
          <TableRow>
            <TableCell className="font-semibold">{totalLabel}</TableCell>
            {columns.map((column, index) => (
              <TableCell key={column}>
                <SummaryCell value={rowSummary[index]} year={year} formatCurrency={formatCurrency} />
              </TableCell>
            ))}
            <TableCell className="font-semibold">
              <SummaryCell value={total} year={year} formatCurrency={formatCurrency} />
            </TableCell>
          </TableRow>
        </TableBody>
      </Table>
    </div>
  );
};
