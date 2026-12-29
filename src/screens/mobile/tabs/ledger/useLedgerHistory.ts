import { useMemo, useState } from "react";
import type { Txn } from "@/types";
import { groupLedgerHistory, ledgerFilterCounts, ledgerHistoryPage, type LedgerScope } from "../ledgerHistory";
import { historyDays } from "./historyRows";

/** 내역의 필터 · 보여 준 양 · 가져온 달. 보기를 바꿨다 와도 남도록 탭이 들고 있는다. */
export function useLedgerHistory(txns: readonly Txn[], today: string) {
  const [scope, setScope] = useState<LedgerScope>("all");
  const [page, setPage] = useState(1);
  const [month, setMonth] = useState<string | null>(null);

  const rows = useMemo(() => (month ? txns.filter((txn) => txn.date.startsWith(month)) : txns), [month, txns]);
  const counts = useMemo(() => ledgerFilterCounts(rows), [rows]);
  const grouped = useMemo(() => groupLedgerHistory(rows, scope), [rows, scope]);
  const { days, hasMore } = useMemo(() => {
    const visible = ledgerHistoryPage(grouped, page);
    return { days: historyDays(visible.days, today), hasMore: visible.hasMore };
  }, [grouped, page, today]);

  return {
    scope, month, counts, days, hasMore,
    onScope: (next: LedgerScope) => { setScope(next); setPage(1); },
    onMore: () => setPage((current) => current + 1),
    /** 가져온 거래가 있는 달만 보인다. */
    showMonth: (next: string) => { setMonth(next); setScope("all"); setPage(1); },
    showAllMonths: () => { setMonth(null); setPage(1); },
  };
}

export type LedgerHistory = ReturnType<typeof useLedgerHistory>;
