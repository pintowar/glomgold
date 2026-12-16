import { describe, expect, it, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useForm } from "react-hook-form";

import { json } from "@/test/api";
import { renderWithProviders } from "@/test/render";
import type { IAccount, ICategory, ICategoryGroup, IUser } from "@/interfaces";
import { AccountFormFields } from "./AccountFormFields";
import { CategoryFormFields } from "./CategoryFormFields";
import { CategoryGroupFormFields } from "./CategoryGroupFormFields";
import { ItemFormFields, type ItemFormValues } from "./ItemFormFields";
import { UserFormFields } from "./UserFormFields";

const userOptions = [
  { value: "1", label: "Donald" },
  { value: "2", label: "Mickey" },
];

const baseGroup: Omit<ICategoryGroup, "id" | "name" | "userId"> = {
  version: 1,
  color: "#6B7280",
  position: 0,
  isSystem: false,
};

const categoryGroups: ICategoryGroup[] = [
  { ...baseGroup, id: 1, name: "Essentials", userId: 1 },
  { ...baseGroup, id: 2, name: "Others", userId: 2 },
];

const AccountFormHarness = ({ onSave }: { onSave: (values: IAccount) => void }) => {
  const {
    register,
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<IAccount>({
    defaultValues: { type: "CHECKING", currency: "USD" },
  });

  return (
    <form onSubmit={handleSubmit(onSave)}>
      <AccountFormFields
        register={register}
        control={control}
        errors={errors}
        userOptions={userOptions}
      />
      <button type="submit">Save</button>
    </form>
  );
};

const CategoryFormHarness = ({
  onSave,
  defaultName = "Food",
  userDisabled = false,
}: {
  onSave: (values: ICategory) => void;
  defaultName?: string;
  userDisabled?: boolean;
}) => {
  const {
    register,
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<ICategory>({
    defaultValues: { color: "#6B7280", name: defaultName },
  });

  return (
    <form onSubmit={handleSubmit(onSave)}>
      <CategoryFormFields
        register={register}
        control={control}
        errors={errors}
        groups={categoryGroups}
        userId={1}
        userOptions={userOptions}
        userDisabled={userDisabled}
      />
      <button type="submit">Save</button>
    </form>
  );
};

const CategoryGroupFormHarness = ({ onSave }: { onSave: (values: ICategoryGroup) => void }) => {
  const {
    register,
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<ICategoryGroup>({
    defaultValues: { color: "#6B7280", position: 0, name: "" },
  });

  return (
    <form onSubmit={handleSubmit(onSave)}>
      <CategoryGroupFormFields
        register={register}
        control={control}
        errors={errors}
        userOptions={userOptions}
      />
      <button type="submit">Save</button>
    </form>
  );
};

const ItemFormHarness = ({ onSave }: { onSave: (values: ItemFormValues) => void }) => {
  const {
    register,
    control,
    setValue,
    watch,
    handleSubmit,
    formState: { errors },
  } = useForm<ItemFormValues>({
    defaultValues: {
      itemType: "EXPENSE",
      description: "Lunch",
      value: 12.5,
      year: 2024,
      month: 1,
    },
  });

  return (
    <form onSubmit={handleSubmit(onSave)}>
      <ItemFormFields
        register={register}
        control={control}
        errors={errors}
        setValue={setValue}
        watch={watch}
      />
      <button type="submit">Save</button>
    </form>
  );
};

const UserFormHarness = ({ onSave }: { onSave: (values: IUser) => void }) => {
  const {
    register,
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<IUser>({
    defaultValues: {
      name: "Donald",
      username: "donald",
      email: "donald@example.com",
      locale: "en_US",
      timezone: "UTC",
      enabled: true,
      admin: false,
    },
  });

  return (
    <form onSubmit={handleSubmit(onSave)}>
      <UserFormFields register={register} control={control} errors={errors} />
      <button type="submit">Save</button>
    </form>
  );
};

describe("AccountFormFields", () => {
  it("validates required fields and submits normalized values", async () => {
    const user = userEvent.setup();
    const onSave = vi.fn();

    renderWithProviders(<AccountFormHarness onSave={onSave} />);

    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText("Please input a name!")).toBeInTheDocument();
    expect(await screen.findByText("Please select an user!")).toBeInTheDocument();
    expect(onSave).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText("Name"), "Savings");
    await user.clear(screen.getByLabelText("Currency"));
    await user.type(screen.getByLabelText("Currency"), "EUR");
    await user.click(screen.getByRole("combobox", { name: "User" }));
    await user.click(await screen.findByRole("option", { name: "Donald" }));
    await user.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => expect(onSave).toHaveBeenCalled());
    expect(onSave.mock.calls[0]?.[0]).toMatchObject({
      name: "Savings",
      type: "CHECKING",
      currency: "EUR",
      userId: 1,
    });
  });
});

describe("CategoryFormFields", () => {
  it("filters groups by user, allows clearing and submits selected values", async () => {
    const user = userEvent.setup();
    const onSave = vi.fn();

    renderWithProviders(<CategoryFormHarness onSave={onSave} />);

    await user.click(screen.getByRole("combobox", { name: "Group" }));
    expect(await screen.findByRole("option", { name: "Essentials" })).toBeInTheDocument();
    expect(screen.queryByRole("option", { name: "Others" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("option", { name: "Essentials" }));

    await user.click(screen.getByRole("combobox", { name: "User" }));
    await user.click(await screen.findByRole("option", { name: "Mickey" }));

    await user.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(onSave).toHaveBeenCalled());
    expect(onSave.mock.calls[0]?.[0]).toMatchObject({
      name: "Food",
      groupId: 1,
      userId: 2,
    });
  });

  it("shows the required name error", async () => {
    const user = userEvent.setup();

    renderWithProviders(
      <CategoryFormHarness onSave={vi.fn()} defaultName="" userDisabled />
    );
    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(await screen.findByText("Please input a name!")).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "User" })).toBeDisabled();
  });
});

describe("CategoryGroupFormFields", () => {
  it("submits name, color, numeric position and selected user", async () => {
    const user = userEvent.setup();
    const onSave = vi.fn();

    renderWithProviders(<CategoryGroupFormHarness onSave={onSave} />);

    await user.type(screen.getByLabelText("Name"), "Bills");
    await user.clear(screen.getByLabelText("Position"));
    await user.type(screen.getByLabelText("Position"), "7");
    await user.click(screen.getByRole("combobox", { name: "User" }));
    await user.click(await screen.findByRole("option", { name: "Mickey" }));
    await user.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => expect(onSave).toHaveBeenCalled());
    expect(onSave.mock.calls[0]?.[0]).toMatchObject({
      name: "Bills",
      color: "#6B7280",
      position: 7,
      userId: 2,
    });
  });
});

describe("ItemFormFields", () => {
  const users: IUser[] = [
    {
      id: 1,
      version: 1,
      username: "donald",
      email: "donald@example.com",
      name: "Donald",
      locale: "en_US",
      timezone: "UTC",
      enabled: true,
      admin: false,
    },
  ];
  const accounts: IAccount[] = [
    { id: 10, version: 1, name: "Checking", currency: "USD", type: "CHECKING", userId: 1 },
  ];
  const categories: ICategory[] = [
    { id: 5, version: 1, name: "Food", color: "#f00", isSystem: false, userId: 1, groupId: 1 },
  ];
  const groups: ICategoryGroup[] = [{ ...baseGroup, id: 1, name: "Essentials", userId: 1 }];

  const api = [
    { method: "GET", path: "/api/users", reply: json(users) },
    { method: "GET", path: "/api/accounts", reply: json(accounts) },
    { method: "GET", path: "/api/categories", reply: json(categories) },
    { method: "GET", path: "/api/category-groups", reply: json(groups) },
  ];

  it("loads select options, resets dependent selects on user change and saves", async () => {
    const user = userEvent.setup();
    const onSave = vi.fn();

    renderWithProviders(<ItemFormHarness onSave={onSave} />, { api });

    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(onSave).not.toHaveBeenCalled();

    await user.click(screen.getByRole("combobox", { name: "User" }));
    await user.click(await screen.findByRole("option", { name: "Donald" }));

    await user.click(screen.getByRole("combobox", { name: "Account" }));
    await user.click(await screen.findByRole("option", { name: "Checking" }));

    await user.click(screen.getByRole("combobox", { name: "Category" }));
    expect(await screen.findByText("Essentials")).toBeInTheDocument();
    await user.click(await screen.findByRole("option", { name: "Food" }));

    await user.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(onSave).toHaveBeenCalled());
    expect(onSave.mock.calls[0]?.[0]).toMatchObject({
      itemType: "EXPENSE",
      description: "Lunch",
      value: 12.5,
      year: 2024,
      month: 1,
      userId: 1,
      accountId: 10,
      categoryId: 5,
    });
  });
});

describe("UserFormFields", () => {
  it("loads locale/timezone options, toggles checkboxes and submits", async () => {
    const user = userEvent.setup();
    const onSave = vi.fn();

    renderWithProviders(<UserFormHarness onSave={onSave} />, {
      api: [
        { method: "GET", path: "/api/users/locales", reply: json(["en_US", "pt_BR"]) },
        { method: "GET", path: "/api/users/timezones", reply: json(["UTC", "America/Sao_Paulo"]) },
      ],
    });

    await waitFor(() =>
      expect(screen.getByRole("combobox", { name: "Locale" })).toHaveTextContent("en_US")
    );
    expect(screen.getByRole("combobox", { name: "Timezone" })).toHaveTextContent("UTC");

    await user.click(screen.getByRole("combobox", { name: "Locale" }));
    await user.click(await screen.findByRole("option", { name: "pt_BR" }));
    await user.click(screen.getByRole("checkbox", { name: "Admin" }));

    await user.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(onSave).toHaveBeenCalled());
    expect(onSave.mock.calls[0]?.[0]).toMatchObject({
      name: "Donald",
      username: "donald",
      email: "donald@example.com",
      locale: "pt_BR",
      timezone: "UTC",
      enabled: true,
      admin: true,
    });
  });
});
