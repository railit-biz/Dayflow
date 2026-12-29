// ============================================================
// Subscriptions — seeds + selectors + hook
// ============================================================

import { useMemo } from "react";
import type { Subscription, SubStatus } from "@/types";
import { SUBS_CATEGORIES } from "@/lib/categories";
import { getDataSource } from "@/data/source";
import {
  useRepositoryQuery,
  type RepositoryQueryView,
} from "@/data/useRepositoryQuery";
import { seedDay, toMonthDot } from "@/data/seed-clock";

// 데모(mock) 전용 — 다음 결제일이 오늘부터 30일 안에 고르게 퍼지도록 오늘 기준으로 계산한다.
/** 월 결제: 오늘 기준 n일 뒤의 일(日) */
const billDay = (offset: number) => seedDay(offset).getDate();
/** 연 결제: 결제 월·일을 `next`("MM.DD")에 담는다 */
const billNext = (offset: number) => toMonthDot(seedDay(offset));

export const SUBSCRIPTION_SEEDS: Subscription[] = [
  {
    id: 1,
    name: "Netflix",
    cat: "엔터테인먼트",
    price: 17000,
    cycle: "월",
    day: billDay(2),
    color: "#e25c4d",
    initial: "N",
    status: "active",
    started: "2023.05",
  },
  {
    id: 2,
    name: "Spotify",
    cat: "음악",
    price: 13900,
    cycle: "월",
    day: billDay(7),
    color: "#4a8d5a",
    initial: "S",
    status: "active",
    started: "2022.11",
  },
  {
    id: 3,
    name: "Adobe CC",
    cat: "업무 도구",
    price: 24000,
    cycle: "월",
    day: billDay(12),
    color: "#ee5a3d",
    initial: "Ai",
    status: "active",
    started: "2024.01",
  },
  {
    id: 4,
    name: "Figma Pro",
    cat: "업무 도구",
    price: 18500,
    cycle: "월",
    day: billDay(17),
    color: "#a259ff",
    initial: "F",
    status: "active",
    started: "2023.09",
  },
  {
    id: 5,
    name: "iCloud+ 200GB",
    cat: "클라우드",
    price: 3300,
    cycle: "월",
    day: billDay(0),
    color: "#3a8dde",
    initial: "iC",
    status: "active",
    started: "2021.04",
  },
  {
    id: 6,
    name: "쿠팡 와우",
    cat: "쇼핑",
    price: 7890,
    cycle: "월",
    day: billDay(4),
    color: "#e8c84a",
    initial: "쿠",
    status: "active",
    started: "2022.06",
  },
  {
    id: 7,
    name: "왓챠",
    cat: "엔터테인먼트",
    price: 12900,
    cycle: "월",
    day: billDay(22),
    color: "#e89aac",
    initial: "W",
    status: "paused",
    started: "2024.06",
  },
  {
    id: 8,
    name: "ChatGPT Plus",
    cat: "업무 도구",
    price: 28000,
    cycle: "월",
    day: billDay(25),
    color: "#1a1a1a",
    initial: "G",
    status: "active",
    started: "2024.03",
  },
  {
    id: 9,
    name: "노션 패밀리",
    cat: "업무 도구",
    price: 12000,
    cycle: "월",
    day: billDay(10),
    color: "#000000",
    initial: "N",
    status: "active",
    started: "2023.02",
  },
  {
    id: 10,
    name: "교보문고 sam",
    cat: "독서",
    price: 9900,
    cycle: "월",
    day: billDay(14),
    color: "#2c5e8b",
    initial: "사",
    status: "active",
    started: "2024.07",
  },
  {
    id: 11,
    name: "헬스장",
    cat: "건강",
    price: 89000,
    cycle: "월",
    day: billDay(20),
    color: "#a8d09b",
    initial: "헬",
    status: "active",
    started: "2025.04",
  },
  {
    id: 12,
    name: "도메인 갱신",
    cat: "기타",
    price: 22000,
    cycle: "년",
    day: billDay(27),
    next: billNext(27),
    color: "#c9bd9f",
    initial: "D",
    status: "active",
    started: "2020.04",
  },
];

// ─────────────────────────────────────────────
// Derived display selectors
// ─────────────────────────────────────────────
const SUBS_COLOR_BY_CAT: Record<string, string> = Object.fromEntries(
  SUBS_CATEGORIES.map((c) => [c.id, c.color]),
);

export function subscriptionColor(
  sub: Pick<Subscription, "color" | "cat">,
): string {
  if (sub.color) return sub.color;
  if (sub.cat && SUBS_COLOR_BY_CAT[sub.cat]) return SUBS_COLOR_BY_CAT[sub.cat];
  return "var(--ink-soft)";
}

/** 분류색 위 머리글자 색. 흰색과 검은색 중 대비가 높은 쪽이라 언제나 4.5:1 을 넘는다. */
export function subscriptionInk(
  sub: Pick<Subscription, "color" | "cat">,
): string {
  const hex = /^#([\da-f]{2})([\da-f]{2})([\da-f]{2})$/i.exec(subscriptionColor(sub));
  // 색을 모르는 분류는 --ink-soft 바탕이라 테마를 따라가는 글자색을 쓴다.
  if (!hex) return "var(--on-ink)";
  const [r, g, b] = hex.slice(1).map((value) => {
    const channel = parseInt(value, 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  const back = 0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05;
  return 1.05 / back > back / 0.05 ? "white" : "black";
}

/** 폼·필터에서 고르는 구독 카테고리("전체" 제외). */
export const SUB_CATEGORY_OPTIONS = SUBS_CATEGORIES.filter(
  (c) => c.id !== "all",
);

/** 기존 분류가 기본 목록에서 사라져도 수정 폼에 선택 상태를 표시한다. */
export function subscriptionCategoryOptions(current: string) {
  return SUB_CATEGORY_OPTIONS.some((option) => option.id === current)
    ? SUB_CATEGORY_OPTIONS
    : [{ id: current, label: current, color: "var(--sunken)" }, ...SUB_CATEGORY_OPTIONS];
}

export function subscriptionInitial(
  sub: Pick<Subscription, "initial" | "name">,
): string {
  if (sub.initial) return sub.initial;
  return (sub.name?.[0] ?? "?").toUpperCase();
}

export { daysUntilBilling, formatBillingRule, nextBillingDate } from "@/lib/subscription-billing";

export function formatStarted(sub: Pick<Subscription, "started">): string {
  return sub.started ?? "—";
}

// ─────────────────────────────────────────────
// Pure aggregation selectors
// ─────────────────────────────────────────────
/** 구독 하나의 월 환산 금액. 연 결제는 12로 나눠 원 단위로 반올림한다. */
export function monthlyCost(sub: Pick<Subscription, "cycle" | "price">): number {
  return sub.cycle === "년" ? Math.round(sub.price / 12) : sub.price;
}

/** 활성 구독의 월 환산 합. PC·모바일·홈의 구독 합계는 모두 이 값을 쓴다. */
export function monthlyTotal(subs: readonly Subscription[]): number {
  let total = 0;
  for (const s of subs) {
    if (s.status === "active") total += monthlyCost(s);
  }
  return total;
}

/** 활성 구독의 분류별 월 환산 합. 큰 금액부터 놓고, 모두 더하면 monthlyTotal 과 같다. */
export function monthlyByCategory(subs: readonly Subscription[]): [cat: string, amount: number][] {
  const byCat = new Map<string, number>();
  for (const s of subs) {
    if (s.status === "active") byCat.set(s.cat, (byCat.get(s.cat) ?? 0) + monthlyCost(s));
  }
  return [...byCat].sort((a, b) => b[1] - a[1]);
}

// ─────────────────────────────────────────────
// Hook
// ─────────────────────────────────────────────
export interface SubscriptionsView extends RepositoryQueryView<Subscription> {
  all: readonly Subscription[];
}

export function useSubscriptions(status?: SubStatus): SubscriptionsView {
  const view = useRepositoryQuery(getDataSource().subscriptions);
  const { data: all } = view;
  const data = useMemo(() => {
    if (!status) return all;
    return all.filter((s) => s.status === status);
  }, [all, status]);
  return useMemo(
    () => ({ ...view, data, all }),
    [view, data, all],
  );
}
