import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "./tabs";

const renderTabs = (onValueChange?: (value: string) => void) =>
  render(
    <Tabs defaultValue="monthly" onValueChange={onValueChange}>
      <TabsList>
        <TabsTrigger value="monthly">Monthly</TabsTrigger>
        <TabsTrigger value="yearly">Yearly</TabsTrigger>
        <TabsTrigger value="disabled" disabled>
          Disabled
        </TabsTrigger>
      </TabsList>
      <TabsContent value="monthly">Monthly content</TabsContent>
      <TabsContent value="yearly">Yearly content</TabsContent>
      <TabsContent value="disabled">Disabled content</TabsContent>
    </Tabs>
  );

describe("Tabs", () => {
  it("shows the default tab panel and switches panels on click", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    renderTabs(onValueChange);

    const monthlyTab = screen.getByRole("tab", { name: "Monthly" });
    const yearlyTab = screen.getByRole("tab", { name: "Yearly" });

    expect(monthlyTab).toHaveAttribute("data-state", "active");
    expect(monthlyTab).toHaveAttribute("data-slot", "tabs-trigger");
    expect(screen.getByRole("tabpanel")).toHaveTextContent("Monthly content");
    expect(screen.getByText("Monthly content")).toHaveAttribute("data-slot", "tabs-content");

    await user.click(yearlyTab);

    expect(yearlyTab).toHaveAttribute("data-state", "active");
    expect(monthlyTab).toHaveAttribute("data-state", "inactive");
    expect(screen.getByRole("tabpanel")).toHaveTextContent("Yearly content");
    expect(onValueChange).toHaveBeenCalledWith("yearly");
  });

  it("marks the tablist and triggers with data slots and keeps disabled tabs inert", async () => {
    const user = userEvent.setup();
    const { container } = renderTabs();

    expect(container.querySelector('[data-slot="tabs"]')).not.toBeNull();
    expect(screen.getByRole("tablist")).toHaveAttribute("data-slot", "tabs-list");

    const disabledTab = screen.getByRole("tab", { name: "Disabled" });
    await user.click(disabledTab);
    expect(disabledTab).toHaveAttribute("data-state", "inactive");
    expect(screen.getByRole("tab", { name: "Monthly" })).toHaveAttribute("data-state", "active");
  });
});
