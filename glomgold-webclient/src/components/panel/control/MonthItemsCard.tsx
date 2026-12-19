import { useEffect, useMemo, useState } from "react";
import { useCustom, useTranslate } from "@refinedev/core";
import { Check, ChevronsUpDown, FilterX, Pencil, Search, Trash, Upload, X } from "lucide-react";

import { Button } from "../../ui/button";
import { Badge } from "../../ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "../../ui/card";
import { Checkbox } from "../../ui/checkbox";
import { Input } from "../../ui/input";
import { Label } from "../../ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../../ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../../ui/table";
import { ConfirmDeleteButton } from "../../common/ConfirmDeleteButton";
import { SelectInput } from "../../common/form-fields";
import { ITEM_TYPES, PANEL_URLS, type ItemType } from "../../../constants";
import { useCurrencyFormat } from "../../../hooks/useCurrencyFormat";
import { usePanelCategories } from "../../../hooks/useCategories";
import { ImportItemsModal } from "./ImportItemsModal";
import type { PanelItem } from "./types";
import { useMonthItemsMutations } from "./useMonthItemsMutations";

interface Draft {
  itemType: ItemType;
  description: string;
  value: string;
  categoryId?: number | null;
}

const EMPTY_DRAFT: Draft = { itemType: "EXPENSE", description: "", value: "", categoryId: null };
const ALL_CATEGORIES = "all";

type SortKey = "description" | "itemType" | "value";

const parseValue = (value: string) => {
  const parsed = Number(value.replace(",", "."));
  return Number.isFinite(parsed) ? parsed : 0;
};

interface MonthItemsCardProps {
  formattedPeriod: string;
  accountId?: number;
  tableData: PanelItem[];
  locale: string;
  currency: string;
  symbol: string;
  initialSearch: string;
  onSearchChange?: (value: string) => void;
}

export const MonthItemsCard = ({
  formattedPeriod,
  accountId,
  tableData,
  locale,
  currency,
  symbol,
  initialSearch,
  onSearchChange,
}: MonthItemsCardProps) => {
  const translate = useTranslate();
  const currencyFormat = useCurrencyFormat(locale, currency);
  const { categoryById, options: categoryOptions } = usePanelCategories();

  const [addDraft, setAddDraft] = useState<Draft>(EMPTY_DRAFT);
  const [addError, setAddError] = useState<string>();
  const [autocompleteQuery, setAutocompleteQuery] = useState("");
  const [editingKey, setEditingKey] = useState<number | null>(null);
  const [editDraft, setEditDraft] = useState<Draft>(EMPTY_DRAFT);
  const [selectedKeys, setSelectedKeys] = useState<number[]>([]);
  const [categoryFilter, setCategoryFilter] = useState(ALL_CATEGORIES);
  const [minValue, setMinValue] = useState("");
  const [maxValue, setMaxValue] = useState("");
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 }>({ key: "description", dir: 1 });
  const [importOpen, setImportOpen] = useState(false);

  const { result: itemSearchData } = useCustom<string[]>({
    url: PANEL_URLS.itemComplete,
    method: "get",
    config: { query: { description: autocompleteQuery } },
    queryOptions: { enabled: autocompleteQuery.length >= 3 },
  });
  const autocompleteOptions = useMemo(
    () => (Array.isArray(itemSearchData?.data) ? itemSearchData.data : []),
    [itemSearchData]
  );

  const categoryFilterOptions = useMemo(
    () => categoryOptions.flatMap((group) => group.options),
    [categoryOptions]
  );

  const rows = useMemo(() => {
    const desc = initialSearch.trim().toLowerCase();
    const min = minValue.trim() === "" ? undefined : Number(minValue);
    const max = maxValue.trim() === "" ? undefined : Number(maxValue);

    return tableData
      .filter((item) => {
        const matchesDescription = item.description.toLowerCase().includes(desc);
        const matchesCategory = categoryFilter === ALL_CATEGORIES || `${item.categoryId ?? ""}` === categoryFilter;
        const matchesMin = min === undefined || item.value >= min;
        const matchesMax = max === undefined || item.value <= max;
        return matchesDescription && matchesCategory && matchesMin && matchesMax;
      })
      .sort((a, b) => {
        const left = a[sort.key];
        const right = b[sort.key];
        if (typeof left === "number" && typeof right === "number") return (left - right) * sort.dir;
        return `${left}`.localeCompare(`${right}`) * sort.dir;
      });
  }, [tableData, initialSearch, categoryFilter, minValue, maxValue, sort]);

  const selectedRows = useMemo(
    () => rows.filter((item) => selectedKeys.includes(item.key)),
    [rows, selectedKeys]
  );

  // Selection is intentionally cleared whenever the period/account data or filters change.
  // biome-ignore lint/correctness/useExhaustiveDependencies: reset when the visible data changes
  useEffect(() => setSelectedKeys([]), [tableData, initialSearch, categoryFilter, minValue, maxValue]);

  const { addItem, editItem, deleteItem, copyNextMonth, deleteSelected } = useMonthItemsMutations({
    formattedPeriod,
    accountId,
    selectedRows,
    onAddSuccess: () => {
      setAddDraft((prev) => ({ ...EMPTY_DRAFT, itemType: prev.itemType }));
      setAutocompleteQuery("");
      setAddError(undefined);
    },
    onEditSettled: () => setEditingKey(null),
  });

  const toggleSort = (key: SortKey) =>
    setSort((prev) => ({ key, dir: prev.key === key && prev.dir === 1 ? -1 : 1 }));

  const allSelected = rows.length > 0 && rows.every((row) => selectedKeys.includes(row.key));
  const hasFilters = initialSearch.trim() !== "" || categoryFilter !== ALL_CATEGORIES || minValue !== "" || maxValue !== "";

  const validate = (draft: Draft) =>
    draft.description.trim() === ""
      ? translate("panel.items.inputRequired", { title: translate("panel.items.column.description", "Description") }, "Description is required.")
      : parseValue(draft.value) <= 0
        ? translate("panel.items.valuePositive", "Value must be greater than zero!")
        : undefined;

  const submitAdd = () => {
    const error = validate(addDraft);
    setAddError(error);
    if (error) return;
    addItem({
      description: addDraft.description.trim(),
      value: parseValue(addDraft.value),
      itemType: addDraft.itemType,
      categoryId: addDraft.categoryId,
    });
  };

  const submitEdit = (key: number) => {
    const error = validate(editDraft);
    if (error) return;
    editItem(key, {
      description: editDraft.description.trim(),
      value: parseValue(editDraft.value),
      itemType: editDraft.itemType,
      categoryId: editDraft.categoryId,
    });
  };

  const startEdit = (item: PanelItem) => {
    setEditingKey(item.key);
    setEditDraft({
      itemType: item.itemType,
      description: item.description,
      value: `${item.value}`,
      categoryId: item.categoryId ?? null,
    });
  };

  const clearFilters = () => {
    setCategoryFilter(ALL_CATEGORIES);
    setMinValue("");
    setMaxValue("");
    onSearchChange?.("");
  };

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-[22px] leading-[1.25] font-normal">
            {translate("panel.items.insertTitle", "Insert New Transaction")}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form
            className="grid items-end gap-4 md:grid-cols-12"
            onSubmit={(event) => {
              event.preventDefault();
              submitAdd();
            }}
          >
            <div className="flex flex-col gap-2 md:col-span-2">
              <Label>{translate("panel.items.column.type", "Type")}</Label>
              <Select
                value={addDraft.itemType}
                onValueChange={(next) => setAddDraft({ ...addDraft, itemType: next as ItemType })}
              >
                <SelectTrigger className="w-full" data-testid="add-item-type">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ITEM_TYPES.map((type) => (
                    <SelectItem key={type} value={type}>
                      {translate(`panel.items.type.${type}`, type)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="flex flex-col gap-2 md:col-span-4">
              <Label htmlFor="add-item-description">
                {translate("panel.items.column.description", "Description")}
              </Label>
              <Input
                id="add-item-description"
                value={addDraft.description}
                list="panel-item-descriptions"
                placeholder={translate("panel.items.descriptionPlaceholder", "Description")}
                data-testid="add-item-description"
                onChange={(event) => {
                  setAddDraft({ ...addDraft, description: event.target.value });
                  setAutocompleteQuery(event.target.value);
                }}
              />
            </div>

            <div className="flex flex-col gap-2 md:col-span-2">
              <Label htmlFor="add-item-value">
                {translate("panel.items.column.value", "Value")} ({currency})
              </Label>
              <Input
                id="add-item-value"
                type="number"
                step="any"
                min={0}
                value={addDraft.value}
                placeholder={translate("panel.items.valuePlaceholder", "Value")}
                data-testid="add-item-value"
                onChange={(event) => setAddDraft({ ...addDraft, value: event.target.value })}
              />
            </div>

            <div className="md:col-span-2">
              <SelectInput
                label={translate("panel.items.column.category", "Category")}
                groups={categoryOptions}
                value={addDraft.categoryId ?? undefined}
                onChange={(value) => setAddDraft({ ...addDraft, categoryId: value == null ? null : Number(value) })}
                placeholder={translate("panel.items.noCategory", "No category")}
                data-testid="add-item-category"
                allowClear
              />
            </div>

            <div className="md:col-span-2">
              <Button type="submit" className="w-full" data-testid="add-item" disabled={!accountId}>
                <Check className="size-4" />
                {translate("panel.items.add", "Add Item")}
              </Button>
            </div>
          </form>

          <datalist id="panel-item-descriptions">
            {autocompleteOptions.map((option) => (
              <option key={option} value={option} />
            ))}
          </datalist>
          {addError && <p className="mt-2 text-xs text-destructive">{addError}</p>}
        </CardContent>
      </Card>

      <Card className="min-w-0 gap-0 overflow-hidden py-0" data-testid="month-items-card">
        <div className="flex flex-col gap-3 border-b p-5">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative w-full sm:w-56">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                type="search"
                className="pl-9"
                aria-label={translate("panel.items.searchDescription", "Search description...")}
                placeholder={translate("panel.items.searchDescription", "Search description...")}
                value={initialSearch}
                onChange={(event) => onSearchChange?.(event.target.value)}
              />
            </div>

            <Select value={categoryFilter} onValueChange={setCategoryFilter}>
              <SelectTrigger className="h-11 w-[200px]" aria-label={translate("panel.items.column.category", "Category")}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL_CATEGORIES}>
                  {translate("panel.items.allCategories", "All Categories")}
                </SelectItem>
                {categoryFilterOptions.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <div className="flex items-center gap-1.5">
              <span className="text-xs text-muted-foreground">
                {translate("panel.items.minValue", "Min")} {symbol}
              </span>
              <Input
                type="number"
                step="any"
                min={0}
                className="w-24"
                placeholder="0"
                aria-label={translate("panel.items.minValue", "Min")}
                value={minValue}
                onChange={(event) => setMinValue(event.target.value)}
              />
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-xs text-muted-foreground">
                {translate("panel.items.maxValue", "Max")} {symbol}
              </span>
              <Input
                type="number"
                step="any"
                min={0}
                className="w-24"
                placeholder={translate("panel.items.maxValue", "Max")}
                aria-label={translate("panel.items.maxValue", "Max")}
                value={maxValue}
                onChange={(event) => setMaxValue(event.target.value)}
              />
            </div>
            {hasFilters && (
              <Button variant="outline" onClick={clearFilters}>
                <FilterX className="size-4" />
                {translate("panel.items.clearFilters", "Clear")}
              </Button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {selectedRows.length > 0 && (
              <Badge variant="outline" className="border-primary/40 bg-accent text-accent-foreground tabular-nums">
                {translate("panel.items.selected", { count: selectedRows.length }, "{count} selected")}
              </Badge>
            )}
            <Button
              data-testid="replicate-month"
              variant="outline"
              disabled={selectedRows.length === 0}
              onClick={() => copyNextMonth()}
            >
              {translate("panel.items.replicate", "Replicate Next Month")}
            </Button>
            <ConfirmDeleteButton
              title={translate("panel.items.confirmDeleteSelected", "Sure to delete all selected?")}
              onConfirm={() => deleteSelected()}
            >
              <Button data-testid="delete-selected" variant="destructive" disabled={selectedRows.length === 0}>
                <Trash className="size-4" />
                {translate("panel.items.deleteSelected", "Delete Selected")}
              </Button>
            </ConfirmDeleteButton>
            <Button data-testid="import-items" variant="outline" disabled={!accountId} onClick={() => setImportOpen(true)}>
              <Upload className="size-4" />
              {translate("panel.items.import", "Import")}
            </Button>
          </div>
        </div>

        <Table>
          <TableHeader>
            <TableRow className="bg-background/60 hover:bg-background/60">
              <TableHead className="w-12">
                <Checkbox
                  aria-label={translate("panel.items.selectAll", "Select all visible transactions")}
                  checked={allSelected}
                  onCheckedChange={(checked) => setSelectedKeys(checked === true ? rows.map((row) => row.key) : [])}
                />
              </TableHead>
              <TableHead>
                <button type="button" className="flex items-center gap-1 uppercase tracking-[0.06em]" onClick={() => toggleSort("description")}>
                  {translate("panel.items.column.description", "Description")}
                  <ChevronsUpDown className="size-3" />
                </button>
              </TableHead>
              <TableHead>
                <button type="button" className="flex items-center gap-1 uppercase tracking-[0.06em]" onClick={() => toggleSort("itemType")}>
                  {translate("panel.items.column.type", "Type")}
                  <ChevronsUpDown className="size-3" />
                </button>
              </TableHead>
              <TableHead>{translate("panel.items.column.category", "Category")}</TableHead>
              <TableHead className="text-right">
                <button type="button" className="ml-auto flex items-center gap-1 uppercase tracking-[0.06em]" onClick={() => toggleSort("value")}>
                  {translate("panel.items.column.value", "Value")}
                  <ChevronsUpDown className="size-3" />
                </button>
              </TableHead>
              <TableHead className="w-32 text-right">{translate("panel.items.column.actions", "Actions")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 ? (
              <TableRow className="hover:bg-transparent">
                <TableCell colSpan={6} className="h-48 whitespace-normal text-center">
                  <div className="flex flex-col items-center gap-2">
                    <p className="text-sm font-bold">
                      {translate("panel.items.emptyTitle", "No transactions match your current filters")}
                    </p>
                    <p className="max-w-lg text-xs text-muted-foreground">
                      {translate(
                        "panel.items.emptyDescription",
                        "Try clearing your search, adjusting value bounds, or inserting a new transaction."
                      )}
                    </p>
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              rows.map((item) => {
                const editing = editingKey === item.key;
                const category = item.categoryId != null ? categoryById.get(item.categoryId) : undefined;
                const isIncome = item.itemType === "INCOME";

                return (
                  <TableRow
                    key={item.key}
                    data-item-key={item.key}
                    data-state={selectedKeys.includes(item.key) ? "selected" : undefined}
                  >
                    <TableCell>
                      <Checkbox
                        checked={selectedKeys.includes(item.key)}
                        onCheckedChange={(checked) =>
                          setSelectedKeys((prev) =>
                            checked === true ? [...prev, item.key] : prev.filter((key) => key !== item.key)
                          )
                        }
                      />
                    </TableCell>

                    {editing ? (
                      <>
                        <TableCell className="min-w-[180px]">
                          <Input
                            value={editDraft.description}
                            data-testid="item-edit-description"
                            onChange={(event) => setEditDraft({ ...editDraft, description: event.target.value })}
                          />
                        </TableCell>
                        <TableCell>
                          <Select
                            value={editDraft.itemType}
                            onValueChange={(next) => setEditDraft({ ...editDraft, itemType: next as ItemType })}
                          >
                            <SelectTrigger className="w-full" data-testid="item-edit-type">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {ITEM_TYPES.map((type) => (
                                <SelectItem key={type} value={type}>
                                  {translate(`panel.items.type.${type}`, type)}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </TableCell>
                        <TableCell className="min-w-[150px]">
                          <SelectInput
                            groups={categoryOptions}
                            value={editDraft.categoryId ?? undefined}
                            onChange={(value) =>
                              setEditDraft({ ...editDraft, categoryId: value == null ? null : Number(value) })
                            }
                            allowClear
                          />
                        </TableCell>
                        <TableCell>
                          <Input
                            type="number"
                            step="any"
                            min={0}
                            value={editDraft.value}
                            data-testid="item-edit-value"
                            onChange={(event) => setEditDraft({ ...editDraft, value: event.target.value })}
                          />
                        </TableCell>
                        <TableCell>
                          <div className="flex justify-end gap-1">
                            <Button
                              data-testid="item-confirm"
                              variant="outline"
                              size="icon"
                              className="size-9"
                              onClick={() => submitEdit(item.key)}
                            >
                              <Check className="size-4" />
                            </Button>
                            <Button
                              data-testid="item-cancel"
                              variant="outline"
                              size="icon"
                              className="size-9"
                              onClick={() => setEditingKey(null)}
                            >
                              <X className="size-4" />
                            </Button>
                          </div>
                        </TableCell>
                      </>
                    ) : (
                      <>
                        <TableCell className="font-medium">{item.description}</TableCell>
                        <TableCell>
                          <Badge
                            variant={isIncome ? "default" : "outline"}
                            className={isIncome ? "bg-[#FCBB00] text-[#2E2E2E]" : "text-foreground"}
                          >
                            {translate(`panel.items.type.${item.itemType}`, item.itemType)}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-muted-foreground">
                          {category?.name ?? translate("panel.items.noCategory", "No category")}
                        </TableCell>
                        <TableCell
                          className={`text-right font-bold tabular-nums ${isIncome ? "text-[#FCBB00]" : "text-foreground"}`}
                        >
                          {isIncome ? "+" : "-"}
                          {currencyFormat(Math.abs(item.value))}
                        </TableCell>
                        <TableCell>
                          <div className="flex justify-end gap-1">
                            <Button
                              data-testid="item-edit"
                              variant="outline"
                              size="icon"
                              className="size-9"
                              disabled={editingKey !== null}
                              onClick={() => startEdit(item)}
                            >
                              <Pencil className="size-4" />
                            </Button>
                            <ConfirmDeleteButton
                              title={translate("panel.items.confirmDelete", "Sure to delete?")}
                              onConfirm={() => deleteItem(item)}
                            >
                              <Button
                                data-testid="item-delete"
                                variant="outline"
                                size="icon"
                                className="size-9 hover:border-destructive hover:text-destructive"
                              >
                                <Trash className="size-4" />
                              </Button>
                            </ConfirmDeleteButton>
                          </div>
                        </TableCell>
                      </>
                    )}
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>

        <ImportItemsModal
          open={importOpen}
          formattedPeriod={formattedPeriod}
          accountId={accountId}
          locale={locale}
          currency={currency}
          onClose={() => setImportOpen(false)}
        />
      </Card>
    </div>
  );
};
