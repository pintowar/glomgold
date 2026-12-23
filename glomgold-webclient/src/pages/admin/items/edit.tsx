import { useForm } from "@refinedev/react-hook-form";
import type { HttpError } from "@refinedev/core";

import { AdminFormPage } from "@/components/admin/AdminFormPage";
import { ItemFormFields, type ItemFormValues } from "@/components/admin/ItemFormFields";
import type { IItem } from "@/interfaces";

export const ItemEdit = () => {
  const {
    register,
    control,
    setValue,
    watch,
    formState: { errors },
    saveButtonProps,
  } = useForm<IItem, HttpError, ItemFormValues>({
    refineCoreProps: { resource: "items" },
    warnWhenUnsavedChanges: true,
  });

  return (
    <AdminFormPage
      backTo="/admin/items"
      saveButtonProps={saveButtonProps}
      hiddenFields={
        <>
          <input type="hidden" {...register("id")} />
          <input type="hidden" {...register("version")} />
        </>
      }
    >
      <ItemFormFields register={register} control={control} setValue={setValue} watch={watch} errors={errors} />
    </AdminFormPage>
  );
};
