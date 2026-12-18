import { useForm } from "@refinedev/react-hook-form";
import { useTranslate, type HttpError } from "@refinedev/core";
import { Link } from "react-router";

import { AccountFormFields } from "@/components/admin/AccountFormFields";
import { PageActions } from "@/components/common/PageActions";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useUserSelect } from "@/hooks/useUserSelect";
import type { IAccount } from "@/interfaces";

export const AccountEdit = () => {
  const translate = useTranslate();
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
    <div className="flex flex-col gap-4">
      <PageActions
        actions={
          <Button variant="outline" asChild>
            <Link to="/admin/accounts">Back</Link>
          </Button>
        }
      />
      <Card>
        <CardContent>
          <form className="flex max-w-xl flex-col gap-4" onSubmit={(e) => e.preventDefault()}>
            <input type="hidden" {...register("id")} />
            <input type="hidden" {...register("version")} />
            <AccountFormFields
              register={register}
              control={control}
              errors={errors}
              userOptions={userOptions}
              userDisabled
            />
          </form>
          <div className="mt-4 flex items-center justify-end gap-2">
            <Button variant="outline" asChild>
              <Link to="/admin/accounts">
                {translate("panel.items.importCancel", "Cancel")}
              </Link>
            </Button>
            <Button onClick={saveButtonProps.onClick} disabled={saveButtonProps.disabled}>
              {translate("buttons.save", "Save")}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};
