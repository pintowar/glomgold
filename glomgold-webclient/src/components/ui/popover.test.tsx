import { describe, expect, it } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { Popover, PopoverContent, PopoverTrigger } from "./popover";

describe("Popover", () => {
  it("opens on trigger click and closes on Escape", async () => {
    const user = userEvent.setup();
    render(
      <Popover>
        <PopoverTrigger>Open popover</PopoverTrigger>
        <PopoverContent className="custom-popover" align="start" sideOffset={10}>
          Popover body
        </PopoverContent>
      </Popover>
    );

    const trigger = screen.getByRole("button", { name: "Open popover" });
    expect(trigger).toHaveAttribute("data-slot", "popover-trigger");
    expect(trigger).toHaveAttribute("aria-expanded", "false");

    await user.click(trigger);

    expect(trigger).toHaveAttribute("aria-expanded", "true");
    const content = await waitFor(() => {
      const el = document.querySelector('[data-slot="popover-content"]');
      expect(el).not.toBeNull();
      return el as HTMLElement;
    });
    expect(content).toHaveTextContent("Popover body");
    expect(content).toHaveClass("custom-popover");
    expect(content).toHaveAttribute("data-align", "start");

    await user.keyboard("{Escape}");
    await waitFor(() => expect(document.querySelector('[data-slot="popover-content"]')).toBeNull());
    expect(trigger).toHaveAttribute("aria-expanded", "false");
  });

  it("supports controlled open state", () => {
    render(
      <Popover open>
        <PopoverTrigger>Trigger</PopoverTrigger>
        <PopoverContent>Controlled content</PopoverContent>
      </Popover>
    );

    expect(document.querySelector('[data-slot="popover-content"]')).toHaveTextContent("Controlled content");
  });
});
