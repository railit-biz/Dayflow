import { Switch } from "@/components/ui";
import type { SetPreference } from "@/data/preferences";
import type { Tweaks } from "@/types";
import { ComingSoonCard } from "../ComingSoonCard";
import { NOTIFICATIONS_SOON } from "../comingSoonItems";
import { SettingRow } from "../SettingRow";
import { SettingsCard } from "../SettingsCard";

export interface NotificationsSectionProps {
  tweaks: Tweaks;
  setTweak: SetPreference;
}

export const NotificationsSection = ({ tweaks, setTweak }: NotificationsSectionProps) => (
  <>
    <SettingsCard heading="홈에 표시">
      <SettingRow label="정기 구독 결제" sub="결제 3일 전부터 당일까지 보여요">
        <Switch aria-label="정기 구독 결제 알림" checked={!!tweaks.billingReminders}
          onChange={(value) => setTweak("billingReminders", value)} />
      </SettingRow>
    </SettingsCard>
    <ComingSoonCard groups={NOTIFICATIONS_SOON} />
  </>
);
