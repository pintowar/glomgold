import dayjs from "dayjs";
import { useTranslate } from "@refinedev/core";
import { ChevronLeft, ChevronRight } from "lucide-react";

import { MonthPicker } from "../../common/period-pickers";
import { Button } from "../../ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../../ui/select";
import type { IAccount } from "../../../interfaces";

interface PeriodNavigationCardProps {
  value: string;
  onValueChange: (period: string) => void;
  locale: string;
  accounts?: IAccount[];
  accountId?: number;
  onAccountChange?: (accountId: number) => void;
}

/** Compact period/account toolbar shown above the monthly summary. */
export const PeriodNavigationCard = ({
  value,
  onValueChange,
  locale,
  accounts,
  accountId,
  onAccountChange,
}: PeriodNavigationCardProps) => {
  const translate = useTranslate();
  const shift = (months: number) => onValueChange(dayjs(value, "YYYY-MM").add(months, "month").format("YYYY-MM"));

  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-1 rounded-md border bg-card p-1">
        <Button
          variant="ghost"
          size="icon"
          className="size-9"
          data-testid="navigate-left"
          aria-label={translate("panel.periodNavigation.previous", "Previous month")}
          onClick={() => shift(-1)}
        >
          <ChevronLeft className="size-4" />
        </Button>
        <div className="[&_button]:h-9 [&_button]:border-0 [&_button]:bg-transparent [&_button]:px-2 [&_button]:shadow-none [&_button]:text-sm">
          <MonthPicker value={value} onChange={onValueChange} locale={locale} />
        </div>
        <Button
          variant="ghost"
          size="icon"
          className="size-9"
          data-testid="navigate-right"
          aria-label={translate("panel.periodNavigation.next", "Next month")}
          onClick={() => shift(1)}
        >
          <ChevronRight className="size-4" />
        </Button>
      </div>

      {accounts && accounts.length > 0 && (
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold text-muted-foreground">{translate("panel.account.label", "Account")}</span>
          <Select value={accountId == null ? undefined : `${accountId}`} onValueChange={(next) => onAccountChange?.(Number(next))}>
            <SelectTrigger
              className="h-11 w-[220px]"
              data-testid="account-filter"
              aria-label={translate("panel.account.label", "Account")}
            >
              <SelectValue placeholder={translate("panel.account.label", "Account")} />
            </SelectTrigger>
            <SelectContent>
              {accounts.map((account) => (
                <SelectItem key={account.id} value={`${account.id}`}>
                  {account.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}
    </div>
  );
};
