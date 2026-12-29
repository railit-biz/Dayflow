"use client";
import { useEffect } from "react";
import { usePreferences, usePreferencesSync } from "@/data/preferences";
import { useBodyTheme } from "@/hooks/useBodyTheme";
import { queryClient } from "@/lib/query-client";

/** 로그인했거나 데모일 때만 불러온다. 설정을 맞추고 다크 모드와 포인트 컬러를 입힌다. */
export function MemberEffects({ userId }: { userId: string | null }) {
  usePreferencesSync(userId);
  const [tweaks] = usePreferences();
  useBodyTheme(tweaks);
  // 요금제 캐시는 계정을 구분하지 않는다. 로그아웃한 뒤 다른 계정이 이어 쓰지 않게 지운다.
  useEffect(() => (userId ? () => queryClient.clear() : undefined), [userId]);
  return null;
}
