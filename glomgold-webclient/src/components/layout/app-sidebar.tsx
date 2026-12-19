import {
  Banknote,
  BarChart3,
  Calculator,
  ChevronsUpDown,
  Folder,
  LayoutDashboard,
  LineChart,
  LogOut,
  PanelLeftIcon,
  ShoppingCart,
  Tags,
  User,
  Users,
} from "lucide-react";
import { useGetIdentity, useLogout, usePermissions, useTranslate } from "@refinedev/core";
import { Link, useLocation } from "react-router";

import { ThemeToggle } from "@/components/refine-ui/theme/theme-toggle";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import logo from "@/assets/images/glomgold-logo-collapsed.png";
import type { SessionUser } from "@/providers/session";

type NavItem = { to: string; label: string; icon: React.ElementType; exact?: boolean };
type NavGroup = { label?: string; items: NavItem[] };

const getInitials = (name?: string) => {
  const parts = name?.trim().split(/\s+/).filter(Boolean) ?? [];
  if (parts.length === 0) return "?";
  const first = parts[0][0] ?? "";
  const last = parts.length > 1 ? (parts[parts.length - 1][0] ?? "") : "";
  return `${first}${last}`.toUpperCase();
};

export const AppSidebar = () => {
  const translate = useTranslate();
  const location = useLocation();
  const { mutate: logout } = useLogout();
  const { data: permissions } = usePermissions<string[]>({});
  const { data: user } = useGetIdentity<SessionUser>();
  const isAdmin = permissions?.includes("ROLE_ADMIN") ?? user?.roles?.includes("ROLE_ADMIN") ?? false;

  const groups: NavGroup[] = [
    {
      items: [
        {
          to: "/panel",
          label: translate("header.menu.monthlyTransactions", "Monthly Transactions"),
          icon: Calculator,
          exact: true,
        },
      ],
    },
    {
      label: translate("header.menu.setup", "Setup"),
      items: [
        { to: "/panel/accounts", label: translate("header.menu.accounts", "Account"), icon: Banknote },
        { to: "/panel/categories", label: translate("header.menu.categories", "Category"), icon: Tags },
      ],
    },
    {
      label: translate("header.menu.reports", "Reports"),
      items: [
        { to: "/panel/yearly-report", label: translate("header.menu.yearlyReport", "Yearly Report"), icon: LineChart },
        { to: "/panel/overall-report", label: translate("header.menu.overallReport", "Overall Report"), icon: BarChart3 },
      ],
    },
    ...(isAdmin
      ? [
          {
            label: translate("header.menu.admin", "Admin"),
            items: [
              { to: "/admin/dashboard", label: "Dashboard", icon: LayoutDashboard },
              { to: "/admin/users", label: "Users", icon: Users },
              { to: "/admin/items", label: "Items", icon: ShoppingCart },
              { to: "/admin/accounts", label: "Accounts", icon: Banknote },
              { to: "/admin/categories", label: "Categories", icon: Tags },
              { to: "/admin/category-groups", label: "Category Groups", icon: Folder },
            ],
          },
        ]
      : []),
  ];

  const isActive = (item: NavItem) =>
    item.exact ? location.pathname === item.to : location.pathname.startsWith(item.to);

  const displayName = user?.name ?? translate("header.user.fallback", "Logged user");
  const roleLabel = isAdmin
    ? translate("header.user.admin", "Treasury Admin")
    : translate("header.user.member", "Member");

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="h-16 flex-row items-center gap-2 border-b px-3 group-data-[collapsible=icon]:px-2">
        <Link
          to="/panel"
          className="flex min-w-0 items-center gap-2 overflow-hidden group-data-[collapsible=icon]:hidden"
        >
          <img src={logo} alt="Glomgold" className="h-6 w-6 shrink-0" />
          <span className="text-base font-bold tracking-tight">Glomgold</span>
        </Link>
        <SidebarTrigger className="ml-auto group-data-[collapsible=icon]:mx-auto group-data-[collapsible=icon]:size-8">
          <PanelLeftIcon className="group-data-[collapsible=icon]:hidden" />
          <img
            src={logo}
            alt=""
            className="hidden size-6 group-data-[collapsible=icon]:block"
          />
          <span className="sr-only">Toggle Sidebar</span>
        </SidebarTrigger>
      </SidebarHeader>
      <SidebarContent>
        {groups.map((group, index) => (
          <SidebarGroup key={group.label ?? `group-${index}`}>
            {group.label && <SidebarGroupLabel>{group.label}</SidebarGroupLabel>}
            <SidebarGroupContent>
              <SidebarMenu>
                {group.items.map((item) => (
                  <SidebarMenuItem key={item.to}>
                    <SidebarMenuButton asChild isActive={isActive(item)} tooltip={item.label}>
                      <Link to={item.to}>
                        <item.icon />
                        <span>{item.label}</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>
      <SidebarFooter className="gap-2 border-t border-sidebar-border p-3 group-data-[collapsible=icon]:p-2">
        <ThemeToggle showLabel />
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className="flex w-full items-center gap-3 rounded-lg border border-sidebar-border bg-card p-3 text-left text-sidebar-foreground outline-none transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus-visible:ring-2 focus-visible:ring-sidebar-ring group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:p-0"
            >
              <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground group-data-[collapsible=icon]:size-8">
                {getInitials(user?.name)}
              </span>
              <span className="min-w-0 flex-1 group-data-[collapsible=icon]:hidden">
                <span className="block truncate text-sm font-bold">{displayName}</span>
                <span className="block truncate text-xs text-muted-foreground">{roleLabel}</span>
              </span>
              <ChevronsUpDown className="size-4 shrink-0 text-muted-foreground group-data-[collapsible=icon]:hidden" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent side="right" align="end" sideOffset={8} className="w-56">
            <DropdownMenuItem asChild>
              <Link to="/panel/profile">
                <User className="size-4" />
                {translate("header.menu.profile", "Profile")}
              </Link>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => logout()} className="text-destructive">
              <LogOut className="size-4" />
              {translate("header.menu.logout", "Logout")}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarFooter>
    </Sidebar>
  );
};
