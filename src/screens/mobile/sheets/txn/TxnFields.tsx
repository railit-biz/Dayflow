import type { FormEvent } from "react";
import { TxnTypeSelector } from "@/components/TxnTypeSelector";
import { Chip, Field, MINUS_SIGN } from "@/components/ui";
import { cx } from "@/components/ui/cx";
import type { TxnType } from "@/types";
import fields from "../fields.module.css";
import f from "../forms.module.css";

/** useTxnForm 이 돌려주는 값과 같은 모양이다. */
export interface TxnFieldsProps {
  /** <form id> — 하단 저장 버튼의 form 속성과 맞춘다 */
  id: string;
  type: TxnType;
  changeType: (type: TxnType) => void;
  amount: string;
  setAmount: (value: string) => void;
  amountError: string;
  date: string;
  setDate: (value: string) => void;
  dateError: string;
  time: string;
  setTime: (value: string) => void;
  cats: readonly string[];
  cat: string;
  setCat: (value: string) => void;
  label: string;
  setLabel: (value: string) => void;
  counterparty: string;
  setCounterparty: (value: string) => void;
  note: string;
  setNote: (value: string) => void;
  submit: (event: FormEvent<HTMLFormElement>) => void;
}

/** 거래 폼의 칸들. 새 기록과 수정이 같은 모양을 쓴다. */
export function TxnFields({
  id, type, changeType, amount, setAmount, amountError,
  date, setDate, dateError, time, setTime, cats, cat, setCat,
  label, setLabel, counterparty, setCounterparty, note, setNote, submit,
}: TxnFieldsProps) {
  const income = type === "in";
  return (
    <form id={id} className={f.form} onSubmit={submit} noValidate>
      <TxnTypeSelector size="lg" value={type} onChange={changeType} />

      <div className={fields.stack}>
        <Field
          label="금액"
          labelPosition="inside"
          size="lg"
          className={cx(f.amount, fields.money)}
          error={amountError}
          leading={<span className={f.sign} aria-hidden="true">{income ? "+" : MINUS_SIGN}₩</span>}
        >
          <input
            inputMode="numeric"
            autoComplete="off"
            enterKeyHint="next"
            placeholder="0"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
          />
        </Field>

        <div className={cx(f.pair, fields.dates)}>
          <Field label="날짜" labelPosition="inside" error={dateError}>
            <input type="date" value={date} required onChange={(e) => setDate(e.target.value)} />
          </Field>
          <Field label="시간" labelPosition="inside">
            <input type="time" value={time} onChange={(e) => setTime(e.target.value)} />
          </Field>
        </div>
      </div>

      <div className={f.group} role="group" aria-labelledby={`${id}-cat`}>
        <span id={`${id}-cat`} className={f.groupLabel}>분류</span>
        <div className={f.catGrid}>
          {cats.map((name) => (
            <Chip
              key={name}
              selected={cat === name}
              // 기본 목록에 없는 예전 분류는 이름이 길 수 있다.
              className={name.length > 3 ? f.wide : undefined}
              onClick={() => setCat(name)}
            >
              <span className={fields.ellipsis}>{name}</span>
            </Chip>
          ))}
        </div>
      </div>

      <div className={fields.stack}>
        <Field label="내용" labelPosition="inside" hint="비워 두면 분류 이름으로 저장해요">
          <input
            value={label}
            enterKeyHint="next"
            placeholder={income ? "예: 12월 월급" : "예: 김밥천국 점심"}
            onChange={(e) => setLabel(e.target.value)}
          />
        </Field>
        <Field label={income ? "입금자" : "받는 분"} labelPosition="inside">
          <input
            value={counterparty}
            autoComplete="off"
            enterKeyHint="next"
            placeholder="이름 또는 업체명 (선택)"
            onChange={(e) => setCounterparty(e.target.value)}
          />
        </Field>
        <Field label="메모" labelPosition="inside">
          <textarea
            value={note}
            rows={2}
            placeholder="부가 설명 (선택)"
            onChange={(e) => setNote(e.target.value)}
          />
        </Field>
      </div>
    </form>
  );
}
