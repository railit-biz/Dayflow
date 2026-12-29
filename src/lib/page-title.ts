import { appEnvTitlePrefix } from "@/lib/app-env";
import { pathToNavKey, type NavKey } from "@/lib/nav";
import { mobileLocation } from "@/screens/mobile/navigation";

/** 루트 metadata 의 title.template 과 화면에서 바꾸는 탭 제목이 같은 모양을 쓰게 한다. */
export function documentTitle(label: string): string {
  return `${appEnvTitlePrefix()}${label} · Dayflow`;
}

/** 대시보드 화면 이름. 각 page.tsx 의 metadata.title 로 쓴다. 화면 제목(h1)과 같다. */
export const DASHBOARD_TITLES = {
  home: "홈",
  txns: "거래",
  subs: "정기구독",
  calendar: "캘린더",
  memo: "메모",
  salary: "연봉 계산기",
  loan: "대출 이자 계산기",
  settings: "환경설정",
} as const satisfies Partial<Record<NavKey, string>>;

/**
 * 지금 주소의 화면 이름. 모바일의 메뉴와 테마는 경로가 아니라 쿼리로 구분돼
 * 라우트 metadata 만으로는 이름을 붙일 수 없다.
 */
export function dashboardTitle(
  pathname: string | null,
  searchParams: Pick<URLSearchParams, "get">,
  mobile: boolean,
): string | null {
  if (mobile) {
    const { stackTop } = mobileLocation(pathname, searchParams);
    if (stackTop === "menu") return "내 메뉴";
    if (stackTop === "theme") return "테마 · 모양";
  }
  const key = pathToNavKey(pathname);
  return key && key in DASHBOARD_TITLES
    ? DASHBOARD_TITLES[key as keyof typeof DASHBOARD_TITLES]
    : null;
}
