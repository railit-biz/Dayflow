import type { SetPreference } from "@/data/preferences";
import type { Tweaks } from "@/types";
import { ComingSoonCard } from "../ComingSoonCard";
import { LEDGER_SOON } from "../comingSoonItems";
import { AutoCategoryCard } from "./AutoCategoryCard";
import { PaydayCard } from "./PaydayCard";
import { usePaydayForm } from "./usePaydayForm";

export interface LedgerSettingsSectionProps {
  tweaks: Tweaks;
  setTweak: SetPreference;
}

// 월급일은 홈의 남은 예산 카드(D-day · 하루 사용 가능 금액 · 다가오는 일의 월급 행)가 쓴다.
export const LedgerSettingsSection = ({ tweaks, setTweak }: LedgerSettingsSectionProps) => (
  <>
    <PaydayCard {...usePaydayForm(tweaks, setTweak)} />
    <AutoCategoryCard />
    <ComingSoonCard groups={LEDGER_SOON} />
  </>
);
