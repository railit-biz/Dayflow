// 거래 화면의 탭(PC·모바일 공용). 주소(?tab=)로 나뉜다. PC 는 뒤로가기로 이전 탭에 돌아오고, 모바일 칩은 방문 기록을 쌓지 않는다.

const BASE = "/dashboard/txns";

export const TXN_TABS = [
  { value: "list", label: "내역", href: BASE },
  { value: "analysis", label: "분석", href: `${BASE}?tab=analysis` },
  { value: "budget", label: "예산", href: `${BASE}?tab=budget` },
  { value: "goals", label: "저축 목표", href: `${BASE}?tab=goals` },
  { value: "auto", label: "반복 · 자동 분류", href: `${BASE}?tab=auto` },
] as const;

export type TxnTab = (typeof TXN_TABS)[number]["value"];

/** 모르는 값은 내역으로 본다. */
export const parseTxnTab = (value: string | null): TxnTab =>
  TXN_TABS.find((tab) => tab.value === value)?.value ?? "list";

export const txnTabHref = (value: TxnTab): string => TXN_TABS.find((tab) => tab.value === value)?.href ?? BASE;

/** 반복 · 자동 분류 탭의 정기결제 후보 제목. 내역 탭의 "확인하기"가 여기로 온다. */
export const CANDIDATES_ID = "payment-suggestions";

export const PRO_HREF = "/dashboard/settings?tab=account";
