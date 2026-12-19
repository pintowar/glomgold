import { useMemo } from "react";
import { useTranslate } from "@refinedev/core";
import { BarChart3 } from "lucide-react";

import { Badge } from "../../ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "../../ui/card";
import { Tooltip, TooltipContent, TooltipTrigger } from "../../ui/tooltip";
import { ITEM_TYPES, type ItemType } from "../../../constants";
import { useCurrencyFormat } from "../../../hooks/useCurrencyFormat";
import type { IItem } from "../../../interfaces";

const SEGMENT_COLORS = ["#818CF8", "#6366F1", "#3080FF", "#FCBB00", "#F99C00", "#8D54FF", "#FB7185", "#A78BFA"];

interface Segment {
  description: string;
  value: number;
}

const DistributionRow = ({
  label,
  total,
  segments,
  colorByDescription,
  currencyFormat,
}: {
  label: string;
  total: number;
  segments: Segment[];
  colorByDescription: Map<string, string>;
  currencyFormat: (value: number) => string;
}) => (
  <div className="flex flex-col gap-2">
    <div className="flex items-center justify-between gap-3">
      <span className="text-sm font-medium">{label}</span>
      <span className="text-sm font-bold tabular-nums">{currencyFormat(total)}</span>
    </div>
    <div className="flex h-8 overflow-hidden rounded-md bg-muted">
      {segments.map((segment) => {
        const share = total > 0 ? (segment.value / total) * 100 : 0;
        return (
          <Tooltip key={segment.description}>
            <TooltipTrigger asChild>
              <button
                type="button"
                aria-label={`${segment.description}: ${currencyFormat(segment.value)}`}
                className="h-full min-w-1 transition-opacity hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                style={{ width: `${share}%`, backgroundColor: colorByDescription.get(segment.description) }}
              />
            </TooltipTrigger>
            <TooltipContent className="border border-primary/40 bg-card text-card-foreground">
              <p className="font-bold">{segment.description}</p>
              <p className="tabular-nums text-muted-foreground">
                {currencyFormat(segment.value)} · {share.toLocaleString(undefined, { maximumFractionDigits: 1 })}%
              </p>
            </TooltipContent>
          </Tooltip>
        );
      })}
    </div>
  </div>
);

export const MonthStatsCard = ({
  tableData,
  locale,
  currency,
}: {
  tableData: IItem[];
  locale: string;
  currency: string;
}) => {
  const translate = useTranslate();
  const currencyFormat = useCurrencyFormat(locale, currency);

  const { byType, totals, descriptions, colorByDescription } = useMemo(() => {
    const grouped = new Map<string, Record<ItemType, number>>();
    const typeTotals: Record<ItemType, number> = { EXPENSE: 0, INCOME: 0 };

    tableData.forEach((item) => {
      const current = grouped.get(item.description) ?? { EXPENSE: 0, INCOME: 0 };
      // Stats are signed for expenses; distribution totals always represent magnitudes.
      const value = Math.abs(item.value);
      current[item.itemType] += value;
      grouped.set(item.description, current);
      typeTotals[item.itemType] += value;
    });

    const sortedDescriptions = Array.from(grouped.entries())
      .sort(([, left], [, right]) => right.EXPENSE + right.INCOME - (left.EXPENSE + left.INCOME))
      .map(([description]) => description);

    const segmentsByType = Object.fromEntries(
      ITEM_TYPES.map((type) => [
        type,
        sortedDescriptions
          .map((description) => ({ description, value: grouped.get(description)?.[type] ?? 0 }))
          .filter((segment) => segment.value > 0),
      ])
    ) as Record<ItemType, Segment[]>;

    return {
      byType: segmentsByType,
      totals: typeTotals,
      descriptions: sortedDescriptions,
      colorByDescription: new Map(
        sortedDescriptions.map((description, index) => [description, SEGMENT_COLORS[index % SEGMENT_COLORS.length]])
      ),
    };
  }, [tableData]);

  return (
    <Card className="h-full w-full min-w-0">
      <CardHeader className="flex flex-row items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <CardTitle className="text-[22px] leading-[1.25] font-normal">
            {translate("panel.monthStats.title", "Breakdown by Description")}
          </CardTitle>
          <p className="text-xs text-muted-foreground">
            {translate(
              "panel.monthStats.description",
              "Hover any segment to inspect description share and exact total."
            )}
          </p>
        </div>
        <Badge variant="outline" className="border-primary/30 bg-accent text-accent-foreground">
          {translate("panel.monthStats.stackedDistribution", "Stacked Distribution")}
        </Badge>
      </CardHeader>

      <CardContent className="flex flex-1 flex-col justify-between gap-5">
        {descriptions.length === 0 ? (
          <div className="flex min-h-[220px] flex-col items-center justify-center gap-3 text-center">
            <BarChart3 className="size-9 text-muted-foreground" />
            <p className="text-sm text-muted-foreground">
              {translate("panel.monthStats.empty", "No transactions to display.")}
            </p>
          </div>
        ) : (
          <>
            <div className="flex flex-col gap-5 py-1">
              <DistributionRow
                label={translate("panel.monthStats.expensesByDescription", "Expenses by Description")}
                total={totals.EXPENSE}
                segments={byType.EXPENSE}
                colorByDescription={colorByDescription}
                currencyFormat={currencyFormat}
              />
              <DistributionRow
                label={translate("panel.monthStats.incomeByDescription", "Income by Description")}
                total={totals.INCOME}
                segments={byType.INCOME}
                colorByDescription={colorByDescription}
                currencyFormat={currencyFormat}
              />
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t pt-3">
              {descriptions.map((description) => (
                <span key={description} className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <span
                    className="size-2.5 shrink-0 rounded-xs"
                    style={{ backgroundColor: colorByDescription.get(description) }}
                  />
                  {description}
                </span>
              ))}
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
};
