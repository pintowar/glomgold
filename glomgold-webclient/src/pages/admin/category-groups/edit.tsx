import { useForm } from "@refinedev/react-hook-form";
import type { HttpError } from "@refinedev/core";

import { AdminFormPage } from "@/components/admin/AdminFormPage";
import { CategoryGroupFormFields } from "@/components/admin/CategoryGroupFormFields";
import { useUserSelect } from "@/hooks/useUserSelect";
import type { ICategoryGroup } from "@/interfaces";

export const CategoryGroupEdit = () => {
  const {
    register,
    control,
    formState: { errors },
    saveButtonProps,
    refineCore,
  } = useForm<ICategoryGroup, HttpError, ICategoryGroup>({
    refineCoreProps: { resource: "category-groups" },
    warnWhenUnsavedChanges: true,
  });
  const { options: userOptions } = useUserSelect(refineCore.query?.data?.data?.userId);

  return (
    <AdminFormPage
      backTo="/admin/category-groups"
      saveButtonProps={saveButtonProps}
      hiddenFields={
        <>
          <input type="hidden" {...register("id")} />
          <input type="hidden" {...register("version")} />
        </>
      }
    >
      <CategoryGroupFormFields
        register={register}
        control={control}
        errors={errors}
        userOptions={userOptions}
        userDisabled
      />
    </AdminFormPage>
  );
};
