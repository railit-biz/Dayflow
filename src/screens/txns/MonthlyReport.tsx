import { useLedgerRules } from "@/data/LedgerProvider";
import { useMemo } from "react";
import { Card, formatAmount } from "@/components/ui";
import { useToday } from "@/hooks/useToday";
import { toLocalYm } from "@/lib/date";
import { monthlyReport } from "@/lib/monthly-report";
import type { Txn } from "@/types";
import { reportText } from "./reportText";
import styles from "./MonthlyReport.module.css";

export function MonthlyReport({ rows, month }: { rows: readonly Txn[]; month?: string }) {
  const { pro } = useLedgerRules();
  const today = useToday();
  const key = month ?? toLocalYm(today);
  const report = useMemo(() => monthlyReport(rows, key, today), [rows, key, today]);
  if (!report) return null;
  const { title, comparison, headline, detail, metrics, note } = reportText(report, key, toLocalYm(today));
  return (
    <Card as="section" heading={title} padding="sm">
      <p className={styles.summary}>
        {headline}
        {detail && <span> {detail}</span>}
      </p>
      <dl className={styles.metrics}>
        {metrics.map((item) => <div key={item.label}><dt>{item.label}</dt><dd>{item.value}</dd></div>)}
      </dl>
      {note && <p className={styles.note}>{note}</p>}
      <details className={styles.compare}>
        <summary>분류별 지출 비교 · 절약 가능액{!pro && " (Pro)"}</summary>
        {!pro ? <p className={styles.note}>Pro에서는 분류별로 지출이 얼마나 변했는지와 절약 가능액을 확인할 수 있어요.</p> :
          !report.comparison.length ? <p className={styles.note}>비교할 지출 기록이 부족해요.</p> : <>
            <p className={styles.summary}>절약 가능액 <strong>{formatAmount(report.potential)}</strong></p>
            <p className={styles.note}>카페·쇼핑·여가·외식 중 {comparison}에도 기록이 있는 분류의 증가분을 줄인다고 가정했어요.</p>
            <table>
              <caption>{comparison}과 비교 · 지출 증가액 순</caption>
              <thead><tr><th scope="col">분류</th><th scope="col">전월</th><th scope="col">당월</th><th scope="col">증감</th></tr></thead>
              <tbody>{report.comparison.map((row) => <tr key={row.cat}>
                <th scope="row">{row.cat}</th><td>{formatAmount(row.previous)}</td>
                <td>{formatAmount(row.current)}</td>
                <td className={row.delta > 0 ? styles.rise : undefined}>{formatAmount(row.delta, { signed: true })}</td>
              </tr>)}</tbody>
            </table>
          </>}
      </details>
    </Card>
  );
}
