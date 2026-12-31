import { Amount, Card } from "@/components/ui";
import type { reportText } from "@/screens/txns/reportText";
import type { MonthSummaryView } from "../ledgerSummary";
import styles from "./analysis.module.css";

interface ReportCardProps {
  summary: Pick<MonthSummaryView, "month" | "expense" | "outCount">;
  /** 고른 달 기록이 하나도 없으면 null */
  report: ReturnType<typeof reportText> | null;
}

export function ReportCard({ summary, report }: ReportCardProps) {
  return (
    <Card as="section" padding="sm" aria-label={`${summary.month} 소비 리포트`} className={styles.report}>
      <h2>{summary.month} 지출 {summary.outCount}건</h2>
      <p className={styles.total}>
        <Amount value={summary.expense} type="out" size="2xl" className={styles.totalAmount} />
      </p>
      {report ? <>
        <p className={report.strong ? styles.sentence : styles.note}>
          {report.lead} {report.strong && <b>{report.strong}</b>} {report.detail}
        </p>
        <dl className={styles.metrics}>
          {report.metrics.map((item) => <div key={item.label}><dt>{item.label}</dt><dd>{item.value}</dd></div>)}
        </dl>
        {report.note && <p className={styles.note}>{report.note}</p>}
      </> : <p className={styles.note}>{summary.month} 거래를 기록하면 소비 리포트를 보여 드려요.</p>}
    </Card>
  );
}
