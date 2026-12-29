import { dayLabel } from "@/lib/day-label";
import type { Txn } from "@/types";

export const PAGE_SIZE = 12;

/** 한 쪽의 거래와 고른 거래. 고른 거래가 이 쪽에 없으면 첫 거래를 고른다. */
export function txnPage(rows: readonly Txn[], page: number, activeId: Txn["id"] | null) {
  const pageCount = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const current = Math.min(page, pageCount - 1);
  const start = current * PAGE_SIZE;
  const items = rows.slice(start, start + PAGE_SIZE);
  return {
    items, page: current,
    active: items.find((txn) => txn.id === activeId) ?? items[0] ?? null,
    range: `${start + 1}–${start + items.length} / ${rows.length}건`,
    hasPrevious: current > 0,
    hasNext: current < pageCount - 1,
  };
}

export type TxnPage = ReturnType<typeof txnPage>;

/** 표의 줄. 날짜는 그날 첫 줄에만 보인다. */
export function txnTableRows(items: readonly Txn[], today: string, yesterday: string) {
  return items.map((txn, index) => ({
    txn,
    dateLabel: dayLabel(txn.date, today, yesterday),
    firstOfDay: index === 0 || items[index - 1].date !== txn.date,
  }));
}
