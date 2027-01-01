import { Button } from "@/components/ui";
import { txnTabHref } from "@/screens/txns/txnTabs";
import { SettingRow } from "../SettingRow";
import { SettingsCard } from "../SettingsCard";

/** 설정은 거래 화면의 반복 · 자동 분류 탭에서 한다. 여기서는 그 자리를 알려 준다. */
export const AutoCategoryCard = () => (
  <SettingsCard heading="자동 정리">
    <SettingRow label="자동 분류와 정기결제 후보" sub="가져온 거래를 분류하는 규칙과 반복 결제 후보는 거래 화면에서 관리해요">
      <Button href={txnTabHref("auto")} aria-label="자동 분류와 정기결제 후보 열기">열기</Button>
    </SettingRow>
  </SettingsCard>
);
