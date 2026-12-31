import { Amount, Badge, Card, TextLink } from "@/components/ui";
import { paydayBadge, type MonthBudget } from "@/screens/mobile/shared/budget";
import type { MonthSummaryView } from "../ledgerSummary";
import styles from "./history.module.css";

interface SummaryCardProps {
  budget: MonthBudget;
  summary: MonthSummaryView;
  onAddIncome: () => void;
}

/** 고른 달 요약. 지난달이거나 급여 기록이 없으면 남은 예산 대신 지출을 보인다. */
export function SummaryCard({ budget, summary, onAddIncome }: SummaryCardProps) {
  const hasBudget = summary.current && budget.tone !== "empty" && budget.tone !== "noIncome";
  const heading = hasBudget ? "남은 예산" : "지출";
  return (
    <Card as="section" padding="sm" aria-label={`${summary.label} · ${heading}`} className={styles.summary}>
      <div className={styles.summaryHead}>
        <h2>{heading}</h2>
        {summary.current && budget.tone !== "empty" && <Badge tone="highlight">{paydayBadge(budget)}</Badge>}
      </div>
      <p className={styles.balance}>
        <Amount value={hasBudget ? budget.remaining : summary.expense} type={hasBudget ? undefined : "out"} size="2xl" className={styles.balanceAmount} />
      </p>
      {summary.change && <p className={styles.summaryNote}>{summary.change}</p>}
      {summary.current && budget.tone === "noIncome" && (
        <p className={styles.summaryNote}>
          월급을 기록하면 남은 예산을 보여 드려요. <TextLink onClick={onAddIncome}>수입 기록하기</TextLink>
        </p>
      )}
      <dl className={styles.stats}>
        <div>
          <dt>수입 {summary.inCount}건</dt>
          <dd><Amount value={summary.income} type="in" size="md" className={styles.stat} /></dd>
        </div>
        <div>
          <dt>지출 {summary.outCount}건</dt>
          <dd><Amount value={summary.expense} type="out" size="md" className={styles.stat} /></dd>
        </div>
      </dl>
    </Card>
  );
}
