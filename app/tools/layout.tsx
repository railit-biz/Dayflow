"use client";

import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { useMemo, useSyncExternalStore } from "react";
import { AppFrame, MAIN_ID } from "@/components/AppFrame";
import { Brand } from "@/components/Brand";
import { useAuth } from "@/data/auth";
import { pathToNavKey } from "@/lib/nav";
import { useIsMobileScreen } from "@/lib/useMediaQuery";
import { hasSessionCookie, ToolShellProvider, toolShellState } from "@/screens/tools/toolShell";
import { useDataModeStore } from "@/store/dataMode";
import { PublicBar } from "./PublicBar";
import styles from "./layout.module.css";

/** 사이드바를 기다리는 동안의 빈 칸. 내려받지 못해도 로고로 대시보드에 갈 수 있다. */
const SidebarHold = () => (
  <div className={styles.hold}>
    <Brand href="/dashboard" label="Dayflow 홈으로" />
  </div>
);

// 비로그인 방문자의 첫 번들에 사이드바와 설정 동기화가 들어가지 않게 나눠 받는다.
const Sidebar = dynamic(
  () => import("@/components/Sidebar").then((m) => m.Sidebar, () => SidebarHold),
  { loading: SidebarHold },
);
const MemberEffects = dynamic(() => import("./MemberEffects").then((m) => m.MemberEffects, () => () => null));

const noSubscribe = () => () => {};
const readSessionHint = () => hasSessionCookie(document.cookie);

/**
 * 이미지 도구 셸. 정적 페이지라 서버 HTML 은 늘 공개 머리줄이고, 로그인이 확인되면 사이드바로 바뀐다.
 * AppFrame 이 본문을 같은 자리에 두므로 바뀌어도 편집 중인 이미지는 남는다.
 */
export default function ToolsLayout({ children }: { children: React.ReactNode }) {
  const active = pathToNavKey(usePathname());
  const { status, user } = useAuth();
  const mode = useDataModeStore((s) => s.mode);
  const sessionHint = useSyncExternalStore(noSubscribe, readSessionHint, () => false);
  const compact = useIsMobileScreen();
  const state = toolShellState(status, mode, sessionHint);
  const member = state !== "guest";
  const shell = useMemo(() => ({ member, compact }), [member, compact]);

  return (
    <AppFrame
      sidebar={compact || !member ? undefined : state === "member" ? <Sidebar active={active} /> : <SidebarHold />}
      top={member ? null : <PublicBar active={active} />}
    >
      {/* 데모에서는 로그인 계정의 환경설정에 쓰지 않는다. */}
      {state === "member" && <MemberEffects userId={mode === "live" ? (user?.id ?? null) : null} />}
      <main key="main" id={MAIN_ID} className={styles.main}>
        <ToolShellProvider value={shell}>{children}</ToolShellProvider>
      </main>
    </AppFrame>
  );
}
