import { memo, useMemo } from "react";
import { useToday } from "@/hooks/useToday";
import { toLocalYm, toLocalYmd } from "@/lib/date";
import { monthlyReport } from "@/lib/monthly-report";
import type { Txn } from "@/types";
import { AnnualReport } from "./AnnualReport";
import { DeepAnalysisCard } from "./DeepAnalysisCard";
import { ReportCard } from "./ReportCard";
import { reportText } from "./reportText";
import { SpendingCard } from "./SpendingCard";
import { SpendingComparison } from "./SpendingComparison";
import { monthLabel, type TransactionIndex } from "./summary";
import { TrendCard } from "./TrendCard";
import { useAnnualReport } from "./useAnnualReport";
import { useDeepAnalysis } from "./useDeepAnalysis";
import styles from "./TxnsAnalysis.module.css";

interface TxnsAnalysisProps {
  index: TransactionIndex;
  rows: readonly Txn[];
  /** 보고 있는 달(YYYY-MM) */
  month: string;
}

export const TxnsAnalysis = memo(function TxnsAnalysis({ index, rows, month }: TxnsAnalysisProps) {
  const today = useToday();
  const { view, offer } = useDeepAnalysis();
  const report = useMemo(() => monthlyReport(rows, month, today), [rows, month, today]);
  const text = report && reportText(report, month, toLocalYm(today));
  return (
    <div className={styles.cards}>
      <div className={styles.row}>
        {text && <ReportCard {...text} />}
        <TrendCard trend={index.trend(month)} month={month} />
      </div>
      <div className={styles.row}>
        <SpendingCard {...index.spending(month)} period={monthLabel(month)} />
        {view === "free" && <DeepAnalysisCard offer={offer} />}
        {view === "pro" && report && text &&
          <SpendingComparison comparison={report.comparison} potential={report.potential} base={text.comparison} />}
      </div>
      {view === "pro" && <Annual rows={rows} today={toLocalYmd(today)} />}
    </div>
  );
});

function Annual({ rows, today }: { rows: readonly Txn[]; today: string }) {
  return <AnnualReport {...useAnnualReport(rows, today)} />;
}
