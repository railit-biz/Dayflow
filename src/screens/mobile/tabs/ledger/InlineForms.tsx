import type { ReactNode, Ref } from "react";
import { Button, Field } from "@/components/ui";
import { cx } from "@/components/ui/cx";
import { dotDate } from "@/lib/day-label";
import { formatDigits, moneyDigits, type GoalDraft } from "@/screens/txns/ledgerForm";
import type { CategoryForm as CategoryFormState } from "@/screens/txns/useCategoryForm";
import type { GoalForm as GoalFormState } from "@/screens/txns/useGoalForm";
import type { RuleForm } from "@/screens/txns/useRuleForm";
import type { TxnType } from "@/types";
import rows from "@/screens/mobile/sheets/fields.module.css";
import styles from "./panels.module.css";

// 칸이 여럿이면 시트와 같은 줄 카드(rows)로 묶는다.
// 거래 관리의 추가·수정 폼. 상태와 검증은 PC 와 같은 훅이 갖고 있고 여기서는 모양만 정한다.

interface FormActions {
  /** 처음 고칠 칸 */
  fieldRef?: Ref<HTMLInputElement>;
  /** 저장하지 못한 이유. 폼이 열려 있으면 화면 위 대신 버튼 가까이에 보인다. */
  notice?: ReactNode;
  onSubmit: () => void;
  onCancel: () => void;
}

interface InlineFormProps extends Omit<FormActions, "fieldRef"> {
  name: string;
  submitLabel: string;
  busy: boolean;
  blocked?: boolean;
  noValidate?: boolean;
  children: ReactNode;
}

function InlineForm({ name, submitLabel, busy, blocked, noValidate, notice, onSubmit, onCancel, children }: InlineFormProps) {
  return (
    <form aria-label={name} className={styles.form} noValidate={noValidate}
      onSubmit={(event) => { event.preventDefault(); onSubmit(); }}>
      {children}
      {notice}
      <div className={styles.pair}>
        <Button variant="ghost" disabled={busy} onClick={onCancel}>취소</Button>
        <Button type="submit" disabled={busy || blocked}>{submitLabel}</Button>
      </div>
    </form>
  );
}

const TypeField = ({ value, onChange }: { value: TxnType; onChange: (value: TxnType) => void }) => (
  <Field label="입출금" labelPosition="inside">
    <select value={value} onChange={(event) => onChange(event.target.value as TxnType)}>
      <option value="out">지출</option>
      <option value="in">수입</option>
    </select>
  </Field>
);

const CategoryField = ({ label, value, options, onChange }: {
  label: string; value: string; options: readonly string[]; onChange: (value: string) => void;
}) => (
  <Field label={label} labelPosition="inside">
    <select value={value} onChange={(event) => onChange(event.target.value)}>
      {options.map((name) => <option key={name}>{name}</option>)}
    </select>
  </Field>
);

function AmountField({ form, label, inside, fieldRef }: {
  form: RuleForm; label: string; inside?: boolean; fieldRef?: Ref<HTMLInputElement>;
}) {
  return (
    <Field label={label} labelPosition={inside ? "inside" : "above"} trailing="원" error={form.invalid?.field === "amount" && form.invalid.message}>
      <input ref={fieldRef} inputMode="numeric" placeholder="0" value={formatDigits(form.amount)}
        onChange={(event) => form.setAmount(event.target.value)} />
    </Field>
  );
}

type RuleFormProps = FormActions & { form: RuleForm };

/** 예산과 반복 거래의 금액 수정 */
export function AmountForm({ form, fieldRef, ...actions }: RuleFormProps) {
  const label = form.editing?.label ?? "";
  return (
    <InlineForm {...actions} name={`${label} 금액 수정`} submitLabel="금액 저장" busy={form.busy} noValidate>
      <AmountField form={form} label={`${label} 새 금액`} fieldRef={fieldRef} />
    </InlineForm>
  );
}

export function BudgetForm({ form, fieldRef, ...actions }: RuleFormProps) {
  return (
    <InlineForm {...actions} name="새 예산" submitLabel="예산 추가" busy={form.busy} noValidate>
      <div className={cx(rows.rows, rows.wideRows)}>
        <CategoryField label="거래 분류" value={form.category} options={form.categories} onChange={form.setCategory} />
        <AmountField form={form} inside label="금액" fieldRef={fieldRef} />
      </div>
    </InlineForm>
  );
}

const DAYS = Array.from({ length: 31 }, (_, index) => index + 1);

export function RepeatForm({ form, fieldRef, ...actions }: RuleFormProps) {
  return (
    <InlineForm {...actions} name="새 반복 거래" submitLabel="반복 등록" busy={form.busy} noValidate>
      <div className={cx(rows.rows, rows.wideRows)}>
        <Field label="거래명" labelPosition="inside" error={form.invalid?.field === "label" && form.invalid.message}>
          <input ref={fieldRef} maxLength={80} placeholder="예: 월세" value={form.label}
            onChange={(event) => form.setLabel(event.target.value)} />
        </Field>
        <TypeField value={form.type} onChange={form.setType} />
        <CategoryField label="거래 분류" value={form.category} options={form.categories} onChange={form.setCategory} />
        <AmountField form={form} inside label="금액" />
        <Field label="매월 기록일" labelPosition="inside" hint={`첫 기록 ${dotDate(form.firstDate)}`}>
          <select value={form.day} onChange={(event) => form.setDay(Number(event.target.value))}>
            {DAYS.map((day) => <option key={day} value={day}>{day}일</option>)}
          </select>
        </Field>
      </div>
    </InlineForm>
  );
}

/** 목표 추가와 수정. 고칠 때는 자주 바꾸는 모은 금액이 먼저다. */
export function GoalForm({ form, fieldRef, ...actions }: FormActions & { form: GoalFormState }) {
  const { editing, values, set } = form;
  const money = (field: "target" | "saved", label: string, ref?: Ref<HTMLInputElement>) => (
    <Field label={label} labelPosition="inside" trailing="원">
      <input ref={ref} required={field === "target"} inputMode="numeric" placeholder="0" value={formatDigits(values[field])}
        onChange={(event) => set(field, moneyDigits(event.target.value, 12))} />
    </Field>
  );
  const text = (field: keyof GoalDraft) => ({
    required: true, value: values[field],
    onChange: (event: { target: { value: string } }) => set(field, event.target.value),
  });
  return (
    <InlineForm {...actions} name={editing ? `${editing.name} 수정` : "새 저축 목표"}
      submitLabel={editing ? "목표 저장" : "목표 추가"} busy={form.busy} blocked={!!form.error}>
      <div className={cx(rows.rows, rows.wideRows)}>
        {editing && money("saved", "모은 금액", fieldRef)}
        <Field label="목표 이름" labelPosition="inside">
          <input {...text("name")} ref={editing ? undefined : fieldRef} maxLength={60} placeholder="예: 여행 경비" />
        </Field>
        {money("target", "목표 금액")}
        {!editing && money("saved", "모은 금액")}
        <Field label="목표일" labelPosition="inside">
          <input {...text("deadline")} type="date" min={form.minDeadline} max="9999-12-31" />
        </Field>
      </div>
      {form.message && <p role="alert" className={styles.error}>{form.message}</p>}
    </InlineForm>
  );
}

/** 자동 분류 규칙. 이미 있는 상대방이면 분류만 바꾼다. */
export function CategoryForm({ form, fieldRef, ...actions }: FormActions & { form: CategoryFormState }) {
  return (
    <InlineForm {...actions} name="새 분류 규칙" submitLabel={form.exists ? "분류 변경" : "규칙 추가"} busy={form.busy}>
      <div className={cx(rows.rows, rows.longRows)}>
        <Field label="상대방 또는 거래명" labelPosition="inside">
          <input ref={fieldRef} required maxLength={80} placeholder="예: 동네마트" value={form.party}
            onChange={(event) => form.setParty(event.target.value)} />
        </Field>
        <TypeField value={form.kind} onChange={form.setKind} />
        <CategoryField label="적용할 분류" value={form.category} options={form.options} onChange={form.setCategory} />
      </div>
    </InlineForm>
  );
}
