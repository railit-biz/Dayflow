import type { Ref } from "react";
import { Button, Field, TextLink } from "@/components/ui";
import { dotDate } from "@/lib/day-label";
import type { TxnType } from "@/types";
import { formatDigits } from "../ledgerForm";
import { PRO_HREF } from "../txnTabs";
import type { RuleForm } from "../useRuleForm";
import styles from "./tabs.module.css";

interface RepeatFormProps {
  form: RuleForm;
  amountRef?: Ref<HTMLInputElement>;
  onSubmit: () => void;
  onCancel: () => void;
}

const DAYS = Array.from({ length: 31 }, (_, index) => index + 1);

export function RepeatForm({ form, amountRef, onSubmit, onCancel }: RepeatFormProps) {
  const { editing, busy, invalid } = form;
  if (form.full && !editing) {
    return (
      <p className={styles.limit}>
        무료 한도에 도달했어요. Pro에서는 개수 제한 없이 등록할 수 있어요. <TextLink href={PRO_HREF}>Pro 살펴보기</TextLink>
      </p>
    );
  }
  const errorOf = (field: "amount" | "label") => (invalid?.field === field ? invalid.message : undefined);
  return (
    <form className={styles.inlineForm} noValidate onSubmit={(event) => { event.preventDefault(); onSubmit(); }}>
      <h3 className={styles.formTitle}>{editing ? `${editing.label} 금액 수정` : "새 반복 거래"}</h3>
      <div className={styles.fields}>
        {!editing && <>
          <Field label="입출금">
            <select value={form.type} onChange={(event) => form.setType(event.target.value as TxnType)}>
              <option value="out">지출</option>
              <option value="in">수입</option>
            </select>
          </Field>
          <Field label="거래명" error={errorOf("label")}>
            <input maxLength={80} placeholder="예: 월세" value={form.label} onChange={(event) => form.setLabel(event.target.value)} />
          </Field>
          <Field label="거래 분류">
            <select value={form.category} onChange={(event) => form.setCategory(event.target.value)}>
              {form.categories.map((name) => <option key={name}>{name}</option>)}
            </select>
          </Field>
          <Field label="매월 기록일">
            <select value={form.day} onChange={(event) => form.setDay(Number(event.target.value))}>
              {DAYS.map((day) => <option key={day} value={day}>{day}일</option>)}
            </select>
          </Field>
        </>}
        <Field label={editing ? `${editing.label} 새 금액` : "금액"} trailing="원" error={errorOf("amount")}>
          <input ref={amountRef} inputMode="numeric" placeholder="0" value={formatDigits(form.amount)}
            onChange={(event) => form.setAmount(event.target.value)} />
        </Field>
      </div>
      <div className={editing ? styles.end : styles.between}>
        {editing
          ? <Button variant="ghost" disabled={busy} onClick={onCancel}>취소</Button>
          : <span className={styles.numbers}>첫 기록 {dotDate(form.firstDate)}</span>}
        <Button type="submit" disabled={busy}>{editing ? "금액 저장" : "반복 등록"}</Button>
      </div>
    </form>
  );
}
