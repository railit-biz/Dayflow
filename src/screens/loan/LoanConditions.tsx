import { useId } from "react";
import { Icon } from "@/components/Icon";
import { Card, Field, IconButton, Segmented } from "@/components/ui";
import { WonInput } from "@/components/WonInput";
import type { LoanForm } from "./useLoanForm";
import styles from "./LoanSearch.module.css";

const LOAN_TYPE_OPTIONS = [
  { value: "equal-payment", label: "원리금균등" },
  { value: "equal-principal", label: "원금균등" },
  { value: "balloon", label: "만기일시(이자만)" },
] as const;

interface StepInputProps {
  id: string;
  label: string;
  /** 버튼 이름에 붙는 단위 (예: "년") */
  unit: string;
  value: number;
  onChange: (next: number) => void;
  max?: number;
  hint?: string;
}

/** 숫자 직접 입력과 한 단계씩 조절하는 버튼 */
function StepInput({ id, label, unit, value, onChange, max, hint }: StepInputProps) {
  const clamp = (next: number) => Math.max(0, max != null ? Math.min(max, next) : next);
  return (
    <Field
      className={styles.step}
      label={label}
      hint={hint}
      leading={
        <IconButton
          size="sm"
          variant="ghost"
          aria-label={`${label} 1${unit} 줄이기`}
          disabled={value <= 0}
          onClick={() => onChange(clamp(value - 1))}
        >
          <Icon name="minus" size={16} />
        </IconButton>
      }
      trailing={
        <IconButton
          size="sm"
          variant="ghost"
          aria-label={`${label} 1${unit} 늘리기`}
          disabled={max != null && value >= max}
          onClick={() => onChange(clamp(value + 1))}
        >
          <Icon name="plus" size={16} />
        </IconButton>
      }
    >
      <input
        className={styles.stepInput}
        id={id}
        type="number"
        inputMode="numeric"
        min={0}
        max={max}
        value={value}
        onChange={(event) => onChange(clamp(parseInt(event.target.value, 10) || 0))}
      />
    </Field>
  );
}

export interface LoanConditionsProps {
  form: LoanForm;
  /** 실제로 계산에 쓴 거치기간. 적은 값보다 짧으면 이유를 알린다. */
  appliedGrace: number;
  onChange: (patch: Partial<LoanForm>) => void;
}

export function LoanConditions({ form, appliedGrace, onChange }: LoanConditionsProps) {
  const id = useId();
  return (
    <Card as="section" aria-label="대출 조건" heading="대출 조건" className={styles.card}>
      <div className={styles.fields}>
        <Field label="대출 금액" trailing="원">
          <WonInput id="loan-principal" value={form.principal} onChange={(principal) => onChange({ principal })} />
        </Field>
        <Field label="연이자율" trailing="%">
          <input
            id="loan-rate"
            type="number"
            inputMode="decimal"
            step="0.1"
            min="0"
            max="30"
            value={form.rate}
            onChange={(event) => onChange({ rate: Math.min(30, Math.max(0, event.target.valueAsNumber || 0)) })}
          />
        </Field>
        <div className={styles.pair}>
          <StepInput
            id="loan-years"
            label="기간 (년)"
            unit="년"
            value={form.years}
            onChange={(years) => onChange({ years })}
            max={50}
          />
          <StepInput
            id="loan-extra-months"
            label="기간 (개월)"
            unit="개월"
            value={form.extraMonths}
            onChange={(extraMonths) => onChange({ extraMonths })}
            max={11}
          />
        </div>
        <StepInput
          id="loan-grace"
          label="거치기간 (개월)"
          unit="개월"
          value={form.grace}
          onChange={(grace) => onChange({ grace })}
          hint={
            form.grace > appliedGrace
              ? `거치기간은 전체 기간보다 짧아야 해요. ${appliedGrace}개월로 계산했어요.`
              : "거치기간 동안에는 이자만 내요"
          }
        />
        <div className={styles.choice}>
          <span className={styles.label} id={`${id}-type`}>상환 방식</span>
          <Segmented
            aria-labelledby={`${id}-type`}
            block
            className={styles.segment}
            value={form.type}
            onChange={(type) => onChange({ type })}
            options={LOAN_TYPE_OPTIONS}
          />
        </div>
      </div>
    </Card>
  );
}
