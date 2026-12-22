import { ChangePasswordCard } from "@/components/dashboard/ChangePasswordCard";
import { ManagementInfoCard } from "@/components/dashboard/ManagementInfoCard";

export const DashboardPage = () => {
  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
        <ManagementInfoCard />
        <ChangePasswordCard />
      </div>
    </div>
  );
};
