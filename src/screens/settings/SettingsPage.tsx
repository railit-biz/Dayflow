import { useState } from "react";
import { PageHeader } from "@/components/ui";
import type { SetPreference } from "@/data/preferences";
import type { Tweaks } from "@/types";
import { AccountSection } from "./sections/Account";
import { AppearanceSection } from "./sections/Appearance";
import { ConnectionsSection } from "./sections/Connections";
import { DataSection } from "./sections/Data";
import { LedgerSettingsSection } from "./sections/Ledger";
import { NotificationsSection } from "./sections/Notifications";
import { ProfileSection } from "./sections/Profile";
import { SecuritySection } from "./sections/Security";
import { ToolsSection } from "./sections/Tools";
import { SettingsNav } from "./SettingsNav";
import { savesInstantly } from "./settingsSections";
import { useSettingsTab } from "./useSettingsTab";
import styles from "./SettingsPage.module.css";

export interface SettingsPageProps {
  tweaks: Tweaks;
  setTweak: SetPreference;
}

export function SettingsPage({ tweaks, setTweak }: SettingsPageProps) {
  const [section, setSection] = useSettingsTab();
  const [query, setQuery] = useState("");

  return (
    <div className={styles.page} data-screen-label="04 환경설정">
      <PageHeader className={styles.head} title="환경설정" sub={savesInstantly(section) ? "바꾼 설정은 바로 저장돼요" : undefined} subPlacement="inline" />
      <div className={styles.layout}>
        <SettingsNav current={section} onSelect={setSection} query={query} onQuery={setQuery} />
        <div className={styles.main}>
          {section === "profile" && <ProfileSection />}
          {section === "appearance" && <AppearanceSection tweaks={tweaks} setTweak={setTweak} />}
          {section === "ledger" && <LedgerSettingsSection tweaks={tweaks} setTweak={setTweak} />}
          {section === "notifications" && <NotificationsSection tweaks={tweaks} setTweak={setTweak} />}
          {section === "connections" && <ConnectionsSection />}
          {section === "tools" && <ToolsSection />}
          {section === "security" && <SecuritySection />}
          {section === "data" && <DataSection />}
          {section === "account" && <AccountSection />}
        </div>
      </div>
    </div>
  );
}
