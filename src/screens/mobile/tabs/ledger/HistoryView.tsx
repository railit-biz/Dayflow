import { useRef, useState } from "react";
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
  onOpenTxn: (txn: Txn) => void;
  onAddTxn: (type: TxnType) => void;
  onRemoveTxn: (id: Txn["id"]) => Promise<void>;
}

export function HistoryView({ rows, status, budget, summary, history, onOpenTxn, onAddTxn, onRemoveTxn }: HistoryViewProps) {
  const [importOpen, setImportOpen] = useState(false);
  const importButton = useRef<HTMLButtonElement>(null);
  const { over, error, busy, retry } = useBudgetRows(rows);
  return (
    <>
      <SummaryCard budget={budget} summary={summary} onAddIncome={() => onAddTxn("in")} />
      <OverBudgetNotice over={over} linked />
      <LedgerErrorNotice error={error} busy={busy} onRetry={retry} />
      <HistoryList {...history} hasTxns={rows.length > 0} status={status} importRef={importButton}
        onImport={() => setImportOpen(true)}
        onAllMonths={() => { history.showAllMonths(); importButton.current?.focus(); }}
        onAdd={() => onAddTxn("out")} onOpenTxn={onOpenTxn}
        onDeleteTxn={(txn) => onRemoveTxn(txn.id).then(() => showToast("거래를 삭제했어요"))} />
      {importOpen && <TransactionImport onClose={() => setImportOpen(false)} onImported={history.showMonth} />}
    </>
  );
}
