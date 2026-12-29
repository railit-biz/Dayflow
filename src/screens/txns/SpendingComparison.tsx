import { Card, formatAmount, Table } from "@/components/ui";
import type { MonthlyReportData } from "./reportText";
import styles from "./TxnsAnalysis.module.css";

interface SpendingComparisonProps extends Pick<MonthlyReportData, "comparison" | "potential"> {
  /** "지난달" 또는 "지난달 같은 기간" */
  base: string;
}

/** Pro — 분류마다 지난달과 비교한 지출 변화와 절약 가능액. */
export function SpendingComparison({ comparison, potential, base }: SpendingComparisonProps) {
  return (
    <Card as="section" heading="분류별 지출 비교" className={styles.narrow}>
      {comparison.length === 0 ? <p className={styles.explain}>비교할 지출 기록이 부족해요.</p> : <>
        <p className={styles.headline}>절약 가능액 {formatAmount(potential)}</p>
        <p className={styles.explain}>카페·쇼핑·여가·외식 중 {base}에도 기록이 있는 분류의 증가분을 줄인다고 가정했어요.</p>
        <Table caption={`${base}과 비교 · 지출 증가액 순`} compact edge="none" minWidth={300} className={styles.comparison}>
          <thead>
            <tr>
              <th scope="col">분류</th>
              <th scope="col" data-align="end">전월</th>
              <th scope="col" data-align="end">당월</th>
              <th scope="col" data-align="end">증감</th>
            </tr>
          </thead>
          <tbody>
            {comparison.map((row) => (
              <tr key={row.cat}>
                <th scope="row">{row.cat}</th>
                <td data-align="end">{formatAmount(row.previous)}</td>
                <td data-align="end">{formatAmount(row.current)}</td>
                <td data-align="end" className={row.delta > 0 ? styles.rise : undefined}>
                  {formatAmount(row.delta, { signed: true })}
                </td>
              </tr>
            ))}
          </tbody>
        </Table>
      </>}
    </Card>
  );
}
