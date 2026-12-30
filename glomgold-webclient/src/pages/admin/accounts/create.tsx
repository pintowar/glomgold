import { useForm } from "@refinedev/react-hook-form";
import type { HttpError } from "@refinedev/core";

import { AccountFormFields } from "@/components/admin/AccountFormFields";
import { AdminFormPage } from "@/components/admin/AdminFormPage";
import { useUserSelect } from "@/hooks/useUserSelect";
import type { IAccount } from "@/interfaces";

export const AccountCreate = () => {
  const { options: userOptions } = useUserSelect();
  const {
    register,
    control,
    formState: { errors },
    saveButtonProps,
  } = useForm<IAccount, HttpError, IAccount>({
    refineCoreProps: { resource: "accounts" },
    defaultValues: { type: "CHECKING", currency: "" },
    warnWhenUnsavedChanges: true,
  });

  return (
    <AdminFormPage backTo="/admin/accounts" saveButtonProps={saveButtonProps}>
      <AccountFormFields register={register} control={control} errors={errors} userOptions={userOptions} />
    </AdminFormPage>
  );
};
