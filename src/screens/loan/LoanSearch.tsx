import { useState } from "react";
import { PartnerLinks } from "@/components/PartnerLinks";
import { PageHeader } from "@/components/ui";
import { SubHeader } from "@/screens/mobile/shared/SubHeader";
import { LoanConditions } from "./LoanConditions";
import { LoanSchedule } from "./LoanSchedule";
import { LoanSummary } from "./LoanSummary";
import { useLoanForm } from "./useLoanForm";
import styles from "./LoanSearch.module.css";

const TITLE = "대출 이자 계산기";
const DESCRIPTION = "월 납입금과 총 이자를 비교하고, 거치기간이 있으면 얼마나 달라지는지 볼 수 있어요";

export interface LoanCalcPageProps {
  /** 모바일 스택 화면에서 주면 뒤로 버튼이 있는 머리줄을 그린다. */
  onBack?: () => void;
}

/** 대출 이자 계산기. PC 와 모바일이 같은 화면을 쓴다. */
export function LoanCalcPage({ onBack }: LoanCalcPageProps) {
  const { form, result, totalMonths, appliedGrace, change } = useLoanForm();
  const [showAll, setShowAll] = useState(false);
  return (
    <div className={styles.page} data-screen-label="06 대출 이자 계산기">
      {onBack
        ? <SubHeader title={TITLE} onBack={onBack} description={DESCRIPTION} />
        : <PageHeader title={TITLE} sub={DESCRIPTION} subPlacement="below" />}
      <div className={styles.layout}>
        <LoanConditions form={form} appliedGrace={appliedGrace} onChange={change} />
        <LoanSummary
          result={result}
          type={form.type}
          rate={form.rate}
          totalMonths={totalMonths}
          appliedGrace={appliedGrace}
        />
      </div>
      <LoanSchedule schedule={result.schedule} showAll={showAll} onToggle={() => setShowAll((open) => !open)} />
      <PartnerLinks surface="loan" title="이자 줄이는 법, 여기서 비교해보세요" />
    </div>
  );
}
