import { Amount, Card, Dot, formatAmount } from "@/components/ui";
import { cx } from "@/components/ui/cx";
import type { MonthSummaryView, MonthTrend } from "../ledgerSummary";
import styles from "./analysis.module.css";

interface TrendCardProps {
  trend: MonthTrend;
  summary: Pick<MonthSummaryView, "month" | "income" | "expense" | "inCount" | "outCount">;
}

export function TrendCard({ trend, summary }: TrendCardProps) {
  const { month, income, expense, inCount, outCount } = summary;
  return (
    <Card as="section" padding="sm" heading={`월별 흐름 · ${trend.length}개월`}>
      <dl className={styles.legend}>
        <div>
          <dt><Dot color="var(--income)" size={10} shape="square" />{month} 수입 {inCount}건</dt>
          <dd><Amount value={income} type="in" size="md" className={styles.wrapAmount} /></dd>
        </div>
        <div>
          <dt><Dot color="var(--ink)" size={10} shape="square" />{month} 지출 {outCount}건</dt>
          <dd><Amount value={expense} type="out" size="md" className={styles.wrapAmount} /></dd>
        </div>
      </dl>
      <div role="img" className={styles.chart}
        aria-label={`${trend[0]?.label}부터 ${month}까지 월별 수입과 지출 막대. ${month} 수입 ${formatAmount(income)}, 지출 ${formatAmount(expense)}`}>
        {trend.map((item) => (
          <div key={item.label} className={cx(styles.month, item.current && styles.current)}>
            <span className={styles.bars}>
              {item.incomeHeight > 0 && <i className={styles.income} style={{ height: `${item.incomeHeight}%` }} />}
              {item.expenseHeight > 0 && <i className={styles.expense} style={{ height: `${item.expenseHeight}%` }} />}
            </span>
            <span className={styles.monthName}>{item.current ? item.label : item.label.replace("월", "")}</span>
          </div>
        ))}
      </div>
    </Card>
  );
}
