import { Button, Card, formatAmount, Table } from "@/components/ui";
import type { AnnualView } from "./useAnnualReport";
import styles from "./TxnsAnalysis.module.css";

interface AnnualReportProps {
  report: AnnualView;
  onPrevious: () => void;
  onNext: () => void;
}

/** Pro — 한 해의 월별 수입·지출과 연간 수지. */
export function AnnualReport({ report, onPrevious, onNext }: AnnualReportProps) {
  return (
    <Card as="section" heading="연간 분석" actions={<>
      <Button size="sm" disabled={!report.canPrevious} onClick={onPrevious}>이전 해</Button>
      <Button size="sm" disabled={!report.canNext} onClick={onNext}>다음 해</Button>
    </>}>
      <p className={styles.headline} aria-live="polite">{report.year}년 수지 {formatAmount(report.net)}</p>
      <p className={styles.explain}>수입 {formatAmount(report.income)} · 지출 {formatAmount(report.expense)}</p>
      <Table caption={`${report.year}년 월별 수입과 지출`} compact edge="none" minWidth={420}>
        <thead>
          <tr>
            <th scope="col">월</th>
            <th scope="col" data-align="end">수입</th>
            <th scope="col" data-align="end">지출</th>
            <td className={styles.barCell} />
          </tr>
        </thead>
        <tbody>
          {report.months.map((item) => (
            <tr key={item.month}>
              <th scope="row">{item.month}월</th>
              <td data-align="end">{formatAmount(item.income)}</td>
              <td data-align="end">{formatAmount(item.expense)}</td>
              <td className={styles.barCell} aria-hidden="true">
                <span className={styles.track}><i style={{ width: `${(item.expense / report.maxExpense) * 100}%` }} /></span>
              </td>
            </tr>
          ))}
        </tbody>
      </Table>
    </Card>
  );
}
