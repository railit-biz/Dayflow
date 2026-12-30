import { useMemo, useRef } from "react";
import { useTransactions } from "@/data/transactions";
import { useToday } from "@/hooks/useToday";
import { toLocalYmd } from "@/lib/date";
import type { MonthBudget } from "@/screens/mobile/shared/budget";
import { ChipNav } from "@/screens/mobile/shared/ChipRow";
import { MonthNavigation } from "@/screens/calendar/MonthNavigation";
import { monthLabel } from "@/screens/txns/summary";
import { TXN_TABS } from "@/screens/txns/txnTabs";
import type { Txn, TxnType } from "@/types";
import { AnalysisView } from "./ledger/AnalysisView";
import { AutoView } from "./ledger/AutoView";
import { BudgetView } from "./ledger/BudgetView";
import { GoalsView } from "./ledger/GoalsView";
import { HistoryView } from "./ledger/HistoryView";
import { useLedgerHistory } from "./ledger/useLedgerHistory";
import { useLedgerView } from "./ledger/useLedgerView";
import { monthSummary } from "./ledgerSummary";
import styles from "./Ledger.module.css";

export interface MobileLedgerProps {
  budget: MonthBudget;
  onOpenTxn: (txn: Txn) => void;
  onAddTxn: (type: TxnType) => void;
  /** Pro 안내 시트를 연다. 없으면 플랜이 있는 설정 화면으로 간다. */
  onUpgrade?: () => void;
}

/** 모바일 거래 탭 — 칩 한 줄로 내역 · 분석 · 예산 · 저축 목표 · 반복과 자동 분류를 나눈다. */
export const MobileLedger = ({ budget, onOpenTxn, onAddTxn, onUpgrade }: MobileLedgerProps) => {
  const { all: rows, status, remove } = useTransactions();
  const today = useToday();
  const [view, setView] = useLedgerView();
  const history = useLedgerHistory(rows, toLocalYmd(today));
  const summary = useMemo(() => monthSummary(rows, today, history.month), [rows, today, history.month]);
  const monthNav = useRef<HTMLDivElement>(null);
  // 목록 끝에서 앞 달로 넘어가면 그 달의 맨 위부터 보인다.
  const openMonth = (month: string) => {
    history.goTo(month);
    monthNav.current?.focus({ preventScroll: true });
    monthNav.current?.scrollIntoView({ block: "start" });
  };

  return (
    <div className={styles.wrap}>
      <ChipNav aria-label="거래 보기" options={TXN_TABS} value={view} onChange={setView} />
      {(view === "list" || view === "analysis") && (
        <div ref={monthNav} tabIndex={-1} className={styles.month}>
          <MonthNavigation size="md" label={monthLabel(history.month)} todayLabel="이번 달"
            onPrevious={() => history.moveMonth(-1)} onNext={() => history.moveMonth(1)}
            onToday={history.isCurrentMonth ? undefined : history.showCurrentMonth} />
        </div>
      )}
      {view === "list" && <HistoryView rows={rows} status={status} budget={budget} summary={summary} history={history}
        onMonth={openMonth} onOpenTxn={onOpenTxn} onAddTxn={onAddTxn} onRemoveTxn={remove} />}
      {view === "analysis" && <AnalysisView rows={rows} today={today} month={history.month} summary={summary} onUpgrade={onUpgrade} />}
      {view === "budget" && <BudgetView rows={rows} onUpgrade={onUpgrade} />}
      {view === "goals" && <GoalsView onUpgrade={onUpgrade} />}
      {view === "auto" && <AutoView rows={rows} onUpgrade={onUpgrade} />}
    </div>
  );
};
