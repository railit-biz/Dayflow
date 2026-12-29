import { Card, Dot, formatAmount, Table } from "@/components/ui";
import { cx } from "@/components/ui/cx";
import { monthLabel, type TransactionIndex } from "./summary";
import { barLabel, tickLabel, TREND_HEIGHT, trendScale } from "./trendScale";
import styles from "./TxnsAnalysis.module.css";

interface TrendCardProps {
  trend: ReturnType<TransactionIndex["trend"]>;
  /** 보고 있는 달(YYYY-MM). 금액은 이 달 막대에만 적는다. */
  month: string;
}

export function TrendCard({ trend, month }: TrendCardProps) {
  const { ticks, height } = trendScale(Math.max(...trend.flatMap((item) => [item.income, item.expense])));
  return (
    <Card as="section" heading="월별 추이" className={cx(styles.wide, styles.column)}
      actions={
        <span className={styles.legend} aria-hidden="true">
          <span><Dot color="var(--income)" size={10} shape="square" />수입</span>
          <span><Dot color="var(--ink)" size={10} shape="square" />지출</span>
        </span>
      }>
      <p className={styles.range}>{monthLabel(trend[0].key)} – {monthLabel(month)} · 단위 만원</p>
      <div className={styles.chartScroll}>
        <div className={styles.chart}>
          <div className={styles.axis} style={{ height: TREND_HEIGHT }} aria-hidden="true">
            {ticks.map((tick) => <span key={tick} style={{ top: TREND_HEIGHT - height(tick) }}>{tickLabel(tick)}</span>)}
          </div>
          <div className={styles.plot}>
            {ticks.map((tick) => (
              <span key={tick} aria-hidden="true" className={cx(styles.gridLine, tick === 0 && styles.zero)}
                style={{ top: TREND_HEIGHT - height(tick) }} />
            ))}
            <ul className={styles.months}>
              {trend.map((item) => {
                const current = item.key === month;
                return (
                  <li key={item.key} className={cx(styles.month, current && styles.current)}>
                    <span className={styles.srOnly}>
                      {monthLabel(item.key)} 수입 {formatAmount(item.income)}, 지출 {formatAmount(item.expense)}
                    </span>
                    <span className={styles.bars} style={{ height: TREND_HEIGHT }} aria-hidden="true">
                      <span className={cx(styles.slot, styles.income)}>
                        {current && <span className={styles.value}>{barLabel(item.income)}</span>}
                        <i style={{ height: height(item.income) }} />
                      </span>
                      <span className={cx(styles.slot, styles.expense)}>
                        {current && <span className={styles.value}>{barLabel(item.expense)}</span>}
                        <i style={{ height: height(item.expense) }} />
                      </span>
                    </span>
                    <span className={styles.monthName} aria-hidden="true">{item.m}월</span>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      </div>
      <details className={styles.details}>
        <summary>월별 금액 표로 보기</summary>
        <Table caption="월별 수입과 지출" compact edge="none">
          <thead>
            <tr>
              <th scope="col">기간</th>
              <th scope="col" data-align="end">수입</th>
              <th scope="col" data-align="end">지출</th>
            </tr>
          </thead>
          <tbody>
            {trend.map((item) => (
              <tr key={item.key}>
                <th scope="row">{monthLabel(item.key)}</th>
                <td data-align="end">{formatAmount(item.income)}</td>
                <td data-align="end">{formatAmount(item.expense)}</td>
              </tr>
            ))}
          </tbody>
        </Table>
      </details>
    </Card>
  );
}
