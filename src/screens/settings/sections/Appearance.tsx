import { Icon } from "@/components/Icon";
import { Chip, Switch } from "@/components/ui";
import { ACCENT_OPTIONS } from "@/data/lookups";
import type { SetPreference } from "@/data/preferences";
import type { Tweaks } from "@/types";
import { ComingSoonCard } from "../ComingSoonCard";
import { APPEARANCE_SOON } from "../comingSoonItems";
import { SettingRow } from "../SettingRow";
import { SettingsCard } from "../SettingsCard";
import styles from "./sections.module.css";

export interface AppearanceSectionProps {
  tweaks: Tweaks;
  setTweak: SetPreference;
}

export const AppearanceSection = ({ tweaks, setTweak }: AppearanceSectionProps) => (
  <>
    <SettingsCard heading="테마">
      <SettingRow label="다크 모드" sub="저녁 작업에 편한 어두운 테마">
        <Switch aria-label="다크 모드" checked={!!tweaks.dark} onChange={(value) => setTweak("dark", value)} />
      </SettingRow>
      <SettingRow label="포인트 컬러" sub="형광펜·선택 표시 같은 강조 요소에 적용돼요">
        <div className={styles.accents} role="group" aria-label="포인트 컬러">
          {ACCENT_OPTIONS.map(({ id, c, label }) => {
            const selected = tweaks.accent === id;
            return (
              <Chip key={id} className={styles.accent} selected={selected} onClick={() => setTweak("accent", id)}>
                <span className={styles.swatch} style={{ background: c }} aria-hidden="true">
                  {selected && <Icon name="check" size={12} />}
                </span>
                {label}
              </Chip>
            );
          })}
        </div>
      </SettingRow>
    </SettingsCard>
    <SettingsCard heading="홈 화면">
      <SettingRow label="미니 달력 표시" sub="홈 아래쪽에 이번 달 달력을 보여줘요">
        <Switch aria-label="미니 달력 표시" checked={tweaks.showCalendar !== false}
          onChange={(value) => setTweak("showCalendar", value)} />
      </SettingRow>
    </SettingsCard>
    <ComingSoonCard groups={APPEARANCE_SOON} />
  </>
);
