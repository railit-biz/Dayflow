import { useMemo, useState } from "react";
import { useSubscriptions } from "@/data/subscriptions";
import type { Subscription } from "@/types";
import {
  billingWeek,
  nextPayment,
  sortSubRows,
  subRows,
  subsPhase,
  subsSummary,
  type SubSortKey,
} from "./subsModel";

export function useSubsPage(today: Date) {
  const { all: subs, status, isLoading } = useSubscriptions();
  const [sortBy, setSortBy] = useState<SubSortKey>("due");
  /** 열린 입력창. null 이면 추가, 구독이면 수정, undefined 면 닫힘 */
  const [editing, setEditing] = useState<Subscription | null | undefined>();

  const rows = useMemo(() => subRows(subs, today), [subs, today]);
  const sorted = useMemo(() => sortSubRows(rows, sortBy), [rows, sortBy]);
  const overview = useMemo(
    () => ({
      summary: subsSummary(subs),
      next: nextPayment(rows),
      week: billingWeek(rows, today),
    }),
    [subs, rows, today],
  );

  return {
    editing,
    closeForm: () => setEditing(undefined),
    view: {
      phase: subsPhase(status, isLoading, subs.length),
      rows: sorted,
      ...overview,
      sortBy,
      onSort: setSortBy,
      onAdd: () => setEditing(null),
      onEdit: setEditing,
    },
  };
}
