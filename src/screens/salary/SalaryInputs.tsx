import { useId } from "react";
import { Icon } from "@/components/Icon";
import { Checkbox, Field, IconButton, Segmented } from "@/components/ui";
import { WonInput } from "@/components/WonInput";
import type { SalaryForm } from "./useSalaryForm";
import styles from "./SalaryCalcPage.module.css";

const MODE_OPTIONS = [
  { value: "yearly", label: "연봉" },
  { value: "monthly", label: "월급" },
] as const;
const SEVERANCE_OPTIONS = [
  { value: "separate", label: "별도" },
  { value: "included", label: "포함" },
] as const;

interface NumStepperProps {
  /** 버튼 이름에 쓰는 짧은 이름 (예: "부양가족수") */
  name: string;
  /** 왼쪽에 보이는 글자 */
  label: string;
  value: number;
  min?: number;
  onChange: (next: number) => void;
}

function NumStepper({ name, label, value, min = 0, onChange }: NumStepperProps) {
  return (
    <div className={styles.stepRow}>
      <span>{label}</span>
      <div className={styles.stepper} role="group" aria-label={name}>
        <IconButton size="sm" aria-label={`${name} 줄이기`} disabled={value <= min} onClick={() => onChange(Math.max(min, value - 1))}>
          <Icon name="minus" size={16} />
        </IconButton>
        <span className={styles.count} aria-live="polite">{value}명</span>
        <IconButton size="sm" aria-label={`${name} 늘리기`} onClick={() => onChange(value + 1)}>
          <Icon name="plus" size={16} />
        </IconButton>
      </div>
    </div>
  );
}

export interface SalaryInputsProps {
  form: SalaryForm;
  onChange: (patch: Partial<SalaryForm>) => void;
}

/** 급여 정보와 추가 옵션. 좁은 화면에서는 두 구역이 따로인 카드가 된다. */
export function SalaryInputs({ form, onChange }: SalaryInputsProps) {
  const id = useId();
  const yearly = form.mode === "yearly";
  return (
    <div className={styles.panel}>
      <section aria-label="급여 정보 입력" className={`${styles.part} ${styles.info}`}>
        <h2 className={styles.heading}>급여 정보 입력</h2>
        <div className={styles.choice}>
          <span className={styles.label} id={`${id}-mode`}>연봉/월급 선택</span>
          <Segmented
            aria-labelledby={`${id}-mode`}
            block
            className={styles.segment}
            value={form.mode}
            onChange={(mode) => onChange({ mode })}
            options={MODE_OPTIONS}
          />
        </div>
        <Field label={yearly ? "연봉" : "월급"} trailing="원">
          <WonInput
            id="salary-amount"
            value={yearly ? form.grossYearly : Math.round(form.grossYearly / 12)}
            onChange={(value) => onChange({ grossYearly: yearly ? value : value * 12 })}
          />
        </Field>
      </section>

      <section aria-label="추가 옵션" className={`${styles.part} ${styles.options}`}>
        <h2 className={styles.heading}>추가 옵션</h2>
        <div className={styles.choice}>
          <span className={styles.label} id={`${id}-severance`}>퇴직금</span>
          <Segmented
            aria-labelledby={`${id}-severance`}
            block
            className={styles.segment}
            value={form.severance}
            onChange={(severance) => onChange({ severance })}
            options={SEVERANCE_OPTIONS}
          />
        </div>
        <Field
          label="비과세액 (연간 총액)"
          trailing="원"
          hint={`월 ${Math.floor(form.nonTaxYearly / 12).toLocaleString("ko-KR")}원`}
        >
          <WonInput id="salary-nontax" value={form.nonTaxYearly} onChange={(nonTaxYearly) => onChange({ nonTaxYearly })} />
        </Field>
        <div className={styles.rows}>
          <NumStepper
            name="부양가족수"
            label="부양가족수 (본인 포함)"
            min={1}
            value={form.dependents}
            onChange={(dependents) => onChange({ dependents })}
          />
          <NumStepper
            name="자녀수"
            label="8세 이상 20세 이하 자녀수"
            value={form.kids}
            onChange={(kids) => onChange({ kids })}
          />
          <Checkbox
            label="중소기업 취업자 소득세 감면"
            checked={form.sme}
            onChange={(event) => onChange({ sme: event.target.checked })}
          />
        </div>
      </section>
    </div>
  );
}
