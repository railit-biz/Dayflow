import { useState } from "react";
import type { Status } from "@/data/store";
import type { MonthBudget } from "@/screens/mobile/shared/budget";
import { showToast } from "@/screens/mobile/shared/Toast";
import { TransactionImport } from "@/screens/txns/LazyTransactionImport";
import { LedgerErrorNotice, OverBudgetNotice } from "@/screens/txns/LedgerNotices";
import { useBudgetRows } from "@/screens/txns/useBudgetRows";
import type { Txn, TxnType } from "@/types";
import type { MonthSummaryView } from "../ledgerSummary";
import { HistoryList } from "./HistoryList";
import { SummaryCard } from "./SummaryCard";
import type { LedgerHistory } from "./useLedgerHistory";

interface HistoryViewProps {
  rows: readonly Txn[];
  status: Status;
  budget: MonthBudget;
  summary: MonthSummaryView;
  history: LedgerHistory;
  onMonth: (month: string) => void;
  onOpenTxn: (txn: Txn) => void;
  onAddTxn: (type: TxnType) => void;
  onRemoveTxn: (id: Txn["id"]) => Promise<void>;
}

export function HistoryView({ rows, status, budget, summary, history, onMonth, onOpenTxn, onAddTxn, onRemoveTxn }: HistoryViewProps) {
  const [importOpen, setImportOpen] = useState(false);
  const { over, error, busy, retry } = useBudgetRows(rows);
  return (
    <>
      <SummaryCard budget={budget} summary={summary} onAddIncome={() => onAddTxn("in")} />
      {/* 예산은 늘 이번 달 것이라 다른 달에는 띄우지 않는다. */}
      {history.isCurrentMonth && <OverBudgetNotice over={over} linked />}
      <LedgerErrorNotice error={error} busy={busy} onRetry={retry} />
      <HistoryList {...history} hasTxns={rows.length > 0} status={status}
        onImport={() => setImportOpen(true)}
        onMonth={onMonth}
        onAdd={() => onAddTxn("out")} onOpenTxn={onOpenTxn}
        onDeleteTxn={(txn) => onRemoveTxn(txn.id).then(() => showToast("거래를 삭제했어요"))} />
      {importOpen && <TransactionImport onClose={() => setImportOpen(false)} onImported={history.showMonth} />}
    </>
  );
}
