import { useMemo, useState } from "react";
import { annualTotals } from "@/lib/ledger-rules";
import type { Txn } from "@/types";

/** 한 해의 월별 수입·지출. 올해는 이번 달까지만 보여 준다. */
export function annualView(rows: readonly Txn[], year: number, today: string) {
  const current = Number(today.slice(0, 4));
  const { months, income, expense, net } = annualTotals(rows, year, today);
  const shown = months.slice(0, year === current ? Number(today.slice(5, 7)) : 12);
  return {
    year, income, expense, net,
    maxExpense: Math.max(1, ...months.map((month) => month.expense)),
    months: shown.map((totals, index) => ({ month: index + 1, ...totals })),
    canPrevious: year > 1, canNext: year < current,
  };
}

export type AnnualView = ReturnType<typeof annualView>;

/** today 는 YYYY-MM-DD. */
export function useAnnualReport(rows: readonly Txn[], today: string) {
  const [year, setYear] = useState(() => Number(today.slice(0, 4)));
  const report = useMemo(() => annualView(rows, year, today), [rows, year, today]);
  return { report, onPrevious: () => setYear(year - 1), onNext: () => setYear(year + 1) };
}
