import { useState } from "react";
import { useTranslate } from "@refinedev/core";
import { TrendingDown, TrendingUp } from "lucide-react";

import { Badge } from "../../ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "../../ui/card";
import { Tabs, TabsList, TabsTrigger } from "../../ui/tabs";
import { DOWN_COLOR, UP_COLOR } from "../../../constants";
import { useCurrencyFormat } from "../../../hooks/useCurrencyFormat";
import type { ISummary } from "../../../interfaces";

type SummaryKey = "balance" | "expense" | "income";

const METRICS: SummaryKey[] = ["balance", "expense", "income"];

const ACTIVE_METRIC_LABELS: Record<SummaryKey, { key: string; fallback: string }> = {
  balance: { key: "panel.periodSummary.netBalance", fallback: "Net Balance" },
  expense: { key: "panel.periodSummary.totalExpense", fallback: "Total Expense" },
  income: { key: "panel.periodSummary.totalIncome", fallback: "Total Income" },
};

export const PeriodSummaryCard = ({
  total,
  difference,
  locale,
  currency,
  transactionCount,
  accountName,
}: {
  total: ISummary;
  difference: ISummary;
  locale: string;
  currency: string;
  transactionCount: number;
  accountName?: string;
}) => {
  const translate = useTranslate();
  const currencyFormat = useCurrencyFormat(locale, currency);
  const percentFormat = (value: number) =>
    `${value.toLocaleString(locale, { maximumFractionDigits: 1, minimumFractionDigits: 1 })}%`;
  const [activeMetric, setActiveMetric] = useState<SummaryKey>("balance");

  const activeTotal = total[activeMetric] ?? 0;
  const activeDifference = difference[activeMetric] ?? 0;
  const activeLabelConfig = ACTIVE_METRIC_LABELS[activeMetric];
  const activeLabel = translate(activeLabelConfig.key, activeLabelConfig.fallback);

  const totalIncome = total.income ?? 0;
  const totalExpense = total.expense ?? 0;
  const ratioTotal = totalIncome + totalExpense;
  const incomeRatio = ratioTotal > 0 ? (totalIncome / ratioTotal) * 100 : 0;
  const expenseRatio = ratioTotal > 0 ? (totalExpense / ratioTotal) * 100 : 0;
  const retained = totalIncome > 0 ? ((totalIncome - totalExpense) / totalIncome) * 100 : 0;
  const retainedLabel = retained.toLocaleString(locale, { maximumFractionDigits: 1, minimumFractionDigits: 1 });

  return (
    <Card className="h-full" data-testid="period-summary-card">
      <Tabs
        value={activeMetric}
        onValueChange={(next) => setActiveMetric(next as SummaryKey)}
        className="flex h-full flex-col gap-5"
      >
        <CardHeader className="flex flex-row items-start justify-between gap-2">
          <CardTitle className="text-[22px] leading-[1.25] font-normal">
            {translate("panel.periodSummary.title", "Monthly Summary")}
          </CardTitle>
          <span className="max-w-[45%] truncate text-xs text-muted-foreground">
            {accountName ?? translate("panel.account.all", "All accounts")}
          </span>
        </CardHeader>

        <CardContent className="flex flex-1 flex-col gap-5">
          <TabsList className="grid h-auto w-full grid-cols-3 gap-1 bg-background p-1">
            {METRICS.map((metric) => {
              const label = translate(`panel.periodSummary.${metric}`, metric);
              return (
                <TabsTrigger
                  key={metric}
                  value={metric}
                  aria-label={label}
                  className="h-auto flex-col items-start gap-0.5 px-3 py-2 text-left data-[state=active]:bg-primary data-[state=active]:text-primary-foreground"
                >
                  <span className="text-xs font-medium opacity-80">{label}</span>
                  <span className="text-sm font-bold tabular-nums">{currencyFormat(total[metric] ?? 0)}</span>
                </TabsTrigger>
              );
            })}
          </TabsList>

          <div className="flex flex-1 flex-col justify-between gap-4 rounded-md border bg-background p-4">
            <div className="flex items-end justify-between gap-4">
              <div className="min-w-0">
                <span className="text-xs tracking-wider text-muted-foreground uppercase">{activeLabel}</span>
                <p data-testid="monthly-value" className="mt-1 text-4xl leading-none font-normal tabular-nums">
                  {currencyFormat(activeTotal)}
                </p>
                <p className="mt-2 text-xs text-muted-foreground">
                  {translate(
                    "panel.periodSummary.transactions",
                    { count: transactionCount },
                    "{count} transactions recorded this month"
                  )}
                </p>
              </div>
              <div className="shrink-0 text-right">
                <Badge
                  data-testid="monthly-diff"
                  variant="outline"
                  className="border-primary/40 bg-accent text-accent-foreground tabular-nums"
                  style={{ color: activeDifference >= 0 ? UP_COLOR : DOWN_COLOR }}
                >
                  {activeDifference >= 0 ? <TrendingUp className="size-3" /> : <TrendingDown className="size-3" />}
                  {activeDifference >= 0 ? "+" : ""}
                  {percentFormat(activeDifference * 100)}
                </Badge>
                <p className="mt-1 text-xs text-muted-foreground">
                  {translate("panel.periodSummary.vsPreviousMonth", "vs previous month")}
                </p>
              </div>
            </div>

            <div className="flex flex-col gap-1.5 border-t pt-3">
              <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                <span>{translate("panel.periodSummary.incomeExpenseRatio", "Income vs Expense Ratio")}</span>
                <span className="tabular-nums text-foreground">
                  {translate("panel.periodSummary.netRetained", { percent: retainedLabel }, "{percent}% net retained")}
                </span>
              </div>
              <div className="flex h-2 overflow-hidden rounded-full bg-muted">
                <div className="h-full bg-[#FCBB00] transition-all" style={{ width: `${incomeRatio}%` }} />
                <div className="h-full bg-primary transition-all" style={{ width: `${expenseRatio}%` }} />
              </div>
            </div>
          </div>
        </CardContent>
      </Tabs>
    </Card>
  );
};
