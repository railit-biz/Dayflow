import { Amount, Card } from "@/components/ui";
import styles from "./TxnsPage.module.css";

interface TxnsSummaryProps {
  /** "2026년 12월" */
  period: string;
  income: number;
  expense: number;
  count: number;
}

export function TxnsSummary({ period, income, expense, count }: TxnsSummaryProps) {
  return (
    <Card as="section" padding="none" aria-label={`${period} 합계`}>
      <dl className={styles.summary}>
        <div className={styles.balance}><dt>남은 돈</dt><dd><Amount value={income - expense} size="2xl" /></dd></div>
        <div><dt>수입</dt><dd><Amount value={income} type="in" size="lg" /></dd></div>
        <div><dt>지출</dt><dd><Amount value={expense} type="out" size="lg" /></dd></div>
        <div><dt>건수</dt><dd className={styles.count}>{count.toLocaleString("ko-KR")}건</dd></div>
      </dl>
    </Card>
  );
}
