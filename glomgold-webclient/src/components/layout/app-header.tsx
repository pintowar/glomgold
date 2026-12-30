import { useTranslate } from "@refinedev/core";
import { useLocation } from "react-router";

import { SidebarTrigger } from "@/components/ui/sidebar";

type TitleRule = {
  match: (pathname: string) => boolean;
  key: string;
  fallback: string;
};

const titleRules: TitleRule[] = [
  {
    match: (pathname) => pathname === "/" || pathname === "/panel" || pathname === "/monthly-items",
    key: "header.menu.monthlyLedger",
    fallback: "Monthly Ledger",
  },
  {
    match: (pathname) => pathname === "/panel/accounts",
    key: "panel.account.pageTitle",
    fallback: "Accounts",
  },
  {
    match: (pathname) => pathname === "/panel/categories",
    key: "panel.category.pageTitle",
    fallback: "Categories",
  },
  {
    match: (pathname) => pathname === "/panel/yearly-report",
    key: "header.menu.yearlyReport",
    fallback: "Yearly Report",
  },
  {
    match: (pathname) => pathname === "/panel/overall-report",
    key: "header.menu.overallReport",
    fallback: "Overall Report",
  },
  {
    match: (pathname) => pathname === "/panel/profile",
    key: "header.menu.profile",
    fallback: "Profile",
  },
  {
    match: (pathname) => pathname === "/admin/dashboard",
    key: "header.menu.dashboard",
    fallback: "Dashboard",
  },
  {
    match: (pathname) => pathname === "/admin/users",
    key: "users.users",
    fallback: "Users",
  },
  {
    match: (pathname) => pathname === "/admin/users/create",
    key: "users.new",
    fallback: "New User",
  },
  {
    match: (pathname) => pathname.startsWith("/admin/users/edit/"),
    key: "users.edit",
    fallback: "Edit User",
  },
  {
    match: (pathname) => pathname === "/admin/items",
    key: "items.items",
    fallback: "Items",
  },
  {
    match: (pathname) => pathname === "/admin/items/create",
    key: "items.new",
    fallback: "New Item",
  },
  {
    match: (pathname) => pathname.startsWith("/admin/items/edit/"),
    key: "items.edit",
    fallback: "Edit Item",
  },
  {
    match: (pathname) => pathname === "/admin/accounts",
    key: "accounts.accounts",
    fallback: "Accounts",
  },
  {
    match: (pathname) => pathname === "/admin/accounts/create",
    key: "panel.account.new",
    fallback: "New Account",
  },
  {
    match: (pathname) => pathname.startsWith("/admin/accounts/edit/"),
    key: "panel.account.edit",
    fallback: "Edit Account",
  },
  {
    match: (pathname) => pathname === "/admin/categories",
    key: "categories.categories",
    fallback: "Categories",
  },
  {
    match: (pathname) => pathname === "/admin/categories/create",
    key: "panel.category.new",
    fallback: "New Category",
  },
  {
    match: (pathname) => pathname.startsWith("/admin/categories/edit/"),
    key: "panel.category.edit",
    fallback: "Edit Category",
  },
  {
    match: (pathname) => pathname === "/admin/category-groups",
    key: "category-groups.category-groups",
    fallback: "Category Groups",
  },
  {
    match: (pathname) => pathname === "/admin/category-groups/create",
    key: "panel.category.group.new",
    fallback: "New Group",
  },
  {
    match: (pathname) => pathname.startsWith("/admin/category-groups/edit/"),
    key: "panel.category.group.edit",
    fallback: "Edit Group",
  },
];

const stripTrailingSlashes = (path: string) => {
  if (path.length <= 1) return path;
  let end = path.length;
  while (end > 1 && path[end - 1] === "/") end -= 1;
  return path.slice(0, end);
};

export const AppHeader = () => {
  const translate = useTranslate();
  const { pathname } = useLocation();
  const normalizedPath = stripTrailingSlashes(pathname);
  const rule = titleRules.find((candidate) => candidate.match(normalizedPath));
  const title = rule ? translate(rule.key, rule.fallback) : translate("header.title.fallback", "Glomgold");

  return (
    <header className="sticky top-0 z-40 flex h-16 shrink-0 items-center gap-3 border-b border-border bg-sidebar/95 px-4 backdrop-blur">
      <SidebarTrigger className="md:hidden" />
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <h1 className="truncate text-[22px] leading-[1.25] font-normal tracking-tight">{title}</h1>
      </div>
    </header>
  );
};
