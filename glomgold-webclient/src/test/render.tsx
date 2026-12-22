import type { ReactElement, ReactNode } from "react";
import { render, type RenderOptions } from "@testing-library/react";
import type { NotificationProvider, ResourceProps } from "@refinedev/core";
import { Refine } from "@refinedev/core";
import routerProvider from "@refinedev/react-router";
import type { QueryClient } from "@tanstack/react-query";
import { HashRouter } from "react-router";

import { buildI18nProvider } from "@/i18n/provider";
import type { SupportedLang } from "@/i18n/translations";
import { authProvider } from "@/providers/auth";
import { panelDataProvider } from "@/providers/data";
import type { SessionUser } from "@/providers/session";
import { SESSION_KEY } from "@/constants";
import { mockApi, type ApiRoute } from "./api";

interface RenderWithProvidersOptions extends Omit<RenderOptions, "wrapper"> {
  api?: ApiRoute[];
  locale?: SupportedLang;
  /** Hash route, e.g. `/panel?period=2024-01`. */
  route?: string;
  session?: SessionUser | null;
  resources?: ResourceProps[];
  notificationProvider?: NotificationProvider;
  queryClient?: QueryClient;
}

const defaultNotificationProvider: NotificationProvider = {
  open: () => undefined,
  close: () => undefined,
};

const DEFAULT_RESOURCES: ResourceProps[] = [
  { name: "users", list: "/admin/users", create: "/admin/users/create", edit: "/admin/users/edit/:id" },
  { name: "items", list: "/admin/items", create: "/admin/items/create", edit: "/admin/items/edit/:id" },
  { name: "accounts", list: "/admin/accounts", create: "/admin/accounts/create", edit: "/admin/accounts/edit/:id" },
  {
    name: "categories",
    list: "/admin/categories",
    create: "/admin/categories/create",
    edit: "/admin/categories/edit/:id",
  },
  {
    name: "category-groups",
    list: "/admin/category-groups",
    create: "/admin/category-groups/create",
    edit: "/admin/category-groups/edit/:id",
  },
];

interface WrapperProps {
  children: ReactNode;
  locale: SupportedLang;
  resources: ResourceProps[];
  notificationProvider: NotificationProvider;
  queryClient?: QueryClient;
}

const Providers = ({ children, locale, resources, notificationProvider, queryClient }: WrapperProps) => {
  const i18nProvider = buildI18nProvider(locale, () => undefined);

  return (
    <HashRouter>
      <Refine
        dataProvider={panelDataProvider}
        authProvider={authProvider}
        notificationProvider={notificationProvider}
        routerProvider={routerProvider}
        i18nProvider={i18nProvider}
        resources={resources}
        options={{
          syncWithLocation: false,
          ...(queryClient ? { reactQuery: { clientConfig: queryClient } } : {}),
        }}
      >
        {children}
      </Refine>
    </HashRouter>
  );
};

/**
 * Renders UI inside the Refine, i18n and HashRouter providers used by the app.
 * Pass `api` routes to stub `/api` requests through the real data provider.
 */
export const renderWithProviders = (
  ui: ReactElement,
  {
    api = [],
    locale = "en",
    route,
    session,
    resources = DEFAULT_RESOURCES,
    notificationProvider = defaultNotificationProvider,
    queryClient,
    ...renderOptions
  }: RenderWithProvidersOptions = {}
) => {
  const fetchMock = mockApi(api);

  if (route) window.location.hash = route.startsWith("#") ? route.slice(1) : route;
  if (session) localStorage.setItem(SESSION_KEY, JSON.stringify(session));

  const result = render(ui, {
    ...renderOptions,
    wrapper: ({ children }) => (
      <Providers
        locale={locale}
        resources={resources}
        notificationProvider={notificationProvider}
        queryClient={queryClient}
      >
        {children}
      </Providers>
    ),
  });

  return { ...result, fetchMock };
};
