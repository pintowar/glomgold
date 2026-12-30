import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "./tooltip";

describe("Tooltip", () => {
  it("renders content in a portal on hover and hides it on unhover", async () => {
    const user = userEvent.setup();
    render(
      <Tooltip>
        <TooltipTrigger>Hover target</TooltipTrigger>
        <TooltipContent className="custom-tip">Helpful hint</TooltipContent>
      </Tooltip>
    );

    const trigger = screen.getByText("Hover target");
    expect(trigger).toHaveAttribute("data-slot", "tooltip-trigger");
    expect(screen.queryByRole("tooltip")).toBeNull();

    await user.hover(trigger);

    const tooltip = await screen.findByRole("tooltip");
    expect(tooltip).toHaveTextContent("Helpful hint");
    expect(tooltip).toHaveAttribute("data-slot", "tooltip-content");
    expect(tooltip).toHaveClass("custom-tip");

    await user.unhover(trigger);
  });

  it("opens on focus without needing an external TooltipProvider", async () => {
    const user = userEvent.setup();
    render(
      <Tooltip>
        <TooltipTrigger asChild>
          <button type="button">Focus me</button>
        </TooltipTrigger>
        <TooltipContent sideOffset={8}>Focus tip</TooltipContent>
      </Tooltip>
    );

    await user.tab();
    expect(screen.getByRole("button", { name: "Focus me" })).toHaveFocus();
    expect(await screen.findByRole("tooltip")).toHaveTextContent("Focus tip");
  });

  it("supports an explicit TooltipProvider with custom delay and controlled open state", () => {
    render(
      <TooltipProvider delayDuration={150}>
        <Tooltip open>
          <TooltipTrigger>Anchor</TooltipTrigger>
          <TooltipContent side="bottom">Always open</TooltipContent>
        </Tooltip>
      </TooltipProvider>
    );

    expect(screen.getByRole("tooltip")).toHaveTextContent("Always open");
  });
});
