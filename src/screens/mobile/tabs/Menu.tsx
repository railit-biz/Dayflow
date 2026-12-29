import { useAuth } from "@/data/auth";
import { useUserPlan } from "@/data/plan/useUserPlan";
import { usePreferences } from "@/data/preferences";
import { monthlyTotal, useSubscriptions } from "@/data/subscriptions";
import { IMAGE_TOOLS_PUBLIC } from "@/lib/feature-flags";
import { isSupabaseConfigured } from "@/lib/supabase";
import { useDataModeStore } from "@/store/dataMode";
import { MenuView, type MenuRoute } from "./menu/MenuView";
import { paydayPatch, paydayValue } from "./menu/payday";

export interface MobileMenuProps {
  onNavigate: (route: MenuRoute) => void;
  onProfile: () => void;
}

/** 프로필 버튼으로 여는 메뉴 — 구독·알림·월급일·테마·도구. */
export const MobileMenu = ({ onNavigate, onProfile }: MobileMenuProps) => {
  const { user } = useAuth();
  const [prefs, setTweak] = usePreferences();
  const { isPro, isLoading, isError } = useUserPlan();
  const mode = useDataModeStore((s) => s.mode);
  const { all: subs } = useSubscriptions();
  const planKnown = !!user && mode === "live" && isSupabaseConfigured && !isLoading && !isError;

  // PC 설정의 월급일과 같은 값을 쓴다. 홈의 D-day 와 하루 예산이 이 날짜로 계산된다.
  const onPayday = (value: string) => {
    const patch = paydayPatch(value);
    setTweak("paydayType", patch.paydayType);
    if (patch.payday !== undefined) setTweak("payday", patch.payday);
  };

  return (
    <MenuView
      name={user?.displayName || user?.email?.split("@")[0] || "나"}
      email={user?.email ?? "게스트"}
      plan={planKnown ? (isPro ? "Pro" : "무료 플랜") : null}
      activeSubs={subs.filter((sub) => sub.status === "active").length}
      monthlyCost={monthlyTotal(subs)}
      reminders={!!prefs.billingReminders}
      payday={paydayValue(prefs)}
      imageTools={IMAGE_TOOLS_PUBLIC}
      onReminders={(on) => setTweak("billingReminders", on)}
      onPayday={onPayday}
      onNavigate={onNavigate}
      onProfile={onProfile}
    />
  );
};
