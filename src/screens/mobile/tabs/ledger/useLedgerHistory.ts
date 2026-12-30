import { useMemo, useState } from "react";
import { shiftMonth } from "@/screens/txns/summary";
import type { Txn } from "@/types";
import { groupLedgerHistory, latestMonthBefore, ledgerFilterCounts, ledgerHistoryPage, type LedgerScope } from "../ledgerHistory";
import { historyDays } from "./historyRows";

/** 내역의 필터 · 보여 준 양과, 내역·분석이 함께 보는 달. 보기를 바꿨다 와도 남도록 탭이 들고 있는다. */
export function useLedgerHistory(txns: readonly Txn[], today: string) {
  const [scope, setScope] = useState<LedgerScope>("all");
  const [page, setPage] = useState(1);
  // 고르기 전에는 이번 달을 따라간다. 자정이 지나 달이 바뀌어도 맞는다.
  const [picked, setPicked] = useState<string | null>(null);
  const currentMonth = today.slice(0, 7);
  const month = picked ?? currentMonth;

  const rows = useMemo(() => txns.filter((txn) => txn.date.startsWith(month)), [month, txns]);
  const earlierMonth = useMemo(() => latestMonthBefore(txns, month), [txns, month]);
  const counts = useMemo(() => ledgerFilterCounts(rows), [rows]);
  const grouped = useMemo(() => groupLedgerHistory(rows, scope), [rows, scope]);
  const { days, hasMore } = useMemo(() => {
    const visible = ledgerHistoryPage(grouped, page);
    return { days: historyDays(visible.days, today), hasMore: visible.hasMore };
  }, [grouped, page, today]);

  const goTo = (next: string) => { setPicked(next === currentMonth ? null : next); setPage(1); };

  return {
    scope, month, earlierMonth, counts, days, hasMore,
    isCurrentMonth: month === currentMonth,
    onScope: (next: LedgerScope) => { setScope(next); setPage(1); },
    onMore: () => setPage((current) => current + 1),
    /** 가져온 거래가 있는 달을 거르지 않고 보인다. */
    showMonth: (next: string) => { goTo(next); setScope("all"); },
    goTo,
    moveMonth: (delta: number) => goTo(shiftMonth(month, delta)),
    showCurrentMonth: () => goTo(currentMonth),
  };
}

export type LedgerHistory = ReturnType<typeof useLedgerHistory>;
