import { useForm } from "@refinedev/react-hook-form";
import { useTranslate, type HttpError } from "@refinedev/core";
import { Link } from "react-router";

import { ItemFormFields, type ItemFormValues } from "@/components/admin/ItemFormFields";
import { PageActions } from "@/components/common/PageActions";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import type { IItem } from "@/interfaces";

export const ItemEdit = () => {
  const translate = useTranslate();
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
    <div className="flex flex-col gap-4">
      <PageActions
        actions={
          <Button variant="outline" asChild>
            <Link to="/admin/items">Back</Link>
          </Button>
        }
      />
      <Card>
        <CardContent>
          <form className="flex max-w-xl flex-col gap-4" onSubmit={(e) => e.preventDefault()}>
            <input type="hidden" {...register("id")} />
            <input type="hidden" {...register("version")} />
            <ItemFormFields
              register={register}
              control={control}
              setValue={setValue}
              watch={watch}
              errors={errors}
            />
          </form>
          <div className="mt-4 flex items-center justify-end gap-2">
            <Button variant="outline" asChild>
              <Link to="/admin/items">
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
