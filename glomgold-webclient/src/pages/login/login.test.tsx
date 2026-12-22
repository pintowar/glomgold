import { describe, expect, it } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { SESSION_KEY } from "@/constants";
import type { SessionUser } from "@/providers/session";
import { errorJson, json, type ApiReply, type ApiRoute } from "@/test/api";
import { createNotificationRecorder } from "@/test/notifications";
import { renderWithProviders } from "@/test/render";
import { Login } from "./index";

const userSession: SessionUser = {
  username: "donald",
  name: "Donald Duck",
  email: "donald@glomgold.com",
  roles: ["ROLE_USER"],
  userId: 3,
  locale: "en-US",
  currency: "USD",
  symbol: "$",
};

const adminSession: SessionUser = {
  ...userSession,
  username: "admin",
  name: "Administrator",
  email: "admin@glomgold.com",
  roles: ["ROLE_ADMIN"],
  userId: 1,
};

interface RecordedRequest {
  method: string;
  path: string;
  body: unknown;
}

const recorded = (routes: ApiRoute[], requests: RecordedRequest[]): ApiRoute[] =>
  routes.map((route) => ({
    ...route,
    reply: async (context) => {
      requests.push({ method: context.method, path: context.url.pathname, body: context.body });
      return typeof route.reply === "function" ? route.reply(context) : route.reply;
    },
  }));

const loginRoutes = ({
  loginReply = json({}),
  meReply = json(userSession),
}: {
  loginReply?: ApiReply | ApiRoute["reply"];
  meReply?: ApiReply | ApiRoute["reply"];
} = {}): ApiRoute[] => [
  { method: "POST", path: "/api/login", reply: loginReply },
  { method: "GET", path: "/api/auth/me", reply: meReply },
];

const fillLoginForm = async (user: ReturnType<typeof userEvent.setup>, username = "donald", password = "123123") => {
  await user.type(screen.getByLabelText("Username"), username);
  await user.type(screen.getByLabelText("Password"), password);
};

describe("Login", () => {
  it("renders the logo, form fields, and English copy", () => {
    renderWithProviders(<Login />, { route: "/login" });

    expect(screen.getByRole("img", { name: "Glomgold Logo" })).toBeInTheDocument();
    expect(screen.getByText("Sign in your account")).toBeInTheDocument();
    expect(screen.getByLabelText("Username")).toHaveAttribute("autocomplete", "username");
    expect(screen.getByLabelText("Password")).toHaveAttribute("type", "password");
    expect(screen.getByLabelText("Password")).toHaveAttribute("autocomplete", "current-password");
    expect(screen.getByRole("button", { name: "Sign in" })).toBeEnabled();
  });

  it("renders translated copy and validation messages in Portuguese", async () => {
    const user = userEvent.setup();
    renderWithProviders(<Login />, { route: "/login", locale: "pt" });

    expect(screen.getByText("Acesse sua conta")).toBeInTheDocument();
    expect(screen.getByLabelText("Usuário")).toBeInTheDocument();
    expect(screen.getByLabelText("Senha")).toHaveAttribute("placeholder", "Senha");
    expect(screen.getByRole("button", { name: "Entrar" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Entrar" }));

    expect(await screen.findByText("Por favor, informe seu usuário!")).toBeInTheDocument();
    expect(await screen.findByText("Por favor, informe sua senha!")).toBeInTheDocument();
  });

  it("validates required fields before sending a login request", async () => {
    const user = userEvent.setup();
    const requests: RecordedRequest[] = [];
    const { fetchMock } = renderWithProviders(<Login />, {
      route: "/login",
      api: recorded(loginRoutes(), requests),
    });

    await user.click(screen.getByRole("button", { name: "Sign in" }));

    expect(await screen.findByText("Please input your username!")).toBeInTheDocument();
    expect(await screen.findByText("Please input your password!")).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText("Username"), "donald");
    await user.click(screen.getByRole("button", { name: "Sign in" }));

    expect(await screen.findByText("Please input your password!")).toBeInTheDocument();
    expect(screen.queryByText("Please input your username!")).not.toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("shows a pending state, stores the session, and redirects regular users to the panel", async () => {
    const user = userEvent.setup();
    const requests: RecordedRequest[] = [];
    let resolveLogin!: (reply: ApiReply) => void;
    const pendingLogin = new Promise<ApiReply>((resolve) => {
      resolveLogin = resolve;
    });
    const { container } = renderWithProviders(<Login />, {
      route: "/login",
      api: recorded(loginRoutes({ loginReply: () => pendingLogin }), requests),
    });

    await fillLoginForm(user);
    await user.click(screen.getByRole("button", { name: "Sign in" }));

    await waitFor(() => expect(screen.getByRole("button", { name: "Sign in" })).toBeDisabled());
    expect(container.querySelector(".animate-spin")).not.toBeNull();

    resolveLogin(json({}));

    await waitFor(() => expect(window.location.hash).toBe("#/panel"));
    await waitFor(() => expect(localStorage.getItem(SESSION_KEY)).toContain("donald"));
    expect(screen.getByRole("button", { name: "Sign in" })).toBeEnabled();

    expect(requests).toEqual([
      {
        method: "POST",
        path: "/api/login",
        body: { username: "donald", password: "123123" },
      },
      { method: "GET", path: "/api/auth/me", body: undefined },
    ]);
  });

  it("redirects admin users to the admin area", async () => {
    const user = userEvent.setup();
    renderWithProviders(<Login />, {
      route: "/login",
      api: loginRoutes({ meReply: json(adminSession) }),
    });

    await fillLoginForm(user, "admin", "admin");
    await user.click(screen.getByRole("button", { name: "Sign in" }));

    await waitFor(() => expect(window.location.hash).toBe("#/admin"));
    await waitFor(() => expect(localStorage.getItem(SESSION_KEY)).toContain("ROLE_ADMIN"));
  });

  it("notifies the user and keeps the session empty when credentials are invalid", async () => {
    const user = userEvent.setup();
    const requests: RecordedRequest[] = [];
    const { provider, notifications } = createNotificationRecorder();

    renderWithProviders(<Login />, {
      route: "/login",
      notificationProvider: provider,
      api: recorded(loginRoutes({ loginReply: errorJson(401) }), requests),
    });

    await fillLoginForm(user, "donald", "wrong");
    await user.click(screen.getByRole("button", { name: "Sign in" }));

    await waitFor(() =>
      expect(notifications).toContainEqual(
        expect.objectContaining({
          type: "error",
          message: "LoginError",
          description: "Invalid username or password",
        })
      )
    );
    expect(window.location.hash).toBe("#/login");
    expect(localStorage.getItem(SESSION_KEY)).toBeNull();
    expect(requests).toEqual([
      { method: "POST", path: "/api/login", body: { username: "donald", password: "wrong" } },
    ]);
  });

  it("uses the stored user's Portuguese locale for a failed-login notification", async () => {
    const user = userEvent.setup();
    const { provider, notifications } = createNotificationRecorder();

    renderWithProviders(<Login />, {
      route: "/login",
      locale: "pt",
      session: userSession,
      notificationProvider: provider,
      api: loginRoutes({ loginReply: errorJson(401) }),
    });
    localStorage.setItem("glomgold-locale:3", "pt-BR");

    await user.type(screen.getByLabelText("Usuário"), "donald");
    await user.type(screen.getByLabelText("Senha"), "wrong");
    await user.click(screen.getByRole("button", { name: "Entrar" }));

    await waitFor(() =>
      expect(notifications).toContainEqual(
        expect.objectContaining({
          type: "error",
          description: "Usuário ou senha inválidos",
        })
      )
    );
    expect(localStorage.getItem(SESSION_KEY)).toBeNull();
    expect(localStorage.getItem("glomgold-locale:3")).toBeNull();
  });
});
