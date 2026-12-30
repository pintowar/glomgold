import { describe, expect, it } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { renderWithProviders } from "@/test/render";
import { ErrorComponent } from "./error-component";

describe("ErrorComponent", () => {
  it("renders 404 copy and no tooltip when route does not match a resource", () => {
    renderWithProviders(<ErrorComponent />, { route: "/unknown-page" });

    expect(screen.getByRole("heading", { name: "Page not found." })).toBeInTheDocument();
    expect(screen.getByText("The page you're looking for does not exist.")).toBeInTheDocument();
    expect(screen.getByText("404 text")).toBeInTheDocument();
    expect(screen.queryByTestId("error-component-tooltip")).toBeNull();
  });

  it("navigates back to homepage when clicking the back button", async () => {
    const user = userEvent.setup();
    renderWithProviders(<ErrorComponent />, { route: "/unknown-page" });

    await user.click(screen.getByRole("button", { name: "Back to homepage" }));

    await waitFor(() => expect(window.location.hash.replace(/\/$/, "")).toBe("#"));
  });

  it("shows a tooltip with missing action details when resource and action are inferred", async () => {
    const user = userEvent.setup();
    renderWithProviders(<ErrorComponent />, { route: "/admin/users" });

    const icon = await screen.findByTestId("error-component-tooltip");
    await user.hover(icon);

    const tooltip = await screen.findByRole("tooltip");
    expect(tooltip).toHaveTextContent('You may have forgotten to add the "list" component to "users" resource.');
  });
});
