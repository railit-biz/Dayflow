import { groupByDay } from "@/data/transactions";
import type { Txn } from "@/types";

export type LedgerScope = "all" | "out" | "in" | "sub" | "uncat";

export interface LedgerDay {
  date: string;
  items: readonly Txn[];
  total: number;
}

const DAYS_PER_PAGE = 10;
const ROWS_PER_PAGE = 100;

const isUncategorized = (txn: Txn) => !txn.cat || txn.cat === "기타";

/** month("2026-12")보다 앞서 기록이 있는 가장 가까운 달. 없으면 null */
export function latestMonthBefore(txns: readonly Txn[], month: string): string | null {
  let latest: string | null = null;
  for (const { date } of txns) {
    const key = date.slice(0, 7);
    if (key < month && (!latest || key > latest)) latest = key;
  }
  return latest;
}

export function ledgerFilterCounts(txns: readonly Txn[]): Record<LedgerScope, number> {
  const counts = { all: txns.length, out: 0, in: 0, sub: 0, uncat: 0 };
  for (const txn of txns) {
    counts[txn.type]++;
    if (txn.cat === "구독") counts.sub++;
    if (isUncategorized(txn)) counts.uncat++;
  }
  return counts;
}

export function groupLedgerHistory(txns: readonly Txn[], scope: LedgerScope): LedgerDay[] {
  const scoped = scope === "all" ? txns : txns.filter((txn) => {
    if (scope === "sub") return txn.cat === "구독";
    if (scope === "uncat") return isUncategorized(txn);
    return txn.type === scope;
  });
  return Array.from(groupByDay(scoped), ([date, items]) => ({
    date,
    // 최근 시각이 위로. 시각이 없는 기록은 맨 아래에 두고 같은 시각은 원래 순서를 지킨다.
    items: items.sort((a, b) => (b.time ?? "").localeCompare(a.time ?? "")),
    total: items.reduce((sum, txn) => sum + txn.amount, 0),
  }));
}

/** 날짜별 합계는 전체 기록으로 계산하고 한 날짜의 행도 나눠 표시한다. */
export function ledgerHistoryPage(history: readonly LedgerDay[], page: number) {
  const maxDays = page * DAYS_PER_PAGE;
  let remainingRows = page * ROWS_PER_PAGE;
  const days: LedgerDay[] = [];

  for (const day of history) {
    if (days.length === maxDays || remainingRows === 0) break;
    if (day.items.length > remainingRows) {
      days.push({ ...day, items: day.items.slice(0, remainingRows) });
      return { days, hasMore: true };
    }
    days.push(day);
    remainingRows -= day.items.length;
  }

  return { days, hasMore: days.length < history.length };
}
