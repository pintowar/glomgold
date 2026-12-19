export const API_URL = "/api";
export const SESSION_KEY = "glomgold-session";
export const LOCALE_STORAGE_KEY = "glomgold-locale";
export const USER_PREFERENCE_KEYS = [LOCALE_STORAGE_KEY] as const;
export const DEFAULT_LOCALE = "en-US";
export const DEFAULT_CURRENCY = "USD";
export const DEFAULT_SYMBOL = "$";
export const EXPENSE_COLOR = "#F5222D";
export const INCOME_COLOR = "#1677FF";
export const BALANCE_COLOR = "#722ED1";
export const UP_COLOR = "#52C41A";
export const DOWN_COLOR = "#FAAD14";
/** Dark, high-contrast tooltip shared by every Recharts chart. */
export const CHART_TOOLTIP_PROPS = {
  contentStyle: {
    backgroundColor: "#16171F",
    border: "1px solid #E8ECF1",
    borderRadius: 8,
    color: "#EEF2FF",
  },
  labelStyle: { color: "#EEF2FF", fontWeight: 600 },
};
export type ItemType = "EXPENSE" | "INCOME";
export const ITEM_TYPES: ItemType[] = ["EXPENSE", "INCOME"];
export type ItemOrigin = "MANUAL" | "CSV" | "OFX";
export const ITEM_ORIGINS: ItemOrigin[] = ["MANUAL", "CSV", "OFX"];
export type AccountType = "CHECKING" | "CREDIT_CARD";
export const ACCOUNT_TYPES: AccountType[] = ["CHECKING", "CREDIT_CARD"];
export const PERIOD_FORMAT = "YYYY-MM";
export const PANEL_QUERY_KEYS = {
  control: "control-panel-key",
  profile: "panel-profile",
} as const;
export const PANEL_URLS = {
  panel: "/api/panel",
  profile: "/api/panel/profile",
  accounts: "/api/panel/accounts",
  account: (key: number | string) => `/api/panel/accounts/${key}`,
  addItem: "/api/panel/add-item",
  editItem: (key: number | string) => `/api/panel/edit-item/${key}`,
  removeItem: (key: number | string) => `/api/panel/remove-item/${key}`,
  removeItems: (period: string, ids: string) => `/api/panel/remove-items/${period}?ids=${ids}`,
  copyItems: "/api/panel/copy-items",
  itemComplete: "/api/panel/item-complete",
  importPreview: "/api/panel/import-preview",
  importItems: "/api/panel/import-items",
} as const;
export type ReportType = "BALANCE" | "EXPENSE" | "INCOME";
export const REPORT_TYPES: ReportType[] = ["BALANCE", "EXPENSE", "INCOME"];
