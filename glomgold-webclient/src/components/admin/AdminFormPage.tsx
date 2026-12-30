import type { ComponentProps, ReactNode } from "react";
import { useTranslate } from "@refinedev/core";
import { Link } from "react-router";

import { PageActions } from "@/components/common/PageActions";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

type SaveButtonProps = Pick<ComponentProps<typeof Button>, "onClick" | "disabled">;

interface AdminFormPageProps {
  backTo: string;
  saveButtonProps: SaveButtonProps;
  /** Hidden inputs carrying the record id/version on edit forms. */
  hiddenFields?: ReactNode;
  children: ReactNode;
}

/** Shared chrome for admin create/edit forms: back link, card, form and save/cancel actions. */
export const AdminFormPage = ({ backTo, saveButtonProps, hiddenFields, children }: AdminFormPageProps) => {
  const translate = useTranslate();

  return (
    <div className="flex flex-col gap-4">
      <PageActions
        actions={
          <Button variant="outline" asChild>
            <Link to={backTo}>Back</Link>
          </Button>
        }
      />
      <Card>
        <CardContent>
          <form className="flex max-w-xl flex-col gap-4" onSubmit={(e) => e.preventDefault()}>
            {hiddenFields}
            {children}
          </form>
          <div className="mt-4 flex items-center justify-end gap-2">
            <Button variant="outline" asChild>
              <Link to={backTo}>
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
