import { Amount, Card, EmptyState, formatAmount } from "@/components/ui";
import { cx } from "@/components/ui/cx";
import type { categorySpending } from "./summary";
import styles from "./TxnsAnalysis.module.css";

interface SpendingCardProps extends ReturnType<typeof categorySpending> {
  /** "2026년 12월" */
  period: string;
}

export function SpendingCard({ rows, total, period }: SpendingCardProps) {
  return (
    <Card as="section" heading="분류별 지출" className={cx(styles.wide, styles.spending)} actions={`${period} · 총 ${formatAmount(total)}`}>
      {rows.length === 0 ? <EmptyState compact title="이 달에는 지출이 없어요" /> : (
        <ul className={styles.categories}>
          {rows.map((row) => (
            <li key={row.name}>
              <span className={styles.categoryName}>{row.name}</span>
              <span className={styles.track} aria-hidden="true"><i style={{ width: `${row.pct}%` }} /></span>
              <span className={styles.share}>{row.pct.toFixed(1)}%</span>
              <Amount value={row.amount} className={styles.categoryAmount} />
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
