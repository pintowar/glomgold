import { createRef } from "react";
import { describe, expect, it, vi } from "vitest";
import { fireEvent, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { renderWithProviders } from "@/test/render";
import { CreateButton } from "./create";

describe("CreateButton", () => {
  it("renders a link to the resource create route with the default label", () => {
    renderWithProviders(<CreateButton />, { route: "/admin/items" });

    const link = screen.getByRole("link", { name: "Create" });
    expect(link.getAttribute("href")).toContain("/admin/items/create");
    expect(link).toHaveAttribute("data-slot", "button");
  });

  it("uses the resource prop and custom meta to build the link", () => {
    renderWithProviders(<CreateButton resource="accounts" meta={{ parentId: 3 }} />, { route: "/admin/items" });

    const link = screen.getByRole("link");
    expect(link.getAttribute("href")).toContain("/admin/accounts/create");
  });

  it("renders custom children instead of the default label", () => {
    renderWithProviders(<CreateButton>New account</CreateButton>, { route: "/admin/accounts" });

    expect(screen.getByRole("link", { name: "New account" })).toBeInTheDocument();
    expect(screen.queryByText("Create")).toBeNull();
  });

  it("invokes onClick and prevents navigation when enabled and onClick is provided", () => {
    const onClick = vi.fn();
    renderWithProviders(<CreateButton onClick={onClick} />, { route: "/admin/items" });

    const link = screen.getByRole("link", { name: "Create" });
    expect(fireEvent.click(link)).toBe(false);
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(window.location.hash).not.toContain("/admin/items/create");
  });

  it("navigates to the create route when no onClick handler is given", async () => {
    const user = userEvent.setup();
    renderWithProviders(<CreateButton />, { route: "/admin/items" });

    await user.click(screen.getByRole("link", { name: "Create" }));
    expect(window.location.hash).toContain("/admin/items/create");
  });

  it("blocks click handler and prevents navigation when disabled", async () => {
    const onClick = vi.fn();
    renderWithProviders(<CreateButton disabled onClick={onClick} />, { route: "/admin/items" });

    const link = screen.getByRole("link", { name: "Create" });
    expect(link).toHaveAttribute("disabled");
    expect(fireEvent.click(link)).toBe(false);
    expect(onClick).not.toHaveBeenCalled();
    expect(window.location.hash).not.toContain("/admin/items/create");
  });

  it("renders nothing when hidden via prop", () => {
    renderWithProviders(<CreateButton hidden />, { route: "/admin/items" });
    expect(screen.queryByRole("link")).toBeNull();
  });

  it("forwards ref to the underlying link and responds to user clicks", async () => {
    const user = userEvent.setup();
    const ref = createRef<HTMLButtonElement>();
    const onClick = vi.fn();
    renderWithProviders(<CreateButton ref={ref} onClick={onClick} />, { route: "/admin/items" });

    expect(ref.current).not.toBeNull();
    await user.click(screen.getByRole("link", { name: "Create" }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });
});
