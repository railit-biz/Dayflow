import type { Ref } from "react";
import { Button, Card, Field, formatAmount } from "@/components/ui";
import { formatDigits } from "../ledgerForm";
import type { RuleForm } from "../useRuleForm";
import styles from "./tabs.module.css";

interface BudgetFormProps {
  form: RuleForm;
  /** 고치는 분류에서 이번 달에 쓴 돈 */
  spent: number;
  amountRef?: Ref<HTMLInputElement>;
  onSubmit: () => void;
  onCancel: () => void;
}

export function BudgetForm({ form, spent, amountRef, onSubmit, onCancel }: BudgetFormProps) {
  const { editing, busy, invalid } = form;
  return (
    <Card as="section" heading={editing ? `${editing.label} 예산 수정` : "예산 추가"}>
      <form className={styles.form} noValidate onSubmit={(event) => { event.preventDefault(); onSubmit(); }}>
        {!editing && <Field label="거래 분류">
          <select value={form.category} onChange={(event) => form.setCategory(event.target.value)}>
            {form.categories.map((name) => <option key={name}>{name}</option>)}
          </select>
        </Field>}
        <Field label={editing ? `${editing.label} 새 금액` : "금액"} trailing="원" error={invalid?.message}>
          <input ref={amountRef} inputMode="numeric" placeholder="0" value={formatDigits(form.amount)}
            onChange={(event) => form.setAmount(event.target.value)} />
        </Field>
        {editing && <p className={styles.description}>이번 달에 {formatAmount(spent)}을 썼어요.</p>}
        {editing ? (
          <div className={styles.pair}>
            <Button variant="ghost" disabled={busy} onClick={onCancel}>취소</Button>
            <Button type="submit" disabled={busy}>금액 저장</Button>
          </div>
        ) : <Button type="submit" block disabled={busy}>예산 추가</Button>}
      </form>
    </Card>
  );
}
