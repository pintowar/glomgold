import { ProfileInfoCard } from "@/components/panel/profile/ProfileInfoCard";
import { ProfilePasswordCard } from "@/components/panel/profile/ProfilePasswordCard";
import { API_URL } from "@/constants";
import { useLabelValueOptions } from "@/hooks/useLabelValueOptions";

export const ProfilePanel = () => {
  const localeOptions = useLabelValueOptions(`${API_URL}/panel/locales`);
  const timezonesOptions = useLabelValueOptions(`${API_URL}/panel/timezones`);

  return (
    <div className="flex flex-col gap-6">
      <ProfileInfoCard localeOptions={localeOptions} timezonesOptions={timezonesOptions} />
      <ProfilePasswordCard />
    </div>
  );
};
