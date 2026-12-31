import { useCallback } from "react";
import { useSearchParams } from "next/navigation";
import { settingsSectionId, type SettingsSectionId } from "./settingsSections";

/** 지금 섹션은 주소의 ?tab= 에 둔다. 링크로 바로 열고 새로고침해도 그대로다. */
export function useSettingsTab(): [SettingsSectionId, (id: SettingsSectionId) => void] {
  const searchParams = useSearchParams();
  const select = useCallback((id: SettingsSectionId) => {
    const next = new URLSearchParams(searchParams.toString());
    next.set("tab", id);
    // 같은 화면이라 주소만 바꾼다. 라우터로 옮기면 서버 응답을 기다린다.
    window.history.replaceState(null, "", `?${next.toString()}`);
  }, [searchParams]);
  return [settingsSectionId(searchParams.get("tab")), select];
}
