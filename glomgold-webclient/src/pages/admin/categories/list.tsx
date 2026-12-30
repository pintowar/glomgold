import { useMemo, useRef } from "react";
import { useList, useTranslate } from "@refinedev/core";
import { useTable } from "@refinedev/react-table";
import { useForm } from "react-hook-form";
import type { ColumnDef } from "@tanstack/react-table";

import { DataTable } from "@/components/refine-ui/data-table/data-table";
import { PageActions } from "@/components/common/PageActions";
import { CreateButton } from "@/components/refine-ui/buttons/create";
import { CategoryBadge } from "@/components/common/CategoryBadge";
import { SelectInput, TextInput } from "@/components/common/form-fields";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useCategories } from "@/hooks/useCategories";
import { useUserSelect } from "@/hooks/useUserSelect";
import type { ICategory, IUser } from "@/interfaces";
import { ResourceActions } from "@/components/common/ResourceActions";

const ALL = { pagination: { pageSize: 1000 } };

interface FilterValues {
  name?: string;
  groupId?: number;
  userId?: number;
}

interface CategoryLookups {
  categories: ICategory[];
  groupNameById: Map<number, string>;
  userNameById: Map<number, string>;
}

const buildCategoryColumns = (
  translate: ReturnType<typeof useTranslate>,
  getLookups: () => CategoryLookups
): ColumnDef<ICategory>[] => [
  {
    id: "name",
    accessorKey: "name",
    header: translate("panel.category.field.name", "Name"),
    cell: ({ row }) => <CategoryBadge category={row.original} />,
  },
  {
    id: "groupId",
    accessorKey: "groupId",
    filterFn: "equals",
    header: translate("panel.category.field.group", "Group"),
    cell: ({ row }) => getLookups().groupNameById.get(row.original.groupId ?? -1) ?? "-",
  },
  {
    id: "userId",
    accessorKey: "userId",
    filterFn: "equals",
    header: translate("panel.category.field.user", "User"),
    cell: ({ row }) => getLookups().userNameById.get(row.original.userId) ?? "Loading...",
  },
  {
    id: "isSystem",
    accessorKey: "isSystem",
    header: translate("panel.category.field.system", "System"),
    cell: ({ row }) =>
      row.original.isSystem ? translate("panel.category.yes", "Yes") : translate("panel.category.no", "No"),
  },
  {
    id: "actions",
    header: translate("panel.items.column.action", "Action"),
    cell: ({ row }) => <ResourceActions recordId={row.original.id} />,
  },
];

export const CategoryList = () => {
  const translate = useTranslate();
  const { register, handleSubmit, setValue, watch } = useForm<FilterValues>({});
  const { categories, groups } = useCategories();
  const { options: userOptions } = useUserSelect();

  const { result: users } = useList<IUser>({ resource: "users", ...ALL });
  const usersData = users?.data;
  const groupNameById = useMemo(() => new Map(groups.map((group) => [group.id, group.name] as const)), [groups]);
  const userNameById = useMemo(() => new Map((usersData ?? []).map((user) => [user.id, user.name] as const)), [usersData]);
  // Lookup maps must not rebuild `columns`: @refinedev/react-table resets to page 1 whenever columns change while filters are active.
  const lookupsRef = useRef({ categories, groupNameById, userNameById });
  lookupsRef.current = { categories, groupNameById, userNameById };

  const columns = useMemo(() => buildCategoryColumns(translate, () => lookupsRef.current), [translate]);

  const table = useTable<ICategory>({
    refineCoreProps: { resource: "categories", syncWithLocation: true },
    columns,
    initialState: { columnPinning: { right: ["actions"] } },
  });

  const onSearch = ({ name, groupId, userId }: FilterValues) =>
    table.reactTable.setColumnFilters([
      ...(name?.trim() ? [{ id: "name", value: name.trim() }] : []),
      ...(groupId !== undefined ? [{ id: "groupId", value: groupId }] : []),
      ...(userId !== undefined ? [{ id: "userId", value: userId }] : []),
    ]);

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <PageActions actions={<CreateButton />} />
      <div className="grid min-w-0 gap-6 lg:grid-cols-[260px_minmax(0,1fr)]">
        <Card>
          <CardContent>
            <form className="flex flex-col gap-4" onSubmit={handleSubmit(onSearch)}>
              <TextInput label={translate("panel.category.field.name", "Name")} {...register("name")} />
              <SelectInput
                label={translate("panel.category.field.group", "Group")}
                options={groups.map((group) => ({ value: `${group.id}`, label: group.name }))}
                value={watch("groupId")}
                onChange={(value) => setValue("groupId", value as number | undefined)}
                allowClear
              />
              <SelectInput
                label={translate("panel.category.field.user", "User")}
                options={userOptions}
                value={watch("userId")}
                onChange={(value) => setValue("userId", value as number | undefined)}
                allowClear
              />
              <Button type="submit">{translate("panel.items.filter.filter", "Filter")}</Button>
            </form>
          </CardContent>
        </Card>
        <DataTable table={table} />
      </div>
    </div>
  );
};
