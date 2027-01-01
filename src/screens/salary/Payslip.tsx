import type { ReactNode } from "react";
import {
  Dot, formatAmount, KeyValueList, STACKED_COLOR, StackedBar, type KeyValueItem, type StackedTone,
} from "@/components/ui";
import { RATE_YEAR, RATES, salaryShares, type SalaryResult } from "./salary";
import styles from "./SalaryCalcPage.module.css";

const won = (value: number) => formatAmount(Math.max(0, value));

interface DeductionGroupProps {
  title: string;
  total: number;
  tone: StackedTone;
  items: readonly KeyValueItem[];
}

function DeductionGroup({ title, total, tone, items }: DeductionGroupProps) {
  return (
    <div className={styles.group}>
      <div className={styles.groupHead}>
        <Dot shape="square" size={10} color={STACKED_COLOR[tone]} />
        <h3>{title}</h3>
        <b>{won(total)}</b>
      </div>
      <KeyValueList className={styles.groupList} items={items} />
    </div>
  );
}

/** 0.03595 → "3.595%" */
const percent = (rate: number) => `${Number((rate * 100).toFixed(3))}%`;

const muted = (children: ReactNode) => <span className={styles.muted}>{children}</span>;

/** 급여명세서(실지급액·합계)와 공제내역. 좁은 화면에서는 따로인 카드가 된다. */
export function Payslip({ result: r }: { result: SalaryResult }) {
  const shares = salaryShares(r);
  const tax = r.incomeTax + r.localTax;
  return (
    <div className={styles.panel}>
      <section aria-label="급여명세서" className={`${styles.part} ${styles.payslip}`}>
        <h2 className={styles.heading}>급여명세서</h2>
        <div>
          <p className={styles.netLabel}>
            <Dot shape="square" size={10} color={STACKED_COLOR.ink} />
            실지급액
          </p>
          <strong className={styles.net}>{won(r.net)}</strong>
        </div>
        {shares && (
          <StackedBar
            label={`월 급여 중 실지급액 ${shares.net}%, 4대 보험 ${shares.insurance}%, 소득세 ${shares.tax}%`}
            parts={[
              { value: r.net, tone: "ink" },
              { value: r.insurance, tone: "mid" },
              { value: tax, tone: "light" },
            ]}
          />
        )}
        <dl className={styles.totals}>
          <div>
            <dt>월 급여</dt>
            <dd>{won(r.monthlyGross)}</dd>
          </div>
          <div>
            <dt>공제총액</dt>
            <dd>{formatAmount(r.totalDeduct, { type: "out" })}</dd>
          </div>
        </dl>
      </section>

      <section aria-label="공제내역" className={`${styles.part} ${styles.deductions}`}>
        <h2 className={styles.heading}>공제내역</h2>
        <div className={styles.groups}>
          <DeductionGroup
            title="4대 보험"
            total={r.insurance}
            tone="mid"
            items={[
              { label: `국민연금 (${percent(RATES.NATIONAL_PENSION)})`, value: won(r.np) },
              { label: `건강보험 (${percent(RATES.HEALTH_INSURANCE)})`, value: won(r.hi) },
              { label: `장기요양보험료 (건강보험료의 ${percent(RATES.LONG_TERM_CARE_RATE)})`, value: won(r.ltc) },
              { label: `고용보험 (${percent(RATES.EMPLOYMENT_INSURANCE)})`, value: won(r.ei) },
            ]}
          />
          <DeductionGroup
            title="소득세"
            total={tax}
            tone="light"
            items={[
              { label: muted("간이세액 (공제 전)"), value: muted(won(r.baseIncomeTax)) },
              { label: "소득세 (가족·감면 반영)", value: won(r.incomeTax) },
              { label: "지방소득세 (10%)", value: won(r.localTax) },
            ]}
          />
        </div>
        <div className={styles.note}>
          <p>실제 공제액은 회사 및 개인 상황에 따라 다를 수 있어요.</p>
          <p>4대 보험은 {RATE_YEAR}년 요율, 소득세는 간이세액표를 단순화한 추정치예요.</p>
        </div>
      </section>
    </div>
  );
}
