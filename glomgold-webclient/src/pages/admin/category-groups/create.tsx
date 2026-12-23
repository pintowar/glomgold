import { useForm } from "@refinedev/react-hook-form";
import type { HttpError } from "@refinedev/core";

import { AdminFormPage } from "@/components/admin/AdminFormPage";
import { CategoryGroupFormFields } from "@/components/admin/CategoryGroupFormFields";
import { useUserSelect } from "@/hooks/useUserSelect";
import type { ICategoryGroup } from "@/interfaces";

export const CategoryGroupCreate = () => {
  const { options: userOptions } = useUserSelect();
  const {
    register,
    control,
    formState: { errors },
    saveButtonProps,
  } = useForm<ICategoryGroup, HttpError, ICategoryGroup>({
    refineCoreProps: { resource: "category-groups" },
    defaultValues: { color: "#6B7280", position: 0 },
    warnWhenUnsavedChanges: true,
  });

  return (
    <AdminFormPage backTo="/admin/category-groups" saveButtonProps={saveButtonProps}>
      <CategoryGroupFormFields
        register={register}
        control={control}
        errors={errors}
        userOptions={userOptions}
      />
    </AdminFormPage>
  );
};
