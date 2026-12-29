import type { ReactElement, Ref } from "react";
import { Button, Card, Field } from "@/components/ui";
import { formatDigits, moneyDigits, type GoalDraft } from "../ledgerForm";
import type { GoalForm as GoalFormState } from "../useGoalForm";
import styles from "./tabs.module.css";

interface GoalFormProps {
  form: GoalFormState;
  firstRef?: Ref<HTMLInputElement>;
  onSubmit: () => void;
  onCancel: () => void;
}

// 고칠 때는 자주 바꾸는 모은 금액이 먼저다.
const ADD_ORDER: (keyof GoalDraft)[] = ["name", "target", "saved", "deadline"];
const EDIT_ORDER: (keyof GoalDraft)[] = ["saved", "target", "name", "deadline"];

export function GoalForm({ form, firstRef, onSubmit, onCancel }: GoalFormProps) {
  const { editing, values, busy, set } = form;
  const order = editing ? EDIT_ORDER : ADD_ORDER;
  const refOf = (field: keyof GoalDraft) => (field === order[0] ? firstRef : undefined);
  const money = (field: "target" | "saved", label: string) => (
    <Field key={field} label={label} trailing="원">
      <input ref={refOf(field)} required={field === "target"} inputMode="numeric" placeholder="0"
        value={formatDigits(values[field])} onChange={(event) => set(field, moneyDigits(event.target.value, 12))} />
    </Field>
  );
  const fields: Record<keyof GoalDraft, ReactElement> = {
    name: (
      <Field key="name" label="목표 이름">
        <input ref={refOf("name")} required maxLength={60} placeholder="예: 여행 경비" value={values.name}
          onChange={(event) => set("name", event.target.value)} />
      </Field>
    ),
    target: money("target", "목표 금액"),
    saved: money("saved", "모은 금액"),
    deadline: (
      <Field key="deadline" label="목표일">
        <input required type="date" min={form.minDeadline} max="9999-12-31" value={values.deadline}
          onChange={(event) => set("deadline", event.target.value)} />
      </Field>
    ),
  };
  return (
    <Card as="section" heading={editing ? `${editing.name} 수정` : "목표 추가"}>
      <form className={styles.form} onSubmit={(event) => { event.preventDefault(); onSubmit(); }}>
        {order.map((field) => fields[field])}
        {form.message && <p role="alert" className={styles.error}>{form.message}</p>}
        {editing ? (
          <div className={styles.pair}>
            <Button variant="ghost" disabled={busy} onClick={onCancel}>취소</Button>
            <Button type="submit" disabled={busy || !!form.error}>목표 저장</Button>
          </div>
        ) : <Button type="submit" block disabled={busy || !!form.error}>목표 추가</Button>}
      </form>
    </Card>
  );
}
