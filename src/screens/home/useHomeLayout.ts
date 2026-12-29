import { useLedgerRules } from "@/data/LedgerProvider";
import { usePreferences } from "@/data/preferences";
import { homeLayout, type HomeLayout } from "@/lib/home-widgets";

/** 저장해 둔 홈 배치. 무료면 저장한 값이 있어도 기본 배치를 쓴다. */
export function useHomeLayout(mobile: boolean) {
  const { pro } = useLedgerRules();
  const [prefs, setPref] = usePreferences();
  const key = mobile ? "mobileWidgets" : "desktopWidgets";
  return {
    pro,
    layout: homeLayout(mobile, pro ? prefs[key] : undefined),
    save: (layout: HomeLayout) => setPref(key, layout),
  };
}
