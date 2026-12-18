import { describe, expect, it, vi } from "vitest";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useForm } from "react-hook-form";

import { renderWithProviders } from "@/test/render";
import { CheckboxInput, SelectInput, TextInput, type SelectOptionGroup } from "./form-fields";

const options = [
  { value: "1", label: "Checking" },
  { value: "2", label: "Credit Card" },
  { value: "savings", label: "Savings Account" },
  { value: "20", label: "Café" },
];

const groups: SelectOptionGroup[] = [
  {
    label: "Essentials",
    options: [
      { value: "10", label: "Food" },
      { value: "11", label: "Rent" },
    ],
  },
  {
    label: "Other",
    options: [{ value: "20", label: "Café" }],
  },
];

const SelectHarness = ({
  allowClear = false,
  disabled = false,
  initial,
  onChange = vi.fn(),
}: {
  allowClear?: boolean;
  disabled?: boolean;
  initial?: string | number;
  onChange?: (value: string | number | undefined) => void;
}) => (
  <SelectInput
    label="Account"
    options={options}
    value={initial}
    onChange={onChange}
    allowClear={allowClear}
    disabled={disabled}
    placeholder="Pick an account"
    error="Required field"
  />
);

const FormHarness = ({ onSubmit }: { onSubmit: (values: { name: string; enabled: boolean }) => void }) => {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<{ name: string; enabled: boolean }>({ defaultValues: { name: "", enabled: false } });

  return (
    <form onSubmit={handleSubmit(onSubmit)}>
      <TextInput
        label="Name"
        error={errors.name?.message}
        {...register("name", { required: "Name is required" })}
      />
      <button type="submit">Save</button>
    </form>
  );
};

describe("form fields", () => {
  it("renders a labelled text input and reports its error", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();

    renderWithProviders(<TextInput label="Description" error="Description is required" onChange={onChange} />);

    const input = screen.getByLabelText("Description");
    expect(screen.getByText("Description is required")).toBeInTheDocument();

    await user.type(input, "Gym");

    expect(input).toHaveValue("Gym");
    expect(onChange).toHaveBeenCalled();
  });

  it("associates a custom text input id and hint-free error markup", () => {
    renderWithProviders(<TextInput id="username" label="Username" error="Please input your username!" />);

    expect(screen.getByLabelText("Username")).toHaveAttribute("id", "username");
    expect(screen.getByText("Please input your username!")).toBeInTheDocument();
  });

  it("opens a select, filters by label ignoring case and accents, and chooses an option", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();

    renderWithProviders(<SelectHarness onChange={onChange} />);

    const trigger = screen.getByRole("combobox", { name: "Account" });
    expect(trigger).toHaveTextContent("Pick an account");
    expect(trigger).toHaveAttribute("aria-expanded", "false");

    await user.click(trigger);

    expect(trigger).toHaveAttribute("aria-expanded", "true");
    const search = screen.getByPlaceholderText("Search...");
    expect(search).toBeInTheDocument();

    await user.type(search, "cafe");
    expect(screen.getByRole("option", { name: "Café" })).toBeInTheDocument();
    expect(screen.queryByRole("option", { name: "Food" })).not.toBeInTheDocument();

    await user.click(screen.getByRole("option", { name: "Café" }));
    expect(onChange).toHaveBeenCalledWith(20);

    await user.click(trigger);
    await user.clear(screen.getByPlaceholderText("Search..."));
    await user.type(screen.getByPlaceholderText("Search..."), "zzz");
    expect(screen.getByText("No results found.")).toBeInTheDocument();
  });

  it("coerces numeric option values and supports grouped options", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();

    renderWithProviders(
      <SelectInput label="Account" groups={groups} value={undefined} onChange={onChange} allowClear />
    );

    await user.click(screen.getByRole("combobox", { name: "Account" }));
    expect(screen.getByRole("group", { name: "Essentials" })).toBeInTheDocument();

    await user.click(screen.getByRole("option", { name: "Rent" }));
    expect(onChange).toHaveBeenCalledWith(11);
  });

  it("shows the selected label and clears the selection via the clear option", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();

    renderWithProviders(<SelectHarness initial="2" allowClear onChange={onChange} />);

    const trigger = screen.getByRole("combobox", { name: "Account" });
    expect(trigger).toHaveTextContent("Credit Card");

    await user.click(trigger);
    await user.click(screen.getByRole("option", { name: "—" }));

    expect(onChange).toHaveBeenCalledWith(undefined);
  });

  it("respects the disabled state", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();

    renderWithProviders(<SelectHarness disabled onChange={onChange} />);

    const trigger = screen.getByRole("combobox", { name: "Account" });
    expect(trigger).toBeDisabled();
    await user.click(trigger);
    expect(onChange).not.toHaveBeenCalled();
  });

  it("toggles a checkbox and calls onCheckedChange with booleans", async () => {
    const user = userEvent.setup();
    const onCheckedChange = vi.fn();

    renderWithProviders(<CheckboxInput label="Enabled" checked={false} onCheckedChange={onCheckedChange} />);

    const checkbox = screen.getByRole("checkbox", { name: "Enabled" });
    expect(checkbox).not.toBeChecked();

    await user.click(checkbox);
    expect(onCheckedChange).toHaveBeenCalledWith(true);
  });

  it("integrates with react-hook-form registration", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();

    renderWithProviders(<FormHarness onSubmit={onSubmit} />);

    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText("Name is required")).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText("Name"), "Groceries");
    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(onSubmit).toHaveBeenCalledWith({ name: "Groceries", enabled: false }, expect.anything());
  });
});
