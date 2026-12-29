"use client";

import { useLayoutEffect } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { dashboardTitle, documentTitle } from "@/lib/page-title";

/**
 * 모바일 메뉴·테마처럼 쿼리로만 바뀌는 화면까지 탭 제목을 맞춘다.
 * 라우트 metadata 의 제목이 화면보다 늦게 들어올 수 있어 head 가 바뀌면 다시 맞춘다.
 */
export function DashboardTitle({ mobile }: { mobile: boolean }) {
  const label = dashboardTitle(usePathname(), useSearchParams(), mobile);

  // 화면을 떠날 때 커밋 안에서 관찰을 끊어야 새 화면의 제목을 덮어쓰지 않는다.
  // useEffect 의 정리는 head 변경 알림보다 늦다.
  useLayoutEffect(() => {
    if (!label) return;
    const title = documentTitle(label);
    const apply = () => {
      if (document.title !== title) document.title = title;
    };
    apply();
    const observer = new MutationObserver(apply);
    observer.observe(document.head, { childList: true, characterData: true, subtree: true });
    return () => observer.disconnect();
  }, [label]);

  return null;
}
