import type { ReactNode } from "react";
import { Badge, Card, Dot, formatAmount, STACKED_COLOR, StackedBar } from "@/components/ui";
import type { LoanType } from "./calculator";
import { loanShares, payLabel, type LoanResult } from "./loanText";
import styles from "./LoanSearch.module.css";

function Stat({ label, value, help }: { label: ReactNode; value: number; help: ReactNode }) {
  return (
    <div className={styles.stat}>
      <dt>{label}</dt>
      <dd>
        <b>{formatAmount(value)}</b>
        <span className={styles.statHelp}>{help}</span>
      </dd>
    </div>
  );
}

export interface LoanSummaryProps {
  result: LoanResult;
  type: LoanType;
  rate: number;
  totalMonths: number;
  appliedGrace: number;
}

export function LoanSummary({ result, type, rate, totalMonths, appliedGrace }: LoanSummaryProps) {
  const shares = loanShares(result);
  return (
    <Card as="section" aria-label="상환 요약" heading="상환 요약" className={`${styles.card} ${styles.summary}`}>
      <div className={styles.summaryBody}>
        <div>
          <p className={styles.payLabel}>월 납입금</p>
          <strong className={styles.pay}>{formatAmount(result.fixedPay)}</strong>
          <div className={styles.badges}>
            <Badge>{payLabel(type, appliedGrace)}</Badge>
            <Badge>연이율 {rate}%</Badge>
            <Badge>총 {totalMonths}개월</Badge>
            {appliedGrace > 0 && <Badge>거치 {appliedGrace}개월</Badge>}
          </div>
        </div>
        <div className={styles.breakdown}>
          {shares && (
            <StackedBar
              label={`총 상환액 중 원금 ${shares.principal}%, 이자 ${shares.interest}%`}
              parts={[
                { value: result.totalPay - result.totalInterest, tone: "ink" },
                { value: result.totalInterest, tone: "mid" },
              ]}
            />
          )}
          <dl className={styles.stats}>
            <Stat
              label={<><Dot shape="square" size={10} color={STACKED_COLOR.mid} />총 이자</>}
              value={result.totalInterest}
              help="전체 기간 동안 낼 이자 합계"
            />
            <Stat
              label="총 상환액"
              value={result.totalPay}
              help={<><Dot shape="square" size={10} color={STACKED_COLOR.ink} />원금 + 이자</>}
            />
            <Stat label="월 평균 납입금" value={result.monthlyAvg} help="총 상환액 ÷ 전체 개월 수" />
          </dl>
        </div>
        <p className={styles.disclaimer}>
          실제 금융기관 조건과 다를 수 있으니 참고용으로만 봐 주세요.
        </p>
      </div>
    </Card>
  );
}
