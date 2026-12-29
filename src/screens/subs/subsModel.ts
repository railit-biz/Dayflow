import {
  daysUntilBilling,
  monthlyCost,
  nextBillingDate,
} from "@/data/subscriptions";
import type { Status } from "@/data/store";
import { DOW } from "@/lib/date";
import type { Subscription } from "@/types";

// 정기구독 화면의 계산. 오늘은 늘 인자로 받는다.

export type SubSortKey = "due" | "price" | "name";
export type SubsPhase = "error" | "loading" | "empty" | "ready";

export interface SubRow {
  sub: Subscription;
  paused: boolean;
  /** 다음 결제까지 남은 날. 결제일을 알 수 없으면 null */
  due: number | null;
  /** "12월 23일" */
  nextDate: string | null;
}

export interface BillingDay {
  key: string;
  /** "오늘" 또는 요일 */
  label: string;
  day: number;
  today: boolean;
  items: Subscription[];
}

export interface SubsSummary {
  activeCount: number;
  pausedCount: number;
  /** 월 환산 합계. 홈의 고정비와 같다. */
  perMonth: number;
  perYear: number;
  monthly: { count: number; total: number };
  /** 매년 결제. total 은 한 달로 나눈 값의 합이라 monthly.total 과 더하면 perMonth 가 된다. */
  yearly: { count: number; total: number };
}

const WEEK_DAYS = 7;
const SOON_DAYS = 3;

export function subsPhase(status: Status, isLoading: boolean, count: number): SubsPhase {
  if (status === "error") return "error";
  if (count > 0) return "ready";
  return isLoading ? "loading" : "empty";
}

export function subRows(subs: readonly Subscription[], today: Date): SubRow[] {
  return subs.map((sub) => {
    const next = nextBillingDate(sub, today);
    return {
      sub,
      paused: sub.status !== "active",
      due: daysUntilBilling(sub, today),
      nextDate: next && `${next.getMonth() + 1}월 ${next.getDate()}일`,
    };
  });
}

/** 고른 순서로 놓고, 일시정지한 구독은 늘 뒤에 둔다. */
export function sortSubRows(rows: readonly SubRow[], sortBy: SubSortKey): SubRow[] {
  const compare: Record<SubSortKey, (a: SubRow, b: SubRow) => number> = {
    due: (a, b) => (a.due ?? Number.MAX_SAFE_INTEGER) - (b.due ?? Number.MAX_SAFE_INTEGER),
    price: (a, b) => b.sub.price - a.sub.price,
    name: (a, b) => a.sub.name.localeCompare(b.sub.name, "ko"),
  };
  return [...rows].sort((a, b) => Number(a.paused) - Number(b.paused) || compare[sortBy](a, b));
}

export function subsSummary(subs: readonly Subscription[]): SubsSummary {
  const active = subs.filter((sub) => sub.status === "active");
  const group = (cycle: Subscription["cycle"]) => {
    const items = active.filter((sub) => sub.cycle === cycle);
    return { count: items.length, total: items.reduce((sum, sub) => sum + monthlyCost(sub), 0) };
  };
  const monthly = group("월");
  const yearly = group("년");
  return {
    activeCount: active.length,
    pausedCount: subs.length - active.length,
    perMonth: monthly.total + yearly.total,
    perYear: active.reduce((sum, sub) => sum + yearlyCost(sub), 0),
    monthly,
    yearly,
  };
}

/** 한 해 동안 실제로 나가는 돈 */
export function yearlyCost(sub: Pick<Subscription, "cycle" | "price">): number {
  return sub.cycle === "월" ? sub.price * 12 : sub.price;
}

/** 사용 중인 구독 가운데 가장 먼저 결제될 것 */
export function nextPayment(rows: readonly SubRow[]): (SubRow & { due: number }) | undefined {
  return sortSubRows(rows, "due").find(
    (row): row is SubRow & { due: number } => !row.paused && row.due !== null,
  );
}

/** 오늘부터 7일, 날짜마다 결제될 구독 */
export function billingWeek(rows: readonly SubRow[], today: Date): BillingDay[] {
  return Array.from({ length: WEEK_DAYS }, (_, i) => {
    const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() + i);
    return {
      key: `${date.getMonth() + 1}-${date.getDate()}`,
      label: i === 0 ? "오늘" : DOW[date.getDay()],
      day: date.getDate(),
      today: i === 0,
      items: rows.filter((row) => !row.paused && row.due === i).map((row) => row.sub),
    };
  });
}

export function weekTotal(week: readonly BillingDay[]): number {
  return week.reduce((sum, day) => sum + day.items.reduce((s, sub) => s + sub.price, 0), 0);
}

export const isDueSoon = (due: number) => due <= SOON_DAYS;

/** 배지 문구 — "오늘 결제" / "내일 결제" / "2일 뒤 결제" */
export function dueLabel(due: number): string {
  if (due === 0) return "오늘 결제";
  if (due === 1) return "내일 결제";
  return `${due}일 뒤 결제`;
}
