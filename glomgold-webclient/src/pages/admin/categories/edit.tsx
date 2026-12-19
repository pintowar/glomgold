import { useForm } from "@refinedev/react-hook-form";
import type { HttpError } from "@refinedev/core";

import { AdminFormPage } from "@/components/admin/AdminFormPage";
import { CategoryFormFields } from "@/components/admin/CategoryFormFields";
import { useCategories } from "@/hooks/useCategories";
import { useUserSelect } from "@/hooks/useUserSelect";
import type { ICategory } from "@/interfaces";

export const CategoryEdit = () => {
  const { groups } = useCategories();
  const {
    register,
    control,
    formState: { errors },
    saveButtonProps,
    refineCore,
  } = useForm<ICategory, HttpError, ICategory>({
    refineCoreProps: { resource: "categories" },
    warnWhenUnsavedChanges: true,
  });
  const userId = refineCore.query?.data?.data?.userId;
  const { options: userOptions } = useUserSelect(userId);

  return (
    <AdminFormPage
      backTo="/admin/categories"
      saveButtonProps={saveButtonProps}
      hiddenFields={
        <>
          <input type="hidden" {...register("id")} />
          <input type="hidden" {...register("version")} />
        </>
      }
    >
      <CategoryFormFields
        register={register}
        control={control}
        errors={errors}
        groups={groups}
        userId={userId}
        userOptions={userOptions}
        userDisabled
      />
    </AdminFormPage>
  );
};
