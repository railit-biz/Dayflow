import { Amount, Card, formatAmount } from "@/components/ui";
import type { monthCategories } from "../ledgerSummary";
import styles from "./analysis.module.css";

export function CategoryCard({ rows, total }: ReturnType<typeof monthCategories>) {
  return (
    <Card as="section" padding="sm" heading="분류별 지출" touchHead actions={rows.length > 0 && `합계 ${formatAmount(total)}`}>
      {rows.length === 0 ? <p className={styles.note}>이번 달 지출 내역이 없어요</p> : (
        <ul className={styles.categories}>
          {rows.map((row) => (
            <li key={row.cat}>
              <div className={styles.between}>
                <span>{row.cat} <span className={styles.share}>{row.pct}%</span></span>
                <Amount value={row.amount} />
              </div>
              <span className={styles.track} aria-hidden="true"><i style={{ width: `${row.pct}%` }} /></span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
