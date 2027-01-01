import { Icon } from "@/components/Icon";
import { PartnerLinks } from "@/components/PartnerLinks";
import { Button, PageHeader } from "@/components/ui";
import { SubHeader } from "@/screens/mobile/shared/SubHeader";
import { Payslip } from "./Payslip";
import { RATE_YEAR } from "./salary";
import { SalaryInputs } from "./SalaryInputs";
import { useSalaryForm } from "./useSalaryForm";
import styles from "./SalaryCalcPage.module.css";

const DESCRIPTION = `${RATE_YEAR}년 요율 기준 4대 보험 · 소득세를 자동으로 계산해요`;

export interface SalaryCalcPageProps {
  /** 모바일 스택 화면에서 주면 뒤로 버튼이 있는 머리줄을 그린다. */
  onBack?: () => void;
}

/** 연봉 계산기. PC 와 모바일이 같은 화면을 쓴다. */
export function SalaryCalcPage({ onBack }: SalaryCalcPageProps) {
  const { form, result, change, reset } = useSalaryForm();
  const resetButton = (
    <Button variant={onBack ? "ghost" : "secondary"} onClick={reset}>
      <Icon name="reset" size={16} />
      초기화
    </Button>
  );
  return (
    <div className={styles.page} data-screen-label="05 연봉 계산기">
      {onBack
        ? <SubHeader title="연봉 계산기" onBack={onBack} action={resetButton} description={DESCRIPTION} />
        : <PageHeader title="연봉 계산기" sub={DESCRIPTION} subPlacement="below" actions={resetButton} />}
      <div className={styles.layout}>
        <SalaryInputs form={form} onChange={change} />
        <Payslip result={result} />
      </div>
      <PartnerLinks surface="salary" title="실수령액, 여기서 더 챙겨보세요" />
    </div>
  );
}
