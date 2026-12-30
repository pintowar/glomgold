import { useForm } from "@refinedev/react-hook-form";
import type { HttpError } from "@refinedev/core";

import { AdminFormPage } from "@/components/admin/AdminFormPage";
import { UserFormFields } from "@/components/admin/UserFormFields";
import type { IUser } from "@/interfaces";

export const UserCreate = () => {
  const {
    register,
    control,
    formState: { errors },
    saveButtonProps,
  } = useForm<IUser, HttpError, IUser>({
    refineCoreProps: { resource: "users" },
    defaultValues: { enabled: true, admin: false, locale: "en_US", timezone: "UTC" },
    warnWhenUnsavedChanges: true,
  });

  return (
    <AdminFormPage backTo="/admin/users" saveButtonProps={saveButtonProps}>
      <UserFormFields register={register} control={control} errors={errors} />
    </AdminFormPage>
  );
};
