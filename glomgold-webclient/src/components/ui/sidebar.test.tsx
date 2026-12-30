import { afterEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
} from "./sidebar";

const originalInnerWidth = window.innerWidth;

const setViewportWidth = (width: number) => {
  Object.defineProperty(window, "innerWidth", { writable: true, configurable: true, value: width });
};

afterEach(() => {
  setViewportWidth(originalInnerWidth);
  document.cookie = "sidebar_state=; path=/; max-age=0";
});

describe("Sidebar", () => {
  it("throws when sidebar components are used outside SidebarProvider", () => {
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(() => render(<Sidebar>Orphan</Sidebar>)).toThrow("useSidebar must be used within a SidebarProvider.");
    consoleSpy.mockRestore();
  });

  it("toggles desktop sidebar via trigger, keyboard shortcuts and cookie persistence", async () => {
    const user = userEvent.setup();
    const onTriggerClick = vi.fn();
    const { container } = render(
      <SidebarProvider defaultOpen>
        <SidebarTrigger onClick={onTriggerClick} />
        <Sidebar collapsible="icon">
          <SidebarContent>Nav items</SidebarContent>
        </Sidebar>
      </SidebarProvider>
    );

    const sidebar = container.querySelector('[data-slot="sidebar"]') as HTMLElement;
    expect(sidebar).toHaveAttribute("data-state", "expanded");
    expect(sidebar).toHaveAttribute("data-collapsible", "");

    const trigger = screen.getByRole("button", { name: "Toggle Sidebar" });
    expect(trigger).toHaveAttribute("data-slot", "sidebar-trigger");

    await user.click(trigger);
    expect(onTriggerClick).toHaveBeenCalledTimes(1);
    expect(sidebar).toHaveAttribute("data-state", "collapsed");
    expect(sidebar).toHaveAttribute("data-collapsible", "icon");
    expect(document.cookie).toContain("sidebar_state=false");

    fireEvent.keyDown(window, { key: "b", ctrlKey: true });
    expect(sidebar).toHaveAttribute("data-state", "expanded");
    expect(document.cookie).toContain("sidebar_state=true");

    fireEvent.keyDown(window, { key: "b", metaKey: true });
    expect(sidebar).toHaveAttribute("data-state", "collapsed");

    fireEvent.keyDown(window, { key: "b" });
    fireEvent.keyDown(window, { key: "k", ctrlKey: true });
    expect(sidebar).toHaveAttribute("data-state", "collapsed");
  });

  it("supports controlled open state through onOpenChange and custom trigger children", () => {
    const onOpenChange = vi.fn();
    render(
      <SidebarProvider open={false} onOpenChange={onOpenChange} style={{ "--sidebar-width": "20rem" } as React.CSSProperties}>
        <SidebarTrigger data-testid="trigger">Custom toggle</SidebarTrigger>
        <Sidebar>Controlled nav</Sidebar>
      </SidebarProvider>
    );

    const trigger = screen.getByTestId("trigger");
    expect(trigger).toHaveTextContent("Custom toggle");
    expect(trigger).not.toHaveTextContent("Toggle Sidebar");

    fireEvent.click(trigger);
    expect(onOpenChange).toHaveBeenCalledWith(true);
    // Controlled prop did not change, so state remains collapsed.
    expect(document.querySelector('[data-slot="sidebar"]')).toHaveAttribute("data-state", "collapsed");
  });

  it("renders collapsible='none' sidebar and layout slot wrappers", () => {
    const { container } = render(
      <SidebarProvider style={{ "--sidebar-width": "20rem" } as React.CSSProperties}>
        <Sidebar collapsible="none" side="right" variant="floating" className="none-sidebar">
          Plain content
        </Sidebar>
        <SidebarInset className="inset-custom">
          <SidebarHeader className="head-custom">Header</SidebarHeader>
          <SidebarFooter className="foot-custom">Footer</SidebarFooter>
        </SidebarInset>
      </SidebarProvider>
    );

    const sidebar = container.querySelector('[data-slot="sidebar"]') as HTMLElement;
    expect(sidebar).toHaveClass("none-sidebar");
    expect(container.querySelector('[data-slot="sidebar-gap"]')).toBeNull();
    expect(container.querySelector('[data-slot="sidebar-inset"]')).toHaveClass("inset-custom");
    expect(container.querySelector('[data-slot="sidebar-header"]')).toHaveClass("head-custom");
    expect(container.querySelector('[data-slot="sidebar-footer"]')).toHaveClass("foot-custom");
    expect(container.querySelector('[data-slot="sidebar-wrapper"]')).toHaveStyle("--sidebar-width: 20rem");
  });

  it("renders desktop variants, sides and layout wrappers", () => {
    const { container, rerender } = render(
      <SidebarProvider defaultOpen={true}>
        <Sidebar side="right" variant="inset" collapsible="offcanvas" className="container-custom">
          Right side
        </Sidebar>
      </SidebarProvider>
    );

    const root = container.querySelector('[data-slot="sidebar"]') as HTMLElement;
    expect(root).toHaveAttribute("data-side", "right");
    expect(root).toHaveAttribute("data-variant", "inset");
    expect(container.querySelector('[data-slot="sidebar-gap"]')).not.toBeNull();
    expect(container.querySelector('[data-slot="sidebar-container"]')).toHaveClass("container-custom");
    expect(container.querySelector('[data-slot="sidebar-inner"]')).not.toBeNull();

    rerender(
      <SidebarProvider defaultOpen={true}>
        <Sidebar side="left" variant="sidebar" collapsible="offcanvas">
          Left side
        </Sidebar>
      </SidebarProvider>
    );
    expect(container.querySelector('[data-slot="sidebar"]')).toHaveAttribute("data-side", "left");
    expect(container.querySelector('[data-slot="sidebar-gap"]')).not.toBeNull();
  });

  it("renders mobile sheet sidebar and toggles openMobile instead of desktop state", async () => {
    setViewportWidth(500);
    const { container } = render(
      <SidebarProvider defaultOpen>
        <SidebarTrigger />
        <Sidebar side="left" collapsible="offcanvas">
          Mobile menu content
        </Sidebar>
      </SidebarProvider>
    );

    await waitFor(() => {
      expect(container.querySelector('[data-slot="sidebar"]')).toBeNull();
    });
    expect(screen.getByText("Toggle Sidebar")).toBeInTheDocument();

    fireEvent.keyDown(window, { key: "b", ctrlKey: true });

    const mobileSidebar = await screen.findByText("Mobile menu content");
    const sheetSidebar = document.querySelector('[data-slot="sidebar"][data-mobile="true"]');
    expect(sheetSidebar).not.toBeNull();
    expect(sheetSidebar).toContainElement(mobileSidebar);
    expect(sheetSidebar).toHaveAttribute("data-sidebar", "sidebar");

    // Ctrl+B again toggles openMobile closed.
    fireEvent.keyDown(window, { key: "b", ctrlKey: true });
    await waitFor(() => expect(document.querySelector('[data-slot="sidebar"][data-mobile="true"]')).toBeNull());
    expect(document.cookie).not.toContain("sidebar_state=");
  });

  it("renders group, menu primitives and SidebarGroupLabel asChild", () => {
    render(
      <SidebarProvider>
        <Sidebar collapsible="none">
          <SidebarGroup>
            <SidebarGroupLabel asChild className="label-custom">
              <a href="#section">Section label</a>
            </SidebarGroupLabel>
            <SidebarGroupContent className="group-content-custom">
              <SidebarMenu>
                <SidebarMenuItem>Item 1</SidebarMenuItem>
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
          <SidebarGroupLabel>Default label</SidebarGroupLabel>
        </Sidebar>
      </SidebarProvider>
    );

    const linkLabel = screen.getByRole("link", { name: "Section label" });
    expect(linkLabel).toHaveAttribute("data-slot", "sidebar-group-label");
    expect(linkLabel).toHaveClass("label-custom");
    expect(screen.getByText("Default label").tagName).toBe("DIV");
    expect(screen.getByText("Section label").closest('[data-slot="sidebar-group"]')).not.toBeNull();
    expect(document.querySelector('[data-slot="sidebar-group-content"]')).toHaveClass("group-content-custom");
    expect(screen.getByText("Item 1").closest("ul")).toHaveAttribute("data-slot", "sidebar-menu");
    expect(screen.getByText("Item 1").tagName).toBe("LI");
    expect(screen.getByText("Item 1")).toHaveAttribute("data-slot", "sidebar-menu-item");
  });

  describe("SidebarMenuButton", () => {
    it("renders plain button with variants, sizes and active state when no tooltip", () => {
      render(
        <SidebarProvider>
          <SidebarMenuButton isActive variant="outline" size="lg" className="btn-custom">
            Dashboard
          </SidebarMenuButton>
          <SidebarMenuButton size="sm">Small action</SidebarMenuButton>
        </SidebarProvider>
      );

      const activeButton = screen.getByRole("button", { name: "Dashboard" });
      expect(activeButton).toHaveAttribute("data-slot", "sidebar-menu-button");
      expect(activeButton).toHaveAttribute("data-active", "true");
      expect(activeButton).toHaveAttribute("data-size", "lg");
      expect(activeButton).toHaveClass("btn-custom");
      expect(screen.getByRole("button", { name: "Small action" })).toHaveAttribute("data-size", "sm");
    });

    it("supports asChild rendering", () => {
      render(
        <SidebarProvider>
          <SidebarMenuButton asChild isActive={false}>
            <a href="#home">Home link</a>
          </SidebarMenuButton>
        </SidebarProvider>
      );

      const link = screen.getByRole("link", { name: "Home link" });
      expect(link).toHaveAttribute("data-slot", "sidebar-menu-button");
      expect(link).toHaveAttribute("data-active", "false");
    });

    it("wraps button in tooltip and hides tooltip when expanded", async () => {
      const user = userEvent.setup();
      render(
        <SidebarProvider defaultOpen>
          <SidebarMenuButton tooltip="Reports hint">Reports</SidebarMenuButton>
        </SidebarProvider>
      );

      const button = screen.getByRole("button", { name: "Reports" });
      await user.hover(button);

      await waitFor(() => {
        const content = document.querySelector('[data-slot="tooltip-content"]');
        expect(content).not.toBeNull();
        expect(content).toHaveAttribute("hidden");
      });
    });

    it("shows string tooltip content when collapsed on desktop", async () => {
      const user = userEvent.setup();
      render(
        <SidebarProvider defaultOpen={false}>
          <SidebarMenuButton tooltip="Reports hint">Reports</SidebarMenuButton>
        </SidebarProvider>
      );

      const button = screen.getByRole("button", { name: "Reports" });
      await user.hover(button);

      await waitFor(() => {
        const content = document.querySelector('[data-slot="tooltip-content"]');
        expect(content).not.toBeNull();
        expect(content).not.toHaveAttribute("hidden");
      });
    });

    it("accepts tooltip props object and hides tooltip on mobile when collapsed", async () => {
      setViewportWidth(500);
      const user = userEvent.setup();
      render(
        <SidebarProvider defaultOpen={false}>
          <SidebarMenuButton tooltip={{ children: "Object tip", side: "top" }}>Mobile item</SidebarMenuButton>
        </SidebarProvider>
      );

      await act(async () => {});
      const button = screen.getByRole("button", { name: "Mobile item" });
      await user.hover(button);

      await waitFor(() => {
        const content = document.querySelector('[data-slot="tooltip-content"]');
        expect(content).not.toBeNull();
        expect(content).toHaveAttribute("hidden");
      });
    });
  });
});
