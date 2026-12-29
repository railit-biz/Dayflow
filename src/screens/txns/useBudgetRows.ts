import { useMemo } from "react";
import { useLedgerRules } from "@/data/LedgerProvider";
import { budgetRows, overBudgets, spendingByCategory } from "@/lib/ledger-rules";
import type { Txn } from "@/types";

/** 이번 달 분류별 예산과 초과 목록. 보고 있는 달과 상관없이 늘 이번 달이다. */
export function useBudgetRows(rows: readonly Txn[]) {
  const { rules, today, pro, busy, error, run } = useLedgerRules();
  const month = today.slice(0, 7);
  const budgets = useMemo(() => budgetRows(rules, spendingByCategory(rows, month), pro), [rules, rows, month, pro]);
  const over = useMemo(() => overBudgets(budgets), [budgets]);
  return { month, budgets, over, busy, error, retry: () => void run() };
}
