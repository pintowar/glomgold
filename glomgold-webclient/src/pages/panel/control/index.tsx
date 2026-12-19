import { useCallback, useMemo } from "react";
import { useCustom } from "@refinedev/core";
import dayjs from "dayjs";
import { Loader2 } from "lucide-react";

import { MonthItemsCard } from "@/components/panel/control/MonthItemsCard";
import { MonthStatsCard } from "@/components/panel/control/MonthStatsCard";
import { PeriodNavigationCard } from "@/components/panel/control/PeriodNavigationCard";
import { PeriodSummaryCard } from "@/components/panel/control/PeriodSummaryCard";
import type { PanelItem } from "@/components/panel/control/types";
import { PANEL_QUERY_KEYS, PANEL_URLS, PERIOD_FORMAT } from "@/constants";
import { useIdentityDefaults } from "@/hooks/useIdentityDefaults";
import { usePanelAccounts } from "@/hooks/usePanelAccounts";
import { usePanelSearchParams } from "@/hooks/usePanelSearchParams";
import type { IItem, ISummary } from "@/interfaces";

interface ControlPanelData {
  items: IItem[];
  stats: IItem[];
  total: ISummary;
  diff: ISummary;
}

const PERIOD_PARAM = "period";
const DESC_PARAM = "desc";
const ACCOUNT_PARAM = "account";

const toFiniteNumber = (value: unknown): number =>
  typeof value === "number" && Number.isFinite(value) ? value : 0;

/** The API returns nullable/null-omitted sums for periods without items. */
const normalizeSummary = (summary?: Partial<ISummary> | null): ISummary => ({
  expense: toFiniteNumber(summary?.expense),
  income: toFiniteNumber(summary?.income),
  balance: toFiniteNumber(summary?.balance),
});

export const ControlPanel = () => {
  const { locale, currency, symbol } = useIdentityDefaults();
  const { accounts, isLoading: isLoadingAccounts } = usePanelAccounts();
  const { searchParams, updateSearchParams } = usePanelSearchParams();

  const period = searchParams.get(PERIOD_PARAM) ?? dayjs().format(PERIOD_FORMAT);
  const desc = searchParams.get(DESC_PARAM) ?? "";
  const accountParam = searchParams.get(ACCOUNT_PARAM);

  // Default selection is the first account (backend returns them ordered by id asc).
  const accountId = useMemo(() => {
    if (accountParam) return Number(accountParam);
    return accounts.length > 0 ? accounts[0].id : undefined;
  }, [accountParam, accounts]);

  const accountName = useMemo(
    () => accounts.find((account) => account.id === accountId)?.name,
    [accounts, accountId]
  );

  const formattedPeriod = useMemo(() => dayjs(period, PERIOD_FORMAT).format(PERIOD_FORMAT), [period]);

  const {
    query: { isLoading },
    result,
  } = useCustom<ControlPanelData>({
    url: PANEL_URLS.panel,
    method: "get",
    config: { query: { period: formattedPeriod, accountId } },
    queryOptions: {
      enabled: !isLoadingAccounts,
      queryKey: [PANEL_QUERY_KEYS.control, formattedPeriod, accountId],
    },
  });

  const totalSummary = useMemo(() => normalizeSummary(result?.data?.total), [result?.data?.total]);
  const diffSummary = useMemo(() => normalizeSummary(result?.data?.diff), [result?.data?.diff]);

  const tableData = useMemo<PanelItem[]>(
    () =>
      (result?.data?.items ?? []).map(({ id, description, value, itemType, origin, categoryId }) => ({
        key: id,
        description,
        itemType,
        value,
        origin,
        categoryId,
      })),
    [result?.data?.items]
  );

  const onCurrentPeriodChange = useCallback(
    (next: string) => updateSearchParams({ [PERIOD_PARAM]: next }),
    [updateSearchParams]
  );
  const onDescChange = useCallback(
    (next: string) => updateSearchParams({ [DESC_PARAM]: next || undefined }),
    [updateSearchParams]
  );
  const onAccountChange = useCallback(
    (next: number) => updateSearchParams({ [ACCOUNT_PARAM]: `${next}` }),
    [updateSearchParams]
  );

  return (
    <div className="relative flex min-w-0 flex-col gap-6">
      {isLoading && (
        <div className="absolute inset-0 z-10 flex items-start justify-center bg-background/60 pt-24">
          <Loader2 className="size-6 animate-spin" />
        </div>
      )}

      <PeriodNavigationCard
        value={formattedPeriod}
        onValueChange={onCurrentPeriodChange}
        locale={locale}
        accounts={accounts}
        accountId={accountId}
        onAccountChange={onAccountChange}
      />

      <div className="grid min-w-0 gap-6 lg:grid-cols-12">
        <div className="min-w-0 lg:col-span-5">
          <PeriodSummaryCard
            total={totalSummary}
            difference={diffSummary}
            locale={locale}
            currency={currency}
            transactionCount={tableData.length}
            accountName={accountName}
          />
        </div>
        <div className="min-w-0 lg:col-span-7">
          <MonthStatsCard tableData={result?.data?.stats ?? []} locale={locale} currency={currency} />
        </div>
      </div>

      <MonthItemsCard
        formattedPeriod={formattedPeriod}
        accountId={accountId}
        initialSearch={desc}
        onSearchChange={onDescChange}
        tableData={tableData}
        locale={locale}
        currency={currency}
        symbol={symbol}
      />
    </div>
  );
};
