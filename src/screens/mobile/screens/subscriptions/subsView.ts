import { SUB_CATEGORY_OPTIONS, daysUntilBilling, monthlyByCategory, monthlyTotal } from "@/data/subscriptions";
import type { Subscription } from "@/types";

const UPCOMING_DAYS = 7;
const UPCOMING_MAX = 3;
const TOP_CATEGORIES = 3;

/** 분류 칩의 "전체" */
export const ALL = "all";

export const categoryLabel = (id: string): string =>
  SUB_CATEGORY_OPTIONS.find((option) => option.id === id)?.label ?? id;

/** "오늘" / "내일" / "3일 후" */
export const daysAwayLabel = (days: number): string =>
  days === 0 ? "오늘" : days === 1 ? "내일" : `${days}일 후`;

/** 구독 관리 화면에 그릴 값. 합계와 분류 금액은 연 결제를 12로 나눈 월 환산이다. */
export function subsView(all: readonly Subscription[], filter: string, today: Date) {
  const active = all.filter((sub) => sub.status === "active");

  // 데이터에 있는 분류만 정해진 순서로, 목록에 없는 분류는 뒤에 둔다.
  const used = new Set(all.map((sub) => sub.cat));
  const known = SUB_CATEGORY_OPTIONS.map((option) => option.id).filter((id) => used.has(id));
  const filters = [ALL, ...known, ...[...used].filter((id) => !known.includes(id))];
  // 고른 분류의 마지막 구독이 사라지면 전체로 돌아간다.
  const selected = filters.includes(filter) ? filter : ALL;

  return {
    total: monthlyTotal(all),
    activeCount: active.length,
    topCategories: monthlyByCategory(all).slice(0, TOP_CATEGORIES),
    upcoming: active
      .flatMap((sub) => {
        const daysAway = daysUntilBilling(sub, today);
        return daysAway !== null && daysAway <= UPCOMING_DAYS ? [{ sub, daysAway }] : [];
      })
      .sort((a, b) => a.daysAway - b.daysAway)
      .slice(0, UPCOMING_MAX),
    filters,
    filter: selected,
    // 사용 중 먼저, 그 안에서 결제일 순
    visible: all
      .filter((sub) => selected === ALL || sub.cat === selected)
      .sort((a, b) =>
        Number(a.status === "paused") - Number(b.status === "paused") || (a.day ?? 0) - (b.day ?? 0)),
  };
}

export type SubsView = ReturnType<typeof subsView>;
