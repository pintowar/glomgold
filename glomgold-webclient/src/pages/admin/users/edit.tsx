import { useForm } from "@refinedev/react-hook-form";
import type { HttpError } from "@refinedev/core";

import { AdminFormPage } from "@/components/admin/AdminFormPage";
import { UserFormFields } from "@/components/admin/UserFormFields";
import type { IUser } from "@/interfaces";

export const UserEdit = () => {
  const {
    register,
    control,
    formState: { errors },
    saveButtonProps,
  } = useForm<IUser, HttpError, IUser>({
    refineCoreProps: { resource: "users" },
    warnWhenUnsavedChanges: true,
  });

  return (
    <AdminFormPage
      backTo="/admin/users"
      saveButtonProps={saveButtonProps}
      hiddenFields={
        <>
          <input type="hidden" {...register("id")} />
          <input type="hidden" {...register("version")} />
        </>
      }
    >
      <UserFormFields register={register} control={control} errors={errors} />
    </AdminFormPage>
  );
};
