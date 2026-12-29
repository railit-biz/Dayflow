import { recent } from "@/data/transactions";
import { dayLabel } from "@/lib/day-label";
import type { Txn } from "@/types";

const LIMIT = 5;

export interface RecentRow {
  txn: Txn;
  /** 오늘만 "오늘 12.23", 나머지는 "12.22 화" */
  day: string;
  /** 같은 날의 첫 줄. 아니면 날짜를 화면에 다시 적지 않는다. */
  firstOfDay: boolean;
}

export function recentRows(txns: readonly Txn[], today: string): RecentRow[] {
  return recent(txns, LIMIT).map((txn, i, rows) => ({
    txn,
    day: dayLabel(txn.date, today, ""),
    firstOfDay: txn.date !== rows[i - 1]?.date,
  }));
}
