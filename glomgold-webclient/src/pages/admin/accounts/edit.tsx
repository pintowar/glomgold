import { useForm } from "@refinedev/react-hook-form";
import type { HttpError } from "@refinedev/core";

import { AccountFormFields } from "@/components/admin/AccountFormFields";
import { AdminFormPage } from "@/components/admin/AdminFormPage";
import { useUserSelect } from "@/hooks/useUserSelect";
import type { IAccount } from "@/interfaces";

export const AccountEdit = () => {
  const {
    register,
    control,
    formState: { errors },
    saveButtonProps,
    refineCore,
  } = useForm<IAccount, HttpError, IAccount>({
    refineCoreProps: { resource: "accounts" },
    warnWhenUnsavedChanges: true,
  });
  const { options: userOptions } = useUserSelect(refineCore.query?.data?.data?.userId);

  return (
    <AdminFormPage
      backTo="/admin/accounts"
      saveButtonProps={saveButtonProps}
      hiddenFields={
        <>
          <input type="hidden" {...register("id")} />
          <input type="hidden" {...register("version")} />
        </>
      }
    >
      <AccountFormFields
        register={register}
        control={control}
        errors={errors}
        userOptions={userOptions}
        userDisabled
      />
    </AdminFormPage>
  );
};
