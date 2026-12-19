import { useMemo } from "react";
import { useTranslate } from "@refinedev/core";
import { BarChart3 } from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "../../ui/card";
import { Tooltip, TooltipContent, TooltipTrigger } from "../../ui/tooltip";
import { ITEM_TYPES, type ItemType } from "../../../constants";
import { useCurrencyFormat } from "../../../hooks/useCurrencyFormat";
import type { IItem } from "../../../interfaces";

const SEGMENT_COLORS = ["#818CF8", "#6366F1", "#3080FF", "#FCBB00", "#F99C00", "#8D54FF", "#FB7185", "#A78BFA"];
const OTHERS_COLOR = "#94A3B8";
const OTHERS_KEY = "__others__";
const TOP_ITEMS_PER_TYPE = 7;

interface Segment {
  key: string;
  label: string;
  value: number;
}

const DistributionRow = ({
  label,
  total,
  segments,
  colorByKey,
  currencyFormat,
}: {
  label: string;
  total: number;
  segments: Segment[];
  colorByKey: Map<string, string>;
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
          <Tooltip key={segment.key}>
            <TooltipTrigger asChild>
              <button
                type="button"
                aria-label={`${segment.label}: ${currencyFormat(segment.value)}`}
                className="h-full min-w-1 transition-opacity hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                style={{ width: `${share}%`, backgroundColor: colorByKey.get(segment.key) }}
              />
            </TooltipTrigger>
            <TooltipContent className="border border-primary/40 bg-card text-card-foreground">
              <p className="font-bold">{segment.label}</p>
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
  const othersLabel = translate("panel.monthStats.others", "Others");

  const { byType, totals, legendItems, colorByKey } = useMemo(() => {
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

    const segmentsByType = Object.fromEntries(
      ITEM_TYPES.map((type) => {
        const entries = Array.from(grouped.entries())
          .map(([description, values]) => ({ description, value: values[type] }))
          .filter((entry) => entry.value > 0)
          .sort((left, right) => right.value - left.value || left.description.localeCompare(right.description));

        const segments: Segment[] = entries
          .slice(0, TOP_ITEMS_PER_TYPE)
          .map(({ description, value }) => ({ key: description, label: description, value }));

        const othersValue = entries.slice(TOP_ITEMS_PER_TYPE).reduce((sum, entry) => sum + entry.value, 0);
        if (othersValue > 0) {
          segments.push({ key: OTHERS_KEY, label: othersLabel, value: othersValue });
        }

        return [type, segments];
      })
    ) as Record<ItemType, Segment[]>;

    const legend: { key: string; label: string }[] = [];
    const seen = new Set<string>();
    ITEM_TYPES.forEach((type) => {
      segmentsByType[type].forEach((segment) => {
        if (!seen.has(segment.key)) {
          seen.add(segment.key);
          legend.push({ key: segment.key, label: segment.label });
        }
      });
    });

    const colors = new Map<string, string>();
    let colorIndex = 0;
    legend.forEach(({ key }) => {
      if (key === OTHERS_KEY) {
        colors.set(key, OTHERS_COLOR);
      } else {
        colors.set(key, SEGMENT_COLORS[colorIndex % SEGMENT_COLORS.length]);
        colorIndex += 1;
      }
    });

    return {
      byType: segmentsByType,
      totals: typeTotals,
      legendItems: legend,
      colorByKey: colors,
    };
  }, [tableData, othersLabel]);

  return (
    <Card className="h-full w-full min-w-0">
      <CardHeader>
        <CardTitle className="text-[22px] leading-[1.25] font-normal">
          {translate("panel.monthStats.title", "Breakdown by Description")}
        </CardTitle>
      </CardHeader>

      <CardContent className="flex flex-1 flex-col justify-between gap-5">
        {legendItems.length === 0 ? (
          <div className="flex min-h-[220px] flex-col items-center justify-center gap-3 text-center">
            <BarChart3 className="size-9 text-muted-foreground" />
            <p className="text-sm text-muted-foreground">
              {translate("panel.monthStats.empty", "No transactions to display.")}
            </p>
          </div>
        ) : (
          <>
            <div className="flex flex-col gap-5 py-1">
              {totals.EXPENSE > 0 && (
                <DistributionRow
                  label={translate("panel.monthStats.expensesByDescription", "Expenses by Description")}
                  total={totals.EXPENSE}
                  segments={byType.EXPENSE}
                  colorByKey={colorByKey}
                  currencyFormat={currencyFormat}
                />
              )}
              {totals.INCOME > 0 && (
                <DistributionRow
                  label={translate("panel.monthStats.incomeByDescription", "Income by Description")}
                  total={totals.INCOME}
                  segments={byType.INCOME}
                  colorByKey={colorByKey}
                  currencyFormat={currencyFormat}
                />
              )}
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t pt-3">
              {legendItems.map((item) => (
                <span key={item.key} className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <span
                    className="size-2.5 shrink-0 rounded-xs"
                    style={{ backgroundColor: colorByKey.get(item.key) }}
                  />
                  {item.label}
                </span>
              ))}
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
};
