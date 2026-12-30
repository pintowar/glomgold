import { useForm } from "@refinedev/react-hook-form";
import type { HttpError } from "@refinedev/core";

import { AdminFormPage } from "@/components/admin/AdminFormPage";
import { CategoryFormFields } from "@/components/admin/CategoryFormFields";
import { useCategories } from "@/hooks/useCategories";
import { useUserSelect } from "@/hooks/useUserSelect";
import type { ICategory } from "@/interfaces";

export const CategoryCreate = () => {
  const { options: userOptions } = useUserSelect();
  const { groups } = useCategories();
  const {
    register,
    control,
    watch,
    formState: { errors },
    saveButtonProps,
  } = useForm<ICategory, HttpError, ICategory>({
    refineCoreProps: { resource: "categories" },
    defaultValues: { color: "#6B7280" },
    warnWhenUnsavedChanges: true,
  });
  const userId = watch("userId");

  return (
    <AdminFormPage backTo="/admin/categories" saveButtonProps={saveButtonProps}>
      <CategoryFormFields
        register={register}
        control={control}
        errors={errors}
        groups={groups}
        userId={userId}
        userOptions={userOptions}
      />
    </AdminFormPage>
  );
};
