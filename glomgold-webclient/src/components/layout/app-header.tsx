import { useGetIdentity, useLogout, useTranslate } from "@refinedev/core";
import { LogOut, User } from "lucide-react";
import { Link } from "react-router";

import { ThemeToggle } from "@/components/refine-ui/theme/theme-toggle";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { SidebarTrigger } from "@/components/ui/sidebar";
import type { SessionUser } from "@/providers/session";

export const AppHeader = () => {
  const translate = useTranslate();
  const { mutate: logout } = useLogout();
  const { data: user } = useGetIdentity<SessionUser>();

  return (
    <header className="sticky top-0 z-40 flex h-16 shrink-0 items-center justify-between gap-4 border-b border-border bg-sidebar/95 px-4 backdrop-blur">
      <SidebarTrigger className="md:hidden" />
      <div className="flex flex-1 items-center justify-end gap-3">
        <ThemeToggle />
        <DropdownMenu>
          <DropdownMenuTrigger className="flex h-11 items-center gap-2 rounded-md px-2 text-sm font-bold outline-none transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:ring-2 focus-visible:ring-ring">
            <User className="size-4" />
            {user?.name ?? translate("header.user.fallback", "Logged user")}
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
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
      </div>
    </header>
  );
};
