import { describe, expect, it, vi } from "vitest";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { renderWithProviders } from "@/test/render";
import { MonthPicker, YearPicker } from "./period-pickers";

const openSelect = async (user: ReturnType<typeof userEvent.setup>, testId: string) => {
  await user.click(screen.getByTestId(testId));
  return screen.findByRole("listbox");
};

describe("period pickers", () => {
  it("renders localized month labels and changes only the month", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();

    renderWithProviders(
      <MonthPicker value="2024-01" locale="en-US" onChange={onChange} />
    );

    expect(screen.getByTestId("month-picker")).toHaveTextContent("January");
    expect(screen.getByTestId("year-picker")).toHaveTextContent("2024");

    await openSelect(user, "month-picker");
    await user.click(screen.getByRole("option", { name: "March" }));

    expect(onChange).toHaveBeenCalledWith("2024-03");
  });

  it("changes only the year and supports a localized month display", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();

    renderWithProviders(
      <MonthPicker value="2024-03" locale="pt-BR" onChange={onChange} />
    );

    expect(screen.getByTestId("month-picker")).toHaveTextContent(/março/i);

    await openSelect(user, "year-picker");
    await user.click(screen.getByRole("option", { name: "2019" }));

    expect(onChange).toHaveBeenCalledWith("2019-03");
  });

  it("disables both month picker triggers", () => {
    renderWithProviders(
      <MonthPicker value="2024-01" locale="en-US" onChange={() => undefined} disabled />
    );

    expect(screen.getByTestId("month-picker")).toBeDisabled();
    expect(screen.getByTestId("year-picker")).toBeDisabled();
  });

  it("renders year options around the selected year and emits numbers", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();

    renderWithProviders(<YearPicker value={2024} onChange={onChange} />);

    expect(screen.getByTestId("year-picker")).toHaveTextContent("2024");

    await openSelect(user, "year-picker");
    expect(screen.getByRole("option", { name: "2014" })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "2034" })).toBeInTheDocument();

    await user.click(screen.getByRole("option", { name: "2028" }));

    expect(onChange).toHaveBeenCalledWith(2028);
  });

  it("respects the disabled state on the year picker", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();

    renderWithProviders(
      <YearPicker value={2024} onChange={onChange} disabled />
    );

    const trigger = screen.getByTestId("year-picker");
    expect(trigger).toBeDisabled();
    await user.click(trigger);
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
    expect(onChange).not.toHaveBeenCalled();
  });
});
