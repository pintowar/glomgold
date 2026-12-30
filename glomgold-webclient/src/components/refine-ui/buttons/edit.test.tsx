import { createRef } from "react";
import { describe, expect, it, vi } from "vitest";
import { fireEvent, screen } from "@testing-library/react";

import { renderWithProviders } from "@/test/render";
import { EditButton } from "./edit";

describe("EditButton", () => {
  it("links to the edit route for recordItemId with a default icon", () => {
    renderWithProviders(<EditButton resource="items" recordItemId={42} />, { route: "/admin/items" });

    const link = screen.getByRole("link");
    expect(link.getAttribute("href")).toContain("/admin/items/edit/42");
    expect(link.querySelector("svg")).not.toBeNull();
    expect(link).toHaveAttribute("data-slot", "button");
  });

  it("infers record id from the current route when recordItemId is omitted", () => {
    renderWithProviders(<EditButton resource="items" />, { route: "/admin/items/edit/55" });

    expect(screen.getByRole("link").getAttribute("href")).toContain("/admin/items/edit/55");
  });

  it("renders custom children when supplied", () => {
    renderWithProviders(<EditButton resource="accounts" recordItemId="acc-1">Edit account</EditButton>, {
      route: "/admin/accounts",
    });

    const link = screen.getByRole("link", { name: "Edit account" });
    expect(link.getAttribute("href")).toContain("/admin/accounts/edit/acc-1");
    expect(link.querySelector("svg")).toBeNull();
  });

  it("calls onClick and prevents navigation when enabled", () => {
    const onClick = vi.fn();
    renderWithProviders(<EditButton resource="items" recordItemId={9} onClick={onClick} />, { route: "/admin/items" });

    const link = screen.getByRole("link");
    expect(fireEvent.click(link)).toBe(false);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("navigates to the edit route when no onClick handler is given", async () => {
    renderWithProviders(<EditButton resource="items" recordItemId={9} />, { route: "/admin/items" });
    fireEvent.click(screen.getByRole("link"));
    expect(window.location.hash).toContain("/admin/items/edit/9");
  });

  it("prevents handler and navigation when disabled", () => {
    const onClick = vi.fn();
    renderWithProviders(<EditButton resource="items" recordItemId={9} disabled onClick={onClick} />, {
      route: "/admin/items",
    });

    expect(fireEvent.click(screen.getByRole("link"))).toBe(false);
    expect(onClick).not.toHaveBeenCalled();
  });

  it("renders nothing when hidden", () => {
    renderWithProviders(<EditButton resource="items" recordItemId={9} hidden />, { route: "/admin/items" });
    expect(screen.queryByRole("link")).toBeNull();
  });

  it("forwards ref to the underlying link", () => {
    const ref = createRef<HTMLButtonElement>();
    renderWithProviders(<EditButton ref={ref} resource="items" recordItemId={9} />, { route: "/admin/items" });

    expect(ref.current).not.toBeNull();
    expect(ref.current?.tagName).toBe("A");
  });
});
