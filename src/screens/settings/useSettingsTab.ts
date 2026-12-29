import { useCallback } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { settingsSectionId, type SettingsSectionId } from "./settingsSections";

/** 지금 섹션은 주소의 ?tab= 에 둔다. 링크로 바로 열고 새로고침해도 그대로다. */
export function useSettingsTab(): [SettingsSectionId, (id: SettingsSectionId) => void] {
  const router = useRouter();
  const searchParams = useSearchParams();
  const select = useCallback((id: SettingsSectionId) => {
    const next = new URLSearchParams(searchParams.toString());
    next.set("tab", id);
    router.replace(`?${next.toString()}`, { scroll: false });
  }, [router, searchParams]);
  return [settingsSectionId(searchParams.get("tab")), select];
}
