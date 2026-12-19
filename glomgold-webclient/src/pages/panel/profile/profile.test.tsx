import { describe, expect, it } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { SESSION_KEY } from "@/constants";
import type { SessionUser } from "@/providers/session";
import { errorJson, json, type ApiReply, type ApiRoute } from "@/test/api";
import { createNotificationRecorder } from "@/test/notifications";
import { renderWithProviders } from "@/test/render";
import { ProfilePanel } from "./index";

const profile = {
  name: "Donald Duck",
  email: "donald@glomgold.com",
  locale: "en_US",
  timezone: "UTC",
};

const session: SessionUser = {
  username: "donald",
  name: "Donald Duck",
  email: "donald@glomgold.com",
  roles: ["ROLE_USER"],
  userId: 3,
  locale: "en-US",
  currency: "USD",
  symbol: "$",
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

const renderProfile = ({
  overrides = [],
  profileReply = json(profile),
}: {
  overrides?: ApiRoute[];
  profileReply?: ApiReply | ApiRoute["reply"];
} = {}) => {
  const requests: RecordedRequest[] = [];
  const defaultRoutes: ApiRoute[] = [
    { method: "GET", path: "/api/panel/locales", reply: json(["en_US", "pt_BR"]) },
    { method: "GET", path: "/api/panel/timezones", reply: json(["UTC", "America/Sao_Paulo"]) },
    { method: "GET", path: "/api/panel/profile", reply: profileReply },
    { method: "PATCH", path: "/api/panel/profile", reply: json(profile) },
    { method: "POST", path: "/api/panel/profile/password", reply: json({}) },
    { method: "POST", path: "/api/logout", reply: json({}) },
  ];
  const { provider, notifications } = createNotificationRecorder();
  const result = renderWithProviders(<ProfilePanel />, {
    api: recorded([...overrides, ...defaultRoutes], requests),
    route: "/panel/profile",
    session,
    notificationProvider: provider,
  });
  return { ...result, requests, notifications };
};

const requestsFor = (requests: RecordedRequest[], path: string, method?: string) =>
  requests.filter((request) => request.path === path && (!method || request.method === method));

describe("ProfilePanel", () => {
  it("renders both cards and loads profile fields and select options", async () => {
    const user = userEvent.setup();
    renderProfile();

    expect(screen.getByText("Profile Information")).toBeInTheDocument();
    expect(screen.getByText("Change Password")).toBeInTheDocument();
    expect(screen.getByLabelText("Actual Password")).toBeInTheDocument();
    expect(screen.getByLabelText("New Password")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Change" })).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByLabelText("Name")).toHaveValue("Donald Duck");
      expect(screen.getByLabelText("E-mail")).toHaveValue("donald@glomgold.com");
    });
    expect(screen.getByRole("combobox", { name: "Locale" })).toHaveTextContent("en_US");
    expect(screen.getByRole("combobox", { name: "Timezone" })).toHaveTextContent("UTC");

    await user.click(screen.getByRole("combobox", { name: "Timezone" }));
    expect(await screen.findByRole("option", { name: "America/Sao_Paulo" })).toBeInTheDocument();
  });

  it("updates profile information and notifies on success", async () => {
    const user = userEvent.setup();
    const { requests, notifications } = renderProfile();
    await waitFor(() => expect(screen.getByLabelText("Name")).toHaveValue("Donald Duck"));

    const nameInput = screen.getByLabelText("Name");
    const emailInput = screen.getByLabelText("E-mail");
    await user.clear(nameInput);
    await user.type(nameInput, "Donald Fauntleroy Duck");
    expect(nameInput).toHaveValue("Donald Fauntleroy Duck");
    await user.clear(emailInput);
    await user.type(emailInput, "donald.duck@glomgold.com");

    await user.click(screen.getByRole("combobox", { name: "Locale" }));
    await user.click(await screen.findByRole("option", { name: "pt_BR" }));
    await user.click(screen.getByRole("combobox", { name: "Timezone" }));
    await user.click(await screen.findByRole("option", { name: "America/Sao_Paulo" }));
    await user.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => expect(requestsFor(requests, "/api/panel/profile", "PATCH")).toHaveLength(1));
    expect(requestsFor(requests, "/api/panel/profile", "PATCH")[0]?.body).toEqual({
      name: "Donald Fauntleroy Duck",
      email: "donald.duck@glomgold.com",
      locale: "pt_BR",
      timezone: "America/Sao_Paulo",
    });
    await waitFor(() =>
      expect(notifications).toContainEqual(
        expect.objectContaining({ type: "success", description: "Profile updated." })
      )
    );
  });

  it("does not submit profile updates when required fields are empty", async () => {
    const user = userEvent.setup();
    const { requests } = renderProfile();
    await waitFor(() => expect(screen.getByLabelText("Name")).toHaveValue("Donald Duck"));

    await user.clear(screen.getByLabelText("Name"));
    await user.clear(screen.getByLabelText("E-mail"));
    await user.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => expect(screen.getByLabelText("Name")).toHaveValue(""));
    expect(requestsFor(requests, "/api/panel/profile", "PATCH")).toHaveLength(0);
  });

  it("shows the specific conflict message when the email is already in use", async () => {
    const user = userEvent.setup();
    const { notifications } = renderProfile({
      overrides: [{ method: "PATCH", path: "/api/panel/profile", reply: errorJson(409) }],
    });
    await waitFor(() => expect(screen.getByLabelText("Name")).toHaveValue("Donald Duck"));

    await user.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() =>
      expect(notifications).toContainEqual(
        expect.objectContaining({
          type: "error",
          description: "E-mail already in use.",
        })
      )
    );
  });

  it("shows the generic profile error message for other update failures", async () => {
    const user = userEvent.setup();
    const { notifications } = renderProfile({
      overrides: [{ method: "PATCH", path: "/api/panel/profile", reply: errorJson(500) }],
    });
    await waitFor(() => expect(screen.getByLabelText("Name")).toHaveValue("Donald Duck"));

    await user.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() =>
      expect(notifications).toContainEqual(
        expect.objectContaining({
          type: "error",
          description: "Could not update profile.",
        })
      )
    );
  });

  it("validates the password form, changes the password, and logs the user out", async () => {
    const user = userEvent.setup();
    const { requests, notifications } = renderProfile();

    await user.click(screen.getByRole("button", { name: "Change" }));
    expect(requestsFor(requests, "/api/panel/profile/password", "POST")).toHaveLength(0);

    await user.type(screen.getByLabelText("Actual Password"), "old-password");
    await user.type(screen.getByLabelText("New Password"), "new-password");
    await user.click(screen.getByRole("button", { name: "Change" }));

    await waitFor(() =>
      expect(requestsFor(requests, "/api/panel/profile/password", "POST")).toHaveLength(1)
    );
    expect(requestsFor(requests, "/api/panel/profile/password", "POST")[0]?.body).toEqual({
      actualPassword: "old-password",
      newPassword: "new-password",
    });
    await waitFor(() =>
      expect(notifications).toContainEqual(
        expect.objectContaining({ type: "success", description: "Password changed." })
      )
    );
    await waitFor(() => expect(requestsFor(requests, "/api/logout", "POST")).toHaveLength(1));
    await waitFor(() => expect(localStorage.getItem(SESSION_KEY)).toBeNull());
  });

  it("keeps the user signed in and notifies when the password change fails", async () => {
    const user = userEvent.setup();
    const { requests, notifications } = renderProfile({
      overrides: [
        { method: "POST", path: "/api/panel/profile/password", reply: errorJson(500) },
      ],
    });

    await user.type(screen.getByLabelText("Actual Password"), "old-password");
    await user.type(screen.getByLabelText("New Password"), "new-password");
    await user.click(screen.getByRole("button", { name: "Change" }));

    await waitFor(() =>
      expect(notifications).toContainEqual(
        expect.objectContaining({ type: "error", description: "Could not change password." })
      )
    );
    expect(requestsFor(requests, "/api/logout", "POST")).toHaveLength(0);
    expect(localStorage.getItem(SESSION_KEY)).toContain("donald");
  });

  it("renders with empty select options when option requests fail to return arrays", async () => {
    renderProfile({
      overrides: [
        { method: "GET", path: "/api/panel/locales", reply: json(null) },
        { method: "GET", path: "/api/panel/timezones", reply: json({}) },
      ],
    });

    await waitFor(() => expect(screen.getByLabelText("Name")).toHaveValue("Donald Duck"));
    expect(screen.getByRole("combobox", { name: "Locale" })).toHaveTextContent("");
    expect(screen.getByRole("combobox", { name: "Timezone" })).toHaveTextContent("");
  });
});
