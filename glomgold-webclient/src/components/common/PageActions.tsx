import type { ReactNode } from "react";

export const PageActions = ({ actions }: { actions?: ReactNode }) =>
  actions ? <div className="flex items-center justify-end gap-2">{actions}</div> : null;
